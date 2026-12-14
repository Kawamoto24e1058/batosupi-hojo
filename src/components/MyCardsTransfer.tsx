import { useState } from 'react'
import { exportCards, importCards, type LearnedCard } from '../game/learn'
import { newId } from '../store'

/** マイカードを別の端末へ（コードをコピー → 別の端末で貼り付け） */
export function MyCardsTransfer({ cards, onImport }: { cards: LearnedCard[]; onImport: (cards: LearnedCard[]) => void }) {
  const [code, setCode] = useState('')
  const [shown, setShown] = useState('')
  const [msg, setMsg] = useState('')

  const copy = async () => {
    const text = exportCards(cards)
    setShown(text)
    try {
      if (navigator.share) {
        await navigator.share({ text })
        setMsg('共有しました')
        return
      }
      await navigator.clipboard.writeText(text)
      setMsg(`${cards.length}件をコピーしました。別の端末の「読み込む」に貼り付けてください`)
    } catch {
      setMsg('下のコードを長押しでコピーしてください')
    }
  }
  const load = () => {
    const got = importCards(code, newId)
    if (!got) return setMsg('コードを読めませんでした（「BPT1:」から始まる全文を貼り付けてください）')
    onImport(got)
    setCode('')
    setMsg(`${got.length}件を読み込みました（同じ名前は上書き）`)
  }
  return (
    <section>
      <h3>マイカード（{cards.length}件）を別の端末へ</h3>
      <div className="row">
        <button className="btn" onClick={copy} disabled={cards.length === 0}>
          コードをコピー・共有
        </button>
      </div>
      {shown && <textarea className="input code-box" readOnly value={shown} onFocus={(e) => e.target.select()} aria-label="マイカードのコード" />}
      <div className="row memo-form">
        <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="BPT1: から始まるコードを貼り付け" aria-label="読み込むコード" />
        <button className="btn primary" onClick={load} disabled={!code.trim()}>
          読み込む
        </button>
      </div>
      {msg && <p className="learn-note">{msg}</p>}
      <p className="muted small">コードに入るのは、自分で入れた名前・数値・短いメモだけです。</p>
    </section>
  )
}
