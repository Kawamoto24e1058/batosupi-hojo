import { useState } from 'react'
import { DEFAULT_SETUP, type Setup, type Side } from '../game/model'
import { Disclaimer } from './Disclaimer'

/** スタート画面。先攻ボタンを押すだけで始められ、細かい設定は畳んでおく */
export function SetupScreen({ onStart, onRoom, coreDefault }: { onStart: (s: Setup) => void; onRoom: () => void; coreDefault: boolean }) {
  const [s, setS] = useState<Setup>({ ...DEFAULT_SETUP, coreEnabled: coreDefault })
  const set = (p: Partial<Setup>) => setS((x) => ({ ...x, ...p }))
  const me = s.names.me.trim() || '自分'
  const opp = s.names.opp.trim() || '相手'
  const start = (firstPlayer: Side) => onStart({ ...s, firstPlayer, names: { me, opp } })

  return (
    <main className="setup">
      <header className="setup-head">
        <h1>BPトラッカー</h1>
        <p className="muted">対面対戦で見えにくい BP の増減・期限・効果を表示する補助ツール（非公式）</p>
      </header>

      <section className="setup-mode">
        <h2>どこまで入れる？</h2>
        <div className="seg">
          <button className={`btn seg-item ${!s.coreEnabled ? 'on' : ''}`} onClick={() => set({ coreEnabled: false })}>
            かんたん
            <small>BP・Lv・効果だけ</small>
          </button>
          <button className={`btn seg-item ${s.coreEnabled ? 'on' : ''}`} onClick={() => set({ coreEnabled: true })}>
            コアも管理
            <small>実物のコアがなくても遊べる</small>
          </button>
        </div>
        <p className="muted small">
          {s.coreEnabled
            ? 'コア・リザーブ・コストもアプリで動かします。Lv はコアの数から自動、コストの軽減も自動です。'
            : 'コアは実物で管理。アプリには自分のスピリットの BP・Lv・効果だけを入れます。Lv はカードを押して選びます。'}
        </p>
      </section>

      <section className="setup-start">
        <h2>どちらが先攻？</h2>
        <p className="muted small">押すとすぐ対戦が始まります</p>
        <div className="start-buttons">
          <button className="btn primary start-btn" onClick={() => start('me')}>
            <b>{me}</b>が先攻
          </button>
          <button className="btn start-btn" onClick={() => start('opp')}>
            <b>{opp}</b>が先攻
          </button>
        </div>
        <p className="muted small">
          {s.format === 'standard' ? 'スタンダード' : 'エターナル'}／ライフ {s.life}／リザーブ {s.reserve}（ソウルコア含む）
        </p>
      </section>

      <details className="setup-more">
        <summary>名前・フォーマット・初期値を変える</summary>
        <div className="setup-more-body">
          <label className="field-label">
            名前
            <span className="row">
              <input
                className="input"
                value={s.names.me}
                onChange={(e) => set({ names: { ...s.names, me: e.target.value } })}
                aria-label="プレイヤー1の名前"
              />
              <input
                className="input"
                value={s.names.opp}
                onChange={(e) => set({ names: { ...s.names, opp: e.target.value } })}
                aria-label="プレイヤー2の名前"
              />
            </span>
          </label>
          <div className="field-label">
            フォーマット
            <div className="seg">
              <button className={`btn seg-item ${s.format === 'standard' ? 'on' : ''}`} onClick={() => set({ format: 'standard' })}>
                スタンダード
              </button>
              <button className={`btn seg-item ${s.format === 'eternal' ? 'on' : ''}`} onClick={() => set({ format: 'eternal' })}>
                エターナル
              </button>
            </div>
          </div>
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
            <label className="field-label">
              リザーブ
              <input
                className="input num"
                inputMode="numeric"
                value={s.reserve}
                onChange={(e) => set({ reserve: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
              />
            </label>
          </div>
        </div>
      </details>

      <section className="setup-link">
        <h2>スマホとPCをつなぐ</h2>
        <p className="muted small">それぞれのスマホに自分の場、PC・タブレットに両方の場を表示できます</p>
        <button className="btn wide" onClick={onRoom}>
          ルームを作る・参加する
        </button>
      </section>
      <Disclaimer />
    </main>
  )
}
