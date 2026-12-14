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

describe('マイカードの受け渡し', () => {
  it('書き出して読み込むと同じ内容（日本語の名前も）', async () => {
    const { exportCards, importCards } = await import('./learn')
    const fx = [{ id: 'e', kind: 'bp' as const, minLv: 2, cond: { t: 'myLifeLe' as const, n: 2 }, target: 'mine' as const, value: 1000 }]
    const cards = [{ id: 'x', name: '炎の竜', baseBP: 5000, def: { lvCosts: [1, 3], lvBPs: [5000, 8000], color: 'red' as const, effects: fx } }]
    const back = importCards(exportCards(cards), id)!
    expect(back.map(({ name, baseBP, def }) => ({ name, baseBP, def }))).toEqual([{ name: '炎の竜', baseBP: 5000, def: cards[0].def }])
  })
  it('壊れたコード・おかしな効果は捨てる', async () => {
    const { importCards } = await import('./learn')
    expect(importCards('hello', id)).toBeNull()
    expect(importCards('BPT1:@@@', id)).toBeNull()
    const bad = 'BPT1:' + btoa(JSON.stringify([['A', 3000, { effects: [{ id: 'z', kind: 'evil', minLv: 1 }], color: 'pink', lvCosts: ['x'] }], [123, 1]]))
    expect(importCards(bad, id)).toEqual([{ id: expect.any(String), name: 'A', baseBP: 3000, def: {} }])
  })
  it('同じ名前は読み込んだ方で上書き', async () => {
    const { mergeCards } = await import('./learn')
    const r = mergeCards([{ id: '1', name: 'A', baseBP: 1, def: {} }, { id: '2', name: 'B', baseBP: 2, def: {} }], [{ id: '3', name: 'A', baseBP: 9, def: {} }])
    expect(r.map((c) => `${c.name}${c.baseBP}`)).toEqual(['A9', 'B2'])
  })
})
