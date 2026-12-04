import { activeHeroPacks } from '../cards/heroPacks.mjs'

export const dayMs = 86_400_000
export const listingTerms = [
  { days: 7, feeCents: 25 }, { days: 14, feeCents: 50 }, { days: 30, feeCents: 100 },
]
export const marketDiscounts = [20, 50]
export const marketTaxPercent = 10
export const equipmentPack = { id: 'equipment', name: 'Varustepakka', theme: 'Kolme varustetta', color: '#e8b960' }
export const listingPrice = (listing) => Math.max(1, Math.round(listing.priceCents * (100 - (listing.discount ?? 0)) / 100))

export function shopStock(now, purchases) {
  const day = Math.floor(now / dayMs)
  const start = day % Math.max(1, activeHeroPacks.length)
  const heroOffers = [...activeHeroPacks.slice(start), ...activeHeroPacks.slice(0, start)].slice(0, 3)
  return {
    day,
    resetsAt: (day + 1) * dayMs,
    offers: [...heroOffers, equipmentPack].map((pack) => {
      const equipment = pack.id === equipmentPack.id
      return { id: pack.id, priceCents: equipment ? 125 : 200,
        left: Math.max(0, (equipment ? 2 : 1) - (purchases?.day === day ? purchases.counts?.[pack.id] ?? 0 : 0)) }
    }),
  }
}
