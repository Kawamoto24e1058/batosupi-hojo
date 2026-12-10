import { useState } from 'react'
import { nameOf, type Setup } from '../game/model'
import type { ControlMode, LayoutMode } from '../store'
import { Disclaimer } from './Disclaimer'
import { Sheet } from './Sheet'

const LAYOUTS: { id: LayoutMode; label: string }[] = [
  { id: 'auto', label: '自動（画面幅）' },
  { id: 'shared', label: '上下共有（向かい合う）' },
  { id: 'display', label: '両方・同じ向き（PC）' },
  { id: 'single', label: '自分側のみ' },
]

export function SettingsSheet({
  setup,
  layout,
  onLayout,
  controls,
  onControls,
  onSetup,
  onNewMatch,
  onClose,
}: {
  setup: Setup
  layout: LayoutMode
  onLayout: (l: LayoutMode) => void
  controls: ControlMode
  onControls: (c: ControlMode) => void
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
        <p className="muted small">
          上下共有は相手側を180度回転して表示します。自動は幅・高さが600px以上で上下共有になります。ルームでつないでいる端末は「連携」で選んだ役割が優先されます。
        </p>
      </section>
      <section>
        <h3>カードの操作</h3>
        <div className="seg">
          {(
            [
              ['gesture', 'スワイプ・タップで直接'],
              ['dock', '選んでパネルで操作'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`btn seg-item ${controls === id ? 'on' : ''}`} onClick={() => onControls(id)}>
              {label}
            </button>
          ))}
        </div>
        <p className="muted small">
          直接操作：↑疲労・回復／↓破壊／←→BP／左右タップでコア／長押しで詳細。パネル操作：タップで選んで下のボタンで操作、長押しで疲労。
        </p>
      </section>
      <section>
        <h3>プレイヤー名</h3>
        <div className="row">
          {(['me', 'opp'] as const).map((sd) => (
            <input
              key={sd}
              className="input"
              defaultValue={nameOf(setup, sd)}
              aria-label={sd === 'me' ? 'プレイヤー1の名前' : 'プレイヤー2の名前'}
              onBlur={(e) => {
                const v = e.target.value.trim()
                if (v && v !== nameOf(setup, sd)) onSetup({ names: { ...setup.names, [sd]: v } })
              }}
            />
          ))}
        </div>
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
