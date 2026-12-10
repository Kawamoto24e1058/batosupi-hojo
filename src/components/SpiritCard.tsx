import type { CardEval } from '../game/cards'
import { useRef } from 'react'
import { fmtSigned, type Side, type Spirit } from '../game/model'
import { dropAttr } from './coreDragContext'
import { EXPIRY_ICON } from './expiry'
import { useCardGesture, useLongPress } from '../hooks'
import { CoreDots } from './CoreDots'


/** 「基本 5000 ＋3000 −2000 ＝ 6000」形式の内訳 */
export function BPBreakdown({ spirit, ev }: { spirit: Spirit; ev: CardEval }) {
  return (
    <div className="breakdown">
      <span className="bd-base">
        {ev.lv > 0 && (spirit.lvBPs?.length ?? 0) > 0 ? `Lv${ev.lv} ` : '基本 '}
        {ev.base}
      </span>
      {spirit.mods.map((m) => (
        <span key={m.id} className={`bd-mod ${m.value >= 0 ? 'up' : 'down'}`}>
          {fmtSigned(m.value)}
          <small>{EXPIRY_ICON[m.expiry]}</small>
        </span>
      ))}
      {ev.aura.map((a, i) => (
        <span key={i} className={`bd-mod ${a.value >= 0 ? 'up' : 'down'}`} title={`「${a.from}」の効果`}>
          {fmtSigned(a.value)}
          <small>◆{a.from}</small>
        </span>
      ))}
      <span className="bd-total">＝ {ev.total}</span>
    </div>
  )
}

export type CardMode = 'gesture' | 'dock'

/** フィールドに置かれたカード。疲労すると実物と同じく横向きになる */
export function SpiritCard({
  side,
  spirit,
  ev,
  showCores,
  selected,
  moveTarget,
  flipped,
  mode,
  upLabel,
  bpStep,
  bpPick,
  onBPPick,
  onTap,
  onDetail,
  onToggleExhaust,
  onSwipeUp,
  onSwipeDown,
  onCore,
  onBP,
}: {
  side: Side
  spirit: Spirit
  ev: CardEval
  showCores: boolean
  selected: boolean
  /** コア移動中に、移動先として選べる状態 */
  moveTarget: boolean
  /** 180度回転して表示している（ジェスチャーの向きを反転） */
  flipped: boolean
  mode: CardMode
  /** 上スワイプで行う操作名（アタック／ブロック／疲労／回復） */
  upLabel: string
  bpStep: number
  /** true：左右スワイプで値を選ぶパネルを開く／false：長さで決める */
  bpPick: boolean
  /** 中央タップ（dock モードではカード全体） */
  onTap: () => void
  onDetail: () => void
  onToggleExhaust: () => void
  onSwipeUp: () => void
  onSwipeDown: () => void
  onCore: (delta: number) => void
  onBP: (delta: number) => void
  onBPPick: (sign: 1 | -1) => void
}) {
  const nexus = spirit.kind === 'nexus'
  const gesture = mode === 'gesture'
  const ref = useRef<HTMLDivElement>(null)
  /** コアの列を（ドラッグせずに）押したときも、カードの左右タップと同じに扱う */
  const footTap = (e: { clientX: number }) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !gesture || moveTarget || !showCores) return onTap()
    let rx = (e.clientX - r.left) / r.width
    if (flipped) rx = 1 - rx
    if (rx < 1 / 3) onCore(-1)
    else if (rx > 2 / 3) onCore(1)
    else onTap()
  }
  const g = useCardGesture(
    {
      onTap: (zone) => {
        if (moveTarget || zone === 0 || !showCores) onTap()
        else onCore(zone)
      },
      onLongPress: onDetail,
      onSwipeUp,
      onSwipeDown,
      onBP: (steps) => !nexus && onBP(steps * bpStep),
      onBPPick: (sign) => !nexus && onBPPick(sign),
    },
    { flipped, enabled: gesture, bpPick },
  )
  const press = useLongPress(onToggleExhaust, onTap)
  const handlers = gesture ? g.handlers : press

  const bp = ev.total
  const diff = bp - ev.base
  const tone = diff > 0 ? 'up' : diff < 0 ? 'down' : ''
  const showLv = nexus || (spirit.lvCosts?.length ?? 0) > 0
  const notes = ev.effects.filter((e) => e.effect.kind === 'note')
  const triggers = ev.effects.filter((e) => e.effect.kind === 'trigger').length
  const p = g.preview

  let overlay: { text: string; cls: string } | null = null
  if (p?.kind === 'up') overlay = { text: upLabel, cls: 'ov-up' }
  else if (p?.kind === 'down') overlay = { text: p.armed ? '破壊' : '↓ さらに下で破壊', cls: p.armed ? 'ov-down' : 'ov-hint' }
  else if (p?.kind === 'bp' && !nexus) {
    const d = p.steps * bpStep
    overlay = { text: `${fmtSigned(d)}\n→ BP ${bp + d}`, cls: d > 0 ? 'ov-bp up' : 'ov-bp down' }
  } else if (p?.kind === 'bpPick' && !nexus) {
    overlay = { text: p.sign > 0 ? 'BP＋\nを選ぶ' : 'BP−\nを選ぶ', cls: p.sign > 0 ? 'ov-bp up' : 'ov-bp down' }
  }

  return (
    <div className={`slot ${spirit.heavy ? 'heavy' : spirit.exhausted ? 'exhausted' : ''}`}>
      <div
        ref={ref}
        data-drop={showCores ? dropAttr(side, `card:${spirit.id}`) : undefined}
        className={`card ${nexus ? 'nexus' : ''} ${tone} ${selected ? 'selected' : ''} ${moveTarget ? 'move-target' : ''} ${gesture ? 'gesture' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${spirit.name}${nexus ? ' ネクサス' : ` BP ${bp}`}${spirit.heavy ? ' 重疲労' : spirit.exhausted ? ' 疲労中' : ''}`}
        aria-pressed={selected}
        {...handlers}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onTap()
          if (e.key === ' ') onToggleExhaust()
        }}
      >
        <div className="card-top">
          <span className="card-name">{spirit.name}</span>
          {showLv && ev.lv > 0 && <span className="card-lv">Lv{ev.lv}</span>}
        </div>
        {nexus ? (
          <div className="card-kind">ネクサス</div>
        ) : (
          <>
            <div className="card-bp-label">BP</div>
            <div key={bp} className="card-bp pop">
              {bp}
            </div>
            {diff !== 0 && (
              <div className={`card-diff ${tone}`}>
                {ev.base} {fmtSigned(diff)}
              </div>
            )}
          </>
        )}
        <ul className="card-mods">
          {spirit.mods.map((m) => (
            <li key={m.id} className={m.value >= 0 ? 'up' : 'down'}>
              <b>{fmtSigned(m.value)}</b> {EXPIRY_ICON[m.expiry]}
            </li>
          ))}
          {ev.aura.map((a, i) => (
            <li key={`a${i}`} className={a.value >= 0 ? 'up' : 'down'}>
              <b>{fmtSigned(a.value)}</b> ◆
            </li>
          ))}
        </ul>
        {(notes.length > 0 || triggers > 0) && (
          <div className="card-effects">
            {notes.map(({ effect, active }) => (
              <span key={effect.id} className={`eff-chip ${active ? 'on' : ''}`}>
                {effect.kind === 'note' ? effect.text : ''}
              </span>
            ))}
            {triggers > 0 && <span className="eff-chip trig">🔔{triggers > 1 ? triggers : ''}</span>}
          </div>
        )}
        <div className="card-foot">
          {showCores && (
            <CoreDots
              count={spirit.cores}
              soul={!!spirit.soul}
              size="sm"
              max={6}
              drag={{ side, loc: `card:${spirit.id}` }}
              onTap={footTap}
            />
          )}
          {showCores && spirit.cores === 0 && !nexus && <span className="warn-text">コア0</span>}
          {spirit.memo && <span className="memo-badge">📝</span>}
        </div>
        {gesture && showCores && !moveTarget && (
          <>
            <span className="tap-hint left" aria-hidden>
              −●
            </span>
            <span className="tap-hint right" aria-hidden>
              ＋●
            </span>
          </>
        )}
        {spirit.exhausted && <div className="card-ex">{spirit.heavy ? '重疲労' : '疲労'}</div>}
        {!nexus && bp <= 0 && <div className="card-zero">BP0以下</div>}
        {moveTarget && <div className="card-move">ここへ ●+1</div>}
        {overlay && <div className={`card-overlay ${overlay.cls}`}>{overlay.text}</div>}
      </div>
    </div>
  )
}
