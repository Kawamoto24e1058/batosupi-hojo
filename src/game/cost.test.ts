import { describe, expect, it } from 'vitest'
import { costCalc, fieldSymbols } from './cards'
import { learnMagic } from './learn'
import { recentMagics, recentSummons } from './summon'
import { DEFAULT_SETUP, replay, type GameEvent } from './model'

const add = (id: string, card: Extract<GameEvent, { type: 'addSpirit' }>['card'], cost = 0): GameEvent => ({
  type: 'addSpirit', side: 'me', id, name: id, baseBP: 3000, cores: 1, cost, card,
})

describe('コストの自動軽減', () => {
  it('公式マニュアルの例：赤3・緑1のフィールドで、コスト5・赤軽減2 → 3', () => {
    const { state } = replay({ ...DEFAULT_SETUP, reserve: 20 }, [
      add('a', { color: 'red' }), add('b', { color: 'red' }), add('c', { color: 'red' }), add('d', { color: 'green' }),
    ])
    const c = costCalc(state, 'me', 5, { red: 2 })
    expect(c.pay).toBe(3)
    expect(c.cut).toBe(2)
    expect(c.detail).toContain('赤2')
  })

  it('シンボルが足りなければその分だけ。色違いは数えない。0未満にはならない', () => {
    const { state } = replay(DEFAULT_SETUP, [add('a', { color: 'red' }), add('n', { kind: 'nexus', color: 'blue' })])
    expect(costCalc(state, 'me', 4, { red: 3 }).pay).toBe(3)
    expect(costCalc(state, 'me', 4, { red: 1, blue: 1 }).pay).toBe(2)
    expect(costCalc(state, 'me', 1, { red: 1, blue: 1 }).pay).toBe(0)
    expect(costCalc(state, 'me', 4, { green: 2 }).pay).toBe(4)
  })

  it('ダブルシンボルは2つ、「シンボル+1」の効果も数える。相手のカードは数えない', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a', { color: 'red', symbols: 2 }),
      add('b', { color: 'red', effects: [{ id: 'e', kind: 'note', minLv: 1, cond: { t: 'always' }, text: 'シンボル+1' }] }),
      { type: 'addSpirit', side: 'opp', id: 'x', name: 'x', baseBP: 1000, cores: 1, card: { color: 'red' } },
    ])
    expect(fieldSymbols(state, 'me').byColor.red).toBe(4)
    expect(costCalc(state, 'me', 6, { red: 5 }).pay).toBe(2)
  })

  it('色なしのカードは数えず、軽減が足りないときは unsure で知らせる。《継召》などは extra で引く', () => {
    const { state } = replay(DEFAULT_SETUP, [add('a', undefined)])
    const c = costCalc(state, 'me', 5, { red: 2 })
    expect(c.pay).toBe(5)
    expect(c.unsure).toBe(true)
    expect(costCalc(state, 'me', 5, { red: 2 }, 2).pay).toBe(3)
  })

  it('召喚：カードには軽減前のコスト、払うのは軽減後。最近出したものは軽減前で覚える', () => {
    const evs: GameEvent[] = [add('a', { color: 'red' }), add('b', { color: 'red', cost: 4, reduce: { red: 2 } }, 3)]
    const { state } = replay(DEFAULT_SETUP, evs)
    expect(state.players.me.spirits[1].cost).toBe(4)
    expect(state.players.me.trash).toBe(3)
    const r = recentSummons(evs, 'me')
    expect(r[0].spec.cost).toBe(4)
    expect(r[0].spec.card?.reduce).toEqual({ red: 2 })
  })
})

describe('マジックを覚える', () => {
  it('名前付きを先頭に上書きで覚え、同じなら null', () => {
    const id = () => 'id'
    const a = learnMagic([], { name: '火球', cost: 4, reduce: { red: 2 }, timing: 'flash' }, id)!
    expect(a).toHaveLength(1)
    expect(learnMagic(a, { name: '火球', cost: 4, reduce: { red: 2 }, timing: 'flash' }, id)).toBeNull()
    const b = learnMagic(a, { name: '火球', cost: 5, timing: 'flash' }, id)!
    expect(b[0].cost).toBe(5)
    expect(b[0].reduce).toBeUndefined()
    expect(learnMagic(b, { name: ' ', cost: 1, timing: 'main' }, id)).toBeNull()
  })

  it('最近使ったマジックは軽減前のコストで出す', () => {
    const evs: GameEvent[] = [{ type: 'useMagic', side: 'me', name: '火球', cost: 2, base: 4, reduce: { red: 2 }, timing: 'flash' }]
    expect(recentMagics(evs, 'me')[0]).toMatchObject({ cost: 4, reduce: { red: 2 } })
  })
})

describe('デッキの色', () => {
  it('色を決めていないカードはデッキの色・シンボル1で数え、カードの色・シンボル数が優先', () => {
    const setup = { ...DEFAULT_SETUP, deckColors: { me: 'red' as const } }
    const { state } = replay(setup, [add('a', undefined), add('b', undefined), add('c', { color: 'blue', symbols: 2 }), add('d', { color: null })])
    const f = fieldSymbols(state, 'me')
    expect(f.byColor).toEqual({ red: 3, blue: 2 })
    expect(f.unknown).toBe(0)
    expect(costCalc(state, 'me', 5, { red: 2 }).pay).toBe(3)
  })
})
