import { useState } from 'react'
import { cardKey, maxLvOf, type CardEval } from '../game/cards'
import { FieldSymbols } from './FieldSymbols'
import { soulOf } from '../game/cores'
import { dropAttr } from './coreDragContext'
import type { QuickSummon, SummonSpec } from '../game/summon'
import { BPPicker } from './BPPicker'
import { nameOf, turnPlayerOf, type Expiry, type GameEvent, type GameState, type Side, type Spirit } from '../game/model'
import { newId } from '../store'
import { ActionDock } from './ActionDock'
import { STEP_LABEL, stepsForTurn, type StepId } from '../game/rules'
import { CoreDots } from './CoreDots'
import { expiringMods } from '../game/reminders'
import { SpiritCard, type CardMode } from './SpiritCard'

/** ターン表示とステップ操作（1行）。細かいステップ一覧は出さず、必要な区切りだけボタンにする */
function TurnBar({
  game,
  side,
  controls,
  dispatch,
  onMemo,
  onMagic,
}: {
  game: GameState
  side: Side
  controls: boolean
  dispatch: (e: GameEvent) => void
  onMemo: () => void
  onMagic: () => void
}) {
  const tp = turnPlayerOf(game.setup, game.turn)
  const mine = tp === side
  // 自分側のみ表示の端末では、相手のターンもこの欄から進める
  const show = mine || controls
  const steps = stepsForTurn(game.setup.format, game.turn)
  const hasAttack = steps.includes('attack')
  const step = game.step
  const beforeMain = steps.indexOf(step) < steps.indexOf('main')
  const next = (until?: StepId) => dispatch({ type: 'nextStep', until })
  // ターン終了で消える修整・このターンのやることを、押す前にボタンへ出す（止めはしない）
  const losing = expiringMods(game, 'turn').length
  const open = (game.todos ?? []).filter((t) => t.until === game.turn || t.until === 'step').length
  const warn = [losing ? `修整${losing}が消える` : '', open ? `未確認${open}` : ''].filter(Boolean).join('・')
  const endTurn = (
    <button className="btn primary end-turn" onClick={() => next('main')}>
      ターン終了 ▶{warn && <small className="end-warn">{warn}</small>}
    </button>
  )
  return (
    <div className={`zone seq turnbar ${mine ? 'mine' : ''} ${show ? 'show' : ''}`}>
      <div className="turn-info">
        {show ? (
          <>
            <b>ターン{game.turn}</b>
            <span className={mine ? '' : 'opp-turn'}>{nameOf(game.setup, tp)}のターン</span>
            <span className={`phase ${step === 'attack' ? 'attack' : ''}`}>{STEP_LABEL[step]}</span>
            <button className="btn sm memo-btn" onClick={onMagic} aria-label={`${nameOf(game.setup, side)}がマジックを使う`}>
              🪄
            </button>
            <button className="btn sm memo-btn" onClick={onMemo} aria-label="忘れ防止メモを追加">
              📌
            </button>
          </>
        ) : (
          <span className="muted">{nameOf(game.setup, side)}：待機中</span>
        )}
      </div>
      {controls && (
        <div className="turn-actions">
          {beforeMain && (
            <button className="btn primary" onClick={() => next('main')}>
              メインへ ▶
            </button>
          )}
          {step === 'main' && (
            <>
              {hasAttack && (
                <button className="btn attack-btn" onClick={() => next('attack')}>
                  ⚔ アタックへ
                </button>
              )}
              {endTurn}
            </>
          )}
          {step === 'attack' && (
            <>
              {!game.battle && (
                <button className="btn" onClick={() => dispatch({ type: 'endBattle' })} title="「バトル中」の修整を消す">
                  バトル終了
                </button>
              )}
              <button className="btn primary" onClick={() => next()}>
                アタック終了 ▶
              </button>
            </>
          )}
          {(step === 'main2' || step === 'end') && endTurn}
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
  onLvAsk,
  onAdd,
  onMemo,
  onMagic,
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
  /** かんたん：まだ BP を登録していない Lv に上げる（BP を聞く） */
  onLvAsk: (id: string, lv: number) => void
  /** nexus=true でネクサスの配置 */
  onAdd: (nexus: boolean) => void
  onMemo: () => void
  onMagic: () => void
}) {
  const selected = game.players[side].spirits.find((s) => s.id === selectedId)
  const player = game.players[side]
  const spirits = player.spirits.filter((s) => s.kind !== 'nexus')
  const nexuses = player.spirits.filter((s) => s.kind === 'nexus')
  const quickNexus = quick.filter((q) => q.spec.card?.kind === 'nexus')
  const quickSpirits = quick.filter((q) => q.spec.card?.kind !== 'nexus')
  const core = game.setup.coreEnabled
  const [paying, setPaying] = useState(false)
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
      <TurnBar game={game} side={side} controls={controls} dispatch={dispatch} onMemo={onMemo} onMagic={onMagic} />

      <div className="zone life" data-drop={core ? dropAttr(side, 'life') : undefined}>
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
        <CoreDots count={player.life} slots={game.setup.life} drag={core ? { side, loc: 'life' } : undefined} />
      </div>

      {core && (
        <div className="zone reserve" data-drop={dropAttr(side, 'reserve')}>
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
          <CoreDots count={player.reserve} soul={soulOf(player) === 'reserve'} drag={{ side, loc: 'reserve' }} />
        </div>
      )}

      <div className="zone field">
        <div className="zone-label">フィールド</div>
        <FieldSymbols game={game} side={side} dispatch={dispatch} />
        <div className="nexus-row">
          <span className="nexus-label">ネクサス</span>
          {nexuses.map((s) => (
            <SpiritCard
              key={s.id}
              turn={game.turn}
              side={side}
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
              onLv={(lv) => (lv <= maxLvOf(s) ? dispatch({ type: 'editSpirit', side, id: s.id, lv }) : onLvAsk(s.id, lv))}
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
          {quickNexus.map((q) => (
            <button key={q.key} className="btn sm nexus-quick" onClick={() => onQuick(q.spec)} title="すぐ配置">
              {q.label}
              <small>{q.sub}</small>
            </button>
          ))}
          <button className="btn sm ghost nexus-add" onClick={() => onAdd(true)} aria-label={`${nameOf(game.setup, side)}のネクサスを配置`}>
            ＋ 配置
          </button>
        </div>
        <div className="field-cards">
          {spirits.map((s) => (
            <SpiritCard
              key={s.id}
              turn={game.turn}
              side={side}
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
              onLv={(lv) => (lv <= maxLvOf(s) ? dispatch({ type: 'editSpirit', side, id: s.id, lv }) : onLvAsk(s.id, lv))}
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
            <button className="card add" onClick={() => onAdd(false)} aria-label={`${nameOf(game.setup, side)}のスピリットを召喚`}>
              <span className="add-plus">＋</span>
              <span>召喚</span>
            </button>
          </div>
          {quickSpirits.length > 0 && (
            <div className="quick-summon">
              <span>すぐ出す</span>
              {quickSpirits.map((q) => (
                <button key={q.key} className="btn" onClick={() => onQuick(q.spec)}>
                  {q.label}
                  <small>{q.sub}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        {pickSpirit ? (
          <BPPicker
            key={`${picking.id}${picking.sign}`}
            game={game}
            side={side}
            onRemove={(modId) => dispatch({ type: 'removeMod', side, id: pickSpirit.id, modId })}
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
        <div className="zone trash" data-drop={dropAttr(side, 'trash')}>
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
              aria-label="リザーブからトラッシュへ1個"
            >
              ＋
            </button>
          </div>
          <CoreDots count={player.trash} soul={soulOf(player) === 'trash'} drag={{ side, loc: 'trash' }} />
          {paying ? (
            <div className="pay-chips" role="group" aria-label="払うコスト">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  className="btn chip"
                  disabled={n > player.reserve}
                  onClick={() => {
                    dispatch({ type: 'trash', side, delta: n })
                    setPaying(false)
                  }}
                >
                  {n}
                </button>
              ))}
              <button className="btn ghost sm" onClick={() => setPaying(false)}>
                やめる
              </button>
            </div>
          ) : (
            <button className="btn sm pay-btn" disabled={player.reserve === 0} onClick={() => setPaying(true)}>
              コストを払う
            </button>
          )}
        </div>
      )}
    </section>
  )
}
