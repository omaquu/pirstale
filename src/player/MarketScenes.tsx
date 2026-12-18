import { releasedPack } from '../cards/packRelease.mjs'
import { packArt } from '../cards/artUrls'
import { MiniHeroCard } from '../viewer/HeroCard'
import { EquipmentCardFace, equipmentCardPrint } from '../viewer/EquipmentCardFace'
import { allConsumables, itemTier } from '../cards/equipment.mjs'
import { useEffect, useState } from 'react'
import { heroPacks } from '../cards/heroPacks.mjs'
import { assembleCard, type PracticeTable } from '../cards/card'
import { auctionTerms, boosterPacks, buyNowTerm, equipmentPack, findShopPack, marketDiscounts, marketTaxPercent, merchantValue, minBidCents, packContents } from './trading.mjs'
import { tiers } from '../cards/heroes.mjs'
import type { RouletteWager } from './roulette.mjs'

export type MarketAction = {
  kind: 'shop' | 'spin' | 'list' | 'buy' | 'bid' | 'cancel' | 'discount' | 'sell' | 'resale' | 'roulette' | 'double' | 'claw' | 'wheel'
  /** A spin from the Casino, which offers tuplaus after a gold win. */
  casino?: boolean
  betCents?: number
  all?: boolean
  number?: number
  color?: string
  wagers?: RouletteWager[]
  /** Slot reels locked for this spin (reel hold). */
  hold?: boolean[]
  itemId?: string
  listingId?: string
  packId?: string
  heroId?: string
  mode?: 'buy_now' | 'auction'
  priceCents?: number
  bidCents?: number
  expectedPriceCents?: number
  durationDays?: number
  discount?: number
}
export type Listing = {
  id: string
  packId: string
  mode?: 'buy_now' | 'auction'
  itemKind?: 'card' | 'gear' | 'pack'
  priceCents: number
  currentPriceCents: number
  bidCents?: number
  bidCount?: number
  bidderName?: string
  minNextBidCents?: number
  own: boolean
  ownBid?: boolean
  createdAt: number
  expiresAt?: number
  discount?: number
  card?: { name: string; tier: number; draft?: PracticeTable['ownDraft']; condition?: PracticeTable['ownCondition'] }
}
export type MarketLogEntry = {
  id: string
  at: number
  event: 'listed' | 'bid' | 'sold'
  mode: 'buy_now' | 'auction'
  itemKind: 'card' | 'gear' | 'pack'
  packId: string
  itemName: string
  tier?: number
  priceCents: number
  actor: string
  sellerName?: string
}
export type ShopStock = { resetsAt: number; offers: { id: string; priceCents: number; left: number }[] }
export type MerchantCard = { id: string; packId: string; priceCents: number; draft?: PracticeTable['ownDraft']; condition?: PracticeTable['ownCondition'] }
type Trade = (action: MarketAction) => Promise<void>

const goldFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
export const gold = (value: number) => `${goldFormat.format(value)} kultaa`
export const packName = (id?: string) => id ? (findShopPack(id)?.name ?? allConsumables.find((entry) => entry.id === id)?.label) : undefined

function heroEquippedCount(draft?: PracticeTable['ownDraft']) {
  if (!draft) return 0
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

function buildHeroCopyCounts(heroes: PracticeTable['heroes']) {
  const counts = new Map<string, number>()
  for (const row of heroes ?? []) {
    const k = `${row.hero.name}:${row.hero.tier}`
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return counts
}

function PackArt({ id }: { id: string }) {
  return <img className="market-foil-pack" alt="" src={packArt(id)} />
}

export function MerchantShop({ stock, balance, blocked, trade, inventory, packs }: {
  stock?: ShopStock; balance: number; blocked: boolean; trade: Trade; inventory: Record<string, number>; packs: number
}) {
  const [now,setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()),1000); return () => clearInterval(timer) },[])
  const seconds = Math.max(0, Math.ceil(((stock?.resetsAt ?? now) - now)/1000))
  const countdown = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(n => String(n).padStart(2,'0')).join(':')
  return <section className="merchant-shop player-panel">
    {stock && <p className="shelf-reset">Ostokiintiö uusiutuu <strong role="timer">{countdown}</strong></p>}
    <div className="merchant-shelf">
      {stock?.offers.filter(offer => releasedPack(offer.id)).map((offer) => {
        const pack = findShopPack(offer.id)
        if (!pack) return null
        return <article key={offer.id} className="shelf-offer" onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--tilt', ((e.clientX-box.left)/box.width-.5)*18+'deg')
          e.currentTarget.style.setProperty('--pitch', (.5-(e.clientY-box.top)/box.height)*12+'deg')
        }} onPointerLeave={e => { e.currentTarget.style.removeProperty('--tilt'); e.currentTarget.style.removeProperty('--pitch') }}>
          <PackArt id={offer.id} />
          <h3>{pack.name}</h3><small>{packContents(offer.id)}</small><span>{offer.left} jäljellä · Omistat {offer.id === equipmentPack.id ? packs : inventory[offer.id] ?? 0}</span>
          <button type="button" className="player-button" disabled={blocked || !offer.left || balance * 100 < offer.priceCents} onClick={() => void trade({ kind: 'shop', packId: offer.id })}>
            {offer.left > 0 ? `Osta · ${gold(offer.priceCents / 100)}` : 'Loppuunmyyty'}
          </button>
        </article>
      })}
    </div>
  </section>
}

export function MerchantExchange({ mode, cards, heroes, gearStock, blocked, trade, balance }: {
  mode: 'buy' | 'sell'; cards: MerchantCard[]; heroes: PracticeTable['heroes']; gearStock: Record<string,number>; blocked: boolean; trade: Trade; balance: number
}) {
  const heroCounts = buildHeroCopyCounts(heroes)
  const offers = mode === 'buy' ? cards.map(card => ({...card, heroId: card.draft?.hero?.id, copyCount: 1, equippedCount: 0})) : [
    ...(heroes ?? [])
      .map(row => ({
        ...row,
        id: row.hero.id,
        heroId: row.hero.id,
        packId: 'card',
        priceCents: merchantValue(row.hero.tier),
        copyCount: heroCounts.get(`${row.hero.name}:${row.hero.tier}`) ?? 1,
        equippedCount: heroEquippedCount(row.draft),
      })),
    ...allConsumables.filter(item => gearStock[item.id] > 0).map(item => ({
      id: item.id,
      packId: item.id,
      heroId: undefined,
      draft: undefined,
      condition: undefined,
      priceCents: merchantValue(itemTier(item.id).tier),
      copyCount: gearStock[item.id] ?? 1,
      equippedCount: 0,
    })),
  ]
  return <section className="merchant-exchange"><h3>{mode === 'buy' ? 'Vaihtokortit' : 'Myy Mirellalle'}</h3>
    {!offers.length && <p>{mode === 'buy' ? 'Kauppiaalle ei ole vielä myyty kortteja.' : 'Ei myytäviä kortteja.'}</p>}
    <div className="exchange-grid">{offers.map(offer => {
      const item = allConsumables.find(entry => entry.id === offer.packId)
      return <article key={offer.id} className="exchange-item-card">
        <div className="exchange-card-wrap">
          {offer.draft ? <MiniHeroCard card={assembleCard(offer.draft,offer.condition)} active={false} disabled/>
            : item && <div className="collectible item-card" {...equipmentCardPrint(item)}><EquipmentCardFace item={item} state={offer.copyCount > 1 ? `${offer.copyCount} kpl` : '1 kpl'}/></div>}
          {mode === 'sell' && offer.copyCount > 1 && <span className="market-copy-badge" title={`Sinulla on ${offer.copyCount} kpl tätä korttia`}>×{offer.copyCount} kpl</span>}
          {mode === 'sell' && offer.equippedCount > 0 && <span className="market-equip-badge">✦ +{offer.equippedCount}</span>}
        </div>
        <button className="coin-action" disabled={blocked || (mode === 'buy' && balance*100 < offer.priceCents)} onClick={() => void trade(mode === 'buy'
          ? {kind:'resale', listingId:offer.id, expectedPriceCents:offer.priceCents}
          : {kind:'sell', heroId:offer.heroId, itemId:item?.id})}>{mode === 'buy' ? 'Osta' : 'Myy'} · {gold(offer.priceCents/100)}</button>
      </article>
    })}</div></section>
}

export function AuctionHouse({ listings, marketLog = [], heroes, gearStock = {}, inventory, packs, active, balance, blocked, trade, onView }: {
  listings: Listing[]
  marketLog?: MarketLogEntry[]
  heroes: PracticeTable['heroes']
  gearStock?: Record<string, number>
  inventory: Record<string, number>
  packs: number
  active?: string | null
  balance: number
  blocked: boolean
  trade: Trade
  onView: (view: 'browse' | 'sell' | 'own' | 'inspect') => void
}) {
  const [view, setView] = useState<'browse' | 'sell' | 'own' | 'log'>('browse')
  const [filter, setFilter] = useState<'all' | 'card' | 'gear' | 'pack'>('all')
  const [saleFilter, setSaleFilter] = useState<'all' | 'auction' | 'buy_now'>('all')
  const [logEventFilter, setLogEventFilter] = useState<'all' | 'sold' | 'listed' | 'bid'>('all')
  const [logSearch, setLogSearch] = useState('')
  const [sellCategory, setSellCategory] = useState<'all' | 'card' | 'gear' | 'pack'>('all')
  const [selection, setSelection] = useState('')
  const [target, setTarget] = useState('')
  const [saleMode, setSaleMode] = useState<'buy_now' | 'auction'>('buy_now')
  const [price, setPrice] = useState('2')
  const [durationDays, setDuration] = useState(7)
  const [bidAmount, setBidAmount] = useState('')

  const term = saleMode === 'buy_now'
    ? buyNowTerm
    : (auctionTerms.find((item) => item.days === durationDays) ?? auctionTerms[0])
  const priceCents = Math.round(Number(price.replace(',', '.')) * 100)

  const heroCounts = buildHeroCopyCounts(heroes)
  const cards = (heroes ?? []).filter(({ hero, condition }) => !['starter', 'lilith'].includes(hero.id) && !condition?.repairingRounds)
  const sellableGear = allConsumables.filter((item) => (gearStock[item.id] ?? 0) > 0)
  const choices = [...boosterPacks, ...heroPacks].filter((pack) => releasedPack(pack.id) && (pack.id === equipmentPack.id ? packs : inventory[pack.id] ?? 0) > 0)

  const visible = listings.filter((listing) => {
    if (view === 'own' ? !listing.own : listing.own) return false
    const kind = listing.itemKind ?? (listing.card ? 'card' : allConsumables.some((e) => e.id === listing.packId) ? 'gear' : 'pack')
    if (filter !== 'all' && kind !== filter) return false
    const lMode = listing.mode === 'auction' ? 'auction' : 'buy_now'
    if (saleFilter !== 'all' && lMode !== saleFilter) return false
    return true
  })
  const selected = visible.find((item) => item.id === selection) ?? visible[0]

  useEffect(() => {
    if (selected?.mode === 'auction') {
      const nextMin = selected.minNextBidCents ?? minBidCents(selected)
      setBidAmount((nextMin / 100).toFixed(2))
    }
  }, [selected?.id, selected?.bidCents, selected?.minNextBidCents, selected?.mode])

  const selectedSellLabel = (() => {
    if (target.startsWith('card:')) {
      const row = cards.find((r) => r.hero.id === target.slice(5))
      if (!row) return ''
      const copies = heroCounts.get(`${row.hero.name}:${row.hero.tier}`) ?? 1
      return `${row.hero.name} · ${tiers[row.hero.tier]?.label ?? row.hero.tier}${copies > 1 ? ` (sinulla ${copies} kpl)` : ''}`
    }
    if (target.startsWith('gear:')) {
      const item = sellableGear.find((e) => e.id === target.slice(5))
      if (!item) return ''
      const count = gearStock[item.id] ?? 1
      return `${item.label}${count > 1 ? ` (sinulla ${count} kpl)` : ''}`
    }
    if (target.startsWith('pack:')) {
      const pack = choices.find((p) => p.id === target.slice(5))
      if (!pack) return ''
      const count = pack.id === equipmentPack.id ? packs : (inventory[pack.id] ?? 0)
      return `${pack.name} (${count} kpl)`
    }
    return ''
  })()

  const sections = [
    ['browse', 'Osta & Huuda'],
    ['sell', 'Myy varastosta'],
    ['own', 'Omat ilmoitukset'],
    ['log', `📜 Tapahtumaloki${marketLog.length ? ` (${marketLog.length})` : ''}`],
  ] as const

  const filteredLog = marketLog.filter((entry) => {
    if (logEventFilter !== 'all' && entry.event !== logEventFilter) return false
    if (filter !== 'all' && entry.itemKind !== filter) return false
    const q = logSearch.trim().toLowerCase()
    if (q) {
      const hay = `${entry.itemName} ${entry.actor} ${entry.sellerName ?? ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return <section className="player-panel auction-house">
    <nav className="auction-nav" aria-label="Huutokaupan osiot">
      {sections.map(([id, label]) =>
        <button type="button" key={id} className="player-button" aria-pressed={view === id} onClick={() => { setView(id); onView(id === 'log' ? 'browse' : id) }}>{label}</button>)}
    </nav>
    {view !== 'sell' && view !== 'log' && <div className="auction-filter-bars">
      <nav className="auction-filters" aria-label="Tuoteryhmä">
        {([['all', 'Kaikki'], ['card', 'Hahmokortit'], ['gear', 'Aseet & varusteet'], ['pack', 'Pakat']] as const).map(([id, name]) =>
          <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
      </nav>
      <nav className="auction-filters" aria-label="Kauppatapa">
        {([['all', 'Kaikki tyypit'], ['auction', '🔨 Huutokaupat'], ['buy_now', '🏷️ Osta heti']] as const).map(([id, name]) =>
          <button type="button" key={id} aria-pressed={saleFilter === id} onClick={() => setSaleFilter(id)}>{name}</button>)}
      </nav>
    </div>}

    {view === 'log' ? <div className="auction-log-panel">
      <div className="auction-log-controls">
        <nav className="auction-filters" aria-label="Tapahtumatyyppi">
          {([['all', 'Kaikki'], ['sold', '💰 Myydyt'], ['listed', '🏷️ Listatut'], ['bid', '🔨 Tarjoukset']] as const).map(([id, label]) =>
            <button type="button" key={id} aria-pressed={logEventFilter === id} onClick={() => setLogEventFilter(id)}>{label}</button>)}
        </nav>
        <nav className="auction-filters" aria-label="Tuoteryhmä lokissa">
          {([['all', 'Kaikki'], ['card', 'Hahmokortit'], ['gear', 'Aseet & varusteet'], ['pack', 'Pakat']] as const).map(([id, name]) =>
            <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
        </nav>
        <input
          type="search"
          className="auction-log-search"
          placeholder="Hae korttia, tuotetta tai pelaajaa…"
          value={logSearch}
          onChange={(e) => setLogSearch(e.target.value)}
        />
      </div>
      {filteredLog.length === 0 ? (
        <p>{marketLog.length === 0 ? 'Huutokaupassa ei ole vielä kirjattuja tapahtumia.' : 'Hakuehdoilla ei löytynyt tapahtumia.'}</p>
      ) : (
        <ul className="auction-log-list">
          {filteredLog.map((entry) => {
            const badge = entry.event === 'sold'
              ? (entry.mode === 'auction' ? '🏆 Huutokauppa myyty' : '💰 Myyty')
              : entry.event === 'bid'
                ? '🔨 Tarjous'
                : (entry.mode === 'auction' ? '🔨 Huutokauppa avattu' : '🏷️ Listattu')
            const kindLabel = entry.itemKind === 'card'
              ? `Hahmokortti${entry.tier !== undefined && tiers[entry.tier] ? ` · ${tiers[entry.tier].label}` : ''}`
              : entry.itemKind === 'gear'
                ? 'Varuste/Ase'
                : 'Pakka'
            const whoText = entry.event === 'sold'
              ? `${entry.sellerName ? `${entry.sellerName} → ` : ''}${entry.actor}`
              : entry.actor
            return (
              <li key={entry.id} className={`auction-log-row is-${entry.event}`}>
                <span className={`auction-log-badge is-${entry.event}`}>{badge}</span>
                <div className="auction-log-item">
                  <strong>{entry.itemName}</strong>
                  <small>{kindLabel} · {whoText}</small>
                </div>
                <strong className="auction-log-price">{gold(entry.priceCents / 100)}</strong>
                <time className="auction-log-time" dateTime={new Date(entry.at).toISOString()}>
                  {new Date(entry.at).toLocaleString('fi-FI', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </time>
              </li>
            )
          })}
        </ul>
      )}
    </div> : view === 'sell' ? <div className="auction-sell-layout">
      <nav className="auction-filters" aria-label="Myytävä kategoria">
        {([
          ['all', `Kaikki (${cards.length + sellableGear.length + choices.length})`],
          ['card', `Hahmokortit (${cards.length})`],
          ['gear', `Aseet & varusteet (${sellableGear.length})`],
          ['pack', `Pakat (${choices.length})`],
        ] as const).map(([id, label]) => (
          <button type="button" key={id} aria-pressed={sellCategory === id} onClick={() => setSellCategory(id)}>{label}</button>
        ))}
      </nav>

      {cards.length + sellableGear.length + choices.length === 0 ? (
        <p>Varastossasi ei ole myytäviä kortteja tai pakkoja. Saat uusia kortteja Starter-arkusta, luuttibokseista (<code>!claim</code>) ja Kaupasta.</p>
      ) : (
        <div className="auction-sell-picker">
          {(sellCategory === 'all' || sellCategory === 'card') && cards.map((row) => {
            const val = `card:${row.hero.id}`
            const copies = heroCounts.get(`${row.hero.name}:${row.hero.tier}`) ?? 1
            const equipped = heroEquippedCount(row.draft)
            const isActive = row.hero.id === active
            return (
              <button
                type="button"
                key={val}
                className="auction-sell-tile"
                aria-pressed={target === val}
                onClick={() => setTarget(val)}
              >
                <div className="exchange-card-wrap">
                  <MiniHeroCard card={assembleCard(row.draft, row.condition)} active={isActive} disabled />
                  {copies > 1 && <span className="market-copy-badge" title={`Omistat ${copies} kpl tätä korttia`}>×{copies} kpl</span>}
                  {isActive && <span className="market-active-badge">★ Aktiivinen</span>}
                  {equipped > 0 && <span className="market-equip-badge">✦ +{equipped}</span>}
                </div>
                <small>{row.hero.name} · {tiers[row.hero.tier]?.label ?? row.hero.tier}</small>
              </button>
            )
          })}
          {(sellCategory === 'all' || sellCategory === 'gear') && sellableGear.map((item) => {
            const val = `gear:${item.id}`
            const count = gearStock[item.id] ?? 1
            return (
              <button
                type="button"
                key={val}
                className="auction-sell-tile"
                aria-pressed={target === val}
                onClick={() => setTarget(val)}
              >
                <div className="exchange-card-wrap">
                  <div className="collectible item-card" {...equipmentCardPrint(item)}>
                    <EquipmentCardFace item={item} state={`${count} kpl`} />
                  </div>
                  {count > 1 && <span className="market-copy-badge">×{count} kpl</span>}
                </div>
                <small>{item.label}</small>
              </button>
            )
          })}
          {(sellCategory === 'all' || sellCategory === 'pack') && choices.map((pack) => {
            const val = `pack:${pack.id}`
            const count = pack.id === equipmentPack.id ? packs : (inventory[pack.id] ?? 0)
            return (
              <button
                type="button"
                key={val}
                className="auction-sell-tile"
                aria-pressed={target === val}
                onClick={() => setTarget(val)}
              >
                <div className="exchange-card-wrap">
                  <PackArt id={pack.id} />
                  {count > 1 && <span className="market-copy-badge">×{count} kpl</span>}
                </div>
                <small>{pack.name} ({count} kpl)</small>
              </button>
            )
          })}
        </div>
      )}

      <form className="auction-form" onSubmit={(event) => {
        event.preventDefault()
        if (!target || blocked || !Number.isInteger(priceCents) || priceCents < 1) return
        const itemPayload = target.startsWith('card:')
          ? { heroId: target.slice(5) }
          : target.startsWith('gear:')
            ? { itemId: target.slice(5) }
            : { packId: target.slice(5) }
        void trade({
          kind: 'list',
          ...itemPayload,
          mode: saleMode,
          priceCents,
          durationDays: term.days,
        }).then(() => setTarget(''))
      }}>
        <div className="auction-mode-switch" role="group" aria-label="Myyntitapa">
          <button type="button" className="player-button" aria-pressed={saleMode === 'buy_now'} onClick={() => setSaleMode('buy_now')}>
            🏷️ Osta heti (12 kk)
          </button>
          <button type="button" className="player-button" aria-pressed={saleMode === 'auction'} onClick={() => setSaleMode('auction')}>
            🔨 Huutokauppa (7 / 14 / 30 pv)
          </button>
        </div>

        <p className="auction-selected-summary">
          {selectedSellLabel ? <>Valittu: <strong>{selectedSellLabel}</strong></> : 'Valitse yltä myytävä kortti tai pakka.'}
        </p>

        <label>
          {saleMode === 'auction' ? 'Lähtöhinta (kultaa)' : 'Osta heti -hinta (kultaa)'}
          <input type="number" min="0.01" max="1000" required step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
        </label>

        {saleMode === 'auction' ? (
          <label>
            Huutokaupan kesto
            <select value={durationDays} onChange={(event) => setDuration(Number(event.target.value))}>
              {auctionTerms.map((item) => <option value={item.days} key={item.days}>{item.days} päivää · maksu {gold(item.feeCents / 100)}</option>)}
            </select>
          </label>
        ) : (
          <label>
            Myyntiaika
            <input type="text" readOnly value={`12 kk (365 pv) · maksu ${gold(buyNowTerm.feeCents / 100)}`} />
          </label>
        )}

        <p>
          Listausmaksu {gold(term.feeCents / 100)}. Myydystä tuotteesta peritään {marketTaxPercent} % vero.
          {saleMode === 'auction' ? ' Korkein tarjous voittaa huutokaupan päättyessä; ylitetyt tarjoukset palautetaan automaattisesti.' : ' Osta heti -ilmoitus pysyy myynnissä 12 kk kerrallaan.'}
        </p>
        <button className="player-button" disabled={blocked || !target || !Number.isInteger(priceCents) || priceCents < 1 || balance * 100 < term.feeCents}>
          {saleMode === 'auction' ? '🔨 Käynnistä huutokauppa' : '🏷️ Laita Osta heti -myyntiin (12 kk)'}
        </button>
      </form>
    </div> : visible.length ? <div className="auction-terminal"><div className="auction-tiles">{visible.map(listing => {
      const gearItem = allConsumables.find((entry) => entry.id === listing.packId)
      const isAuction = listing.mode === 'auction'
      return <button key={listing.id} aria-pressed={selected.id === listing.id} onClick={() => { setSelection(listing.id); onView('inspect') }}>
        {listing.card?.draft
          ? <img src={assembleCard(listing.card.draft, listing.card.condition).art.portrait} alt="" />
          : gearItem
            ? <div className="collectible item-card auction-tile-gear" {...equipmentCardPrint(gearItem)}><EquipmentCardFace item={gearItem} /></div>
            : listing.card ? '✦' : <PackArt id={listing.packId} />}
        <strong>{listing.card?.name ?? gearItem?.label ?? packName(listing.packId)}</strong>
        <small>
          {isAuction ? '🔨 ' : '🏷️ '}
          {gold(listing.currentPriceCents / 100)}
          {isAuction && (listing.bidCount ?? 0) > 0 ? ` (${listing.bidCount})` : ''}
        </small>
      </button>
    })}</div><ul className="auction-list auction-inspector">
      {[selected].map((listing) => {
        const gearItem = allConsumables.find((entry) => entry.id === listing.packId)
        const isAuction = listing.mode === 'auction'
        const expiresAt = listing.expiresAt ?? Infinity
        const expired = Date.now() >= expiresAt
        const discountOpen = !isAuction && Date.now() >= (listing.createdAt + expiresAt) / 2 && !expired
        const cost = listing.currentPriceCents ?? listing.priceCents
        const minNextBid = listing.minNextBidCents ?? minBidCents(listing)
        const parsedBidCents = Math.round(Number(bidAmount.replace(',', '.')) * 100)
        const extraBidCost = listing.ownBid ? parsedBidCents - (listing.bidCents ?? 0) : parsedBidCents
        return <li key={listing.id}>
          {listing.card?.draft
            ? <MiniHeroCard card={assembleCard(listing.card.draft, listing.card.condition)} active={false} disabled />
            : gearItem
              ? <div className="collectible item-card" {...equipmentCardPrint(gearItem)}><EquipmentCardFace item={gearItem} /></div>
              : listing.card ? <span className="auction-card-icon" aria-hidden="true">🃏</span> : <PackArt id={listing.packId} />}
          <div className="auction-details">
            <strong>{listing.card?.name ?? gearItem?.label ?? packName(listing.packId)}</strong>
            <span>
              {listing.card
                ? `Hahmokortti · ${tiers[listing.card.tier]?.label ?? listing.card.tier}`
                : gearItem
                  ? `Varuste/Ase · ${itemTier(gearItem.id).label}`
                  : 'Avaamaton pakka'}
            </span>
            {isAuction ? (
              <>
                <span className="auction-mode-tag">🔨 Huutokauppa</span>
                <span>
                  {(listing.bidCount ?? 0) > 0
                    ? <>Korkein tarjous: <strong>{gold((listing.bidCents ?? cost) / 100)}</strong> ({listing.bidCount} tarjousta)</>
                    : <>Lähtöhinta: <strong>{gold(listing.priceCents / 100)}</strong> (ei vielä tarjouksia)</>}
                </span>
                {listing.ownBid
                  ? <small className="auction-leading-note">✅ Sinun tarjouksesi johtaa!</small>
                  : listing.bidderName && <small>Johtava huutaja: {listing.bidderName}</small>}
              </>
            ) : (
              <>
                <span className="auction-mode-tag">🏷️ Osta heti</span>
                <span>{gold(cost / 100)} {listing.discount ? <s>{gold(listing.priceCents / 100)}</s> : null}</span>
              </>
            )}
            {listing.expiresAt && <small>{expired ? 'Myyntiaika päättyi' : `Päättyy ${new Date(expiresAt).toLocaleDateString('fi-FI')}`}</small>}
          </div>
          <div className="auction-actions">
            {isAuction && !listing.own ? (
              <>
                <label className="auction-bid-input">
                  <span>Tarjous (min {gold(minNextBid / 100)})</span>
                  <input
                    type="number"
                    min={(minNextBid / 100).toFixed(2)}
                    max="1000"
                    step="0.05"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="player-button"
                  disabled={blocked || expired || !Number.isInteger(parsedBidCents) || parsedBidCents < minNextBid || balance * 100 < extraBidCost}
                  onClick={() => void trade({ kind: 'bid', listingId: listing.id, bidCents: parsedBidCents })}
                >
                  🔨 Tee tarjous
                </button>
              </>
            ) : (
              <button
                type="button"
                className="player-button"
                disabled={blocked || (listing.own && isAuction && (listing.bidCount ?? 0) > 0) || (!listing.own && balance * 100 < cost)}
                onClick={() => void trade({ kind: listing.own ? 'cancel' : 'buy', listingId: listing.id, expectedPriceCents: cost })}
              >
                {listing.own
                  ? (isAuction && (listing.bidCount ?? 0) > 0 ? 'Tarjouksia tehty' : expired ? 'Palauta varastoon' : 'Peru myynti')
                  : 'Osta heti'}
              </button>
            )}
            {listing.own && discountOpen && marketDiscounts.filter((amount) => amount > (listing.discount ?? 0)).map((amount) => <button key={amount} type="button" className="player-button" disabled={blocked} onClick={() => void trade({ kind: 'discount', listingId: listing.id, discount: amount })}>−{amount} %</button>)}
            {listing.own && !isAuction && !discountOpen && !expired && listing.expiresAt && <small>Alennus aukeaa myyntiajan puolivälissä.</small>}
          </div>
        </li>
      })}
    </ul></div> : <p>{view === 'own' ? 'Sinulla ei ole ilmoituksia.' : 'Myynnissä ei ole tuotteita juuri nyt.'}</p>}
  </section>
}