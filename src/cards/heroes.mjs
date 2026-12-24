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
/** @type {{ id: string, name: string, tier: number, prefix: number, suffix: number, skill: string, affinity: string, lore?: string, packId?: string, upgradeLevel?: number }} */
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
// Tier-scaled upgrade bonuses per step so higher rarities always keep the edge when maxed:
// Common (+4 max): +4 atk, +4 shd, +12 HP, +4% crit, +1 spd
// Uncommon (+3 max): +6 atk, +3 shd, +15 HP, +6% crit, +1 spd
// Rare (+2 max): +6 atk, +4 shd, +18 HP, +6% crit, +1 spd
// Epic (+1 max): +7 atk, +5 shd, +20 HP, +7% crit, +2 spd
const UPGRADE_STEP_BONUSES = {
  0: { attack: 1, shield: 1, vitality: 3, critical: 1, heal: 1 },
  1: { attack: 2, shield: 1, vitality: 5, critical: 2, heal: 2 },
  2: { attack: 3, shield: 2, vitality: 9, critical: 3, heal: 2 },
  3: { attack: 7, shield: 5, vitality: 20, critical: 7, heal: 3 },
}

export function heroUpgradeBonus(hero = starterHero) {
  const baseTier = Number(hero?.tier ?? 0)
  const upgradeLvl = Math.max(0, Math.min(Math.max(0, 4 - baseTier), Math.floor(Number(hero?.upgradeLevel ?? 0) || 0)))
  const step = UPGRADE_STEP_BONUSES[baseTier]
  if (!upgradeLvl || !step) return { level: 0, attack: 0, shield: 0, vitality: 0, critical: 0, speed: 0, heal: 0 }
  const speed = baseTier === 3 ? 2 : (upgradeLvl >= 2 ? 1 : 0)
  return {
    level: upgradeLvl,
    attack: upgradeLvl * step.attack,
    shield: upgradeLvl * step.shield,
    vitality: upgradeLvl * step.vitality,
    critical: upgradeLvl * step.critical,
    speed,
    heal: heroAffinityOf(hero) === 'Parantaja' ? upgradeLvl * step.heal : 0,
  }
}

export function heroBonuses(hero = starterHero) {
  const mods = { attack: 0, shield: 0, vitality: 0, heal: 0, critical: 0, speed: 0, doubleAttack: 0, lootLuck: 0, rarityFind: 0 }
  const baseTier = Number(hero?.tier ?? 0)
  const magnitude = baseTier + 1
  if (prefixes[hero?.prefix]) mods[prefixes[hero.prefix].stat] += magnitude
  if (suffixes[hero?.suffix]) mods[suffixes[hero.suffix].stat] += magnitude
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
    mods.push(`Päivitetty +${up.level} · +${up.attack} hyökk · +${up.shield} suoja · +${up.vitality} HP · +${up.critical}% kritti · +${up.level} varustepaikka`)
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
