import { useState } from 'react'
import { nameOf, type Setup } from '../game/model'
import type { ConnStatus } from '../sync/client'
import { normalizeCode } from '../sync/client'
import type { RoomInfo, Seat } from '../store'
import { Sheet } from './Sheet'

const STATUS_LABEL: Record<ConnStatus, string> = {
  connecting: '接続中…',
  online: '接続済み',
  offline: '未接続（再接続を試みています）',
}

function SeatPicker({ setup, seat, onChange }: { setup: Setup | null; seat: Seat; onChange: (s: Seat) => void }) {
  const n = (s: 'me' | 'opp') => (setup ? nameOf(setup, s) : s === 'me' ? 'プレイヤー1' : 'プレイヤー2')
  const items: { id: Seat; label: string; hint: string }[] = [
    { id: 'me', label: `${n('me')}の端末`, hint: '自分のフィールドだけ大きく表示' },
    { id: 'opp', label: `${n('opp')}の端末`, hint: '自分のフィールドだけ大きく表示' },
    { id: 'both', label: '両方を表示', hint: 'PC・モニター・タブレット向け' },
  ]
  return (
    <div className="seat-list">
      {items.map((it) => (
        <button key={it.id} className={`btn seat ${seat === it.id ? 'on' : ''}`} onClick={() => onChange(it.id)}>
          <b>{it.label}</b>
          <small>{it.hint}</small>
        </button>
      ))}
    </div>
  )
}

export function RoomSheet({
  setup,
  room,
  status,
  peers,
  initialCode,
  onCreate,
  onJoin,
  onLeave,
  onSeat,
  onClose,
}: {
  setup: Setup | null
  room: RoomInfo | null
  status: ConnStatus
  peers: number
  initialCode?: string
  onCreate: (seat: Seat) => void
  onJoin: (code: string, seat: Seat) => void
  onLeave: () => void
  onSeat: (s: Seat) => void
  onClose: () => void
}) {
  const [seat, setSeat] = useState<Seat>(initialCode ? 'opp' : 'me')
  const [code, setCode] = useState(initialCode ?? '')
  const [copied, setCopied] = useState(false)

  if (room) {
    const url = `${location.origin}${location.pathname}?room=${room.code}`
    const share = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'BPトラッカーのルーム', url })
        else {
          await navigator.clipboard.writeText(url)
          setCopied(true)
        }
      } catch {
        // 共有のキャンセル等
      }
    }
    return (
      <Sheet title="端末をつなぐ" onClose={onClose}>
        <section>
          <h3>ルームコード</h3>
          <div className="room-code">{room.code}</div>
          <p className={`muted small status-${status}`}>
            {STATUS_LABEL[status]}
            {status === 'online' && `（このルームに ${peers} 台）`}
          </p>
          <div className="row">
            <button className="btn primary" onClick={share}>
              {copied ? 'URLをコピーしました' : '参加用URLを共有'}
            </button>
          </div>
          <p className="muted small">ほかの端末で同じURLを開くか、「コードで参加」にこのコードを入れてください。</p>
        </section>
        <section>
          <h3>この端末の役割</h3>
          <SeatPicker setup={setup} seat={room.seat} onChange={onSeat} />
        </section>
        <section>
          <button className="btn danger" onClick={onLeave}>
            ルームを抜ける（この端末だけで続ける）
          </button>
        </section>
      </Sheet>
    )
  }

  const c = normalizeCode(code)
  return (
    <Sheet title="端末をつなぐ" onClose={onClose}>
      <p className="muted small">
        スマホで自分のフィールドを操作し、PCや大きい画面で両方を表示できます。どの端末から操作しても全員の画面に反映されます（インターネット接続が必要）。
      </p>
      <section>
        <h3>この端末の役割</h3>
        <SeatPicker setup={setup} seat={seat} onChange={setSeat} />
      </section>
      <section>
        <h3>コードで参加</h3>
        <div className="row">
          <input
            className="input code-input"
            placeholder="例 ABC234"
            value={code}
            autoCapitalize="characters"
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="btn primary" disabled={c.length < 4} onClick={() => onJoin(c, seat)}>
            参加
          </button>
        </div>
      </section>
      <section>
        <h3>新しくルームを作る</h3>
        <button className="btn wide" onClick={() => onCreate(seat)}>
          {setup ? '今の対戦でルームを作る' : 'ルームを作る'}
        </button>
      </section>
    </Sheet>
  )
}
