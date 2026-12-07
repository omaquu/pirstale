import { itemTier } from './equipment.mjs'
import { catalogCardWeight } from './catalogRules.mjs'

export function cardDrawWeight(id, rarityFind = 0, rules) {
  const boost = Math.max(0, Math.min(1.5, rarityFind / 100))
  const tier = itemTier(id).tier
  const base = tier === 'unique' ? 1 + boost * 1.4
    : tier === 'legendary' ? 2 * (1 + boost * 1.1) : Math.max(6, 16 * (1 - boost * .25))
  return base * catalogCardWeight(id, rules)
}

/** Probability of seeing one particular card at least once in a weighted pack.
 * Group equally weighted alternatives to sum the possible draws without replacement.
 * The target remains in the pool on every branch on which it hasn't been drawn.
 */
export function packChance(id, pool, count, rarityFind = 0, rules) {
  pool = pool.filter(card => cardDrawWeight(card.id, rarityFind, rules) > 0)
  if (!count || !pool.some(card => card.id === id)) return 0
  const targetWeight = cardDrawWeight(id, rarityFind, rules)
  const others = new Map()
  for (const card of pool) {
    if (card.id === id) continue
    const weight = cardDrawWeight(card.id, rarityFind, rules)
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
  return next(Math.min(count, pool.length), pool.reduce((sum, card) => sum + cardDrawWeight(card.id, rarityFind, rules), 0))
}

export const classicHeroChance = .06
export const classicWeaponChance = .18

/** Match Classic's category re-selection when a depleted Unique-only pool runs out. */
export function classicPackProbability(id, categories, count, rarityFind, rules, heroHitRate = 0) {
  const groups = categories.filter(({ pool }) => pool.length).map(({ key, weight, pool }) => {
    if (key === 'hero') return { weight, ordinary: 1 - heroHitRate, target: heroHitRate, retires: new Map() }
    let ordinary = 0, target = 0
    const retires = new Map()
    for (const card of pool) {
      const cardWeight = cardDrawWeight(card.id, rarityFind, rules)
      if (card.id === id) target = cardWeight
      else if (itemTier(card.id).tier === 'unique') retires.set(cardWeight, (retires.get(cardWeight) ?? 0) + 1)
      else ordinary += cardWeight
    }
    return { weight, ordinary, target, retires }
  })
  if (!groups.some(group => group.target > 0)) return 0
  function chance(draws) {
    if (!draws) return 0
    const totals = groups.map(group => group.ordinary + group.target +
      [...group.retires].reduce((sum, [weight, copies]) => sum + weight * copies, 0))
    const categories = groups.reduce((sum, group, index) => sum + (totals[index] > 0 ? group.weight : 0), 0)
    if (!categories) return 0
    let hit = 0, unchanged = 0
    for (const [index, group] of groups.entries()) {
      if (totals[index] <= 0) continue
      const fraction = group.weight / (categories * totals[index])
      hit += fraction * group.target
      unchanged += fraction * group.ordinary
      if (draws > 1) for (const [weight, copies] of group.retires) {
        if (!copies) continue
        group.retires.set(weight, copies - 1)
        hit += fraction * weight * copies * chance(draws - 1)
        group.retires.set(weight, copies)
      }
    }
    return hit + (draws > 1 && unchanged ? unchanged * chance(draws - 1) : 0)
  }
  return Math.max(0, Math.min(1, chance(count)))
}

/** Classic redraws ordinary cards and retires a Unique once it has been drawn. */
export function classicChance(id, pool, count, rarityFind, categoryChance, rules) {
  pool = pool.filter(card => cardDrawWeight(card.id, rarityFind, rules) > 0)
  if (!pool.some(card => card.id === id)) return 0
  const targetWeight = cardDrawWeight(id, rarityFind, rules)
  const total = pool.reduce((sum, card) => sum + cardDrawWeight(card.id, rarityFind, rules), 0)
  const uniqueOthers = pool.filter(card => card.id !== id && itemTier(card.id).tier === 'unique')
    .map(card => cardDrawWeight(card.id, rarityFind, rules))
  function next(draws, remaining, rares) {
    if (!draws) return 0
    const hit = categoryChance * targetWeight / remaining
    const retire = categoryChance * rares.reduce((sum, weight) => sum + weight, 0) / remaining
    let probability = hit + (1 - hit - retire) * next(draws - 1, remaining, rares)
    if (draws > 1) for (const [index, weight] of rares.entries()) {
      probability += categoryChance * weight / remaining *
        next(draws - 1, remaining - weight, rares.filter((_, candidate) => candidate !== index))
    }
    return probability
  }
  return next(count, total, uniqueOthers)
}
