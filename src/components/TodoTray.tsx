import { useState } from 'react'
import { expiringMods, TODO_ICON, untilLabel } from '../game/reminders'
import type { GameEvent, GameState } from '../game/model'

/**
 * 忘れ防止リスト。登録した誘発効果・有効になった効果・ターン開始の作業・手書きメモを
 * 期限まで残す（✓で確認済み）。何もないときは表示しない。
 */
export function TodoTray({ game, dispatch }: { game: GameState; dispatch: (e: GameEvent) => void }) {
  const [open, setOpen] = useState(true)
  const todos = game.todos ?? []
  const expiring = expiringMods(game, game.battle ? 'battle' : 'turn')
  if (todos.length === 0 && expiring.length === 0) return null
  const lateTurn = game.step === 'main2' || game.step === 'end' || (game.step === 'main' && game.turn === 1)
  return (
    <section className={`todo-tray ${open ? 'open' : ''}`} aria-label="忘れ防止">
      <button className="todo-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="todo-title">忘れ防止</span>
        {todos.length > 0 && <span className="todo-count">{todos.length}</span>}
        {expiring.length > 0 && (
          <span className={`todo-exp ${lateTurn || game.battle ? 'hot' : ''}`}>
            ⏳ {game.battle ? 'バトル終了' : 'ターン終了'}で消える修整 {expiring.length}
          </span>
        )}
        <span className="todo-caret" aria-hidden>
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && (
        <ul className="todo-list">
          {todos.map((t) => (
            <li key={t.id} className={`todo k-${t.kind}`}>
              <span className="todo-ic" aria-hidden>
                {TODO_ICON[t.kind]}
              </span>
              <span className="todo-text">{t.text}</span>
              <span className="todo-until">{untilLabel(t, game)}</span>
              <button className="btn sm todo-ok" onClick={() => dispatch({ type: 'todoDone', id: t.id })} aria-label={`確認済み：${t.text}`}>
                ✓
              </button>
            </li>
          ))}
          {expiring.length > 0 && (
            <li className="todo k-exp">
              <span className="todo-ic" aria-hidden>
                ⏳
              </span>
              <span className="todo-text">{expiring.map((e) => e.text).join('、')}</span>
              <span className="todo-until">{game.battle ? 'バトル終了で消える' : 'ターン終了で消える'}</span>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
