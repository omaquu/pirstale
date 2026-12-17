// Only these editions are ready for players. Legacy inventory remains in storage.
export const releasedOffers = Object.freeze([
  { id: 'equipment', priceCents: 200, limit: 2 },
  { id: 'weapons', priceCents: 350, limit: 2 },
  { id: 'usvavala', priceCents: 500, limit: 1 },
].map(offer => Object.freeze(offer)))
export const releasedPackIds = Object.freeze(releasedOffers.map(offer => offer.id))
export const releasedPack = id => releasedPackIds.includes(id)
export const packRelease = 'usvavala-1'
