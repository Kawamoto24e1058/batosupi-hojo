import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { CoreLoc } from '../game/cores'
import type { GameEvent, Side } from '../game/model'
import { CoreDragContext, type CoreDragSource } from './coreDragContext'

const START_PX = 8

/**
 * コアを実物のようにつまんで動かす。トークンを押して動かすと手元にコアが付いてきて、
 * ライフ・リザーブ・トラッシュ・カードの上で離すとそこへ移る（1回で1個）。
 */
export function CoreDragProvider({ dispatch, children }: { dispatch: (e: GameEvent) => void; children: ReactNode }) {
  const [ghost, setGhost] = useState<{ x: number; y: number; soul: boolean } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2500)
    return () => window.clearTimeout(t)
  }, [toast])
  const st = useRef<{
    src: CoreDragSource
    x0: number
    y0: number
    dragging: boolean
    onTap?: (e: { clientX: number; clientY: number }) => void
  } | null>(null)
  const hover = useRef<Element | null>(null)

  const targetAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest('[data-drop]') ?? null

  const setHover = (el: Element | null) => {
    if (hover.current === el) return
    hover.current?.classList.remove('drop-hover')
    el?.classList.add('drop-hover')
    hover.current = el
  }

  const finish = useCallback(() => {
    setHover(null)
    document.body.classList.remove('core-dragging')
    st.current = null
    setGhost(null)
  }, [])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = st.current
      if (!s) return
      if (!s.dragging) {
        if (Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < START_PX) return
        s.dragging = true
        document.body.classList.add('core-dragging', `drag-${s.src.side}`)
        navigator.vibrate?.(15)
      }
      e.preventDefault()
      setGhost({ x: e.clientX, y: e.clientY, soul: s.src.soul })
      const t = targetAt(e.clientX, e.clientY)
      setHover(t && t.getAttribute('data-drop')!.startsWith(`${s.src.side}|`) ? t : null)
    }
    const up = (e: PointerEvent) => {
      const s = st.current
      if (!s) return
      document.body.classList.remove('drag-me', 'drag-opp')
      if (!s.dragging) {
        finish()
        s.onTap?.(e)
        return
      }
      const t = targetAt(e.clientX, e.clientY)
      finish()
      if (!t) return
      const [side, to] = t.getAttribute('data-drop')!.split('|') as [Side, CoreLoc]
      if (side !== s.src.side || to === s.src.from) return
      if (s.src.soul && (to === 'life' || to === 'void')) {
        setToast('ソウルコアはライフには置けません')
        return
      }
      dispatch({ type: 'core', side, from: s.src.from, to, n: 1, soul: s.src.soul || undefined })
    }
    const cancel = () => finish()
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [dispatch, finish])

  const begin = useCallback<NonNullable<React.ContextType<typeof CoreDragContext>>['begin']>((e, src, onTap) => {
    e.stopPropagation()
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    st.current = { src, x0: e.clientX, y0: e.clientY, dragging: false, onTap }
  }, [])

  return (
    <CoreDragContext.Provider value={{ begin }}>
      {children}
      {toast && (
        <div className="core-toast" role="status">
          {toast}
        </div>
      )}
      {ghost && (
        <div className={`core-ghost ${ghost.soul ? 'soul' : ''}`} style={{ left: ghost.x, top: ghost.y }} aria-hidden />
      )}
    </CoreDragContext.Provider>
  )
}
