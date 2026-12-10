import type { GameEvent, GameState } from '../game/model'

/** 共通操作（元に戻す・ログ・設定）。自分側のみモードでは相手ライフもここに出す */
export function Toolbar({
  game,
  showOpp,
  canUndo,
  canRedo,
  dispatch,
  onUndo,
  onRedo,
  onLog,
  onSettings,
}: {
  game: GameState
  showOpp: boolean
  canUndo: boolean
  canRedo: boolean
  dispatch: (e: GameEvent) => void
  onUndo: () => void
  onRedo: () => void
  onLog: () => void
  onSettings: () => void
}) {
  return (
    <div className="toolbar">
      {showOpp && (
        <div className="opp-mini">
          <span>相手<span className="tool-text">ライフ</span></span>
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side: 'opp', delta: -1 })}>
            −
          </button>
          <b className="life-num">{game.players.opp.life}</b>
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side: 'opp', delta: 1 })}>
            ＋
          </button>
        </div>
      )}
      <div className="tools">
        <button className="btn sm" onClick={onUndo} disabled={!canUndo} aria-label="元に戻す">
          ↶<span className="tool-text"> 戻す</span>
        </button>
        <button className="btn sm" onClick={onRedo} disabled={!canRedo} aria-label="やり直す">
          ↷<span className="tool-text"> やり直す</span>
        </button>
        <button className="btn sm" onClick={onLog}>
          ログ
        </button>
        <button className="btn sm" onClick={onSettings}>
          設定
        </button>
      </div>
    </div>
  )
}
