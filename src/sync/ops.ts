// 端末間同期で共有する「対戦データ」と、それを変更する操作。
// クライアント（楽観的更新）とサーバー（Durable Object）の両方で同じ関数を使う。
import type { GameEvent, Setup } from '../game/model'

export interface Match {
  setup: Setup
  events: GameEvent[]
  /** events[0..cursor) が適用済み。cursor 以降は Redo 用 */
  cursor: number
}

export type Op =
  | { k: 'dispatch'; ev: GameEvent }
  | { k: 'cursor'; cursor: number }
  | { k: 'setup'; patch: Partial<Setup> }
  | { k: 'new'; setup: Setup }
  | { k: 'end' }

export function applyOp(match: Match | null, op: Op): Match | null {
  switch (op.k) {
    case 'new':
      return { setup: op.setup, events: [], cursor: 0 }
    case 'end':
      return null
  }
  if (!match) return match
  switch (op.k) {
    case 'dispatch': {
      const events = [...match.events.slice(0, match.cursor), op.ev]
      return { ...match, events, cursor: events.length }
    }
    case 'cursor':
      return { ...match, cursor: Math.max(0, Math.min(op.cursor, match.events.length)) }
    case 'setup':
      return { ...match, setup: { ...match.setup, ...op.patch } }
  }
}

// ---- 通信メッセージ ----
export type ClientMsg = { t: 'init'; match: Match | null } | { t: 'op'; id: string; op: Op }
export type ServerMsg = { t: 'state'; match: Match | null; v: number; ack?: string; peers: number }

const EVENT_TYPES = new Set([
  'nextStep', 'endBattle', 'life', 'reserve', 'trash', 'addSpirit', 'removeSpirit', 'editSpirit',
  'addMod', 'removeMod', 'exhaust', 'memo', 'spiritCore', 'moveCore', 'configCard', 'setModExpiry', 'core',
  'todoDone', 'todoAdd', 'useMagic', 'useEffect',
])

/** サーバー側で受け取る操作の最低限の形チェック（壊れたデータで全員の画面が落ちないように） */
export function isValidOp(op: unknown): op is Op {
  if (!op || typeof op !== 'object') return false
  const o = op as Record<string, unknown>
  switch (o.k) {
    case 'dispatch': {
      const ev = o.ev as Record<string, unknown> | undefined
      if (!ev || typeof ev.type !== 'string' || !EVENT_TYPES.has(ev.type)) return false
      if ('side' in ev && ev.side !== 'me' && ev.side !== 'opp') return false
      return true
    }
    case 'cursor':
      return typeof o.cursor === 'number'
    case 'setup':
    case 'new':
      return typeof (o.patch ?? o.setup) === 'object'
    case 'end':
      return true
    default:
      return false
  }
}
