import { COLOR_LABEL, type CardColor } from '../game/cards'

const COLORS = Object.keys(COLOR_LABEL) as CardColor[]

/** カードの色（枠の色）。任意。もう一度押すと解除 */
export function ColorChips({ value, onPick }: { value?: CardColor | null; onPick: (c: CardColor | undefined) => void }) {
  return (
    <div className="chips color-chips" role="group" aria-label="カードの色">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className={`btn chip color-chip c-${c} ${value === c ? 'on' : ''}`}
          aria-pressed={value === c}
          onClick={() => onPick(value === c ? undefined : c)}
        >
          {COLOR_LABEL[c]}
        </button>
      ))}
    </div>
  )
}
