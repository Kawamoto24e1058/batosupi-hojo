import { useState } from 'react'
import { nameOf, type LogEntry, type Setup } from '../game/model'
import { STEP_LABEL } from '../game/rules'
import { Sheet } from './Sheet'

export function LogSheet({
  setup,
  log,
  cursor,
  onJump,
  onClose,
}: {
  setup: Setup
  log: LogEntry[]
  cursor: number
  onJump: (cursor: number) => void
  onClose: () => void
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const items = [...log].reverse()
  return (
    <Sheet title={`操作ログ（${cursor}/${log.length}）`} onClose={onClose}>
      <p className="muted">
        項目をタップすると、その操作の直後まで戻せます。戻した後に新しい操作をすると、それより後のログは消えます。
      </p>
      <ol className="log">
        {items.map((e) => (
          <li
            key={e.index}
            className={`log-item ${e.index >= cursor ? 'undone' : ''} ${e.index === cursor - 1 ? 'now' : ''}`}
          >
            <button className="log-btn" onClick={() => setSelected(e.index)}>
              <span className="log-meta">
                T{e.turn} {nameOf(setup, e.turnPlayer)} {STEP_LABEL[e.step]}
              </span>
              <span>{e.text}</span>
              {e.notes.map((n, i) => (
                <span key={i} className="log-note">
                  └ {n}
                </span>
              ))}
            </button>
            {selected === e.index && (
              <div className="row">
                <button
                  className="btn primary"
                  onClick={() => {
                    onJump(e.index + 1)
                    setSelected(null)
                  }}
                >
                  この操作の直後に戻す
                </button>
                <button className="btn ghost" onClick={() => setSelected(null)}>
                  やめる
                </button>
              </div>
            )}
          </li>
        ))}
        <li className={`log-item ${cursor === 0 ? 'now' : ''}`}>
          <button className="log-btn" onClick={() => setSelected(-1)}>
            <span className="log-meta">開始</span>
            <span>対戦開始時の状態</span>
          </button>
        </li>
      </ol>
      {selected === -1 && (
        <div className="row">
          <button className="btn primary" onClick={() => (onJump(0), setSelected(null))}>
            対戦開始時に戻す
          </button>
          <button className="btn ghost" onClick={() => setSelected(null)}>
            やめる
          </button>
        </div>
      )}
    </Sheet>
  )
}
