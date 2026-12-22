import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'

/** 長押し（疲労切替）とタップ（詳細を開く）を1つの要素で両立させる */
export function useLongPress(onLongPress: () => void, onTap: () => void, ms = 450) {
  const timer = useRef<number | undefined>(undefined)
  const fired = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const clear = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }

  return {
    onPointerDown: (e: RPointerEvent) => {
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      clear()
      timer.current = window.setTimeout(() => {
        fired.current = true
        navigator.vibrate?.(30)
        onLongPress()
      }, ms)
    },
    onPointerMove: (e: RPointerEvent) => {
      if (!start.current) return
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear()
    },
    onPointerUp: () => {
      const wasTimer = timer.current !== undefined
      clear()
      if (wasTimer && !fired.current) onTap()
      start.current = null
    },
    onPointerLeave: () => {
      clear()
      start.current = null
    },
    onPointerCancel: () => {
      clear()
      start.current = null
    },
    onContextMenu: (e: Event | { preventDefault: () => void }) => e.preventDefault(),
  }
}

/** 対戦中は画面を消さない（Screen Wake Lock API。非対応ブラウザーでは何もしない） */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release()
      } catch {
        // 省電力モード等で拒否される場合がある
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request()
    }
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [active])
}

export function useMediaQuery(q: string) {
  const [match, setMatch] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setMatch(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [q])
  return match
}

export type GesturePreview =
  | { kind: 'up' }
  | { kind: 'down'; armed: boolean }
  | { kind: 'bp'; steps: number }
  | { kind: 'bpPick'; sign: 1 | -1 }
  | null

export interface CardGestureHandlers {
  /** 左右 1/3 のタップ（-1：左／+1：右）と中央タップ（0） */
  onTap: (zone: -1 | 0 | 1) => void
  onLongPress: () => void
  onSwipeUp: () => void
  onSwipeDown: () => void
  /** 左右スワイプ。steps × 1000 の BP 修整 */
  onBP: (steps: number) => void
  /** 左右スワイプ（選ぶ方式）：向きだけ伝える */
  onBPPick: (sign: 1 | -1) => void
}

const AXIS_LOCK = 14
const UP_DIST = 40
const DOWN_DIST = 90
const BP_STEP_PX = 36
const MAX_STEPS = 10

/**
 * カードのジェスチャー判定。向きは画面基準で、180度回転した相手側のマットでは反転する。
 * ドラッグ中は preview を返し、指を離したときに確定する（途中で戻せば取り消し）。
 */
export function useCardGesture(
  h: CardGestureHandlers,
  opts: { flipped: boolean; enabled: boolean; bpPick?: boolean; ms?: number },
) {
  const [preview, setPreview] = useState<GesturePreview>(null)
  const st = useRef<{
    x: number
    y: number
    rect: DOMRect
    axis: 'x' | 'y' | null
    long: boolean
    timer?: number
    moved: boolean
    /** 押し始めたカード上のボタン（data-tap） */
    tapEl?: HTMLElement | null
  } | null>(null)
  const ms = opts.ms ?? 500
  const sign = opts.flipped ? -1 : 1

  const end = () => {
    if (st.current) window.clearTimeout(st.current.timer)
    st.current = null
    setPreview(null)
  }

  const calc = (e: RPointerEvent): GesturePreview => {
    const s = st.current!
    const dx = (e.clientX - s.x) * sign
    const dy = (e.clientY - s.y) * sign
    if (!s.axis) {
      if (Math.hypot(dx, dy) < AXIS_LOCK) return null
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (s.axis === 'x') {
      if (opts.bpPick) return Math.abs(dx) >= 30 ? { kind: 'bpPick', sign: dx > 0 ? 1 : -1 } : null
      const steps = Math.max(-MAX_STEPS, Math.min(MAX_STEPS, Math.trunc(dx / BP_STEP_PX)))
      return steps === 0 ? null : { kind: 'bp', steps }
    }
    if (dy <= -UP_DIST) return { kind: 'up' }
    if (dy >= 30) return { kind: 'down', armed: dy >= DOWN_DIST }
    return null
  }

  if (!opts.enabled) return { preview: null, handlers: {} }

  return {
    preview,
    handlers: {
      onPointerDown: (e: RPointerEvent<HTMLElement>) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        const rect = e.currentTarget.getBoundingClientRect()
        const s = { x: e.clientX, y: e.clientY, rect, axis: null, long: false, moved: false } as NonNullable<typeof st.current>
        // カードの上のボタン（data-tap）から始まっても、動かせばスワイプ、動かさなければそのボタンを押したことにする
        s.tapEl = (e.target as Element | null)?.closest?.('[data-tap]') as HTMLElement | null
        s.timer = window.setTimeout(() => {
          if (!st.current || st.current.moved) return
          st.current.long = true
          navigator.vibrate?.(30)
          h.onLongPress()
        }, ms)
        st.current = s
      },
      onPointerMove: (e: RPointerEvent) => {
        const s = st.current
        if (!s || s.long) return
        if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) {
          s.moved = true
          window.clearTimeout(s.timer)
        }
        if (s.moved) setPreview(calc(e))
      },
      onPointerUp: (e: RPointerEvent) => {
        const s = st.current
        if (!s) return
        if (s.long) return end()
        if (!s.moved && s.tapEl) {
          const el = s.tapEl
          end()
          el.click()
          return
        }
        if (!s.moved) {
          let rx = (e.clientX - s.rect.left) / s.rect.width
          if (opts.flipped) rx = 1 - rx
          end()
          h.onTap(rx < 1 / 3 ? -1 : rx > 2 / 3 ? 1 : 0)
          return
        }
        const p = calc(e)
        end()
        if (!p) return
        if (p.kind === 'up') h.onSwipeUp()
        else if (p.kind === 'down' && p.armed) h.onSwipeDown()
        else if (p.kind === 'bp') h.onBP(p.steps)
        else if (p.kind === 'bpPick') h.onBPPick(p.sign)
      },
      onPointerCancel: end,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
  }
}
