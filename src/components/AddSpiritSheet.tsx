import { useState } from 'react'
import { quickLabel, type SummonSpec } from '../game/summon'
import type { SavedCard } from '../store'
import { Sheet } from './Sheet'
import { ColorChips } from './ColorChips'
import { costCalc, reduceLabel, type CardColor, type CardDef, type Reduce } from '../game/cards'
import type { GameState, Side } from '../game/model'
import { CostPreview, ReduceChips } from './ReduceInput'

const BP_PRESETS = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000]
const COSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const CORES = [0, 1, 2, 3, 4, 5]

/** 数字を1タップで選ぶ横並び */
function Chips({ values, value, max, onPick, label }: { values: number[]; value: number; max?: number; onPick: (n: number) => void; label: string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {values.map((n) => (
        <button
          key={n}
          role="radio"
          aria-checked={n === value}
          className={`btn chip ${n === value ? 'on' : ''}`}
          disabled={max !== undefined && n > max}
          onClick={() => onPick(n)}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

/**
 * 召喚・配置。コスト→軽減シンボル→（コア）→BP の順に押し、BPを押した時点で場に出す。
 * 軽減はフィールドのシンボルから自動で計算し、払うコストはリザーブからトラッシュへ、コアはリザーブからカードへ同時に移す。
 */
export function AddSpiritSheet({
  game,
  side,
  title,
  nexus,
  coreEnabled,
  reserve,
  flip,
  myCards,
  onAdd,
  onDeleteCard,
  onColor,
  onClose,
}: {
  game: GameState
  side: Side
  title: string
  nexus: boolean
  coreEnabled: boolean
  reserve: number
  flip: boolean
  myCards: SavedCard[]
  onAdd: (spec: SummonSpec) => void
  onDeleteCard: (id: string) => void
  /** フィールドの色未設定のカードに色を付ける */
  onColor: (id: string, c: CardColor) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [bp, setBp] = useState('')
  const [cost, setCost] = useState(0)
  const [reduce, setReduce] = useState<Reduce | undefined>(undefined)
  const [extra, setExtra] = useState(0)
  const [cores, setCores] = useState(nexus ? 0 : Math.min(1, reserve))
  const [manage, setManage] = useState(false)
  const [color, setColor] = useState<CardColor | undefined>(undefined)
  // かんたん：Lv ごとの BP（任意）。入れるとカードの Lv を押すだけで BP が変わる
  const [lvText, setLvText] = useState('')
  const lvBPs = lvText
    .split(/[,、\s/]+/)
    .map((x) => Number(x.replace(/[^\d]/g, '')))
    .filter((n) => n > 0)
  const q = name.trim()
  const all = myCards.filter((c) => (c.def.kind === 'nexus') === nexus)
  // 名前を入れると、覚えているカードをしぼり込む
  const cards = q ? all.filter((c) => c.name.includes(q)) : all
  // 同じ名前を覚えていれば、その設定（Lv・効果・色）を引き継ぐ
  const known = q ? all.find((c) => c.name === q) : undefined
  const pay = costCalc(game, side, cost, reduce, extra).pay

  // 覚えているカードの名前になったら、コスト・軽減・コア・色を自動で入れる
  const onName = (v: string) => {
    setName(v)
    const k = all.find((c) => c.name === v.trim())
    if (!k) return
    setCost(k.def.cost ?? 0)
    setReduce(k.def.reduce ?? undefined)
    setColor(k.def.color ?? undefined)
    if (k.def.lvCosts?.[0] !== undefined) setCores(k.def.lvCosts[0])
    setLvText((k.def.lvBPs ?? []).join(', '))
  }

  const add = (baseBP: number, withLv = false) => {
    const base = known ? { ...known.def } : nexus ? { kind: 'nexus' as const } : {}
    // 色を選んでいなければ、軽減シンボルの一番多い色をカードの色にする（ほとんどのカードは自分の色で軽減する）
    const autoColor = reduce ? (Object.entries(reduce) as [CardColor, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] : undefined
    const pick = color ?? (base.color ? undefined : autoColor)
    const card: CardDef = { ...base, ...(pick ? { color: pick } : {}) }
    if (coreEnabled) {
      // 画面で変えたコスト・軽減を優先（覚えているカードの値を上書き）
      if (cost) card.cost = cost
      else delete card.cost
      if (reduce) card.reduce = reduce
      else delete card.reduce
    }
    if (withLv) card.lvBPs = lvBPs
    onAdd({
      name: q || (nexus ? 'ネクサス' : undefined),
      baseBP,
      cost: coreEnabled ? cost : 0,
      extra: coreEnabled ? extra : 0,
      cores: coreEnabled ? cores : 0,
      card: Object.keys(card).length ? card : undefined,
    })
    onClose()
  }

  return (
    <Sheet title={title} onClose={onClose} flip={flip}>
      <section className="compact">
        <input
          className="input"
          placeholder={nexus ? '名前（省略可）' : '名前（省略可・覚えたカードを検索）'}
          value={name}
          onChange={(e) => onName(e.target.value)}
          aria-label="名前"
        />
        {known && <p className="learn-note">✓ 覚えている「{known.name}」の設定（コスト・軽減・Lv・効果・色など）で出します</p>}
      </section>
      {cards.length > 0 && (
        <section>
          <h3 className="row spread">
            マイカード（押すとすぐ出す）
            <button className="btn ghost sm" onClick={() => setManage(!manage)}>
              {manage ? '完了' : '整理'}
            </button>
          </h3>
          <div className="presets my-cards">
            {cards.map((c) => {
              const spec: SummonSpec = { name: c.name, baseBP: c.baseBP, cost: c.def.cost ?? 0, cores: c.def.lvCosts?.[0] ?? (c.def.kind === 'nexus' ? 0 : 1), card: c.def }
              const q = quickLabel(spec, coreEnabled ? costCalc(game, side, spec.cost, c.def.reduce).pay : undefined, coreEnabled)
              return (
                <span key={c.id} className="my-card">
                  <button className="btn" onClick={() => (onAdd(spec), onClose())} disabled={manage}>
                    <b>{q.label}</b>
                    <small>{q.sub}</small>
                  </button>
                  {manage && (
                    <button className="btn sm danger" onClick={() => onDeleteCard(c.id)} aria-label={`${c.name}を削除`}>
                      ✕
                    </button>
                  )}
                </span>
              )
            })}
          </div>
        </section>
      )}

      {coreEnabled && (
        <>
          <section className="compact">
            <h3>
              コスト <span className="muted small">（カードに書かれた数字・リザーブ {reserve}）</span>
            </h3>
            <Chips label="コスト" values={COSTS} value={cost} onPick={setCost} />
            {/* 軽減はコストがあるときだけ聞く。軽減シンボルの色をカードの色にも使う */}
            {cost > 0 && (
              <>
                <h3 className="sub-h">
                  軽減シンボル <span className="muted small">（色を押すたびに +1・{reduce ? reduceLabel(reduce) : 'なし'}）</span>
                </h3>
                <ReduceChips value={reduce} onChange={setReduce} />
                <CostPreview game={game} side={side} cost={cost} reduce={reduce} extra={extra} onColor={onColor} />
              </>
            )}
          </section>
          <section className="compact">
            <h3>置くコア</h3>
            <Chips label="置くコア" values={CORES} value={cores} max={Math.max(0, reserve - pay)} onPick={setCores} />
          </section>
        </>
      )}

      {nexus ? (
        <section>
          <button className="btn primary big wide" onClick={() => add(0)}>
            ネクサスを配置
          </button>
        </section>
      ) : (
        <section>
          <h3>BPを押すと召喚</h3>
          <div className="presets">
            {BP_PRESETS.map((v) => (
              <button key={v} className="btn" onClick={() => add(v)}>
                {v}
              </button>
            ))}
          </div>
          <div className="row">
            <input
              className="input num"
              inputMode="numeric"
              placeholder="その他のBP"
              value={bp}
              onChange={(e) => setBp(e.target.value.replace(/[^\d]/g, ''))}
            />
            <button className="btn primary" disabled={bp === ''} onClick={() => add(Number(bp))}>
              このBPで召喚
            </button>
          </div>
        </section>
      )}

      <details className="sheet-more">
        <summary>くわしく（色{!nexus ? '・Lv ごとの BP' : ''}{coreEnabled ? '・《継召》など' : ''}）</summary>
        <section className="compact">
          <h3>
            色 <span className="muted small">{coreEnabled ? '（軽減シンボルを入れると自動で同じ色になります）' : '（枠の色だけ）'}</span>
          </h3>
          <ColorChips value={color} onPick={setColor} />
        </section>
        {!nexus && (
          <section className="compact">
            <h3>
              Lv ごとの BP <span className="muted small">（入れなくても、カードの「Lv」を押したときに聞きます）</span>
            </h3>
            <div className="row">
              <input
                className="input"
                inputMode="numeric"
                placeholder="例 3000, 5000, 8000"
                value={lvText}
                onChange={(e) => setLvText(e.target.value)}
                aria-label="LvごとのBP"
              />
              <button className="btn primary" disabled={lvBPs.length < 2} onClick={() => add(lvBPs[0], true)}>
                Lv1で召喚
              </button>
            </div>
          </section>
        )}
        {coreEnabled && (
          <section className="compact">
            <div className="row">
              <span className="muted small">その他の軽減（《継召》など）</span>
              <button className="btn chip" onClick={() => setExtra(Math.max(0, extra - 1))} disabled={!extra} aria-label="その他の軽減を減らす">−</button>
              <b>{extra}</b>
              <button className="btn chip" onClick={() => setExtra(extra + 1)} aria-label="その他の軽減を増やす">＋</button>
            </div>
          </section>
        )}
      </details>
      <p className="muted small">名前を付けたカードは自動で覚え、次からは名前を入れるか「すぐ出す」から1タップで出せます。</p>
    </Sheet>
  )
}
