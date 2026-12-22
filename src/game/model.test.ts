import { describe, expect, it } from 'vitest'
import { currentBP, DEFAULT_SETUP, replay, turnPlayerOf, type GameEvent } from './model'

const add = (side: 'me' | 'opp', id: string, bp = 5000, cores = 1): GameEvent => ({
  type: 'addSpirit',
  side,
  id,
  name: id,
  baseBP: bp,
  cores,
})

describe('ターン進行', () => {
  it('先攻1ターン目はコア・アタック・第2メインを飛ばす', () => {
    const steps: string[] = []
    const evs: GameEvent[] = []
    for (let i = 0; i < 5; i++) {
      evs.push({ type: 'nextStep' })
      steps.push(replay(DEFAULT_SETUP, evs).state.step)
    }
    expect(steps).toEqual(['draw', 'refresh', 'main', 'end', 'start'])
    const { state } = replay(DEFAULT_SETUP, evs)
    expect(state.turn).toBe(2)
    expect(turnPlayerOf(state.setup, 2)).toBe('opp')
  })

  it('2ターン目はコアステップでリザーブ+1、8ステップある', () => {
    const { state } = replay(DEFAULT_SETUP, [
      { type: 'nextStep', until: 'main' }, // T1 main
      { type: 'nextStep', until: 'main' }, // T2 main
    ])
    expect(state.turn).toBe(2)
    expect(state.players.opp.reserve).toBe(5)
    expect(state.players.me.reserve).toBe(4)
  })

  it('エターナルは第2メインがない', () => {
    const setup = { ...DEFAULT_SETUP, format: 'eternal' as const }
    const { state } = replay(setup, [
      { type: 'nextStep', until: 'attack' }, // T2 attack（T1にはアタックがない）
      { type: 'nextStep' },
    ])
    expect(state.turn).toBe(2)
    expect(state.step).toBe('end')
  })
})

describe('BP修整と期限', () => {
  it('このターン終了までの修整はエンドで消え、ずっとは残る', () => {
    const base: GameEvent[] = [
      { type: 'nextStep', until: 'main' },
      add('me', 'a'),
      { type: 'addMod', side: 'me', id: 'a', modId: 'm1', value: 3000, expiry: 'turnEnd' },
      { type: 'addMod', side: 'me', id: 'a', modId: 'm2', value: -1000, expiry: 'permanent' },
    ]
    expect(currentBP(replay(DEFAULT_SETUP, base).state.players.me.spirits[0])).toBe(7000)
    const r = replay(DEFAULT_SETUP, [...base, { type: 'nextStep', until: 'end' }])
    expect(currentBP(r.state.players.me.spirits[0])).toBe(4000)
    expect(r.log.at(-1)!.notes.join()).toContain('期限切れ')
  })

  it('自分のターンに付けた「次の相手ターン終了まで」は次ターンのエンドで消える', () => {
    const evs: GameEvent[] = [
      { type: 'nextStep', until: 'main' },
      add('me', 'a'),
      { type: 'addMod', side: 'me', id: 'a', modId: 'm', value: 2000, expiry: 'oppTurnEnd' },
      { type: 'nextStep', until: 'main' }, // T2（相手）
    ]
    expect(currentBP(replay(DEFAULT_SETUP, evs).state.players.me.spirits[0])).toBe(7000)
    const r = replay(DEFAULT_SETUP, [...evs, { type: 'nextStep', until: 'end' }])
    expect(currentBP(r.state.players.me.spirits[0])).toBe(5000)
  })

  it('相手ターン中に自分のスピリットへ付けた「次の相手ターン終了まで」は2ターン先', () => {
    const r = replay(DEFAULT_SETUP, [
      { type: 'nextStep', until: 'main' },
      add('me', 'a'),
      { type: 'nextStep', until: 'main' }, // T2 相手
      { type: 'addMod', side: 'me', id: 'a', modId: 'm', value: 2000, expiry: 'oppTurnEnd' },
    ])
    expect(r.state.players.me.spirits[0].mods[0].expiresAtTurn).toBe(4)
  })

  it('このバトル中の修整はバトル終了かアタックステップ終了で消える', () => {
    const evs: GameEvent[] = [
      { type: 'nextStep', until: 'main' },
      { type: 'nextStep', until: 'attack' }, // T2 attack
      add('opp', 'x'),
      { type: 'addMod', side: 'opp', id: 'x', modId: 'm', value: 3000, expiry: 'battle' },
    ]
    expect(currentBP(replay(DEFAULT_SETUP, [...evs, { type: 'endBattle' }]).state.players.opp.spirits[0])).toBe(5000)
    expect(currentBP(replay(DEFAULT_SETUP, [...evs, { type: 'nextStep' }]).state.players.opp.spirits[0])).toBe(5000)
  })
})

describe('コア', () => {
  it('召喚でリザーブから置き、除去でリザーブへ戻る', () => {
    const r1 = replay(DEFAULT_SETUP, [add('me', 'a', 5000, 3)])
    expect(r1.state.players.me.reserve).toBe(1)
    const r2 = replay(DEFAULT_SETUP, [add('me', 'a', 5000, 3), { type: 'removeSpirit', side: 'me', id: 'a' }])
    expect(r2.state.players.me.reserve).toBe(4)
  })

  it('ライフが減るとリザーブへ、リフレッシュでトラッシュがリザーブへ', () => {
    const r = replay(DEFAULT_SETUP, [
      { type: 'life', side: 'opp', delta: -2 },
      { type: 'trash', side: 'opp', delta: 3 },
      { type: 'nextStep', until: 'main' },
      { type: 'nextStep', until: 'main' }, // T2 相手: コア+1、リフレッシュでトラッシュ3→リザーブ
    ])
    expect(r.state.players.opp.life).toBe(3)
    expect(r.state.players.opp.trash).toBe(0)
    expect(r.state.players.opp.reserve).toBe(4 + 2 + 1)
  })

  it('リフレッシュはターンプレイヤーのスピリットだけ回復', () => {
    const r = replay(DEFAULT_SETUP, [
      { type: 'nextStep', until: 'main' }, // T1 自分（リフレッシュ済み）
      add('me', 'a'),
      add('opp', 'x'),
      { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted' },
      { type: 'exhaust', side: 'opp', id: 'x', state: 'heavy' },
      { type: 'nextStep', until: 'main' }, // T2 相手
    ])
    expect(r.state.players.me.spirits[0].exhausted).toBe(true)
    // 重疲労はリフレッシュ1回で疲労状態になる
    expect(r.state.players.opp.spirits[0].exhausted).toBe(true)
    expect(r.state.players.opp.spirits[0].heavy).toBe(false)
  })

  it('コア移動はスピリット間で1個ずつ動く', () => {
    const r = replay(DEFAULT_SETUP, [add('me', 'a', 5000, 2), add('me', 'b', 3000, 1), { type: 'moveCore', side: 'me', from: 'a', to: 'b' }])
    expect(r.state.players.me.spirits.map((s) => s.cores)).toEqual([1, 2])
    expect(r.state.players.me.reserve).toBe(1)
  })

  it('コア管理オフではコアを扱わない', () => {
    const setup = { ...DEFAULT_SETUP, coreEnabled: false }
    const r = replay(setup, [add('me', 'a', 5000, 3), { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }])
    expect(r.state.players.me.reserve).toBe(0)
    expect(r.state.players.me.spirits[0].cores).toBe(0)
  })
})

describe('ステップの自動進行', () => {
  const sp = (side: 'me' | 'opp', id: string): GameEvent => ({ type: 'addSpirit', side, id, name: id, baseBP: 3000, cores: 1 })
  // 自分先攻：ターン3（自分）のメインまで
  const toT3: GameEvent[] = [{ type: 'nextStep', until: 'main' }, sp('me', 'a'), { type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }]

  it('メインでアタックするとアタックステップへ、バトル後の召喚で第2メインへ', () => {
    const atk = replay(DEFAULT_SETUP, [...toT3, { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' }])
    expect(atk.state.step).toBe('attack')
    expect(atk.state.battle?.attacker.id).toBe('a')
    const done = replay(DEFAULT_SETUP, [...toT3, { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' }, { type: 'endBattle' }, sp('me', 'b')])
    expect(done.state.step).toBe('main2')
    expect(done.state.players.me.spirits).toHaveLength(2)
  })

  it('バトル中の召喚（フラッシュの効果など）や相手の操作ではステップを進めない', () => {
    const base: GameEvent[] = [...toT3, { type: 'exhaust', side: 'me', id: 'a', state: 'exhausted', reason: 'attack' }]
    expect(replay(DEFAULT_SETUP, [...base, sp('me', 'b')]).state.step).toBe('attack')
    expect(replay(DEFAULT_SETUP, [...base, { type: 'endBattle' }, sp('opp', 'x')]).state.step).toBe('attack')
  })

  it('相手のターン中でも自分の場の入力（召喚・コア）はそのまま受け付ける', () => {
    const { state } = replay(DEFAULT_SETUP, [{ type: 'nextStep', until: 'main' }, { type: 'nextStep', until: 'main' }, sp('me', 'b'), { type: 'spiritCore', side: 'me', id: 'b', delta: 1 }])
    expect(state.turn).toBe(2)
    expect(state.step).toBe('main')
    expect(state.players.me.spirits[0].cores).toBe(2)
  })
})
