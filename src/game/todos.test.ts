import { describe, expect, it } from 'vitest'
import { DEFAULT_SETUP, replay, type GameEvent } from './model'

const atk = { id: 'e1', kind: 'trigger' as const, on: 'attack' as const, text: '1枚ドロー', minLv: 1 }
const summon = (side: 'me' | 'opp', id: string, effects: unknown[] = []): GameEvent => ({
  type: 'addSpirit', side, id, name: id, baseBP: 5000, cores: 1, card: { effects: effects as never },
})
// 先攻（自分）ターン1 → ターン2（相手）→ ターン3（自分）のメインへ
const toTurn3: GameEvent[] = [
  { type: 'nextStep', until: 'main' },
  { type: 'nextStep', until: 'main' },
  { type: 'nextStep', until: 'main' },
]

describe('やること（忘れ防止）', () => {
  it('メインに入るとターン開始の作業が出て、ステップを進めると消える', () => {
    const { state } = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }])
    expect(state.todos?.map((t) => t.text)).toEqual(['自分のターン開始：ドロー1枚（実物も）'])
    const r2 = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, { type: 'nextStep' }])
    expect(r2.state.todos?.some((t) => t.kind === 'turn')).toBe(false)
  })

  it('ターン終了で次のターンのメインまで進むと、そのターンの開始作業が出る', () => {
    const { state } = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }])
    expect(state.todos?.map((t) => t.text)).toEqual(['相手のターン開始：ドロー1枚・コア+1・回復・トラッシュのコアをリザーブへ（実物も）'])
  })

  it('アタック時効果はバトル中だけ残り、確認済みにすると消える', () => {
    const base: GameEvent[] = [summon('me', 'a', [atk]), ...toTurn3, { type: 'nextStep', until: 'attack' }, { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' }]
    const { state } = replay(DEFAULT_SETUP, base)
    const t = state.todos!.find((x) => x.kind === 'trigger')!
    expect(t.text).toContain('アタック時')
    expect(t.until).toBe('battle')
    expect(replay(DEFAULT_SETUP, [...base, { type: 'endBattle' }]).state.todos!.some((x) => x.kind === 'trigger')).toBe(false)
    expect(replay(DEFAULT_SETUP, [...base, { type: 'todoDone', id: t.id }]).state.todos!.some((x) => x.id === t.id)).toBe(false)
  })

  it('手書きメモは期限（次の相手ターン終了まで）で消える', () => {
    const memo: GameEvent = { type: 'todoAdd', side: 'opp', text: 'ブロック不可', expiry: 'turnEnd' }
    const r = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, memo])
    expect(r.state.todos!.find((t) => t.kind === 'memo')!.text).toBe('相手：ブロック不可')
    const r2 = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, memo, { type: 'nextStep', until: 'main' }])
    expect(r2.state.todos!.some((t) => t.kind === 'memo')).toBe(false)
    const keep: GameEvent = { type: 'todoAdd', side: 'me', text: '効果使用済み', expiry: 'oppTurnEnd' }
    const r3 = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, keep, { type: 'nextStep', until: 'main' }])
    expect(r3.state.todos!.some((t) => t.kind === 'memo')).toBe(true)
  })

  it('リプレイしても同じIDになる', () => {
    const evs: GameEvent[] = [{ type: 'nextStep', until: 'main' }, { type: 'todoAdd', side: 'me', text: 'x', expiry: 'permanent' }]
    expect(replay(DEFAULT_SETUP, evs).state.todos).toEqual(replay(DEFAULT_SETUP, evs).state.todos)
  })
})
