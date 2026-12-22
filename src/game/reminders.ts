import { expiryTurn, fmtSigned, nameOf, turnPlayerOf, type Expiry, type GameState, type Mod, type Side, type Todo } from './model'

/** やることの期限の表示 */
export function untilLabel(t: Todo, g: GameState): string {
  if (t.until === 'battle') return 'バトル中'
  if (t.until === 'step') return 'このステップ'
  if (t.until === 'never') return '消すまで'
  return t.until === g.turn ? 'このターン' : `ターン${t.until}まで`
}

export const TODO_ICON: Record<Todo['kind'], string> = {
  trigger: '🔔',
  effect: '✨',
  turn: '🔄',
  memo: '📌',
}

export interface Expiring {
  side: Side
  id: string
  text: string
}

/** このターン（またはこのバトル）の終わりに消える BP 修整 */
export function expiringMods(g: GameState, scope: 'turn' | 'battle'): Expiring[] {
  const out: Expiring[] = []
  for (const side of ['me', 'opp'] as Side[])
    for (const sp of g.players[side].spirits)
      for (const m of sp.mods) {
        const hit = scope === 'battle' ? m.expiry === 'battle' : (m.expiry === 'turnEnd' || m.expiry === 'oppTurnEnd') && m.expiresAtTurn === g.turn
        if (hit) out.push({ side, id: sp.id, text: `${nameOf(g.setup, side)}「${sp.name}」${fmtSigned(m.value)}` })
      }
  return out
}

/** 【メイン】は自分のメインステップだけ、【フラッシュ】は自分のメインか、どちらかのアタックステップのフラッシュタイミング（12-2-1-4/5） */
export function magicTimingOk(g: GameState, side: Side, timing: 'main' | 'flash'): boolean {
  // バトルのないアタックステップで【メイン】を使うと、第2メインへ自動で進む
  const myMain = turnPlayerOf(g.setup, g.turn) === side && (g.step === 'main' || g.step === 'main2' || (g.step === 'attack' && !g.battle))
  return timing === 'main' ? myMain : myMain || g.step === 'attack'
}


/**
 * 修整の期限を、いつ消えるかが分かる言葉にする。
 * 「次の相手ターン」は効果を受けるカードの持ち主から見た相手のターン。
 */
export function expiryText(g: GameState, owner: Side, x: Expiry): { label: string; detail: string; short: string } {
  if (x === 'battle') return { label: 'このバトルだけ', detail: 'バトルが終わると消える', short: 'バトル中' }
  if (x === 'permanent') return { label: 'ずっと', detail: '自分で消すまで残る', short: 'ずっと' }
  const t = expiryTurn(g, owner, x) ?? g.turn
  const whose = nameOf(g.setup, turnPlayerOf(g.setup, t))
  if (x === 'turnEnd') return { label: 'このターンの終わりまで', detail: `ターン${t}（${whose}）のエンドで消える`, short: 'このターン' }
  return { label: '次の相手ターンの終わりまで', detail: `ターン${t}（${whose}）のエンドで消える`, short: `T${t}まで` }
}

/** かかっている修整の期限（短く）。カードのチップ・一覧に出す */
export function modExpiryShort(g: GameState, m: Mod): string {
  if (m.expiry === 'battle') return 'バトル中'
  if (m.expiry === 'permanent') return 'ずっと'
  if (m.expiresAtTurn === undefined) return ''
  return m.expiresAtTurn === g.turn ? 'このターン' : `T${m.expiresAtTurn}まで`
}
