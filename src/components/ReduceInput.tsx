import { COLOR_LABEL, COLORS, colorOf, costCalc, fieldSymbols, type CardColor, type Reduce } from '../game/cards'
import { ColorChips } from './ColorChips'
import type { GameState, Side } from '../game/model'

/** 軽減シンボルの入力。色を押すたびに 1→2→…→5→0 と増える */
export function ReduceChips({ value, onChange }: { value?: Reduce; onChange: (r: Reduce | undefined) => void }) {
  const bump = (c: (typeof COLORS)[number]) => {
    const n = ((value?.[c] ?? 0) + 1) % 6
    const next: Reduce = { ...value, [c]: n }
    if (!n) delete next[c]
    onChange(Object.keys(next).length ? next : undefined)
  }
  return (
    <div className="chips color-chips reduce-chips" role="group" aria-label="軽減シンボル">
      {COLORS.map((c) => {
        const n = value?.[c] ?? 0
        return (
          <button key={c} type="button" className={`btn chip color-chip c-${c} ${n ? 'on' : ''}`} onClick={() => bump(c)} aria-label={`${COLOR_LABEL[c]}の軽減シンボル ${n}`}>
            {COLOR_LABEL[c]}
            {n > 0 && <b className="reduce-n">×{n}</b>}
          </button>
        )
      })}
    </div>
  )
}

/** フィールドのシンボル（色ごと）の短い表示 */
function symbolSummary(g: GameState, side: Side): string {
  const f = fieldSymbols(g, side)
  const parts = COLORS.filter((c) => f.byColor[c]).map((c) => `${COLOR_LABEL[c]}${f.byColor[c]}`)
  if (f.unknown) parts.push(`色なし${f.unknown}`)
  return parts.join('・') || 'なし'
}

/** 「実際に払う 3（5 − 軽減2（赤2））」の表示 */
export function CostPreview({
  game,
  side,
  cost,
  reduce,
  extra = 0,
  onColor,
}: {
  game: GameState
  side: Side
  cost: number
  reduce?: Reduce
  extra?: number
  /** 色が未設定のカードに、その場で色を付ける（必要になったときだけ聞く） */
  onColor?: (id: string, c: CardColor) => void
}) {
  const c = costCalc(game, side, cost, reduce, extra)
  const reserve = game.players[side].reserve
  return (
    <div className="cost-preview" role="status">
      <span>
        払うコア <b className="cost-pay">{c.pay}</b>
        {c.pay !== cost && <span className="muted small"> （{c.detail}）</span>}
      </span>
      <span className="muted small">フィールドのシンボル：{symbolSummary(game, side)}</span>
      {c.unsure && (
        <div className="warn-note">
          色が分からないカードがあり、軽減が少なく出ている可能性があります。色を押すとすぐ計算し直します。
          {onColor &&
            game.players[side].spirits
              .filter((s) => !colorOf(game, side, s))
              .map((s) => (
                <div key={s.id} className="row">
                  <b>{s.name}</b>
                  <ColorChips value={undefined} onPick={(col) => col && onColor(s.id, col)} />
                </div>
              ))}
        </div>
      )}
      {c.pay > reserve && <span className="warn-note">リザーブが {c.pay - reserve} 個足りません。不足分はフィールドのコアをトラッシュへドラッグしてください（11-3-1-5）</span>}
    </div>
  )
}
