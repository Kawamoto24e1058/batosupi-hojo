import type { CardDef, Reduce } from './cards'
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

const KEYS = ['kind', 'cost', 'reduce', 'lvCosts', 'lvBPs', 'noDeplete', 'effects', 'color', 'symbols', 'shinkaiho'] as const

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

/** 覚えるマジック（名前・軽減前のコスト・軽減シンボル・タイミング） */
export interface LearnedMagic {
  id: string
  name: string
  cost: number
  reduce?: Reduce
  timing: 'main' | 'flash'
  soul?: boolean
}
export const MAX_MAGICS = 40

/** 名前を付けて使ったマジックを覚える（同じ名前は上書きして先頭へ）。変化がなければ null */
export function learnMagic(saved: LearnedMagic[], m: Omit<LearnedMagic, 'id'>, newId: () => string): LearnedMagic[] | null {
  const name = m.name.trim()
  if (!name) return null
  const i = saved.findIndex((x) => x.name === name)
  const prev = i >= 0 ? saved[i] : undefined
  const next: LearnedMagic = { id: prev?.id ?? newId(), name, cost: m.cost, timing: m.timing, ...(m.reduce ? { reduce: m.reduce } : {}), ...(m.soul ? { soul: true } : {}) }
  if (prev && i === 0 && JSON.stringify(prev) === JSON.stringify(next)) return null
  return [next, ...saved.filter((_, k) => k !== i)].slice(0, MAX_MAGICS)
}

// ---- 端末間の受け渡し（コードにして貼り付け） ----
const PREFIX = 'BPT1:'

function toB64(text: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin)
}
function fromB64(b64: string): string {
  const bin = atob(b64)
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** マイカードを1行のコードにする（自分で入れた名前・数値・メモだけ） */
export function exportCards(cards: LearnedCard[]): string {
  return PREFIX + toB64(JSON.stringify(cards.map((c) => [c.name, c.baseBP, c.def])))
}

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isNumArr = (v: unknown) => Array.isArray(v) && v.length <= 10 && v.every(isNum)
const COLORS = ['red', 'purple', 'green', 'white', 'yellow', 'blue']
const TRIGGERS = ['summon', 'attack', 'block', 'destroy', 'destroyedByOpp', 'exhaust', 'refresh', 'battleEnd', 'start', 'end', 'flash', 'main']
const CONDS = ['always', 'myLifeLe', 'oppLifeLe', 'myTurn', 'oppTurn', 'mySpiritsGe', 'exhausted', 'ready', 'soulHere']

function cleanEffect(e: unknown): CardDef['effects'] extends (infer T)[] | undefined ? T | null : never {
  if (!e || typeof e !== 'object') return null
  const o = e as Record<string, unknown>
  if (typeof o.id !== 'string' || !isNum(o.minLv)) return null
  const base = { id: o.id.slice(0, 40), minLv: Math.max(1, Math.min(5, o.minLv as number)), ...(o.once === true ? { once: true } : {}), ...(o.oncePerBattle === true ? { oncePerBattle: true } : {}) }
  const text = typeof o.text === 'string' ? o.text.slice(0, 40) : ''
  const cond = o.cond as Record<string, unknown> | undefined
  const okCond = !!cond && typeof cond.t === 'string' && CONDS.includes(cond.t) && (cond.n === undefined || isNum(cond.n))
  if (o.kind === 'trigger' && typeof o.on === 'string' && TRIGGERS.includes(o.on)) return { ...base, kind: 'trigger', on: o.on as never, text }
  if (o.kind === 'note' && okCond) return { ...base, kind: 'note', cond: cond as never, text }
  if (o.kind === 'bp' && okCond && isNum(o.value) && (o.target === 'self' || o.target === 'mine' || o.target === 'theirs'))
    return { ...base, kind: 'bp', cond: cond as never, target: o.target, value: o.value as number }
  return null
}

/** コードを読み込む。形がおかしいものは捨てる。読めなければ null */
export function importCards(code: string, newId: () => string): LearnedCard[] | null {
  const t = code.trim()
  if (!t.startsWith(PREFIX)) return null
  let raw: unknown
  try {
    raw = JSON.parse(fromB64(t.slice(PREFIX.length)))
  } catch {
    return null
  }
  if (!Array.isArray(raw)) return null
  const out: LearnedCard[] = []
  for (const row of raw.slice(0, MAX_LEARNED)) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || !isNum(row[1])) continue
    const name = row[0].trim().slice(0, 30)
    if (isDefaultName(name)) continue
    const d = (row[2] && typeof row[2] === 'object' ? row[2] : {}) as Record<string, unknown>
    const def: CardDef = {}
    if (d.kind === 'nexus' || d.kind === 'spirit') def.kind = d.kind
    if (isNum(d.cost)) def.cost = d.cost as number
    if (isNumArr(d.lvCosts)) def.lvCosts = d.lvCosts as number[]
    if (isNumArr(d.lvBPs)) def.lvBPs = d.lvBPs as number[]
    if (d.noDeplete === true) def.noDeplete = true
    if (typeof d.color === 'string' && COLORS.includes(d.color)) def.color = d.color as CardDef['color']
    if (isNum(d.symbols)) def.symbols = d.symbols as number
    if (d.reduce && typeof d.reduce === 'object') {
      const r: Record<string, number> = {}
      for (const c of COLORS) {
        const v = (d.reduce as Record<string, unknown>)[c]
        if (isNum(v) && (v as number) > 0) r[c] = Math.min(9, v as number)
      }
      if (Object.keys(r).length) def.reduce = r
    }
    if (d.shinkaiho === true) def.shinkaiho = true
    if (Array.isArray(d.effects)) {
      const fx = d.effects.slice(0, 20).map(cleanEffect).filter((x): x is NonNullable<typeof x> => !!x)
      if (fx.length) def.effects = fx
    }
    out.push({ id: newId(), name, baseBP: row[1] as number, def })
  }
  return out
}

/** 読み込んだカードを足す（同じ名前は読み込んだ方で上書き） */
export function mergeCards(saved: LearnedCard[], incoming: LearnedCard[]): LearnedCard[] {
  const names = new Set(incoming.map((c) => c.name))
  return [...incoming, ...saved.filter((c) => !names.has(c.name))].slice(0, MAX_LEARNED)
}
