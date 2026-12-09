import { useState } from 'react'
import { SIDE_LABEL, type Side } from '../game/model'
import { Sheet } from './Sheet'

const BP_PRESETS = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 10000, 12000]

export function AddSpiritSheet({
  side,
  defaultName,
  coreEnabled,
  reserve,
  flip,
  onAdd,
  onClose,
}: {
  side: Side
  defaultName: string
  coreEnabled: boolean
  reserve: number
  flip: boolean
  onAdd: (name: string, baseBP: number, cores: number) => void
  onClose: () => void
}) {
  const [name, setName] = useState(defaultName)
  const [bp, setBp] = useState('')
  const [cores, setCores] = useState(Math.min(1, reserve))
  const bpNum = Number(bp)
  const valid = bp !== '' && Number.isFinite(bpNum)

  return (
    <Sheet title={`${SIDE_LABEL[side]}のスピリットを追加`} onClose={onClose} flip={flip}>
      <section>
        <h3>名前</h3>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </section>
      <section>
        <h3>基本BP</h3>
        <div className="presets">
          {BP_PRESETS.map((v) => (
            <button key={v} className={`btn ${bpNum === v ? 'on' : ''}`} onClick={() => setBp(String(v))}>
              {v}
            </button>
          ))}
        </div>
        <input
          className="input num"
          inputMode="numeric"
          placeholder="直接入力"
          value={bp}
          onChange={(e) => setBp(e.target.value.replace(/[^\d]/g, ''))}
        />
      </section>
      {coreEnabled && (
        <section>
          <h3>置くコア（リザーブ {reserve} から）</h3>
          <div className="row center">
            <button className="btn round" disabled={cores <= 0} onClick={() => setCores((c) => c - 1)}>
              −
            </button>
            <span className="core-big">● {cores}</span>
            <button className="btn round" disabled={cores >= reserve} onClick={() => setCores((c) => c + 1)}>
              ＋
            </button>
          </div>
        </section>
      )}
      <button
        className="btn primary wide"
        disabled={!valid}
        onClick={() => {
          onAdd(name.trim() || defaultName, bpNum, coreEnabled ? cores : 0)
          onClose()
        }}
      >
        追加する
      </button>
    </Sheet>
  )
}
