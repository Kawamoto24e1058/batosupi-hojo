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
  const TR = { ...DEFAULT_SETUP, turnReminder: true }
  it('ターン開始のお知らせは初期設定ではオフ', () => {
    const { state } = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }])
    expect(state.todos?.some((t) => t.kind === 'turn')).toBeFalsy()
  })

  it('オンにするとメインに入るとターン開始の作業が出て、ステップを進めると消える', () => {
    const { state } = replay(TR, [{ type: 'nextStep', until: 'main' }])
    expect(state.todos?.map((t) => t.text)).toEqual(['自分のターン開始：ドロー1枚（実物も）'])
    const r2 = replay(TR, [{ type: 'nextStep', until: 'main' }, { type: 'nextStep' }])
    expect(r2.state.todos?.some((t) => t.kind === 'turn')).toBe(false)
  })

  it('ターン終了で次のターンのメインまで進むと、そのターンの開始作業が出る', () => {
    const { state } = replay(TR, [{ type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }])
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

describe('マジック・自分で使う効果', () => {
  const main1: GameEvent = { type: 'nextStep', until: 'main' }
  it('コストをリザーブからトラッシュへ払う（ソウルコアは避ける）', () => {
    const { state, log } = replay(DEFAULT_SETUP, [main1, { type: 'useMagic', side: 'me', name: 'X', cost: 3, timing: 'main' }])
    expect(state.players.me.reserve).toBe(1)
    expect(state.players.me.trash).toBe(3)
    expect(state.players.me.soul).toBe('reserve')
    expect(log[1].text).toContain('マジック「X」')
  })
  it('足りないときはお知らせ', () => {
    const { log } = replay(DEFAULT_SETUP, [main1, { type: 'useMagic', side: 'me', name: 'X', cost: 5, timing: 'main' }])
    expect(log[1].notes.join()).toContain('足りません')
  })
  it('ソウルマジックはソウルコアだけで払う', () => {
    const { state } = replay(DEFAULT_SETUP, [main1, { type: 'useMagic', side: 'me', name: 'X', cost: 4, timing: 'flash', soul: true }])
    expect(state.players.me.soul).toBe('trash')
    expect(state.players.me.reserve).toBe(3)
  })
  it('1ターンに1回の効果は使ったターンだけ使用済み', async () => {
    const { activatable } = await import('./cards')
    const fx = { id: 'f', kind: 'trigger' as const, on: 'flash' as const, text: 'BP+2000', minLv: 1, once: true }
    const evs: GameEvent[] = [summon('me', 'a', [fx]), main1, { type: 'useEffect', side: 'me', id: 'a', effectId: 'f' }]
    expect(activatable(replay(DEFAULT_SETUP, evs).state, 'flash')[0].used).toBe(true)
    expect(activatable(replay(DEFAULT_SETUP, [...evs, { type: 'nextStep', until: 'main' }]).state, 'flash')[0].used).toBe(false)
  })
})

describe('重疲労・期限の表示', () => {
  it('重疲労はリフレッシュで疲労に戻る', () => {
    const evs: GameEvent[] = [{ type: 'nextStep', until: 'main' }, summon('me', 'a'), { type: 'exhaust', side: 'me', id: 'a', state: 'heavy' }]
    const s1 = replay(DEFAULT_SETUP, evs).state.players.me.spirits[0]
    expect([s1.heavy, s1.exhausted]).toEqual([true, true])
    // 自分のターン3のリフレッシュまで進める
    const s2 = replay(DEFAULT_SETUP, [...evs, { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }]).state.players.me.spirits[0]
    expect([s2.heavy, s2.exhausted]).toEqual([false, true])
  })
  it('期限は消えるターンを具体的に出す', async () => {
    const { expiryText } = await import('./reminders')
    const { state } = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }])
    expect(expiryText(state, 'me', 'turnEnd').detail).toBe('ターン1（自分）のエンドで消える')
    expect(expiryText(state, 'me', 'oppTurnEnd').detail).toBe('ターン2（相手）のエンドで消える')
    // 相手のカードにとっての「次の相手ターン」＝次の自分のターン
    expect(expiryText(state, 'opp', 'oppTurnEnd').detail).toBe('ターン3（自分）のエンドで消える')
  })
})

describe('お知らせのタイミング（追加分）', () => {
  const fx = (on: string, extra = {}) => ({ id: on, kind: 'trigger' as const, on: on as never, text: on, minLv: 1, ...extra })
  const setup: GameEvent[] = [
    summon('me', 'a', [fx('exhaust'), fx('refresh'), fx('battleEnd'), fx('destroyedByOpp')]),
    summon('opp', 'b'),
    ...toTurn3,
    { type: 'nextStep', until: 'attack' },
    { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' },
  ]
  it('アタックで疲労したとき、バトル終了時がお知らせになる', () => {
    const { log } = replay(DEFAULT_SETUP, [...setup, { type: 'endBattle' }])
    expect(log.at(-2)!.notes.join()).toContain('疲労したとき')
    expect(log.at(-1)!.notes.join()).toContain('バトル終了時')
  })
  it('BPで負けて破壊されると「相手によって破壊されたとき」も出る', () => {
    const { log } = replay(DEFAULT_SETUP, [...setup, { type: 'endBattle', destroy: [{ side: 'me', id: 'a' }] }])
    expect(log.at(-1)!.notes.join()).toContain('相手によって破壊されたとき')
  })
  it('自分の効果で破壊したときは出ない、相手の効果なら出る', () => {
    const base: GameEvent[] = [summon('me', 'a', [fx('destroyedByOpp')])]
    expect(replay(DEFAULT_SETUP, [...base, { type: 'removeSpirit', side: 'me', id: 'a', by: 'me' }]).log.at(-1)!.notes.join()).not.toContain('相手によって')
    expect(replay(DEFAULT_SETUP, [...base, { type: 'removeSpirit', side: 'me', id: 'a', by: 'opp' }]).log.at(-1)!.notes.join()).toContain('相手によって')
  })
  it('リフレッシュで回復したときが出る', () => {
    const { log } = replay(DEFAULT_SETUP, [...setup, { type: 'endBattle' }, { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }])
    expect(log.at(-1)!.notes.join()).toContain('回復したとき')
  })
  it('1バトルに1回は次のバトルで使える', async () => {
    const { activatable } = await import('./cards')
    const evs: GameEvent[] = [
      summon('me', 'c', [fx('flash', { oncePerBattle: true })]),
      summon('me', 'd'),
      ...toTurn3,
      { type: 'nextStep', until: 'attack' },
      { type: 'exhaust', side: 'me', id: 'd', state: 'exhausted', reason: 'attack' },
      { type: 'useEffect', side: 'me', id: 'c', effectId: 'flash' },
    ]
    expect(activatable(replay(DEFAULT_SETUP, evs).state, 'flash')[0].used).toBe(true)
    const next: GameEvent[] = [...evs, { type: 'endBattle' }, { type: 'exhaust', side: 'me', id: 'c', state: 'exhausted', reason: 'attack' }]
    expect(activatable(replay(DEFAULT_SETUP, next).state, 'flash')[0].used).toBe(false)
  })
})
