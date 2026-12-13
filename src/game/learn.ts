import type { CardDef } from './cards'
import type { Spirit } from './model'

/** 覚える対象のカード（store の SavedCard と同じ形） */
export interface LearnedCard {
  id: string
  name: string
  baseBP: number
  def: CardDef
}

/** 自動で付く名前（「スピリット3」「ネクサス」）は覚えない */
export const isDefaultName = (name: string) => /^(スピリット|ネクサス)\d*$/.test(name.trim()) || !name.trim()

const KEYS = ['kind', 'cost', 'lvCosts', 'lvBPs', 'noDeplete', 'effects', 'color', 'symbols', 'shinkaiho'] as const

/** カードから、次の召喚に引き継ぐ設定だけを取り出す */
export function defOf(sp: Spirit): CardDef {
  const out: Record<string, unknown> = {}
  for (const k of KEYS) {
    const v = sp[k]
    if (v === undefined || v === null || v === false) continue
    if (Array.isArray(v) && v.length === 0) continue
    out[k] = v
  }
  return out as CardDef
}

export const MAX_LEARNED = 80

/**
 * 対戦中に名前を付けて設定したカードを、マイカードに自動で覚える（保存ボタンは不要）。
 * 同じ名前は新しい設定で上書きして先頭へ。変化がなければ null（保存しない）。
 */
export function learnCards(saved: LearnedCard[], spirits: Spirit[], newId: () => string): LearnedCard[] | null {
  let next = saved
  let changed = false
  for (const sp of spirits) {
    if (isDefaultName(sp.name)) continue
    const def = defOf(sp)
    const i = next.findIndex((c) => c.name === sp.name)
    const prev = i >= 0 ? next[i] : undefined
    if (prev && prev.baseBP === sp.baseBP && JSON.stringify(prev.def) === JSON.stringify(def)) continue
    const card: LearnedCard = { id: prev?.id ?? newId(), name: sp.name, baseBP: sp.baseBP, def }
    next = [card, ...next.filter((_, k) => k !== i)]
    changed = true
  }
  return changed ? next.slice(0, MAX_LEARNED) : null
}
