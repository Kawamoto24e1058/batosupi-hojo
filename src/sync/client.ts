import type { ClientMsg, ServerMsg } from './ops'

export type ConnStatus = 'connecting' | 'online' | 'offline'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 紛らわしい I O 0 1 を除く
export function randomCode(len = 6) {
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => ALPHABET[n % ALPHABET.length]).join('')
}
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

function wsUrl(code: string) {
  const origin = import.meta.env.VITE_SYNC_ORIGIN as string | undefined
  const base = origin ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
  return `${base}/api/rooms/${code}/ws`
}

/** 切れても自動で再接続する WebSocket */
export class RoomClient {
  private ws: WebSocket | null = null
  private closed = false
  private retry = 0
  private timer: number | undefined
  private readonly code: string
  private readonly h: {
    onOpen: () => void
    onState: (m: ServerMsg) => void
    onStatus: (s: ConnStatus) => void
  }

  constructor(code: string, handlers: RoomClient['h']) {
    this.code = code
    this.h = handlers
    this.connect()
    document.addEventListener('visibilitychange', this.onVisible)
  }

  private onVisible = () => {
    if (document.visibilityState === 'visible' && (!this.ws || this.ws.readyState > 1)) {
      this.retry = 0
      this.connect()
    }
  }

  private connect() {
    if (this.closed) return
    window.clearTimeout(this.timer)
    this.h.onStatus('connecting')
    const ws = new WebSocket(wsUrl(this.code))
    this.ws = ws
    ws.onopen = () => {
      this.retry = 0
      this.h.onStatus('online')
      this.h.onOpen()
    }
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string) as ServerMsg
        if (msg.t === 'state') this.h.onState(msg)
      } catch {
        // 不正なメッセージは無視
      }
    }
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.h.onStatus('offline')
      if (this.closed) return
      const delay = Math.min(5000, 500 * 2 ** this.retry++)
      this.timer = window.setTimeout(() => this.connect(), delay)
    }
  }

  send(msg: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
  }

  close() {
    this.closed = true
    window.clearTimeout(this.timer)
    document.removeEventListener('visibilitychange', this.onVisible)
    this.ws?.close()
  }
}
