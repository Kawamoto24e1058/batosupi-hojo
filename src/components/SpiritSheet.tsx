import { useState } from 'react'
import type { CardDef, CardEval } from '../game/cards'
import { EXPIRY_LABEL, exStateOf, fmtSigned, type Expiry, type GameEvent, type Side, type Spirit } from '../game/model'
import { newId } from '../store'
import { CardConfig } from './CardConfig'
import { EXPIRY_ICON } from './expiry'
import { BPBreakdown } from './SpiritCard'
import { Sheet } from './Sheet'

const QUICK = [1000, 2000, 3000, -1000, -2000, -3000]
const EXPIRIES: Expiry[] = ['battle', 'turnEnd', 'oppTurnEnd', 'permanent']

export function SpiritSheet({
  side,
  spirit,
  ev,
  coreEnabled,
  reserve,
  expiry,
  flip,
  dispatch,
  setExpiry,
  onSave,
  onClose,
}: {
  side: Side
  spirit: Spirit
  ev: CardEval
  coreEnabled: boolean
  reserve: number
  expiry: Expiry
  flip: boolean
  dispatch: (e: GameEvent) => void
  setExpiry: (e: Expiry) => void
  onSave: () => void
  onClose: () => void
}) {
  const [saved, setSaved] = useState(false)
  const nexus = spirit.kind === 'nexus'
  const [custom, setCustom] = useState('')
  const [memo, setMemo] = useState(spirit.memo)
  const [name, setName] = useState(spirit.name)
  const [base, setBase] = useState(String(spirit.baseBP))
  const id = spirit.id

  const addMod = (value: number) => {
    if (!Number.isFinite(value) || value === 0) return
    dispatch({ type: 'addMod', side, id, modId: newId(), value, expiry })
  }

  const commitBase = () => {
    const n = Number(base)
    if (Number.isFinite(n) && n !== spirit.baseBP) dispatch({ type: 'editSpirit', side, id, baseBP: n })
    else setBase(String(spirit.baseBP))
  }
  const commitName = () => {
    const n = name.trim()
    if (n && n !== spirit.name) dispatch({ type: 'editSpirit', side, id, name: n })
    else setName(spirit.name)
  }
  const commitMemo = () => {
    if (memo !== spirit.memo) dispatch({ type: 'memo', side, id, memo })
  }

  const close = () => {
    commitMemo()
    onClose()
  }

  return (
    <Sheet title={spirit.name} onClose={close} flip={flip}>
      {!nexus && <BPBreakdown spirit={spirit} ev={ev} />}

      {!nexus && <section>
        <h3>BP修整の期限</h3>
        <div className="seg four" role="radiogroup" aria-label="期限">
          {EXPIRIES.map((e) => (
            <button
              key={e}
              role="radio"
              aria-checked={expiry === e}
              className={`btn seg-item ${expiry === e ? 'on' : ''}`}
              onClick={() => setExpiry(e)}
            >
              {EXPIRY_LABEL[e]}
            </button>
          ))}
        </div>
        <div className="quick">
          {QUICK.map((v) => (
            <button key={v} className={`btn big ${v > 0 ? 'up' : 'down'}`} onClick={() => addMod(v)}>
              {fmtSigned(v)}
            </button>
          ))}
        </div>
        <div className="row">
          <input
            className="input"
            inputMode="numeric"
            placeholder="自由数値（例 4000）"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, ''))}
          />
          <button className="btn up" onClick={() => (addMod(Number(custom)), setCustom(''))}>
            ＋
          </button>
          <button className="btn down" onClick={() => (addMod(-Number(custom)), setCustom(''))}>
            −
          </button>
        </div>
      </section>}

      {spirit.mods.length > 0 && (
        <section>
          <h3>かかっている修整</h3>
          <ul className="mod-list">
            {spirit.mods.map((m) => (
              <li key={m.id}>
                <span className={m.value >= 0 ? 'up' : 'down'}>{fmtSigned(m.value)}</span>
                <button
                  className="btn sm"
                  title="タップで期限を変更"
                  onClick={() =>
                    dispatch({
                      type: 'setModExpiry',
                      side,
                      id,
                      modId: m.id,
                      expiry: EXPIRIES[(EXPIRIES.indexOf(m.expiry) + 1) % EXPIRIES.length],
                    })
                  }
                >
                  {EXPIRY_ICON[m.expiry]}
                </button>
                <span className="muted">
                  {EXPIRY_LABEL[m.expiry]}
                  {m.expiresAtTurn ? `（ターン${m.expiresAtTurn}のエンドで消える）` : ''}
                </span>
                <button className="btn ghost sm" onClick={() => dispatch({ type: 'removeMod', side, id, modId: m.id })}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {coreEnabled && (
        <section>
          <h3>コア（リザーブ {reserve}）</h3>
          <div className="row center">
            <button
              className="btn round"
              disabled={spirit.cores === 0}
              onClick={() => dispatch({ type: 'spiritCore', side, id, delta: -1 })}
            >
              −
            </button>
            <span className="core-big">● {spirit.cores}</span>
            <button
              className="btn round"
              disabled={reserve === 0}
              onClick={() => dispatch({ type: 'spiritCore', side, id, delta: 1 })}
            >
              ＋
            </button>
          </div>
          {spirit.cores === 0 && <p className="warn-text">コアが0個です。</p>}
        </section>
      )}

      <section>
        <h3>状態</h3>
        <div className="seg">
          {(['ready', 'exhausted', 'heavy'] as const).map((st) => (
            <button
              key={st}
              className={`btn seg-item ${exStateOf(spirit) === st ? 'on' : ''}`}
              onClick={() => dispatch({ type: 'exhaust', side, id, state: st })}
            >
              {{ ready: '回復', exhausted: '疲労', heavy: '重疲労' }[st]}
            </button>
          ))}
        </div>
        <p className="muted small">重疲労はリフレッシュステップで疲労状態に戻ります。</p>
        <div className="row">
          <button
            className="btn danger"
            onClick={() => {
              dispatch({ type: 'removeSpirit', side, id })
              onClose()
            }}
          >
            破壊
          </button>
          <button
            className="btn danger"
            onClick={() => {
              dispatch({ type: 'removeSpirit', side, id, reason: 'deplete' })
              onClose()
            }}
          >
            消滅
          </button>
          <button
            className="btn"
            onClick={() => {
              dispatch({ type: 'removeSpirit', side, id, reason: 'bounce' })
              onClose()
            }}
          >
            手札・デッキに戻す
          </button>
        </div>
      </section>

      <CardConfig
        spirit={spirit}
        ev={ev}
        coreEnabled={coreEnabled}
        saved={saved}
        onChange={(def: CardDef) => dispatch({ type: 'configCard', side, id, def })}
        onSave={() => {
          onSave()
          setSaved(true)
        }}
      />

      <section>
        <h3>メモ</h3>
        <textarea
          className="input"
          rows={3}
          value={memo}
          placeholder="例：アタック時 相手スピリット1体を疲労"
          onChange={(e) => setMemo(e.target.value)}
          onBlur={commitMemo}
        />
      </section>

      <section>
        <h3>{nexus ? '名前' : '名前・基本BP（Lv別BP未設定のとき）'}</h3>
        <div className="row">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={commitName} />
          <input
            className="input num"
            inputMode="numeric"
            value={base}
            onChange={(e) => setBase(e.target.value.replace(/[^\d]/g, ''))}
            onBlur={commitBase}
            aria-label="基本BP"
          />
        </div>
      </section>
    </Sheet>
  )
}
