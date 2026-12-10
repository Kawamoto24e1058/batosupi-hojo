import { nameOf, type GameEvent, type GameState, type Side } from '../game/model'
import type { ConnStatus } from '../sync/client'

/** 共通操作（戻す・ログ・連携・設定）。自分側のみ表示のときは相手ライフもここに出す */
export function Toolbar({
  game,
  otherSide,
  canUndo,
  canRedo,
  inRoom,
  status,
  dispatch,
  onUndo,
  onRedo,
  onLog,
  onRoom,
  onSettings,
}: {
  game: GameState
  /** 自分側のみ表示のとき、小さく出す相手側 */
  otherSide?: Side
  canUndo: boolean
  canRedo: boolean
  inRoom: boolean
  status: ConnStatus
  dispatch: (e: GameEvent) => void
  onUndo: () => void
  onRedo: () => void
  onLog: () => void
  onRoom: () => void
  onSettings: () => void
}) {
  return (
    <div className="toolbar">
      {otherSide && (
        <div className="opp-mini">
          <span>{nameOf(game.setup, otherSide)}</span>
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side: otherSide, delta: -1 })} aria-label="相手のライフを減らす">
            −
          </button>
          <b className="life-num">{game.players[otherSide].life}</b>
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side: otherSide, delta: 1 })} aria-label="相手のライフを増やす">
            ＋
          </button>
        </div>
      )}
      <div className="tools">
        <button className="btn sm" onClick={onUndo} disabled={!canUndo} aria-label="元に戻す">
          ↶<span className="tool-text"> 戻す</span>
        </button>
        <button className="btn sm hide-narrow" onClick={onRedo} disabled={!canRedo} aria-label="やり直す">
          ↷<span className="tool-text"> やり直す</span>
        </button>
        <button className="btn sm" onClick={onLog}>
          ログ
        </button>
        <button className={`btn sm link-btn ${inRoom ? `link-${status}` : ''}`} onClick={onRoom} aria-label="端末をつなぐ">
          <span className="link-dot" />
          連携
        </button>
        <button className="btn sm" onClick={onSettings} aria-label="設定">
          ⚙<span className="tool-text"> 設定</span>
        </button>
      </div>
    </div>
  )
}
