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
export const merchantValue = (rank) => [50, 100, 200, 400, 800, 1600][tierRank(rank)] ?? 50
export const merchantSalePrice = (rank) => [150, 350, 1000, 2800, 7500, 20000][tierRank(rank)] ?? 150
const ROTATION_TIER_WEIGHTS = [40, 30, 18, 9, 3, 0]

export function merchantSellPayout(rank, { resold = false, duplicateInStock = false, lastPaidCents = 0 } = {}) {
  const normal = merchantValue(rank)
  if (!resold && !duplicateInStock) return normal
  let reduced = Math.max(10, Math.round(normal * 0.6))
  if (Number.isFinite(lastPaidCents) && lastPaidCents > 0) {
    reduced = Math.min(reduced, Math.max(10, Math.floor(lastPaidCents * 0.65)))
  }
  return reduced
}

function merchantHash(text) {
  let hash = 2166136261
  for (const char of String(text)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

/** Compute Mirella's 3-hour shelf pricing with occasional discounts, strictly above buyback value to prevent arbitrage. */
export function merchantOfferPricing(basePriceCents, buybackCents, id, slot) {
  const roll = merchantHash(`disc:${slot}:${id}`) % 100
  const rawDiscount = roll < 10 ? 25 : roll < 22 ? 20 : roll < 35 ? 15 : roll < 45 ? 10 : 0
  const discounted = rawDiscount > 0 ? Math.round((basePriceCents * (100 - rawDiscount)) / 100) : basePriceCents
  const safeFloor = buybackCents + Math.max(10, Math.round(buybackCents * 0.1))
  const priceCents = Math.max(safeFloor, discounted)
  const discount = priceCents < basePriceCents ? Math.round((1 - priceCents / basePriceCents) * 100) : 0
  return { priceCents, originalPriceCents: basePriceCents, discount }
}

export function merchantShelf(cards, now, { consumables = [], itemTierFn = null, maxSlots = 6 } = {}) {
  const slot = merchantRotationSlot(now)
  const playerSold = [...cards]
    .sort((a, b) => merchantHash(`${slot}:${a.id}`) - merchantHash(`${slot}:${b.id}`))
    .slice(0, maxSlots)
    .map((card) => {
      const tier = card.escrow?.hero?.tier ?? (itemTierFn ? itemTierFn(card.packId) : 0)
      const buyback = merchantValue(tier)
      const basePrice = Math.max(merchantSalePrice(tier), Number(card.priceCents) || 0)
      const pricing = merchantOfferPricing(basePrice, buyback, card.id, slot)
      return {
        ...card,
        ...pricing,
        fromPlayer: true,
        rotatingStock: false,
      }
    })

  const remaining = Math.max(0, maxSlots - playerSold.length)
  if (!remaining || !Array.isArray(consumables) || !consumables.length) return playerSold

  // Fill remaining 3h slots with rarity-weighted rotating weapons & equipment (excluding Unique tier so Uniques stay special).
  const eligible = consumables.filter((item) => {
    const tier = itemTierFn ? tierRank(itemTierFn(item.id)) : 0
    return tier < 5
  })
  const weightedOrder = (pool, tag) => [...pool].sort((a, b) => {
    const ta = itemTierFn ? tierRank(itemTierFn(a.id)) : 0
    const tb = itemTierFn ? tierRank(itemTierFn(b.id)) : 0
    const wa = ROTATION_TIER_WEIGHTS[ta] || 1
    const wb = ROTATION_TIER_WEIGHTS[tb] || 1
    // Exponential-key weighted deterministic shuffle: higher weight tiers float to the top more often.
    const ua = Math.max(1e-6, (merchantHash(`rot:${tag}:${slot}:${a.id}`) % 1_000_000) / 1_000_000)
    const ub = Math.max(1e-6, (merchantHash(`rot:${tag}:${slot}:${b.id}`) % 1_000_000) / 1_000_000)
    return Math.pow(ub, 1 / wb) - Math.pow(ua, 1 / wa)
  })
  const weaponsPool = weightedOrder(eligible.filter((item) => item.slot === 'weapon'), 'w')
  const gearPool = weightedOrder(eligible.filter((item) => item.slot !== 'weapon'), 'g')
  const picked = []
  let wi = 0
  let gi = 0
  while (picked.length < remaining && (wi < weaponsPool.length || gi < gearPool.length)) {
    if (picked.length % 2 === 0 && wi < weaponsPool.length) picked.push(weaponsPool[wi++])
    else if (gi < gearPool.length) picked.push(gearPool[gi++])
    else if (wi < weaponsPool.length) picked.push(weaponsPool[wi++])
  }
  const rotating = picked.map((item) => {
    const tier = itemTierFn ? itemTierFn(item.id) : 0
    const buyback = merchantValue(tier)
    const basePrice = merchantSalePrice(tier)
    const id = `mirella-rot-${slot}-${item.id}`
    const pricing = merchantOfferPricing(basePrice, buyback, id, slot)
    return {
      id,
      seller: merchantSeller,
      packId: item.id,
      ...pricing,
      fromPlayer: false,
      rotatingStock: true,
    }
  })

  return [...playerSold, ...rotating]
}