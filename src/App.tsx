import { useEffect, useMemo, useState } from 'react'
import { AddSpiritSheet } from './components/AddSpiritSheet'
import { BattleBar } from './components/BattleBar'
import { CoreDragProvider } from './components/CoreDrag'
import { GuideSheet } from './components/GuideSheet'
import { LogSheet } from './components/LogSheet'
import { MemoSheet } from './components/MemoSheet'
import { MagicSheet } from './components/MagicSheet'
import { MyCardsTransfer } from './components/MyCardsTransfer'
import { EffectSheet } from './components/EffectSheet'
import { TodoTray } from './components/TodoTray'
import { Mat } from './components/Mat'
import { RoomSheet } from './components/RoomSheet'
import { SettingsSheet } from './components/SettingsSheet'
import { SetupScreen } from './components/SetupScreen'
import { SpiritSheet } from './components/SpiritSheet'
import { LvSheet } from './components/LvSheet'
import { Toolbar, type HistoryInfo } from './components/Toolbar'
import { cardKey, costCalc, evaluate } from './game/cards'
import { quickLabel, recentSummons, type QuickSummon, type SummonSpec } from './game/summon'
import { nameOf, other, turnPlayerOf, type Expiry, type Side } from './game/model'
import { useMediaQuery, useWakeLock } from './hooks'
import { normalizeCode } from './sync/client'
import { newId, useStore } from './store'
import { learnCards, learnMagic, mergeCards } from './game/learn'

type Panel =
  | { kind: 'spirit'; side: Side; id: string }
  | { kind: 'lv'; side: Side; id: string; lv: number }
  | { kind: 'add'; side: Side; nexus: boolean }
  | { kind: 'log' }
  | { kind: 'settings' }
  | { kind: 'room'; code?: string }
  | { kind: 'guide' }
  | { kind: 'memo'; side: Side }
  | { kind: 'magic'; side: Side }
  | { kind: 'effect'; side: Side; source: string }
  | null

type View = 'shared' | 'display' | 'single'

/** URL の ?room=XXXX（共有リンクから開いたとき） */
function roomFromUrl() {
  const c = new URLSearchParams(location.search).get('room')
  return c ? normalizeCode(c) : null
}

const URL_ROOM = roomFromUrl()

const EXPIRY_CYCLE: Expiry[] = ['turnEnd', 'battle', 'oppTurnEnd', 'permanent']

export default function App() {
  const store = useStore()
  const { game, match, prefs, room, dispatch } = store
  // 共有リンク（?room=XXXX）から開いたら最初に参加画面を出す
  const [panel, setPanel] = useState<Panel>(() => (URL_ROOM && room?.code !== URL_ROOM ? { kind: 'room', code: URL_ROOM } : null))
  const [sel, setSel] = useState<{ side: Side; id: string } | null>(null)
  const [moving, setMoving] = useState(false)
  const wide = useMediaQuery('(min-width: 600px) and (min-height: 600px)')
  // 指で操作する画面（タブレット）だけ向かい合わせ表示にする。PC は両方を同じ向きで表示
  const touch = useMediaQuery('(pointer: coarse)')
  useWakeLock(!!game)
  // 画面の明るさ：auto は端末の設定（prefers-color-scheme）に任せる
  const theme = prefs.theme ?? 'auto'
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'auto') delete root.dataset.theme
    else root.dataset.theme = theme
  }, [theme])
  const evals = useMemo(() => (game ? evaluate(game) : new Map()), [game])
  // 初めて対戦画面を開いたら操作ガイドを出す
  const showGuide = !!game && !prefs.guideSeen && prefs.controls === 'gesture' && !panel

  // 名前を付けて設定したカードを、マイカードに自動で覚える（自分側のカードだけ）
  const ownSide: Side = room?.seat === 'opp' ? 'opp' : 'me'
  const ownSpirits = game?.players[ownSide].spirits
  useEffect(() => {
    if (!ownSpirits) return
    const next = learnCards(prefs.myCards, ownSpirits, newId)
    if (next) store.setPrefs({ myCards: next })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownSpirits])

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
        <SetupScreen
          coreDefault={prefs.lastCore}
          deckDefault={prefs.lastDeckColor}
          roomCode={room?.code}
          onStart={(s0, usage, deckColor) => {
            // デッキの色はこの端末の持ち主の席に入れる
            const s = deckColor ? { ...s0, deckColors: { [room?.seat === 'opp' ? 'opp' : 'me']: deckColor } } : s0
            // 自分だけ＝自分側のみ表示、1台を2人で＝上下共有。ルームは端末の役割で決まる
            store.setPrefs({ lastCore: s.coreEnabled, lastDeckColor: deckColor, ...(usage === 'solo' ? { layout: 'single' as const } : usage === 'shared' ? { layout: 'shared' as const } : {}) })
            store.startMatch(s)
            // 最初のメインステップまで自動で進める（ステップは基本的に操作から自動で進む）
            store.dispatch({ type: 'nextStep', until: 'main' })
          }}
          onRoom={() => {
            // ルームでは画面幅と端末の役割で表示を決める
            if (prefs.layout === 'single') store.setPrefs({ layout: 'auto' })
            setPanel({ kind: 'room' })
          }}
        />
        <details className="setup-cards">
          <summary>マイカード（{prefs.myCards.length}件）を別の端末とやりとり</summary>
          <MyCardsTransfer cards={prefs.myCards} onImport={(cards) => store.setPrefs({ myCards: mergeCards(prefs.myCards, cards) })} />
        </details>
      {roomPanel}
      </>
    )
  }

  // ---- 表示モード ----
  const seat = room?.seat
  let view: View
  if (seat === 'me' || seat === 'opp') view = 'single'
  // 「両方を表示」の端末では、自分だけ用の「自分側のみ」設定より役割を優先する
  else if (prefs.layout === 'auto' || (seat === 'both' && prefs.layout === 'single')) view = wide ? (seat !== 'both' && touch ? 'shared' : 'display') : 'single'
  else view = prefs.layout
  const own: Side = seat === 'opp' ? 'opp' : 'me'

  const tp = turnPlayerOf(game.setup, game.turn)
  const { coreEnabled } = game.setup
  const flipFor = (side: Side) => view === 'shared' && side === 'opp'

  // ---- 戻る／進むバー ----
  const cursor = match.cursor
  const lastEv = cursor > 0 ? match.events[cursor - 1] : undefined
  const hist: HistoryInfo = {
    last: cursor > 0 ? store.fullLog[cursor - 1] : undefined,
    next: cursor < store.fullLog.length ? store.fullLog[cursor] : undefined,
  }
  if (lastEv && (lastEv.type === 'addMod' || lastEv.type === 'setModExpiry')) {
    const mod = game.players[lastEv.side].spirits.find((x) => x.id === lastEv.id)?.mods.find((m) => m.id === lastEv.modId)
    if (mod) {
      hist.modExpiry = {
        expiry: mod.expiry,
        onCycle: () =>
          dispatch({
            type: 'setModExpiry',
            side: lastEv.side,
            id: lastEv.id,
            modId: mod.id,
            expiry: EXPIRY_CYCLE[(EXPIRY_CYCLE.indexOf(mod.expiry) + 1) % EXPIRY_CYCLE.length],
          }),
      }
    }
  }

  const summon = (side: Side, spec: SummonSpec) => {
    const id = newId()
    const name = spec.name ?? `スピリット${game.players[side].spirits.length + 1}`
    // 軽減はいまのフィールドのシンボルから自動で計算する（11-1-1-3）
    const pay = costCalc(game, side, spec.cost, spec.card?.reduce, spec.extra).pay
    const card = spec.cost > 0 ? { ...spec.card, cost: spec.cost } : spec.card
    dispatch({ type: 'addSpirit', side, id, name, baseBP: spec.baseBP, cores: spec.cores, cost: pay, card })
    // 召喚直後にそのまま修整やコア操作ができるよう選択しておく（パネル操作のとき）
    if (prefs.controls === 'dock') select(side, id)
  }
  const myQuick: QuickSummon[] = prefs.myCards.map((c) => {
    const spec: SummonSpec = {
      name: c.name,
      baseBP: c.baseBP,
      cost: c.def.cost ?? 0,
      cores: c.def.lvCosts?.[0] ?? (c.def.kind === 'nexus' ? 0 : 1),
      card: c.def,
    }
    return { key: `my${c.id}`, ...quickLabel(spec), spec }
  })
  const quickFor = (side: Side) => {
    const recent = recentSummons(match.events.slice(0, match.cursor), side, 4).filter(
      (r) => !myQuick.some((m) => m.label === r.label),
    )
    // ボタンには、いまのフィールドで払うコスト（軽減後）を出す
    return [...recent, ...myQuick].slice(0, 6).map((q) => ({
      ...q,
      ...quickLabel(q.spec, coreEnabled ? costCalc(game, side, q.spec.cost, q.spec.card?.reduce).pay : undefined, coreEnabled),
    }))
  }

  const mat = (side: Side) => (
    <Mat
      key={side}
      game={game}
      evals={evals}
      mode={prefs.controls}
      bpPick={prefs.bpInput === 'pick'}
      quick={quickFor(side)}
      onQuick={(spec) => summon(side, spec)}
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
      onLvAsk={(id, lv) => setPanel({ kind: 'lv', side, id, lv })}
      onAdd={(nexus) => setPanel({ kind: 'add', side, nexus })}
      onMemo={() => setPanel({ kind: 'memo', side })}
      onMagic={() => setPanel({ kind: 'magic', side })}
    />
  )

  const toolbar = (otherSide?: Side) => (
    <Toolbar
      game={game}
      otherSide={otherSide}
      canUndo={store.canUndo}
      canRedo={store.canRedo}
      history={hist}
      inRoom={!!room}
      status={store.status}
      dispatch={dispatch}
      onUndo={store.undo}
      onRedo={store.redo}
      onLog={() => setPanel({ kind: 'log' })}
      onRoom={() => setPanel({ kind: 'room' })}
      onHelp={() => setPanel({ kind: 'guide' })}
      onSettings={() => setPanel({ kind: 'settings' })}
    />
  )

  const openSpirit = panel?.kind === 'spirit' ? game.players[panel.side].spirits.find((s) => s.id === panel.id) : undefined
  const lvSpirit = panel?.kind === 'lv' ? game.players[panel.side].spirits.find((s) => s.id === panel.id) : undefined

  const battle = (
    <>
      <BattleBar game={game} evals={evals} dispatch={dispatch} onMagic={(side) => setPanel({ kind: 'magic', side })} />
      <TodoTray game={game} dispatch={dispatch} onApply={(source) => setPanel({ kind: 'effect', side: tp, source })} />
    </>
  )

  return (
    <CoreDragProvider dispatch={dispatch}>
    <div className={`board ${view}`}>
      {view === 'single' ? (
        <>
          {toolbar(other(own))}
          {battle}
          {mat(own)}
        </>
      ) : (
        <>
          {mat('opp')}
          {toolbar()}
          {battle}
          {mat('me')}
        </>
      )}

      {panel?.kind === 'lv' && lvSpirit && (
        <LvSheet side={panel.side} spirit={lvSpirit} lv={panel.lv} flip={flipFor(panel.side)} dispatch={dispatch} onClose={() => setPanel(null)} />
      )}
      {panel?.kind === 'spirit' && openSpirit && (
        <SpiritSheet
          key={openSpirit.id}
          side={panel.side}
          spirit={openSpirit}
          ev={evals.get(cardKey(panel.side, openSpirit.id))!}
          learns={panel.side === ownSide}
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
          key={panel.nexus ? 'nexus' : 'spirit'}
          game={game}
          side={panel.side}
          nexus={panel.nexus}
          title={`${nameOf(game.setup, panel.side)}の${panel.nexus ? 'ネクサスを配置' : 'スピリットを召喚'}`}
          myCards={prefs.myCards}
          onDeleteCard={(cid) => store.setPrefs({ myCards: prefs.myCards.filter((c) => c.id !== cid) })}
          onColor={(id, color) => dispatch({ type: 'configCard', side: panel.side, id, def: { color } })}
          coreEnabled={coreEnabled}
          reserve={game.players[panel.side].reserve}
          flip={flipFor(panel.side)}
          onAdd={(spec) => summon(panel.side, spec)}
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
          theme={prefs.theme ?? 'auto'}
          onTheme={(theme) => store.setPrefs({ theme })}
          layout={prefs.layout}
          onLayout={(layout) => store.setPrefs({ layout })}
          controls={prefs.controls}
          onControls={(controls) => store.setPrefs({ controls })}
          bpInput={prefs.bpInput}
          onBPInput={(bpInput) => store.setPrefs({ bpInput })}
          onSetup={store.updateSetup}
          myCards={prefs.myCards}
          onImportCards={(cards) => store.setPrefs({ myCards: mergeCards(prefs.myCards, cards) })}
          onNewMatch={() => {
            store.endMatch()
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {(panel?.kind === 'guide' || showGuide) && (
        <GuideSheet
          onClose={() => {
            store.setPrefs({ guideSeen: true })
            setPanel(null)
          }}
        />
      )}
      {panel?.kind === 'magic' && (
        <MagicSheet
          game={game}
          evals={evals}
          events={match.events.slice(0, match.cursor)}
          side={panel.side}
          flip={flipFor(panel.side)}
          myMagics={prefs.myMagics}
          ownSide={ownSide}
          onLearn={(m) => {
            const next = learnMagic(prefs.myMagics, m, newId)
            if (next) store.setPrefs({ myMagics: next })
          }}
          dispatch={dispatch}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'effect' && (
        <EffectSheet game={game} evals={evals} source={panel.source} side={panel.side} flip={flipFor(panel.side)} dispatch={dispatch} onClose={() => setPanel(null)} />
      )}
      {panel?.kind === 'memo' && <MemoSheet game={game} side={panel.side} dispatch={dispatch} onClose={() => setPanel(null)} />}
      {roomPanel}
    </div>
    </CoreDragProvider>
  )
}
