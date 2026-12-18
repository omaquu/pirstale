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
export const merchantValue = (rank) => [50, 100, 200, 400, 800, 1600][typeof rank === 'number' ? rank : ['common','uncommon','rare','epic','legendary','unique'].indexOf(rank)] ?? 50

export function merchantShelf(cards, now) {
  const day = Math.floor(now / dayMs)
  const score = (id) => {
    let hash = 2166136261
    for (const char of day + id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
    return hash >>> 0
  }
  return [...cards].sort((a, b) => score(a.id) - score(b.id)).slice(0, 6)
}