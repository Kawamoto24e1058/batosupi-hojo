import { type CardColor, type CardEval } from '../game/cards'
import { useRef } from 'react'
import { EXPIRY_LABEL, fmtSigned, type Side, type Spirit } from '../game/model'
import { dropAttr } from './coreDragContext'
import { useCardGesture, useLongPress } from '../hooks'
import { CoreDots } from './CoreDots'


/** 「基本 5000 ＋3000 −2000 ＝ 6000」形式の内訳 */
export function BPBreakdown({ spirit, ev }: { spirit: Spirit; ev: CardEval }) {
  const tone = ev.total > ev.base ? 'up' : ev.total < ev.base ? 'down' : ''
  return (
    <div className="breakdown">
      <b className={`bd-total ${tone}`}>{ev.total}</b>
      <ul className="bd-rows">
        <li>
          <span>{ev.lv > 0 && (spirit.lvBPs?.length ?? 0) > 0 ? `Lv${ev.lv} の BP` : '基本の BP'}</span>
          <b>{ev.base}</b>
        </li>
        {spirit.mods.map((m) => (
          <li key={m.id}>
            <span>
              修整<small>{EXPIRY_LABEL[m.expiry]}</small>
            </span>
            <b className={m.value >= 0 ? 'up' : 'down'}>{fmtSigned(m.value)}</b>
          </li>
        ))}
        {ev.aura.map((a, i) => (
          <li key={i}>
            <span>
              効果<small>「{a.from}」から</small>
            </span>
            <b className={a.value >= 0 ? 'up' : 'down'}>{fmtSigned(a.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

export type CardMode = 'gesture' | 'dock'

/** フィールドに置かれたカード。名前と今の BP だけを大きく出す（疲労は BP を灰色に。数字はいつでも読める向き） */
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
  onLv,
  color,
  onToggleExhaust,
  onSwipeUp,
  onSwipeDown,
  onCore,
  onBP,
}: {
  /** いまのターン番号（修整の期限を「このターン」と出すため） */
  turn: number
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
  /** 枠の色（カードの色、なければデッキの色） */
  color?: CardColor
  /** かんたん（コア管理オフ）：Lv を選ぶ */
  onLv?: (lv: number) => void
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
  const lastLv = useRef(0)
  const handlers = gesture ? g.handlers : press

  const bp = ev.total
  const diff = bp - ev.base
  const tone = diff > 0 ? 'up' : diff < 0 ? 'down' : ''
  // かんたん：スピリットには Lv ボタンを常に出す（未登録の Lv はそのとき BP を聞く）
  const lvPick = !showCores && !!onLv && !nexus
  // Lv1 コストを満たさず、ほかの操作をすると消滅する
  const depleting = showCores && !nexus && !spirit.noDeplete && ev.lv === 0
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
        className={`card ${nexus ? 'nexus' : ''} ${color ? `c-${color}` : ''} ${depleting ? 'depleting' : ''} ${tone} ${selected ? 'selected' : ''} ${moveTarget ? 'move-target' : ''} ${gesture ? 'gesture' : ''}`}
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
        <div className="card-head">
          <span className="card-name">{spirit.name}</span>
          {spirit.memo && <span className="memo-badge" aria-label="メモあり" />}
        </div>
        {nexus ? (
          <div className="card-kind">ネクサス</div>
        ) : (
          <div className="card-bpbar">
            <b key={bp} className="card-bp pop">
              {bp}
            </b>
            {diff !== 0 && (
              <span className={`card-diff ${tone}`} aria-label={`修整 ${fmtSigned(diff)}`}>
                {diff > 0 ? '▲' : '▼'}
                {Math.abs(diff)}
              </span>
            )}
          </div>
        )}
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
            <CoreDots count={spirit.cores} soul={!!spirit.soul} size="sm" max={6} drag={{ side, loc: `card:${spirit.id}` }} onTap={footTap} />
          )}
          {lvPick ? (
            <button
              className="card-lvpick"
              data-tap
              aria-label={`Lv${ev.lv}。押すと Lv${ev.lv + 1} にする`}
              onClick={(e) => {
                e.stopPropagation()
                // ジェスチャー経由とブラウザのクリックが重なっても1回だけ
                if (Date.now() - lastLv.current < 80) return
                lastLv.current = Date.now()
                onLv!(ev.lv + 1)
              }}
            >
              Lv{ev.lv}
              <small>↑</small>
            </button>
          ) : (
            !nexus && ev.lv > 0 && <span className="card-lv">Lv{ev.lv}</span>
          )}
        </div>
        {depleting && (
          <div className="card-deplete">
            消滅待ち
            <small>コアを戻せば残ります</small>
          </div>
        )}
        {spirit.exhausted && <div className="card-ex">{spirit.heavy ? '重疲労' : '疲労'}</div>}
        {!nexus && bp <= 0 && <div className="card-zero">BP0以下</div>}
        {moveTarget && <div className="card-move">ここへ ●+1</div>}
        {overlay && <div className={`card-overlay ${overlay.cls}`}>{overlay.text}</div>}
      </div>
    </div>
  )
}
