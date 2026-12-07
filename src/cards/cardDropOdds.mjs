import { itemTier } from './equipment.mjs'

export function cardDrawWeight(id, rarityFind = 0) {
  const boost = Math.max(0, Math.min(1.5, rarityFind / 100))
  const tier = itemTier(id).tier
  if (tier === 'unique') return 1 + boost * 1.4
  if (tier === 'legendary') return 2 * (1 + boost * 1.1)
  return Math.max(6, 16 * (1 - boost * .25))
}

/** Probability of seeing one particular card at least once in a weighted pack.
 * Group equally weighted alternatives to sum the possible draws without replacement.
 * The target remains in the pool on every branch on which it hasn't been drawn.
 */
export function packChance(id, pool, count, rarityFind = 0) {
  if (!count || !pool.some(card => card.id === id)) return 0
  const targetWeight = cardDrawWeight(id, rarityFind)
  const others = new Map()
  for (const card of pool) {
    if (card.id === id) continue
    const weight = cardDrawWeight(card.id, rarityFind)
    others.set(weight, (others.get(weight) ?? 0) + 1)
  }
  function next(remaining, total) {
    let hit = targetWeight / total
    if (remaining > 1) {
      for (const [weight, copies] of others) {
        if (copies === 0) continue
        others.set(weight, copies - 1)
        hit += weight * copies / total * next(remaining - 1, total - weight)
        others.set(weight, copies)
      }
    }
    return hit
  }
  return next(Math.min(count, pool.length), pool.reduce((sum, card) => sum + cardDrawWeight(card.id, rarityFind), 0))
}

export const classicHeroChance = .06
export const classicWeaponChance = .18

/** Classic redraws ordinary cards and retires a Unique once it has been drawn. */
export function classicChance(id, pool, count, rarityFind, categoryChance) {
  if (!pool.some(card => card.id === id)) return 0
  const targetWeight = cardDrawWeight(id, rarityFind)
  const uniqueWeight = 1 + Math.max(0, Math.min(1.5, rarityFind / 100)) * 1.4
  const total = pool.reduce((sum, card) => sum + cardDrawWeight(card.id, rarityFind), 0)
  const uniqueOthers = pool.filter(card => card.id !== id && itemTier(card.id).tier === 'unique').length
  function next(draws, retired) {
    if (!draws) return 0
    const remaining = total - retired * uniqueWeight
    const hit = categoryChance * targetWeight / remaining
    const retire = categoryChance * (uniqueOthers - retired) * uniqueWeight / remaining
    return hit + (1 - hit - retire) * next(draws - 1, retired) + (retire ? retire * next(draws - 1, retired + 1) : 0)
  }
  return next(count, 0)
}
