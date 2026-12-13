import { useState } from 'react'
import { quickLabel, type SummonSpec } from '../game/summon'
import type { SavedCard } from '../store'
import { Sheet } from './Sheet'
import { ColorChips } from './ColorChips'
import type { CardColor } from '../game/cards'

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
 * 召喚・配置。コスト→（コア）→BP の順に押し、BPを押した時点で場に出す。
 * コストはリザーブからトラッシュへ、コアはリザーブからカードへ同時に移す。
 */
export function AddSpiritSheet({
  title,
  nexus,
  coreEnabled,
  reserve,
  flip,
  myCards,
  onAdd,
  onDeleteCard,
  onClose,
}: {
  title: string
  nexus: boolean
  coreEnabled: boolean
  reserve: number
  flip: boolean
  myCards: SavedCard[]
  onAdd: (spec: SummonSpec) => void
  onDeleteCard: (id: string) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [bp, setBp] = useState('')
  const [cost, setCost] = useState(0)
  const [cores, setCores] = useState(nexus ? 0 : Math.min(1, reserve))
  const [manage, setManage] = useState(false)
  const [color, setColor] = useState<CardColor | undefined>(undefined)
  const q = name.trim()
  const all = myCards.filter((c) => (c.def.kind === 'nexus') === nexus)
  // 名前を入れると、覚えているカードをしぼり込む
  const cards = q ? all.filter((c) => c.name.includes(q)) : all
  // 同じ名前を覚えていれば、その設定（Lv・効果・色）を引き継ぐ
  const known = q ? all.find((c) => c.name === q) : undefined

  const add = (baseBP: number) => {
    const base = known ? { ...known.def } : nexus ? { kind: 'nexus' as const } : undefined
    onAdd({
      name: q || (nexus ? 'ネクサス' : undefined),
      baseBP,
      cost: coreEnabled ? cost : 0,
      cores: coreEnabled ? cores : 0,
      card: base || color ? { ...base, ...(color ? { color } : {}) } : undefined,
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
          onChange={(e) => setName(e.target.value)}
          aria-label="名前"
        />
        {known && <p className="learn-note">✓ 覚えている「{known.name}」の設定（Lv・効果・色など）で出します</p>}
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
              const q = quickLabel(spec)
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

      <section className="compact">
        <h3>
          色 <span className="muted small">（任意・カードの枠の色）</span>
        </h3>
        <ColorChips value={color} onPick={setColor} />
      </section>

      {coreEnabled && (
        <>
          <section className="compact">
            <h3>
              ① コスト（軽減後）<span className="muted small"> リザーブ {reserve}</span>
            </h3>
            <Chips label="コスト" values={COSTS} value={cost} max={reserve} onPick={(n) => (setCost(n), setCores((c) => Math.min(c, reserve - n)))} />
          </section>
          <section className="compact">
            <h3>② 置くコア</h3>
            <Chips label="置くコア" values={CORES} value={cores} max={reserve - cost} onPick={setCores} />
          </section>
        </>
      )}

      {nexus ? (
        <section>
          <button className="btn primary big wide" onClick={() => add(0)}>
            {coreEnabled ? '③ ' : ''}ネクサスを配置
          </button>
        </section>
      ) : (
        <section>
          <h3>{coreEnabled ? '③ ' : ''}BPを押すと召喚</h3>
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

      <p className="muted small">コストはリザーブからトラッシュへ、コアはリザーブからカードへ移します。次からはフィールドの「すぐ出す」から1タップで出せます。</p>
    </Sheet>
  )
}
