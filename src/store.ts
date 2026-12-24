import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CardColor, CardDef } from './game/cards'
import type { LearnedMagic } from './game/learn'
import { replay, type Expiry, type GameEvent, type Setup } from './game/model'
import { RoomClient, randomCode, type ConnStatus } from './sync/client'
import { applyOp, type Match, type Op } from './sync/ops'

/** auto: 画面幅で自動 / shared: 上下共有（相手側を180度回転） / display: 両方を同じ向き（PC・モニター用） / single: 自分側のみ */
export type LayoutMode = 'auto' | 'shared' | 'display' | 'single'
/** この端末がどちらの席か。both は大画面で両方を表示する端末 */
export type Seat = 'me' | 'opp' | 'both'

/** この端末に保存する「マイカード」（自分で入力した名前・BP・Lv・効果） */
export interface SavedCard {
  id: string
  name: string
  baseBP: number
  def: CardDef
}

/** BP修整の入れ方。pick：スワイプした向きの値を選ぶ／length：スワイプの長さで決める */
export type BPInput = 'pick' | 'length'

/** gesture: スワイプ・左右タップで直接操作 / dock: タップで選んで下のパネルで操作 */
export type ControlMode = 'gesture' | 'dock'

/** 画面の明るさ。auto：端末の設定に合わせる */
export type Theme = 'auto' | 'light' | 'dark'

export interface Prefs {
  /** 画面の明るさ（未設定は auto） */
  theme?: Theme
  lastExpiry: Expiry
  layout: LayoutMode
  controls: ControlMode
  bpInput: BPInput
  myCards: SavedCard[]
  /** 名前を付けて使ったマジック（自動で覚える） */
  myMagics: LearnedMagic[]
  /** 前回選んだ自分のデッキの色 */
  lastDeckColor?: CardColor
  /** 前回選んだ「コアも管理」（初回は かんたん） */
  lastCore: boolean
  /** 操作ガイドを見たか */
  guideSeen: boolean
}

export interface RoomInfo {
  code: string
  seat: Seat
}

interface Persisted {
  v: 2
  /** ローカル対戦、またはルームの最新状態のキャッシュ */
  match: Match | null
  prefs: Prefs
  room: RoomInfo | null
}

const KEY = 'bp-tracker:v2'
const OLD_KEY = 'bp-tracker:v1'
const DEFAULT_PREFS: Prefs = { lastExpiry: 'turnEnd', layout: 'auto', controls: 'gesture', bpInput: 'pick', myCards: [], myMagics: [], lastCore: false, guideSeen: false }

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY)
    if (raw) {
      const p = JSON.parse(raw)
      return { v: 2, match: p.match ?? null, prefs: { ...DEFAULT_PREFS, ...p.prefs }, room: p.room ?? null }
    }
  } catch {
    // 壊れたデータは無視して初期化
  }
  return { v: 2, match: null, prefs: DEFAULT_PREFS, room: null }
}

let seq = 0
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

interface Pending {
  id: string
  op: Op
}

export function useStore() {
  const [data, setData] = useState<Persisted>(load)
  const [pending, setPending] = useState<Pending[]>([])
  const [status, setStatus] = useState<ConnStatus>('offline')
  const [peers, setPeers] = useState(0)
  const clientRef = useRef<RoomClient | null>(null)
  const pendingRef = useRef(pending)
  useEffect(() => {
    pendingRef.current = pending
  }, [pending])
  /** ルーム作成時に、空のルームへ送る初期データ */
  const initRef = useRef<Match | null>(null)

  // 操作のたびに同期保存（リロード・誤って閉じた場合の復元用）
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      // 容量不足などは致命的ではないので無視
    }
  }, [data])

  const roomCode = data.room?.code
  useEffect(() => {
    if (!roomCode) return
    const c = new RoomClient(roomCode, {
      onOpen: () => {
        c.send({ t: 'init', match: initRef.current })
        initRef.current = null
        // 未確定の操作を送り直す（サーバーは同じIDを二重に適用しない）
        for (const p of pendingRef.current) c.send({ t: 'op', id: p.id, op: p.op })
      },
      onState: (msg) => {
        setPeers(msg.peers)
        setData((d) => ({ ...d, match: msg.match }))
        if (msg.ack) {
          setPending((ps) => {
            const i = ps.findIndex((p) => p.id === msg.ack)
            return i >= 0 ? ps.slice(i + 1) : ps
          })
        }
      },
      onStatus: setStatus,
    })
    clientRef.current = c
    return () => {
      c.close()
      clientRef.current = null
      setStatus('offline')
    }
  }, [roomCode])

  const exec = useCallback(
    (op: Op) => {
      if (roomCode) {
        const p = { id: newId(), op }
        setPending((ps) => [...ps, p])
        clientRef.current?.send({ t: 'op', id: p.id, op })
      } else {
        setData((d) => ({ ...d, match: applyOp(d.match, op) }))
      }
    },
    [roomCode],
  )

  // ルーム中は「サーバーの状態＋未確定の自分の操作」を表示（楽観的更新）
  const match = useMemo(
    () => (data.room ? pending.reduce<Match | null>((m, p) => applyOp(m, p.op), data.match) : data.match),
    [data.room, data.match, pending],
  )
  const game = useMemo(() => (match ? replay(match.setup, match.events.slice(0, match.cursor)).state : null), [match])
  // Redo 側も含めた全ログ（グレー表示用）
  const fullLog = useMemo(() => (match ? replay(match.setup, match.events).log : []), [match])

  const dispatch = useCallback((ev: GameEvent) => exec({ k: 'dispatch', ev }), [exec])
  const setCursor = useCallback((cursor: number) => exec({ k: 'cursor', cursor }), [exec])
  const cursor = match?.cursor ?? 0
  const undo = useCallback(() => setCursor(cursor - 1), [setCursor, cursor])
  const redo = useCallback(() => setCursor(cursor + 1), [setCursor, cursor])
  const startMatch = useCallback((setup: Setup) => exec({ k: 'new', setup }), [exec])
  const endMatch = useCallback(() => exec({ k: 'end' }), [exec])
  /** 対戦中の設定変更（コア管理のオン・オフ等）。イベント列を再生し直すので整合が保たれる */
  const updateSetup = useCallback((patch: Partial<Setup>) => exec({ k: 'setup', patch }), [exec])

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setData((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }))
  }, [])

  /** 今の対戦を持ってルームを作る */
  const createRoom = useCallback(
    (seat: Seat) => {
      initRef.current = data.match
      setPending([])
      setData((d) => ({ ...d, room: { code: randomCode(), seat } }))
    },
    [data.match],
  )
  const joinRoom = useCallback((code: string, seat: Seat) => {
    initRef.current = null
    setPending([])
    setData((d) => ({ ...d, room: { code, seat } }))
  }, [])
  /** ルームを抜ける（最後の状態はこの端末にローカル対戦として残る） */
  const leaveRoom = useCallback(() => {
    setPending([])
    setData((d) => ({ ...d, room: null }))
  }, [])
  const setSeat = useCallback((seat: Seat) => {
    setData((d) => (d.room ? { ...d, room: { ...d.room, seat } } : d))
  }, [])

  return {
    match,
    game,
    fullLog,
    prefs: data.prefs,
    room: data.room,
    status,
    peers,
    unsynced: pending.length,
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
    createRoom,
    joinRoom,
    leaveRoom,
    setSeat,
  }
}

export type Store = ReturnType<typeof useStore>
