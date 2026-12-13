import { describe, expect, it } from 'vitest'
import { learnCards, defOf } from './learn'
import type { Spirit } from './model'

const sp = (name: string, extra: Partial<Spirit> = {}): Spirit => ({
  id: name, name, baseBP: 5000, cores: 1, exhausted: false, heavy: false, memo: '', mods: [], ...extra,
})
let n = 0
const id = () => `c${++n}`

describe('マイカードを自動で覚える', () => {
  it('名前を付けたカードだけ覚える', () => {
    const r = learnCards([], [sp('スピリット1'), sp('ネクサス', { kind: 'nexus' }), sp('炎の竜', { lvCosts: [1, 3], lvBPs: [5000, 8000] })], id)
    expect(r?.map((c) => c.name)).toEqual(['炎の竜'])
    expect(r?.[0].def).toEqual({ lvCosts: [1, 3], lvBPs: [5000, 8000] })
  })
  it('変化がなければ保存しない／設定が変わったら上書きして先頭へ', () => {
    const first = learnCards([], [sp('A'), sp('B')], id)!
    expect(learnCards(first, [sp('A'), sp('B')], id)).toBeNull()
    const fx = [{ id: 'e', kind: 'trigger' as const, on: 'attack' as const, text: 'x', minLv: 1 }]
    const r = learnCards(first, [sp('A', { effects: fx })], id)!
    expect(r[0].name).toBe('A')
    expect(r[0].id).toBe(first.find((c) => c.name === 'A')!.id)
    expect(r).toHaveLength(2)
  })
  it('色なし（null）や空の配列は引き継がない', () => {
    expect(defOf(sp('A', { color: null, effects: [], noDeplete: false }))).toEqual({})
  })
})
