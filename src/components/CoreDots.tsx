import type { CoreLoc } from '../game/cores'
import type { Side } from '../game/model'
import { useCoreDrag } from './coreDragContext'

/**
 * コアを実物のように丸で並べる。ソウルコアは別の見た目。
 * drag を渡すと、1個ずつつまんで別の場所へ動かせる。多いときは「●×n」にまとめる。
 */
export function CoreDots({
  count,
  soul = false,
  slots,
  max = 12,
  size = 'md',
  drag,
  onTap,
}: {
  /** ソウルコア込みの個数 */
  count: number
  /** この中にソウルコアがある */
  soul?: boolean
  /** ライフのように「本来の枠数」があるとき、減った分を空の丸で表示 */
  slots?: number
  max?: number
  size?: 'sm' | 'md'
  drag?: { side: Side; loc: CoreLoc }
  /** ドラッグせずに押したとき */
  onTap?: (e: { clientX: number; clientY: number }) => void
}) {
  const api = useCoreDrag()
  const normal = Math.max(0, count - (soul ? 1 : 0))
  const total = Math.max(count, slots ?? 0)
  const grab = (isSoul: boolean) =>
    drag && api
      ? {
          'data-core-src': '',
          onPointerDown: (e: React.PointerEvent) => api.begin(e, { side: drag.side, from: drag.loc, soul: isSoul }, onTap),
        }
      : {}
  const label = `${count}個${soul ? '（ソウルコア含む）' : ''}`
  const soulDot = soul && <span className="dot soul" title="ソウルコア" {...grab(true)} />
  if (total > max) {
    return (
      <div className={`dots ${size}`} aria-label={label}>
        {soulDot}
        {normal > 0 && <span className="dot" {...grab(false)} />}
        <span className="dots-many">×{normal}</span>
      </div>
    )
  }
  return (
    <div className={`dots ${size}`} aria-label={label}>
      {soulDot}
      {Array.from({ length: total - (soul ? 1 : 0) }, (_, i) => (
        <span key={i} className={`dot ${i < normal ? '' : 'empty'}`} {...(i < normal ? grab(false) : {})} />
      ))}
    </div>
  )
}
