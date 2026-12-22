import { useState } from 'react'
import {
  condLabel,
  effectLabel,
  TARGET_LABEL,
  TRIGGER_LABEL,
  type CardColor,
  type CardDef,
  type Reduce,
  type CardEffect,
  type CardEval,
  type Cond,
  type EffectTarget,
  type TriggerOn,
} from '../game/cards'
import type { Spirit } from '../game/model'
import { newId } from '../store'
import { ColorChips } from './ColorChips'
import { ReduceChips } from './ReduceInput'
import { isDefaultName } from '../game/learn'
import { triggerDefaultText } from '../game/cards'

/** 軽減シンボルの一番多い色（カードの色の自動設定に使う） */
const topColor = (r: Reduce) => (Object.entries(r) as [CardColor, number][]).sort((x, y) => y[1] - x[1])[0]?.[0]

const nums = (t: string) =>
  t
    .split(/[,、\s/]+/)
    .map((x) => Number(x.replace(/[^\d]/g, '')))
    .filter((n) => Number.isFinite(n) && String(n) !== 'NaN')

const COND_TYPES: Cond['t'][] = ['always', 'myLifeLe', 'oppLifeLe', 'myTurn', 'oppTurn', 'mySpiritsGe', 'exhausted', 'ready']
const needsN = (t: Cond['t']) => t === 'myLifeLe' || t === 'oppLifeLe' || t === 'mySpiritsGe'

/** Lv・種類・自分で登録する効果の設定 */
export function CardConfig({
  spirit,
  ev,
  coreEnabled,
  onChange,
  learns,
}: {
  spirit: Spirit
  ev: CardEval
  coreEnabled: boolean
  onChange: (def: CardDef) => void
  /** 自分のカード：名前があれば設定を自動でマイカードに覚える */
  learns: boolean
}) {
  const nexus = spirit.kind === 'nexus'
  const [costs, setCosts] = useState((spirit.lvCosts ?? []).join(', '))
  const [bps, setBps] = useState((spirit.lvBPs ?? []).join(', '))
  const effects = spirit.effects ?? []

  const commitLv = () => {
    const c = nums(costs)
    const b = nums(bps)
    const same = (x: number[], y?: number[]) => x.length === (y?.length ?? 0) && x.every((v, i) => v === y?.[i])
    if (!same(c, spirit.lvCosts) || !same(b, spirit.lvBPs)) onChange({ lvCosts: c, lvBPs: b })
  }

  return (
    <>
      <section>
        <h3>Lv・BP</h3>
        <div className="form-grid">
          {!nexus && (
            <label>
              各LvのBP
              <input
                className="input"
                inputMode="numeric"
                placeholder="例 3000, 5000, 8000"
                value={bps}
                onChange={(e) => setBps(e.target.value)}
                onBlur={commitLv}
              />
            </label>
          )}
          {coreEnabled && (
            <label>
              各Lvのコア数
              <input
                className="input"
                inputMode="numeric"
                placeholder={nexus ? '例 0, 2' : '例 1, 3, 5'}
                value={costs}
                onChange={(e) => setCosts(e.target.value)}
                onBlur={commitLv}
              />
            </label>
          )}
          {coreEnabled && (
            <label>
              コスト（軽減前）
              <input
                className="input num"
                inputMode="numeric"
                defaultValue={spirit.cost ?? ''}
                placeholder="例 4"
                onBlur={(e) => {
                  const v = e.target.value === '' ? undefined : Number(e.target.value.replace(/[^\d]/g, ''))
                  if (v !== spirit.cost) onChange({ cost: v })
                }}
              />
            </label>
          )}
        </div>
        <p className="muted small">
          {coreEnabled
            ? `いまは Lv${ev.lv}（コア ${spirit.cores} 個）。コアが Lv1 のコア数を下回ったまま、コア移動以外の操作をすると自動で消滅します（置き換え中に一時的に0になっても、その間にコアを戻せば残ります）。`
            : `いまは Lv${ev.lv}。カードの「Lv」を押すと切り替わり、まだ入れていない Lv の BP はそのとき聞きます。`}
        </p>
        {coreEnabled && (
          <>
            <div className="row">
              <span className="muted small">軽減シンボル</span>
              <ReduceChips value={spirit.reduce ?? undefined} onChange={(reduce) => onChange({ reduce: reduce ?? null, ...(reduce && !spirit.color ? { color: topColor(reduce) } : {}) })} />
            </div>
            <div className="row">
              <span className="muted small">色</span>
              <ColorChips value={spirit.color} onPick={(color) => onChange({ color: color ?? null })} />
            </div>
            <p className="muted small">色はこのカードのシンボルを軽減に数えるのに使います（軽減シンボルを入れると同じ色が自動で入ります）。</p>
          </>
        )}
      </section>

      <details className="sheet-more">
        <summary>その他（{['種類', !coreEnabled ? '色' : '', !nexus ? 'シンボル数' : '', '《真界放》', coreEnabled && !nexus ? '自動消滅' : ''].filter(Boolean).join('・')}）</summary>
        <section>
          <div className="seg">
            {(['spirit', 'nexus'] as const).map((k) => (
              <button
                key={k}
                className={`btn seg-item ${(spirit.kind ?? 'spirit') === k ? 'on' : ''}`}
                onClick={() => onChange({ kind: k })}
              >
                {k === 'spirit' ? 'スピリット' : 'ネクサス'}
              </button>
            ))}
          </div>
          {!coreEnabled && (
            <div className="row">
              <span className="muted small">色</span>
              <ColorChips value={spirit.color} onPick={(color) => onChange({ color: color ?? null })} />
            </div>
          )}
          {!nexus && (
            <div className="row">
              <span className="muted small">シンボル</span>
              <div className="chips">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    className={`btn chip ${(spirit.symbols ?? 1) === n ? 'on' : ''}`}
                    onClick={() => onChange({ symbols: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <span className="muted small">（アタックが通ったときに減らすライフの数）</span>
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={!!spirit.shinkaiho} onChange={(e) => onChange({ shinkaiho: e.target.checked })} />
            《真界放》（ソウルコアが置かれていれば Lv2）
          </label>
          {coreEnabled && !nexus && (
            <label className="check">
              <input type="checkbox" checked={!!spirit.noDeplete} onChange={(e) => onChange({ noDeplete: e.target.checked })} />
              このカードは自動で消滅させない
            </label>
          )}
        </section>
      </details>

      <section>
        <h3>効果（自分で登録）</h3>
        <p className="muted small">
          常に働く効果を「条件」と「結果」で登録すると、条件を満たしている間だけ自動で反映します。カードの文章は入れず、要点だけを書いてください。
        </p>
        {effects.length > 0 && (
          <ul className="eff-list">
            {effects.map((e) => (
              <EffectRow
                key={e.id}
                effect={e}
                active={!!ev.effects.find((x) => x.effect.id === e.id)?.active}
                onChange={(ne) => onChange({ effects: effects.map((x) => (x.id === e.id ? ne : x)) })}
                onDelete={() => onChange({ effects: effects.filter((x) => x.id !== e.id) })}
              />
            ))}
          </ul>
        )}
        <EffectForm nexus={nexus} onAdd={(e) => onChange({ effects: [...effects, e] })} />
      </section>

      {learns && (
        <p className="learn-note">
          {isDefaultName(spirit.name)
            ? '名前を付けると、この設定（Lv・効果・色など）を自動で覚え、次からは召喚画面の「マイカード」から1タップで出せます。'
            : `✓ 「${spirit.name}」の設定は自動で覚えています（次からマイカードに出ます）`}
        </p>
      )}
    </>
  )
}

function EffectForm({ nexus, onAdd }: { nexus: boolean; onAdd: (e: CardEffect) => void }) {
  const [kind, setKind] = useState<CardEffect['kind']>('note')
  const [condT, setCondT] = useState<Cond['t']>('always')
  const [n, setN] = useState(2)
  const [minLv, setMinLv] = useState(1)
  const [target, setTarget] = useState<EffectTarget>(nexus ? 'mine' : 'self')
  const [value, setValue] = useState('1000')
  const [sign, setSign] = useState<1 | -1>(1)
  const [text, setText] = useState('')
  const [on, setOn] = useState<TriggerOn>('attack')
  const [once, setOnce] = useState(false)
  const [onceB, setOnceB] = useState(false)

  const cond = (needsN(condT) ? { t: condT, n } : { t: condT }) as Cond
  const add = () => {
    const id = newId()
    if (kind === 'bp') {
      const v = Number(value) * sign
      if (!v) return
      onAdd({ id, kind, minLv, cond, target, value: v })
    } else if (kind === 'note') {
      if (!text.trim()) return
      onAdd({ id, kind, minLv, cond, text: text.trim() })
    } else {
      // 内容は省略可（「アタック時の効果」としてお知らせ）
      onAdd({ id, kind, minLv, on, text: text.trim() || triggerDefaultText(on), ...(once ? { once } : {}), ...(onceB ? { oncePerBattle: true } : {}) })
    }
    setText('')
  }

  // よくある形を1タップで登録（カードの文面ではなく、効果の「形」だけ）。Lv は上の選択を使う
  const T = (on: TriggerOn, extra: Partial<{ once: boolean }> = {}): CardEffect => ({ id: newId(), kind: 'trigger', minLv, on, text: triggerDefaultText(on), ...extra })
  const templates: { label: string; make: () => CardEffect }[] = [
    { label: nexus ? '『配置時』' : '『召喚時』', make: () => T('summon') },
    ...(nexus
      ? []
      : [
          { label: '『アタック時』', make: () => T('attack') },
          { label: '『ブロック時』', make: () => T('block') },
          { label: '『破壊時』', make: () => T('destroy') },
          { label: '『バトル終了時』', make: () => T('battleEnd') },
        ]),
    { label: '【フラッシュ】1ターンに1回', make: () => T('flash', { once: true }) },
    { label: '【メイン】で使う', make: () => T('main') },
    { label: '自分のスピリット全体 BP+1000', make: () => ({ id: newId(), kind: 'bp', minLv, cond: { t: 'always' }, target: 'mine', value: 1000 }) },
    { label: '相手のスピリット全体 BP−1000', make: () => ({ id: newId(), kind: 'bp', minLv, cond: { t: 'always' }, target: 'theirs', value: -1000 }) },
    ...(nexus ? [] : [{ label: '自分のターン中 BP+1000', make: (): CardEffect => ({ id: newId(), kind: 'bp', minLv, cond: { t: 'myTurn' }, target: 'self', value: 1000 }) }]),
    { label: 'ライフ2以下で 軽減+1', make: () => ({ id: newId(), kind: 'note', minLv, cond: { t: 'myLifeLe', n: 2 }, text: '軽減+1' }) },
    { label: 'シンボル+1', make: () => ({ id: newId(), kind: 'note', minLv, cond: { t: 'always' }, text: 'シンボル+1' }) },
  ]

  return (
    <div className="eff-form">
      <div className="chips tmpl-chips" role="group" aria-label="よくある形">
        {templates.map((t) => (
          <button key={t.label} className="btn chip" onClick={() => onAdd(t.make())}>
            ＋{t.label}
          </button>
        ))}
      </div>
      <p className="muted small">よくある形は押すだけで登録（Lvは下の選択を使います）。内容や値を変えたいときは下で細かく作れます。</p>
      <div className="seg">
        {(
          [
            ['note', '表示（軽減+1 など）'],
            ['bp', 'BP修整'],
            ['trigger', 'お知らせ・使う効果'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={`btn seg-item ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="form-grid">
        <label>
          Lv
          <select className="input" value={minLv} onChange={(e) => setMinLv(Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((l) => (
              <option key={l} value={l}>
                {l === 1 ? 'すべてのLv' : `Lv${l}以上`}
              </option>
            ))}
          </select>
        </label>
        {kind === 'trigger' ? (
          <label>
            タイミング
            <select className="input" value={on} onChange={(e) => setOn(e.target.value as TriggerOn)}>
              {(Object.keys(TRIGGER_LABEL) as TriggerOn[]).map((t) => (
                <option key={t} value={t}>
                  {TRIGGER_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="wide">
            条件（この間だけ）
            <span className="row tight">
              <select className="input" value={condT} onChange={(e) => setCondT(e.target.value as Cond['t'])}>
                {COND_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {condLabel((needsN(t) ? { t, n: 'N' } : { t }) as Cond)}
                  </option>
                ))}
              </select>
              {needsN(condT) && (
                <select className="input num" value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="N">
                  {[0, 1, 2, 3, 4, 5].map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              )}
            </span>
          </label>
        )}
        {kind === 'bp' && (
          <>
            <label>
              対象
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value as EffectTarget)}>
                {(Object.keys(TARGET_LABEL) as EffectTarget[])
                  .filter((t) => !(nexus && t === 'self'))
                  .map((t) => (
                    <option key={t} value={t}>
                      {TARGET_LABEL[t]}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              BP
              <span className="row tight">
                <button className={`btn sm ${sign > 0 ? 'up' : 'down'}`} onClick={() => setSign(sign > 0 ? -1 : 1)}>
                  {sign > 0 ? '＋' : '−'}
                </button>
                <input
                  className="input num"
                  inputMode="numeric"
                  value={value}
                  onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))}
                />
              </span>
            </label>
          </>
        )}
      </div>
      {kind === 'trigger' && (
        <label className="row check">
          <input type="checkbox" checked={once} onChange={(e) => setOnce(e.target.checked)} />
          【1ターンに1回】<span className="muted small">（使ったら「使用済み」になり、次のターンに戻ります）</span>
        </label>
      )}
      {kind === 'trigger' && (
        <label className="row check">
          <input type="checkbox" checked={onceB} onChange={(e) => setOnceB(e.target.checked)} />
          【1バトルに1回】<span className="muted small">（バトルが変われば、また使えます）</span>
        </label>
      )}
      {kind !== 'bp' && (
        <input
          className="input"
          maxLength={40}
          placeholder={kind === 'note' ? '例 軽減+1／シンボル+1／ブロックされない' : '短いメモ（省略可） 例 1枚ドロー／BP3000以下を破壊'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <button className="btn primary" onClick={add}>
        効果を追加
      </button>
    </div>
  )
}

/** 登録した効果の1行。値・条件の数・Lv・1ターンに1回・メモをその場で変えられる */
function EffectRow({
  effect: e,
  active,
  onChange,
  onDelete,
}: {
  effect: CardEffect
  active: boolean
  onChange: (e: CardEffect) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(e.kind === 'bp' ? '' : e.text)
  const cond = e.kind === 'trigger' ? undefined : e.cond
  const condN = cond && 'n' in cond ? cond.n : undefined
  const step = (d: number) => {
    if (e.kind !== 'bp') return
    const v = e.value + d
    if (v !== 0) onChange({ ...e, value: v })
  }
  const stepN = (d: number) => {
    if (!cond || condN === undefined) return
    onChange({ ...e, cond: { ...cond, n: Math.max(0, Math.min(9, condN + d)) } } as CardEffect)
  }
  const commit = () => {
    setEditing(false)
    if (e.kind !== 'bp' && draft.trim() && draft.trim() !== e.text) onChange({ ...e, text: draft.trim().slice(0, 40) })
  }
  return (
    <li className={`eff-row ${active && e.kind !== 'trigger' ? 'on' : ''}`}>
      <div className="eff-main">
        <span className="eff-state">{e.kind === 'trigger' ? '🔔' : active ? '有効' : '—'}</span>
        {editing ? (
          <input
            className="input"
            autoFocus
            value={draft}
            maxLength={40}
            onChange={(x) => setDraft(x.target.value)}
            onBlur={commit}
            onKeyDown={(x) => x.key === 'Enter' && commit()}
            aria-label="効果の内容"
          />
        ) : (
          <span className="eff-label">{effectLabel(e)}</span>
        )}
        <button className="btn ghost sm" onClick={onDelete}>
          削除
        </button>
      </div>
      <div className="eff-tune">
        <button className="btn sm" onClick={() => onChange({ ...e, minLv: e.minLv >= 5 ? 1 : e.minLv + 1 })} aria-label="発揮するLvを変える">
          {e.minLv === 1 ? '全Lv' : `Lv${e.minLv}〜`}
        </button>
        {e.kind === 'bp' && (
          <span className="tune">
            <button className="btn sm" onClick={() => step(-1000)} aria-label="BPを1000下げる">
              −
            </button>
            <b className={e.value >= 0 ? 'up' : 'down'}>{e.value > 0 ? `+${e.value}` : e.value}</b>
            <button className="btn sm" onClick={() => step(1000)} aria-label="BPを1000上げる">
              ＋
            </button>
          </span>
        )}
        {condN !== undefined && (
          <span className="tune">
            <span className="muted small">条件の数</span>
            <button className="btn sm" onClick={() => stepN(-1)} aria-label="条件の数を減らす">
              −
            </button>
            <b>{condN}</b>
            <button className="btn sm" onClick={() => stepN(1)} aria-label="条件の数を増やす">
              ＋
            </button>
          </span>
        )}
        {e.kind === 'trigger' && (
          <button className={`btn sm ${e.once ? 'on' : ''}`} onClick={() => onChange({ ...e, once: !e.once || undefined })}>
            1ターンに1回{e.once ? '✓' : ''}
          </button>
        )}
        {e.kind === 'trigger' && (
          <button className={`btn sm ${e.oncePerBattle ? 'on' : ''}`} onClick={() => onChange({ ...e, oncePerBattle: !e.oncePerBattle || undefined })}>
            1バトルに1回{e.oncePerBattle ? '✓' : ''}
          </button>
        )}
        {e.kind !== 'bp' && !editing && (
          <button className="btn sm" onClick={() => (setDraft(e.text), setEditing(true))}>
            内容を書く
          </button>
        )}
      </div>
    </li>
  )
}
