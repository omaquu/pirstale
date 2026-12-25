import { releasedOffers } from '../cards/packRelease.mjs'
import { findHeroPack } from '../cards/heroPacks.mjs'
import { packHasCards } from '../cards/packPools.mjs'

export const dayMs = 86_400_000
export const buyNowTerm = { days: 365, feeCents: 25, label: '12 kk' }
export const auctionTerms = [
  { days: 7, feeCents: 25 }, { days: 14, feeCents: 50 }, { days: 30, feeCents: 100 },
]
export const listingTerms = [...auctionTerms, buyNowTerm]
export const marketDiscounts = [20, 50]
export const marketTaxPercent = 10
export const minBidCents = (listing) => listing.bidCents > 0
  ? listing.bidCents + Math.max(10, Math.round(listing.bidCents * 0.05))
  : listing.priceCents
export const equipmentPack = { id: 'equipment', name: 'Equipment', theme: 'Kolme varustetta', color: '#e8b960' }
export const weaponPack = { id: 'weapons', name: 'Arsenal', theme: 'Kolme asetta', color: '#ec9d72' }
export const classicPack = { id: 'classic', name: 'Classic-pakka', theme: 'Neljä satunnaista korttia', color: '#a892ec' }
export const betaPack = { id: 'beta', name: 'Beta', theme: 'Beta-kauden kortit', color: '#8ebcf6' }
export const boosterPacks = [equipmentPack, weaponPack, classicPack, betaPack]
export const findShopPack = (id) => boosterPacks.find((pack) => pack.id === id) ?? findHeroPack(id)
export const packContents = (id) => ({
  equipment: '3 varustekorttia',
  weapons: '3 asekorttia',
  classic: '4 korttia · hahmo, ase tai varuste',
  beta: '1 hahmo + 1 ase + 1 varuste',
})[id] ?? '1 hahmo + 2 varustetta'
export const listingPrice = (listing) => Math.max(1, Math.round(listing.priceCents * (100 - (listing.discount ?? 0)) / 100))

export function shopStock(now, purchases, rules) {
  const day = Math.floor(now / dayMs)
  const dailyOffers = releasedOffers
  return {
    day,
    resetsAt: (day + 1) * dayMs,
    offers: dailyOffers.filter(({ id }) => packHasCards(id, rules)).map(({ id, priceCents, limit }) => ({
      id, priceCents, left: Math.max(0, limit - (purchases?.day === day ? purchases.counts?.[id] ?? 0 : 0)),
    })),
  }
}

export const merchantSeller = 'mirella'
export const merchantRotationMs = 3 * 60 * 60 * 1000
export const merchantRotationSlot = (now) => Math.floor(now / merchantRotationMs)
export const merchantNextResetAt = (now) => (merchantRotationSlot(now) + 1) * merchantRotationMs
const TIER_NAMES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique']
const tierRank = (rank) => (typeof rank === 'number' ? rank : Math.max(0, TIER_NAMES.indexOf(String(rank ?? '').toLowerCase())))

// Balanced base buyback (what Mirella pays) and base retail price (in cents) before supply/upgrade/gear adjustments:
// Common: 0.50g / 1.50g | Uncommon: 1.20g / 3.20g | Rare: 3.20g / 8.00g
// Epic: 8.00g / 18.00g  | Legendary: 22.00g / 45.00g | Unique: 42.00g / 80.00g
export const merchantValue = (rank) => [50, 120, 320, 800, 2200, 4200][tierRank(rank)] ?? 50
export const merchantSalePrice = (rank) => [150, 320, 800, 1800, 4500, 8000][tierRank(rank)] ?? 150

// Pack-equivalent rarity odds in basis points (out of 10,000):
// Common 52%, Uncommon 24% (76% combined), Rare 15%, Epic 7%, Legendary 1.75%, Unique 0.25%.
export const MERCHANT_RANDOM_SLOTS = 2
export const MERCHANT_PLAYER_SLOTS = 8
export const MERCHANT_MAX_SLOTS = MERCHANT_RANDOM_SLOTS + MERCHANT_PLAYER_SLOTS
export const MERCHANT_TIER_BPS = [5200, 2400, 1500, 700, 175, 25]

export function rollMerchantTier(rollBps) {
  let acc = 0
  const clamped = ((Math.floor(rollBps) % 10000) + 10000) % 10000
  for (let tier = 0; tier < MERCHANT_TIER_BPS.length; tier++) {
    acc += MERCHANT_TIER_BPS[tier]
    if (clamped < acc) return tier
  }
  return 0
}

/** Canonical stock key for tracking supply of identical cards held by Mirella. */
export function merchantStockKey(cardOrItem) {
  if (!cardOrItem) return ''
  if (cardOrItem.escrow?.hero) return `hero:${cardOrItem.escrow.hero.name}:${cardOrItem.escrow.hero.tier}`
  if (cardOrItem.hero) return `hero:${cardOrItem.hero.name}:${cardOrItem.hero.tier}`
  if (cardOrItem.packId) return `item:${cardOrItem.packId}`
  if (cardOrItem.id) return `item:${cardOrItem.id}`
  return ''
}

/**
 * Dynamic supply multiplier for retail prices:
 * - Scarce (0-1 copies in Mirella's stock): higher price (+8% to +12%)
 * - Balanced (2 copies): 1.00x base price
 * - Abundant (3+ copies): steadily lower price (down to 0.65x when flooded)
 */
export function merchantSupplyMultiplier(stockCount = 1) {
  const n = Math.max(0, Math.floor(Number(stockCount) || 0))
  if (n === 0) return 1.12
  if (n === 1) return 1.08
  if (n === 2) return 1.0
  if (n === 3) return 0.90
  if (n === 4) return 0.82
  if (n === 5) return 0.76
  return Math.max(0.65, Number((0.76 - (n - 5) * 0.03).toFixed(2)))
}

/**
 * Extra value (both buyback & retail) for an awakened loose gear card based on its rarity & roll quality (0–100%).
 * @param {number | string} rank
 * @param {number} [qualityPct]
 */
export function merchantAwakenedGearBonus(rank, qualityPct = 50) {
  const q = Math.max(0, Math.min(100, Number(qualityPct) || 0)) / 100
  const mult = 0.45 + q * 0.65 // +45% at min roll up to +110% at perfect max roll!
  return {
    buybackBonusCents: Math.round(merchantValue(rank) * mult) + 35,
    saleBonusCents: Math.round(merchantSalePrice(rank) * mult) + 75,
  }
}

/**
 * Extra value (both buyback & retail) contributed by a hero card's upgrade level
 * and all attached weapon/equipment cards (plus awakened hidden stats!) so Mirella properly values upgraded & geared cards!
 * @param {{ hero?: any, draft?: any, awakenedGear?: any, itemTierFn?: ((id: string) => any) | null }} [options]
 */
export function merchantCardBonusValues({ hero = null, draft = null, awakenedGear = null, itemTierFn = null } = {}) {
  if (awakenedGear && awakenedGear.itemId) {
    const itemT = itemTierFn ? itemTierFn(awakenedGear.itemId) : 0
    const aw = merchantAwakenedGearBonus(itemT, awakenedGear.qualityPct ?? 50)
    return {
      upgradeLevel: 0,
      equippedCount: 0,
      buybackBonusCents: aw.buybackBonusCents,
      saleBonusCents: aw.saleBonusCents,
    }
  }
  const rank = tierRank(hero?.tier ?? draft?.hero?.tier ?? 0)
  const upgradeLevel = Math.max(0, Math.floor(Number(hero?.upgradeLevel ?? draft?.hero?.upgradeLevel ?? 0) || 0))
  let upgradeBuybackCents = 0
  let upgradeSaleCents = 0
  for (let lvl = 1; lvl <= upgradeLevel; lvl++) {
    upgradeBuybackCents += Math.round(merchantValue(rank) * (0.45 + 0.15 * (lvl - 1))) + lvl * 50
    upgradeSaleCents += Math.round(merchantSalePrice(rank) * (0.40 + 0.15 * (lvl - 1))) + lvl * 100
  }

  const attachedSlots = []
  if (draft?.weapon && typeof draft.weapon === 'string') attachedSlots.push(['weapon', draft.weapon])
  if (draft?.parts && typeof draft.parts === 'object') {
    for (const [slotKey, partId] of Object.entries(draft.parts)) {
      if (typeof partId === 'string' && partId) attachedSlots.push([slotKey, partId])
    }
  }

  let gearBuybackCents = 0
  let gearSaleCents = 0
  for (const [slotKey, itemId] of attachedSlots) {
    const itemT = itemTierFn ? itemTierFn(itemId) : 0
    const hasAwakened = Boolean(draft?.awakenedMods?.[slotKey] && Object.keys(draft.awakenedMods[slotKey]).length > 0)
    const share = hasAwakened ? 0.95 : 0.65
    gearBuybackCents += Math.round(merchantValue(itemT) * share)
    gearSaleCents += Math.round(merchantSalePrice(itemT) * share)
  }

  return {
    upgradeLevel,
    equippedCount: attachedSlots.length,
    buybackBonusCents: upgradeBuybackCents + gearBuybackCents,
    saleBonusCents: upgradeSaleCents + gearSaleCents,
  }
}

/**
 * @param {number | string} rank
 * @param {{
 *   resold?: boolean,
 *   duplicateInStock?: boolean,
 *   stockCount?: number,
 *   lastPaidCents?: number,
 *   hero?: any,
 *   draft?: any,
 *   awakenedGear?: any,
 *   itemTierFn?: ((id: string) => any) | null,
 * }} [options]
 */
export function merchantSellPayout(
  rank,
  {
    resold = false,
    duplicateInStock = false,
    stockCount = undefined,
    lastPaidCents = 0,
    hero = null,
    draft = null,
    awakenedGear = null,
    itemTierFn = null,
  } = {},
) {
  const bonus = merchantCardBonusValues({ hero, draft, awakenedGear, itemTierFn })
  const baseTotal = merchantValue(rank) + bonus.buybackBonusCents
  const effectiveStock = stockCount !== undefined
    ? Math.max(0, Math.floor(Number(stockCount) || 0))
    : (duplicateInStock ? 1 : 0)

  // Dynamic supply buyback factor: scarce items pay 100%, abundant items gradually decrease
  let supplyFactor = 1.0
  if (effectiveStock === 1) supplyFactor = 0.80
  else if (effectiveStock === 2) supplyFactor = 0.70
  else if (effectiveStock === 3) supplyFactor = 0.62
  else if (effectiveStock >= 4) supplyFactor = Math.max(0.50, 0.62 - (effectiveStock - 3) * 0.04)

  if (!resold && effectiveStock === 0) return baseTotal

  let reduced = Math.max(10, Math.round(baseTotal * (resold ? Math.min(supplyFactor, 0.60) : supplyFactor)))
  if (resold && Number.isFinite(lastPaidCents) && lastPaidCents > 0) {
    reduced = Math.min(reduced, Math.max(10, Math.floor(lastPaidCents * 0.65)))
  }
  return reduced
}

function merchantHash(text) {
  let hash = 2166136261
  for (const char of String(text)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

/**
 * Compute Mirella's 3-hour shelf pricing with dynamic supply-based discounts:
 * - Scarce cards (stockCount <= 1): rarely discounted (15% chance, max 15% off)
 * - Balanced cards (stockCount == 2): moderate discount chance (35%, up to 20% off)
 * - Abundant cards (stockCount 3-4): frequent discounts (60%, up to 25% off)
 * - Oversupplied cards (stockCount >= 5): very frequent discounts (80%, up to 30% off)
 * Always strictly above buyback value to prevent arbitrage.
 */
export function merchantOfferPricing(basePriceCents, buybackCents, id, slot, { stockCount = 1 } = {}) {
  const n = Math.max(0, Math.floor(Number(stockCount) || 0))
  const roll = merchantHash(`disc:${slot}:${id}`) % 100
  let rawDiscount = 0
  if (n <= 1) {
    // Scarce: rarely on sale
    rawDiscount = roll < 5 ? 15 : roll < 15 ? 10 : 0
  } else if (n === 2) {
    // Balanced
    rawDiscount = roll < 10 ? 20 : roll < 22 ? 15 : roll < 35 ? 10 : 0
  } else if (n <= 4) {
    // Abundant: often on sale
    rawDiscount = roll < 16 ? 25 : roll < 34 ? 20 : roll < 48 ? 15 : roll < 60 ? 10 : 0
  } else {
    // Oversupply: heavily & frequently discounted
    rawDiscount = roll < 24 ? 30 : roll < 48 ? 25 : roll < 66 ? 20 : roll < 80 ? 15 : 0
  }

  const discounted = rawDiscount > 0 ? Math.round((basePriceCents * (100 - rawDiscount)) / 100) : basePriceCents
  const safeFloor = buybackCents + Math.max(10, Math.round(buybackCents * 0.1))
  const priceCents = Math.max(safeFloor, discounted)
  const discount = priceCents < basePriceCents ? Math.round((1 - priceCents / basePriceCents) * 100) : 0
  return { priceCents, originalPriceCents: basePriceCents, discount }
}

/** Round cents neatly to 5-cent (0.05 gold) increments for clean display prices. */
function roundCleanCents(cents) {
  return Math.max(25, Math.round(cents / 5) * 5)
}

export function merchantShelf(cards, now, { consumables = [], itemTierFn = null, maxPlayerSlots = MERCHANT_PLAYER_SLOTS, randomSlots = MERCHANT_RANDOM_SLOTS } = {}) {
  const slot = merchantRotationSlot(now)

  // Count how many copies of each card key Mirella currently holds across her entire inventory
  const stockCounts = new Map()
  for (const card of cards) {
    const k = merchantStockKey(card)
    if (k) stockCounts.set(k, (stockCounts.get(k) ?? 0) + 1)
  }

  const playerSold = [...cards]
    .sort((a, b) => merchantHash(`${slot}:${a.id}`) - merchantHash(`${slot}:${b.id}`))
    .slice(0, maxPlayerSlots)
    .map((card) => {
      const hero = card.escrow?.hero ?? null
      const draft = card.escrow?.draft ?? null
      const awakenedGear = card.awakenedGear ?? null
      const tier = hero?.tier ?? (itemTierFn ? itemTierFn(card.packId) : 0)
      const stockKey = merchantStockKey(card)
      const stockCount = Math.max(1, stockCounts.get(stockKey) ?? 1)
      const supplyMult = merchantSupplyMultiplier(stockCount)
      const bonus = merchantCardBonusValues({ hero, draft, awakenedGear, itemTierFn })
      const baseBuyback = merchantValue(tier) + bonus.buybackBonusCents
      const dynamicBasePrice = roundCleanCents((merchantSalePrice(tier) + bonus.saleBonusCents) * supplyMult)
      const pricing = merchantOfferPricing(dynamicBasePrice, baseBuyback, card.id, slot, { stockCount })
      return {
        ...card,
        ...pricing,
        stockCount,
        supplyMultiplier: supplyMult,
        upgradeLevel: bonus.upgradeLevel,
        equippedCount: bonus.equippedCount,
        fromPlayer: true,
        rotatingStock: false,
      }
    })

  if (!randomSlots || !Array.isArray(consumables) || !consumables.length) return playerSold

  // Mirella always offers exactly `randomSlots` (2) 3h rotating cards rolled with exact pack-like rarity odds (incl. 0.25% Unique).
  // Quest-only exclusive cards (Mirella's own set) never appear in the random rotating pool.
  const droppableConsumables = consumables.filter((item) => !item.questOnly)
  const weaponsAll = droppableConsumables.filter((item) => item.slot === 'weapon')
  const gearAll = droppableConsumables.filter((item) => item.slot !== 'weapon')
  const picked = []
  const pickedIds = new Set()

  for (let i = 0; i < randomSlots; i++) {
    const tierRoll = merchantHash(`tier:${slot}:${i}`) % 10000
    const rolledTier = rollMerchantTier(tierRoll)
    const preferredPool = i % 2 === 0 ? weaponsAll : gearAll
    const filterByTier = (pool) => pool.filter((item) => {
      if (pickedIds.has(item.id)) return false
      const t = itemTierFn ? tierRank(itemTierFn(item.id)) : 0
      return t === rolledTier
    })
    let candidates = filterByTier(preferredPool)
    if (!candidates.length) candidates = filterByTier(droppableConsumables)
    if (!candidates.length) candidates = preferredPool.filter((item) => !pickedIds.has(item.id))
    if (!candidates.length) candidates = droppableConsumables.filter((item) => !pickedIds.has(item.id))
    if (!candidates.length) break
    const chosen = candidates[merchantHash(`pick:${slot}:${i}:${rolledTier}`) % candidates.length]
    pickedIds.add(chosen.id)
    picked.push(chosen)
  }

  const rotating = picked.map((item) => {
    const tier = itemTierFn ? itemTierFn(item.id) : 0
    const stockCount = stockCounts.get(`item:${item.id}`) ?? 0
    const supplyMult = merchantSupplyMultiplier(stockCount)
    const buyback = merchantValue(tier)
    const basePrice = roundCleanCents(merchantSalePrice(tier) * supplyMult)
    const id = `mirella-rot-${slot}-${item.id}`
    const pricing = merchantOfferPricing(basePrice, buyback, id, slot, { stockCount })
    return {
      id,
      seller: merchantSeller,
      packId: item.id,
      ...pricing,
      stockCount,
      supplyMultiplier: supplyMult,
      upgradeLevel: 0,
      equippedCount: 0,
      fromPlayer: false,
      rotatingStock: true,
    }
  })

  return [...playerSold, ...rotating]
}
