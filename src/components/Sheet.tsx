import type { ReactNode } from 'react'

/** 下から出るシート。flip=true で相手向けに180度回転して表示 */
export function Sheet({
  title,
  onClose,
  flip = false,
  children,
}: {
  title: ReactNode
  onClose: () => void
  flip?: boolean
  children: ReactNode
}) {
  return (
    <div className={`overlay ${flip ? 'flip' : ''}`} onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="btn ghost" onClick={onClose} aria-label="閉じる">
            閉じる
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
