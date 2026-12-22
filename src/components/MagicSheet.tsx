import { useState } from 'react'
import { costCalc, reduceLabel, type CardEval, type Reduce } from '../game/cards'
import type { LearnedMagic } from '../game/learn'
import { CostPreview, ReduceChips } from './ReduceInput'
import { nameOf, type GameEvent, type GameState, type Side } from '../game/model'
import { recentMagics } from '../game/summon'
import { magicTimingOk } from '../game/reminders'
import { EffectSheet } from './EffectSheet'
import { Sheet } from './Sheet'

const COSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8]
type MagicSpec = { name: string; cost: number; reduce?: Reduce; timing: 'main' | 'flash'; soul?: boolean }
/**
 * マジックを使う。①だれが・いつ・コスト・軽減シンボル → 使う（軽減後のコストを払う）→ ②効果をフィールドに反映（何回でも）
 * 軽減はフィールドのシンボルから自動で計算する（11-3-1-3・11-3-1-4）。
 */
export function MagicSheet({
  game,
  evals,
  events,
  side: initialSide,
  flip,
  myMagics,
  ownSide,
  onLearn,
  dispatch,
  onClose,
}: {
  game: GameState
  evals: Map<string, CardEval>
  events: GameEvent[]
  side: Side
  flip?: boolean
  /** 覚えているマジック（この端末） */
  myMagics: LearnedMagic[]
  /** この端末の持ち主の席（覚えるのはこちらが使ったときだけ） */
  ownSide: Side
  onLearn: (m: MagicSpec) => void
  dispatch: (e: GameEvent) => void
  onClose: () => void
}) {
  const { coreEnabled } = game.setup
  const [side, setSide] = useState<Side>(initialSide)
  const [timing, setTiming] = useState<'main' | 'flash'>(game.step === 'attack' ? 'flash' : 'main')
  const [name, setName] = useState('')
  const [cost, setCost] = useState(0)
  const [reduce, setReduce] = useState<Reduce | undefined>(undefined)
  const [extra, setExtra] = useState(0)
  const [soul, setSoul] = useState(false)
  const [used, setUsed] = useState<string | null>(null)

  // この対戦で使ったもの＋この端末で覚えているもの（自分の席のとき）。同じ名前はまとめる
  const recent: (MagicSpec & { key: string })[] = [...recentMagics(events, side), ...(side === ownSide ? myMagics.map((m) => ({ ...m, key: `my${m.id}` })) : [])]
    .filter((m, i, a) => !m.name || a.findIndex((x) => x.name === m.name) === i)
    .slice(0, 8)
  const ok = magicTimingOk(game, side, timing)

  // 覚えているマジックの名前になったら、コスト・軽減・タイミングを自動で入れる
  const onName = (v: string) => {
    setName(v)
    const k = recent.find((m) => m.name && m.name === v.trim())
    if (!k) return
    setCost(k.cost)
    setReduce(k.reduce)
    setTiming(k.timing)
    setSoul(!!k.soul)
  }

  const use = (m?: MagicSpec) => {
    const ev: MagicSpec = m ?? { name: name.trim(), cost, reduce, timing, soul }
    const pay = costCalc(game, side, ev.cost, ev.reduce, m ? 0 : extra).pay
    dispatch({ type: 'useMagic', side, name: ev.name, cost: pay, timing: ev.timing, soul: ev.soul || undefined, base: ev.cost, ...(ev.reduce ? { reduce: ev.reduce } : {}) })
    if (side === ownSide && ev.name) onLearn(ev)
    setUsed(ev.name || 'マジック')
  }

  if (used !== null)
    return <EffectSheet game={game} evals={evals} source={`マジック「${used}」`} side={side} flip={flip} dispatch={dispatch} onClose={onClose} />

  return (
    <Sheet title="マジックを使う" onClose={onClose} flip={flip}>
      <section className="compact">
        <div className="row spread">
          <div className="chips">
            {(['me', 'opp'] as Side[]).map((s) => (
              <button key={s} className={`btn chip ${side === s ? 'on' : ''}`} onClick={() => setSide(s)}>
                {nameOf(game.setup, s)}
              </button>
            ))}
          </div>
          <div className="chips">
            {(['main', 'flash'] as const).map((t) => (
              <button key={t} className={`btn chip ${timing === t ? 'on' : ''}`} onClick={() => setTiming(t)}>
                【{t === 'main' ? 'メイン' : 'フラッシュ'}】
              </button>
            ))}
          </div>
        </div>
        {!ok && (
          <p className="warn-note">
            {timing === 'main'
              ? '【メイン】は自分のメインステップでだけ使えます（12-2-1-4-1）'
              : '【フラッシュ】は自分のメインステップか、アタックステップのフラッシュタイミングで使えます（12-2-1-5-1）'}
          </p>
        )}
      </section>

      {recent.length > 0 && (
        <section className="compact">
          <h3>最近・覚えているマジック（押すとすぐ使う・軽減は自動）</h3>
          <div className="chips">
            {recent.map((m) => {
              const pay = costCalc(game, side, m.cost, m.reduce).pay
              return (
                <button key={m.key} className="btn chip" onClick={() => use(m)}>
                  {m.name || 'マジック'}
                  <span className="muted small"> {m.soul ? 'ソウル' : coreEnabled ? (pay !== m.cost ? `コスト${m.cost}→${pay}` : `コスト${m.cost}`) : ''}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section className="compact">
        <input className="input" value={name} onChange={(e) => onName(e.target.value)} placeholder="マジックの名前（任意・付けると次から自動で入ります）" maxLength={30} aria-label="マジックの名前" />
      </section>

      {coreEnabled && (
        <section className="compact">
          <h3>
            コスト（カードに書かれた数字）<span className="muted small"> リザーブ {game.players[side].reserve}</span>
          </h3>
          <div className="chips">
            {COSTS.map((c) => (
              <button key={c} className={`btn chip ${cost === c && !soul ? 'on' : ''}`} onClick={() => (setCost(c), setSoul(false))}>
                {c}
              </button>
            ))}
          </div>
          {!soul && (
            <>
              <h3 className="sub-h">
                軽減シンボル <span className="muted small">（色を押すたびに +1。{reduce ? reduceLabel(reduce) : 'なし'}）</span>
              </h3>
              <ReduceChips value={reduce} onChange={setReduce} />
              <div className="row">
                <span className="muted small">その他の軽減（《継召》など）</span>
                <button className="btn chip" onClick={() => setExtra(Math.max(0, extra - 1))} disabled={!extra} aria-label="その他の軽減を減らす">−</button>
                <b>{extra}</b>
                <button className="btn chip" onClick={() => setExtra(extra + 1)} aria-label="その他の軽減を増やす">＋</button>
              </div>
              <CostPreview game={game} side={side} cost={cost} reduce={reduce} extra={extra} onColor={(id, color) => dispatch({ type: 'configCard', side, id, def: { color } })} />
            </>
          )}
          <label className="row check">
            <input type="checkbox" checked={soul} onChange={(e) => setSoul(e.target.checked)} />
            《ソウルマジック》でソウルコアだけで払う
            <span className="muted small">（指定シンボルが自分のフィールドにあるとき・12-2-1-2-1）</span>
          </label>
        </section>
      )}

      <button className="btn primary big wide" onClick={() => use()}>
        使う{coreEnabled ? (soul ? '（ソウルコアをトラッシュへ）' : `（コア${costCalc(game, side, cost, reduce, extra).pay}個をトラッシュへ）`) : ''}
      </button>
      <p className="muted small">使ったあと、BP修整・破壊・コアを外すなどの効果をフィールドに反映できます。</p>
    </Sheet>
  )
}
