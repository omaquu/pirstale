import {RequestBoard,type CardRequest} from './auction/RequestBoard'
import { releasedPack } from '../cards/packRelease.mjs'
import { packArt } from '../cards/artUrls'
import { katkoPack, katkoPackKinds } from '../viewer/PackKatko43'
import { useKatkoPacks } from './katkoPacks'
import { MiniHeroCard } from '../viewer/HeroCard'
import { CardProvenancePanel } from '../viewer/CardProvenancePanel'
import { EquipmentCardFace, equipmentCardPrint } from '../viewer/EquipmentCardFace'
import { allConsumables, heroUpgradeLevel, itemTier } from '../cards/equipment.mjs'
import { useEffect, useState } from 'react'
import { heroPacks } from '../cards/heroPacks.mjs'
import { assembleCard, type AwakenedGearCard, type PracticeTable } from '../cards/card'
import { auctionTerms, boosterPacks, buyNowTerm, equipmentPack, findShopPack, marketDiscounts, marketTaxPercent, merchantSellPayout, minBidCents, packContents } from './trading.mjs'
import { isBrowserLocalTable } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession } from './account'
import { tiers } from '../cards/heroes.mjs'
import type { RouletteWager } from './roulette.mjs'

export type MarketAction = {
  kind: 'shop' | 'spin' | 'list' | 'buy' | 'bid' | 'cancel' | 'discount' | 'sell' | 'resale' | 'roulette' | 'double' | 'claw' | 'wheel' | 'merchant_quest' | 'request_card' | 'fill_request' | 'cancel_request'
  wanted?: string
  cards?: ({heroId:string}|{itemId:string})[]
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
  awakenedId?: string
  listingId?: string
  packId?: string
  heroId?: string
  slot?: 'global' | 'flash' | 'daily' | 'weekly' | 'monthly'
  questId?: string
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
  sellerName?: string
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
  awakenedGear?: AwakenedGearCard
}
export type MarketLogEntry = {
  id: string
  at: number
  event: 'listed' | 'bid' | 'sold' | 'cancelled'
  mode: 'buy_now' | 'auction'
  itemKind: 'card' | 'gear' | 'pack'
  packId: string
  itemName: string
  tier?: number
  priceCents: number
  actor: string
  sellerName?: string
}
export type ShopStock = {
  resetsAt: number
  offers: {
    id: string
    priceCents: number
    originalPriceCents?: number
    mirellaDiscountPercent?: number
    left: number
  }[]
}
export type MerchantCard = {
  id: string
  packId: string
  priceCents: number
  originalPriceCents?: number
  discount?: number
  mirellaDiscountApplied?: boolean
  stockCount?: number
  supplyMultiplier?: number
  upgradeLevel?: number
  equippedCount?: number
  fromPlayer?: boolean
  rotatingStock?: boolean
  draft?: PracticeTable['ownDraft']
  condition?: PracticeTable['ownCondition']
  awakenedGear?: AwakenedGearCard
}
export type MirellaQuestRequirement = {
  kind?: 'hero' | 'weapon' | 'gear'
  itemId: string
  heroName?: string
  heroTier?: number
  label: string
  tier: string
  count: number
  owned: number
  satisfied: boolean
}
export type MirellaQuestOffer = {
  id: string
  slot: 'global' | 'flash' | 'daily' | 'weekly' | 'monthly'
  period?: number
  status?: 'active' | 'cooldown'
  isMirellaSpecial: boolean
  title: string
  description: string
  requirements: MirellaQuestRequirement[]
  reward?:
    | { kind: 'pack'; packId: string; count: number; label: string; fromMystery?: boolean }
    | { kind: 'item'; itemId: string; tier: string; label: string; fromMystery?: boolean }
    | { kind: 'mystery'; minTier: string; maxTier: string; label: string }
    | { kind: 'mystery_pack'; label: string }
  claimed: boolean
  canClaim: boolean
  resetsAt: number
  durationMinutes?: number
  lastWinnerName?: string
  lastWinnerAt?: number
  lastRewardLabel?: string
  lastQuestTitle?: string
}
export type MirellaQuestBoard = {
  completedCount: number
  favor?: number
  maxFavor?: number
  favorBoostMultiplier?: number
  favorDecaying?: boolean
  favorDecayPerDay?: number
  specialUnlocked: boolean
  specialUnlockTarget: number
  specialChancePercent: number
  monthlySpecialChancePercent?: number
  maxSpecialChancePercent?: number
  maxMonthlySpecialChancePercent?: number
  global?: MirellaQuestOffer
  flash?: MirellaQuestOffer
  daily: MirellaQuestOffer
  weekly: MirellaQuestOffer
  monthly?: MirellaQuestOffer
}
type Trade = (action: MarketAction, onCommitted?: () => void) => Promise<void>

const goldFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
export const gold = (value: number) => `${goldFormat.format(value)} kultaa`
export const packName = (id?: string) => id ? (findShopPack(id)?.name ?? allConsumables.find((entry) => entry.id === id)?.label) : undefined

function formatListedAge(ms: number) {
  const mins = Math.max(0, Math.floor(ms / 60000))
  if (mins < 1) return 'alle min'
  if (mins < 60) return `${mins} min`
  const hours = Math.floor(mins / 60)
  const remMins = mins % 60
  if (hours < 24) return remMins > 0 ? `${hours} t ${remMins} min` : `${hours} t`
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  return remHours > 0 ? `${days} pv ${remHours} t` : `${days} pv`
}

function formatTimeLeft(ms: number) {
  if (ms <= 0) return 'Päättyi'
  if (ms < 60_000) return `${Math.ceil(ms / 1000)} s`
  const mins = Math.ceil(ms / 60000)
  if (mins < 60) return `${mins} min`
  const hours = Math.floor(mins / 60)
  const remMins = mins % 60
  if (hours < 24) return remMins > 0 ? `${hours} t ${remMins} min` : `${hours} t`
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  return remHours > 0 ? `${days} pv ${remHours} t` : `${days} pv`
}

function heroEquippedCount(draft?: PracticeTable['ownDraft']) {
  if (!draft) return 0
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

// Stock groups by print; ownership, equipment and the sale always refer to a physical ID.
function groupSellHeroes(heroes: PracticeTable['heroes']) {
  const stacks = new Map<string, NonNullable<PracticeTable['heroes']>>()
  const seen = new Set<string>()
  for (const row of heroes ?? []) {
    const { id, name, tier } = row.hero
    if (seen.has(id)) continue
    seen.add(id)
    const key = `hero:${name}:${tier}`
    const stack = stacks.get(key)
    if (stack) stack.push(row)
    else stacks.set(key, [row])
  }
  return stacks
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

export function MerchantShop({ stock, balance, blocked, trade, inventory, packs, mirellaDiscountPercent = 0 }: {
  stock?: ShopStock; balance: number; blocked: boolean; trade: Trade; inventory: Record<string, number>; packs: number; mirellaDiscountPercent?: number
}) {
  const [now,setNow] = useState(Date.now)
  const katko = useKatkoPacks()
  const wallet = katko.account
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()),1000); return () => clearInterval(timer) },[])
  const seconds = Math.max(0, Math.ceil(((stock?.resetsAt ?? now) - now)/1000))
  const countdown = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(n => String(n).padStart(2,'0')).join(':')
  return <section className="merchant-shop player-panel">
    {mirellaDiscountPercent > 0 && (
      <p className="mirella-vip-banner">👑 Mirellan kauppiaankruunu aktiivinen valitulla hahmolla — saat <strong>−{mirellaDiscountPercent} %</strong> lisäalennuksen puodin normaalivalikoimasta!</p>
    )}
    <>
      {wallet ? <>
      <p className="shelf-reset">Kätkö · valitse yksi päivän pakka · jäljellä <strong>{wallet.packOffer.left}</strong>
        {' · '}{wallet.packOffer.resetsAt > now ? `Uusi valinta ${formatTimeLeft(wallet.packOffer.resetsAt - now)} kuluttua` : 'Päivitetään…'}</p>
      {katko.notice && <p className="shelf-reset" role="status">{katko.notice}</p>}
      </> : <p className="shelf-reset">Kätkö · Ostot vaativat kirjautumisen ja aktiivisen Kätkön.</p>}
      <div className="merchant-shelf" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}}>
        {katkoPackKinds.map(kind => {
          const pack = katkoPack(kind)
          const { left, priceCents } = wallet?.packOffer ?? {left:0,priceCents:0}
          const enough = Math.round(balance * 100) >= priceCents
          return <article className="shelf-offer" key={kind} aria-label={pack.name}>
            <img className="market-foil-pack" alt="" src={pack.cover} />
            <h3>{pack.name}</h3><small>{pack.subtitle}</small>
            {wallet && <span>Omistat {wallet.packs[kind]}</span>}
            <button type="button" className="player-button" disabled={blocked || katko.busy || !left || !enough}
              onClick={() => void katko.buy(kind)}>
              {!wallet ? 'Ei myynnissä juuri nyt' : !left ? 'Päivän pakka ostettu' : `${enough ? 'Osta' : 'Kulta ei riitä'} · ${gold(priceCents / 100)}`}
            </button>
          </article>
        })}
      </div>
    </>
    {stock && <p className="shelf-reset">Ostokiintiö uusiutuu <strong role="timer">{countdown}</strong></p>}
    <div className="merchant-shelf">
      {stock?.offers.filter(offer => releasedPack(offer.id)).map((offer) => {
        const pack = findShopPack(offer.id)
        if (!pack) return null
        const hasVipDisc = Boolean(offer.originalPriceCents && offer.originalPriceCents > offer.priceCents)
        return <article key={offer.id} className={`shelf-offer${hasVipDisc ? ' is-vip-discounted' : ''}`} onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--tilt', ((e.clientX-box.left)/box.width-.5)*18+'deg')
          e.currentTarget.style.setProperty('--pitch', (.5-(e.clientY-box.top)/box.height)*12+'deg')
        }} onPointerLeave={e => { e.currentTarget.style.removeProperty('--tilt'); e.currentTarget.style.removeProperty('--pitch') }}>
          {hasVipDisc && <span className="exchange-pill is-vip">👑 −{offer.mirellaDiscountPercent ?? mirellaDiscountPercent} %</span>}
          <PackArt id={offer.id} />
          <h3>{pack.name}</h3><small>{packContents(offer.id)}</small><span>{offer.left} jäljellä · Omistat {offer.id === equipmentPack.id ? packs : inventory[offer.id] ?? 0}</span>
          <button type="button" className="player-button" disabled={blocked || !offer.left || balance * 100 < offer.priceCents} onClick={() => void trade({ kind: 'shop', packId: offer.id })}>
            {offer.left > 0 ? (
              <>
                Osta · {gold(offer.priceCents / 100)}
                {hasVipDisc && offer.originalPriceCents ? <s className="merchant-old-price"> {gold(offer.originalPriceCents / 100)}</s> : null}
              </>
            ) : 'Loppuunmyyty'}
          </button>
        </article>
      })}
    </div>
  </section>
}

export function MerchantExchange({
  mode,
  cards,
  resetsAt,
  merchantStockKeys = [],
  merchantStockCounts = {},
  merchantGearBought = {},
  heroes,
  gearStock,
  awakenedGear = [],
  blocked,
  trade,
  balance,
}: {
  mode: 'buy' | 'sell'
  cards: MerchantCard[]
  resetsAt?: number
  merchantStockKeys?: string[]
  merchantStockCounts?: Record<string, number>
  merchantGearBought?: Record<string, number>
  heroes: PracticeTable['heroes']
  gearStock: Record<string, number>
  awakenedGear?: AwakenedGearCard[]
  blocked: boolean
  trade: Trade
  balance: number
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const resetSecs = resetsAt ? Math.max(0, Math.ceil((resetsAt - now) / 1000)) : 0
  const resetClock = [Math.floor(resetSecs / 3600), Math.floor(resetSecs / 60) % 60, resetSecs % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  const stockKeySet = new Set(merchantStockKeys)
  const stockCountOf = (stockKey: string) => (
    merchantStockCounts[stockKey] ?? (stockKeySet.has(stockKey) ? 1 : 0)
  )
  const itemTierOf = (id: string) => itemTier(id).tier
  const [selectedCopies, setSelectedCopies] = useState<Record<string, string>>({})
  const offers = mode === 'buy'
    ? cards.map((card) => ({
      ...card,
      heroId: card.draft?.hero?.id,
      awakenedId: undefined as string | undefined,
      copyCount: 1,
      upgradeLevel: card.upgradeLevel ?? (card.draft?.hero ? heroUpgradeLevel(card.draft.hero) : 0),
      equippedCount: card.equippedCount ?? heroEquippedCount(card.draft),
      stockCount: card.stockCount ?? (card.fromPlayer ? 1 : 0),
      reducedBuyback: false,
    }))
    : [
      ...Array.from(groupSellHeroes(heroes), ([stockKey, copies]) => {
        const index = Math.max(0, copies.findIndex(({ hero }) => hero.id === selectedCopies[stockKey]))
        const row = copies[index]!
        const extra = row as typeof row & { merchantResold?: boolean; merchantPaidCents?: number }
        const stockCount = stockCountOf(stockKey)
        const duplicateInStock = stockCount > 0
        const resold = Boolean(extra.merchantResold)
        const payout = merchantSellPayout(row.hero.tier, {
          resold,
          duplicateInStock,
          stockCount,
          lastPaidCents: extra.merchantPaidCents ?? 0,
          hero: row.hero,
          draft: row.draft,
          itemTierFn: itemTierOf,
        })
        return {
          ...row,
          id: row.hero.id,
          heroId: row.hero.id,
          awakenedId: undefined as string | undefined,
          awakenedGear: undefined as AwakenedGearCard | undefined,
          packId: 'card',
          priceCents: payout,
          originalPriceCents: undefined,
          discount: 0,
          fromPlayer: false,
          rotatingStock: false,
          copyCount: copies.length,
          heroStack: { stockKey, copies, index },
          upgradeLevel: heroUpgradeLevel(row.hero),
          equippedCount: heroEquippedCount(row.draft),
          stockCount,
          reducedBuyback: resold || duplicateInStock,
        }
      }),
      ...awakenedGear.flatMap((aw) => {
        const item = allConsumables.find((c) => c.id === aw.itemId)
        if (!item) return []
        const tier = itemTier(item.id).tier
        const stockKey = `item:${item.id}`
        const stockCount = stockCountOf(stockKey)
        const duplicateInStock = stockCount > 0
        const extra = aw as AwakenedGearCard & { merchantResold?: boolean; merchantPaidCents?: number }
        const resold = Boolean(extra.merchantResold)
        const payout = merchantSellPayout(tier, {
          resold,
          duplicateInStock,
          stockCount,
          lastPaidCents: extra.merchantPaidCents ?? 0,
          awakenedGear: aw,
          itemTierFn: itemTierOf,
        })
        return [{
          id: aw.id,
          packId: item.id,
          heroId: undefined,
          awakenedId: aw.id,
          awakenedGear: aw,
          draft: undefined,
          condition: undefined,
          priceCents: payout,
          originalPriceCents: undefined,
          discount: 0,
          fromPlayer: false,
          rotatingStock: false,
          copyCount: 1,
          upgradeLevel: 0,
          equippedCount: 0,
          stockCount,
          reducedBuyback: resold || duplicateInStock,
        }]
      }),
      ...allConsumables.filter((item) => gearStock[item.id] > 0).map((item) => {
        const tier = itemTier(item.id).tier
        const stockKey = `item:${item.id}`
        const stockCount = stockCountOf(stockKey)
        const duplicateInStock = stockCount > 0
        const lastPaidCents = merchantGearBought[item.id] ?? 0
        const resold = lastPaidCents > 0
        const payout = merchantSellPayout(tier, { resold, duplicateInStock, stockCount, lastPaidCents })
        return {
          id: item.id,
          packId: item.id,
          heroId: undefined,
          awakenedId: undefined as string | undefined,
          awakenedGear: undefined as AwakenedGearCard | undefined,
          draft: undefined,
          condition: undefined,
          priceCents: payout,
          originalPriceCents: undefined,
          discount: 0,
          fromPlayer: false,
          rotatingStock: false,
          copyCount: gearStock[item.id] ?? 1,
          upgradeLevel: 0,
          equippedCount: 0,
          stockCount,
          reducedBuyback: resold || duplicateInStock,
        }
      }),
    ]
  const playerSoldCount = mode === 'buy' ? offers.filter((o) => o.fromPlayer).length : 0
  return (
    <section className="merchant-exchange">
      <div className="merchant-exchange-head">
        <h3>{mode === 'buy' ? `Osta (3h kierto · ${offers.length}/10)` : 'Myy'}</h3>
        {mode === 'buy' && resetsAt && (
          <span className="shelf-reset">Vaihtuu <strong role="timer">{resetClock}</strong></span>
        )}
      </div>
      {mode === 'buy' && (
        <p className="merchant-anti-arb-hint">
          2 Mirellan 3h vaihtokorttia + {playerSoldCount}/8 pelaajien myymää korttia. Hinnat ja alennukset elävät varastotilanteen mukaan — myös yleiset kortit kannattaa napata talteen Mirellan tehtäviin!
        </p>
      )}
      {mode === 'sell' && (
        <p className="merchant-anti-arb-hint">
          Valitse pinosta nuolilla myytävä sankari. Myyt vain näkyvän kortin varusteineen. Hintaan vaikuttavat päivitykset, varusteet ja Mirellan varasto.
        </p>
      )}
      {!offers.length && (
        <p>{mode === 'buy' ? 'Kauppiaan korttivalikoima päivittyy pian.' : 'Ei myytäviä kortteja tai varusteita.'}</p>
      )}
      <div className="exchange-grid">
        {offers.map((offer) => {
          const item = allConsumables.find((entry) => entry.id === offer.packId)
          const hasDiscount = mode === 'buy' && (offer.discount ?? 0) > 0 && offer.originalPriceCents && offer.originalPriceCents > offer.priceCents
          const upLvl = offer.upgradeLevel ?? 0
          const eqCount = offer.equippedCount ?? 0
          const supply = offer.stockCount ?? 0
          const stack = 'heroStack' in offer ? offer.heroStack : undefined
          function changeCopy(step: number) {
            if (!stack || blocked) return
            const { copies, index, stockKey } = stack
            const next = copies[(index + step + copies.length) % copies.length]!
            setSelectedCopies((prev) => ({ ...prev, [stockKey]: next.hero.id }))
          }
          return (
            <article key={stack?.stockKey ?? offer.id} className={`exchange-item-card${hasDiscount ? ' is-discounted' : ''}`}>
              <div className="exchange-card-badges">
                {mode === 'buy' && 'mirellaDiscountApplied' in offer && offer.mirellaDiscountApplied && (
                  <span className="exchange-pill is-vip" title="Mirellan kauppiaankruunu antaa −15 % lisäalennuksen">👑 Kruunu −15 %</span>
                )}
                {hasDiscount && <span className="exchange-pill is-discount">ALE −{offer.discount} %</span>}
                {mode === 'buy' && offer.fromPlayer && <span className="exchange-pill is-player">Pelaajan myymä</span>}
                {mode === 'buy' && offer.rotatingStock && <span className="exchange-pill is-mirella">3h valikoima</span>}
                {mode === 'buy' && supply >= 3 && (
                  <span className="exchange-pill is-abundant" title={`Mirellalla ${supply} kpl varastossa — hinta laskenut`}>
                    Varastossa ×{supply}
                  </span>
                )}
                {mode === 'buy' && supply <= 1 && (
                  <span className="exchange-pill is-scarce" title="Harvinainen Mirellan varastossa">
                    Harvinainen
                  </span>
                )}
                {upLvl > 0 && <span className="exchange-pill is-upgrade" title="Päivitetty kortti — nostaa hintaa">⬆ +{upLvl}</span>}
                {eqCount > 0 && <span className="exchange-pill is-gear" title={`${eqCount} kiinnitettyä varustetta — nostaa hintaa`}>⚔ {eqCount}</span>}
                {offer.awakenedGear && (
                  <span className="exchange-pill is-upgrade" title="Päivitetty erikoisominaisuus — nostaa hintaa">
                    {offer.awakenedGear.isMaxed ? '★ MAX' : `✨ ${offer.awakenedGear.qualityPct}%`}
                  </span>
                )}
                {mode === 'sell' && offer.copyCount > 1 && <span className="exchange-pill is-copy" title={`Sinulla on ${offer.copyCount} kpl`}>×{offer.copyCount} kpl</span>}
                {mode === 'sell' && offer.reducedBuyback && (
                  <span className="exchange-pill is-reduced" title={supply > 0 ? `Mirellalla on jo ${supply} kpl varastossa` : 'Aiemmin Mirellalta ostettu kortti'}>
                    {supply > 0 ? `Puodissa ×${supply}` : 'Kierrätys'}
                  </span>
                )}
              </div>
              <div className="exchange-card-wrap">
                {offer.draft
                  ? <MiniHeroCard key={offer.heroId} card={assembleCard(offer.draft, offer.condition)} active={false} disabled={false} />
                  : item && (
                    <div className="collectible item-card" {...equipmentCardPrint(item)}>
                      <EquipmentCardFace
                        item={item}
                        state={offer.awakenedGear ? '✨ Päivitetty' : offer.copyCount > 1 ? `${offer.copyCount} kpl` : item.slot === 'weapon' ? 'Ase' : 'Varuste'}
                        awakenedStats={offer.awakenedGear?.hiddenStats ?? null}
                      />
                    </div>
                  )}
              </div>
              {stack && offer.copyCount > 1 && (
                <div className="exchange-copy-picker" role="group" aria-label="Myytävä kappale">
                  <button type="button" disabled={blocked} aria-label="Edellinen kappale" onClick={() => changeCopy(-1)}>‹</button>
                  <span aria-live="polite">Kortti {stack.index + 1} / {offer.copyCount}</span>
                  <button type="button" disabled={blocked} aria-label="Seuraava kappale" onClick={() => changeCopy(1)}>›</button>
                </div>
              )}
              <button
                type="button"
                className="coin-action exchange-action-btn"
                disabled={blocked || (mode === 'buy' && balance * 100 < offer.priceCents)}
                onClick={() => void trade(mode === 'buy'
                  ? { kind: 'resale', listingId: offer.id, expectedPriceCents: offer.priceCents }
                  : offer.awakenedId
                    ? { kind: 'sell', awakenedId: offer.awakenedId }
                    : { kind: 'sell', heroId: offer.heroId, itemId: item?.id })}
              >
                <span className="exchange-btn-main">{mode === 'buy' ? 'Osta' : 'Myy'} · {gold(offer.priceCents / 100)}</span>
                {hasDiscount && offer.originalPriceCents ? (
                  <s className="merchant-old-price">{gold(offer.originalPriceCents / 100)}</s>
                ) : null}
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function MerchantQuests({
  quests,
  blocked,
  trade,
}: {
  quests?: MirellaQuestBoard
  blocked: boolean
  trade: Trade
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  if (!quests) {
    const loggedIn = Boolean(playerSession() || isTwitchExtension() || isBrowserLocalTable())
    return (
      <section className="merchant-quests">
        <p className="merchant-anti-arb-hint">
          {loggedIn
            ? 'Mirellan tehtäviä ei vielä saatu API-palvelimelta — päivitä ja käynnistä API-palvelin uudelleen nähdäksesi päivittäiset, viikoittaiset ja kuukausittaiset tehtävät.'
            : 'Kirjaudu sisään Twitch- tai Kick-tilillä nähdäksesi Mirellan päivittäiset, viikoittaiset ja kuukausittaiset tehtävät.'}
        </p>
      </section>
    )
  }

  const tierColorMap: Record<string, string> = {
    common: '#b2bdc7',
    uncommon: '#5ce08d',
    rare: '#66b2ff',
    epic: '#c77dff',
    legendary: '#f2c15a',
    unique: '#7ef2de',
  }

  const renderQuestCard = (quest: MirellaQuestOffer) => {
    const reward = quest.reward
    const rewardItem = reward?.kind === 'item'
      ? allConsumables.find((c) => c.id === reward.itemId)
      : undefined
    const leftText = formatTimeLeft(quest.resetsAt - now)

    if (quest.slot === 'global' && quest.status === 'cooldown') {
      return (
        <article key={quest.id} className="mirella-quest-card is-global is-global-cooldown">
          <div className="mirella-quest-head">
            <div className="mirella-quest-badges">
              <span className="mirella-q-pill is-global">🌍 Globaali haaste</span>
              <span className="mirella-q-pill is-done">🏆 Voitettu</span>
            </div>
            <span className="mirella-q-timer">Seuraava haaste {leftText}</span>
          </div>
          <h4 className="mirella-quest-title">
            🏆 {quest.lastWinnerName || 'Seikkailija'} oli nopein!
          </h4>
          <p className="mirella-quest-desc">
            Edellisen globaalin haasteen ({quest.lastQuestTitle || 'Suurhaaste'}) lunasti <strong>{quest.lastWinnerName || 'Seikkailija'}</strong> ja vei palkinnon: <strong>{quest.lastRewardLabel || 'Erikoispalkinto'}</strong>. Mirella valmistelee seuraavaa maailmanlaajuista haastetta!
          </p>
        </article>
      )
    }

    if (quest.slot === 'flash' && quest.status === 'cooldown') {
      return (
        <article key={quest.id} className="mirella-quest-card is-flash is-flash-cooldown">
          <div className="mirella-quest-head">
            <div className="mirella-quest-badges">
              <span className="mirella-q-pill is-flash">⚡ Pikaquest</span>
              <span className="mirella-q-pill is-mystery">⏳ Tauolla</span>
            </div>
            <span className="mirella-q-timer">Alkaa {leftText}</span>
          </div>
          <h4 className="mirella-quest-title">⚡ {quest.title}</h4>
          <p className="mirella-quest-desc">{quest.description}</p>
        </article>
      )
    }

    return (
      <article
        key={quest.id}
        className={`mirella-quest-card${quest.slot === 'global' ? ' is-global' : ''}${quest.slot === 'flash' ? ' is-flash' : ''}${quest.isMirellaSpecial ? ' is-special' : ''}${quest.claimed ? ' is-claimed' : ''}${quest.canClaim ? ' is-ready' : ''}`}
      >
        <div className="mirella-quest-head">
          <div className="mirella-quest-badges">
            <span className={`mirella-q-pill is-${quest.slot}`}>
              {quest.slot === 'global'
                ? '🌍 Globaali · Nopein voittaa!'
                : quest.slot === 'flash'
                  ? '⚡ Pikaquest'
                  : quest.slot === 'daily'
                    ? '☀ Päivittäinen'
                    : quest.slot === 'weekly'
                      ? '★ Viikkotehtävä'
                      : '👑 Kuukausitehtävä'}
            </span>
            {quest.isMirellaSpecial && (
              <span className="mirella-q-pill is-special">✦ Mirellan erikoiskokoelma</span>
            )}
            {reward?.kind === 'mystery' && (
              <span className="mirella-q-pill is-mystery">🔮 Mysteerikortti</span>
            )}
            {reward?.kind === 'mystery_pack' && (
              <span className="mirella-q-pill is-mystery">🎁 Mysteeripakka</span>
            )}
            {quest.claimed && <span className="mirella-q-pill is-done">✓ Suoritettu</span>}
          </div>
          <span className="mirella-q-timer">
            {quest.slot === 'global'
              ? `Vaihtuu jos ei suoriteta: ${leftText}`
              : quest.slot === 'flash'
                ? quest.claimed
                  ? `Seuraava ${leftText}`
                  : `⏳ Aikaa ${leftText}`
                : `Uusiutuu ${leftText}`}
          </span>
        </div>

        <h4 className="mirella-quest-title">{quest.title}</h4>
        <p className="mirella-quest-desc">”{quest.description}”</p>

        <div className="mirella-quest-body">
          {quest.claimed ? (
            <div className="mirella-quest-done-overlay">
              <span className="mirella-quest-done-seal">✓ SUORITETTU</span>
              <p className="mirella-quest-done-sub">
                Lunastettu palkinto: <strong>{reward?.label ?? 'Palkinto'}</strong>
              </p>
              <span className="mirella-quest-done-next">
                Seuraava tehtävä {leftText} päästä
              </span>
            </div>
          ) : (
            <div className="mirella-quest-reqs">
              <span className="mirella-q-section-label">Toimitettavat kortit:</span>
              <ul className="mirella-q-req-list">
                {quest.requirements.map((req) => (
                  <li
                    key={req.itemId}
                    className={req.satisfied ? 'is-ok' : 'is-missing'}
                    title={req.kind === 'hero' ? 'Vain päivittämättömät, varustamattomat ja ei-aktiiviset ylimääräiset hahmokortit kelpaavat' : undefined}
                  >
                    <span className="mirella-q-dot" style={{ background: tierColorMap[req.tier] ?? '#b2bdc7' }} />
                    <span className="mirella-q-req-name">
                      {req.label}
                      {req.kind === 'hero' && <em className="mirella-q-kind is-hero">Hahmo</em>}
                      {req.kind === 'weapon' && <em className="mirella-q-kind is-weapon">Ase</em>}
                    </span>
                    <strong className="mirella-q-req-count">
                      {req.owned} / {req.count}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mirella-quest-reward">
            <span className="mirella-q-section-label">{quest.claimed ? 'Saatu palkinto:' : 'Palkinto:'}</span>
            {reward?.kind === 'item' && rewardItem ? (
              <div className="mirella-q-reward-card-wrap">
                <div className="collectible item-card" {...equipmentCardPrint(rewardItem)}>
                  <EquipmentCardFace
                    item={rewardItem}
                    state={reward.fromMystery ? '🔮 Paljastui!' : quest.isMirellaSpecial ? '✦ Mirella' : rewardItem.slot === 'weapon' ? 'Ase' : 'Varuste'}
                  />
                </div>
              </div>
            ) : reward?.kind === 'mystery' ? (
              <div className="mirella-mystery-card" aria-label={reward.label}>
                <img
                  src={`${import.meta.env.BASE_URL}cards/nyx/usvavala/reverse.webp`}
                  alt=""
                  className="mirella-mystery-back"
                />
                <span className="mirella-mystery-q" aria-hidden="true">?</span>
                <div className="mirella-mystery-caption">
                  <strong>Mysteerikortti</strong>
                  <small>Rare – Legendary</small>
                </div>
              </div>
            ) : reward?.kind === 'mystery_pack' ? (
              <div className="mirella-mystery-card is-mystery-pack" aria-label={reward.label}>
                <img
                  src={`${import.meta.env.BASE_URL}cards/nyx/usvavala/reverse.webp`}
                  alt=""
                  className="mirella-mystery-back"
                />
                <span className="mirella-mystery-q" aria-hidden="true">?</span>
                <div className="mirella-mystery-caption">
                  <strong>Mysteeripakka</strong>
                  <small>1–2× korttipakka</small>
                </div>
              </div>
            ) : reward?.kind === 'pack' ? (
              <div className="mirella-q-reward-pack">
                <PackArt id={reward.packId} />
                <strong>{reward.fromMystery ? `🔮 ${reward.label}` : reward.label}</strong>
                <small>{packContents(reward.packId)}</small>
              </div>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          className="coin-action mirella-quest-claim-btn"
          disabled={blocked || quest.claimed || !quest.canClaim}
          onClick={() => void trade({ kind: 'merchant_quest', slot: quest.slot, questId: quest.id })}
        >
          {quest.claimed ? `✓ Suoritettu · Seuraava ${leftText}` : 'Toimita'}
        </button>
      </article>
    )
  }

  const favor = Math.max(0, Math.min(quests.maxFavor ?? 100, quests.favor ?? Math.min(100, quests.completedCount * 20)))
  const maxFavor = quests.maxFavor ?? 100
  const favorPct = Math.round((favor / maxFavor) * 100)
  const favorRankLabel = favor >= 85
    ? 'Mirellan suosikki'
    : favor >= 55
      ? 'Luottoasiakas'
      : favor >= 25
        ? 'Vakiokävijä'
        : 'Uusi tuttavuus'
  const dailyChance = quests.specialChancePercent ?? 1
  const monthlyChance = quests.monthlySpecialChancePercent ?? 2
  const maxDailyChance = quests.maxSpecialChancePercent ?? 5
  const maxMonthlyChance = quests.maxMonthlySpecialChancePercent ?? 10
  const boostMult = quests.favorBoostMultiplier ?? Number((1 + (favor / maxFavor) * 4).toFixed(2))

  return (
    <section className="merchant-quests">
      <div className="mirella-quests-wings">
        <div className="mirella-quests-left-wing">
          <div className={`mirella-loyalty-bar${quests.favorDecaying ? ' is-decaying' : ''}`}>
            <div className="mirella-favor-top">
              <div>
                <strong>Mirellan suosio · {favorRankLabel}</strong>
                <small>
                  Tehtävät, ostot ja myynnit nostavat suosiota — tauko tehtävistä laskee mittaria.
                </small>
              </div>
              <span className={`mirella-loyalty-pill${favor >= 55 ? ' is-unlocked' : ''}${quests.favorDecaying ? ' is-decaying' : ''}`}>
                {quests.favorDecaying ? '▼ ' : favor > 0 ? '▲ ' : ''}{favor} / {maxFavor}
              </span>
            </div>

            <div className="mirella-favor-meter" role="progressbar" aria-label="Mirellan suosio" aria-valuenow={favor} aria-valuemin={0} aria-valuemax={maxFavor}>
              <div className="mirella-favor-fill" style={{ width: `${favorPct}%` }} />
              <span className="mirella-favor-tick" style={{ left: '25%' }} />
              <span className="mirella-favor-tick" style={{ left: '50%' }} />
              <span className="mirella-favor-tick" style={{ left: '75%' }} />
            </div>

            <div className="mirella-favor-meta">
              <span>
                ✦ Mirellan erikoiskortit (<strong>{boostMult.toFixed(1).replace('.', ',')}×</strong> boosti): <strong>{dailyChance.toFixed(1).replace('.', ',')} %</strong> (päivä/viikko, max {maxDailyChance} %) · <strong>{monthlyChance.toFixed(1).replace('.', ',')} %</strong> (kk, max {maxMonthlyChance} %)
              </span>
              {quests.favorDecaying && (
                <span className="mirella-favor-warn">▼ Laskee (−{quests.favorDecayPerDay ?? 6}/pv) — suorita tehtävä pysäyttääksesi!</span>
              )}
            </div>
          </div>

          <div className="mirella-quests-grid">
            {quests.flash && renderQuestCard(quests.flash)}
            {renderQuestCard(quests.daily)}
            {renderQuestCard(quests.weekly)}
            {quests.monthly && renderQuestCard(quests.monthly)}
          </div>
        </div>

        <div className="mirella-quests-center-gap" aria-hidden="true" />

        <div className="mirella-quests-right-wing">
          {quests.global && (
            <div className="mirella-global-slot">
              {renderQuestCard(quests.global)}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function AuctionHouse({
  listings, cardRequests, pendingHero,
  marketLog = [],
  heroes,
  gearStock = {},
  awakenedGear = [],
  inventory,
  packs,
  active,
  balance,
  blocked,
  trade,
  onView,
  hallCollapsed = false,
  onToggleHall,
}: {
  listings: Listing[]
  cardRequests?: CardRequest[]
  pendingHero?: string
  marketLog?: MarketLogEntry[]
  heroes: PracticeTable['heroes']
  gearStock?: Record<string, number>
  awakenedGear?: AwakenedGearCard[]
  inventory: Record<string, number>
  packs: number
  active?: string | null
  balance: number
  blocked: boolean
  trade: Trade
  onView: (view: 'browse' | 'sell' | 'own' | 'inspect') => void
  hallCollapsed?: boolean
  onToggleHall?: () => void
}) {
  const [view, setView] = useState<'browse' | 'sell' | 'own' | 'log' | 'requests'>('browse')
  const [filter, setFilter] = useState<'all' | 'card' | 'weapon' | 'gear' | 'pack'>('all')
  const [saleFilter, setSaleFilter] = useState<'all' | 'auction' | 'buy_now'>('all')
  const [rarityFilter, setRarityFilter] = useState<'all' | number>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'cheapest' | 'expensive' | 'ending'>('newest')
  const [search, setSearch] = useState('')
  const [showOwnInBrowse, setShowOwnInBrowse] = useState(true)
  const [logEventFilter, setLogEventFilter] = useState<'all' | 'sold' | 'listed' | 'bid' | 'cancelled'>('all')
  const [logSearch, setLogSearch] = useState('')
  const [sellCategory, setSellCategory] = useState<'all' | 'card' | 'gear' | 'pack'>('all')
  const [selection, setSelection] = useState('')
  const [target, setTarget] = useState('')
  const [saleMode, setSaleMode] = useState<'buy_now' | 'auction'>('buy_now')
  const [price, setPrice] = useState('2')
  const [durationDays, setDuration] = useState(7)
  const [bidAmount, setBidAmount] = useState('')
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  const term = saleMode === 'buy_now'
    ? buyNowTerm
    : (auctionTerms.find((item) => item.days === durationDays) ?? auctionTerms[0])
  const priceCents = Math.round(Number(price.replace(',', '.')) * 100)

  const heroCounts = buildHeroCopyCounts(heroes)
  const cards = (heroes ?? []).filter(({ hero, condition }) => !['starter', 'lilith'].includes(hero.id) && !condition?.repairingRounds)
  const sellableGear = allConsumables.filter((item) => (gearStock[item.id] ?? 0) > 0)
  const choices = [...boosterPacks, ...heroPacks].filter((pack) => releasedPack(pack.id) && (pack.id === equipmentPack.id ? packs : inventory[pack.id] ?? 0) > 0)
  const ownCount = listings.filter((l) => l.own).length

  const listingMeta = (listing: Listing) => {
    const gearItem = allConsumables.find((entry) => entry.id === listing.packId)
    const kind: 'card' | 'weapon' | 'gear' | 'pack' = listing.card
      ? 'card'
      : gearItem
        ? (gearItem.slot === 'weapon' ? 'weapon' : 'gear')
        : 'pack'
    const tierIndex = listing.card
      ? listing.card.tier
      : gearItem
        ? tiers.findIndex((t) => t.id === itemTier(gearItem.id).tier)
        : -1
    const name = listing.card?.name ?? gearItem?.label ?? packName(listing.packId) ?? listing.packId
    return { gearItem, kind, tierIndex, name }
  }

  const visible = listings
    .filter((listing) => {
      if (view === 'own') {
        if (!listing.own) return false
      } else if (!showOwnInBrowse && listing.own) {
        return false
      }
      const meta = listingMeta(listing)
      if (filter !== 'all' && meta.kind !== filter) return false
      const lMode = listing.mode === 'auction' ? 'auction' : 'buy_now'
      if (saleFilter !== 'all' && lMode !== saleFilter) return false
      if (rarityFilter !== 'all' && meta.tierIndex !== rarityFilter) return false
      const q = search.trim().toLowerCase()
      if (q) {
        const hay = `${meta.name} ${listing.sellerName ?? ''} ${listing.bidderName ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'cheapest') return (a.currentPriceCents ?? a.priceCents) - (b.currentPriceCents ?? b.priceCents)
      if (sortBy === 'expensive') return (b.currentPriceCents ?? b.priceCents) - (a.currentPriceCents ?? a.priceCents)
      if (sortBy === 'ending') return (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity)
      return (b.createdAt ?? 0) - (a.createdAt ?? 0)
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
    if (target.startsWith('aw:')) {
      const aw = awakenedGear.find((e) => e.id === target.slice(3))
      const item = aw ? allConsumables.find((c) => c.id === aw.itemId) : null
      if (!aw || !item) return ''
      return `✨ ${item.label} (${aw.isMaxed ? 'MAX' : `${aw.qualityPct}%`})`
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
    ['browse', `⚖️ Osta & Huuda (${listings.length})`],
    ['sell', '🏷️ Myy varastosta'],
    ['requests', `⇄ Vaihdot ja ostopyynnöt (${cardRequests?.length ?? 0})`],
    ['own', `★ Omat myynnit (${ownCount})`],
    ['log', `📜 Loki${marketLog.length ? ` (${marketLog.length})` : ''}`],
  ] as const

  const filteredLog = marketLog.filter((entry) => {
    if (logEventFilter !== 'all' && entry.event !== logEventFilter) return false
    if (filter !== 'all') {
      if (filter === 'weapon' || filter === 'gear') {
        if (entry.itemKind !== 'gear') return false
      } else if (entry.itemKind !== filter) {
        return false
      }
    }
    const q = logSearch.trim().toLowerCase()
    if (q) {
      const hay = `${entry.itemName} ${entry.actor} ${entry.sellerName ?? ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return <section className={`auction-house auction-house-wings${hallCollapsed ? ' is-collapsed' : ''}`}>
    <div className="auction-topbar-row">
      <nav className="auction-nav" aria-label="Huutokaupan osiot">
        {sections.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className="player-button"
            aria-pressed={!hallCollapsed && view === id}
            onClick={() => {
              if (hallCollapsed && onToggleHall) onToggleHall()
              setView(id)
              onView(id === 'log' || id === 'requests' ? 'browse' : id)
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {onToggleHall && (
        <button type="button" className="player-button auction-hall-toggle" aria-pressed={hallCollapsed} onClick={onToggleHall}>
          {hallCollapsed ? '📋 Avaa huutokauppa' : '👁️ Katsele 3D-salia'}
        </button>
      )}
    </div>

    {!hallCollapsed && <div className="auction-wings">
      {view === 'requests' ? (
        <RequestBoard rows={cardRequests} heroes={heroes} active={active} pending={pendingHero}
          stock={gearStock} balance={balance} blocked={blocked} trade={trade} />
      ) : view === 'log' ? (
        <>
          <aside className="auction-wing auction-wing-left" aria-label="Lokin suodattimet">
            <h3 className="auction-wing-title">📜 Lokin suodattimet</h3>
            <div className="auction-log-controls">
              <nav className="auction-filters" aria-label="Tapahtumatyyppi">
                {([['all', 'Kaikki'], ['sold', '💰 Myydyt'], ['listed', '🏷️ Listatut'], ['bid', '🔨 Tarjoukset'], ['cancelled', '↩️ Perutut']] as const).map(([id, label]) =>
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
            <p className="auction-wing-hint">
              Näytetään {filteredLog.length} / {marketLog.length} tapahtumaa.
            </p>
          </aside>
          <div className="auction-wing-center" aria-hidden="true" />
          <aside className="auction-wing auction-wing-right" aria-label="Huutokauppaloki">
            <h3 className="auction-wing-title">⚖️ Tapahtumahistoria</h3>
            {filteredLog.length === 0 ? (
              <p>{marketLog.length === 0 ? 'Huutokaupassa ei ole vielä kirjattuja tapahtumia.' : 'Hakuehdoilla ei löytynyt tapahtumia.'}</p>
            ) : (
              <ul className="auction-log-list">
                {filteredLog.map((entry) => {
                  const badge = entry.event === 'sold'
                    ? (entry.mode === 'auction' ? '🏆 Huutokauppa myyty' : '💰 Myyty')
                    : entry.event === 'bid'
                      ? '🔨 Tarjous'
                      : entry.event === 'cancelled'
                        ? '↩️ Peruttu'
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
          </aside>
        </>
      ) : view === 'sell' ? (
        <>
          <aside className="auction-wing auction-wing-left" aria-label="Valitse myytävä tuote">
            <h3 className="auction-wing-title">🏷️ Valitse varastosta</h3>
            <nav className="auction-filters" aria-label="Myytävä kategoria">
              {([
                ['all', `Kaikki (${cards.length + awakenedGear.length + sellableGear.length + choices.length})`],
                ['card', `Hahmot (${cards.length})`],
                ['gear', `Aseet & varusteet (${awakenedGear.length + sellableGear.length})`],
                ['pack', `Pakat (${choices.length})`],
              ] as const).map(([id, label]) => (
                <button type="button" key={id} aria-pressed={sellCategory === id} onClick={() => setSellCategory(id)}>{label}</button>
              ))}
            </nav>

            {cards.length + awakenedGear.length + sellableGear.length + choices.length === 0 ? (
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
                {(sellCategory === 'all' || sellCategory === 'gear') && awakenedGear.map((aw) => {
                  const item = allConsumables.find((c) => c.id === aw.itemId)
                  if (!item) return null
                  const val = `aw:${aw.id}`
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
                          <EquipmentCardFace item={item} state={aw.isMaxed ? '★ MAX' : `✨ ${aw.qualityPct}%`} awakenedStats={aw.hiddenStats} />
                        </div>
                        <span className="market-copy-badge">{aw.isMaxed ? '★ MAX' : `✨ ${aw.qualityPct}%`}</span>
                      </div>
                      <small>✨ {item.label}</small>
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
          </aside>
          <div className="auction-wing-center" aria-hidden="true" />
          <aside className="auction-wing auction-wing-right" aria-label="Myyntiasetukset">
            <h3 className="auction-wing-title">💰 Myynti-ilmoitus</h3>
            <form className="auction-form" onSubmit={(event) => {
              event.preventDefault()
              if (!target || blocked || !Number.isInteger(priceCents) || priceCents < 1) return
              const itemPayload = target.startsWith('card:')
                ? { heroId: target.slice(5) }
                : target.startsWith('aw:')
                  ? { awakenedId: target.slice(3) }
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
                {selectedSellLabel ? <>Valittu: <strong>{selectedSellLabel}</strong></> : 'Valitse vasemmalta myytävä kortti tai pakka.'}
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

              <p className="auction-wing-hint">
                Listausmaksu {gold(term.feeCents / 100)}. Myydystä tuotteesta peritään {marketTaxPercent} % vero.
                {saleMode === 'auction' ? ' Korkein tarjous voittaa huutokaupan päättyessä; ylitetyt tarjoukset palautetaan automaattisesti.' : ' Osta heti -ilmoitus pysyy myynnissä 12 kk kerrallaan.'}
              </p>
              <button className="player-button" disabled={blocked || !target || !Number.isInteger(priceCents) || priceCents < 1 || balance * 100 < term.feeCents}>
                {saleMode === 'auction' ? '🔨 Käynnistä huutokauppa' : '🏷️ Laita Osta heti -myyntiin (12 kk)'}
              </button>
            </form>
          </aside>
        </>
      ) : (
        <>
          <aside className="auction-wing auction-wing-left" aria-label="Myytävät kohteet ja suodattimet">
            <h3 className="auction-wing-title">
              {view === 'own' ? `★ Omat myynnit (${visible.length})` : `⚖️ Myynnissä (${visible.length})`}
            </h3>
            <div className="auction-filter-bars">
              <nav className="auction-filters" aria-label="Tuoteryhmä">
                {([['all', 'Kaikki'], ['card', 'Hahmot'], ['weapon', 'Aseet'], ['gear', 'Varusteet'], ['pack', 'Pakat']] as const).map(([id, name]) =>
                  <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
              </nav>
              <div className="auction-filter-extras">
                <nav className="auction-filters" aria-label="Kauppatapa">
                  {([['all', 'Kaikki'], ['auction', '🔨 Huutokauppa'], ['buy_now', '🏷️ Osta heti']] as const).map(([id, name]) =>
                    <button type="button" key={id} aria-pressed={saleFilter === id} onClick={() => setSaleFilter(id)}>{name}</button>)}
                </nav>
                <select
                  className="auction-select"
                  aria-label="Harvinaisuus"
                  value={rarityFilter === 'all' ? 'all' : String(rarityFilter)}
                  onChange={(e) => setRarityFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                >
                  <option value="all">Kaikki harvinaisuudet</option>
                  {tiers.map((t, idx) => <option key={t.id} value={idx}>{t.label}</option>)}
                </select>
                <select
                  className="auction-select"
                  aria-label="Järjestys"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                >
                  <option value="newest">Uusimmat ensin</option>
                  <option value="cheapest">Halvin ensin</option>
                  <option value="expensive">Kallein ensin</option>
                  <option value="ending">Päättyy pian</option>
                </select>
                <input
                  type="search"
                  className="auction-log-search"
                  placeholder="Hae tuotetta tai myyjää…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {view === 'browse' && ownCount > 0 && (
                  <label className="auction-own-toggle">
                    <input type="checkbox" checked={showOwnInBrowse} onChange={(e) => setShowOwnInBrowse(e.target.checked)} />
                    <span>Näytä omat ({ownCount})</span>
                  </label>
                )}
              </div>
            </div>

            {visible.length > 0 ? (
              <div className="auction-tiles">{visible.map((listing) => {
                const meta = listingMeta(listing)
                const gearItem = meta.gearItem
                const isAuction = listing.mode === 'auction'
                const tierObj = meta.tierIndex >= 0 ? tiers[meta.tierIndex] : null
                return <button type="button" key={listing.id} className={`auction-item-tile${listing.own ? ' is-own' : ''}`} aria-pressed={selected.id === listing.id} onClick={() => { setSelection(listing.id); onView('inspect') }}>
                  <div className="auction-tile-visual">
                    {listing.card?.draft
                      ? <MiniHeroCard card={assembleCard(listing.card.draft, listing.card.condition)} active={false} disabled />
                      : gearItem
                        ? <div className="collectible item-card auction-tile-gear" {...equipmentCardPrint(gearItem)}><EquipmentCardFace item={gearItem} awakenedStats={listing.awakenedGear?.hiddenStats ?? null} /></div>
                        : listing.card ? <span className="auction-card-icon">✦</span> : <PackArt id={listing.packId} />}
                    {listing.own && <span className="market-active-badge">★ Oma</span>}
                    {tierObj && <span className="auction-rarity-pill" style={{ borderColor: tierObj.color, color: tierObj.color }}>{tierObj.label}</span>}
                  </div>
                  <strong className="auction-tile-name">{meta.name}</strong>
                  <span className="auction-tile-seller">
                    {listing.own ? 'Sinun myyntisi' : `Myyjä: ${listing.sellerName || 'Pelaaja'}`}
                  </span>
                  <span className="auction-tile-age">
                    ⏱ Myynnissä {formatListedAge(now - listing.createdAt)}
                  </span>
                  <small className="auction-tile-price">
                    {isAuction ? '🔨 ' : '🏷️ '}
                    {gold(listing.currentPriceCents / 100)}
                    {isAuction && (listing.bidCount ?? 0) > 0 ? ` (${listing.bidCount})` : ''}
                  </small>
                </button>
              })}</div>
            ) : (
              <p className="auction-wing-hint">
                {view === 'own'
                  ? 'Sinulla ei ole tällä hetkellä aktiivisia myynti-ilmoituksia.'
                  : listings.length === 0
                    ? 'Huutokaupassa ei ole tällä hetkellä aktiivisia myynti-ilmoituksia. (Lokissa näkyvät aiemmat listaukset on jo myyty tai peruttu.)'
                    : 'Hakuehdoilla ei löytynyt aktiivisia myyntikohteita.'}
              </p>
            )}
          </aside>

          <div className="auction-wing-center" aria-hidden="true" />

          <aside className="auction-wing auction-wing-right" aria-label="Valitun kohteen tiedot">
            {selected ? (() => {
              const listing = selected
              const meta = listingMeta(listing)
              const gearItem = meta.gearItem
              const isAuction = listing.mode === 'auction'
              const expiresAt = listing.expiresAt ?? Infinity
              const expired = now >= expiresAt
              const discountOpen = !isAuction && now >= (listing.createdAt + expiresAt) / 2 && !expired
              const cost = listing.currentPriceCents ?? listing.priceCents
              const minNextBid = listing.minNextBidCents ?? minBidCents(listing)
              const parsedBidCents = Math.round(Number(bidAmount.replace(',', '.')) * 100)
              const extraBidCost = listing.ownBid ? parsedBidCents - (listing.bidCents ?? 0) : parsedBidCents
              return (
                <>
                  <h3 className="auction-wing-title">🔍 Kohteen tiedot</h3>
                  <ul className="auction-list auction-inspector">
                    <li key={listing.id}>
                      {listing.card?.draft
                        ? <MiniHeroCard card={assembleCard(listing.card.draft, listing.card.condition)} active={false} disabled />
                        : gearItem
                          ? <div className="collectible item-card" {...equipmentCardPrint(gearItem)}><EquipmentCardFace item={gearItem} awakenedStats={listing.awakenedGear?.hiddenStats ?? null} /></div>
                          : listing.card ? <span className="auction-card-icon" aria-hidden="true">🃏</span> : <PackArt id={listing.packId} />}
                      <div className="auction-details">
                        <strong>{meta.name}</strong>
                        <span>
                          {listing.card
                            ? `Hahmokortti · ${tiers[listing.card.tier]?.label ?? listing.card.tier}`
                            : gearItem
                              ? `${gearItem.slot === 'weapon' ? 'Ase' : 'Varuste'} · ${itemTier(gearItem.id).label}`
                              : 'Avaamaton pakka'}
                        </span>
                        <span className="auction-meta-line">
                          👤 Myyjä: <strong>{listing.own ? `${listing.sellerName || 'Sinä'} (oma)` : (listing.sellerName || 'Pelaaja')}</strong>
                        </span>
                        <span className="auction-meta-line">
                          ⏱ Myynnissä: <strong>{formatListedAge(now - listing.createdAt)}</strong>
                          {listing.expiresAt ? <> · {expired ? 'Myyntiaika päättyi' : `Jäljellä ${formatTimeLeft(expiresAt - now)}`}</> : null}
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
                        {listing.expiresAt && <small>Listattu {new Date(listing.createdAt).toLocaleString('fi-FI', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · Päättyy {new Date(expiresAt).toLocaleDateString('fi-FI')}</small>}
                        {listing.card?.draft?.hero && (
                          <CardProvenancePanel
                            hero={listing.card.draft.hero}
                            currentOwnerFallback={listing.sellerName || 'Myyjä'}
                            compact
                          />
                        )}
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
                  </ul>
                </>
              )
            })() : (
              <>
                <h3 className="auction-wing-title">🏛️ Huutokauppasali</h3>
                <p className="auction-wing-hint">
                  Valitse vasemmalta kohde tarkastellaksesi tai huutaaksesi, tai laita omia korttejasi myyntiin ylävalikosta.
                </p>
                <button type="button" className="player-button" onClick={() => { setView('sell'); onView('sell') }}>
                  🏷️ Laita kortti myyntiin
                </button>
              </>
            )}
          </aside>
        </>
      )}
    </div>}
  </section>
}