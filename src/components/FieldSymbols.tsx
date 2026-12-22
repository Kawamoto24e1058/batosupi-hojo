import { useState } from 'react'
import { COLOR_LABEL, COLORS, fieldSymbols } from '../game/cards'
import type { GameEvent, GameState, Side } from '../game/model'
import { ColorChips } from './ColorChips'

/**
 * 自分のフィールドのシンボル数を色ごとに常に表示する（手札のカードを出すときの軽減の目安）。
 * 入力は要らない。色の分からないカードは「色なし」と出し、押すとその場で色を付けられる。
 */
export function FieldSymbols({ game, side, dispatch }: { game: GameState; side: Side; dispatch: (e: GameEvent) => void }) {
  const [open, setOpen] = useState(false)
  const f = fieldSymbols(game, side)
  const colors = COLORS.filter((c) => f.byColor[c])
  const unknown = game.players[side].spirits.filter((s) => !s.color && (s.symbols ?? 1) > 0)
  if (!colors.length && !f.unknown) return null
  return (
    <div className="field-symbols" aria-label="フィールドのシンボル">
      <span className="fs-label">シンボル</span>
      {colors.map((c) => (
        <span key={c} className={`fs-chip c-${c}`}>
          {COLOR_LABEL[c]}
          <b>{f.byColor[c]}</b>
        </span>
      ))}
      {f.unknown > 0 && (
        <button className="fs-chip unknown" onClick={() => setOpen(!open)} aria-expanded={open}>
          色なし<b>{f.unknown}</b>
          <small>{open ? '閉じる' : '色を付ける'}</small>
        </button>
      )}
      {open && unknown.length > 0 && (
        <div className="fs-assign">
          {unknown.map((s) => (
            <div key={s.id} className="row">
              <span className="fs-name">{s.name}</span>
              <ColorChips value={undefined} onPick={(color) => color && dispatch({ type: 'configCard', side, id: s.id, def: { color } })} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
