import { describe, expect, it } from 'vitest'
import { cardKey, evaluate } from './cards'
import { DEFAULT_SETUP, replay, type GameEvent } from './model'

const add = (id: string, cores = 1, extra: Partial<Extract<GameEvent, { type: 'addSpirit' }>> = {}): GameEvent => ({
  type: 'addSpirit',
  side: 'me',
  id,
  name: id,
  baseBP: 5000,
  cores,
  ...extra,
})

describe('自動消滅', () => {
  it('コアを減らして Lv1 コストを下回ると消滅し、コアはリザーブへ', () => {
    const mid = replay(DEFAULT_SETUP, [add('a', 1), { type: 'spiritCore', side: 'me', id: 'a', delta: -1 }])
    // コアの移動中は消滅待ち（まだ場に残る）
    expect(mid.state.players.me.spirits).toHaveLength(1)
    const { state, log } = replay(DEFAULT_SETUP, [add('a', 1), { type: 'spiritCore', side: 'me', id: 'a', delta: -1 }, { type: 'nextStep' }])
    expect(state.players.me.spirits).toHaveLength(0)
    expect(state.players.me.reserve).toBe(4)
    expect(log.at(-1)!.notes.join()).toContain('消滅')
  })

  it('コア移動で移動元が消滅する', () => {
    const { state } = replay(DEFAULT_SETUP, [add('a', 1), add('b', 1), { type: 'moveCore', side: 'me', from: 'a', to: 'b' }, { type: 'nextStep' }])
    expect(state.players.me.spirits.map((s) => [s.id, s.cores])).toEqual([['b', 2]])
  })

  it('Lv1コスト2のスピリットは1個で消滅。自動消滅オフなら残る', () => {
    const a = replay(DEFAULT_SETUP, [add('a', 2, { card: { lvCosts: [2, 4] } }), { type: 'spiritCore', side: 'me', id: 'a', delta: -1 }, { type: 'nextStep' }])
    expect(a.state.players.me.spirits).toHaveLength(0)
    const b = replay(DEFAULT_SETUP, [
      add('a', 2, { card: { lvCosts: [2, 4], noDeplete: true } }),
      { type: 'spiritCore', side: 'me', id: 'a', delta: -1 },
    ])
    expect(b.state.players.me.spirits).toHaveLength(1)
  })

  it('ネクサスはコア0でも残る', () => {
    const { state } = replay(DEFAULT_SETUP, [add('n', 1, { card: { kind: 'nexus' } }), { type: 'spiritCore', side: 'me', id: 'n', delta: -1 }])
    expect(state.players.me.spirits).toHaveLength(1)
  })

  it('置き換え中に一時的に0個になっても、コアを戻せば消滅しない', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a', 1),
      { type: 'core', side: 'me', from: 'card:a', to: 'reserve', n: 1 },
      { type: 'core', side: 'me', from: 'reserve', to: 'card:a', n: 1, soul: true },
      { type: 'nextStep' },
    ])
    expect(state.players.me.spirits).toHaveLength(1)
    expect(state.players.me.spirits[0].soul).toBe(true)
  })
})

describe('Lv と条件付き効果', () => {
  it('コア数で Lv と BP が変わる', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a', 1, { card: { lvCosts: [1, 3], lvBPs: [3000, 6000] } }),
      { type: 'spiritCore', side: 'me', id: 'a', delta: 2 },
    ])
    const ev = evaluate(state).get(cardKey('me', 'a'))!
    expect(ev.lv).toBe(2)
    expect(ev.total).toBe(6000)
  })

  it('ライフ2以下で有効になるネクサス効果（メモ・全体BP）', () => {
    const nexus: GameEvent = add('n', 0, {
      card: {
        kind: 'nexus',
        effects: [
          { id: 'e1', kind: 'note', minLv: 1, cond: { t: 'myLifeLe', n: 2 }, text: '軽減+1' },
          { id: 'e2', kind: 'bp', minLv: 1, cond: { t: 'myLifeLe', n: 2 }, target: 'mine', value: 1000 },
        ],
      },
    })
    const base = [nexus, add('a', 1)]
    const before = evaluate(replay(DEFAULT_SETUP, base).state)
    expect(before.get(cardKey('me', 'a'))!.total).toBe(5000)
    expect(before.get(cardKey('me', 'n'))!.effects.every((e) => !e.active)).toBe(true)

    const r = replay(DEFAULT_SETUP, [...base, { type: 'life', side: 'me', delta: -3 }])
    const after = evaluate(r.state)
    expect(after.get(cardKey('me', 'a'))!.total).toBe(6000)
    expect(after.get(cardKey('me', 'n'))!.effects.every((e) => e.active)).toBe(true)
    expect(r.log.at(-1)!.notes.some((n) => n.includes('軽減+1') && n.includes('有効'))).toBe(true)
  })

  it('アタック時の誘発をお知らせする', () => {
    const { log } = replay(DEFAULT_SETUP, [
      add('a', 1, { card: { effects: [{ id: 't', kind: 'trigger', minLv: 1, on: 'attack', text: '1枚ドロー' }] } }),
      { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' },
    ])
    expect(log.at(-1)!.notes.join()).toContain('1枚ドロー')
  })

  it('修整の期限を後から変更できる', () => {
    const { state } = replay(DEFAULT_SETUP, [
      add('a'),
      { type: 'addMod', side: 'me', id: 'a', modId: 'm', value: 2000, expiry: 'turnEnd' },
      { type: 'setModExpiry', side: 'me', id: 'a', modId: 'm', expiry: 'permanent' },
      { type: 'nextStep', until: 'start' },
    ])
    expect(state.players.me.spirits[0].mods).toHaveLength(1)
  })
})

describe('召喚コスト', () => {
  it('コストをリザーブからトラッシュへ払ってからコアを置く', () => {
    const { state, log } = replay(DEFAULT_SETUP, [add('a', 1, { cost: 2 })])
    expect(state.players.me.reserve).toBe(1)
    expect(state.players.me.trash).toBe(2)
    expect(state.players.me.spirits[0].cores).toBe(1)
    expect(log[0].text).toContain('コスト2')
  })
})

describe('かんたん（コア管理オフ）の Lv', () => {
  const easy = { ...DEFAULT_SETUP, coreEnabled: false }
  it('Lv を押して選ぶと、その Lv の BP と Lv条件の効果になる。登録した Lv の数を超えない', () => {
    const fx = [{ id: 'e', kind: 'bp' as const, minLv: 2, cond: { t: 'always' as const }, target: 'self' as const, value: 1000 }]
    const base = [add('a', 0, { card: { lvBPs: [3000, 5000], effects: fx } })]
    const lv1 = evaluate(replay(easy, base).state).get(cardKey('me', 'a'))!
    expect([lv1.lv, lv1.total]).toEqual([1, 3000])
    const lv2 = evaluate(replay(easy, [...base, { type: 'editSpirit', side: 'me', id: 'a', lv: 2 }]).state).get(cardKey('me', 'a'))!
    expect([lv2.lv, lv2.total]).toEqual([2, 6000])
    const over = evaluate(replay(easy, [...base, { type: 'editSpirit', side: 'me', id: 'a', lv: 5 }]).state).get(cardKey('me', 'a'))!
    expect(over.lv).toBe(2)
  })
})
