// The same physical prints and op lists as Kätkö, without loading its mutable world
// registry in the overlay or the legacy Workshop. One raid card = one individual.
import beasts from '../katko/beasts.json' with { type: 'json' }
import soldiers from '../katko/soldier35.json' with { type: 'json' }
import guard from '../katko/soldier42.json' with { type: 'json' }
import { tiers } from './heroes.mjs'

export const raidUnits43 = [
  ...beasts.map((card, id) => ({ ...card, id, kind: 'Beast' })), ...soldiers, ...guard,
]

export function raidUnit43(hero) {
  const unit = hero?.katkoUnit
  return Number.isInteger(unit) ? raidUnits43[unit] : undefined
}

// Only the six raid elements participate in the boss resistance table. Keep the
// original element, class and skill on the print; no Hero/gear rarity bonuses.
const elements = {
  Tuli: 'fire', Jää: 'ice', Vesi: 'water', Kulta: 'gold', Salama: 'lightning', Varjo: 'shadow',
  Usva: 'water', Kuu: 'shadow', Uni: 'shadow', Myrkky: 'shadow', Myrsky: 'lightning',
  Rauta: 'gold', Vaski: 'gold', Maa: 'gold', Kivi: 'gold', Metsä: 'water', Elämä: 'water',
}

export function unitStats43(card) {
  return {
    attack: card.atk, vitality: card.hp, speed: card.step, shield: 0,
    heal: card.ops.find(([op]) => op === 'heal')?.[1] ?? 0,
    role: card.class, element: elements[card.element], unarmed: true,
    affinity: card.class, synergy: card.skill, critical: 0, dodge: 0, doubleAttack: 0,
    lootLuck: 0, rarityFind: 0, startShield: 0, guaranteedCritical: false, missChance: 0,
  }
}

export function unitHero43(unit, id) {
  const c = raidUnits43[unit]
  return { id, katkoUnit: unit, name: c.name, tier: tiers.findIndex(t => t.label === c.tier),
    prefix: -1, suffix: -1, skill: c.skill, affinity: c.class, lore: c.lore }
}
