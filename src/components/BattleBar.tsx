import { cardKey, type CardEval } from '../game/cards'
import { nameOf, other, type GameEvent, type GameState, type Side } from '../game/model'

/**
 * 進行中のバトル。アタック（上スワイプ）で表示し、ブロックされたら BP を比べて結果をワンタップで反映する。
 * ライフが0になったときの表示もここに出す。
 */
export function BattleBar({
  game,
  evals,
  dispatch,
}: {
  game: GameState
  evals: Map<string, CardEval>
  dispatch: (e: GameEvent) => void
}) {
  const loser = (['me', 'opp'] as Side[]).find((sd) => game.players[sd].life === 0)
  const b = game.battle
  const find = (side: Side, id: string) => game.players[side].spirits.find((s) => s.id === id)
  const atk = b && find(b.attacker.side, b.attacker.id)

  if (!atk || !b || game.step !== 'attack') {
    if (!loser) return null
    return (
      <div className="battle-bar over" role="status">
        <b>{nameOf(game.setup, loser)}のライフが0になりました。{nameOf(game.setup, other(loser))}の勝ち</b>
        <span className="muted small">間違いなら「◀ 戻る」で戻せます</span>
      </div>
    )
  }

  const bpOf = (side: Side, id: string) => evals.get(cardKey(side, id))?.total ?? 0
  const atkBP = bpOf(b.attacker.side, atk.id)
  const def = other(b.attacker.side)
  const n = atk.symbols ?? 1
  const blk = b.blocker && find(b.blocker.side, b.blocker.id)
  const who = (side: Side, name: string) => `${nameOf(game.setup, side)}「${name}」`

  if (!blk || !b.blocker) {
    return (
      <div className="battle-bar" role="region" aria-label="バトル">
        <div className="battle-info">
          <span className="battle-tag">⚔ アタック中</span>
          <span>
            {who(b.attacker.side, atk.name)} <b>BP {atkBP}</b>
          </span>
          <span className="muted small">相手がブロックするなら、相手のスピリットを上スワイプ</span>
        </div>
        <div className="battle-actions">
          <button className="btn danger" onClick={() => dispatch({ type: 'endBattle', damage: { side: def, n } })}>
            {nameOf(game.setup, def)}のライフ −{n}
          </button>
          <button className="btn" onClick={() => dispatch({ type: 'endBattle', destroy: [b.attacker] })}>
            ブロックされて負け（破壊）
          </button>
          <button className="btn ghost" onClick={() => dispatch({ type: 'endBattle' })}>
            何もせず終了
          </button>
        </div>
      </div>
    )
  }

  const blkBP = bpOf(b.blocker.side, blk.id)
  const destroy =
    atkBP > blkBP ? [b.blocker] : atkBP < blkBP ? [b.attacker] : [b.attacker, b.blocker]
  const result =
    atkBP > blkBP
      ? `${who(b.blocker.side, blk.name)}を破壊`
      : atkBP < blkBP
        ? `${who(b.attacker.side, atk.name)}を破壊`
        : '相打ち（両方破壊）'
  return (
    <div className="battle-bar" role="region" aria-label="バトル">
      <div className="battle-info">
        <span className="battle-tag">⚔ バトル</span>
        <span>
          {atk.name} <b className={atkBP >= blkBP ? 'win' : 'lose'}>{atkBP}</b>
          <span className="vs"> vs </span>
          {blk.name} <b className={blkBP >= atkBP ? 'win' : 'lose'}>{blkBP}</b>
        </span>
      </div>
      <div className="battle-actions">
        <button className="btn primary" onClick={() => dispatch({ type: 'endBattle', destroy })}>
          {result}して終了
        </button>
        <button className="btn ghost" onClick={() => dispatch({ type: 'endBattle' })}>
          破壊せず終了
        </button>
      </div>
    </div>
  )
}
