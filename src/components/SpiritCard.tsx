import { currentBP, fmtSigned, type Mod, type Spirit } from '../game/model'
import { useLongPress } from '../hooks'
import { CoreDots } from './CoreDots'

const EXPIRY_SHORT: Record<Mod['expiry'], string> = {
  battle: 'バトル中',
  turnEnd: 'ターン終了まで',
  oppTurnEnd: '相手ターン終了まで',
  permanent: 'ずっと',
}

/** 「基本 5000 ＋3000 −2000 ＝ 6000」形式の内訳 */
export function BPBreakdown({ spirit }: { spirit: Spirit }) {
  const total = currentBP(spirit)
  return (
    <div className="breakdown">
      <span className="bd-base">基本 {spirit.baseBP}</span>
      {spirit.mods.map((m) => (
        <span key={m.id} className={`bd-mod ${m.value >= 0 ? 'up' : 'down'}`}>
          {fmtSigned(m.value)}
        </span>
      ))}
      <span className="bd-total">＝ {total}</span>
    </div>
  )
}

/** フィールドに置かれたカード。疲労すると実物と同じく横向きになる */
export function SpiritCard({
  spirit,
  showCores,
  selected,
  moveTarget,
  onTap,
  onToggleExhaust,
}: {
  spirit: Spirit
  showCores: boolean
  selected: boolean
  /** コア移動中に、移動先として選べる状態 */
  moveTarget: boolean
  onTap: () => void
  onToggleExhaust: () => void
}) {
  const press = useLongPress(onToggleExhaust, onTap)
  const bp = currentBP(spirit)
  const diff = bp - spirit.baseBP
  const tone = diff > 0 ? 'up' : diff < 0 ? 'down' : ''
  return (
    <div className={`slot ${spirit.heavy ? 'heavy' : spirit.exhausted ? 'exhausted' : ''}`}>
      <div
        className={`card ${tone} ${selected ? 'selected' : ''} ${moveTarget ? 'move-target' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${spirit.name} BP ${bp}${spirit.heavy ? ' 重疲労' : spirit.exhausted ? ' 疲労中' : ''}`}
        aria-pressed={selected}
        {...press}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onTap()
          if (e.key === ' ') onToggleExhaust()
        }}
      >
        <div className="card-name">{spirit.name}</div>
        <div className="card-bp-label">BP</div>
        <div key={bp} className="card-bp pop">
          {bp}
        </div>
        {diff !== 0 && (
          <div className={`card-diff ${tone}`}>
            {spirit.baseBP} {fmtSigned(diff)}
          </div>
        )}
        <ul className="card-mods">
          {spirit.mods.map((m) => (
            <li key={m.id} className={m.value >= 0 ? 'up' : 'down'}>
              <b>{fmtSigned(m.value)}</b> {EXPIRY_SHORT[m.expiry]}
            </li>
          ))}
        </ul>
        <div className="card-foot">
          {showCores && <CoreDots count={spirit.cores} size="sm" max={6} />}
          {showCores && spirit.cores === 0 && <span className="warn-text">コア0</span>}
          {spirit.memo && <span className="memo-badge">📝</span>}
        </div>
        {spirit.exhausted && <div className="card-ex">{spirit.heavy ? '重疲労' : '疲労'}</div>}
        {bp <= 0 && <div className="card-zero">BP0以下</div>}
        {moveTarget && <div className="card-move">ここへ ●+1</div>}
      </div>
    </div>
  )
}
