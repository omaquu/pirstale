import { catalogPackWeight, cardAllowed, forPack, heroCatalogId, packAllowed, weightedIndex } from './catalogRules.mjs'
import { tiers } from './heroes.mjs'

import { supportsTier, usvaPack } from './usvavala.mjs'

export const heroPacks = [
  { id: 'cyberpunk', name: 'Cyber', theme: 'Neon ja scifi', color: '#53d8f6', background: 'moon', portrait: 'portrait-astra.webp', heroes: ['Astra', 'Iris'], active: false },
  { id: 'streamer', name: 'On Air', theme: 'Moderni pelaaja ja some', color: '#ee8bcc', background: 'sun', portrait: 'portrait-selene.webp', heroes: ['Selene', 'Mira'], active: false },
  { id: 'vaporwave', name: 'Vapor', theme: 'Värikäs 90-luvun retro', color: '#c89aef', background: 'sun', portrait: 'portrait-lyra.webp', heroes: ['Lyra', 'Iris'], active: false },
  { id: 'dark', name: 'Dark-eGirl', theme: 'Gootti', color: '#ec8098', background: 'goth', portrait: 'portrait-lilith.png', heroes: ['Lilith', 'Vesper'], active: false },
  { id: 'neko', name: 'Neko-eGirl', theme: 'Kissahahmot', color: '#f4bd80', background: 'forest', portrait: 'portrait-photo.webp', heroes: ['Nyx', 'Kira', 'Selia'], active: false },
  usvaPack,
]

export const activeHeroPacks = heroPacks.filter((pack) => pack.active)
export const findHeroPack = (id) => heroPacks.find((pack) => pack.id === id)

export function heroPackHasCards(pack, rules) {
  const drawRules = forPack(rules, rules?.drawPackId ?? pack.id)
  return pack.heroes.some(name => tiers.some((tier,index) => supportsTier(name,index) && cardAllowed(heroCatalogId(name, tier.id), drawRules)))
}

export function availableHeroPacks(rules) {
  return activeHeroPacks.filter(pack => packAllowed(pack.id, rules) && heroPackHasCards(pack, rules))
}

export function rewardHeroPacks(rules) {
  return availableHeroPacks(rules).filter(pack => catalogPackWeight(pack.id, rules) > 0)
}

export function pickRewardHeroPack(packs, rules, random = Math.random) {
  return packs[weightedIndex(packs.map(pack => catalogPackWeight(pack.id, rules)), random)]
}

export function grantHeroPacks(inventory, count, random = Math.random, rules) {
  const next = { ...inventory }
  const packs = rewardHeroPacks(rules)
  for (let i = 0; i < count && packs.length; i++) {
    const pack = pickRewardHeroPack(packs, rules, random)
    next[pack.id] = (next[pack.id] ?? 0) + 1
  }
  return next
}
