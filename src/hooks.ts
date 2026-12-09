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
