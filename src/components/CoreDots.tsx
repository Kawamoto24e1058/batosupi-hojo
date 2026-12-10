/** コアを実物のように丸で並べる。多いときは「●×n」にまとめる */
export function CoreDots({
  count,
  slots,
  max = 12,
  size = 'md',
}: {
  count: number
  /** ライフのように「本来の枠数」があるとき、減った分を空の丸で表示 */
  slots?: number
  max?: number
  size?: 'sm' | 'md'
}) {
  const total = Math.max(count, slots ?? 0)
  if (total > max) {
    return (
      <div className={`dots ${size}`} aria-label={`${count}個`}>
        <span className="dot" />
        <span className="dots-many">×{count}</span>
      </div>
    )
  }
  return (
    <div className={`dots ${size}`} aria-label={`${count}個`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`dot ${i < count ? '' : 'empty'}`} />
      ))}
    </div>
  )
}
