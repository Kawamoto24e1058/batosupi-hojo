/**
 * カードの Lv・条件付き効果（プレイヤーが自分で登録する）。
 * カード名・テキストのデータベースは持たない方針のため、効果は「条件＋結果」の汎用的な形で入力してもらう。
 * 総合ルール 9-1-4（常在型効果。条件を満たしている間だけ発揮するものを含む）・9-1-5（誘発型効果）を参考にした分類。
 */
import type { GameState, Side, Spirit } from './model'

export type CardKind = 'spirit' | 'nexus'

/** 効果が発揮される条件（常在型の「〜の間」） */
export type Cond =
  | { t: 'always' }
  | { t: 'myLifeLe'; n: number }
  | { t: 'oppLifeLe'; n: number }
  | { t: 'myTurn' }
  | { t: 'oppTurn' }
  | { t: 'mySpiritsGe'; n: number }
  | { t: 'exhausted' }
  | { t: 'ready' }
  | { t: 'soulHere' }

/** 誘発のタイミング（お知らせを出すだけ） */
/** summon〜end は自動でお知らせ。flash / main は自分で使う効果（バトル中・メインに「使う」ボタンを出す） */
export type TriggerOn =
  | 'summon' | 'attack' | 'block' | 'destroy' | 'destroyedByOpp' | 'exhaust' | 'refresh' | 'battleEnd' | 'start' | 'end'
  | 'flash' | 'main'
export const ACTIVATED: TriggerOn[] = ['flash', 'main']
/** 内容を書かずに登録したときの文言 */
export const triggerDefaultText = (on: TriggerOn) => (on === 'flash' ? 'フラッシュ効果' : on === 'main' ? 'メイン効果' : '効果を確認')

/** BP修整の対象：このカード／自分のスピリットすべて／相手のスピリットすべて */
export type EffectTarget = 'self' | 'mine' | 'theirs'

interface EffectBase {
  id: string
  /** この Lv 以上で発揮（「Lv2・Lv3」なら 2） */
  minLv: number
  /** 1ターンに1回（12-3-1） */
  once?: boolean
  /** 1バトルに1回（用語集 [Once per battle]） */
  oncePerBattle?: boolean
}
export type CardEffect =
  | (EffectBase & { kind: 'bp'; cond: Cond; target: EffectTarget; value: number })
  | (EffectBase & { kind: 'note'; cond: Cond; text: string })
  | (EffectBase & { kind: 'trigger'; on: TriggerOn; text: string })

/** カードに後から設定できる情報（召喚時に一緒に渡すこともできる） */
/** カードの色（枠の色に使う） */
export type CardColor = 'red' | 'purple' | 'green' | 'white' | 'yellow' | 'blue'
export const COLOR_LABEL: Record<CardColor, string> = { red: '赤', purple: '紫', green: '緑', white: '白', yellow: '黄', blue: '青' }

/** 軽減シンボル（色→数） */
export type Reduce = Partial<Record<CardColor, number>>
export const COLORS = Object.keys(COLOR_LABEL) as CardColor[]
export const reduceLabel = (r?: Reduce) =>
  COLORS.filter((c) => (r?.[c] ?? 0) > 0)
    .map((c) => `${COLOR_LABEL[c]}${r![c]}`)
    .join('・')

export interface CardDef {
  kind?: CardKind
  /** null＝色なしに戻した（同期で消えないよう undefined ではなく null） */
  color?: CardColor | null
  /** 召喚・配置コスト（カードに書かれた数字。軽減前） */
  cost?: number
  /** 軽減シンボル（色ごとの数。例 赤2・白1）。フィールドの同じ色のシンボルの数だけ自動で軽減する */
  reduce?: Reduce | null
  /** 各 Lv に必要なコア数（例 [1, 3, 5]） */
  lvCosts?: number[]
  /** 各 Lv の BP（例 [3000, 5000, 8000]）。指定時は基本BPのかわりに使う */
  lvBPs?: number[]
  /** コアが Lv1 コストを下回っても自動で消滅させない */
  noDeplete?: boolean
  effects?: CardEffect[]
  /** シンボルの数（ライフを減らす数。ダブルシンボルなら 2） */
  symbols?: number
  /** 《真界放》：ソウルコアが置かれていれば Lv2 として扱う（総合ルール 12-2-1-1） */
  shinkaiho?: boolean
}

export const TRIGGER_LABEL: Record<TriggerOn, string> = {
  summon: '召喚時・配置時',
  attack: 'アタック時',
  block: 'ブロック時',
  destroy: '破壊時',
  destroyedByOpp: '相手によって破壊されたとき',
  exhaust: '疲労したとき',
  refresh: '回復したとき',
  battleEnd: 'バトル終了時',
  start: '自分のターン開始時',
  end: '自分のエンドステップ',
  flash: '【フラッシュ】で使う',
  main: '【メイン】で使う',
}

export function condLabel(c: Cond): string {
  switch (c.t) {
    case 'always':
      return 'いつでも'
    case 'myLifeLe':
      return `自分のライフ${c.n}以下`
    case 'oppLifeLe':
      return `相手のライフ${c.n}以下`
    case 'myTurn':
      return '自分のターン'
    case 'oppTurn':
      return '相手のターン'
    case 'mySpiritsGe':
      return `自分のスピリット${c.n}体以上`
    case 'exhausted':
      return 'このカードが疲労中'
    case 'ready':
      return 'このカードが回復状態'
    case 'soulHere':
      return 'このカードにソウルコアがある'
  }
}

export const TARGET_LABEL: Record<EffectTarget, string> = {
  self: 'このスピリット',
  mine: '自分のスピリットすべて',
  theirs: '相手のスピリットすべて',
}

export function effectLabel(e: CardEffect): string {
  const lv = e.minLv > 1 ? `Lv${e.minLv}〜 ` : ''
  if (e.kind === 'trigger') return `${lv}${e.once ? '【1ターンに1回】' : ''}${e.oncePerBattle ? '【1バトルに1回】' : ''}『${TRIGGER_LABEL[e.on]}』${e.text}`
  const cond = e.cond.t === 'always' ? '' : `【${condLabel(e.cond)}】`
  if (e.kind === 'note') return `${lv}${cond}${e.text}`
  const v = e.value >= 0 ? `+${e.value}` : `−${Math.abs(e.value)}`
  return `${lv}${cond}${TARGET_LABEL[e.target]} BP${v}`
}

const isNexus = (s: Pick<Spirit, 'kind'>) => s.kind === 'nexus'

export function lvCostsOf(s: Spirit): number[] {
  if (s.lvCosts && s.lvCosts.length > 0) return s.lvCosts
  return isNexus(s) ? [0] : [1]
}

/** 登録してある Lv の数（各Lvのコア数・各LvのBPの長い方） */
export const maxLvOf = (s: Spirit) => Math.max(s.lvCosts?.length ?? 0, s.lvBPs?.length ?? 0, 1)

/**
 * コア数から Lv を求める（0 = Lv1 コストを満たしていない）。
 * コア管理オフ（かんたん）のときは、カードの Lv を押して選んだ値（なければ Lv1）
 */
export function lvOf(s: Spirit, coreEnabled: boolean): number {
  if (!coreEnabled) return Math.min(Math.max(s.lv ?? 1, 1), maxLvOf(s))
  let lv = 0
  const costs = lvCostsOf(s)
  costs.forEach((c, i) => {
    if (s.cores >= c) lv = i + 1
  })
  if (s.shinkaiho && s.soul && costs.length >= 2) lv = Math.max(lv, 2)
  return lv
}

export function baseBPOf(s: Spirit, coreEnabled: boolean): number {
  if (s.lvBPs && s.lvBPs.length > 0) {
    const lv = Math.min(Math.max(lvOf(s, coreEnabled), 1), s.lvBPs.length)
    return s.lvBPs[lv - 1]
  }
  return s.baseBP
}

/** Lv1 コストを満たさず、自動で消滅させるべきか（総合ルール：Lv1 コストを満たせないスピリットは消滅） */
export function shouldDeplete(s: Spirit, coreEnabled: boolean): boolean {
  return coreEnabled && !isNexus(s) && !s.noDeplete && lvOf(s, coreEnabled) === 0
}

const turnPlayer = (g: GameState): Side =>
  g.turn % 2 === 1 ? g.setup.firstPlayer : g.setup.firstPlayer === 'me' ? 'opp' : 'me'
const otherSide = (s: Side): Side => (s === 'me' ? 'opp' : 'me')

function holds(g: GameState, side: Side, card: Spirit, c: Cond): boolean {
  switch (c.t) {
    case 'always':
      return true
    case 'myLifeLe':
      return g.players[side].life <= c.n
    case 'oppLifeLe':
      return g.players[otherSide(side)].life <= c.n
    case 'myTurn':
      return turnPlayer(g) === side
    case 'oppTurn':
      return turnPlayer(g) !== side
    case 'mySpiritsGe':
      return g.players[side].spirits.filter((x) => !isNexus(x)).length >= c.n
    case 'exhausted':
      return card.exhausted
    case 'ready':
      return !card.exhausted
    case 'soulHere':
      return !!card.soul
    default:
      return false
  }
}

export function isActive(g: GameState, side: Side, card: Spirit, e: CardEffect): boolean {
  if (lvOf(card, g.setup.coreEnabled) < e.minLv) return false
  if (e.kind === 'trigger') return true
  return holds(g, side, card, e.cond)
}

export interface CardEval {
  lv: number
  base: number
  modSum: number
  /** 他のカード（または自分）の効果による BP 修整 */
  aura: { from: string; value: number; effectId: string }[]
  total: number
  effects: { effect: CardEffect; active: boolean }[]
}

export const cardKey = (side: Side, id: string) => `${side}:${id}`

/** 盤面全体の効果を評価して、各カードの Lv・BP 内訳を出す */
export function evaluate(g: GameState): Map<string, CardEval> {
  const out = new Map<string, CardEval>()
  const core = g.setup.coreEnabled
  for (const side of ['me', 'opp'] as Side[]) {
    for (const s of g.players[side].spirits) {
      const base = baseBPOf(s, core)
      const modSum = s.mods.reduce((a, m) => a + m.value, 0)
      out.set(cardKey(side, s.id), {
        lv: lvOf(s, core),
        base,
        modSum,
        aura: [],
        total: base + modSum,
        effects: (s.effects ?? []).map((effect) => ({ effect, active: isActive(g, side, s, effect) })),
      })
    }
  }
  for (const side of ['me', 'opp'] as Side[]) {
    for (const src of g.players[side].spirits) {
      const ev = out.get(cardKey(side, src.id))!
      for (const { effect, active } of ev.effects) {
        if (!active || effect.kind !== 'bp') continue
        const targets =
          effect.target === 'self'
            ? [{ side, s: src }]
            : (effect.target === 'mine' ? g.players[side] : g.players[otherSide(side)]).spirits.map((s) => ({
                side: effect.target === 'mine' ? side : otherSide(side),
                s,
              }))
        for (const t of targets) {
          if (isNexus(t.s)) continue
          const te = out.get(cardKey(t.side, t.s.id))!
          te.aura.push({ from: src.name, value: effect.value, effectId: effect.id })
          te.total += effect.value
        }
      }
    }
  }
  return out
}

/** 条件付き効果が有効・無効に切り替わったことをログ用に知らせる */
export function effectChangeNotes(before: GameState, after: GameState, nameOfSide: (s: Side) => string): string[] {
  const notes: string[] = []
  for (const side of ['me', 'opp'] as Side[]) {
    for (const a of after.players[side].spirits) {
      const b = before.players[side].spirits.find((x) => x.id === a.id)
      if (!b) continue
      for (const e of a.effects ?? []) {
        if (e.kind === 'trigger') continue
        const conditional = e.minLv > 1 || e.cond.t !== 'always'
        if (!conditional) continue
        const was = (b.effects ?? []).some((x) => x.id === e.id) && isActive(before, side, b, e)
        const now = isActive(after, side, a, e)
        if (was !== now) notes.push(`${nameOfSide(side)}「${a.name}」の効果「${effectLabel(e)}」が${now ? '有効' : '無効'}になりました`)
      }
    }
  }
  return notes
}

/** 誘発型効果のお知らせ */
export function triggerNotes(g: GameState, side: Side, card: Spirit, on: TriggerOn): string[] {
  return (card.effects ?? [])
    .filter((e) => e.kind === 'trigger' && e.on === on && lvOf(card, g.setup.coreEnabled) >= e.minLv)
    .map((e) => `🔔『${TRIGGER_LABEL[on]}』${g.setup.names[side]}「${card.name}」：${e.kind === 'trigger' ? e.text : ''}${e.once ? '（1ターンに1回）' : e.oncePerBattle ? '（1バトルに1回）' : ''}`)
}

/** 自分で使う効果（【フラッシュ】／【メイン】）で、いま使えるもの。1ターンに1回で使用済みのものは used=true */
export interface Activatable {
  side: Side
  card: Spirit
  effect: Extract<CardEffect, { kind: 'trigger' }>
  used: boolean
}
export function activatable(g: GameState, on: 'flash' | 'main', sides: Side[] = ['me', 'opp']): Activatable[] {
  const out: Activatable[] = []
  for (const side of sides)
    for (const card of g.players[side].spirits)
      for (const e of card.effects ?? [])
        if (e.kind === 'trigger' && e.on === on && lvOf(card, g.setup.coreEnabled) >= e.minLv)
          out.push({
            side,
            card,
            effect: e,
            used: (!!e.once && card.used?.[e.id] === g.turn) || (!!e.oncePerBattle && !!g.battle && card.usedBattle?.[e.id] === g.battleNo),
          })
  return out
}

/** 効果メモ「シンボル+1」などで増えるシンボル（条件を満たしている間だけ） */
const extraSymbols = (g: GameState, side: Side, s: Spirit) =>
  (s.effects ?? []).reduce((a, e) => {
    if (e.kind !== 'note' || !isActive(g, side, s, e)) return a
    const m = e.text.match(/シンボル\s*[+＋]\s*(\d)/)
    return a + (m ? Number(m[1]) : 0)
  }, 0)

/** カードの色：カードに設定した色、なければデッキの色 */
export const colorOf = (g: GameState, side: Side, s: Spirit): CardColor | undefined => s.color ?? g.setup.deckColors?.[side] ?? undefined

export interface FieldSymbols {
  /** 色ごとのシンボル数 */
  byColor: Partial<Record<CardColor, number>>
  /** 色を設定していないカードのシンボル（軽減には数えない） */
  unknown: number
}

/** 自分のフィールドのシンボルを色ごとに数える（スピリット・ネクサス。疲労していても数える） */
export function fieldSymbols(g: GameState, side: Side): FieldSymbols {
  const byColor: Partial<Record<CardColor, number>> = {}
  let unknown = 0
  for (const s of g.players[side].spirits) {
    const n = (s.symbols ?? 1) + extraSymbols(g, side, s)
    if (n <= 0) continue
    const c = colorOf(g, side, s)
    if (c) byColor[c] = (byColor[c] ?? 0) + n
    else unknown += n
  }
  return { byColor, unknown }
}

export interface CostCalc {
  /** 実際に払うコア数 */
  pay: number
  /** 軽減できた数（シンボル分） */
  cut: number
  /** 「5 − 軽減2（赤2）＝3」のような説明 */
  detail: string
  /** 色未設定のシンボルがあり、軽減が足りていない可能性 */
  unsure: boolean
}

/**
 * 実際に払うコストを計算する（総合ルール 11-1-1-3・11-2-1-4・11-3-1-4）。
 * 軽減シンボル1つにつき、自分のフィールドの同じ色のシンボル1つで1減らす（軽減シンボルの数まで）。
 * 軽減できるときは必ず軽減する（公式ルールマニュアル「If cost reduction is possible, you must apply it」）。
 * extra は《継召》など、ほかの軽減の数。
 */
export function costCalc(g: GameState, side: Side, cost: number, reduce?: Reduce | null, extra = 0): CostCalc {
  const f = fieldSymbols(g, side)
  let cut = 0
  const parts: string[] = []
  let short = false
  for (const c of COLORS) {
    const want = reduce?.[c] ?? 0
    if (want <= 0) continue
    const got = Math.min(want, f.byColor[c] ?? 0)
    if (got < want) short = true
    if (got > 0) parts.push(`${COLOR_LABEL[c]}${got}`)
    cut += got
  }
  const pay = Math.max(0, cost - cut - Math.max(0, extra))
  const minus = [cut > 0 ? `軽減${cut}（${parts.join('・')}）` : '', extra > 0 ? `その他${extra}` : ''].filter(Boolean)
  return {
    pay,
    cut,
    detail: minus.length ? `${cost} − ${minus.join(' − ')} ＝ ${pay}` : `${pay}`,
    unsure: short && f.unknown > 0,
  }
}
