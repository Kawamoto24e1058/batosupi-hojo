import { useState } from 'react'
import { nameOf, type Setup } from '../game/model'
import type { BPInput, ControlMode, LayoutMode, Theme } from '../store'
import { Disclaimer } from './Disclaimer'
import { ColorChips } from './ColorChips'
import { Sheet } from './Sheet'
import { MyCardsTransfer } from './MyCardsTransfer'
import type { LearnedCard } from '../game/learn'

const LAYOUTS: { id: LayoutMode; label: string }[] = [
  { id: 'auto', label: '自動（スマホ：自分側／タブレット：向かい合わせ／PC：同じ向き）' },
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
  bpInput,
  onBPInput,
  onSetup,
  onNewMatch,
  myCards,
  onImportCards,
  onClose,
  theme,
  onTheme,
}: {
  theme: Theme
  onTheme: (t: Theme) => void
  setup: Setup
  layout: LayoutMode
  onLayout: (l: LayoutMode) => void
  controls: ControlMode
  onControls: (c: ControlMode) => void
  bpInput: BPInput
  onBPInput: (b: BPInput) => void
  onSetup: (p: Partial<Setup>) => void
  onNewMatch: () => void
  myCards: LearnedCard[]
  onImportCards: (cards: LearnedCard[]) => void
  onClose: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  return (
    <Sheet title="設定" onClose={onClose}>
      <section>
        <h3>画面の明るさ</h3>
        <div className="seg">
          {(
            [
              ['auto', '端末に合わせる'],
              ['light', 'ライト'],
              ['dark', 'ダーク'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`btn seg-item ${theme === id ? 'on' : ''}`} onClick={() => onTheme(id)}>
              {label}
            </button>
          ))}
        </div>
      </section>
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
          上下共有は相手側を180度回転して表示します（1台を挟んで向かい合うとき用）。自動では、幅・高さが600px以上のタッチ画面で上下共有、PCでは同じ向きの両方表示になります。ルームでつないでいる端末は「連携」で選んだ役割が優先されます。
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
          直接操作：↑アタック（できないときは疲労・回復）／↓破壊／←→BP／左右タップでコア／長押しで詳細。パネル操作：タップで選んで下のボタンで操作、長押しで疲労。
        </p>
      </section>
      {controls === 'gesture' && (
        <section>
          <h3>左右スワイプでの BP</h3>
          <div className="seg">
            {(
              [
                ['pick', '向きだけ → 値を選ぶ'],
                ['length', '引いた長さで決める'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className={`btn seg-item ${bpInput === id ? 'on' : ''}`} onClick={() => onBPInput(id)}>
                {label}
              </button>
            ))}
          </div>
        </section>
      )}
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
        <h3>コアの記録</h3>
        <div className="seg">
          <button className={`btn seg-item ${setup.coreEnabled ? 'on' : ''}`} onClick={() => onSetup({ coreEnabled: true })}>
            記録する（コアも管理）
          </button>
          <button className={`btn seg-item ${!setup.coreEnabled ? 'on' : ''}`} onClick={() => onSetup({ coreEnabled: false })}>
            記録しない（かんたん）
          </button>
        </div>
        <p className="muted small">
          記録すると Lv（コアの数から）・自動消滅・コストの軽減が自動で働きます。記録しないときは Lv をカードを押して選びます。切り替えると操作ログから計算し直します。
        </p>
      </section>
      <section>
        <h3>デッキの色</h3>
        <p className="muted small">色を決めていないカードは、この色・シンボル1として数えます（軽減の目安）。</p>
        {(['me', 'opp'] as const).map((sd) => (
          <div key={sd} className="row">
            <span className="fs-name">{nameOf(setup, sd)}</span>
            <ColorChips value={setup.deckColors?.[sd]} onPick={(c) => {
                // undefined は同期で消えるので、外すときはキーごと消す
                const next = { ...setup.deckColors }
                if (c) next[sd] = c
                else delete next[sd]
                onSetup({ deckColors: next })
              }} />
          </div>
        ))}
      </section>
      <section>
        <h3>ターン開始のお知らせ</h3>
        <label className="row check">
          <input type="checkbox" checked={!!setup.turnReminder} onChange={(e) => onSetup({ turnReminder: e.target.checked })} />
          メインステップに入ったとき「ドロー1枚・コア+1」などを忘れ防止に出す
        </label>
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
      <MyCardsTransfer cards={myCards} onImport={onImportCards} />
      <Disclaimer />
    </Sheet>
  )
}
