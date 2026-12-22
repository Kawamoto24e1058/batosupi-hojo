import { baseBPOf, effectChangeNotes, shouldDeplete, triggerNotes, type CardColor, type CardDef, type Reduce, type TriggerOn } from './cards'
import { cardLeaves, LOC_LABEL, moveCores, soulOf, type CoreLoc, type SoulLoc, type SoulMode } from './cores'
import { INITIAL_LIFE, INITIAL_RESERVE, STEP_LABEL, stepsForTurn, type Format, type StepId } from './rules'

export type Side = 'me' | 'opp'
export const SIDE_LABEL: Record<Side, string> = { me: '自分', opp: '相手' }
export const other = (s: Side): Side => (s === 'me' ? 'opp' : 'me')

/** 修整の期限 */
export type Expiry = 'battle' | 'turnEnd' | 'oppTurnEnd' | 'permanent'
export const EXPIRY_LABEL: Record<Expiry, string> = {
  battle: 'このバトル中',
  turnEnd: 'このターン終了まで',
  oppTurnEnd: '次の相手ターン終了まで',
  permanent: 'ずっと',
}

export interface Mod {
  id: string
  value: number
  expiry: Expiry
  /** turnEnd / oppTurnEnd のとき、このターン番号のエンドステップで消える */
  expiresAtTurn?: number
}

/** フィールドのカード（スピリット・ネクサス）。CardDef 部分は任意設定 */
export interface Spirit extends CardDef {
  id: string
  name: string
  baseBP: number
  cores: number
  exhausted: boolean
  /** 重疲労（逆向き）。リフレッシュで疲労に戻る。heavy=true のとき exhausted も true */
  heavy: boolean
  memo: string
  mods: Mod[]
  /** ソウルコアが置かれている */
  soul?: boolean
  /** 自分で使う効果を最後に使ったターン（1ターンに1回の判定） */
  used?: Record<string, number>
  /** 自分で使う効果を最後に使ったバトルの番号（1バトルに1回の判定） */
  usedBattle?: Record<string, number>
  /** かんたん（コア管理オフ）のときにカードの Lv を押して選んだ Lv */
  lv?: number
}

export interface PlayerState {
  life: number
  reserve: number
  trash: number
  spirits: Spirit[]
  /** ソウルコアの場所（古いデータは undefined＝リザーブ） */
  soul?: SoulLoc
}

/**
 * やること（忘れ防止）。登録した誘発効果・有効になった効果・ターン開始の作業・手書きメモ。
 * until: battle＝バトル終了まで／step＝そのステップの間／never＝消すまで／数値＝そのターンが終わるまで
 */
export interface Todo {
  id: string
  text: string
  kind: 'trigger' | 'effect' | 'turn' | 'memo'
  until: 'battle' | 'step' | 'never' | number
  turn: number
  step: StepId
}

/** 進行中のバトル（アタックで始まり、バトル終了で消える） */
export interface Battle {
  attacker: { side: Side; id: string }
  blocker?: { side: Side; id: string }
}

export interface Setup {
  /** 画面・ログに出すプレイヤー名 */
  names: Record<Side, string>
  firstPlayer: Side
  life: number
  reserve: number
  coreEnabled: boolean
  format: Format
  /** ターン開始の作業（ドロー1枚・コア+1 など）をお知らせする */
  turnReminder?: boolean
  /** デッキの色。色を設定していないカードはこの色・シンボル1として数える（違うカードだけあとで変える） */
  deckColors?: Partial<Record<Side, CardColor>>
}

export const DEFAULT_SETUP: Setup = {
  names: { me: '自分', opp: '相手' },
  firstPlayer: 'me',
  life: INITIAL_LIFE,
  reserve: INITIAL_RESERVE,
  coreEnabled: true,
  format: 'standard',
}

export interface GameState {
  setup: Setup
  turn: number
  step: StepId
  players: Record<Side, PlayerState>
  battle?: Battle | null
  todos?: Todo[]
  /** やることの通し番号（リプレイで同じIDになるよう状態に持つ） */
  todoSeq?: number
  /** アタックのたびに増えるバトルの通し番号 */
  battleNo?: number
}

export type GameEvent =
  | { type: 'nextStep'; until?: StepId }
  /** 結果（破壊・ライフ減少）をまとめて反映してバトルを終える */
  | { type: 'endBattle'; destroy?: { side: Side; id: string }[]; damage?: { side: Side; n: number } }
  /** コアを1個ずつ動かす（ドラッグ）。soul=true はソウルコア */
  | { type: 'core'; side: Side; from: CoreLoc; to: CoreLoc; n: number; soul?: boolean }
  | { type: 'life'; side: Side; delta: number }
  | { type: 'reserve'; side: Side; delta: number }
  | { type: 'trash'; side: Side; delta: number }
  /** cost：実際に払うコスト（軽減後。リザーブからトラッシュへ）。払ってから cores 個をカードに置く。card.cost は軽減前のコスト */
  | { type: 'addSpirit'; side: Side; id: string; name: string; baseBP: number; cores: number; cost?: number; card?: CardDef }
  /** reason なし＝破壊／bounce＝手札・デッキへ／deplete＝消滅（コア不足） */
  | { type: 'removeSpirit'; side: Side; id: string; reason?: 'bounce' | 'deplete'; by?: Side }
  | { type: 'configCard'; side: Side; id: string; def: CardDef }
  | { type: 'setModExpiry'; side: Side; id: string; modId: string; expiry: Expiry }
  /**
   * マジックを使う（11-3-1）。軽減後のコスト cost をリザーブからトラッシュへ払う。base・reduce は軽減前のコストと軽減シンボル（次回の自動計算用）。
   * soul=true は《ソウルマジック》（12-2-1-2）：ソウルコアだけで払う
   */
  | { type: 'useMagic'; side: Side; name: string; cost: number; timing: 'main' | 'flash'; soul?: boolean; base?: number; reduce?: Reduce }
  /** カードの【フラッシュ】／【メイン】効果を使った（1ターンに1回の記録） */
  | { type: 'useEffect'; side: Side; id: string; effectId: string }
  /** やることを確認済みにする（リストから消す） */
  | { type: 'todoDone'; id: string }
  /** 手書きのメモ（相手の効果など、登録していないことの忘れ防止） */
  | { type: 'todoAdd'; side: Side; text: string; expiry: Expiry }
  /** lv：かんたん（コア管理オフ）のときに選んだ Lv */
  | { type: 'editSpirit'; side: Side; id: string; name?: string; baseBP?: number; lv?: number }
  | { type: 'addMod'; side: Side; id: string; modId: string; value: number; expiry: Expiry }
  | { type: 'removeMod'; side: Side; id: string; modId: string }
  | { type: 'exhaust'; side: Side; id: string; state: ExState; reason?: 'attack' | 'block' }
  | { type: 'moveCore'; side: Side; from: string; to: string }
  | { type: 'memo'; side: Side; id: string; memo: string }
  | { type: 'spiritCore'; side: Side; id: string; delta: number }

export type ExState = 'ready' | 'exhausted' | 'heavy'
export const exStateOf = (s: Spirit): ExState => (s.heavy ? 'heavy' : s.exhausted ? 'exhausted' : 'ready')

/** 古い保存データ（names なし）でも動くように */
export const nameOf = (setup: Setup, side: Side) => setup.names?.[side] || SIDE_LABEL[side]

export const turnPlayerOf = (setup: Setup, turn: number): Side =>
  turn % 2 === 1 ? setup.firstPlayer : other(setup.firstPlayer)

/** 修整込みの BP（他カードの効果は含まない。盤面全体は cards.ts の evaluate を使う） */
export const currentBP = (s: Spirit, coreEnabled = true) => baseBPOf(s, coreEnabled) + s.mods.reduce((a, m) => a + m.value, 0)

export function expiryTurn(state: GameState, owner: Side, expiry: Expiry): number | undefined {
  if (expiry === 'turnEnd') return state.turn
  // 「次の相手ターン」はスピリットの持ち主から見た相手のターン
  if (expiry === 'oppTurnEnd') return turnPlayerOf(state.setup, state.turn) === owner ? state.turn + 1 : state.turn + 2
  return undefined
}

/** Lv1 コストを満たさなくなったスピリットを消滅させる（コアはリザーブへ） */
function depleteIfNeeded(state: GameState, side: Side, id: string, notes: string[]): GameState {
  const sp = state.players[side].spirits.find((x) => x.id === id)
  if (!sp || !shouldDeplete(sp, state.setup.coreEnabled)) return state
  notes.push(`「${sp.name}」はLv1コストを満たさないため消滅${sp.cores > 0 ? `（コア ${sp.cores} 個をリザーブへ）` : ''}`)
  return leaveField(state, side, id)
}

/** コアを動かす（コア管理オフのときは何もしない） */
function mv(state: GameState, side: Side, from: CoreLoc, to: CoreLoc, n: number, soul: SoulMode = 'auto') {
  if (!state.setup.coreEnabled) return { state, moved: 0, soulMoved: false }
  const r = moveCores(state.players[side], from, to, n, soul)
  return { state: mapPlayer(state, side, () => r.player), moved: r.moved, soulMoved: r.soulMoved }
}

/** カードをフィールドから離す（乗っているコアはすべてリザーブへ） */
function leaveField(state: GameState, side: Side, id: string): GameState {
  const sp = state.players[side].spirits.find((x) => x.id === id)
  if (!sp) return state
  const next = mv(state, side, `card:${id}`, 'reserve', sp.cores).state
  const battle =
    next.battle && next.battle.attacker.side === side && next.battle.attacker.id === id ? null : next.battle
  return { ...mapPlayer(next, side, (p) => cardLeaves(p, id)), battle }
}

/** ライフを減らす。減ったコアはリザーブへ（8-1-5-1 / マニュアル「Cores from Life reduced by an attack are moved to the Reserve」） */
function loseLife(state: GameState, side: Side, n: number): GameState {
  if (!state.setup.coreEnabled) return mapPlayer(state, side, (p) => ({ ...p, life: clamp0(p.life - n) }))
  return mv(state, side, 'life', 'reserve', n).state
}

/** バトル終了時（アタックしたスピリット・ブロックしたスピリット） */
function battleEndTriggers(state: GameState, notes: string[]) {
  const b = state.battle
  if (!b) return
  triggers(state, b.attacker.side, [b.attacker.id], 'battleEnd', notes)
  if (b.blocker) triggers(state, b.blocker.side, [b.blocker.id], 'battleEnd', notes)
}

function triggers(state: GameState, side: Side, ids: string[] | 'all', on: TriggerOn, notes: string[]) {
  for (const sp of state.players[side].spirits) {
    if (ids === 'all' || ids.includes(sp.id)) notes.push(...triggerNotes(state, side, sp, on))
  }
}

export function initialState(setup: Setup): GameState {
  const p = (): PlayerState => ({
    life: setup.life,
    reserve: setup.coreEnabled ? setup.reserve : 0,
    trash: 0,
    spirits: [],
    soul: 'reserve',
  })
  return { setup, turn: 1, step: 'start', players: { me: p(), opp: p() } }
}

export interface ApplyResult {
  state: GameState
  /** 自動処理などの補足（ログ表示用） */
  notes: string[]
}

const clamp0 = (n: number) => Math.max(0, n)

function mapSpirit(state: GameState, side: Side, id: string, f: (s: Spirit) => Spirit): GameState {
  const pl = state.players[side]
  return {
    ...state,
    players: { ...state.players, [side]: { ...pl, spirits: pl.spirits.map((s) => (s.id === id ? f(s) : s)) } },
  }
}

function mapPlayer(state: GameState, side: Side, f: (p: PlayerState) => PlayerState): GameState {
  return { ...state, players: { ...state.players, [side]: f(state.players[side]) } }
}

/** 条件に合う修整を全スピリットから外し、外した内容をメモに残す */
function dropMods(state: GameState, pred: (m: Mod) => boolean, notes: string[], reason: string): GameState {
  let next = state
  for (const side of ['me', 'opp'] as Side[]) {
    next = mapPlayer(next, side, (p) => ({
      ...p,
      spirits: p.spirits.map((s) => {
        const gone = s.mods.filter(pred)
        if (gone.length === 0) return s
        notes.push(`${nameOf(next.setup, side)}「${s.name}」の ${gone.map((m) => fmtSigned(m.value)).join(' ')} が${reason}`)
        return { ...s, mods: s.mods.filter((m) => !pred(m)) }
      }),
    }))
  }
  return next
}

function enterStep(state: GameState, notes: string[]): GameState {
  const tp = turnPlayerOf(state.setup, state.turn)
  const { coreEnabled } = state.setup
  switch (state.step) {
    case 'start':
      triggers(state, tp, 'all', 'start', notes)
      return state
    case 'core':
      // 7-3-2 ボイドからコア1個をリザーブへ
      if (!coreEnabled) return state
      notes.push(`${nameOf(state.setup, tp)}のリザーブ +1（コアステップ）`)
      return mv(state, tp, 'void', 'reserve', 1).state
    case 'refresh': {
      // 7-5-2 フィールドのカードをすべて回復、トラッシュのコアをすべてリザーブへ
      // 重疲労は1回のリフレッシュで疲労状態になる（公式ルールマニュアル HEAVY EXHAUST）
      const p0 = state.players[tp]
      const who = nameOf(state.setup, tp)
      if (p0.spirits.some((s) => s.exhausted)) notes.push(`${who}のスピリットを回復`)
      // 回復したとき（重疲労→疲労でも発揮・マニュアル HEAVY EXHAUST）
      triggers(state, tp, p0.spirits.filter((s) => s.exhausted).map((s) => s.id), 'refresh', notes)
      if (p0.spirits.some((s) => s.heavy)) notes.push(`重疲労のスピリットは疲労状態へ`)
      if (coreEnabled && p0.trash > 0) notes.push(`${who}のトラッシュのコア ${p0.trash} 個をリザーブへ`)
      const refreshed = mv(state, tp, 'trash', 'reserve', p0.trash).state
      return mapPlayer(refreshed, tp, (p) => ({
        ...p,
        spirits: p.spirits.map((s) =>
          s.heavy ? { ...s, heavy: false, exhausted: true } : s.exhausted ? { ...s, exhausted: false } : s,
        ),
      }))
    }
    case 'end': {
      triggers(state, tp, 'all', 'end', notes)
      // 7-9-1-1 「このターン中」「ターン終了時まで」の効果が無効になる
      const turn = state.turn
      return dropMods(
        state,
        (m) => m.expiry === 'battle' || (m.expiresAtTurn !== undefined && m.expiresAtTurn <= turn),
        notes,
        '期限切れで消えました',
      )
    }
    default:
      return state
  }
}

function advanceOnce(state: GameState, notes: string[]): GameState {
  const steps = stepsForTurn(state.setup.format, state.turn)
  const i = steps.indexOf(state.step)
  let next: GameState
  if (state.step === 'attack') {
    if (state.battle) battleEndTriggers(state, notes)
    next = { ...dropMods(state, (m) => m.expiry === 'battle', notes, 'バトル終了で消えました'), battle: null }
  }
  else next = state
  if (i < steps.length - 1) {
    next = { ...next, step: steps[i + 1] }
  } else {
    const turn = state.turn + 1
    next = { ...next, turn, step: stepsForTurn(state.setup.format, turn)[0] }
  }
  return enterStep(next, notes)
}

/** コアを動かすだけの操作。続けて行っている間は消滅を待つ（置き換え中に一時的に0になっても消えない） */
const CORE_ONLY = new Set<GameEvent['type']>(['core', 'spiritCore', 'moveCore'])

/** Lv1 コストを満たさないカード */
export function pendingDepletion(state: GameState): { side: Side; id: string }[] {
  const out: { side: Side; id: string }[] = []
  for (const side of ['me', 'opp'] as Side[])
    for (const sp of state.players[side].spirits) if (shouldDeplete(sp, state.setup.coreEnabled)) out.push({ side, id: sp.id })
  return out
}

/**
 * 1つの操作を適用する。
 * コアの移動が続いている間は Lv1 コスト不足のカードを「消滅待ち」として残し、
 * それ以外の操作（ステップ進行・BP修整・召喚など）の直前にまとめて消滅させる。
 * 実際の対戦でコアを置き換えている途中に一時的に0個になっても、すぐには消えない。
 */
export function apply(state: GameState, ev: GameEvent): ApplyResult {
  let r: ApplyResult
  if (CORE_ONLY.has(ev.type)) r = applyOne(state, ev)
  else {
    const notes: string[] = []
    let s = state
    for (const d of pendingDepletion(s)) s = depleteIfNeeded(s, d.side, d.id, notes)
    const one = applyOne(s, ev)
    r = { state: one.state, notes: [...notes, ...one.notes] }
  }
  r.notes.push(...effectChangeNotes(state, r.state, (side) => nameOf(state.setup, side)))
  return { state: syncTodos(state, r.state, r.notes), notes: r.notes }
}

/** 期限が切れたやることを消し、今回の操作で出た誘発・効果の変化をやることに加える */
function syncTodos(before: GameState, after: GameState, notes: string[]): GameState {
  const cur = after.todos ?? []
  const keep = cur.filter((t) =>
    t.until === 'never'
      ? true
      : t.until === 'battle'
        ? !!after.battle
        : t.until === 'step'
          ? t.step === after.step && t.turn === after.turn
          : t.until >= after.turn,
  )
  let seq = after.todoSeq ?? 0
  const mk = (text: string, kind: Todo['kind'], until: Todo['until']): Todo => ({ id: `t${++seq}`, text, kind, until, turn: after.turn, step: after.step })
  const add: Todo[] = []
  for (const n of notes) {
    if (n.startsWith('🔔')) add.push(mk(n.slice(2).trim(), 'trigger', after.battle ? 'battle' : after.turn))
    else if (n.endsWith('が有効になりました')) add.push(mk(n, 'effect', after.turn))
  }
  // メインステップに入った（ターン開始〜リフレッシュを通過した）ときの実物側の作業
  const steps = stepsForTurn(after.setup.format, after.turn)
  const fromStart = before.turn !== after.turn || steps.indexOf(before.step) < steps.indexOf('main')
  // ターン開始の作業（ドロー・コア+1）のお知らせは、設定でオンにしたときだけ
  if (after.setup.turnReminder && after.step === 'main' && fromStart) {
    const tp = turnPlayerOf(after.setup, after.turn)
    const work = ['ドロー1枚', steps.includes('core') ? 'コア+1' : '', after.turn > 1 ? '回復・トラッシュのコアをリザーブへ' : ''].filter(Boolean)
    add.push(mk(`${nameOf(after.setup, tp)}のターン開始：${work.join('・')}（実物も）`, 'turn', 'step'))
  }
  if (add.length === 0 && keep.length === cur.length) return after
  return { ...after, todos: [...keep, ...add], todoSeq: seq }
}

/**
 * 操作からステップを自動で進める（ステップを手で進めなくてよいように）。
 * - ターンプレイヤーのアタック → アタックステップへ
 * - アタックステップでバトルがないときの召喚・配置・【メイン】のマジックや効果 → 第2メインステップへ
 * それ以外の操作は、いつでも（相手のターンでも）そのまま受け付ける（入力の追いつき・コアの整理のため）。
 */
function autoStep(state: GameState, ev: GameEvent, notes: string[]): GameState {
  const tp = turnPlayerOf(state.setup, state.turn)
  if (!('side' in ev) || ev.side !== tp) return state
  const steps = stepsForTurn(state.setup.format, state.turn)
  const at = steps.indexOf(state.step)
  const goTo = (to: StepId) => {
    const ti = steps.indexOf(to)
    if (ti < 0 || ti <= at) return state
    let next = state
    for (let k = 0; k < 10 && next.step !== to; k++) next = advanceOnce(next, notes)
    return next
  }
  if (ev.type === 'exhaust' && ev.reason === 'attack') return goTo('attack')
  if (state.step !== 'attack' || state.battle) return state
  const mainEffect =
    ev.type === 'useEffect' &&
    state.players[ev.side].spirits.find((x) => x.id === ev.id)?.effects?.some((e) => e.id === ev.effectId && e.kind === 'trigger' && e.on === 'main')
  if (ev.type === 'addSpirit' || (ev.type === 'useMagic' && ev.timing === 'main') || mainEffect) return goTo('main2')
  return state
}

function applyOne(state: GameState, ev: GameEvent): ApplyResult {
  const notes: string[] = []
  const s = autoStep(state, ev, notes)
  switch (ev.type) {
    case 'nextStep': {
      let next = advanceOnce(s, notes)
      if (ev.until) {
        // 念のための上限（2ターン分）
        for (let k = 0; k < 20 && next.step !== ev.until; k++) next = advanceOnce(next, notes)
      }
      return { state: next, notes }
    }
    case 'endBattle': {
      let next = s
      battleEndTriggers(s, notes)
      for (const d of ev.destroy ?? []) {
        const sp = next.players[d.side].spirits.find((x) => x.id === d.id)
        if (!sp) continue
        notes.push(...triggerNotes(next, d.side, sp, 'destroy'))
        // BPの比べ合いで負けた＝相手によって破壊された（12-2-1-12-1）
        notes.push(...triggerNotes(next, d.side, sp, 'destroyedByOpp'))
        next = leaveField(next, d.side, d.id)
      }
      if (ev.damage) next = loseLife(next, ev.damage.side, ev.damage.n)
      return { state: { ...dropMods(next, (m) => m.expiry === 'battle', notes, 'バトル終了で消えました'), battle: null }, notes }
    }
    case 'life':
      if (ev.delta < 0) return { state: loseLife(s, ev.side, -ev.delta), notes }
      if (!s.setup.coreEnabled) return { state: mapPlayer(s, ev.side, (p) => ({ ...p, life: p.life + ev.delta })), notes }
      return { state: mv(s, ev.side, 'void', 'life', ev.delta).state, notes }
    case 'reserve':
      if (!s.setup.coreEnabled) return { state: s, notes }
      return {
        state: ev.delta > 0 ? mv(s, ev.side, 'void', 'reserve', ev.delta).state : mv(s, ev.side, 'reserve', 'void', -ev.delta).state,
        notes,
      }
    case 'trash':
      return {
        state: ev.delta > 0 ? mv(s, ev.side, 'reserve', 'trash', ev.delta).state : mv(s, ev.side, 'trash', 'reserve', -ev.delta).state,
        notes,
      }
    case 'core': {
      if (!s.setup.coreEnabled) return { state: s, notes }
      const r = mv(s, ev.side, ev.from, ev.to, ev.n, ev.soul ? 'only' : 'avoid')
      if (r.moved === 0 && ev.soul && (ev.to === 'life' || ev.to === 'void'))
        notes.push('ソウルコアはライフやボイドには置けません（ソウルコアを対象とした効果を除く）')
      let next = r.state
      return { state: next, notes }
    }
    case 'addSpirit': {
      // コストを払ってから（リザーブ→トラッシュ）コアを置く（リザーブ→カード）
      const want = Math.max(0, ev.cost ?? 0)
      const placed = {
        state: mapPlayer(s, ev.side, (p) => {
          const sp: Spirit = { ...ev.card, ...(ev.card?.cost === undefined && ev.cost !== undefined ? { cost: ev.cost } : {}), id: ev.id, name: ev.name, baseBP: ev.baseBP, cores: 0, exhausted: false, heavy: false, memo: '', mods: [], soul: false }
          return { ...p, spirits: [...p.spirits, sp] }
        }),
        notes,
      }
      let next = placed.state
      const core = s.setup.coreEnabled
      const paid = mv(next, ev.side, 'reserve', 'trash', want)
      next = paid.state
      if (core && paid.moved < want) notes.push(`リザーブが足りず、コストは ${paid.moved} だけ払いました。不足分はフィールドのコアをトラッシュへドラッグしてください`)
      const put = mv(next, ev.side, 'reserve', `card:${ev.id}`, ev.cores)
      next = put.state
      if (core && put.moved < ev.cores) notes.push(`リザーブが足りず、置いたコアは ${put.moved} 個です`)
      const sp = next.players[ev.side].spirits.find((x) => x.id === ev.id)!
      notes.push(...triggerNotes(next, ev.side, sp, 'summon'))
      return { state: next, notes }
    }
    case 'configCard': {
      const next = mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, ...ev.def }))
      return { state: next, notes }
    }
    case 'useMagic': {
      if (!s.setup.coreEnabled) return { state: s, notes }
      const p = s.players[ev.side]
      if (ev.soul) {
        const at = soulOf(p) === 'field' ? p.spirits.find((x) => x.soul) : undefined
        const from: CoreLoc = at ? `card:${at.id}` : soulOf(p) === 'reserve' ? 'reserve' : 'trash'
        if (from === 'trash') {
          notes.push('ソウルコアがトラッシュにあるため、《ソウルマジック》で払えません')
          return { state: s, notes }
        }
        return { state: mv(s, ev.side, from, 'trash', 1, 'only').state, notes }
      }
      const want = Math.max(0, ev.cost)
      const r = mv(s, ev.side, 'reserve', 'trash', want, 'avoid')
      if (r.moved < want) notes.push(`リザーブが ${want - r.moved} 個足りません。フィールドのコアをトラッシュへドラッグして払ってください`)
      return { state: r.state, notes }
    }
    case 'useEffect':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({
          ...sp,
          used: { ...sp.used, [ev.effectId]: s.turn },
          ...(s.battle ? { usedBattle: { ...sp.usedBattle, [ev.effectId]: s.battleNo ?? 0 } } : {}),
        })),
        notes,
      }
    case 'todoDone':
      return { state: { ...s, todos: (s.todos ?? []).filter((t) => t.id !== ev.id) }, notes }
    case 'todoAdd': {
      const text = ev.text.trim().slice(0, 120)
      if (!text) return { state: s, notes }
      const seq = (s.todoSeq ?? 0) + 1
      const until: Todo['until'] = ev.expiry === 'battle' ? (s.battle ? 'battle' : s.turn) : ev.expiry === 'permanent' ? 'never' : (expiryTurn(s, ev.side, ev.expiry) ?? s.turn)
      const t: Todo = { id: `t${seq}`, text: `${nameOf(s.setup, ev.side)}：${text}`, kind: 'memo', until, turn: s.turn, step: s.step }
      return { state: { ...s, todos: [...(s.todos ?? []), t], todoSeq: seq }, notes }
    }
    case 'setModExpiry':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({
          ...sp,
          mods: sp.mods.map((m) => (m.id === ev.modId ? { ...m, expiry: ev.expiry, expiresAtTurn: expiryTurn(s, ev.side, ev.expiry) } : m)),
        })),
        notes,
      }
    case 'removeSpirit': {
      const sp = s.players[ev.side].spirits.find((x) => x.id === ev.id)
      if (!sp) return { state: s, notes }
      // 破壊・消滅したスピリットのコアはリザーブへ（総合ルール 10-2 / マニュアル Battle Resolution）
      if (!ev.reason) {
        notes.push(...triggerNotes(s, ev.side, sp, 'destroy'))
        if (ev.by && ev.by !== ev.side) notes.push(...triggerNotes(s, ev.side, sp, 'destroyedByOpp'))
      }
      if (s.setup.coreEnabled && sp.cores > 0) notes.push(`コア ${sp.cores} 個${sp.soul ? '（ソウルコア含む）' : ''}をリザーブへ`)
      return { state: leaveField(s, ev.side, ev.id), notes }
    }
    case 'editSpirit':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({
          ...sp,
          name: ev.name ?? sp.name,
          baseBP: ev.baseBP ?? sp.baseBP,
          ...(ev.lv !== undefined ? { lv: ev.lv } : {}),
        })),
        notes,
      }
    case 'addMod': {
      const expiresAtTurn = expiryTurn(s, ev.side, ev.expiry)
      const mod: Mod = { id: ev.modId, value: ev.value, expiry: ev.expiry, expiresAtTurn }
      return { state: mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, mods: [...sp.mods, mod] })), notes }
    }
    case 'removeMod':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, mods: sp.mods.filter((m) => m.id !== ev.modId) })),
        notes,
      }
    case 'exhaust': {
      if (ev.reason) triggers(s, ev.side, [ev.id], ev.reason, notes)
      const cur = s.players[ev.side].spirits.find((x) => x.id === ev.id)
      if (cur) {
        // 疲労したとき（重疲労でも発揮・5-16-1）／回復したとき
        const becameEx = ev.state !== 'ready' && (!cur.exhausted || (ev.state === 'heavy' && !cur.heavy))
        if (becameEx) triggers(s, ev.side, [ev.id], 'exhaust', notes)
        if (ev.state === 'ready' && cur.exhausted) triggers(s, ev.side, [ev.id], 'refresh', notes)
      }
      let battle = s.battle ?? null
      let battleNo = s.battleNo ?? 0
      if (ev.reason === 'attack') {
        battle = { attacker: { side: ev.side, id: ev.id } }
        battleNo += 1
      }
      if (ev.reason === 'block' && battle) battle = { ...battle, blocker: { side: ev.side, id: ev.id } }
      return {
        state: {
          ...mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, exhausted: ev.state !== 'ready', heavy: ev.state === 'heavy' })),
          battle,
          battleNo,
        },
        notes,
      }
    }
    case 'moveCore': {
      const from = s.players[ev.side].spirits.find((x) => x.id === ev.from)
      if (!from) return { state: s, notes }
      let next = mv(s, ev.side, `card:${ev.from}`, `card:${ev.to}`, 1).state
      if (next.players[ev.side].spirits.some((x) => x.id === ev.from && x.cores === 0))
        notes.push(`「${from.name}」のコアが0個です`)
      return { state: next, notes }
    }
    default:
      // 未知のイベント（新しい版の端末から届いた等）は無視する
      return { state: s, notes }
    case 'memo':
      return { state: mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, memo: ev.memo })), notes }
    case 'spiritCore': {
      const sp = s.players[ev.side].spirits.find((x) => x.id === ev.id)
      if (!sp) return { state: s, notes }
      const d = ev.delta
      let next =
        d > 0 ? mv(s, ev.side, 'reserve', `card:${ev.id}`, d).state : mv(s, ev.side, `card:${ev.id}`, 'reserve', -d).state
      if (next.players[ev.side].spirits.some((x) => x.id === ev.id && x.cores === 0)) notes.push(`「${sp.name}」のコアが0個です`)
      return { state: next, notes }
    }
  }
}

export interface LogEntry {
  index: number
  turn: number
  step: StepId
  turnPlayer: Side
  text: string
  notes: string[]
}

export function fmtSigned(n: number) {
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`
}

function spiritName(state: GameState, side: Side, id: string) {
  return state.players[side].spirits.find((s) => s.id === id)?.name ?? '?'
}

export function describe(before: GameState, after: GameState, ev: GameEvent): string {
  const who = 'side' in ev ? nameOf(before.setup, ev.side) : ''
  switch (ev.type) {
    case 'nextStep':
      return after.turn !== before.turn
        ? `ターン${after.turn}（${nameOf(after.setup, turnPlayerOf(after.setup, after.turn))}）${STEP_LABEL[after.step]}ステップへ`
        : `${STEP_LABEL[after.step]}ステップへ`
    case 'endBattle': {
      const parts: string[] = []
      for (const d of ev.destroy ?? []) parts.push(`${nameOf(before.setup, d.side)}「${spiritName(before, d.side, d.id)}」を破壊`)
      if (ev.damage) parts.push(`${nameOf(before.setup, ev.damage.side)}ライフ −${ev.damage.n}（${before.players[ev.damage.side].life}→${after.players[ev.damage.side].life}）`)
      return parts.length ? `バトル終了：${parts.join('、')}` : 'バトル終了'
    }
    case 'core': {
      const nm = (id: string) => spiritName(before, ev.side, id)
      return `${who}${ev.soul ? 'ソウルコア' : `コア${ev.n > 1 ? ev.n : ''}`} ${LOC_LABEL(ev.from, nm)}→${LOC_LABEL(ev.to, nm)}`
    }
    case 'life':
      return `${who}ライフ ${fmtSigned(ev.delta)}（${before.players[ev.side].life}→${after.players[ev.side].life}）`
    case 'reserve':
      return `${who}リザーブ ${fmtSigned(ev.delta)}（${after.players[ev.side].reserve}）`
    case 'trash':
      return ev.delta > 0
        ? `${who}リザーブ→トラッシュ ${ev.delta}`
        : `${who}トラッシュ→リザーブ ${-ev.delta}`
    case 'addSpirit':
    {
      const nexus = ev.card?.kind === 'nexus'
      const parts = [nexus ? '' : `BP ${ev.baseBP}`]
      if (after.setup.coreEnabled) {
        const paid = after.players[ev.side].trash - before.players[ev.side].trash
        if (paid > 0) parts.push(`コスト${paid}`)
        parts.push(`コア${after.players[ev.side].spirits.at(-1)?.cores ?? 0}`)
      }
      return `${who}「${ev.name}」を${nexus ? '配置' : '召喚'}（${parts.filter(Boolean).join(' / ')}）`
    }
    case 'removeSpirit':
      return ev.reason === 'bounce'
        ? `${who}「${spiritName(before, ev.side, ev.id)}」を手札・デッキへ`
        : ev.reason === 'deplete'
          ? `${who}「${spiritName(before, ev.side, ev.id)}」を消滅`
          : `${who}「${spiritName(before, ev.side, ev.id)}」を破壊`
    case 'configCard':
      return `${who}「${spiritName(before, ev.side, ev.id)}」の設定（Lv・効果など）を変更`
    case 'useMagic':
      return `${who}マジック「${ev.name || 'マジック'}」【${ev.timing === 'flash' ? 'フラッシュ' : 'メイン'}】${ev.soul ? '《ソウルマジック》ソウルコアで支払い' : before.setup.coreEnabled ? `コスト${ev.cost}` : ''}`
    case 'useEffect': {
      const sp = before.players[ev.side].spirits.find((x) => x.id === ev.id)
      const e = sp?.effects?.find((x) => x.id === ev.effectId)
      return `${who}「${sp?.name ?? ''}」の効果を使用：${e && e.kind === 'trigger' ? e.text : ''}`
    }
    case 'todoDone':
      return `確認済み：${before.todos?.find((t) => t.id === ev.id)?.text ?? ''}`
    case 'todoAdd':
      return `${who}メモ「${ev.text.trim()}」（${EXPIRY_LABEL[ev.expiry]}）`
    case 'setModExpiry': {
      const m = before.players[ev.side].spirits.find((x) => x.id === ev.id)?.mods.find((x) => x.id === ev.modId)
      return `${who}「${spiritName(before, ev.side, ev.id)}」の修整 ${m ? fmtSigned(m.value) : ''} の期限→${EXPIRY_LABEL[ev.expiry]}`
    }
    case 'editSpirit': {
      const parts: string[] = []
      if (ev.name !== undefined) parts.push(`名前→${ev.name}`)
      if (ev.baseBP !== undefined) parts.push(`基本BP→${ev.baseBP}`)
      return `${who}「${spiritName(before, ev.side, ev.id)}」${parts.join(' / ')}`
    }
    case 'addMod': {
      const m = after.players[ev.side].spirits.find((x) => x.id === ev.id)?.mods.find((x) => x.id === ev.modId)
      const until = m?.expiresAtTurn ? `（T${m.expiresAtTurn}エンドまで）` : ''
      return `${who}「${spiritName(before, ev.side, ev.id)}」BP ${fmtSigned(ev.value)} ${EXPIRY_LABEL[ev.expiry]}${until}`
    }
    case 'removeMod': {
      const m = before.players[ev.side].spirits.find((x) => x.id === ev.id)?.mods.find((x) => x.id === ev.modId)
      return `${who}「${spiritName(before, ev.side, ev.id)}」の修整 ${m ? fmtSigned(m.value) : ''} を削除`
    }
    case 'exhaust': {
      const n = `${who}「${spiritName(before, ev.side, ev.id)}」`
      if (ev.reason === 'attack') return `${n}でアタック（疲労）`
      if (ev.reason === 'block') return `${n}でブロック（疲労）`
      return `${n}を${{ ready: '回復', exhausted: '疲労', heavy: '重疲労' }[ev.state]}`
    }
    case 'moveCore':
      return `${who}コア移動「${spiritName(before, ev.side, ev.from)}」→「${spiritName(before, ev.side, ev.to)}」`
    default:
      return '（この版では表示できない操作）'
    case 'memo':
      return `${who}「${spiritName(before, ev.side, ev.id)}」のメモを更新`
    case 'spiritCore':
      return `${who}「${spiritName(before, ev.side, ev.id)}」コア ${fmtSigned(ev.delta)}（リザーブ${ev.delta > 0 ? '→' : '←'}）`
  }
}

/** イベント列を先頭から再生する */
export function replay(setup: Setup, events: GameEvent[]): { state: GameState; log: LogEntry[] } {
  let state = initialState(setup)
  const log: LogEntry[] = []
  events.forEach((ev, index) => {
    const { state: next, notes } = apply(state, ev)
    log.push({
      index,
      turn: next.turn,
      step: next.step,
      turnPlayer: turnPlayerOf(setup, next.turn),
      text: describe(state, next, ev),
      notes,
    })
    state = next
  })
  return { state, log }
}
