import { useState } from 'react'
import { EXPIRY_LABEL, nameOf, type Expiry, type GameEvent, type GameState, type Side } from '../game/model'
import { Sheet } from './Sheet'

/** よく忘れる「状態」の定型句（カードの文面ではなく、一般的な状態の言い方） */
const PRESETS = ['ブロックできない', 'アタックできない', '破壊されない', '効果を受けない', '1ターンに1回の効果を使用済み', 'コスト軽減あり', '次のアタック時に効果']

const EXPIRIES: Expiry[] = ['battle', 'turnEnd', 'oppTurnEnd', 'permanent']

/** 登録していない効果（相手のマジックなど）を、期限つきのメモとして残す */
export function MemoSheet({ game, side: initial, dispatch, onClose }: { game: GameState; side: Side; dispatch: (e: GameEvent) => void; onClose: () => void }) {
  const [side, setSide] = useState<Side>(initial)
  const [text, setText] = useState('')
  const [expiry, setExpiry] = useState<Expiry>(game.battle ? 'battle' : 'turnEnd')
  const add = (t: string) => {
    if (!t.trim()) return
    dispatch({ type: 'todoAdd', side, text: t, expiry })
    onClose()
  }
  return (
    <Sheet title="忘れ防止メモ" onClose={onClose}>
      <section className="compact">
        <h3>だれの効果・状態？</h3>
        <div className="chips">
          {(['me', 'opp'] as Side[]).map((s) => (
            <button key={s} className={`btn chip ${side === s ? 'on' : ''}`} onClick={() => setSide(s)}>
              {nameOf(game.setup, s)}
            </button>
          ))}
        </div>
      </section>
      <section className="compact">
        <h3>いつまで？</h3>
        <div className="chips">
          {EXPIRIES.map((x) => (
            <button key={x} className={`btn chip ${expiry === x ? 'on' : ''}`} onClick={() => setExpiry(x)} disabled={x === 'battle' && !game.battle}>
              {EXPIRY_LABEL[x]}
            </button>
          ))}
        </div>
      </section>
      <section className="compact">
        <h3>内容（押すとすぐ追加）</h3>
        <div className="chips wrap">
          {PRESETS.map((p) => (
            <button key={p} className="btn chip" onClick={() => add(p)}>
              {p}
            </button>
          ))}
        </div>
        <form
          className="row memo-form"
          onSubmit={(e) => {
            e.preventDefault()
            add(text)
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="自由に入力（例：◯◯の効果でBP比べ）" maxLength={120} aria-label="メモの内容" />
          <button className="btn primary" type="submit" disabled={!text.trim()}>
            追加
          </button>
        </form>
      </section>
      <p className="muted small">期限が来ると自動で消えます。✓で先に消すこともできます（戻るで取り消し可）。</p>
    </Sheet>
  )
}
