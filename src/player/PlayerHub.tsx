import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { artPath, assembleCard, type PracticeTable } from '../cards/card'
import { activeHeroPacks, findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { subscribeTable, workshopFetch } from '../cards/practice'
import { getTwitchAuth, isTwitchExtension, subscribeTwitchAuth } from '../cards/twitch'
import { loadCollection, persist } from '../viewer/playerProfile'
import { BattleLog } from './BattleLog'
import { goldMatches, initialSlotSymbols, slotChances, slotSymbols, spinCostCents, type SlotResult, type SlotSymbol } from './slotMachine.mjs'
import './player.css'

type Tab = 'battle' | 'market' | 'shop' | 'slots'
type Action = {
  kind: 'shop' | 'spin' | 'list' | 'buy' | 'cancel'
  listingId?: string
  packId?: string
  priceCents?: number
}
type Listing = { id: string; packId: string; priceCents: number; own: boolean }
type EconomyResult = Action & Partial<SlotResult>
type PlayerState = PracticeTable & { marketListings?: Listing[]; economyResult?: EconomyResult }

const tabs: Record<Tab, string> = { battle: 'Taistelu', market: 'Huutokauppa', shop: 'Kauppa', slots: 'Hedelmäpelit' }
const goldFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const basePath = import.meta.env.BASE_URL

function gold(value: number) {
  return `${goldFormat.format(value)} kultaa`
}

function resultText(result: EconomyResult) {
  const pack = findHeroPack(result.packId)?.name ?? 'hahmopakka'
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
  const [sellerPack, setSellerPack] = useState(heroPacks[0].id)
  const [price, setPrice] = useState('2')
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
    try {
      const next = await send('?economy=1', request)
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
    } finally { setBusy(false) }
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

      {tab === 'shop' && <section className="player-panel">
        <h2>Hahmopakat</h2>
        <div className="player-packs">
          {activeHeroPacks.map((pack) => <article key={pack.id} className="player-pack" style={{ '--pack-color': pack.color } as CSSProperties}>
            <img src={`${artPath}/${pack.portrait}`} alt="" />
            <h3>{pack.name}</h3><p>{pack.theme} · Varastossa {inventory[pack.id] ?? 0}</p>
            <button type="button" className="player-button" disabled={blocked || balance < 2} onClick={() => void trade({ kind: 'shop', packId: pack.id })}>Osta · 2 kultaa</button>
          </article>)}
        </div>
      </section>}

      {tab === 'market' && <section className="player-panel player-market">
        <h2>Huutokauppa</h2>
        <form className="market-form" onSubmit={(event) => {
          event.preventDefault()
          void trade({ kind: 'list', packId: sellerPack, priceCents: Math.round(Number(price.replace(',', '.')) * 100) })
        }}>
          <label>Pakka <select value={sellerPack} onChange={(event) => setSellerPack(event.target.value)}>
            {heroPacks.map((pack) => <option key={pack.id} value={pack.id}>{pack.name} ({inventory[pack.id] ?? 0})</option>)}
          </select></label>
          <label>Hinta kullassa <input type="number" min="0.01" max="1000" step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></label>
          <button className="player-button" disabled={blocked || !(inventory[sellerPack] > 0)}>Listaa pakka</button>
        </form>
        {state?.marketListings?.length ? <ul className="market-list">
          {state.marketListings.map((item) => <li key={item.id}>
            <div><strong>{findHeroPack(item.packId)?.name}</strong><span> · {gold(item.priceCents / 100)}</span></div>
            <button type="button" className="player-button" disabled={blocked || (!item.own && balance < item.priceCents / 100)} onClick={() => void trade({ kind: item.own ? 'cancel' : 'buy', listingId: item.id })}>
              {item.own ? 'Peru ilmoitus' : 'Osta'}
            </button>
          </li>)}
        </ul> : <p>Myynnissä ei ole pakkoja.</p>}
      </section>}

      {tab === 'slots' && <section className="player-panel player-slots">
        <h2>Hedelmäpelit</h2>
        <div className="slot-reels" role="img" aria-label={reels.map((symbol) => slotSymbols[symbol].name).join(', ')}>
          {reels.map((symbol, index) => <span key={index} aria-hidden="true">{slotSymbols[symbol].icon}</span>)}
        </div>
        <button type="button" className="player-button" disabled={blocked || balance < spinCostCents / 100} onClick={() => void trade({ kind: 'spin' })}>
          Pyöräytä · {gold(spinCostCents / 100)}
        </button>
        <ul className="slot-payouts" aria-label="Kultavoitot kolmella samalla kuvakkeella">
          {goldMatches.map(({ symbol, cents }) => <li key={symbol}>
            <span aria-label={`${slotSymbols[symbol].name} × 3`}>{slotSymbols[symbol].icon} × 3</span>
            <strong>{gold(cents / 100)}</strong>
          </li>)}
        </ul>
        <p>Kolme asetta antaa varustepakan ({slotChances.equipment} %), kolme korttia hahmopakan ({slotChances.hero} %). Kultavoittoja on {slotChances.gold} % ja häviöitä {slotChances.loss} %.</p>
      </section>}
    </main>
  )
}
