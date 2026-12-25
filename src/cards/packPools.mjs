import { supportsTier } from './usvavala.mjs'
import { tiers } from './heroes.mjs'
import { allConsumables, collection, weaponCards } from './equipment.mjs'
import { activeHeroPacks, availableHeroPacks, findHeroPack, heroPackHasCards } from './heroPacks.mjs'
import { cardAllowed, forPack, packAllowed, weightedIndex } from './catalogRules.mjs'
import { classicHeroChance, classicWeaponChance, cardDrawWeight } from './cardDropOdds.mjs'

export const packCounts = { equipment: 3, weapons: 3, classic: 4, themedGear: 2 }

export const betaCardSet = {
  heroes: ['Nyx', 'Kira', 'Lilith', 'Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira'],
  equipment: collection.filter(({ id }) =>
    ['hoodie', 'armor', 'glasses', 'visor', 'cat', 'horns', 'fox', 'tail', 'bat', 'angel'].includes(id)),
  weapons: weaponCards.filter(({ id }) =>
    ['blade', 'shield', 'bow', 'wand', 'relic', 'trident', 'tidecaller'].includes(id)),
}

export function isKnownCatalogCard(id) {
  const [kind, name, rarity] = id.split(':')
  if (kind==='hero' && rarity && !supportsTier(name,tiers.findIndex(t=>t.id===rarity))) return false
  return kind === 'hero'
    ? betaCardSet.heroes.includes(name) || activeHeroPacks.some(pack => pack.heroes.includes(name))
    : allConsumables.some(item => item.id === id)
}

export function packContainsCard(packId, cardId) {
  const [kind, name] = cardId.split(':')
  if (kind==='hero' && !isKnownCatalogCard(cardId)) return false
  const theme = findHeroPack(packId)
  if (kind === 'hero') {
    if (packId === 'beta') return betaCardSet.heroes.includes(name)
    if (packId === 'classic') return activeHeroPacks.some(pack => pack.heroes.includes(name))
    return Boolean(theme?.heroes.includes(name))
  }
  const pool = packId === 'weapons' ? weaponCards
    : packId === 'classic' ? allConsumables
    : packId === 'beta' ? [...betaCardSet.weapons, ...betaCardSet.equipment]
    : packId === 'equipment' || theme ? collection : []
  return pool.some(item => item.id === cardId)
}

export function eligibleGear(cards, rules, unique = []) {
  return cards.filter((item) => !item.questOnly && !unique.includes(item.id) && cardAllowed(item.id, rules))
}

export function drawPack(unique, rarityFind = 0, count = 3, cards = collection, rules) {
  const pool = eligibleGear(cards, rules, unique)
  const loot = []
  while (loot.length < count && pool.length) {
    const index = weightedIndex(pool.map(({ id }) => cardDrawWeight(id, rarityFind, rules)))
    if (index < 0) break
    loot.push(pool.splice(index, 1)[0].id)
  }
  return loot
}

export function classicDrawPools(rules, unique = []) {
  rules = forPack(rules, 'classic')
  return [
    { key: 'hero', weight: classicHeroChance, pool: availableHeroPacks(rules) },
    { key: 'weapon', weight: classicWeaponChance, pool: eligibleGear(weaponCards, rules, unique) },
    { key: 'equipment', weight: 1 - classicHeroChance - classicWeaponChance, pool: eligibleGear(collection, rules, unique) },
  ]
}

export function packHasCards(id, rules) {
  if (!packAllowed(id, rules)) return false
  rules = forPack(rules, id)
  if (id === 'equipment') return eligibleGear(collection, rules).length > 0
  if (id === 'weapons') return eligibleGear(weaponCards, rules).length > 0
  if (id === 'classic') return classicDrawPools(rules).some(({ pool }) => pool.length)
  if (id === 'beta') return heroPackHasCards(betaCardSet, rules) &&
    eligibleGear(betaCardSet.weapons, rules).length > 0 && eligibleGear(betaCardSet.equipment, rules).length > 0
  return availableHeroPacks(rules).some(pack => pack.id === id)
}
