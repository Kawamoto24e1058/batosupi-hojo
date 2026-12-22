import { useState } from 'react'
import { maxLvOf } from '../game/cards'
import type { GameEvent, Side, Spirit } from '../game/model'
import { Sheet } from './Sheet'

/**
 * かんたん：まだ登録していない Lv に上げるときだけ、その Lv の BP を1回だけ聞く。
 * 答えはカードに保存し（名前があればマイカードにも自動で覚える）、次からは Lv を押すだけで切り替わる。
 */
export function LvSheet({
  side,
  spirit,
  lv,
  flip,
  dispatch,
  onClose,
}: {
  side: Side
  spirit: Spirit
  lv: number
  flip?: boolean
  dispatch: (e: GameEvent) => void
  onClose: () => void
}) {
  const [custom, setCustom] = useState('')
  // これまでの Lv の BP（未登録なら基本BPを Lv1 とする）
  const known = spirit.lvBPs?.length ? spirit.lvBPs : [spirit.baseBP]
  const prev = known[Math.min(known.length, lv - 1) - 1] ?? spirit.baseBP
  const steps = [1000, 2000, 3000, 4000, 5000, 6000].map((d) => prev + d)

  const save = (bp: number) => {
    // 途中の Lv が抜けていれば直前の BP で埋める
    const next = [...known]
    while (next.length < lv - 1) next.push(next[next.length - 1])
    next[lv - 1] = bp
    dispatch({ type: 'configCard', side, id: spirit.id, def: { lvBPs: next } })
    dispatch({ type: 'editSpirit', side, id: spirit.id, lv })
    onClose()
  }
  const jump = (to: number) => {
    dispatch({ type: 'editSpirit', side, id: spirit.id, lv: to })
    onClose()
  }

  return (
    <Sheet title={`「${spirit.name}」Lv${lv} の BP は？`} onClose={onClose} flip={flip}>
      <p className="muted small">1回だけ聞きます。次からはカードの「Lv」を押すだけで切り替わります。</p>
      <section className="compact">
        <div className="presets">
          {steps.map((v) => (
            <button key={v} className="btn" onClick={() => save(v)}>
              {v}
            </button>
          ))}
        </div>
        <div className="row">
          <input
            className="input num"
            inputMode="numeric"
            placeholder="その他のBP"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, ''))}
            aria-label={`Lv${lv}のBP`}
          />
          <button className="btn primary" disabled={!custom} onClick={() => save(Number(custom))}>
            決定
          </button>
        </div>
      </section>
      <section className="compact row">
        <button className="btn" onClick={() => save(prev)}>
          BPはそのまま（Lvだけ上げる）
        </button>
      </section>
      {maxLvOf(spirit) > 1 && (
        <section className="compact">
          <h3>登録ずみの Lv に戻す</h3>
          <div className="chips">
            {known.map((bp, i) => (
              <button key={i} className="btn chip" onClick={() => jump(i + 1)}>
                Lv{i + 1} <span className="muted small">{bp}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </Sheet>
  )
}
