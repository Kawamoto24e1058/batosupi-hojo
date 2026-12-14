import { useState } from 'react'
import { cardKey, type CardEval } from '../game/cards'
import type { CoreLoc } from '../game/cores'
import { nameOf, type Expiry, type GameEvent, type GameState, type Side } from '../game/model'
import { expiryText } from '../game/reminders'
import { newId } from '../store'
import { Sheet } from './Sheet'

const BPS = [1000, 2000, 3000, 4000, 5000, 10000]

type Fx = 'bpUp' | 'bpDown' | 'destroy' | 'core' | 'exhaust' | 'heavy' | 'ready' | 'bounce' | 'memo'
const FX_LABEL: Record<Fx, string> = {
  bpUp: 'BP＋',
  bpDown: 'BP−',
  destroy: '破壊',
  core: 'コアを外す',
  exhaust: '疲労',
  heavy: '重疲労',
  ready: '回復',
  bounce: '手札・デッキへ',
  memo: 'その他（メモ）',
}
const FX_HINT: Partial<Record<Fx, string>> = {
  heavy: '重疲労：カードを逆向きにする。疲労状態として扱い、リフレッシュ1回で疲労（横向き）に戻る',
  destroy: '破壊されたスピリットのコアはリザーブへ。『破壊時』の効果があればお知らせします',
  bounce: '手札やデッキに戻す効果。コアはリザーブへ（破壊ではないので破壊時効果は出ません）',
}

/** 「BP N以下」で対象をしぼる（破壊・BPダウン系の効果でよく使う） */
const BP_LIMITS = [3000, 4000, 5000, 6000, 8000, 10000]

/**
 * 効果をフィールドに反映する（マジック・スピリットの効果共通）。
 * 種類を選び、対象のカードを押すと反映。何回でも続けて使える。
 */
export function EffectSheet({
  game,
  evals,
  source,
  side,
  flip,
  dispatch,
  onClose,
}: {
  game: GameState
  evals: Map<string, CardEval>
  /** 何の効果か（ログ・メモに出す） */
  source: string
  /** 効果を使ったプレイヤー */
  side: Side
  flip?: boolean
  dispatch: (e: GameEvent) => void
  onClose: () => void
}) {
  const { coreEnabled } = game.setup
  const [fx, setFx] = useState<Fx>('bpUp')
  const [bp, setBp] = useState(3000)
  const [expiry, setExpiry] = useState<Expiry>(game.battle ? 'battle' : 'turnEnd')
  const [cores, setCores] = useState(1)
  const [dest, setDest] = useState<CoreLoc>('reserve')
  const [memo, setMemo] = useState('')
  const [limit, setLimit] = useState<number | null>(null)
  const [done, setDone] = useState<string[]>([])

  type Target = { side: Side; id: string; name: string; bp: number; nexus: boolean; cores: number }
  const all: Target[] = (['me', 'opp'] as Side[]).flatMap((sd) =>
    game.players[sd].spirits.map((s) => ({
      side: sd,
      id: s.id,
      name: s.name,
      bp: evals.get(cardKey(sd, s.id))?.total ?? 0,
      nexus: s.kind === 'nexus',
      cores: s.cores,
    })),
  )
  const targets = all
    .filter((t) => (fx === 'core' ? t.cores > 0 : true))
    .filter((t) => (fx === 'bpUp' || fx === 'bpDown' || fx === 'destroy' ? !t.nexus : true))
    .filter((t) => (limit !== null ? !t.nexus && t.bp <= limit : true))

  const one = (t: Target): string | null => {
    const who = `${nameOf(game.setup, t.side)}「${t.name}」`
    switch (fx) {
      case 'bpUp':
      case 'bpDown': {
        const value = fx === 'bpUp' ? bp : -bp
        dispatch({ type: 'addMod', side: t.side, id: t.id, modId: newId(), value, expiry })
        return `${who} BP${value > 0 ? '+' : '−'}${Math.abs(value)}`
      }
      case 'destroy':
        dispatch({ type: 'removeSpirit', side: t.side, id: t.id, by: side })
        return `${who}を破壊`
      case 'bounce':
        dispatch({ type: 'removeSpirit', side: t.side, id: t.id, reason: 'bounce' })
        return `${who}を手札・デッキへ`
      case 'exhaust':
      case 'heavy':
      case 'ready':
        dispatch({ type: 'exhaust', side: t.side, id: t.id, state: fx === 'exhaust' ? 'exhausted' : fx === 'heavy' ? 'heavy' : 'ready' })
        return `${who}を${FX_LABEL[fx]}`
      case 'core':
        dispatch({ type: 'core', side: t.side, from: `card:${t.id}`, to: dest, n: cores })
        return `${who}のコア${cores}個→${dest === 'reserve' ? 'リザーブ' : dest === 'trash' ? 'トラッシュ' : 'ボイド'}`
      case 'memo':
        return null
    }
  }
  const apply = (ts: Target[]) => {
    const logs = ts.map(one).filter((x): x is string => !!x)
    setDone((d) => [...d, ...logs])
  }
  const oppAll = targets.filter((t) => t.side !== side)
  const myAll = targets.filter((t) => t.side === side)

  return (
    <Sheet title={`${source}の効果を反映`} onClose={onClose} flip={flip}>
      <section className="compact">
        <div className="chips">
          {(Object.keys(FX_LABEL) as Fx[]).map((f) => (
            <button key={f} className={`btn chip ${fx === f ? 'on' : ''}`} onClick={() => setFx(f)}>
              {FX_LABEL[f]}
            </button>
          ))}
        </div>
        {FX_HINT[fx] && <p className="muted small">{FX_HINT[fx]}</p>}
      </section>

      {(fx === 'bpUp' || fx === 'bpDown' || fx === 'memo') && (
        <ExpiryPicker game={game} owner={side} value={expiry} onChange={setExpiry} />
      )}
      {(fx === 'bpUp' || fx === 'bpDown') && (
        <section className="compact">
          <h3>BP</h3>
          <div className="chips">
            {BPS.map((v) => (
              <button key={v} className={`btn chip ${fx === 'bpUp' ? 'up' : 'down'} ${bp === v ? 'on' : ''}`} onClick={() => setBp(v)}>
                {fx === 'bpUp' ? '+' : '−'}
                {v}
              </button>
            ))}
          </div>
        </section>
      )}
      {fx === 'core' && (
        <section className="compact">
          <h3>個数と行き先</h3>
          <div className="chips">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={`btn chip ${cores === n ? 'on' : ''}`} onClick={() => setCores(n)}>
                {n}個
              </button>
            ))}
          </div>
          <div className="chips">
            {(['reserve', 'trash', 'void'] as CoreLoc[]).map((d) => (
              <button key={d} className={`btn chip ${dest === d ? 'on' : ''}`} onClick={() => setDest(d)}>
                {d === 'reserve' ? 'リザーブへ' : d === 'trash' ? 'トラッシュへ' : 'ボイドへ'}
              </button>
            ))}
          </div>
          <p className="muted small">
            {coreEnabled ? 'ソウルコアは外しません（ソウルコアを対象とする効果は、コアをドラッグして動かしてください）。' : 'コアを記録しない設定のため、コアは動きません。'}
          </p>
        </section>
      )}

      {fx === 'memo' ? (
        <section className="compact">
          <form
            className="row memo-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (!memo.trim()) return
              dispatch({ type: 'todoAdd', side, text: `${source}：${memo.trim()}`, expiry })
              setDone((d) => [...d, `メモ：${memo.trim()}`])
              setMemo('')
            }}
          >
            <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="例 1枚ドロー／ブロックできない" maxLength={80} aria-label="効果のメモ" />
            <button className="btn primary" type="submit" disabled={!memo.trim()}>
              追加
            </button>
          </form>
        </section>
      ) : (
        <section className="compact">
          <div className="row spread">
            <h3>対象（押すと反映）</h3>
            <div className="chips">
              {(fx === 'destroy' || fx === 'bpDown' || fx === 'bounce' || fx === 'exhaust' || fx === 'heavy') && (
                <select
                  className="input"
                  value={limit ?? ''}
                  onChange={(e) => setLimit(e.target.value ? Number(e.target.value) : null)}
                  aria-label="BPでしぼる"
                >
                  <option value="">BPでしぼる</option>
                  {BP_LIMITS.map((v) => (
                    <option key={v} value={v}>
                      BP{v}以下
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          {targets.length === 0 ? (
            <p className="muted small">対象にできるカードがありません</p>
          ) : (
            <>
              <div className="target-list">
                {targets.map((t) => (
                  <button key={`${t.side}${t.id}`} className={`btn target ${t.side}`} onClick={() => apply([t])}>
                    <span className="muted small">{nameOf(game.setup, t.side)}</span>
                    <b>{t.name}</b>
                    <span className="small">{t.nexus ? 'ネクサス' : `BP ${t.bp}`}</span>
                    {coreEnabled && <span className="small">●{t.cores}</span>}
                  </button>
                ))}
              </div>
              <div className="chips bulk">
                {oppAll.length > 1 && (
                  <button className="btn chip" onClick={() => apply(oppAll)}>
                    {nameOf(game.setup, oppAll[0].side)}の{limit !== null ? `BP${limit}以下` : ''}すべて（{oppAll.length}）
                  </button>
                )}
                {myAll.length > 1 && (
                  <button className="btn chip" onClick={() => apply(myAll)}>
                    {nameOf(game.setup, side)}の{limit !== null ? `BP${limit}以下` : ''}すべて（{myAll.length}）
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {done.length > 0 && (
        <ul className="magic-done">
          {done.map((d, i) => (
            <li key={i}>✓ {d}</li>
          ))}
        </ul>
      )}
      <button className="btn primary big wide" onClick={onClose}>
        完了
      </button>
      <p className="muted small">間違えたら「◀ 戻る」で1つずつ取り消せます。</p>
    </Sheet>
  )
}

/** 期限の選択。いつ消えるかを具体的に書く */
export function ExpiryPicker({
  game,
  owner,
  value,
  onChange,
}: {
  game: GameState
  owner: Side
  value: Expiry
  onChange: (e: Expiry) => void
}) {
  const opts: Expiry[] = ['battle', 'turnEnd', 'oppTurnEnd', 'permanent']
  return (
    <section className="compact">
      <h3>いつまで？</h3>
      <div className="expiry-opts" role="radiogroup" aria-label="期限">
        {opts.map((x) => {
          const t = expiryText(game, owner, x)
          return (
            <button
              key={x}
              role="radio"
              aria-checked={value === x}
              className={`btn expiry-opt ${value === x ? 'on' : ''}`}
              disabled={x === 'battle' && !game.battle}
              onClick={() => onChange(x)}
            >
              <b>{t.label}</b>
              <small>{x === 'battle' && !game.battle ? 'バトル中だけ選べます' : t.detail}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}
