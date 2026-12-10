import { EXPIRY_LABEL, nameOf, type Expiry, type GameEvent, type GameState, type Side } from '../game/model'
import type { ConnStatus } from '../sync/client'
import { EXPIRY_ICON } from './expiry'

const EXPIRY_SHORT: Record<Expiry, string> = {
  turnEnd: 'ターン終了まで',
  oppTurnEnd: '相手ターン終了まで',
  battle: 'バトル中',
  permanent: 'ずっと',
}

export interface HistoryInfo {
  /** 直前の操作（戻るで取り消されるもの） */
  last?: { text: string; notes: string[] }
  /** 進むでやり直せる操作 */
  next?: { text: string }
  /** 直前の操作が BP 修整なら、その期限をここで切り替えられる */
  modExpiry?: { expiry: Expiry; onCycle: () => void }
}

/** 共通操作（戻る・進む・ログ・連携・設定）。自分側のみ表示のときは相手ライフもここに出す */
export function Toolbar({
  game,
  otherSide,
  canUndo,
  canRedo,
  history,
  inRoom,
  status,
  dispatch,
  onUndo,
  onRedo,
  onLog,
  onRoom,
  onHelp,
  onSettings,
}: {
  game: GameState
  /** 自分側のみ表示のとき、小さく出す相手側 */
  otherSide?: Side
  canUndo: boolean
  canRedo: boolean
  history: HistoryInfo
  inRoom: boolean
  status: ConnStatus
  dispatch: (e: GameEvent) => void
  onUndo: () => void
  onRedo: () => void
  onLog: () => void
  onRoom: () => void
  onHelp: () => void
  onSettings: () => void
}) {
  const { last, next, modExpiry } = history
  const note = last?.notes.find((n) => n.startsWith('🔔')) ?? last?.notes.at(-1)
  return (
    <div className="toolbar">
      <div className="toolbar-row">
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
          <button className="btn sm" onClick={onLog}>
            ログ
          </button>
          <button className={`btn sm link-btn ${inRoom ? `link-${status}` : ''}`} onClick={onRoom} aria-label="端末をつなぐ">
            <span className="link-dot" />
            連携
          </button>
          <button className="btn sm" onClick={onHelp} aria-label="操作方法">
            ？
          </button>
          <button className="btn sm" onClick={onSettings} aria-label="設定">
            ⚙
          </button>
        </div>
      </div>
      <div className="history" role="group" aria-label="操作の履歴">
        <button className="btn hist-btn" onClick={onUndo} disabled={!canUndo} aria-label={last ? `戻る：${last.text}を取り消す` : '戻る'}>
          ◀<span className="hist-label">戻る</span>
        </button>
        <button className="hist-text" onClick={onLog} title="ログを開く">
          {last ? (
            <>
              <span className="hist-main">{last.text}</span>
              {note && <span className={`hist-note ${note.startsWith('🔔') ? 'trig' : ''}`}>{note}</span>}
            </>
          ) : (
            <span className="hist-main muted">まだ操作はありません</span>
          )}
        </button>
        {modExpiry && (
          <button
            className="btn sm hist-expiry"
            onClick={modExpiry.onCycle}
            title={`期限：${EXPIRY_LABEL[modExpiry.expiry]}（タップで変更）`}
          >
            {EXPIRY_ICON[modExpiry.expiry]} {EXPIRY_SHORT[modExpiry.expiry]}
          </button>
        )}
        <button className="btn hist-btn" onClick={onRedo} disabled={!canRedo} aria-label={next ? `進む：${next.text}をやり直す` : '進む'}>
          <span className="hist-label">進む</span>▶
        </button>
      </div>
    </div>
  )
}
