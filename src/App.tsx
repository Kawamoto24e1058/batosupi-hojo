import { useState } from 'react'
import { AddSpiritSheet } from './components/AddSpiritSheet'
import { LogSheet } from './components/LogSheet'
import { Mat } from './components/Mat'
import { SettingsSheet } from './components/SettingsSheet'
import { SetupScreen } from './components/SetupScreen'
import { SpiritSheet } from './components/SpiritSheet'
import { Toolbar } from './components/Toolbar'
import { turnPlayerOf, type Side } from './game/model'
import { useMediaQuery, useWakeLock } from './hooks'
import { newId, useStore } from './store'

type Panel =
  | { kind: 'spirit'; side: Side; id: string }
  | { kind: 'add'; side: Side }
  | { kind: 'log' }
  | { kind: 'settings' }
  | null

export default function App() {
  const store = useStore()
  const { game, match, prefs, dispatch } = store
  const [panel, setPanel] = useState<Panel>(null)
  const wide = useMediaQuery('(min-width: 600px) and (min-height: 600px)')
  useWakeLock(!!game)

  if (!game || !match) return <SetupScreen onStart={store.startMatch} />

  const shared = prefs.layout === 'shared' || (prefs.layout === 'auto' && wide)
  const tp = turnPlayerOf(game.setup, game.turn)
  const { coreEnabled } = game.setup
  const flipFor = (side: Side) => shared && side === 'opp'

  const mat = (side: Side) => (
    <Mat
      game={game}
      side={side}
      flip={flipFor(side)}
      // 自分側のみモードでは相手ターンも自分の画面で進める
      controls={!shared || tp === side}
      dispatch={dispatch}
      onOpenSpirit={(id) => setPanel({ kind: 'spirit', side, id })}
      onAdd={() => setPanel({ kind: 'add', side })}
    />
  )

  const openSpirit = panel?.kind === 'spirit' ? game.players[panel.side].spirits.find((s) => s.id === panel.id) : undefined

  return (
    <div className={`board ${shared ? 'shared' : 'single'}`}>
      {!shared && (
        <Toolbar
          game={game}
          showOpp
          canUndo={store.canUndo}
          canRedo={store.canRedo}
          dispatch={dispatch}
          onUndo={store.undo}
          onRedo={store.redo}
          onLog={() => setPanel({ kind: 'log' })}
          onSettings={() => setPanel({ kind: 'settings' })}
        />
      )}
      {shared && mat('opp')}
      {shared && (
        <Toolbar
          game={game}
          showOpp={false}
          canUndo={store.canUndo}
          canRedo={store.canRedo}
          dispatch={dispatch}
          onUndo={store.undo}
          onRedo={store.redo}
          onLog={() => setPanel({ kind: 'log' })}
          onSettings={() => setPanel({ kind: 'settings' })}
        />
      )}
      {mat('me')}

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
          side={panel.side}
          defaultName={`スピリット${game.players[panel.side].spirits.length + 1}`}
          coreEnabled={coreEnabled}
          reserve={game.players[panel.side].reserve}
          flip={flipFor(panel.side)}
          onAdd={(name, baseBP, cores) => dispatch({ type: 'addSpirit', side: panel.side, id: newId(), name, baseBP, cores })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'log' && (
        <LogSheet log={store.fullLog} cursor={match.cursor} onJump={store.setCursor} onClose={() => setPanel(null)} />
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
    </div>
  )
}
