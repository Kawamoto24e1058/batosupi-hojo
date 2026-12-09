/** ライフ・リザーブ等の±カウンター */
export function Counter({
  label,
  value,
  onMinus,
  onPlus,
  minusLabel = '−',
  plusLabel = '＋',
  tone,
}: {
  label: string
  value: number
  onMinus: () => void
  onPlus: () => void
  minusLabel?: string
  plusLabel?: string
  tone?: 'life' | 'core' | 'trash'
}) {
  return (
    <div className={`counter ${tone ?? ''}`}>
      <button className="btn round" onClick={onMinus} aria-label={`${label}を減らす`}>
        {minusLabel}
      </button>
      <div className="counter-val">
        <span className="counter-label">{label}</span>
        <span key={value} className="counter-num pop">
          {value}
        </span>
      </div>
      <button className="btn round" onClick={onPlus} aria-label={`${label}を増やす`}>
        {plusLabel}
      </button>
    </div>
  )
}
