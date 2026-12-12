import { useState } from 'react'
import { expiryText, modExpiryShort } from '../game/reminders'
import { fmtSigned, type Expiry, type GameState, type Side, type Spirit } from '../game/model'

const VALUES = [1000, 2000, 3000, 4000, 5000]
const EXPIRIES: Expiry[] = ['battle', 'turnEnd', 'oppTurnEnd', 'permanent']

/**
 * 左右スワイプで開く BP の上げ下げ。
 * ①上げる/下げる ②いつまで（消えるターンを具体的に表示）③値をタップで確定。
 * いまかかっている修整も一覧で見えて、×で外せる。
 */
export function BPPicker({
  game,
  side,
  spirit,
  bp,
  sign: initialSign,
  defaultExpiry,
  onPick,
  onRemove,
  onClose,
}: {
  game: GameState
  side: Side
  spirit: Spirit
  bp: number
  sign: 1 | -1
  defaultExpiry: Expiry
  onPick: (value: number, expiry: Expiry) => void
  onRemove: (modId: string) => void
  onClose: () => void
}) {
  const [sign, setSign] = useState(initialSign)
  const [expiry, setExpiry] = useState(defaultExpiry)
  const [custom, setCustom] = useState('')
  const pick = (v: number) => {
    if (v) onPick(v * sign, expiry)
    onClose()
  }
  const chosen = expiryText(game, side, expiry)
  return (
    <div className="dock bp-picker" role="dialog" aria-label={`${spirit.name}のBPを${sign > 0 ? '上げる' : '下げる'}`}>
      <div className="dock-row">
        <div className="dock-title">
          <span className="dock-name">{spirit.name}</span>
          <span className="dock-bp">BP {bp}</span>
        </div>
        <div className="sign-tabs" role="tablist" aria-label="上げる・下げる">
          <button role="tab" aria-selected={sign > 0} className={`btn up ${sign > 0 ? 'on' : ''}`} onClick={() => setSign(1)}>
            ＋ 上げる
          </button>
          <button role="tab" aria-selected={sign < 0} className={`btn down ${sign < 0 ? 'on' : ''}`} onClick={() => setSign(-1)}>
            − 下げる
          </button>
        </div>
        <button className="btn ghost dock-x" onClick={onClose} aria-label="やめる">
          ✕
        </button>
      </div>

      <div className="bp-expiry" role="radiogroup" aria-label="いつまで">
        {EXPIRIES.map((x) => {
          const t = expiryText(game, side, x)
          const off = x === 'battle' && !game.battle
          return (
            <button key={x} role="radio" aria-checked={expiry === x} disabled={off} className={`btn expiry-opt ${expiry === x ? 'on' : ''}`} onClick={() => setExpiry(x)}>
              <b>{t.label}</b>
            </button>
          )
        })}
      </div>
      <p className="bp-expiry-note">
        ⏱ {chosen.detail}
        {expiry === 'oppTurnEnd' && <span className="muted">（「相手」は{spirit.name}の持ち主から見た相手）</span>}
      </p>

      <div className="dock-row">
        {VALUES.map((v) => (
          <button key={v} className={`btn dock-bpbtn ${sign > 0 ? 'up' : 'down'}`} onClick={() => pick(v)} aria-label={`${fmtSigned(v * sign)}（${chosen.label}）`}>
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

      {spirit.mods.length > 0 && (
        <ul className="bp-current" aria-label="いまかかっている修整">
          {spirit.mods.map((m) => (
            <li key={m.id} className={m.value >= 0 ? 'up' : 'down'}>
              <b>{fmtSigned(m.value)}</b>
              <span>{modExpiryShort(game, m)}</span>
              <button className="btn sm ghost" onClick={() => onRemove(m.id)} aria-label={`${fmtSigned(m.value)}を外す`}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
