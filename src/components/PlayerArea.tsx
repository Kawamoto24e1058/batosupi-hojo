import { SIDE_LABEL, type GameEvent, type PlayerState, type Side } from '../game/model'
import { Counter } from './Counter'
import { SpiritCard } from './SpiritCard'

export function PlayerArea({
  side,
  player,
  coreEnabled,
  isTurnPlayer,
  flip,
  dispatch,
  onOpenSpirit,
  onAdd,
}: {
  side: Side
  player: PlayerState
  coreEnabled: boolean
  isTurnPlayer: boolean
  flip: boolean
  dispatch: (e: GameEvent) => void
  onOpenSpirit: (id: string) => void
  onAdd: () => void
}) {
  return (
    <section className={`player ${side} ${flip ? 'flip' : ''} ${isTurnPlayer ? 'active' : ''}`}>
      <div className="player-head">
        <span className="player-name">
          {SIDE_LABEL[side]}
          {isTurnPlayer && <span className="turn-dot">ターン中</span>}
        </span>
        <div className="counters">
          <Counter
            label="ライフ"
            tone="life"
            value={player.life}
            onMinus={() => dispatch({ type: 'life', side, delta: -1 })}
            onPlus={() => dispatch({ type: 'life', side, delta: 1 })}
          />
          {coreEnabled && (
            <>
              <Counter
                label="リザーブ"
                tone="core"
                value={player.reserve}
                onMinus={() => dispatch({ type: 'reserve', side, delta: -1 })}
                onPlus={() => dispatch({ type: 'reserve', side, delta: 1 })}
              />
              <Counter
                label="トラッシュ"
                tone="trash"
                value={player.trash}
                minusLabel="戻"
                plusLabel="払"
                onMinus={() => dispatch({ type: 'trash', side, delta: -1 })}
                onPlus={() => dispatch({ type: 'trash', side, delta: 1 })}
              />
            </>
          )}
        </div>
      </div>
      <div className="field">
        {player.spirits.map((s) => (
          <SpiritCard
            key={s.id}
            spirit={s}
            showCores={coreEnabled}
            onOpen={() => onOpenSpirit(s.id)}
            onToggleExhaust={() => dispatch({ type: 'exhaust', side, id: s.id, exhausted: !s.exhausted })}
          />
        ))}
        <button className="spirit add" onClick={onAdd} aria-label={`${SIDE_LABEL[side]}のスピリットを追加`}>
          ＋
        </button>
      </div>
    </section>
  )
}
