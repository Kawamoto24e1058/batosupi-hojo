import { useCallback, useEffect, useMemo, useState } from 'react'
import { replay, type Expiry, type GameEvent, type Setup } from './game/model'

export type LayoutMode = 'auto' | 'shared' | 'single'

export interface Prefs {
  lastExpiry: Expiry
  layout: LayoutMode
}

interface Match {
  setup: Setup
  events: GameEvent[]
  /** events[0..cursor) が適用済み。cursor 以降は Redo 用 */
  cursor: number
}

interface Persisted {
  v: 1
  match: Match | null
  prefs: Prefs
}

const KEY = 'bp-tracker:v1'
const DEFAULT_PREFS: Prefs = { lastExpiry: 'turnEnd', layout: 'auto' }

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Persisted
      if (p.v === 1) return { ...p, prefs: { ...DEFAULT_PREFS, ...p.prefs } }
    }
  } catch {
    // 壊れたデータは無視して初期化
  }
  return { v: 1, match: null, prefs: DEFAULT_PREFS }
}

export function useStore() {
  const [data, setData] = useState<Persisted>(load)

  // 操作のたびに同期保存（リロード・誤って閉じた場合の復元用）
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      // 容量不足などは致命的ではないので無視
    }
  }, [data])

  const match = data.match
  const game = useMemo(
    () => (match ? replay(match.setup, match.events.slice(0, match.cursor)).state : null),
    [match],
  )
  // Redo 側も含めた全ログ（グレー表示用）
  const fullLog = useMemo(() => (match ? replay(match.setup, match.events).log : []), [match])

  const dispatch = useCallback((ev: GameEvent) => {
    setData((d) => {
      if (!d.match) return d
      const events = [...d.match.events.slice(0, d.match.cursor), ev]
      return { ...d, match: { ...d.match, events, cursor: events.length } }
    })
  }, [])

  const setCursor = useCallback((cursor: number) => {
    setData((d) => {
      if (!d.match) return d
      const c = Math.max(0, Math.min(cursor, d.match.events.length))
      return { ...d, match: { ...d.match, cursor: c } }
    })
  }, [])

  const undo = useCallback(() => setCursor((match?.cursor ?? 0) - 1), [setCursor, match?.cursor])
  const redo = useCallback(() => setCursor((match?.cursor ?? 0) + 1), [setCursor, match?.cursor])

  const startMatch = useCallback((setup: Setup) => {
    setData((d) => ({ ...d, match: { setup, events: [], cursor: 0 } }))
  }, [])

  const endMatch = useCallback(() => setData((d) => ({ ...d, match: null })), [])

  /** 対戦中の設定変更（コア管理のオン・オフ等）。イベント列を再生し直すので整合が保たれる */
  const updateSetup = useCallback((patch: Partial<Setup>) => {
    setData((d) => (d.match ? { ...d, match: { ...d.match, setup: { ...d.match.setup, ...patch } } } : d))
  }, [])

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setData((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }))
  }, [])

  return {
    match,
    game,
    fullLog,
    prefs: data.prefs,
    canUndo: !!match && match.cursor > 0,
    canRedo: !!match && match.cursor < match.events.length,
    dispatch,
    undo,
    redo,
    setCursor,
    startMatch,
    endMatch,
    updateSetup,
    setPrefs,
  }
}

export type Store = ReturnType<typeof useStore>

let seq = 0
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
