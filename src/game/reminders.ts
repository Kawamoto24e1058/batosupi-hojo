import { fmtSigned, nameOf, type GameState, type Side, type Todo } from './model'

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
