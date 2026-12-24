import { fixedHero, printedWeight } from './usvavala.mjs'
import { catalogCardWeight, heroCatalogId, weightedIndex } from './catalogRules.mjs'

export const tiers = [
  { id:'common', label:'Common', color:'#b2bdc7', weight:48 },
  { id:'uncommon', label:'Uncommon', color:'#8bc595', weight:28 },
  { id:'rare', label:'Rare', color:'#88bfff', weight:15 },
  { id:'epic', label:'Epic', color:'#c693f3', weight:7 },
  { id:'legendary', label:'Legendary', color:'#f0be65', weight:1.75 },
  { id:'unique', label:'Unique', color:'#80f2df', weight:.25 },
]
export const prefixes = [
  {name:'Terävä',stat:'attack'}, {name:'Vankkumaton',stat:'shield'}, {name:'Elinvoimainen',stat:'vitality'}
]
export const suffixes = [
  {name:'Aamunkajon suojatti',stat:'heal'}, {name:'Kuutornin kasvatti',stat:'critical'}, {name:'Usvan kulkija',stat:'speed'}
]
export const skills = { nova:'Tähtinova', aura:'Aamukehä' }
export const heroRoles = ['Lähitaistelija', 'Tankki', 'Jousiampuja', 'Taikuri', 'Parantaja']

const ROLE_LORE_TEMPLATES = {
  Jousiampuja: [
    'Pimeyden metsän oksistoissa kasvanut {name} oppi lukemaan tuulen suunnan ennen kuin yksikään jänne ehti soida — siksi hän on nopeampi kuin varjo itse.',
    'Kun usva nousee kuusten väliin, {name} tähtää jo sinne missä peto vasta tulee olemaan. Kaukaa iskiessään hän ei tunne epäröintiä.',
    'Kallioharjanteiden yksinäinen vahti {name} mittaa etäisyydet sydämenlyönneissä; jokainen kaukaisku terävöittää hänen katseensa.',
  ],
  Tankki: [
    'Rautaportin raunioilla kasvanut {name} ei väistänyt koskaan ensimmäistä iskua. Raskas kilpi käsivarrellaan hän murtaa myrskynkin eturivissä.',
    'Katedraalin holvien suojelijana {name} kantaa muiden haavat harteillaan — mitä ankarampi peto, sitä vankemmin hän seisoo joukkueen edessä.',
    'Muiden paetessa tuhkasateesta {name} astuu askeleen eteenpäin; hänen tahtonsa taipuu vasta kun kilpimuuri hänen edessään särkyy.',
  ],
  'Lähitaistelija': [
    'Tornien varjossa taottu {name} viihtyy vasta silloin, kun petojen hengitys tuntuu kasvoilla. Terä kädessään hän ratkaisee lähikohtaamisen yhdellä viillolla.',
    'Kylmän teräksen laulu kulkee {name}n veressä — etulinjan tungoksessa hänen lähitaistelunsa murtaa vahvimmankin panssarin.',
    'Kuutornin kaksintaisteluissa karaistunut {name} ei luota loitsuihin vaan nopeaan terään, joka katkaisee vastustajan puolustuksen läheltä.',
  ],
  Taikuri: [
    'Unohdetun kirjaston kynttilänvalossa {name} oppi sitomaan kipinät ja varjot yhteen. Sauvaa kantaessaan hänen loitsunsa palavat kirkkaammin kuin kuunvalo.',
    'Riimukivien kuiskaus seurasi {name}a lapsuudesta asti — kun hän kanavoi voimansa taikasauvaan, koko areena värähtää sen tahdissa.',
    'Yön arkistojen kasvatti {name} näkee maailman puhtaana energiana; loitsujen virrassa hänestä tulee pysäyttämätön myrsky.',
  ],
  Parantaja: [
    'Aamunkajon luostarissa kasvanut {name} kuulee murtuneen sydämen rytmin jo taistelun melun läpi. Pyhä reliikki kädessään hän nostaa liittolaiset tuhkasta.',
    'Pimeimpinäkin öinä {name} kantoi viimeistä lyhtyä matkalaisille — hänen parantava valonsa vahvistuu aina kun muut tarvitsevat häntä eniten.',
    'Kultaisen kasteen kerääjä {name} sitoo haavat ennen kuin ne ehtivät syvetä; hänen kutsunsa pitää koko joukkueen taistelukykyisenä.',
  ],
}

const DEFAULT_AFFINITY_BY_NAME = {
  Nyx: 'Taikuri',
  Lilith: 'Taikuri',
  Vesper: 'Tankki',
  Lyra: 'Jousiampuja',
  Selene: 'Tankki',
  Selia: 'Taikuri',
  Iris: 'Lähitaistelija',
  Astra: 'Parantaja',
  Mira: 'Taikuri',
  Kira: 'Jousiampuja',
}

function stableHash(str = '') {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function makeHeroLore(name, affinity, seedStr = name) {
  const list = ROLE_LORE_TEMPLATES[affinity] ?? ROLE_LORE_TEMPLATES.Taikuri
  const tmpl = list[stableHash(seedStr) % list.length]
  return tmpl.replace(/\{name\}/g, name)
}

export function heroAffinityOf(hero = starterHero) {
  if (hero?.affinity && ROLE_LORE_TEMPLATES[hero.affinity]) return hero.affinity
  return fixedHero(hero?.name)?.affinity ?? DEFAULT_AFFINITY_BY_NAME[hero?.name] ?? 'Taikuri'
}

export function heroLoreOf(hero = starterHero) {
  if (hero?.lore && typeof hero.lore === 'string') return hero.lore
  if (hero?.id === 'lilith') return lilithHero.lore
  const printed = fixedHero(hero?.name)
  if (printed) return printed.lore
  const affinity = heroAffinityOf(hero)
  return makeHeroLore(hero?.name ?? 'Nyx', affinity, `${hero?.id ?? 'starter'}:${hero?.name ?? 'Nyx'}`)
}

export function roleSynergyBonus(hero = starterHero, activeRole = '') {
  const affinity = heroAffinityOf(hero)
  const empty = { active: false, affinity, label: '', attack: 0, shield: 0, vitality: 0, speed: 0, critical: 0, heal: 0 }
  if (!activeRole || activeRole !== affinity) return empty
  if (affinity === 'Tankki') return { ...empty, active: true, label: 'Luontainen Tankki (+16 HP · +5 Suoja)', vitality: 16, shield: 5 }
  if (affinity === 'Lähitaistelija') return { ...empty, active: true, label: 'Luontainen Lähitaistelija (+5 Hyökk. · +8 HP)', attack: 5, vitality: 8 }
  if (affinity === 'Jousiampuja') return { ...empty, active: true, label: 'Luontainen Jousiampuja (+10% Kritti · +3 Nop.)', critical: 10, speed: 3 }
  if (affinity === 'Parantaja') return { ...empty, active: true, label: 'Luontainen Parantaja (+7 Par. · +4 Suoja)', heal: 7, shield: 4 }
  return { ...empty, active: true, label: 'Luontainen Taikuri (+6 Hyökk. · +5% Kritti)', attack: 6, critical: 5 }
}

export const heroUltimates = {
  Selia: {
    name: 'Varjoliekki',
    kind: 'attack',
    effect: 'shadow/eclipse',
    palette: 'arcane',
    secondaryEffect: 'explosions/plasma-explosion',
    secondaryPalette: 'arcane',
    size: 'large',
    damageMult: 2.25,
    summary: 'Varjoliekki (2.25× hyökkäys)',
  },
  Lilith: {
    name: 'Varjopimennys',
    kind: 'attack',
    effect: 'shadow/eclipse',
    palette: 'neon',
    secondaryEffect: 'explosions/plasma-explosion',
    secondaryPalette: 'arcane',
    size: 'large',
    damageMult: 2.35,
    summary: 'Varjopimennys (2.35× hyökkäys)',
  },
  Nyx: {
    name: 'Tähtisade',
    kind: 'attack',
    effect: 'arcane/star-fall',
    palette: 'arcane',
    secondaryEffect: 'holy/holy-pillar',
    secondaryPalette: 'arcane',
    size: 'large',
    damageMult: 2.25,
    summary: 'Tähtisade (2.25× hyökkäys)',
  },
  Vesper: {
    name: 'Ikirouta',
    kind: 'attack',
    effect: 'ice/blizzard-vortex',
    palette: 'ice',
    secondaryEffect: 'ice/frost-nova',
    secondaryPalette: 'ice',
    secondaryGround: true,
    size: 'large',
    damageMult: 2.25,
    summary: 'Ikirouta (2.25× jääisku)',
  },
  Lyra: {
    name: 'Taisteluhuuto',
    kind: 'buff',
    effect: 'lightning/charge-up',
    palette: 'gold',
    secondaryEffect: 'holy/sunburst',
    secondaryPalette: 'gold',
    secondaryGround: true,
    size: 'large',
    buffAttack: 8,
    buffCrit: 20,
    buffText: 'TAISTELUHUUTO · +8 HYÖKK. +20% KRIT.',
    summary: 'Tiimibuffi (+8 hyökkäys & +20% kritti)',
  },
  Selene: {
    name: 'Kuukilpi',
    kind: 'buff',
    effect: 'holy/divine-shield',
    palette: 'holy',
    secondaryEffect: 'holy/blessing',
    secondaryPalette: 'ice',
    secondaryGround: true,
    size: 'large',
    buffShield: 8,
    shieldGrant: 24,
    cleanse: true,
    buffText: 'KUUKILPI · +24 KILPI & +8 SUOJA',
    summary: 'Tiimikilpi (+24 sininen kilpi, +8 suoja & puhdistus)',
  },
  Iris: {
    name: 'Taivaan Salama',
    kind: 'attack',
    effect: 'lightning/lightning-strike',
    palette: 'volt',
    secondaryEffect: 'lightning/storm-cloud',
    secondaryPalette: 'electric',
    size: 'large',
    damageMult: 2.35,
    summary: 'Taivaan Salama (2.35× salamaisku)',
  },
  Astra: {
    name: 'Aamunkajon Siunaus',
    kind: 'heal_buff',
    effect: 'holy/heal-aoe',
    palette: 'holy',
    secondaryEffect: 'holy/holy-pillar',
    secondaryPalette: 'holy',
    groundPlane: true,
    size: 'large',
    healAll: 18,
    buffAttack: 5,
    shieldGrant: 12,
    buffText: 'AAMUNKAJON SIUNAUS · +18 HP, +12 KILPI & +5 HYÖKK.',
    summary: 'Tiimiparannus (+18 HP, +12 kilpi & +5 hyökkäys)',
  },
  Mira: {
    name: 'Tulimeteori',
    kind: 'attack',
    effect: 'fire/meteor',
    palette: 'fire',
    secondaryEffect: 'explosions/firework-burst',
    secondaryPalette: 'fire',
    size: 'large',
    damageMult: 2.4,
    summary: 'Tulimeteori (2.4× tuli-isku)',
  },
  Kira: {
    name: 'Aarresade',
    kind: 'buff',
    effect: 'holy/sunburst',
    palette: 'gold',
    secondaryEffect: 'holy/blessing',
    secondaryPalette: 'gold',
    secondaryGround: true,
    size: 'large',
    buffCrit: 18,
    buffAttack: 4,
    buffLoot: 25,
    buffText: 'AARRESADE · +18% KRIT. & +25% LUUTTIONNI',
    summary: 'Aarteenmetsästäjä (+18% kritti, +4 hyökk. & +25% luuttionni)',
  },
}
export function heroUltimateOf(name) {
  const ult = fixedHero(name)?.ultimate
  if (ult) return { ...heroUltimates[ult.template], ...ult }
  return heroUltimates[name] ?? heroUltimates.Nyx
}
/** @typedef {{ attack: number, shield: number, vitality: number, critical: number, speed: number, heal: number }} UpgradeStatTotals */
/** @typedef {{ at: number, event: 'found' | 'buy_now' | 'auction' | 'merchant_sell' | 'merchant_buy', owner: string, from?: string, priceCents?: number, source?: string }} CardProvenanceEntry */
/** @typedef {{ foundBy: string, foundAt: number, source?: string, currentOwner: string, transfers: number, history: CardProvenanceEntry[] }} CardProvenance */
/** @type {{ id: string, name: string, tier: number, prefix: number, suffix: number, skill: string, affinity: string, lore?: string, packId?: string, upgradeLevel?: number, upgradeStats?: Partial<UpgradeStatTotals>, provenance?: CardProvenance }} */
export const starterHero = {
  id: 'starter',
  name: 'Nyx',
  tier: 0,
  prefix: -1,
  suffix: -1,
  skill: '',
  affinity: 'Taikuri',
  lore: makeHeroLore('Nyx', 'Taikuri', 'starter:Nyx'),
}
export const lilithHero = {
  id: 'lilith',
  name: 'Lilith',
  tier: 3,
  prefix: 0,
  suffix: 1,
  skill: '',
  affinity: 'Taikuri',
  lore: 'Goth-katedraalin verikuun alla Lilith sitoi riimut mustaan pitsiin. Kun sauva kohoaa hänen kädessään, loitsujen liekit polttavat kirkkaammin kuin tähdet.',
}
export const seliaHero = {
  id: 'selia',
  name: 'Selia',
  tier: 3,
  prefix: -1,
  suffix: -1,
  skill: '',
  affinity: 'Taikuri',
  lore: 'Selia pitää varjoliekkiä kämmenellään, kunnes se löytää kohteensa.',
}

export function heroPortraitFile(name) {
  const printed = fixedHero(name)
  if (printed) return `usvavala/${printed.id}.webp`
  if (name === 'Lilith') return 'portrait-lilith.png'
  if (name === 'Kira') return 'portrait-lyra.webp'
  const key = ['Vesper', 'Lyra', 'Selene', 'Selia', 'Iris', 'Astra', 'Mira'].includes(name) ? name.toLowerCase() : 'photo'
  return `portrait-${key}.webp`
}

const defaultDrawNames = ['Lilith', 'Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira', 'Kira', 'Selia']

/** Expected weights of the joint (name, rarity) draw. A per-rarity card can be tuned independently. */
export function heroDrawRows(names, rarityFind = 0, rules) {
  // Rarity Find shifts drop weights toward higher tiers (Uncommon/Rare/Epic/Legendary/Unique)
  const boost = Math.max(0, Math.min(1.5, rarityFind / 100))
  return tiers.map((row, index) => {
    const base = index === 0 ? Math.max(12, row.weight * (1 - boost * .45)) : row.weight * (1 + boost * index * .32)
    const alternatives = names.map(name => {
      const weight = fixedHero(name) ? printedWeight(name,index) * (base / row.weight) : base
      return { name, weight: weight * catalogCardWeight(heroCatalogId(name, row.id), rules) }
    })
    return { weight: alternatives.reduce((sum, option) => sum + option.weight, 0), alternatives }
  })
}

export function drawHero(id, random = Math.random, rarityFind = 0, pack, rules) {
  const rows = heroDrawRows(pack?.heroes ?? defaultDrawNames, rarityFind, rules)
  const tier = weightedIndex(rows.map(row => row.weight), random)
  if (tier < 0) return null
  const candidates = rows[tier].alternatives
  const name = candidates[weightedIndex(candidates.map(option => option.weight), random)].name
  const pick = (list) => Math.floor(random() * list.length)
  const printed = fixedHero(name)
  const affinity = printed?.affinity ?? (name === 'Kira' ? 'Jousiampuja' : name === 'Selia' ? seliaHero.affinity : heroRoles[pick(heroRoles)])
  const lore = printed?.lore ?? makeHeroLore(name, affinity, `${id}:${name}:${Math.floor(random() * 10000)}`)
  return {
    id,
    name,
    tier,
    affinity,
    lore,
    ...(pack ? { packId: pack.id } : {}),
    prefix: pick(prefixes),
    suffix: tier > 0 ? pick(suffixes) : -1,
    skill: tier >= 4 ? (random() < 0.5 ? 'nova' : 'aura') : '',
  }
}
// Fallback averages for legacy upgraded cards without rolled hero.upgradeStats
const UPGRADE_STEP_FALLBACK = {
  0: { attack: 1.5, shield: 1, vitality: 4.5, critical: 1, heal: 1 },
  1: { attack: 2.5, shield: 1.5, vitality: 7, critical: 1.5, heal: 2 },
  2: { attack: 4, shield: 2, vitality: 11, critical: 2.5, heal: 2.5 },
  3: { attack: 8, shield: 5, vitality: 25, critical: 6, heal: 4 },
}

// Dynamic per-upgrade roll ranges — higher rarities have fewer upgrade chances so their roll range & ceiling are much bigger!
export const UPGRADE_STAT_RANGES = {
  0: { vitality: [2, 7], attack: [0, 3], shield: [0, 2], critical: [0, 2], speed: [0, 1], speedChance: 0.35, heal: [0, 2], nonHealerHealChance: 0.15 },
  1: { vitality: [4, 10], attack: [0, 4], shield: [0, 3], critical: [0, 3], speed: [0, 1], speedChance: 0.5, heal: [0, 3], nonHealerHealChance: 0.2 },
  2: { vitality: [7, 16], attack: [1, 6], shield: [0, 5], critical: [0, 5], speed: [0, 2], speedChance: 0.65, heal: [1, 4], nonHealerHealChance: 0.25 },
  3: { vitality: [15, 32], attack: [3, 11], shield: [1, 7], critical: [2, 9], speed: [1, 3], speedChance: 1.0, heal: [2, 6], nonHealerHealChance: 0.35 },
}

// Native apex bonuses for Legendary (tier 4) & Unique (tier 5) so they are NEVER outscaled by upgraded Common/Rare/Epic!
const APEX_TIER_BONUSES = {
  4: { attack: 11, shield: 7, vitality: 32, critical: 9, speed: 2, heal: 4 },
  5: { attack: 16, shield: 10, vitality: 44, critical: 13, speed: 3, heal: 6 },
}

// Role-based stat roll weights (0.5 = uniform; >0.5 favors higher rolls, <0.5 favors lower rolls).
// Sacrificing a card with strong rolled stats / prefix / suffix shifts these probabilities toward the sacrificed card's stats!
const ROLE_UPGRADE_WEIGHTS = {
  Tankki: { vitality: 0.74, shield: 0.80, attack: 0.42, critical: 0.34, speed: 0.36, heal: 0.14 },
  'Lähitaistelija': { vitality: 0.62, shield: 0.54, attack: 0.76, critical: 0.56, speed: 0.52, heal: 0.14 },
  Jousiampuja: { vitality: 0.44, shield: 0.34, attack: 0.64, critical: 0.80, speed: 0.76, heal: 0.14 },
  Taikuri: { vitality: 0.46, shield: 0.36, attack: 0.78, critical: 0.68, speed: 0.56, heal: 0.22 },
  Parantaja: { vitality: 0.62, shield: 0.58, attack: 0.36, critical: 0.34, speed: 0.52, heal: 0.82 },
}

/**
 * @param {typeof starterHero} [hero]
 * @param {typeof starterHero | null} [sacrificeHero]
 */
export function computeUpgradeBias(hero = starterHero, sacrificeHero = null) {
  const role = heroAffinityOf(hero)
  const baseWeights = ROLE_UPGRADE_WEIGHTS[role] ?? ROLE_UPGRADE_WEIGHTS.Taikuri
  const weights = { ...baseWeights }
  const sacrificeShifts = { vitality: 0, attack: 0, shield: 0, critical: 0, speed: 0, heal: 0 }

  if (sacrificeHero && typeof sacrificeHero === 'object') {
    const addShift = (stat, delta) => {
      if (!stat || !(stat in sacrificeShifts) || delta <= 0) return
      sacrificeShifts[stat] += delta
    }
    const pref = prefixes[sacrificeHero.prefix]
    if (pref?.stat) addShift(pref.stat, pref.stat === 'heal' ? 0.24 : 0.16)
    const suff = suffixes[sacrificeHero.suffix]
    if (suff?.stat) addShift(suff.stat, suff.stat === 'heal' ? 0.30 : 0.16)
    if (sacrificeHero.skill === 'aura') addShift('shield', 0.14)
    if (sacrificeHero.skill === 'nova') addShift('attack', 0.14)

    const sacUp = heroUpgradeBonus(sacrificeHero)
    if (sacUp.heal > 0) addShift('heal', Math.min(0.45, sacUp.heal * 0.22))
    if (sacUp.shield > 0) addShift('shield', Math.min(0.30, sacUp.shield * 0.10))
    if (sacUp.attack > 0) addShift('attack', Math.min(0.30, sacUp.attack * 0.09))
    if (sacUp.vitality > 0) addShift('vitality', Math.min(0.28, sacUp.vitality * 0.025))
    if (sacUp.critical > 0) addShift('critical', Math.min(0.30, sacUp.critical * 0.09))
    if (sacUp.speed > 0) addShift('speed', Math.min(0.30, sacUp.speed * 0.18))

    for (const k of Object.keys(weights)) {
      if (sacrificeShifts[k] > 0) {
        weights[k] = Math.max(0.10, Math.min(0.82, weights[k] + sacrificeShifts[k]))
      }
    }
  }

  return { role, weights, baseWeights, sacrificeShifts }
}

/**
 * @param {typeof starterHero} [hero]
 * @param {typeof starterHero | null} [sacrificeHero]
 */
export function upgradeStatRangesFor(hero = starterHero, sacrificeHero = null) {
  const baseTier = Number(hero?.tier ?? 0)
  const cfg = UPGRADE_STAT_RANGES[baseTier]
  if (!cfg) return null
  const isHealer = heroAffinityOf(hero) === 'Parantaja'
  const bias = computeUpgradeBias(hero, sacrificeHero)
  const expandedHeal = isHealer || bias.weights.heal >= 0.34
  return {
    vitality: cfg.vitality,
    attack: cfg.attack,
    shield: cfg.shield,
    critical: cfg.critical,
    speed: cfg.speed,
    heal: expandedHeal ? [0, Math.max(2, cfg.heal[1])] : [0, 1],
    role: bias.role,
    weights: bias.weights,
    sacrificeShifts: bias.sacrificeShifts,
  }
}

function biasedRandInt(min, max, bias, random) {
  if (max <= min) return min
  const b = Math.max(0.10, Math.min(0.82, Number(bias) || 0.5))
  const exp = (1 - b) / b
  const r = Math.max(0, Math.min(0.9999999, random()))
  const u = Math.pow(r, exp)
  return min + Math.floor(u * (max - min + 1))
}

/**
 * Roll dynamic RPG stat gains for a single successful upgrade step — role-weighted and influenced by the sacrificed card's stats!
 * @param {typeof starterHero} [hero]
 * @param {() => number} [random]
 * @param {typeof starterHero | null} [sacrificeHero]
 */
export function rollUpgradeStatGain(hero = starterHero, random = Math.random, sacrificeHero = null) {
  const baseTier = Number(hero?.tier ?? 0)
  const cfg = UPGRADE_STAT_RANGES[baseTier]
  if (!cfg) return { attack: 0, shield: 0, vitality: 0, critical: 0, speed: 0, heal: 0 }
  const isHealer = heroAffinityOf(hero) === 'Parantaja'
  const { weights } = computeUpgradeBias(hero, sacrificeHero)

  const vitality = biasedRandInt(cfg.vitality[0], cfg.vitality[1], weights.vitality, random)
  const attack = biasedRandInt(cfg.attack[0], cfg.attack[1], weights.attack, random)
  const shield = biasedRandInt(cfg.shield[0], cfg.shield[1], weights.shield, random)
  const critical = biasedRandInt(cfg.critical[0], cfg.critical[1], weights.critical, random)
  const speedChance = Math.max(0.15, Math.min(0.96, cfg.speedChance * (weights.speed / 0.5)))
  const speed = random() < speedChance
    ? biasedRandInt(Math.max(1, cfg.speed[0]), cfg.speed[1], weights.speed, random)
    : 0
  const expandedHeal = isHealer || weights.heal >= 0.34
  const heal = expandedHeal
    ? biasedRandInt(isHealer ? cfg.heal[0] : 0, Math.max(2, cfg.heal[1]), weights.heal, random)
    : (random() < Math.max(cfg.nonHealerHealChance, weights.heal) ? 1 : 0)

  const out = { attack, shield, vitality, critical, speed, heal }
  // Guarantee at least one non-HP combat stat rolls > 0, favoring the hero's strongest weighted stat
  if (out.attack === 0 && out.shield === 0 && out.critical === 0 && out.speed === 0 && out.heal === 0) {
    const combatKeys = ['shield', 'attack', 'critical', 'heal', 'speed']
    combatKeys.sort((a, b) => weights[b] - weights[a])
    const topKey = combatKeys[0]
    out[topKey] = 1
  }
  return out
}

export function addUpgradeStats(prev, gain) {
  const a = prev ?? {}
  const b = gain ?? {}
  return {
    attack: Math.max(0, Math.round(Number(a.attack ?? 0) + Number(b.attack ?? 0))),
    shield: Math.max(0, Math.round(Number(a.shield ?? 0) + Number(b.shield ?? 0))),
    vitality: Math.max(0, Math.round(Number(a.vitality ?? 0) + Number(b.vitality ?? 0))),
    critical: Math.max(0, Math.round(Number(a.critical ?? 0) + Number(b.critical ?? 0))),
    speed: Math.max(0, Math.round(Number(a.speed ?? 0) + Number(b.speed ?? 0))),
    heal: Math.max(0, Math.round(Number(a.heal ?? 0) + Number(b.heal ?? 0))),
  }
}

export function heroUpgradeBonus(hero = starterHero) {
  const baseTier = Number(hero?.tier ?? 0)
  const upgradeLvl = Math.max(0, Math.min(Math.max(0, 4 - baseTier), Math.floor(Number(hero?.upgradeLevel ?? 0) || 0)))
  if (!upgradeLvl) return { level: 0, attack: 0, shield: 0, vitality: 0, critical: 0, speed: 0, heal: 0 }
  const custom = hero?.upgradeStats
  if (custom && typeof custom === 'object') {
    return {
      level: upgradeLvl,
      attack: Math.max(0, Number(custom.attack ?? 0) || 0),
      shield: Math.max(0, Number(custom.shield ?? 0) || 0),
      vitality: Math.max(0, Number(custom.vitality ?? 0) || 0),
      critical: Math.max(0, Number(custom.critical ?? 0) || 0),
      speed: Math.max(0, Number(custom.speed ?? 0) || 0),
      heal: Math.max(0, Number(custom.heal ?? 0) || 0),
    }
  }
  const step = UPGRADE_STEP_FALLBACK[baseTier]
  if (!step) return { level: upgradeLvl, attack: 0, shield: 0, vitality: 0, critical: 0, speed: 0, heal: 0 }
  const speed = baseTier === 3 ? 2 : (upgradeLvl >= 2 ? 1 : 0)
  return {
    level: upgradeLvl,
    attack: Math.round(upgradeLvl * step.attack),
    shield: Math.round(upgradeLvl * step.shield),
    vitality: Math.round(upgradeLvl * step.vitality),
    critical: Math.round(upgradeLvl * step.critical),
    speed,
    heal: heroAffinityOf(hero) === 'Parantaja' ? Math.round(upgradeLvl * step.heal) : 0,
  }
}

export function heroBonuses(hero = starterHero) {
  const mods = { attack: 0, shield: 0, vitality: 0, heal: 0, critical: 0, speed: 0, doubleAttack: 0, lootLuck: 0, rarityFind: 0 }
  const baseTier = Number(hero?.tier ?? 0)
  const magnitude = baseTier + 1
  if (prefixes[hero?.prefix]) mods[prefixes[hero.prefix].stat] += magnitude
  if (suffixes[hero?.suffix]) mods[suffixes[hero.suffix].stat] += magnitude
  const apex = APEX_TIER_BONUSES[baseTier]
  if (apex) {
    mods.attack += apex.attack
    mods.shield += apex.shield
    mods.vitality += apex.vitality
    mods.critical += apex.critical
    mods.speed += apex.speed
    if (heroAffinityOf(hero) === 'Parantaja') mods.heal += apex.heal
  }
  const up = heroUpgradeBonus(hero)
  if (up.level > 0) {
    mods.attack += up.attack
    mods.shield += up.shield
    mods.vitality += up.vitality
    mods.critical += up.critical
    mods.speed += up.speed
    mods.heal += up.heal
  }
  if (hero?.skill === 'aura') mods.shield += 4 + baseTier
  // Epic (tier 3), Legendary (tier 4), Unique (tier 5) heroes naturally gain Double Attack chance!
  if (baseTier >= 3) {
    mods.doubleAttack += baseTier === 3 ? 10 : baseTier === 4 ? 18 : 26
  }
  // Kira (Aarteenmetsästäjä) boosts party loot & rarity odds!
  if (hero?.name === 'Kira') {
    mods.lootLuck += 18 + baseTier * 3
    mods.rarityFind += 16 + baseTier * 3
  }
  return mods
}
export function heroTraits(hero = starterHero) {
  const baseTier = Number(hero?.tier ?? 0)
  const up = heroUpgradeBonus(hero)
  const m = baseTier + 1
  const labels = { attack: 'hyökkäys', shield: 'suoja', vitality: 'HP', heal: 'parannus', critical: 'kriittinen %', speed: 'nopeus' }
  const mods = [prefixes[hero?.prefix], suffixes[hero?.suffix]].filter(Boolean).map((p) => p.name + ' +' + m + ' ' + labels[p.stat])
  if (up.level > 0) {
    const parts = []
    if (up.vitality > 0) parts.push(`+${up.vitality} HP`)
    if (up.attack > 0) parts.push(`+${up.attack} hyökk`)
    if (up.shield > 0) parts.push(`+${up.shield} suoja`)
    if (up.critical > 0) parts.push(`+${up.critical}% kritti`)
    if (up.speed > 0) parts.push(`+${up.speed} nop`)
    if (up.heal > 0) parts.push(`+${up.heal} par`)
    parts.push(`+${up.level} varustepaikka`)
    mods.push(`Päivitetty +${up.level} · ${parts.join(' · ')}`)
  }
  if (hero?.skill === 'nova') mods.push('Tähtinova · joka kolmas isku +' + (12 + hero.tier * 2) + ' vahinkoa')
  if (hero?.skill === 'aura') mods.push('Aamukehä · jatkuva suoja +' + (4 + hero.tier))
  if ((hero?.tier ?? 0) >= 3) {
    const da = hero.tier === 3 ? 10 : hero.tier === 4 ? 18 : 26
    mods.push(`Tuplaisku · ${da}% mahdollisuus iskeä kahdesti`)
  }
  if (hero?.name === 'Kira') {
    mods.push(`Aarteenmetsästäjä · +${18 + (hero.tier ?? 0) * 3}% Luuttionni · +${16 + (hero.tier ?? 0) * 3}% Harvinaisuus`)
  }
  return mods
}

const MAX_PROVENANCE_HISTORY = 40

/**
 * Clean a player display name for card provenance records.
 * @param {unknown} raw
 * @param {string} [fallback]
 */
function cleanProvenanceName(raw, fallback = 'Seikkailija') {
  const cleaned = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 25)
  return cleaned || fallback
}

/**
 * Create initial provenance metadata when a hero card is first found/pulled.
 * @param {string} finderName
 * @param {number} [now]
 * @param {string} [source]
 * @returns {CardProvenance}
 */
export function createCardProvenance(finderName, now = Date.now(), source = 'Korttipakka') {
  const owner = cleanProvenanceName(finderName)
  const at = Number.isFinite(Number(now)) && Number(now) > 0 ? Math.floor(Number(now)) : Date.now()
  return {
    foundBy: owner,
    foundAt: at,
    source,
    currentOwner: owner,
    transfers: 0,
    history: [{ at, event: 'found', owner, source }],
  }
}

/**
 * Ensure a hero card has provenance (used when listing legacy cards that predate provenance).
 * @template {typeof starterHero} T
 * @param {T} hero
 * @param {string} ownerName
 * @param {number} [now]
 * @param {string} [source]
 * @returns {T}
 */
export function ensureCardProvenance(hero, ownerName, now = Date.now(), source = 'Kokoelma') {
  if (!hero) return hero
  if (hero.provenance && typeof hero.provenance === 'object' && hero.provenance.foundBy) return hero
  return {
    ...hero,
    provenance: createCardProvenance(ownerName, now, source),
  }
}

/**
 * Record an ownership transfer on a hero card (buy-now, auction win, Mirella sell/buy).
 * Original finder (foundBy / foundAt) is preserved forever.
 * @template {typeof starterHero} T
 * @param {T} hero
 * @param {{ toOwner: string, fromOwner?: string, event: 'buy_now' | 'auction' | 'merchant_sell' | 'merchant_buy', at?: number, priceCents?: number, source?: string }} transfer
 * @returns {T}
 */
export function appendCardTransfer(hero, transfer) {
  if (!hero) return hero
  const at = Number.isFinite(Number(transfer.at)) && Number(transfer.at) > 0 ? Math.floor(Number(transfer.at)) : Date.now()
  const toOwner = cleanProvenanceName(transfer.toOwner)
  const fromOwner = transfer.fromOwner ? cleanProvenanceName(transfer.fromOwner) : undefined
  const existing = hero.provenance && typeof hero.provenance === 'object' && hero.provenance.foundBy
    ? hero.provenance
    : createCardProvenance(fromOwner || 'Tuntematon', at, 'Kokoelma')
  const prevHistory = Array.isArray(existing.history) ? existing.history : []
  /** @type {CardProvenanceEntry} */
  const entry = {
    at,
    event: transfer.event,
    owner: toOwner,
    ...(fromOwner ? { from: fromOwner } : {}),
    ...(Number.isFinite(Number(transfer.priceCents)) && Number(transfer.priceCents) > 0 ? { priceCents: Math.round(Number(transfer.priceCents)) } : {}),
    ...(transfer.source ? { source: transfer.source } : {}),
  }
  const nextHistory = [...prevHistory, entry]
  const trimmed = nextHistory.length > MAX_PROVENANCE_HISTORY
    ? [nextHistory[0], ...nextHistory.slice(-(MAX_PROVENANCE_HISTORY - 1))]
    : nextHistory
  return {
    ...hero,
    provenance: {
      foundBy: existing.foundBy,
      foundAt: existing.foundAt,
      ...(existing.source ? { source: existing.source } : {}),
      currentOwner: toOwner,
      transfers: (Number(existing.transfers) || 0) + 1,
      history: trimmed,
    },
  }
}
