import { useState } from 'react'
import { Sheet } from './Sheet'

const BP_PRESETS = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000]

/** 召喚。BPボタンを押した時点で場に出す（名前は省略可、あとで変更できる） */
export function AddSpiritSheet({
  title,
  defaultName,
  coreEnabled,
  reserve,
  flip,
  onAdd,
  onClose,
}: {
  title: string
  defaultName: string
  coreEnabled: boolean
  reserve: number
  flip: boolean
  onAdd: (name: string, baseBP: number, cores: number) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [bp, setBp] = useState('')
  const [cores, setCores] = useState(Math.min(1, reserve))

  const add = (v: number) => {
    onAdd(name.trim() || defaultName, v, coreEnabled ? cores : 0)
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
      <section>
        <h3>名前（省略可）</h3>
        <input className="input" placeholder={defaultName} value={name} onChange={(e) => setName(e.target.value)} />
      </section>
    </Sheet>
  )
}
