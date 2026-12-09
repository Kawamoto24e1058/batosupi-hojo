import { useState } from 'react'
import type { Setup } from '../game/model'
import type { LayoutMode } from '../store'
import { Disclaimer } from './Disclaimer'
import { Sheet } from './Sheet'

const LAYOUTS: { id: LayoutMode; label: string }[] = [
  { id: 'auto', label: '自動（画面幅）' },
  { id: 'shared', label: '上下共有' },
  { id: 'single', label: '自分側のみ' },
]

export function SettingsSheet({
  setup,
  layout,
  onLayout,
  onSetup,
  onNewMatch,
  onClose,
}: {
  setup: Setup
  layout: LayoutMode
  onLayout: (l: LayoutMode) => void
  onSetup: (p: Partial<Setup>) => void
  onNewMatch: () => void
  onClose: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  return (
    <Sheet title="設定" onClose={onClose}>
      <section>
        <h3>表示</h3>
        <div className="seg">
          {LAYOUTS.map((l) => (
            <button key={l.id} className={`btn seg-item ${layout === l.id ? 'on' : ''}`} onClick={() => onLayout(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <p className="muted small">上下共有では相手側を180度回転して表示します。自動は幅・高さが600px以上で上下共有になります。</p>
      </section>
      <section>
        <h3>コア管理</h3>
        <div className="seg">
          <button className={`btn seg-item ${setup.coreEnabled ? 'on' : ''}`} onClick={() => onSetup({ coreEnabled: true })}>
            オン
          </button>
          <button className={`btn seg-item ${!setup.coreEnabled ? 'on' : ''}`} onClick={() => onSetup({ coreEnabled: false })}>
            オフ
          </button>
        </div>
        <p className="muted small">切り替えると、これまでの操作ログからコア数を計算し直します。</p>
      </section>
      <section>
        <h3>対戦</h3>
        {confirm ? (
          <div className="row">
            <button className="btn danger" onClick={onNewMatch}>
              今の対戦を破棄して新しく始める
            </button>
            <button className="btn ghost" onClick={() => setConfirm(false)}>
              やめる
            </button>
          </div>
        ) : (
          <button className="btn" onClick={() => setConfirm(true)}>
            新しい対戦
          </button>
        )}
      </section>
      <Disclaimer />
    </Sheet>
  )
}
