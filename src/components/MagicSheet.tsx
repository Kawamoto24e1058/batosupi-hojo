import { useState } from 'react'
import type { CardEval } from '../game/cards'
import { nameOf, type GameEvent, type GameState, type Side } from '../game/model'
import { recentMagics } from '../game/summon'
import { magicTimingOk } from '../game/reminders'
import { EffectSheet } from './EffectSheet'
import { Sheet } from './Sheet'

const COSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8]
/**
 * マジックを使う。①だれが・いつ・コスト → 使う（コストを払う）→ ②効果をフィールドに反映（何回でも）
 */
export function MagicSheet({
  game,
  evals,
  events,
  side: initialSide,
  flip,
  dispatch,
  onClose,
}: {
  game: GameState
  evals: Map<string, CardEval>
  events: GameEvent[]
  side: Side
  flip?: boolean
  dispatch: (e: GameEvent) => void
  onClose: () => void
}) {
  const { coreEnabled } = game.setup
  const [side, setSide] = useState<Side>(initialSide)
  const [timing, setTiming] = useState<'main' | 'flash'>(game.step === 'attack' ? 'flash' : 'main')
  const [name, setName] = useState('')
  const [cost, setCost] = useState(0)
  const [soul, setSoul] = useState(false)
  const [used, setUsed] = useState<string | null>(null)

  const reserve = game.players[side].reserve
  const recent = recentMagics(events, side)
  const ok = magicTimingOk(game, side, timing)

  const use = (m?: { name: string; cost: number; timing: 'main' | 'flash'; soul?: boolean }) => {
    const ev = m ?? { name: name.trim(), cost, timing, soul }
    dispatch({ type: 'useMagic', side, name: ev.name, cost: ev.cost, timing: ev.timing, soul: ev.soul || undefined })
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
          <h3>最近使ったもの（押すとすぐ使う）</h3>
          <div className="chips">
            {recent.map((m) => (
              <button key={m.key} className="btn chip" onClick={() => use(m)}>
                {m.name || 'マジック'}
                <span className="muted small"> {m.soul ? 'ソウル' : coreEnabled ? `コスト${m.cost}` : ''}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="compact">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="マジックの名前（任意）" maxLength={30} aria-label="マジックの名前" />
      </section>

      {coreEnabled && (
        <section className="compact">
          <h3>
            コスト（軽減・《継召》のあと）<span className="muted small"> リザーブ {reserve}</span>
          </h3>
          <div className="chips">
            {COSTS.map((c) => (
              <button key={c} className={`btn chip ${cost === c && !soul ? 'on' : ''} ${c > reserve ? 'over' : ''}`} onClick={() => (setCost(c), setSoul(false))}>
                {c}
              </button>
            ))}
          </div>
          <label className="row check">
            <input type="checkbox" checked={soul} onChange={(e) => setSoul(e.target.checked)} />
            《ソウルマジック》でソウルコアだけで払う
            <span className="muted small">（指定シンボルが自分のフィールドにあるとき・12-2-1-2-1）</span>
          </label>
          {!soul && cost > reserve && <p className="warn-note">リザーブが足りません。不足分はフィールドのコアをトラッシュへドラッグして払ってください（11-3-1-5）。</p>}
        </section>
      )}

      <button className="btn primary big wide" onClick={() => use()}>
        使う{coreEnabled ? (soul ? '（ソウルコアをトラッシュへ）' : `（コスト${cost}をトラッシュへ）`) : ''}
      </button>
      <p className="muted small">使ったあと、BP修整・破壊・コアを外すなどの効果をフィールドに反映できます。</p>
    </Sheet>
  )
}
