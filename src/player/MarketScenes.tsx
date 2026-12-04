import { RoomStage } from './RoomStage'
import { MiniHeroCard } from '../viewer/HeroCard'
import { EquipmentCardFace } from '../viewer/EquipmentCardFace'
import { allConsumables, itemTier } from '../cards/equipment.mjs'
import { merchantValue } from './trading.mjs'
import { useEffect, useState, type CSSProperties } from 'react'
import { findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { assembleCard, type PracticeTable } from '../cards/card'
import { equipmentPack, listingTerms, marketDiscounts, marketTaxPercent } from './trading.mjs'
import { tiers } from '../cards/heroes.mjs'
import { goldMatches, slotChances, slotSymbols, spinCostCents, type SlotSymbol } from './slotMachine.mjs'

export type MarketAction = {
  kind: 'shop' | 'spin' | 'list' | 'buy' | 'cancel' | 'discount' | 'sell' | 'resale' | 'roulette'
  number?: number
  color?: string
  itemId?: string
  listingId?: string
  packId?: string
  heroId?: string
  priceCents?: number
  expectedPriceCents?: number
  durationDays?: number
  discount?: number
}
export type Listing = { id: string; packId: string; priceCents: number; currentPriceCents: number; own: boolean;
  createdAt: number; expiresAt?: number; discount?: number; card?: { name: string; tier: number; draft?: PracticeTable['ownDraft']; condition?: PracticeTable['ownCondition'] } }
export type ShopStock = { resetsAt: number; offers: { id: string; priceCents: number; left: number }[] }
export type MerchantCard = { id: string; packId: string; priceCents: number; draft?: PracticeTable['ownDraft']; condition?: PracticeTable['ownCondition'] }
type Trade = (action: MarketAction) => Promise<void>

const goldFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const art = `${import.meta.env.BASE_URL}cards/market/`
export const gold = (value: number) => `${goldFormat.format(value)} kultaa`
const getPack = (id: string) => id === equipmentPack.id ? equipmentPack : findHeroPack(id)
export const packName = (id?: string) => id ? getPack(id)?.name : undefined

function PackArt({ id }: { id: string }) {
  return <img className="market-foil-pack" alt="" src={`${art}${id}.webp`} />
}

export function MerchantShop({ stock, balance, blocked, trade, inventory, packs }: {
  stock?: ShopStock; balance: number; blocked: boolean; trade: Trade; inventory: Record<string, number>; packs: number
}) {
  const [now,setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()),1000); return () => clearInterval(timer) },[])
  const seconds = Math.max(0, Math.ceil(((stock?.resetsAt ?? now) - now)/1000))
  const countdown = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(n => String(n).padStart(2,'0')).join(':')
  return <section className="merchant-shop player-panel">
    {stock && <p className="shelf-reset">Valikoima vaihtuu <strong role="timer">{countdown}</strong></p>}
    <div className="merchant-shelf">
      {stock?.offers.map((offer) => {
        const pack = getPack(offer.id)
        if (!pack) return null
        return <article key={offer.id} className="shelf-offer" onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--tilt', ((e.clientX-box.left)/box.width-.5)*18+'deg')
          e.currentTarget.style.setProperty('--pitch', (.5-(e.clientY-box.top)/box.height)*12+'deg')
        }} onPointerLeave={e => { e.currentTarget.style.removeProperty('--tilt'); e.currentTarget.style.removeProperty('--pitch') }}>
          <PackArt id={offer.id} />
          <h3>{pack.name}</h3><small>{offer.id === equipmentPack.id ? '3 varustekorttia' : '1 hahmo + 2 varustetta'}</small><span>{offer.left} jäljellä · Omistat {offer.id === equipmentPack.id ? packs : inventory[offer.id] ?? 0}</span>
          <button type="button" className="player-button" disabled={blocked || !offer.left || balance * 100 < offer.priceCents} onClick={() => void trade({ kind: 'shop', packId: offer.id })}>
            {offer.left > 0 ? `Osta · ${gold(offer.priceCents / 100)}` : 'Loppuunmyyty'}
          </button>
        </article>
      })}
    </div>
  </section>
}

export function MerchantExchange({ mode, cards, heroes, gearStock, active, blocked, trade, balance }: {
  mode: 'buy' | 'sell'; cards: MerchantCard[]; heroes: PracticeTable['heroes']; gearStock: Record<string,number>; active?: string; blocked: boolean; trade: Trade; balance: number
}) {
  const offers = mode === 'buy' ? cards.map(card => ({...card, heroId: card.draft?.hero?.id})) : [
    ...(heroes ?? []).filter(row => !['starter','lilith',active].includes(row.hero.id) && !row.condition.repairingRounds)
      .map(row => ({...row, id:row.hero.id, heroId:row.hero.id, packId:'card', priceCents:merchantValue(row.hero.tier)})),
    ...allConsumables.filter(item => gearStock[item.id] > 0).map(item => ({id:item.id, packId:item.id, heroId:undefined,
      draft:undefined, condition:undefined, priceCents:merchantValue(itemTier(item.id).tier)}))]
  return <section className="merchant-exchange"><h3>{mode === 'buy' ? 'Vaihtokortit' : 'Myy Mirellalle'}</h3>
    {!offers.length && <p>{mode === 'buy' ? 'Kauppiaalle ei ole vielä myyty kortteja.' : 'Ei myytäviä varakortteja.'}</p>}
    <div className="exchange-grid">{offers.map(offer => {
      const item = allConsumables.find(entry => entry.id === offer.packId)
      return <article key={offer.id}>{offer.draft ? <MiniHeroCard card={assembleCard(offer.draft,offer.condition)} active={false} disabled/>
        : item && <div className="collectible item-card" style={{'--element':itemTier(item.id).color} as CSSProperties}><EquipmentCardFace item={item}/></div>}
        {mode === 'sell' && <small>Jälleenmyynti {gold(Math.ceil(offer.priceCents*1.5)/100)}</small>}
        <button className="coin-action" disabled={blocked || (mode === 'buy' && balance*100 < offer.priceCents)} onClick={() => void trade(mode === 'buy'
          ? {kind:'resale', listingId:offer.id, expectedPriceCents:offer.priceCents}
          : {kind:'sell', heroId:offer.heroId, itemId:item?.id})}>{mode === 'buy' ? 'Osta' : 'Myy'} · {gold(offer.priceCents/100)}</button>
      </article>
    })}</div></section>
}

export function AuctionHouse({ listings, heroes, inventory, packs, active, balance, blocked, trade, inShop = false }: {
  listings: Listing[]; heroes: PracticeTable['heroes']; inventory: Record<string, number>; packs: number; active?: string; balance: number; blocked: boolean; trade: Trade; inShop?: boolean
}) {
  const [view, setView] = useState<'browse' | 'sell' | 'own'>(inShop ? 'sell' : 'browse')
  const [filter,setFilter] = useState('all')
  const [selection,setSelection] = useState('')
  const [target, setTarget] = useState('')
  const [price, setPrice] = useState('2')
  const [durationDays, setDuration] = useState(7)
  const term = listingTerms.find((item) => item.days === durationDays) ?? listingTerms[0]
  const priceCents = Math.round(Number(price.replace(',', '.')) * 100)
  const choices = [equipmentPack, ...heroPacks].filter((pack) => (pack.id === equipmentPack.id ? packs : inventory[pack.id] ?? 0) > 0)
  const cards = (heroes ?? []).filter(({ hero, condition }) => !['starter', 'lilith', active].includes(hero.id) && !condition?.repairingRounds)
  const visible = listings.filter((listing) => (view === 'own' ? listing.own : !listing.own) && (filter === 'all' || (filter === 'card' ? !!listing.card : !listing.card)))
  const selected = visible.find(item => item.id === selection) ?? visible[0]
  const sections = [['browse', 'Osta'], ['sell', 'Myy varastosta'], ['own', 'Omat ilmoitukset']] as const
  return <section className="player-panel auction-house">
    {!inShop && <h2>Huutokauppa</h2>}
    <nav className="auction-nav" aria-label="Huutokaupan osiot">
      {sections.filter(([id]) => !inShop || id !== 'browse').map(([id, label]) =>
        <button type="button" key={id} className="player-button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
    </nav>
    {view !== 'sell' && <nav className="auction-filters" aria-label="Tuoteryhmä">{[['all','Kaikki'],['card','Hahmokortit'],['pack','Pakat']].map(([id,name]) =>
      <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}</nav>}
    {view === 'sell' ? <form className="auction-form" onSubmit={(event) => {
      event.preventDefault()
      if (!target || blocked) return
      void trade({ kind: 'list', ...(target.startsWith('card:') ? { heroId: target.slice(5) } : { packId: target.slice(5) }), priceCents, durationDays })
    }}>
      <label>Myytävä kortti tai pakka <select required value={target} onChange={(event) => setTarget(event.target.value)}>
        <option value="">Valitse varastosta</option>
        {cards.length > 0 && <optgroup label="Hahmokortit">{cards.map(({ hero }) => <option key={hero.id} value={`card:${hero.id}`}>{hero.name} · {tiers[hero.tier]?.label ?? hero.tier}</option>)}</optgroup>}
        {choices.length > 0 && <optgroup label="Pakat">{choices.map((pack) => <option key={pack.id} value={`pack:${pack.id}`}>{pack.name}</option>)}</optgroup>}
      </select></label>
      <label>Myyntihinta kullassa <input type="number" min="0.01" max="1000" required step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label>Myyntiaika <select value={durationDays} onChange={(event) => setDuration(Number(event.target.value))}>
        {listingTerms.map((item) => <option value={item.days} key={item.days}>{item.days} päivää · {gold(item.feeCents / 100)}</option>)}
      </select></label>
      <p>Listausmaksu {gold(term.feeCents / 100)}. Myydystä tuotteesta peritään {marketTaxPercent} % vero.</p>
      <button className="player-button" disabled={blocked || !target || balance * 100 < term.feeCents}>{inShop ? 'Listaa huutokauppaan' : 'Laita myyntiin'}</button>
    </form> : visible.length ? <div className="auction-terminal"><div className="auction-tiles">{visible.map(listing =>
      <button key={listing.id} aria-pressed={selected.id === listing.id} onClick={() => setSelection(listing.id)}>
        {listing.card?.draft ? <img src={assembleCard(listing.card.draft,listing.card.condition).art.portrait} alt="" /> : listing.card ? '✦' : <PackArt id={listing.packId}/>}
        <strong>{listing.card?.name ?? packName(listing.packId)}</strong><small>{gold(listing.currentPriceCents/100)}</small>
      </button>)}</div><ul className="auction-list auction-inspector">
      {[selected].map((listing) => {
        const expiresAt = listing.expiresAt ?? Infinity
        const expired = Date.now() >= expiresAt
        const discountOpen = Date.now() >= (listing.createdAt + expiresAt) / 2 && !expired
        const cost = listing.currentPriceCents ?? listing.priceCents
        return <li key={listing.id}>
          {listing.card?.draft ? <MiniHeroCard card={assembleCard(listing.card.draft,listing.card.condition)} active={false} disabled /> : listing.card ? <span className="auction-card-icon" aria-hidden="true">🃏</span> : <PackArt id={listing.packId} />}
          <div className="auction-details"><strong>{listing.card?.name ?? packName(listing.packId)}</strong>
            <span>{listing.card ? `Hahmokortti · ${tiers[listing.card.tier]?.label ?? listing.card.tier}` : 'Avaamaton pakka'}</span>
            <span>{gold(cost / 100)} {listing.discount ? <s>{gold(listing.priceCents / 100)}</s> : null}</span>
            {listing.expiresAt && <small>{expired ? 'Myyntiaika päättyi' : `Päättyy ${new Date(expiresAt).toLocaleDateString('fi-FI')}`}</small>}
          </div>
          <div className="auction-actions">
            <button type="button" className="player-button" disabled={blocked || (!listing.own && balance * 100 < cost)} onClick={() => void trade({ kind: listing.own ? 'cancel' : 'buy', listingId: listing.id, expectedPriceCents: cost })}>{listing.own ? expired ? 'Palauta varastoon' : 'Peru myynti' : 'Osta'}</button>
            {listing.own && discountOpen && marketDiscounts.filter((amount) => amount > (listing.discount ?? 0)).map((amount) => <button key={amount} type="button" className="player-button" disabled={blocked} onClick={() => void trade({ kind: 'discount', listingId: listing.id, discount: amount })}>−{amount} %</button>)}
            {listing.own && !discountOpen && !expired && listing.expiresAt && <small>Alennus aukeaa myyntiajan puolivälissä.</small>}
          </div>
        </li>
      })}
    </ul></div> : <p>{view === 'own' ? 'Sinulla ei ole ilmoituksia.' : 'Myynnissä ei ole tuotteita juuri nyt.'}</p>}
  </section>
}

const belt = ['🍋', '🍇', '🍒', '🔔', '🪙', '⚔️', '🃏', '🍋', '🍇', '🍒']

export function CasinoMachine({ reels, spinning, blocked, balance, trade }: {
  reels: SlotSymbol[]; spinning: boolean; blocked: boolean; balance: number; trade: Trade
}) {
  return <section className="player-panel casino-scene">
    <div className="slot-cabinet" role="group" aria-label="Pirstale-hedelmäpeli" data-spinning={spinning} style={{ '--cabinet-art': `url('${art}cabinet.webp')` } as CSSProperties}>
      <RoomStage room="cabinet"/>
      <div className="machine-reels" role="img" aria-label={spinning ? 'Rullat pyörivät' : reels.map((symbol) => slotSymbols[symbol].name).join(', ')}>
        {reels.map((symbol, index) => <div className="machine-reel" key={index} aria-hidden="true">
          {spinning ? <div className="reel-belt" style={{ '--reel-speed': `${250 + index * 75}ms` } as CSSProperties}>{belt.map((icon, row) => <span key={row}>{icon}</span>)}</div> : <span>{slotSymbols[symbol].icon}</span>}
        </div>)}
      </div>
      <button type="button" className="machine-lever" aria-label={`Vedä vivusta · ${gold(spinCostCents / 100)}`} disabled={blocked || balance * 100 < spinCostCents} onClick={() => void trade({ kind: 'spin' })}><span /></button>
      <span className="machine-price">Vedä vivusta · {gold(spinCostCents / 100)}</span>
    </div>
    <details className="machine-prizes"><summary>Voittotaulukko</summary>
      <ul className="slot-payouts">{goldMatches.map(({ symbol, cents }) => <li key={symbol}><span>{slotSymbols[symbol].icon} × 3</span><strong>{gold(cents / 100)}</strong></li>)}</ul>
      <p>⚔️ × 3 Varustepakka ({slotChances.equipment} %) · 🃏 × 3 Hahmopakka ({slotChances.hero} %)</p>
    </details>
  </section>
}
