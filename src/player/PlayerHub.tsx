import type { CasinoGame, Station } from './CasinoControls'
import { RoomStage } from './RoomStage'
import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react'
import type { PracticeTable } from '../cards/card'
import { subscribeTable, workshopFetch } from '../cards/practice'
import { getTwitchAuth, isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import { loadCollection, persist } from '../viewer/playerProfile'
import { BattleLog } from './BattleLog'
import { Arena, PlayerInventory } from './RaidLobby'
import { initialSlotSymbols, type SlotResult, type SlotSymbol } from './slotMachine.mjs'
import { AuctionHouse, gold, packName, type Listing, type MarketAction as Action, type ShopStock, type MerchantCard } from './MarketScenes'
import MerchantRoom from './MerchantRoom'
import './player.css'
import './rooms.css'

type Tab = 'battle' | 'inventory' | 'market' | 'shop' | 'slots'
type EconomyResult = Action & Partial<SlotResult> & { cardName?: string }
type PlayerState = PracticeTable & { marketListings?: Listing[]; economyResult?: EconomyResult; shopStock?: ShopStock; merchantCards?: MerchantCard[] }

const tabs: Record<Tab, [string, string]> = {
  battle: ['Taistelu', '⚔'], inventory: ['Varasto', '▤'], shop: ['Kauppa', '✦'],
  market: ['Huutokauppa', '⚖'], slots: ['Casino', '❖'],
}
const basePath = import.meta.env.BASE_URL
const HeroPreview = lazy(() => import('../viewer/HeroPreview3D'))
const Workshop = lazy(() => import('../viewer/Workshop'))

function activeTab(): Tab {
  const name = location.hash.slice(1)
  return Object.hasOwn(tabs, name) ? name as Tab : 'battle'
}

function goTo(tab: Tab) {
  location.hash = tab
}

function resultText(result: EconomyResult) {
  const pack = result.cardName ?? packName(result.packId) ?? 'Tuote'
  if (result.kind === 'roulette') return `Kuula osui numeroon ${result.number}. ${result.goldWon ? 'Sait 2 kultaa.' : 'Panos meni pöydälle.'}`
  if (result.kind === 'sell') return `Mirella osti kortin ${pack}. Sait ${gold(result.goldWon ?? 0)}.`
  if (result.kind === 'resale') return `${pack} lisättiin varastoosi.`
  if (result.kind === 'discount') return 'Alennus tallennettiin.'
  if (result.kind === 'shop' || result.kind === 'buy') return `${pack} lisättiin varastoosi.`
  if (result.kind === 'list') return `${pack} listattiin huutokauppaan.`
  if (result.kind === 'cancel') return `${pack} palautettiin varastoosi.`
  if (result.prize === 'gold') return `Voitit ${gold(result.goldWon ?? 0)}.`
  if (result.prize === 'equipment') return 'Voitit varustepakan.'
  if (result.prize === 'hero') return `Voitit pakan ${pack}.`
  return 'Tällä kierroksella ei tullut voittoa.'
}

export default function PlayerHub() {
  const [save, setSave] = useState(() => {
    const profile = loadCollection()
    persist(profile)
    return profile
  })
  const extension = isTwitchExtension()
  const [ready, setReady] = useState(() => !extension || !!getTwitchAuth())
  const [state, setState] = useState<PlayerState>()
  const [table, setTable] = useState<PracticeTable>()
  const [connected, setConnected] = useState(false)
  const round = table?.round
  const [arenaTab, setArenaTab] = useState<'arena' | 'hero'>('arena')
  const [auctionVisible, setAuctionVisible] = useState(false)
  const [auctionShot, setAuctionShot] = useState<'browse' | 'sell' | 'own' | 'inspect'>('browse')
  const [vaultShot, setVaultShot] = useState<'heroes' | 'gear' | 'packs'>('heroes')
  const [rouletteNumber,setRouletteNumber] = useState<number>()
  const [rolling, setRolling] = useState(false)
  const [station, setStation] = useState<Station | null>(null)
  const [casinoReady, setCasinoReady] = useState(false)
  const [tab, setTab] = useState(activeTab)
  const trading = tab === 'market' || tab === 'shop'
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState<(Action & { action: string }) | null>(null)
  const [spin, setSpin] = useState<EconomyResult>()
  const [spinning, setSpinning] = useState(false)

  useEffect(() => subscribeTwitchAuth(() => setReady(true)), [])
  useEffect(() => subscribeTable(setTable, setConnected), [])
  useEffect(() => {
    const changed = () => { setTab(activeTab()); setStation(null); setCasinoReady(false); setAuctionShot('browse'); setAuctionVisible(false); setVaultShot('heroes'); setMessage('') }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!ready) return
    const response = await workshopFetch(`?profile=${save.profile}${trading ? '&market=1' : ''}`, { signal })
    if (!response.ok) throw new Error(String(response.status))
    const data: PlayerState = await response.json()
    if (!signal?.aborted) setState(data)
  }, [ready, save.profile, trading])

  useEffect(() => {
    const controller = new AbortController()
    const update = () => void refresh(controller.signal).catch(() => {
      if (!controller.signal.aborted) setMessage('Yhteys pelaajaprofiiliin katkesi. Yritetään uudelleen.')
    })
    update()
    const timer = window.setInterval(update, tab === 'market' ? 3500 : 5000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [refresh, round?.id, round?.phase, round?.slots.length, tab])

  const inventory = state?.heroPackInventory ?? {}
  const balance = state?.gold ?? 0
  const currentRound = round ?? state?.round

  useEffect(() => {
    if (tab !== 'market') return
    const reveal = window.setTimeout(() => setAuctionVisible(true), 3900)
    return () => window.clearTimeout(reveal)
  }, [tab])

  async function send(query: string, payload: Record<string, unknown>) {
    const response = await workshopFetch(query, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, profile: save.profile }),
    })
    if (!response.ok) throw new Error(String(response.status))
    return await response.json() as PlayerState
  }

  async function trade(action: Action & { action?: string }) {
    if (busy) return
    const request = { ...action, action: action.action ?? crypto.randomUUID() }
    setBusy(true)
    const isSpin = action.kind === 'spin'
    const isRoulette = action.kind === 'roulette'
    if (isSpin) setSpinning(true)
    if (isRoulette) setRolling(true)
    try {
      const pause = (isSpin || isRoulette) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? new Promise<void>((resolve) => window.setTimeout(resolve, isRoulette ? 950 : 1250))
        : undefined
      const [next] = await Promise.all([send('?economy=1', request), pause])
      setState((previous) => ({ ...previous, ...next }))
      setRetry(null)
      window.dispatchEvent(new Event('pirstale:inventory'))
      if (next.economyResult) {
        setMessage(resultText(next.economyResult))
        if (action.kind === 'spin') setSpin(next.economyResult)
        if (action.kind === 'roulette') setRouletteNumber(next.economyResult.number)
      }
      if (trading) void refresh().catch(() => {})
    } catch (error) {
      const status = Number((error as Error).message)
      if (status >= 400 && status < 500) {
        setRetry(null)
        setMessage(status === 409 ? 'Tarkista saldo, varasto tai ilmoituksen tila.' : 'Toimintoa ei voitu tehdä.')
        if (trading) void refresh().catch(() => {})
      } else {
        setRetry(request)
        setMessage('Vastaus katkesi. Tarkista saman tapahtuman tulos uudelleen.')
      }
    } finally {
      setBusy(false)
      if (isSpin) setSpinning(false)
      if (isRoulette) setRolling(false)
    }
  }

  const blocked = busy || !state || !!retry
  const legacySymbol = spin?.prize === 'gold' || spin?.prize === 'equipment' || spin?.prize === 'hero' ? spin.prize : undefined
  const reels = spin?.symbols ?? (legacySymbol ? Array<SlotSymbol>(3).fill(legacySymbol) : initialSlotSymbols)

  const casino: CasinoGame = {
    station, select: setStation, symbols: reels, spinning, rolling, disabled: blocked || balance < 1,
    spin: () => { void trade({ kind: 'spin' }) },
    bet: color => { void trade({ kind: 'roulette', color }) },
  }

  return (
    <main className="player-hub" data-extension={extension || undefined}>
      <div className="lobby-backdrop" style={{ '--lobby-art': `url('${basePath}cards/market/raid-lobby.webp')` } as CSSProperties} aria-hidden="true">{tab === 'battle' && <RoomStage room="battle" />}</div>
      <header className="player-header">
        <div className="lobby-brand"><span className="lobby-emblem" aria-hidden="true">❖</span><h1>PIRSTALE</h1></div>
        <span className="player-gold"><span aria-hidden="true">◈</span> {gold(balance)}</span>
      </header>
      <nav className="player-tabs" aria-label="Pelaajasivu">
        {(Object.entries(tabs) as [Tab, [string, string]][]).map(([id, [label, icon]]) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => goTo(id)}>
            <span aria-hidden="true">{icon}</span>{label}
          </button>
        ))}
      </nav>
      {(message || !state) && <div className="player-feedback" role="status">{message || 'Haetaan pelaajaprofiilia.'}</div>}
      {retry && <button className="player-button lobby-retry" disabled={busy} onClick={() => void trade(retry)}>Tarkista tulos</button>}

      <div className="player-battle-layout" hidden={tab !== 'battle'}>
        <div className="battle-column">
          {tab === 'battle' && <>
            <nav className="game-subnav" aria-label="Taistelun näkymä">
              <button aria-pressed={arenaTab === 'arena'} onClick={() => setArenaTab('arena')}>Areena</button>
              <button aria-pressed={arenaTab === 'hero'} onClick={() => setArenaTab('hero')}>Hahmo 3D</button>
            </nav>
            {arenaTab === 'hero' ? <Suspense fallback={<p>Hahmo latautuu…</p>}><HeroPreview draft={save.draft} label={save.draft.hero?.name ?? 'Nyx'} /></Suspense> : <Arena round={currentRound} nextBoss={table?.nextBoss ?? state?.nextBoss} connected={connected} extension={extension} />}
            {arenaTab === 'arena' && currentRound?.phase !== 'IDLE' && currentRound && <BattleLog round={currentRound} ownSlotId={state?.ownSlotId} />}
          </>}
        </div>
        <div className="player-battle-sidebar">
          <Suspense fallback={<p className="player-panel" role="status">Korttipaja latautuu.</p>}>
            <Workshop embedded onSave={setSave} />
          </Suspense>
        </div>
      </div>
      {tab !== 'battle' && <div className="lobby-room" key={tab}>
        {(tab === 'inventory' || tab === 'market' || tab === 'slots') && <div className={tab === 'slots' ? 'hall-panorama casino-panorama' : 'hall-panorama'} style={tab === 'slots' ? undefined : { backgroundImage: `url('${basePath}cards/market/hall-${tab}.webp')` }}><RoomStage room={tab} shot={tab === 'market' ? auctionShot : tab === 'inventory' ? vaultShot : station ?? 'hall'} number={rouletteNumber} casino={tab === 'slots' ? casino : undefined}
          onReady={tab === 'slots' ? () => setCasinoReady(true) : undefined}
          onFailure={tab === 'slots' ? () => setCasinoReady(false) : undefined} onSettled={tab === 'market' ? () => setAuctionVisible(true) : undefined}/>
          <div className="hall-plaque"><h2>{tabs[tab][0]}</h2></div>
          {tab === 'slots' && <nav className="casino-access" data-scene={casinoReady} aria-label="Casinon pelit">
            {!station && <>
              <button type="button" className="player-button" onClick={() => setStation('machine')}>Hedelmäpeli</button>
              <button type="button" className="player-button" onClick={() => setStation('roulette')}>Ruletti</button>
            </>}
            {station === 'machine' && <button type="button" className="player-button" disabled={casino.disabled} onClick={casino.spin}>Pyöräytä · 1 kulta</button>}
            {station === 'roulette' && <>
              <button type="button" className="player-button" disabled={casino.disabled} onClick={() => casino.bet('red')}>Punainen · 1 kulta</button>
              <button type="button" className="player-button" disabled={casino.disabled} onClick={() => casino.bet('black')}>Musta · 1 kulta</button>
            </>}
          </nav>}
          {tab === 'slots' && station && <button type="button" className="player-button casino-return" onClick={() => setStation(null)}>← Pelisaliin</button>}
          {tab === 'slots' && station === 'machine' && casinoReady && <p className="casino-machine-price">Vedä vivusta · 1 kulta</p>}
        </div>}
        {tab === 'inventory' && <PlayerInventory table={state} save={save} section={vaultShot} onSection={setVaultShot} openWorkshop={() => goTo('battle')} />}
        {tab === 'shop' && <MerchantRoom stock={state?.shopStock} balance={balance} blocked={blocked} trade={trade} inventory={inventory} packs={state?.packs ?? 0}
          cards={state?.merchantCards ?? []} gearStock={state?.gearStock ?? {}} heroes={state?.heroes} active={state?.ownDraft?.hero?.id} />}
        {tab === 'market' && <div className="auction-menu-reveal" data-open={auctionVisible} inert={!auctionVisible}><AuctionHouse onView={setAuctionShot} listings={state?.marketListings ?? []} heroes={state?.heroes} inventory={inventory} packs={state?.packs ?? 0}
          active={state?.ownDraft?.hero?.id} balance={balance} blocked={blocked} trade={trade} /></div>}

      </div>}
    </main>
  )
}
