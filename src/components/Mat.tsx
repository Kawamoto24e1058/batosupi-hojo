import { nameOf, turnPlayerOf, type Expiry, type GameEvent, type GameState, type Side } from '../game/model'
import { ActionDock } from './ActionDock'
import { STEP_LABEL, stepsForTurn } from '../game/rules'
import { CoreDots } from './CoreDots'
import { SpiritCard } from './SpiritCard'

const NUM = ['❶', '❷', '❸', '❹', '❺', '❻', '❼', '❽']

/** プレイシートの「ターンシークエンス」欄 */
function Sequence({
  game,
  side,
  controls,
  dispatch,
}: {
  game: GameState
  side: Side
  controls: boolean
  dispatch: (e: GameEvent) => void
}) {
  const tp = turnPlayerOf(game.setup, game.turn)
  const mine = tp === side
  const all = stepsForTurn(game.setup.format, 2) // 全ステップ（先攻1ターン目に無いものは打ち消し線）
  const now = stepsForTurn(game.setup.format, game.turn)
  return (
    <div className={`zone seq ${mine ? 'mine' : ''}`}>
      <div className="zone-label">
        {mine ? `ターン${game.turn}・${nameOf(game.setup, side)}のターン` : `${nameOf(game.setup, tp)}のターン中`}
      </div>
      <ol className="seq-list">
        {all.map((s, i) => {
          const skipped = !now.includes(s)
          const current = mine && s === game.step
          return (
            <li key={s} className={`${current ? 'now' : ''} ${skipped ? 'skip' : ''}`} aria-current={current ? 'step' : undefined}>
              <span className="seq-num">{NUM[i]}</span>
              {STEP_LABEL[s]}
            </li>
          )
        })}
      </ol>
      {controls && (
        <div className="seq-actions">
          {game.step === 'attack' && (
            <button className="btn sm" onClick={() => dispatch({ type: 'endBattle' })}>
              バトル終了（「バトル中」の修整を消す）
            </button>
          )}
          <button className="btn primary" onClick={() => dispatch({ type: 'nextStep' })}>
            {game.step === 'end' ? '相手のターンへ ▶' : '次のステップへ ▶'}
          </button>
          <button className="btn sm ghost" onClick={() => dispatch({ type: 'nextStep', until: 'main' })}>
            ⏭ メインまで進む
          </button>
        </div>
      )}
    </div>
  )
}

/** 1人分のプレイシート（左：シークエンス・ライフ・リザーブ／中央：フィールド／右：トラッシュ） */
export function Mat({
  game,
  side,
  flip,
  controls,
  selectedId,
  moving,
  expiry,
  setExpiry,
  dispatch,
  onSelect,
  onMoveStart,
  onDetail,
  onAdd,
}: {
  game: GameState
  side: Side
  flip: boolean
  controls: boolean
  /** このマットで選択中のスピリット */
  selectedId: string | null
  /** 選択中のスピリットからコアを移している最中 */
  moving: boolean
  expiry: Expiry
  setExpiry: (e: Expiry) => void
  dispatch: (e: GameEvent) => void
  onSelect: (id: string | null) => void
  onMoveStart: () => void
  onDetail: (id: string) => void
  onAdd: () => void
}) {
  const selected = game.players[side].spirits.find((s) => s.id === selectedId)
  const player = game.players[side]
  const core = game.setup.coreEnabled
  const active = turnPlayerOf(game.setup, game.turn) === side
  return (
    <section className={`mat ${side} ${flip ? 'flip' : ''} ${active ? 'active' : ''} ${core ? '' : 'nocore'}`}>
      <Sequence game={game} side={side} controls={controls} dispatch={dispatch} />

      <div className="zone life">
        <div className="zone-label">ライフ</div>
        <div className="zone-row">
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side, delta: -1 })} aria-label="ライフを減らす">
            −
          </button>
          <div className="zone-num life-num">{player.life}</div>
          <button className="btn sm" onClick={() => dispatch({ type: 'life', side, delta: 1 })} aria-label="ライフを増やす">
            ＋
          </button>
        </div>
        <CoreDots count={player.life} slots={game.setup.life} />
      </div>

      {core && (
        <div className="zone reserve">
          <div className="zone-label">リザーブ</div>
          <div className="zone-row">
            <button className="btn sm" onClick={() => dispatch({ type: 'reserve', side, delta: -1 })} aria-label="リザーブを減らす">
              −
            </button>
            <div className="zone-num core-num">{player.reserve}</div>
            <button className="btn sm" onClick={() => dispatch({ type: 'reserve', side, delta: 1 })} aria-label="リザーブを増やす">
              ＋
            </button>
          </div>
          <CoreDots count={player.reserve} />
        </div>
      )}

      <div className="zone field">
        <div className="zone-label">フィールド</div>
        <div className="field-cards">
          {player.spirits.map((s) => (
            <SpiritCard
              key={s.id}
              spirit={s}
              showCores={core}
              selected={s.id === selectedId}
              moveTarget={moving && s.id !== selectedId}
              onTap={() => {
                if (moving && selected) {
                  if (s.id !== selected.id) dispatch({ type: 'moveCore', side, from: selected.id, to: s.id })
                  return
                }
                onSelect(s.id === selectedId ? null : s.id)
              }}
              onToggleExhaust={() =>
                dispatch({ type: 'exhaust', side, id: s.id, state: s.exhausted ? 'ready' : 'exhausted' })
              }
            />
          ))}
          <div className="slot">
            <button className="card add" onClick={onAdd} aria-label={`${nameOf(game.setup, side)}のスピリットを召喚`}>
              <span className="add-plus">＋</span>
              <span>召喚</span>
            </button>
          </div>
        </div>
        {selected ? (
          <ActionDock
            game={game}
            side={side}
            spirit={selected}
            expiry={expiry}
            moving={moving}
            setExpiry={setExpiry}
            dispatch={dispatch}
            onMoveStart={onMoveStart}
            onDetail={() => onDetail(selected.id)}
            onClose={() => onSelect(null)}
          />
        ) : (
          player.spirits.length > 0 && <p className="field-hint">タップ：選んで操作／長押し：疲労・回復</p>
        )}
      </div>

      {core && (
        <div className="zone trash">
          <div className="zone-label">トラッシュ</div>
          <div className="zone-row">
            <button
              className="btn sm"
              onClick={() => dispatch({ type: 'trash', side, delta: -1 })}
              disabled={player.trash === 0}
              aria-label="トラッシュのコアをリザーブへ戻す"
            >
              −
            </button>
            <div className="zone-num">{player.trash}</div>
            <button
              className="btn sm"
              onClick={() => dispatch({ type: 'trash', side, delta: 1 })}
              disabled={player.reserve === 0}
              aria-label="コストを払う（リザーブからトラッシュへ）"
            >
              ＋
            </button>
          </div>
          <CoreDots count={player.trash} />
          <p className="zone-note">＋でリザーブからコストを払う</p>
        </div>
      )}
    </section>
  )
}
