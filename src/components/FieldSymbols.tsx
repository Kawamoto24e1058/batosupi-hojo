import { useState } from 'react'
import { COLOR_LABEL, COLORS, colorOf, fieldSymbols } from '../game/cards'
import type { GameEvent, GameState, Side } from '../game/model'
import { ColorChips } from './ColorChips'

/**
 * 自分のフィールドのシンボル数を色ごとに常に表示する（手札のカードを出すときの軽減の目安）。
 * 色を設定していないカードは「デッキの色・シンボル1」として数える。
 * 違うカード（別の色・ダブルシンボル）だけ、押して開いた一覧からあとで変える。
 */
export function FieldSymbols({ game, side, dispatch }: { game: GameState; side: Side; dispatch: (e: GameEvent) => void }) {
  const [open, setOpen] = useState(false)
  const f = fieldSymbols(game, side)
  const colors = COLORS.filter((c) => f.byColor[c])
  const cards = game.players[side].spirits
  if (!cards.length) return null
  const deck = game.setup.deckColors?.[side]
  return (
    <div className="field-symbols" aria-label="フィールドのシンボル">
      <button className="fs-bar" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="fs-label">シンボル</span>
        {colors.map((c) => (
          <span key={c} className={`fs-chip c-${c}`}>
            {COLOR_LABEL[c]}
            <b>{f.byColor[c]}</b>
          </span>
        ))}
        {f.unknown > 0 && (
          <span className="fs-chip unknown">
            色なし<b>{f.unknown}</b>
          </span>
        )}
        <small className="fs-edit">{open ? '閉じる' : '直す'}</small>
      </button>
      {open && (
        <div className="fs-assign">
          <p className="muted small">
            {deck ? `色を決めていないカードは「${COLOR_LABEL[deck]}・シンボル1」で数えています。` : '色を決めていないカードは数えません（スタート画面か設定でデッキの色を決めると楽です）。'}
            違うカードだけ直してください（名前付きのカードは次から自動）。
          </p>
          {cards.map((s) => {
            const c = colorOf(game, side, s)
            const n = s.symbols ?? 1
            return (
              <div key={s.id} className="fs-row">
                <span className="fs-name">
                  {s.name}
                  {!s.color && c && <small className="muted"> （デッキの色）</small>}
                </span>
                <ColorChips value={c} onPick={(color) => dispatch({ type: 'configCard', side, id: s.id, def: { color: color ?? null } })} />
                <div className="chips fs-count" role="group" aria-label={`${s.name}のシンボル数`}>
                  {[0, 1, 2, 3].map((k) => (
                    <button key={k} className={`btn chip ${n === k ? 'on' : ''}`} onClick={() => dispatch({ type: 'configCard', side, id: s.id, def: { symbols: k } })}>
                      {k === 0 ? 'なし' : `◆${k}`}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
