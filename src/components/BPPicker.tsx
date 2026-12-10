import { useState } from 'react'
import { fmtSigned, type Expiry, type Spirit } from '../game/model'
import { EXPIRY_ICON } from './expiry'

const VALUES = [1000, 2000, 3000, 4000, 5000]
const CYCLE: Expiry[] = ['turnEnd', 'battle', 'oppTurnEnd', 'permanent']
const SHORT: Record<Expiry, string> = { turnEnd: 'ターン終了まで', battle: 'バトル中', oppTurnEnd: '相手ターン終了まで', permanent: 'ずっと' }

/** 左右スワイプで開く BP の値選び。1タップで確定する */
export function BPPicker({
  spirit,
  bp,
  sign: initialSign,
  defaultExpiry,
  onPick,
  onClose,
}: {
  spirit: Spirit
  bp: number
  sign: 1 | -1
  defaultExpiry: Expiry
  onPick: (value: number, expiry: Expiry) => void
  onClose: () => void
}) {
  const [sign, setSign] = useState(initialSign)
  const [expiry, setExpiry] = useState(defaultExpiry)
  const [custom, setCustom] = useState('')
  const pick = (v: number) => {
    if (v) onPick(v * sign, expiry)
    onClose()
  }
  return (
    <div className="dock bp-picker" role="dialog" aria-label={`${spirit.name}のBPを${sign > 0 ? '上げる' : '下げる'}`}>
      <div className="dock-row">
        <div className="dock-title">
          <span className="dock-name">{spirit.name}</span>
          <span className="dock-bp">BP {bp}</span>
        </div>
        <button className={`btn sign-btn ${sign > 0 ? 'up' : 'down'}`} onClick={() => setSign(sign > 0 ? -1 : 1)} aria-label="上げる・下げるを切り替え">
          {sign > 0 ? '＋ 上げる' : '− 下げる'}
        </button>
        <button
          className="btn dock-expiry"
          onClick={() => setExpiry(CYCLE[(CYCLE.indexOf(expiry) + 1) % CYCLE.length])}
          title="タップで期限を切り替え"
        >
          <small>期限</small>
          {EXPIRY_ICON[expiry]} {SHORT[expiry]}
        </button>
        <button className="btn ghost dock-x" onClick={onClose} aria-label="やめる">
          ✕
        </button>
      </div>
      <div className="dock-row">
        {VALUES.map((v) => (
          <button key={v} className={`btn dock-bpbtn ${sign > 0 ? 'up' : 'down'}`} onClick={() => pick(v)}>
            {fmtSigned(v * sign)}
          </button>
        ))}
      </div>
      <div className="dock-row sub">
        <input
          className="input num"
          inputMode="numeric"
          placeholder="その他の値"
          value={custom}
          onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, ''))}
        />
        <button className="btn" disabled={!custom} onClick={() => pick(Number(custom))}>
          {fmtSigned(Number(custom || 0) * sign)} で決定
        </button>
      </div>
    </div>
  )
}
