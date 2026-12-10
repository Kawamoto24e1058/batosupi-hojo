import { baseBPOf, effectChangeNotes, shouldDeplete, triggerNotes, type CardDef, type TriggerOn } from './cards'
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
}

export interface PlayerState {
  life: number
  reserve: number
  trash: number
  spirits: Spirit[]
}

export interface Setup {
  /** 画面・ログに出すプレイヤー名 */
  names: Record<Side, string>
  firstPlayer: Side
  life: number
  reserve: number
  coreEnabled: boolean
  format: Format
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
}

export type GameEvent =
  | { type: 'nextStep'; until?: StepId }
  | { type: 'endBattle' }
  | { type: 'life'; side: Side; delta: number }
  | { type: 'reserve'; side: Side; delta: number }
  | { type: 'trash'; side: Side; delta: number }
  /** cost：召喚・配置コスト（リザーブからトラッシュへ払う）。払ってから cores 個をカードに置く */
  | { type: 'addSpirit'; side: Side; id: string; name: string; baseBP: number; cores: number; cost?: number; card?: CardDef }
  /** reason なし＝破壊／bounce＝手札・デッキへ／deplete＝消滅（コア不足） */
  | { type: 'removeSpirit'; side: Side; id: string; reason?: 'bounce' | 'deplete' }
  | { type: 'configCard'; side: Side; id: string; def: CardDef }
  | { type: 'setModExpiry'; side: Side; id: string; modId: string; expiry: Expiry }
  | { type: 'editSpirit'; side: Side; id: string; name?: string; baseBP?: number }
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

function expiryTurn(state: GameState, owner: Side, expiry: Expiry): number | undefined {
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
  return mapPlayer(state, side, (p) => ({
    ...p,
    reserve: p.reserve + sp.cores,
    spirits: p.spirits.filter((x) => x.id !== id),
  }))
}

function triggers(state: GameState, side: Side, ids: string[] | 'all', on: TriggerOn, notes: string[]) {
  for (const sp of state.players[side].spirits) {
    if (ids === 'all' || ids.includes(sp.id)) notes.push(...triggerNotes(state, side, sp, on))
  }
}

export function initialState(setup: Setup): GameState {
  const p = (): PlayerState => ({ life: setup.life, reserve: setup.coreEnabled ? setup.reserve : 0, trash: 0, spirits: [] })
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
      return mapPlayer(state, tp, (p) => ({ ...p, reserve: p.reserve + 1 }))
    case 'refresh': {
      // 7-5-2 フィールドのカードをすべて回復、トラッシュのコアをすべてリザーブへ
      // 重疲労は1回のリフレッシュで疲労状態になる（公式ルールマニュアル HEAVY EXHAUST）
      const p0 = state.players[tp]
      const who = nameOf(state.setup, tp)
      if (p0.spirits.some((s) => s.exhausted)) notes.push(`${who}のスピリットを回復`)
      if (p0.spirits.some((s) => s.heavy)) notes.push(`重疲労のスピリットは疲労状態へ`)
      if (coreEnabled && p0.trash > 0) notes.push(`${who}のトラッシュのコア ${p0.trash} 個をリザーブへ`)
      return mapPlayer(state, tp, (p) => ({
        ...p,
        reserve: coreEnabled ? p.reserve + p.trash : p.reserve,
        trash: coreEnabled ? 0 : p.trash,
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
  if (state.step === 'attack') next = dropMods(state, (m) => m.expiry === 'battle', notes, 'バトル終了で消えました')
  else next = state
  if (i < steps.length - 1) {
    next = { ...next, step: steps[i + 1] }
  } else {
    const turn = state.turn + 1
    next = { ...next, turn, step: stepsForTurn(state.setup.format, turn)[0] }
  }
  return enterStep(next, notes)
}

export function apply(state: GameState, ev: GameEvent): ApplyResult {
  const notes: string[] = []
  const s = state
  switch (ev.type) {
    case 'nextStep': {
      let next = advanceOnce(s, notes)
      if (ev.until) {
        // 念のための上限（2ターン分）
        for (let k = 0; k < 20 && next.step !== ev.until; k++) next = advanceOnce(next, notes)
      }
      return { state: next, notes }
    }
    case 'endBattle':
      return { state: dropMods(s, (m) => m.expiry === 'battle', notes, 'バトル終了で消えました'), notes }
    case 'life':
      return {
        state: mapPlayer(s, ev.side, (p) => {
          const life = clamp0(p.life + ev.delta)
          const moved = p.life - life // 減った分
          // ライフから減ったコアはリザーブへ（8-1-5-1 / マニュアル「Cores from Life reduced by an attack are moved to the Reserve」）
          return { ...p, life, reserve: s.setup.coreEnabled && moved > 0 ? p.reserve + moved : p.reserve }
        }),
        notes,
      }
    case 'reserve':
      return { state: mapPlayer(s, ev.side, (p) => ({ ...p, reserve: clamp0(p.reserve + ev.delta) })), notes }
    case 'trash':
      return {
        state: mapPlayer(s, ev.side, (p) => {
          const d = ev.delta > 0 ? Math.min(ev.delta, p.reserve) : -Math.min(-ev.delta, p.trash)
          return { ...p, reserve: p.reserve - d, trash: p.trash + d }
        }),
        notes,
      }
    case 'addSpirit':
      return {
        state: mapPlayer(s, ev.side, (p) => {
          const core = s.setup.coreEnabled
          const want = Math.max(0, ev.cost ?? 0)
          const paid = core ? Math.min(want, p.reserve) : 0
          if (core && paid < want) notes.push(`リザーブが足りず、コストは ${paid} だけ払いました（軽減分はコストを減らして入力）`)
          const cores = core ? Math.min(ev.cores, p.reserve - paid) : 0
          if (core && cores < ev.cores) notes.push(`リザーブが足りず、置いたコアは ${cores} 個です`)
          const sp: Spirit = { ...ev.card, ...(ev.cost !== undefined ? { cost: ev.cost } : {}), id: ev.id, name: ev.name, baseBP: ev.baseBP, cores, exhausted: false, heavy: false, memo: '', mods: [] }
          notes.push(...triggerNotes(s, ev.side, sp, 'summon'))
          return { ...p, reserve: p.reserve - paid - cores, trash: p.trash + paid, spirits: [...p.spirits, sp] }
        }),
        notes,
      }
    case 'configCard': {
      const next = mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, ...ev.def }))
      return { state: depleteIfNeeded(next, ev.side, ev.id, notes), notes }
    }
    case 'setModExpiry':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({
          ...sp,
          mods: sp.mods.map((m) => (m.id === ev.modId ? { ...m, expiry: ev.expiry, expiresAtTurn: expiryTurn(s, ev.side, ev.expiry) } : m)),
        })),
        notes,
      }
    case 'removeSpirit':
      return {
        state: mapPlayer(s, ev.side, (p) => {
          const sp = p.spirits.find((x) => x.id === ev.id)
          if (!sp) return p
          // 破壊・消滅したスピリットのコアはリザーブへ（総合ルール 10-2 / マニュアル Battle Resolution）
          if (!ev.reason) notes.push(...triggerNotes(s, ev.side, sp, 'destroy'))
          if (s.setup.coreEnabled && sp.cores > 0) notes.push(`コア ${sp.cores} 個をリザーブへ`)
          return { ...p, reserve: p.reserve + sp.cores, spirits: p.spirits.filter((x) => x.id !== ev.id) }
        }),
        notes,
      }
    case 'editSpirit':
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({
          ...sp,
          name: ev.name ?? sp.name,
          baseBP: ev.baseBP ?? sp.baseBP,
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
    case 'exhaust':
      if (ev.reason) triggers(s, ev.side, [ev.id], ev.reason, notes)
      return {
        state: mapSpirit(s, ev.side, ev.id, (sp) => ({ ...sp, exhausted: ev.state !== 'ready', heavy: ev.state === 'heavy' })),
        notes,
      }
    case 'moveCore': {
      const p = s.players[ev.side]
      const from = p.spirits.find((x) => x.id === ev.from)
      const to = p.spirits.find((x) => x.id === ev.to)
      if (!s.setup.coreEnabled || !from || !to || from.cores === 0 || ev.from === ev.to) return { state: s, notes }
      let next = mapSpirit(s, ev.side, ev.from, (x) => ({ ...x, cores: x.cores - 1 }))
      next = mapSpirit(next, ev.side, ev.to, (x) => ({ ...x, cores: x.cores + 1 }))
      next = depleteIfNeeded(next, ev.side, ev.from, notes)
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
      const p = s.players[ev.side]
      const sp = p.spirits.find((x) => x.id === ev.id)
      if (!sp) return { state: s, notes }
      const d = ev.delta > 0 ? Math.min(ev.delta, p.reserve) : -Math.min(-ev.delta, sp.cores)
      let next = mapSpirit(s, ev.side, ev.id, (x) => ({ ...x, cores: x.cores + d }))
      next = mapPlayer(next, ev.side, (pp) => ({ ...pp, reserve: pp.reserve - d }))
      if (d < 0) next = depleteIfNeeded(next, ev.side, ev.id, notes)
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
    case 'endBattle':
      return 'バトル終了'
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
    notes.push(...effectChangeNotes(state, next, (side) => nameOf(setup, side)))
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
