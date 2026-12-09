import { SIDE_LABEL, turnPlayerOf, type GameState } from '../game/model'
import { STEP_LABEL, stepsForTurn } from '../game/rules'

export function TurnBar({
  game,
  canUndo,
  canRedo,
  onNext,
  onSkipToMain,
  onEndBattle,
  onUndo,
  onRedo,
  onLog,
  onSettings,
  oppLife,
}: {
  game: GameState
  canUndo: boolean
  canRedo: boolean
  onNext: () => void
  onSkipToMain: () => void
  onEndBattle: () => void
  onUndo: () => void
  onRedo: () => void
  onLog: () => void
  onSettings: () => void
  /** 自分側のみモードで相手ライフを小さく表示 */
  oppLife?: number
}) {
  const tp = turnPlayerOf(game.setup, game.turn)
  const steps = stepsForTurn(game.setup.format, game.turn)
  const battleMods = Object.values(game.players).some((p) => p.spirits.some((s) => s.mods.some((m) => m.expiry === 'battle')))
  return (
    <div className="turnbar">
      <div className="turn-info">
        <div className="turn-title">
          <span className="turn-no">T{game.turn}</span>
          <span className={`turn-owner ${tp}`}>{SIDE_LABEL[tp]}のターン</span>
          {oppLife !== undefined && <span className="opp-life">相手ライフ {oppLife}</span>}
        </div>
        <ol className="steps" aria-label="ステップ">
          {steps.map((s) => (
            <li key={s} className={s === game.step ? 'now' : ''} aria-current={s === game.step ? 'step' : undefined}>
              {STEP_LABEL[s]}
            </li>
          ))}
        </ol>
      </div>
      <div className="turn-actions">
        <button className="btn" onClick={onUndo} disabled={!canUndo} aria-label="元に戻す">
          ↶
        </button>
        <button className="btn" onClick={onRedo} disabled={!canRedo} aria-label="やり直す">
          ↷
        </button>
        <button className="btn" onClick={onLog}>
          ログ
        </button>
        <button className="btn" onClick={onSettings} aria-label="設定">
          ⚙
        </button>
        {game.step === 'attack' && (
          <button className={`btn ${battleMods ? 'warn' : ''}`} onClick={onEndBattle}>
            バトル終了
          </button>
        )}
        <button className="btn" onClick={onSkipToMain} title="メインステップまで進める（自動処理も実行）">
          ⏭メイン
        </button>
        <button className="btn primary" onClick={onNext}>
          次へ ▶
        </button>
      </div>
    </div>
  )
}
