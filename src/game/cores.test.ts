import { describe, expect, it } from 'vitest'
import { evaluate, cardKey } from './cards'
import { DEFAULT_SETUP, replay, type GameEvent } from './model'

const add = (id: string, cores = 1, extra: Partial<Extract<GameEvent, { type: 'addSpirit' }>> = {}): GameEvent => ({
  type: 'addSpirit', side: 'me', id, name: id, baseBP: 5000, cores, ...extra,
})
const opp = (id: string): GameEvent => ({ type: 'addSpirit', side: 'opp', id, name: id, baseBP: 3000, cores: 1 })

describe('ソウルコア', () => {
  it('最初はリザーブにある', () => {
    const { state } = replay(DEFAULT_SETUP, [])
    expect(state.players.me.soul).toBe('reserve')
  })

  it('ドラッグでスピリットに置ける。真界放なら Lv2', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a', 1, { card: { lvCosts: [1, 4], lvBPs: [3000, 6000], shinkaiho: true } }),
      { type: 'core', side: 'me', from: 'reserve', to: 'card:a', n: 1, soul: true },
    ])
    expect(state.players.me.soul).toBe('field')
    expect(state.players.me.spirits[0].soul).toBe(true)
    expect(state.players.me.spirits[0].cores).toBe(2)
    expect(evaluate(state).get(cardKey('me', 'a'))!.total).toBe(6000)
  })

  it('リザーブを減らしても（ボイドへ）ソウルコアは残る', () => {
    const { state } = replay(DEFAULT_SETUP, [{ type: 'reserve', side: 'me', delta: -4 }])
    expect(state.players.me.reserve).toBe(1)
    expect(state.players.me.soul).toBe('reserve')
  })

  it('ソウルコアはライフに置けない', () => {
    const { state, log } = replay(DEFAULT_SETUP, [{ type: 'core', side: 'me', from: 'reserve', to: 'life', n: 1, soul: true }])
    expect(state.players.me.life).toBe(5)
    expect(log[0].notes.join()).toContain('ソウルコア')
  })

  it('ソウルコアだけのスピリットのコアを減らすとソウルコアがリザーブへ戻り消滅', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a', 0),
      { type: 'core', side: 'me', from: 'reserve', to: 'card:a', n: 1, soul: true },
      { type: 'spiritCore', side: 'me', id: 'a', delta: -1 },
      { type: 'nextStep' },
    ])
    expect(state.players.me.spirits).toHaveLength(0)
    expect(state.players.me.soul).toBe('reserve')
    expect(state.players.me.reserve).toBe(4)
  })

  it('破壊されるとソウルコアはリザーブへ、リフレッシュでトラッシュのソウルコアも戻る', () => {
    const r = replay(DEFAULT_SETUP, [
      add('a', 1),
      { type: 'core', side: 'me', from: 'reserve', to: 'card:a', n: 1, soul: true },
      { type: 'removeSpirit', side: 'me', id: 'a' },
    ])
    expect(r.state.players.me.soul).toBe('reserve')
    const t = replay(DEFAULT_SETUP, [{ type: 'core', side: 'me', from: 'reserve', to: 'trash', n: 1, soul: true }, { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }])
    expect(t.state.players.me.soul).toBe('reserve')
  })
})

describe('バトル', () => {
  it('アタック→ブロック→負けた方を破壊してバトル終了', () => {
    const { state, log } = replay(DEFAULT_SETUP, [
      add('a'),
      opp('b'),
      { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' },
      { type: 'exhaust', side: 'opp', id: 'b', state: 'exhausted', reason: 'block' },
    ])
    expect(state.battle).toEqual({ attacker: { side: 'me', id: 'a' }, blocker: { side: 'opp', id: 'b' } })
    const r = replay(DEFAULT_SETUP, [
      add('a'), opp('b'),
      { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' },
      { type: 'exhaust', side: 'opp', id: 'b', state: 'exhausted', reason: 'block' },
      { type: 'endBattle', destroy: [{ side: 'opp', id: 'b' }] },
    ])
    expect(r.state.players.opp.spirits).toHaveLength(0)
    expect(r.state.battle).toBeNull()
    expect(r.log.at(-1)!.text).toContain('破壊')
    expect(log).toHaveLength(4)
  })

  it('ブロックされなければライフを減らす（コアはリザーブへ）', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a'),
      { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' },
      { type: 'endBattle', damage: { side: 'opp', n: 2 } },
    ])
    expect(state.players.opp.life).toBe(3)
    expect(state.players.opp.reserve).toBe(6)
  })
})
