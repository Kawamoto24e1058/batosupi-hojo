import { currentBP, fmtSigned, type Mod, type Spirit } from '../game/model'
import { useLongPress } from '../hooks'

const EXPIRY_SHORT: Record<Mod['expiry'], string> = {
  battle: 'バトル',
  turnEnd: 'ターン',
  oppTurnEnd: '相手T',
  permanent: '常時',
}

/** 「基本 5000 ＋3000 −2000 ＝ 6000」形式の内訳 */
export function BPBreakdown({ spirit }: { spirit: Spirit }) {
  const total = currentBP(spirit)
  return (
    <div className="breakdown">
      <span className="bd-base">基本 {spirit.baseBP}</span>
      {spirit.mods.map((m) => (
        <span key={m.id} className={`bd-mod ${m.value >= 0 ? 'up' : 'down'} pop`}>
          {fmtSigned(m.value)}
        </span>
      ))}
      {spirit.mods.length > 0 && <span className="bd-total">＝ {total}</span>}
    </div>
  )
}

export function SpiritCard({
  spirit,
  showCores,
  onOpen,
  onToggleExhaust,
}: {
  spirit: Spirit
  showCores: boolean
  onOpen: () => void
  onToggleExhaust: () => void
}) {
  const press = useLongPress(onToggleExhaust, onOpen)
  const bp = currentBP(spirit)
  const diff = bp - spirit.baseBP
  return (
    <div
      className={`spirit ${spirit.exhausted ? 'exhausted' : ''} ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${spirit.name} BP ${bp}${spirit.exhausted ? ' 疲労' : ''}`}
      {...press}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen()
        if (e.key === ' ') onToggleExhaust()
      }}
    >
      <div className="spirit-name">{spirit.name}</div>
      <div key={bp} className="spirit-bp pop">
        {bp}
      </div>
      <div className="spirit-mods">
        {spirit.mods.map((m) => (
          <span key={m.id} className={`chip ${m.value >= 0 ? 'up' : 'down'}`}>
            {fmtSigned(m.value)}
            <small>{EXPIRY_SHORT[m.expiry]}</small>
          </span>
        ))}
      </div>
      <div className="spirit-foot">
        {showCores && (
          <span className={`core-badge ${spirit.cores === 0 ? 'warn' : ''}`} aria-label={`コア${spirit.cores}`}>
            ● {spirit.cores}
          </span>
        )}
        {spirit.memo && <span className="memo-badge">メモ</span>}
        {spirit.exhausted && <span className="ex-badge">疲労</span>}
      </div>
    </div>
  )
}
