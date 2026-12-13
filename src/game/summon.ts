import type { CardDef } from './cards'
import type { GameEvent, Side } from './model'

/** 召喚・配置の内容（シートやすぐ出すボタンから） */
export interface SummonSpec {
  /** 省略時は「スピリットN」 */
  name?: string
  baseBP: number
  cost: number
  cores: number
  card?: CardDef
}

export interface QuickSummon {
  key: string
  label: string
  sub: string
  spec: SummonSpec
}

/** 名前付きで覚えるべき設定があるか（コストだけ・ネクサスだけなら名前は毎回振り直す） */
const hasDef = (c?: CardDef) =>
  !!c &&
  Object.entries(c).some(([k, v]) => k !== 'cost' && k !== 'kind' && k !== 'color' && v !== undefined && !(Array.isArray(v) && v.length === 0))

export function quickLabel(spec: SummonSpec): { label: string; sub: string } {
  const nexus = spec.card?.kind === 'nexus'
  return {
    label: spec.name ?? (nexus ? 'ネクサス' : `BP${spec.baseBP}`),
    sub: [spec.name && !nexus ? `BP${spec.baseBP}` : '', spec.cost > 0 ? `コスト${spec.cost}` : '', `●${spec.cores}`].filter(Boolean).join(' '),
  }
}

/** 名前なしでも引き継ぐもの（種類と色）だけ残す */
function bareCard(c?: CardDef): CardDef | undefined {
  if (!c) return undefined
  const out: CardDef = {}
  if (c.kind === 'nexus') out.kind = 'nexus'
  if (c.color) out.color = c.color
  return Object.keys(out).length ? out : undefined
}

/** この対戦で最近出したもの（同じ内容はまとめる） */
export function recentSummons(events: GameEvent[], side: Side, limit = 3): QuickSummon[] {
  const out: QuickSummon[] = []
  const seen = new Set<string>()
  for (let i = events.length - 1; i >= 0 && out.length < limit; i--) {
    const e = events[i]
    if (e.type !== 'addSpirit' || e.side !== side) continue
    const named = hasDef(e.card)
    const spec: SummonSpec = {
      name: named ? e.name : undefined,
      baseBP: e.baseBP,
      cost: e.cost ?? 0,
      cores: e.cores,
      card: named ? e.card : bareCard(e.card),
    }
    const key = JSON.stringify(spec)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ key, ...quickLabel(spec), spec })
  }
  return out
}

export interface RecentMagic {
  key: string
  name: string
  cost: number
  timing: 'main' | 'flash'
  soul?: boolean
}

/** この対戦で最近使ったマジック（同じ名前・コストはまとめる） */
export function recentMagics(events: GameEvent[], side: Side, limit = 4): RecentMagic[] {
  const out: RecentMagic[] = []
  const seen = new Set<string>()
  for (let i = events.length - 1; i >= 0 && out.length < limit; i--) {
    const e = events[i]
    if (e.type !== 'useMagic' || e.side !== side) continue
    const key = `${e.name}|${e.cost}|${e.timing}|${e.soul ? 1 : 0}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ key, name: e.name, cost: e.cost, timing: e.timing, soul: e.soul })
  }
  return out
}
