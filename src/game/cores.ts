/**
 * コアの移動（実物のコアと同じく1個ずつ場所を持つ）。
 * ソウルコアは各プレイヤー1個。ソウルコアを対象とした効果でなければライフやボイドには置かれない（総合ルール 5-7-3）。
 * 個数は各場所の合計（ソウルコア込み）で持ち、ソウルコアの場所は PlayerState.soul と Spirit.soul で持つ。
 */
import type { PlayerState } from './model'

/** コアの場所。card:ID はそのスピリット・ネクサスの上 */
export type CoreLoc = 'reserve' | 'trash' | 'life' | 'void' | `card:${string}`

/** ソウルコアの場所。field はどれかのカードの上（Spirit.soul=true） */
export type SoulLoc = 'reserve' | 'trash' | 'field'

export const LOC_LABEL = (loc: CoreLoc, cardName?: (id: string) => string): string => {
  if (loc.startsWith('card:')) return `「${cardName?.(loc.slice(5)) ?? '?'}」`
  return { reserve: 'リザーブ', trash: 'トラッシュ', life: 'ライフ', void: 'ボイド' }[loc as 'reserve']
}

export const soulOf = (p: PlayerState): SoulLoc => p.soul ?? 'reserve'

export function soulAt(p: PlayerState, loc: CoreLoc): boolean {
  if (loc === 'reserve' || loc === 'trash') return soulOf(p) === loc
  if (loc.startsWith('card:')) return !!p.spirits.find((s) => s.id === loc.slice(5))?.soul
  return false
}

export function countAt(p: PlayerState, loc: CoreLoc): number {
  if (loc === 'reserve') return p.reserve
  if (loc === 'trash') return p.trash
  if (loc === 'life') return p.life
  if (loc === 'void') return Number.POSITIVE_INFINITY
  return p.spirits.find((s) => s.id === loc.slice(5))?.cores ?? 0
}

function add(p: PlayerState, loc: CoreLoc, d: number): PlayerState {
  if (d === 0 || loc === 'void') return p
  if (loc === 'reserve') return { ...p, reserve: p.reserve + d }
  if (loc === 'trash') return { ...p, trash: p.trash + d }
  if (loc === 'life') return { ...p, life: p.life + d }
  const id = loc.slice(5)
  return { ...p, spirits: p.spirits.map((s) => (s.id === id ? { ...s, cores: s.cores + d } : s)) }
}

function placeSoul(p: PlayerState, loc: CoreLoc): PlayerState {
  const id = loc.startsWith('card:') ? loc.slice(5) : null
  return {
    ...p,
    soul: id ? 'field' : (loc as SoulLoc),
    spirits: p.spirits.map((s) => (s.id === id ? { ...s, soul: true } : s.soul ? { ...s, soul: false } : s)),
  }
}

/**
 * soul: 'only' ソウルコアだけを動かす／'avoid' 通常のコアだけ／'auto' 通常のコアを優先し、足りなければソウルコアも使う
 */
export type SoulMode = 'only' | 'avoid' | 'auto'

export interface MoveResult {
  player: PlayerState
  moved: number
  soulMoved: boolean
}

export function moveCores(p: PlayerState, from: CoreLoc, to: CoreLoc, n: number, soul: SoulMode = 'auto'): MoveResult {
  if (from === to || n <= 0) return { player: p, moved: 0, soulMoved: false }
  if (to.startsWith('card:') && !p.spirits.some((s) => s.id === to.slice(5))) return { player: p, moved: 0, soulMoved: false }
  const soulHere = soulAt(p, from)
  const soulCanGo = to !== 'life' && to !== 'void'
  if (soul === 'only') {
    if (!soulHere || !soulCanGo) return { player: p, moved: 0, soulMoved: false }
    return { player: placeSoul(add(add(p, from, -1), to, 1), to), moved: 1, soulMoved: true }
  }
  const avail = countAt(p, from)
  const normal = Math.max(0, avail - (soulHere ? 1 : 0))
  const k = Math.min(n, normal)
  const useSoul = k < n && soulHere && soulCanGo && soul === 'auto'
  const total = k + (useSoul ? 1 : 0)
  if (total === 0) return { player: p, moved: 0, soulMoved: false }
  let next = add(add(p, from, -total), to, total)
  if (useSoul) next = placeSoul(next, to)
  return { player: next, moved: total, soulMoved: useSoul }
}

/** カードがフィールドを離れるとき、乗っていたソウルコアの行き先を正す（コアはすでに移した後に呼ぶ） */
export function cardLeaves(p: PlayerState, id: string): PlayerState {
  const sp = p.spirits.find((s) => s.id === id)
  let next = { ...p, spirits: p.spirits.filter((s) => s.id !== id) }
  if (sp?.soul) next = { ...next, soul: 'reserve' }
  return next
}
