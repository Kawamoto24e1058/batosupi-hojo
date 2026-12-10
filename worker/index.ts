// 端末間同期用の Worker。
// - /api/rooms/:code/ws  … ルームごとの Durable Object に WebSocket で接続
// - それ以外              … 静的アセット（ビルド済みのアプリ）を配信
import { DurableObject } from 'cloudflare:workers'
import { applyOp, isValidOp, type ClientMsg, type Match, type ServerMsg } from '../src/sync/ops'

interface Env {
  ROOMS: DurableObjectNamespace<Room>
  ASSETS: Fetcher
}

const CODE_RE = /^[A-Z2-9]{4,8}$/
const MAX_MSG = 512 * 1024
const MAX_EVENTS = 5000
/** 最後の操作から3日でルームを削除 */
const TTL_MS = 3 * 24 * 60 * 60 * 1000

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    const m = url.pathname.match(/^\/api\/rooms\/([^/]+)\/ws$/)
    if (m) {
      const code = m[1].toUpperCase()
      if (!CODE_RE.test(code)) return new Response('bad room code', { status: 400 })
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 })
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req)
    }
    if (url.pathname.startsWith('/api/')) return new Response('not found', { status: 404 })
    return env.ASSETS.fetch(req)
  },
} satisfies ExportedHandler<Env>

export class Room extends DurableObject<Env> {
  private match: Match | null | undefined
  private v = 0
  /** 再接続時の再送で同じ操作を二重に適用しないための直近ID */
  private seen: string[] = []

  private async load() {
    if (this.match === undefined) {
      this.match = (await this.ctx.storage.get<Match | null>('match')) ?? null
      this.v = (await this.ctx.storage.get<number>('v')) ?? 0
    }
  }

  private async save() {
    await this.ctx.storage.put({ match: this.match ?? null, v: this.v })
    await this.ctx.storage.setAlarm(Date.now() + TTL_MS)
  }

  private broadcast(ack?: string, only?: WebSocket) {
    const sockets = this.ctx.getWebSockets()
    const msg: ServerMsg = { t: 'state', match: this.match ?? null, v: this.v, ack, peers: sockets.length }
    const text = JSON.stringify(msg)
    for (const ws of only ? [only] : sockets) {
      try {
        ws.send(text)
      } catch {
        // 切断済みは無視
      }
    }
  }

  async fetch(): Promise<Response> {
    await this.load()
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    // 新しい端末が来たことを全員に通知（接続数の表示用）
    this.broadcast()
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return
    let msg: ClientMsg
    try {
      msg = JSON.parse(data)
    } catch {
      return
    }
    await this.load()
    if (msg.t === 'init') {
      // ルームが空のときだけ、作成者の対戦データを初期値として採用
      if (this.match == null && msg.match && Array.isArray(msg.match.events)) {
        this.match = msg.match
        this.v++
        await this.save()
        this.broadcast()
      } else {
        this.broadcast(undefined, ws)
      }
      return
    }
    if (msg.t === 'op' && typeof msg.id === 'string' && isValidOp(msg.op)) {
      if (this.seen.includes(msg.id)) {
        this.broadcast(msg.id, ws)
        return
      }
      this.seen.push(msg.id)
      if (this.seen.length > 300) this.seen.shift()
      const next = applyOp(this.match ?? null, msg.op)
      if (next && next.events.length > MAX_EVENTS) return
      this.match = next
      this.v++
      await this.save()
      this.broadcast(msg.id)
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code, 'bye')
    } catch {
      // 既に閉じている
    }
    this.broadcast()
  }

  async alarm() {
    await this.ctx.storage.deleteAll()
    this.match = undefined
  }
}
