import { useState } from 'react'
import { cardKey, type CardEval } from '../game/cards'
import type { QuickSummon, SummonSpec } from '../game/summon'
import { BPPicker } from './BPPicker'
import { nameOf, turnPlayerOf, type Expiry, type GameEvent, type GameState, type Side, type Spirit } from '../game/model'
import { newId } from '../store'
import { ActionDock } from './ActionDock'
import { STEP_LABEL, stepsForTurn } from '../game/rules'
import { CoreDots } from './CoreDots'
import { SpiritCard, type CardMode } from './SpiritCard'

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
        {mine ? `ターン${game.turn}・${nameOf(game.setup, side)}のターン` : `${nameOf(game.setup, side)}：待機中`}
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
  evals,
  mode,
  bpPick,
  quick,
  onQuick,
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
  evals: Map<string, CardEval>
  mode: CardMode
  /** 左右スワイプで値を選ぶ */
  bpPick: boolean
  /** すぐ出すボタン */
  quick: QuickSummon[]
  onQuick: (spec: SummonSpec) => void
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
  const [picking, setPicking] = useState<{ id: string; sign: 1 | -1 } | null>(null)
  const pickSpirit = picking && player.spirits.find((s) => s.id === picking.id)
  const tp = turnPlayerOf(game.setup, game.turn)
  const active = tp === side
  const inAttack = game.step === 'attack'

  /** 上スワイプ（疲労系）の内容：状況でアタック／ブロック／疲労／回復を出し分ける */
  const upAction = (s: Spirit): { label: string; ev: GameEvent } => {
    if (s.exhausted) return { label: '回復', ev: { type: 'exhaust', side, id: s.id, state: 'ready' } }
    if (inAttack && s.kind !== 'nexus')
      return active
        ? { label: 'アタック', ev: { type: 'exhaust', side, id: s.id, state: 'exhausted', reason: 'attack' } }
        : { label: 'ブロック', ev: { type: 'exhaust', side, id: s.id, state: 'exhausted', reason: 'block' } }
    return { label: '疲労', ev: { type: 'exhaust', side, id: s.id, state: 'exhausted' } }
  }
  // ジェスチャーの BP 修整の期限：アタックステップ中は「バトル中」、それ以外は「ターン終了まで」（あとから戻る/進むバー横で変更可）
  const gestureExpiry: Expiry = inAttack ? 'battle' : 'turnEnd'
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
              ev={evals.get(cardKey(side, s.id))!}
              showCores={core}
              selected={s.id === selectedId}
              moveTarget={moving && s.id !== selectedId}
              flipped={flip}
              mode={mode}
              upLabel={upAction(s).label}
              bpStep={1000}
              bpPick={bpPick}
              onBPPick={(sign) => {
                onSelect(null)
                setPicking({ id: s.id, sign })
              }}
              onDetail={() => onDetail(s.id)}
              onSwipeUp={() => dispatch(upAction(s).ev)}
              onSwipeDown={() => {
                if (s.id === selectedId) onSelect(null)
                dispatch({ type: 'removeSpirit', side, id: s.id })
              }}
              onCore={(delta) => dispatch({ type: 'spiritCore', side, id: s.id, delta })}
              onBP={(value) => dispatch({ type: 'addMod', side, id: s.id, modId: newId(), value, expiry: gestureExpiry })}
              onTap={() => {
                setPicking(null)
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
            <button className="card add" onClick={onAdd} aria-label={`${nameOf(game.setup, side)}の召喚・配置`}>
              <span className="add-plus">＋</span>
              <span>召喚・配置</span>
            </button>
          </div>
        </div>
        {quick.length > 0 && (
          <div className="quick-summon">
            <span>すぐ出す</span>
            {quick.map((q) => (
              <button key={q.key} className="btn" onClick={() => onQuick(q.spec)}>
                {q.label}
                <small>{q.sub}</small>
              </button>
            ))}
          </div>
        )}
        {pickSpirit ? (
          <BPPicker
            key={`${picking.id}${picking.sign}`}
            spirit={pickSpirit}
            bp={evals.get(cardKey(side, pickSpirit.id))?.total ?? 0}
            sign={picking.sign}
            defaultExpiry={gestureExpiry}
            onPick={(value, exp) => dispatch({ type: 'addMod', side, id: pickSpirit.id, modId: newId(), value, expiry: exp })}
            onClose={() => setPicking(null)}
          />
        ) : selected ? (
          <ActionDock
            game={game}
            ev={evals.get(cardKey(side, selected.id))!}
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
          player.spirits.length > 0 && <p className="field-hint">
              {mode === 'gesture'
                ? '↑疲労・回復／↓破壊／← BP− ／ BP＋ →／左右タップ：コア／長押し：詳細'
                : 'タップ：選んで操作／長押し：疲労・回復'}
            </p>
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
