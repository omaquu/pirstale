import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { assembleCard, type PracticeTable } from '../cards/card'
import { subscribeTable, workshopFetch } from '../cards/practice'
import { getTwitchAuth, isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import { loadCollection, persist } from '../viewer/playerProfile'
import { BattleLog } from './BattleLog'
import { initialSlotSymbols, type SlotResult, type SlotSymbol } from './slotMachine.mjs'
import { AuctionHouse, CasinoMachine, MerchantShop, gold, packName, type Listing, type MarketAction as Action, type ShopStock } from './MarketScenes'
import './player.css'

type Tab = 'battle' | 'market' | 'shop' | 'slots'
type EconomyResult = Action & Partial<SlotResult> & { cardName?: string }
type PlayerState = PracticeTable & { marketListings?: Listing[]; economyResult?: EconomyResult; shopStock?: ShopStock }

const tabs: Record<Tab, string> = { battle: 'Taistelu', market: 'Huutokauppa', shop: 'Kauppa', slots: 'Hedelmäpelit' }
const basePath = import.meta.env.BASE_URL

function resultText(result: EconomyResult) {
  const pack = result.cardName ?? packName(result.packId) ?? 'Tuote'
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
  const [save] = useState(() => {
    const profile = loadCollection()
    persist(profile)
    return profile
  })
  const extension = isTwitchExtension()
  const [ready, setReady] = useState(() => !extension || !!getTwitchAuth())
  const [state, setState] = useState<PlayerState>()
  const [round, setRound] = useState<PracticeTable['round']>()
  const [tab, setTab] = useState<Tab>('battle')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState<(Action & { action: string }) | null>(null)
  const [spin, setSpin] = useState<EconomyResult>()
  const [spinning, setSpinning] = useState(false)
  const [playerName, setPlayerName] = useState(save.draft.player)

  useEffect(() => subscribeTwitchAuth(() => setReady(true)), [])
  useEffect(() => subscribeTable((data) => setRound(data.round), () => {}), [])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!ready) return
    const response = await workshopFetch(`?profile=${save.profile}${tab === 'market' ? '&market=1' : ''}`, { signal })
    if (!response.ok) throw new Error(String(response.status))
    const data: PlayerState = await response.json()
    if (!signal?.aborted) setState(data)
  }, [ready, save.profile, tab])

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
  const draft = state?.ownDraft
  const condition = state?.ownCondition
  const localDraft = !extension && draft && save.draft.hero?.id === draft.hero?.id
    && (save.generation ?? 1) === condition?.generation ? save.draft : draft
  const card = localDraft ? assembleCard(localDraft, condition) : null
  const currentRound = round ?? state?.round
  const onTable = !!currentRound?.slots.some((slot) => slot.id === state?.ownSlotId)
  const canJoin = !!card && !!condition && (card.condition.infinite || card.condition.uses > 0)
    && !card.condition.repairingRounds && (!currentRound || currentRound.phase === 'PLAY_CARD' || currentRound.phase === 'IDLE')

  async function send(query: string, payload: Record<string, unknown>) {
    const response = await workshopFetch(query, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, profile: save.profile }),
    })
    if (!response.ok) throw new Error(String(response.status))
    return await response.json() as PlayerState
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!localDraft || !condition || !canJoin || busy) return
    setBusy(true)
    try {
      const next = await send('?join=1', { ...localDraft, player: playerName.trim() || localDraft.player, generation: condition.generation })
      setState(next)
      if (next.round) setRound(next.round)
      setMessage('Korttisi on pöydällä.')
    } catch {
      setMessage('Korttia ei voitu lähettää. Tarkista hahmon kunto ja kierroksen tila.')
    } finally { setBusy(false) }
  }

  async function trade(action: Action & { action?: string }) {
    if (busy) return
    const request = { ...action, action: action.action ?? crypto.randomUUID() }
    setBusy(true)
    const isSpin = action.kind === 'spin'
    if (isSpin) setSpinning(true)
    try {
      const pause = isSpin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? new Promise<void>((resolve) => window.setTimeout(resolve, 1250))
        : undefined
      const [next] = await Promise.all([send('?economy=1', request), pause])
      setState((previous) => ({ ...previous, ...next }))
      setRetry(null)
      if (next.economyResult) {
        setMessage(resultText(next.economyResult))
        if (action.kind === 'spin') setSpin(next.economyResult)
      }
      if (tab === 'market') void refresh().catch(() => {})
    } catch (error) {
      const status = Number((error as Error).message)
      if (status >= 400 && status < 500) {
        setRetry(null)
        setMessage(status === 409 ? 'Tarkista saldo, varasto tai ilmoituksen tila.' : 'Toimintoa ei voitu tehdä.')
        if (tab === 'market') void refresh().catch(() => {})
      } else {
        setRetry(request)
        setMessage('Vastaus katkesi. Tarkista saman tapahtuman tulos uudelleen.')
      }
    } finally { setBusy(false); if (isSpin) setSpinning(false) }
  }

  const blocked = busy || !state || !!retry
  const legacySymbol = spin?.prize === 'gold' || spin?.prize === 'equipment' || spin?.prize === 'hero' ? spin.prize : undefined
  const reels = spin?.symbols ?? (legacySymbol ? Array<SlotSymbol>(3).fill(legacySymbol) : initialSlotSymbols)

  return (
    <main className="player-hub" data-extension={extension || undefined}>
      <header className="player-header">
        <h1>Pirstale</h1>
        <a href={extension ? '?workshop=1' : `${basePath}viewer`}>Korttipaja</a>
        <span className="player-gold">{gold(balance)}</span>
      </header>
      <nav className="player-tabs" aria-label="Pelaajasivu">
        {(Object.entries(tabs) as [Tab, string][]).map(([id, label]) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => { setTab(id); setMessage('') }}>{label}</button>
        ))}
      </nav>
      <div className="player-feedback" role="status">{message || (!state && 'Haetaan pelaajaprofiilia…')}</div>
      {retry && <button className="player-button" disabled={busy} onClick={() => void trade(retry)}>Tarkista tulos</button>}

      {tab === 'battle' && <div className="player-battle-layout">
        {!extension && <iframe className="player-board" src={`${basePath}overlay?obs=1`} title="Pirstalen live-taistelupöytä" />}
        <div className="player-battle-sidebar">
          <form className="player-panel join-card" onSubmit={join}>
            <h2>Oma kortti</h2>
            {card && <div className="battle-character">
              <img src={card.art.portrait} alt="" />
              <div><h3 style={{ color: card.tint }}>{card.name}</h3><span>{card.tierLabel} · {card.stats.role}</span></div>
            </div>}
            <label>Nimimerkki <input maxLength={25} value={playerName} placeholder={localDraft?.player || 'Katsoja'} onChange={(event) => setPlayerName(event.target.value)} /></label>
            <button type="submit" className="player-button" disabled={busy || !canJoin || onTable}>{onTable ? 'Kortti pöydällä' : 'Lähetä kortti'}</button>
          </form>
          {currentRound && <BattleLog round={currentRound} ownSlotId={state?.ownSlotId} />}
        </div>
      </div>}

      {tab === 'shop' && <MerchantShop stock={state?.shopStock} balance={balance} blocked={blocked} trade={trade} inventory={inventory} packs={state?.packs ?? 0} />}
      {tab === 'market' && <AuctionHouse listings={state?.marketListings ?? []} heroes={state?.heroes} inventory={inventory} packs={state?.packs ?? 0}
        active={state?.ownDraft?.hero?.id} balance={balance} blocked={blocked} trade={trade} />}
      {tab === 'slots' && <CasinoMachine reels={reels} spinning={spinning} balance={balance} blocked={blocked} trade={trade} />}
    </main>
  )
}
