/** @typedef {'attack'|'heal'|'speed'|'critical'|'dodge'|'doubleAttack'|'lootLuck'|'rarityFind'|'startShield'} PerkStat */
/** @typedef {{ stats?: Partial<Record<PerkStat, number>>, healthPercent?: number, guaranteedCritical?: boolean, missChance?: number, shopDiscountPercent?: number }} Perk */

/** @type {Record<string, Perk>} */
const itemPerks = {
  armor: { stats: { startShield: 10 } },
  dawnweave: {}, // Group shield is resolved by partyAuras.
  ax_dawn_glasses: { stats: { critical: 10 } },
  ax_dawn_head: { stats: { speed: 3 } },
  ax_dawn_tail: { stats: { lootLuck: 12 } },
  angel: { stats: { dodge: 8 } },
  ax_dawn_wings: { stats: { doubleAttack: 12 } },
  relic: { stats: { heal: 5 } },
  aurinkovalli: { stats: { startShield: 12 } },
  yobrokadi: { healthPercent: -20 }, // Group quantity is resolved by partyAuras.
  visor: { stats: { critical: 28, dodge: -10 } },
  ax_eclipse_glasses: { stats: { rarityFind: 28, speed: -3 } },
  ax_eclipse_head: { stats: { startShield: 26, critical: -5 } },
  ax_eclipse_tail: { stats: { lootLuck: 32, dodge: -7 } },
  ax_eclipse_wings: { stats: { dodge: 18 }, healthPercent: -25 },
  tidecaller: { stats: { doubleAttack: 28 }, healthPercent: -15 },
  ajanhaaroittaja: { guaranteedCritical: true, missChance: 30 },
  mirella_coat: { stats: { lootLuck: 14, startShield: 6 } },
  ax_mirella_head: { stats: { rarityFind: 22, lootLuck: 18 }, healthPercent: -12, shopDiscountPercent: 15 },
}

/** @type {Perk} */
const legendaryHero = { stats: { startShield: 8 } }
/** @type {Perk} */
const uniqueHero = { stats: { attack: 12 }, healthPercent: -15 }

export const itemRarityPerk = id => Object.hasOwn(itemPerks, id) ? itemPerks[id] : undefined
export const heroRarityPerk = tier => tier >= 5 ? uniqueHero : tier === 4 ? legendaryHero : undefined

const statLabels = {
  attack: 'hyökkäystä', heal: 'parannusta', speed: 'nopeutta', critical: '%-yks. kriittisiin',
  dodge: '%-yks. väistöön', doubleAttack: '%-yks. tuplaiskuun', lootLuck: '%-yks. saalisonneen',
  rarityFind: '%-yks. harvinaisuuslöytöön', startShield: 'aloituskilpeä raidissa',
}

/** @param {Perk | undefined} perk */
export function rarityPerkText(perk) {
  const bonuses = [], drawbacks = []
  for (const [stat, amount] of Object.entries(perk?.stats ?? {})) {
    const text = `${amount > 0 ? '+' : '−'}${Math.abs(amount)} ${statLabels[stat]}`
    if (amount > 0) bonuses.push(text)
    if (amount < 0) drawbacks.push(text)
  }
  if (perk?.guaranteedCritical) bonuses.push('Jokainen osuva perusisku on kriittinen')
  if (perk?.shopDiscountPercent) bonuses.push(`−${perk.shopDiscountPercent} % lisäalennus Mirellan kaupasta (valitulla hahmolla)`)
  if (perk?.missChance) drawbacks.push(`${perk.missChance} % mahdollisuus hutilyöntiin`)
  if (perk?.healthPercent) drawbacks.push(`−${Math.abs(perk.healthPercent)} % maksimi-HP`)
  return { bonuses, drawbacks }
}

export function missesStrike(stats, random = Math.random) {
  return stats.missChance > 0 && random() * 100 < stats.missChance
}
