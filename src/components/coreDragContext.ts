import { createContext, useContext, type PointerEvent as RPointerEvent } from 'react'
import type { CoreLoc } from '../game/cores'
import type { Side } from '../game/model'

export interface CoreDragSource {
  side: Side
  from: CoreLoc
  soul: boolean
}

export interface CoreDragApi {
  /** コアのトークンを押したとき。動かせばドラッグ、動かさなければ onTap */
  begin: (e: RPointerEvent, src: CoreDragSource, onTap?: (e: { clientX: number; clientY: number }) => void) => void
}

export const CoreDragContext = createContext<CoreDragApi | null>(null)
export const useCoreDrag = () => useContext(CoreDragContext)

/** ドロップ先の属性値 */
export const dropAttr = (side: Side, loc: CoreLoc) => `${side}|${loc}`
