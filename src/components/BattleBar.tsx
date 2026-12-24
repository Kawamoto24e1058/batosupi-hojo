import { activatable, cardKey, type CardEval } from '../game/cards'
import { nameOf, other, type GameEvent, type GameState, type Side } from '../game/model'

/** 公式ルールマニュアル「バトルの手順」❶〜❼。いまどこかを示す */
const FLOW = ['アタック', 'フラッシュ', 'ブロック', 'フラッシュ', '解決', '破壊', '終了']

function BattleFlow({ at, hint }: { at: number; hint: string }) {
  return (
    <div className="battle-flow">
      <ol aria-label="バトルの手順">
        {FLOW.map((f, i) => (
          <li key={i} className={i < at ? 'done' : i === at ? 'now' : ''}>
            {f}
          </li>
        ))}
      </ol>
      <span className="flow-hint">{hint}</span>
    </div>
  )
}

/** フラッシュタイミングに使えるもの：カードの【フラッシュ】効果と、マジック */
function FlashPanel({ game, dispatch, onMagic }: { game: GameState; dispatch: (e: GameEvent) => void; onMagic: (side: Side) => void }) {
  const def = other(game.battle!.attacker.side)
  // 防御側から使う（公式ルールマニュアル「フラッシュの使用ルール」）
  const order: Side[] = [def, other(def)]
  const list = activatable(game, 'flash', order)
  return (
    <div className="flash-panel">
      {list.map((a) => (
        <button
          key={`${a.side}${a.card.id}${a.effect.id}`}
          className={`btn sm flash-fx ${a.side}`}
          disabled={a.used}
          onClick={() => dispatch({ type: 'useEffect', side: a.side, id: a.card.id, effectId: a.effect.id })}
          title={a.used ? 'このターンは使用済み（1ターンに1回）' : '使ったら押す'}
        >
          ⚡{nameOf(game.setup, a.side)}「{a.card.name}」{a.effect.text}
          {a.used ? '（使用済み）' : a.effect.once ? '（1ターンに1回）' : a.effect.oncePerBattle ? '（1バトルに1回）' : ''}
        </button>
      ))}
      {order.map((sd) => (
        <button key={sd} className="btn sm flash-magic" onClick={() => onMagic(sd)}>
          🪄 {nameOf(game.setup, sd)}がマジック
        </button>
      ))}
    </div>
  )
}

/**
 * 進行中のバトル。アタック（上スワイプ）で表示し、ブロックされたら BP を比べて結果をワンタップで反映する。
 * ライフが0になったときの表示もここに出す。
 */
export function BattleBar({
  game,
  evals,
  dispatch,
  onMagic,
}: {
  game: GameState
  evals: Map<string, CardEval>
  dispatch: (e: GameEvent) => void
  onMagic: (side: Side) => void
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
        </div>
        <BattleFlow at={1} hint="フラッシュは防御側から交互に（両者パスで終了）→ ブロックは相手のスピリットを上スワイプ" />
        <FlashPanel game={game} dispatch={dispatch} onMagic={onMagic} />
        <div className="battle-actions">
          <button className="btn danger" onClick={() => dispatch({ type: 'endBattle', damage: { side: def, n } })}>
            {nameOf(game.setup, def)}のライフ −{n}
          </button>
          <button className="btn" onClick={() => dispatch({ type: 'endBattle', destroy: [b.attacker] })}>
            ブロックされ負け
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
      {/* BP の比べ合い：大きな数字と、どちらがいくつ上かを文章で（BP 以外の効果はアプリでは判定しない） */}
      <div className="battle-vs">
        <div className="bv-side">
          <b className={`num ${atkBP >= blkBP ? 'win' : 'lose'}`}>{atkBP}</b>
          <small>{who(b.attacker.side, atk.name)}</small>
        </div>
        <span className="bv-x">vs</span>
        <div className="bv-side r">
          <b className={`num ${blkBP >= atkBP ? 'win' : 'lose'}`}>{blkBP}</b>
          <small>{who(b.blocker.side, blk.name)}</small>
        </div>
      </div>
      <p className="battle-verdict">
        {atkBP === blkBP
          ? 'BP は同じ（相打ち）'
          : `${atkBP > blkBP ? atk.name : blk.name}が BP で上回っています（差 ${Math.abs(atkBP - blkBP)}）`}
      </p>
      <BattleFlow at={3} hint="ブロック時効果 → フラッシュ（防御側から交互）→ BPの低い方を破壊（同じなら両方）" />
      <FlashPanel game={game} dispatch={dispatch} onMagic={onMagic} />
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
