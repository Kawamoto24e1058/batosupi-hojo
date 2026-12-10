import { useState } from 'react'
import type { CardDef } from '../game/cards'
import type { SavedCard } from '../store'
import { Sheet } from './Sheet'

const BP_PRESETS = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000]

/** 召喚・配置。BPボタン（またはマイカード）を押した時点で場に出す（名前は省略可、あとで変更できる） */
export function AddSpiritSheet({
  title,
  defaultName,
  coreEnabled,
  reserve,
  flip,
  myCards,
  onAdd,
  onDeleteCard,
  onClose,
}: {
  title: string
  defaultName: string
  coreEnabled: boolean
  reserve: number
  flip: boolean
  myCards: SavedCard[]
  onAdd: (name: string, baseBP: number, cores: number, card?: CardDef) => void
  onDeleteCard: (id: string) => void
  onClose: () => void
}) {
  const [kind, setKind] = useState<'spirit' | 'nexus'>('spirit')
  const [name, setName] = useState('')
  const [bp, setBp] = useState('')
  const [cores, setCores] = useState(Math.min(1, reserve))
  const [manage, setManage] = useState(false)

  const add = (v: number, card?: CardDef, n?: string) => {
    onAdd(n ?? (name.trim() || (kind === 'nexus' ? 'ネクサス' : defaultName)), v, coreEnabled ? cores : 0, card)
    onClose()
  }

  return (
    <Sheet title={title} onClose={onClose} flip={flip}>
      {coreEnabled && (
        <section>
          <h3>置くコア（リザーブ {reserve} から）</h3>
          <div className="row center">
            <button className="btn round" disabled={cores <= 0} onClick={() => setCores((c) => c - 1)} aria-label="コアを減らす">
              −
            </button>
            <span className="core-big">● {cores}</span>
            <button className="btn round" disabled={cores >= reserve} onClick={() => setCores((c) => c + 1)} aria-label="コアを増やす">
              ＋
            </button>
          </div>
        </section>
      )}

      {myCards.length > 0 && (
        <section>
          <h3 className="row spread">
            マイカード
            <button className="btn ghost sm" onClick={() => setManage(!manage)}>
              {manage ? '完了' : '整理'}
            </button>
          </h3>
          <div className="presets my-cards">
            {myCards.map((c) => (
              <span key={c.id} className="my-card">
                <button className="btn" onClick={() => !manage && add(c.baseBP, c.def, c.name)} disabled={manage}>
                  <b>{c.name}</b>
                  <small>{c.def.kind === 'nexus' ? 'ネクサス' : c.def.lvBPs?.length ? `Lv1 ${c.def.lvBPs[0]}` : c.baseBP}</small>
                </button>
                {manage && (
                  <button className="btn sm danger" onClick={() => onDeleteCard(c.id)} aria-label={`${c.name}を削除`}>
                    ✕
                  </button>
                )}
              </span>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="seg">
          {(['spirit', 'nexus'] as const).map((k) => (
            <button key={k} className={`btn seg-item ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
              {k === 'spirit' ? 'スピリットを召喚' : 'ネクサスを配置'}
            </button>
          ))}
        </div>
      </section>

      {kind === 'spirit' ? (
        <section>
          <h3>基本BPを押すと召喚</h3>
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
      ) : (
        <section>
          <button className="btn primary big" onClick={() => add(0, { kind: 'nexus' })}>
            ネクサスを配置
          </button>
          <p className="muted small">配置したあと長押しで Lv や効果（例：ライフ2以下で軽減+1）を設定できます。</p>
        </section>
      )}
      <section>
        <h3>名前（省略可）</h3>
        <input
          className="input"
          placeholder={kind === 'nexus' ? 'ネクサス' : defaultName}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </section>
    </Sheet>
  )
}
