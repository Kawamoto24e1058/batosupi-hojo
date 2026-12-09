import { useState } from 'react'
import { DEFAULT_SETUP, type Setup } from '../game/model'
import { Disclaimer } from './Disclaimer'

export function SetupScreen({ onStart }: { onStart: (s: Setup) => void }) {
  const [s, setS] = useState<Setup>(DEFAULT_SETUP)
  const set = (p: Partial<Setup>) => setS((x) => ({ ...x, ...p }))
  return (
    <main className="setup">
      <h1>BPトラッカー</h1>
      <p className="muted">対面対戦のBP修整・期限・コアを管理する補助ツール</p>

      <section>
        <h3>先攻</h3>
        <div className="seg">
          <button className={`btn seg-item ${s.firstPlayer === 'me' ? 'on' : ''}`} onClick={() => set({ firstPlayer: 'me' })}>
            自分
          </button>
          <button className={`btn seg-item ${s.firstPlayer === 'opp' ? 'on' : ''}`} onClick={() => set({ firstPlayer: 'opp' })}>
            相手
          </button>
        </div>
      </section>

      <section>
        <h3>コア管理</h3>
        <div className="seg">
          <button className={`btn seg-item ${s.coreEnabled ? 'on' : ''}`} onClick={() => set({ coreEnabled: true })}>
            アプリで管理する
          </button>
          <button className={`btn seg-item ${!s.coreEnabled ? 'on' : ''}`} onClick={() => set({ coreEnabled: false })}>
            実物のコアを使う
          </button>
        </div>
      </section>

      <section>
        <h3>フォーマット</h3>
        <div className="seg">
          <button className={`btn seg-item ${s.format === 'standard' ? 'on' : ''}`} onClick={() => set({ format: 'standard' })}>
            スタンダード
          </button>
          <button className={`btn seg-item ${s.format === 'eternal' ? 'on' : ''}`} onClick={() => set({ format: 'eternal' })}>
            エターナル
          </button>
        </div>
        <p className="muted small">エターナルは第2メインステップがありません。</p>
      </section>

      <section>
        <h3>初期値</h3>
        <div className="row">
          <label className="field-label">
            ライフ
            <input
              className="input num"
              inputMode="numeric"
              value={s.life}
              onChange={(e) => set({ life: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
            />
          </label>
          {s.coreEnabled && (
            <label className="field-label">
              リザーブ（ソウルコア含む）
              <input
                className="input num"
                inputMode="numeric"
                value={s.reserve}
                onChange={(e) => set({ reserve: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
              />
            </label>
          )}
        </div>
      </section>

      <button className="btn primary wide" onClick={() => onStart(s)}>
        対戦開始
      </button>
      <Disclaimer />
    </main>
  )
}
