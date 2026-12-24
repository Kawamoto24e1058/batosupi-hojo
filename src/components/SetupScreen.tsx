import { useState } from 'react'
import { DEFAULT_SETUP, type Setup, type Side } from '../game/model'
import type { CardColor } from '../game/cards'
import { ColorChips } from './ColorChips'
import { Disclaimer } from './Disclaimer'

/** スタート画面の飾り：BP が主役のカード（緑＝上がっている、赤＝下がっている） */
const HERO = [
  { name: '氷の騎士', c: 'blue', bp: 2000, d: '▼2000', tone: 'down', t: 'translate(-58%, 10px) rotate(-9deg)' },
  { name: '光の天使', c: 'yellow', bp: 5000, d: '', tone: '', t: 'translate(58%, 10px) rotate(9deg)' },
  { name: '炎竜', c: 'red', bp: 10000, d: '▲3000', tone: 'up', t: 'translate(0, 0)' },
]

/** 使い方：solo＝自分の場だけ（1台・オフライン可）／shared＝1台を2人で／room＝ルームでつないでリアルタイム反映 */
export type Usage = 'solo' | 'shared' | 'room'

/**
 * スタート画面。「自分だけ」と「2人で」を分けて見せ、どちらも先攻ボタンを押すだけで始められる。
 * 細かい設定は畳んでおく。
 */
export function SetupScreen({
  onStart,
  onRoom,
  coreDefault,
  deckDefault,
  roomCode,
}: {
  onStart: (s: Setup, usage: Usage, deckColor?: CardColor) => void
  onRoom: () => void
  coreDefault: boolean
  /** 前回の自分のデッキの色 */
  deckDefault?: CardColor
  /** ルームに参加中ならそのコード */
  roomCode?: string
}) {
  const [s, setS] = useState<Setup>({ ...DEFAULT_SETUP, coreEnabled: coreDefault })
  const set = (p: Partial<Setup>) => setS((x) => ({ ...x, ...p }))
  const me = s.names.me.trim() || '自分'
  const opp = s.names.opp.trim() || '相手'
  const [deck, setDeck] = useState<CardColor | undefined>(deckDefault)
  const start = (firstPlayer: Side, usage: Usage) => onStart({ ...s, firstPlayer, names: { me, opp } }, usage, deck)
  const startButtons = (usage: Usage) => (
    <div className="start-buttons">
      <button className="btn primary start-btn" onClick={() => start('me', usage)}>
        <b>{me}</b>が先攻
      </button>
      <button className="btn start-btn" onClick={() => start('opp', usage)}>
        <b>{opp}</b>が先攻
      </button>
    </div>
  )

  return (
    <main className="setup">
      <header className="setup-head">
        <h1>BPトラッカー</h1>
        <p className="muted">対面対戦の BP と効果の期限を見える化（非公式）</p>
      </header>
      {/* 何をするアプリかを一目で：BP が主役のカード（飾り） */}
      <div className="setup-hero" aria-hidden>
        {HERO.map((h) => (
          <div key={h.name} className={`hero-card c-${h.c} ${h.tone}`} style={{ transform: h.t }}>
            <span className="hc-name">{h.name}</span>
            <b className="hc-bp num">{h.bp}</b>
            {h.d && <span className={`hc-d ${h.tone}`}>{h.d}</span>}
          </div>
        ))}
      </div>

      <section className="setup-deck">
        <h2>自分のデッキの色</h2>
        <ColorChips value={deck} onPick={setDeck} />
        <p className="muted small">場のカードを「この色・シンボル1」で数え、軽減の目安にします。違うカードだけあとで直せます。</p>
      </section>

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


      {roomCode ? (
        <section className="setup-start usage room">
          <h2>ルーム {roomCode} で対戦</h2>
          <p className="muted small">どちらかが押すと、つないだ全員の画面で対戦が始まります</p>
          {startButtons('room')}
          <button className="btn ghost wide" onClick={onRoom}>
            ルームの設定・役割を変える
          </button>
        </section>
      ) : (
        <>
          <section className="setup-start usage solo">
            <h2>自分の場だけ</h2>
            <p className="muted small">この端末1台で、自分の BP・効果を管理します。通信なし（オフラインでも使えます）</p>
            {startButtons('solo')}
          </section>

          <section className="setup-start usage room">
            <h2>2人で・PCに表示</h2>
            <p className="muted small">それぞれのスマホで自分の場を入れ、PC・タブレットに両方の場をリアルタイムで表示します（通信が必要）</p>
            <button className="btn wide" onClick={onRoom}>
              ルームを作る・参加する
            </button>
            <details className="setup-shared">
              <summary>1台を2人で使う（タブレットを真ん中に置く）</summary>
              <p className="muted small">上下に両方の場を表示し、相手側は180度回転します。通信なし。</p>
              {startButtons('shared')}
            </details>
          </section>
        </>
      )}
      <p className="muted small center">
        {s.format === 'standard' ? 'スタンダード' : 'エターナル'}／ライフ {s.life}／リザーブ {s.reserve}（ソウルコア含む）
      </p>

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

      <Disclaimer />
    </main>
  )
}
