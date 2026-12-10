import { useEffect, useState } from 'react'
import { AddSpiritSheet } from './components/AddSpiritSheet'
import { LogSheet } from './components/LogSheet'
import { Mat } from './components/Mat'
import { RoomSheet } from './components/RoomSheet'
import { SettingsSheet } from './components/SettingsSheet'
import { SetupScreen } from './components/SetupScreen'
import { SpiritSheet } from './components/SpiritSheet'
import { Toolbar } from './components/Toolbar'
import { nameOf, other, turnPlayerOf, type Side } from './game/model'
import { useMediaQuery, useWakeLock } from './hooks'
import { normalizeCode } from './sync/client'
import { newId, useStore } from './store'

type Panel =
  | { kind: 'spirit'; side: Side; id: string }
  | { kind: 'add'; side: Side }
  | { kind: 'log' }
  | { kind: 'settings' }
  | { kind: 'room'; code?: string }
  | null

type View = 'shared' | 'display' | 'single'

/** URL の ?room=XXXX（共有リンクから開いたとき） */
function roomFromUrl() {
  const c = new URLSearchParams(location.search).get('room')
  return c ? normalizeCode(c) : null
}

const URL_ROOM = roomFromUrl()

export default function App() {
  const store = useStore()
  const { game, match, prefs, room, dispatch } = store
  // 共有リンク（?room=XXXX）から開いたら最初に参加画面を出す
  const [panel, setPanel] = useState<Panel>(() => (URL_ROOM && room?.code !== URL_ROOM ? { kind: 'room', code: URL_ROOM } : null))
  const [sel, setSel] = useState<{ side: Side; id: string } | null>(null)
  const [moving, setMoving] = useState(false)
  const wide = useMediaQuery('(min-width: 600px) and (min-height: 600px)')
  useWakeLock(!!game)

  // 共有リンクのパラメーターは一度読んだら URL から消す
  useEffect(() => {
    if (URL_ROOM) history.replaceState(null, '', location.pathname)
  }, [])

  const select = (side: Side, id: string | null) => {
    setMoving(false)
    setSel(id ? { side, id } : null)
  }

  const roomPanel = panel?.kind === 'room' && (
    <RoomSheet
      setup={match?.setup ?? null}
      room={room}
      status={store.status}
      peers={store.peers}
      initialCode={panel.code}
      onCreate={(seat) => store.createRoom(seat)}
      onJoin={(code, seat) => {
        store.joinRoom(code, seat)
        setPanel(null)
      }}
      onLeave={() => {
        store.leaveRoom()
        setPanel(null)
      }}
      onSeat={store.setSeat}
      onClose={() => setPanel(null)}
    />
  )

  if (!game || !match) {
    return (
      <>
        <SetupScreen onStart={store.startMatch} onRoom={() => setPanel({ kind: 'room' })} />
        {room && <p className="setup-room">ルーム {room.code} に参加中：だれかが対戦を開始すると全員の画面に表示されます</p>}
        {roomPanel}
      </>
    )
  }

  // ---- 表示モード ----
  const seat = room?.seat
  let view: View
  if (seat === 'me' || seat === 'opp') view = 'single'
  else if (prefs.layout === 'auto') view = wide ? (seat === 'both' ? 'display' : 'shared') : 'single'
  else view = prefs.layout
  const own: Side = seat === 'opp' ? 'opp' : 'me'

  const tp = turnPlayerOf(game.setup, game.turn)
  const { coreEnabled } = game.setup
  const flipFor = (side: Side) => view === 'shared' && side === 'opp'

  const mat = (side: Side) => (
    <Mat
      key={side}
      game={game}
      side={side}
      flip={flipFor(side)}
      // 自分側のみ表示では相手のターンも自分の画面で進める
      controls={view === 'single' || tp === side}
      selectedId={sel?.side === side ? sel.id : null}
      moving={moving && sel?.side === side}
      expiry={prefs.lastExpiry}
      setExpiry={(lastExpiry) => store.setPrefs({ lastExpiry })}
      dispatch={dispatch}
      onSelect={(id) => select(side, id)}
      onMoveStart={() => setMoving(true)}
      onDetail={(id) => setPanel({ kind: 'spirit', side, id })}
      onAdd={() => setPanel({ kind: 'add', side })}
    />
  )

  const toolbar = (otherSide?: Side) => (
    <Toolbar
      game={game}
      otherSide={otherSide}
      canUndo={store.canUndo}
      canRedo={store.canRedo}
      inRoom={!!room}
      status={store.status}
      dispatch={dispatch}
      onUndo={store.undo}
      onRedo={store.redo}
      onLog={() => setPanel({ kind: 'log' })}
      onRoom={() => setPanel({ kind: 'room' })}
      onSettings={() => setPanel({ kind: 'settings' })}
    />
  )

  const openSpirit = panel?.kind === 'spirit' ? game.players[panel.side].spirits.find((s) => s.id === panel.id) : undefined

  return (
    <div className={`board ${view}`}>
      {view === 'single' ? (
        <>
          {toolbar(other(own))}
          {mat(own)}
        </>
      ) : (
        <>
          {mat('opp')}
          {toolbar()}
          {mat('me')}
        </>
      )}

      {panel?.kind === 'spirit' && openSpirit && (
        <SpiritSheet
          key={openSpirit.id}
          side={panel.side}
          spirit={openSpirit}
          coreEnabled={coreEnabled}
          reserve={game.players[panel.side].reserve}
          expiry={prefs.lastExpiry}
          flip={flipFor(panel.side)}
          dispatch={dispatch}
          setExpiry={(lastExpiry) => store.setPrefs({ lastExpiry })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'add' && (
        <AddSpiritSheet
          title={`${nameOf(game.setup, panel.side)}のスピリットを召喚`}
          defaultName={`スピリット${game.players[panel.side].spirits.length + 1}`}
          coreEnabled={coreEnabled}
          reserve={game.players[panel.side].reserve}
          flip={flipFor(panel.side)}
          onAdd={(name, baseBP, cores) => {
            const id = newId()
            dispatch({ type: 'addSpirit', side: panel.side, id, name, baseBP, cores })
            // 召喚直後にそのまま修整やコア操作ができるよう選択しておく
            select(panel.side, id)
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'log' && (
        <LogSheet
          setup={game.setup}
          log={store.fullLog}
          cursor={match.cursor}
          onJump={store.setCursor}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'settings' && (
        <SettingsSheet
          setup={game.setup}
          layout={prefs.layout}
          onLayout={(layout) => store.setPrefs({ layout })}
          onSetup={store.updateSetup}
          onNewMatch={() => {
            store.endMatch()
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {roomPanel}
    </div>
  )
}
