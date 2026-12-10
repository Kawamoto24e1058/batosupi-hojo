import type { CardEval } from '../game/cards'
import { EXPIRY_LABEL, exStateOf, fmtSigned, turnPlayerOf, type Expiry, type GameEvent, type GameState, type Side, type Spirit } from '../game/model'
import { newId } from '../store'

const QUICK = [-1000, 1000, 2000, 3000]
const EXPIRY_ORDER: Expiry[] = ['turnEnd', 'oppTurnEnd', 'battle', 'permanent']
const EXPIRY_SHORT: Record<Expiry, string> = {
  turnEnd: 'ターン終了まで',
  oppTurnEnd: '相手ターン終了まで',
  battle: 'バトル中',
  permanent: 'ずっと',
}

/**
 * 選んだスピリットの操作パネル。よく使う操作（疲労・コア・BP増減）を1タップで行う。
 * カードを選び直さなくても続けて操作できる。
 */
export function ActionDock({
  game,
  ev,
  side,
  spirit,
  expiry,
  moving,
  setExpiry,
  dispatch,
  onMoveStart,
  onDetail,
  onClose,
}: {
  game: GameState
  ev: CardEval
  side: Side
  spirit: Spirit
  expiry: Expiry
  moving: boolean
  setExpiry: (e: Expiry) => void
  dispatch: (e: GameEvent) => void
  onMoveStart: () => void
  onDetail: () => void
  onClose: () => void
}) {
  const core = game.setup.coreEnabled
  const reserve = game.players[side].reserve
  const others = game.players[side].spirits.length > 1
  const id = spirit.id
  const ex = exStateOf(spirit)
  const tp = turnPlayerOf(game.setup, game.turn)
  const inAttack = game.step === 'attack'
  const bp = ev.total

  // 状況に合わせて「アタック／ブロック／疲労／回復」を出し分ける
  let exLabel = '疲労させる'
  let exEvent: GameEvent = { type: 'exhaust', side, id, state: 'exhausted' }
  if (ex !== 'ready') {
    exLabel = '回復させる'
    exEvent = { type: 'exhaust', side, id, state: 'ready' }
  } else if (inAttack && tp === side) {
    exLabel = 'アタック'
    exEvent = { type: 'exhaust', side, id, state: 'exhausted', reason: 'attack' }
  } else if (inAttack) {
    exLabel = 'ブロック'
    exEvent = { type: 'exhaust', side, id, state: 'exhausted', reason: 'block' }
  }

  if (moving) {
    return (
      <div className="dock" role="region" aria-label="コア移動">
        <div className="dock-row">
          <span className="dock-msg">
            「{spirit.name}」のコアを移すスピリットをタップ（1回で1個）
          </span>
          <button className="btn primary" onClick={onClose}>
            完了
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="dock" role="region" aria-label={`${spirit.name}の操作`}>
      <div className="dock-row">
        <div className="dock-title">
          <span className="dock-name">{spirit.name}</span>
          {spirit.kind === 'nexus' ? (
            <span className="dock-bp">ネクサス{ev.lv > 0 ? ` Lv${ev.lv}` : ''}</span>
          ) : (
            <span className={`dock-bp ${bp > ev.base ? 'up' : bp < ev.base ? 'down' : ''}`}>BP {bp}</span>
          )}
        </div>
        <button className={`btn dock-ex ${ex !== 'ready' ? 'on' : ''}`} onClick={() => dispatch(exEvent)}>
          {exLabel}
        </button>
        {core && (
          <div className="dock-core" aria-label="コア">
            <button
              className="btn"
              disabled={spirit.cores === 0}
              onClick={() => dispatch({ type: 'spiritCore', side, id, delta: -1 })}
              aria-label="コアを1個リザーブへ"
            >
              −
            </button>
            <span className="dock-core-n">●{spirit.cores}</span>
            <button
              className="btn"
              disabled={reserve === 0}
              onClick={() => dispatch({ type: 'spiritCore', side, id, delta: 1 })}
              aria-label="リザーブからコアを1個置く"
            >
              ＋
            </button>
          </div>
        )}
        <button className="btn ghost dock-x" onClick={onClose} aria-label="選択を解除">
          ✕
        </button>
      </div>
      {spirit.kind !== 'nexus' && <div className="dock-row">
        <button
          className="btn dock-expiry"
          onClick={() => setExpiry(EXPIRY_ORDER[(EXPIRY_ORDER.indexOf(expiry) + 1) % EXPIRY_ORDER.length])}
          title={`期限：${EXPIRY_LABEL[expiry]}（タップで切替）`}
        >
          <small>期限</small>
          {EXPIRY_SHORT[expiry]}
        </button>
        {QUICK.map((v) => (
          <button
            key={v}
            className={`btn dock-bpbtn ${v > 0 ? 'up' : 'down'}`}
            onClick={() => dispatch({ type: 'addMod', side, id, modId: newId(), value: v, expiry })}
          >
            {fmtSigned(v)}
          </button>
        ))}
      </div>}
      <div className="dock-row sub">
        {core && others && spirit.cores > 0 && (
          <button className="btn sm" onClick={onMoveStart}>
            コアを他へ移す
          </button>
        )}
        <button className="btn sm danger" onClick={() => (dispatch({ type: 'removeSpirit', side, id }), onClose())}>
          破壊
        </button>
        <button className="btn sm" onClick={onDetail}>
          詳細（Lv・効果・メモ…）
        </button>
      </div>
    </div>
  )
}
