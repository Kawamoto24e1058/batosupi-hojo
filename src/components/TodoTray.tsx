import { useState } from 'react'
import { expiringMods, TODO_ICON, untilLabel } from '../game/reminders'
import { nameOf, turnPlayerOf, type GameEvent, type GameState } from '../game/model'
import { activatable } from '../game/cards'

/**
 * 忘れ防止リスト。登録した誘発効果・有効になった効果・ターン開始の作業・手書きメモを
 * 期限まで残す（✓で確認済み）。何もないときは表示しない。
 */
export function TodoTray({ game, dispatch, onApply }: { game: GameState; dispatch: (e: GameEvent) => void; onApply: (source: string) => void }) {
  const [open, setOpen] = useState(true)
  const todos = game.todos ?? []
  const expiring = expiringMods(game, game.battle ? 'battle' : 'turn')
  const inMain = game.step === 'main' || game.step === 'main2' || (game.step === 'attack' && !game.battle)
  // 自分のメインで使える効果（【メイン】と【フラッシュ】）
  const acts = inMain ? [...activatable(game, 'main', [turnPlayerOf(game.setup, game.turn)]), ...activatable(game, 'flash', [turnPlayerOf(game.setup, game.turn)])] : []
  if (todos.length === 0 && expiring.length === 0 && acts.length === 0) return null
  const lateTurn = game.step === 'main2' || game.step === 'end' || (game.step === 'main' && game.turn === 1)
  return (
    <section className={`todo-tray ${open ? 'open' : ''}`} aria-label="忘れ防止">
      <button className="todo-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="todo-title">忘れ防止</span>
        {todos.length > 0 && <span className="todo-count">{todos.length}</span>}
        {acts.some((a) => !a.used) && <span className="todo-exp">⚡ 使える効果 {acts.filter((a) => !a.used).length}</span>}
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
              {t.kind === 'trigger' && (
                <button className="btn sm todo-apply" onClick={() => onApply(t.text.replace(/^『[^』]*』/, '').split('：')[0])} aria-label={`効果を反映：${t.text}`}>
                  反映
                </button>
              )}
              <button className="btn sm todo-ok" onClick={() => dispatch({ type: 'todoDone', id: t.id })} aria-label={`確認済み：${t.text}`}>
                ✓
              </button>
            </li>
          ))}
          {acts.map((a) => (
            <li key={`${a.card.id}${a.effect.id}`} className={`todo k-act ${a.used ? 'used' : ''}`}>
              <span className="todo-ic" aria-hidden>
                ⚡
              </span>
              <span className="todo-text">
                {nameOf(game.setup, a.side)}「{a.card.name}」{a.effect.text}
              </span>
              <span className="todo-until">{a.used ? '使用済み' : a.effect.once ? '1ターンに1回' : '使える'}</span>
              <button className="btn sm todo-ok" disabled={a.used} onClick={() => dispatch({ type: 'useEffect', side: a.side, id: a.card.id, effectId: a.effect.id })} aria-label={`使った：${a.effect.text}`}>
                使う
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
