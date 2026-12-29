import { starterHero, heroBonuses, roleSynergyBonus, tiers } from './heroes.mjs'
import { raidUnit43, unitStats43 } from './unitRaid43.mjs'
import { fixedHero } from './usvavala.mjs'
import { catalogCardFields, catalogCardRule, getCatalogRules, heroCatalogId } from './catalogRules.mjs'
import { readAppearance } from './appearance.mjs'
import { accessories } from './collection-accessories.mjs'
import { clothing } from './collection-clothing.mjs'
import { collectionWeapons } from './collection-weapons.mjs'
import { heroRarityPerk, itemRarityPerk, rarityPerkText } from './rarityPerks.mjs'
/** @typedef {'wings' | 'clothing' | 'ears' | 'glasses' | 'tail'} Slot */
/** @typedef {{id:string,label:string,image:string,element:'shadow'|'ice'|'gold'|'fire'|'water'|'lightning'|'poison',attack:number,shield:number,lore:string,doubleAttack?:number,rarityFind?:number,dodge?:number,shieldGrant?:number,lootLuck?:number,partyShield?:number,partyLootQuantity?:number,tier?:string}} Gear */
/** @type {Record<Slot,Gear[]>} */
export const equipment = {
  wings: [
    { id: 'bat', label: 'Yönoidan lepakonsiivet', image: 'wings', element: 'shadow', attack: 4, shield: 1, dodge: 4,
      lore: '”Yön kerhon siivet liitävät iskujen ohi suoraan varjojen ytimeen.”' },
    { id: 'angel', label: 'Enkelinsiivet', image: 'angel-wings', element: 'ice', attack: 1, shield: 5, doubleAttack: 14, rarityFind: 14, dodge: 5,
      lore: '”Höyhenet kantavat lupausta: liitävät iskujen ohi, iskevät kahdesti ja johdattavat harvinaisuuksien luo.”' },
    ...accessories.wings,
  ],
  clothing: [
    { id: 'hoodie', label: 'Yönoidan huppari', image: 'clothing', element: 'shadow', attack: 3, shield: 4, doubleAttack: 8, dodge: 4,
      lore: '”Hopealankojen riimut auttavat väistämään varjoissa ja vastaamaan toisella iskulla.”' },
    { id: 'college', label: 'Collegehupparimekko', image: 'college', element: 'shadow', attack: 2, shield: 3, dodge: 6,
      lore: 'Pehmeän collegen helmassa pääsee väistämään äänettömästi.' },
    { id: 'goth', label: 'Goottiasu', image: 'goth', element: 'shadow', attack: 4, shield: 5, dodge: 5,
      lore: '"Luumunvärinen brokadi ja puolenyön varjot saavat vastustajan iskut sujahtamaan ohi."' },
    { id: 'armor', label: 'Palatsiketunhaarniska', image: 'armor', element: 'gold', attack: 1, shield: 7, shieldGrant: 16,
      lore: '”Valkyyrioiden teräs nostaa taistelun alussa murtumattoman aloituskilven.”' },
    ...clothing,
  ],
  ears: [
    { id: 'cat', label: 'Yönoidan kissankorvat', image: 'ears', element: 'shadow', attack: 4, shield: 1, dodge: 6,
      lore: '”Kuuvalossa niistä kuuluu kuiskaus, joka auttaa väistämään vastustajan seuraavan iskun.”' },
    { id: 'horns', label: 'Sarvet', image: 'horns', element: 'fire', attack: 7, shield: 0, doubleAttack: 12,
      lore: '”Tuhkakruunun sirpaleista taotut sarvet lietsovat raivon, joka iskee kahdesti peräkkäin.”' },
    { id: 'fox', label: 'Palatsiketunkorvat', image: 'fox-ears', element: 'fire', attack: 3, shield: 4, lootLuck: 12, rarityFind: 10, dodge: 7,
      lore: '”Kitsunen oveluus väistää iskut lumenkin alta ja haistaa kätketyn saaliin sekä harvinaisuudet.”' },
    ...accessories.ears,
  ],
  tail: [{ id: 'tail', label: 'Palatsiketunhäntä', image: 'tail', element: 'fire', attack: 2, shield: 2, lootLuck: 16, rarityFind: 8, dodge: 6,
    lore: '"Kultasoljella sidottu onnenkipinä tuo ketteryyttä väistöön ja houkuttelee runsaan saaliin sekä harvinaisia pakkoja."' }, ...accessories.tail],
  glasses: [
    { id: 'glasses', label: 'Sinivalolasit', image: 'glasses', element: 'water', attack: 3, shield: 3, rarityFind: 15, dodge: 3,
      lore: '”Safiirilinssien läpi näkee syvyyden virtaukset, väistää iskut ja erottaa piilotetut harvinaisuudet.”' },
    { id: 'visor', label: 'Salamavisiiri', image: 'visor', element: 'lightning', attack: 6, shield: 1, doubleAttack: 24, lootLuck: 16, rarityFind: 22, dodge: 8,
      lore: '”Salamanisku kristallissa — väistää salamannopeasti, tuplaa iskut ja vetää puoleensa harvinaisimman saaliin.”' },
    ...accessories.glasses,
  ],
}

/** @typedef {{ player: string, parts: Record<Slot, string | null>, weapon: string | null, background: string, hero?:typeof starterHero, appearance?:import('./appearance.mjs').Appearance, awakenedMods?: Record<string, Record<string, number>> }} Draft */
/** @type {Slot[]} */
export const slots = ['clothing', 'glasses', 'ears', 'tail', 'wings']

export const slotLabels = { weapon: 'Ase', clothing: 'Asu', glasses: 'Lasit', ears: 'Korvat', tail: 'Häntä', wings: 'Siivet' }
export const slotRequirements = { weapon: 0, clothing: 0, glasses: 1, ears: 2, tail: 3, wings: 4 }

/** Max upgrade levels (+1..+4) that unlock missing equipment slots without changing base rarity. */
export function maxUpgradeLevelForTier(tier = 0) {
  const t = Number(tier ?? 0)
  return Math.max(0, Math.min(4, 4 - Math.max(0, t)))
}

/**
 * @param {number | { tier?: number, upgradeLevel?: number } | null} [heroOrTier]
 * @param {number} [explicitLevel]
 */
export function heroUpgradeLevel(heroOrTier = 0, explicitLevel = 0) {
  const baseTier = typeof heroOrTier === 'object' && heroOrTier !== null ? Number(heroOrTier.tier ?? 0) : Number(heroOrTier ?? 0)
  const raw = typeof heroOrTier === 'object' && heroOrTier !== null
    ? Number(heroOrTier.upgradeLevel ?? explicitLevel ?? 0)
    : Number(explicitLevel ?? 0)
  return Math.max(0, Math.min(maxUpgradeLevelForTier(baseTier), Math.floor(Number.isFinite(raw) ? raw : 0)))
}

/**
 * @param {number | { tier?: number, upgradeLevel?: number } | null} [heroOrTier]
 * @param {number} [upgradeLevel]
 */
export function effectiveSlotTier(heroOrTier = 0, upgradeLevel = 0) {
  const baseTier = typeof heroOrTier === 'object' && heroOrTier !== null ? Number(heroOrTier.tier ?? 0) : Number(heroOrTier ?? 0)
  const lvl = heroUpgradeLevel(heroOrTier, upgradeLevel)
  return Math.min(5, baseTier + lvl)
}

/** Gold cost depends on which new equipment slot is being unlocked (1st=1, 2nd=2, 3rd=3, 4th=4 gold), never on failed attempts. */
/** Default admin-tunable crafting & upgrade rules. */
export const DEFAULT_CRAFTING_RULES = {
  chances: {
    common: [50, 28, 14, 6],
    uncommon: [58, 34, 15],
    rare: [64, 36],
    epic: [68],
  },
  chanceMultiplier: 1,
  maxSpreadPercent: 5,
  stepCosts: [1, 2, 3, 4],
  stepDurationHours: [1, 4, 12, 24],
}

const TIER_CHANCE_KEYS = ['common', 'uncommon', 'rare', 'epic']

/**
 * Gold cost scales with which equipment slot is being unlocked (default 1st=1g, 2nd=2g, 3rd=3g, 4th=4g).
 * @param {number} nextUpgradeStep
 * @param {Partial<typeof DEFAULT_CRAFTING_RULES> | null} [craftingRules]
 */
export function upgradeSlotCostCoins(nextUpgradeStep, craftingRules = null) {
  const idx = Math.max(0, Math.min(3, Math.floor(Number(nextUpgradeStep) || 1) - 1))
  const costs = Array.isArray(craftingRules?.stepCosts) ? craftingRules.stepCosts : DEFAULT_CRAFTING_RULES.stepCosts
  const raw = Number(costs[idx])
  if (Number.isFinite(raw) && raw >= 0) return Math.round(raw * 100) / 100
  return DEFAULT_CRAFTING_RULES.stepCosts[idx]
}

/**
 * Forging duration per unlocked slot step (default 1h, 4h, 12h, 24h; 0 = instant).
 * @param {number} [nextUpgradeStep]
 * @param {Partial<typeof DEFAULT_CRAFTING_RULES> | null} [craftingRules]
 */
export function upgradeDurationMs(nextUpgradeStep = 1, craftingRules = null) {
  const idx = Math.max(0, Math.min(3, Math.floor(Number(nextUpgradeStep) || 1) - 1))
  const hoursArr = Array.isArray(craftingRules?.stepDurationHours) ? craftingRules.stepDurationHours : DEFAULT_CRAFTING_RULES.stepDurationHours
  const rawHours = Number(hoursArr[idx])
  const hours = Number.isFinite(rawHours) && rawHours >= 0 ? rawHours : DEFAULT_CRAFTING_RULES.stepDurationHours[idx]
  return Math.round(hours * 3600 * 1000)
}

export function formatUpgradeDuration(ms = 0) {
  const totalSec = Math.max(0, Math.ceil(Number(ms || 0) / 1000))
  if (totalSec === 0) return 'Välitön'
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  if (hours >= 24 && mins === 0) return `${hours} t (1 vrk)`
  if (hours > 0 && mins === 0) return `${hours} t`
  if (hours > 0) return `${hours} t ${mins} min`
  return `${Math.max(1, mins)} min`
}

export function formatUpgradeCountdown(ms = 0) {
  const totalSec = Math.max(0, Math.ceil(Number(ms || 0) / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * Success chance (%) scales down for lower base rarities and higher unlocked slot steps,
 * honoring optional admin crafting overrides & global multiplier.
 * @param {number} [baseTier]
 * @param {number} [nextUpgradeStep]
 * @param {Partial<typeof DEFAULT_CRAFTING_RULES> | null} [craftingRules]
 */
export function upgradeSuccessChance(baseTier = 0, nextUpgradeStep = 1, craftingRules = null) {
  const tierKey = TIER_CHANCE_KEYS[Number(baseTier ?? 0)]
  if (!tierKey) return 0
  const defaults = DEFAULT_CRAFTING_RULES.chances[tierKey]
  const overrideRow = craftingRules?.chances?.[tierKey]
  const stepIdx = Math.max(0, Math.floor(Number(nextUpgradeStep) || 1) - 1)
  if (stepIdx >= defaults.length) return 0
  const rawBase = Array.isArray(overrideRow) && Number.isFinite(Number(overrideRow[stepIdx]))
    ? Number(overrideRow[stepIdx])
    : defaults[stepIdx]
  const multRaw = Number(craftingRules?.chanceMultiplier)
  const mult = Number.isFinite(multRaw) && multRaw > 0 ? multRaw : 1
  return Math.max(1, Math.min(99, Math.round(rawBase * mult)))
}

/**
 * Dynamic estimate range around base chance: up to ±maxSpreadPercent on higher chances, proportional on low chances.
 * @param {number} [baseTier]
 * @param {number} [nextUpgradeStep]
 * @param {Partial<typeof DEFAULT_CRAFTING_RULES> | null} [craftingRules]
 */
export function upgradeChanceRange(baseTier = 0, nextUpgradeStep = 1, craftingRules = null) {
  const base = upgradeSuccessChance(baseTier, nextUpgradeStep, craftingRules)
  if (base <= 0) return { base: 0, min: 0, max: 0, spread: 0 }
  const maxSpreadRaw = Number(craftingRules?.maxSpreadPercent)
  const maxSpread = Number.isFinite(maxSpreadRaw) && maxSpreadRaw >= 0 ? Math.round(maxSpreadRaw) : DEFAULT_CRAFTING_RULES.maxSpreadPercent
  if (maxSpread === 0) return { base, spread: 0, min: base, max: base }
  const spread = Math.max(Math.min(2, maxSpread), Math.min(maxSpread, Math.round(base * 0.28)))
  return {
    base,
    spread,
    min: Math.max(1, Math.min(base, Math.max(2, base - spread))),
    max: Math.min(99, Math.max(base, Math.min(95, base + spread))),
  }
}

/**
 * Secret hidden dice roll adding dynamic variance (-spread..+spread) when the player clicks forge.
 * @param {number} [baseTier]
 * @param {number} [nextUpgradeStep]
 * @param {() => number} [random]
 * @param {Partial<typeof DEFAULT_CRAFTING_RULES> | null} [craftingRules]
 */
export function rollDynamicUpgradeChance(baseTier = 0, nextUpgradeStep = 1, random = Math.random, craftingRules = null) {
  const { base, min, max, spread } = upgradeChanceRange(baseTier, nextUpgradeStep, craftingRules)
  if (base <= 0) return { base: 0, effective: 0, delta: 0 }
  // Two-die triangular distribution so mid shifts are common and ±spread high/low rolls feel exciting
  const u = (random() + random()) / 2
  const delta = Math.round((u * 2 - 1) * spread)
  const effective = Math.max(min, Math.min(max, base + delta))
  return { base, effective, delta: effective - base }
}

/**
 * Next equipment slot unlocked by upgrading this hero once more, or null if maxed.
 * @param {{ tier?: number, upgradeLevel?: number } | null | undefined} hero
 */
export function nextUnlockedSlotFor(hero) {
  const baseTier = Number(hero?.tier ?? 0)
  const lvl = heroUpgradeLevel(hero)
  if (lvl >= maxUpgradeLevelForTier(baseTier)) return null
  const targetReq = baseTier + lvl + 1
  return slots.find((s) => slotRequirements[s] === targetReq) ?? null
}

/**
 * @param {Slot | 'weapon'} slot
 * @param {number | { tier?: number, upgradeLevel?: number } | null} [tierOrHero]
 * @param {number} [upgradeLevel]
 */
export function canEquipSlot(slot, tierOrHero = 0, upgradeLevel = 0) {
  return effectiveSlotTier(tierOrHero, upgradeLevel) >= slotRequirements[slot]
}

/** @type {Draft} */
export const starterDraft = {
  player: '',
  parts: { wings: null, clothing: null, ears: null, glasses: null, tail:null },
  weapon: null,
  background: 'moon',
}

export const weapons = [
  { id: 'blade', label: 'Kuunsirppi', image: 'blade', role: 'Lähitaistelija', element: 'fire',
    attack: 7, shield: 4, vitality: 10, speed: 0, critical: 0, heal: 0,
    lore: '”Rubiinisirppi jättää ilmaan punaisen kaaren, joka sammuu vasta taistelun päätyttyä.”' },
  { id: 'shield', label: 'Riimukilpi', image: 'shield', role: 'Tankki', element: 'gold',
    attack: 4, shield: 11, vitality: 34, speed: -1, critical: 0, heal: 0, shieldGrant: 14,
    lore: '”Riimujen voima nostaa taistelun alussa vahvan suojakilven ja suojaa koko joukkuetta.”' },
  { id: 'bow', label: 'Palatsiketunjousi', image: 'bow', role: 'Jousiampuja', element: 'lightning',
    attack: 5, shield: 0, vitality: 0, speed: 5, critical: 20, heal: 0, doubleAttack: 10, dodge: 7,
    lore: '”Jänne laulaa kahdesti silmänräpäyksessä, ja ampuja väistää ketterästi iskujen alta.”' },
  { id: 'wand', label: 'Yönoidan varjosauva', image: 'wand', role: 'Taikuri', element: 'shadow',
    attack: 9, shield: 0, vitality: 0, speed: 2, critical: 5, heal: 0, doubleAttack: 12,
    lore: '”Kärjen ametisti kaiuttaa kielletyn loitsun heti toisella iskulla.”' },
  { id: 'relic', label: 'Aamunkajo', image: 'relic', role: 'Parantaja', element: 'gold',
    attack: 2, shield: 3, vitality: 8, speed: 0, critical: 0, heal: 14, lootLuck: 12, rarityFind: 10,
    lore: '”Aamunkajon säde kääntää tappion voitoksi ja siunaa rikkaalla saaliilla sekä harvinaisilla löydöillä.”' },
  { id: 'trident', label: 'Aaltokeihäs', image: 'blade', role: 'Lähitaistelija', element: 'water',
    attack: 8, shield: 3, vitality: 12, speed: 2, critical: 6, heal: 0, doubleAttack: 15,
    lore: '”Syvyyden aalloista taottu kolmikärki — sammuttaa liekit ja iskee tuplavoimalla.”' },
  { id: 'tidecaller', label: 'Merenkutsuja', image: 'blade', role: 'Lähitaistelija', element: 'water',
    attack: 11, shield: 4, vitality: 14, speed: 2, critical: 8, heal: 0, doubleAttack: 18,
    lore: '"Kolmikärjen vuorovesi palaa aina toisena aaltona ja lyö kahteen kertaan."' },
  ...collectionWeapons,
]

export const collection = slots.flatMap((slot) => equipment[slot].map((item) => ({ ...item, slot })))
/** Variant IDs are kept in the inventory. These base IDs select the model and skill. */
export function weaponStyle(id) {
  return id === 'tidecaller' ? 'trident' : weaponStyles.get(id) ?? id
}
export const weaponCards = weapons.map((item) => ({ ...item, slot: /** @type {const} */ ('weapon') }))
export const allConsumables = [...collection, ...weaponCards]
export const starterCollection = ['bat', 'hoodie', 'cat', 'glasses']
export const starterWeapons = ['blade', 'shield', 'bow', 'wand', 'relic', 'trident']
export const expeditionCollection = allConsumables.filter((item) => 'tier' in item && item.tier)
const expeditionById = new Map(expeditionCollection.map(item => [item.id, item]))
/** Card-face text generated from the same fields used when resolving a raid. */
export function partyAuraLabel(id) {
  const outfit = equipment.clothing.find(item => item.id === id)
  if (outfit?.partyShield) return `Koko ryhmälle +${outfit.partyShield} suojaa`
  if (outfit?.partyLootQuantity) return `Koko ryhmälle +${outfit.partyLootQuantity} % saalista`
  return ''
}

export function itemPerkText(id) {
  const text = rarityPerkText(itemRarityPerk(id))
  const aura = partyAuraLabel(id)
  if (aura) text.bonuses.unshift(aura)
  return text
}

const weaponStyles = new Map(collectionWeapons.map(({ id, style }) => [id, style]))

export const rarity = (id) => {
  const tier = itemTier(id).tier
  return tier === 'legendary' || tier === 'unique' ? tier : 'regular'
}

const ITEM_TIER_MAP = {
  bat: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  cat: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  tail: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  fox: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  glasses: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  college: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  goth: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  blade: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  bow: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  shield: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  hoodie: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  horns: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  wand: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  trident: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  angel: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  armor: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  relic: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  visor: { tier: 'unique', label: 'Unique', color: '#7ef2de' },
  tidecaller: { tier: 'unique', label: 'Unique', color: '#7ef2de' },
}

export function itemTier(id) {
  const newTier = expeditionById.get(id)?.tier
  const row = newTier && tiers.find(({ id }) => id === newTier)
  if (row) return { tier: row.id, color: row.color, label: row.label }

  return (id && ITEM_TIER_MAP[id]) || { tier: 'common', label: 'Common', color: '#b2bdc7' }
}

/** Max equipment cards (excluding weapon) allowed by hero rarity tier:
 * Common (0): 1 weapon + 1 equipment = 2 cards total
 * Uncommon (1): 1 weapon + 2 equipment
 * Rare (2): 1 weapon + 3 equipment
 * Epic (3): 1 weapon + 4 equipment
 * Legendary (4) / Unique (5): 1 weapon + 5 equipment
 */
/**
 * @param {number | { tier?: number, upgradeLevel?: number } | null} [tierOrHero]
 * @param {number} [upgradeLevel]
 */
export function maxGearSlotsForTier(tierOrHero = 0, upgradeLevel = 0) {
  const t = effectiveSlotTier(tierOrHero, upgradeLevel)
  if (t <= 0) return 1
  if (t === 1) return 2
  if (t === 2) return 3
  if (t === 3) return 4
  return 5
}

/** Only Epic (tier 3), Legendary (tier 4), and Unique (tier 5) heroes have an Ultimate. */
export function hasUltimateForTier(tier = 0) {
  return Number(tier ?? 0) >= 3
}

export const HIDDEN_STAT_META = [
  { key: 'dodge', catalogKey: 'dodge', label: 'Väistö', suffix: '%' },
  { key: 'rarityFind', catalogKey: 'rarityFind', label: 'Harvinaisuuslöytö', suffix: '%' },
  { key: 'lootLuck', catalogKey: 'lootLuck', label: 'Saalisonni', suffix: '%' },
  { key: 'doubleAttack', catalogKey: 'doubleAttack', label: 'Tuplaisku', suffix: '%' },
  { key: 'shieldGrant', catalogKey: 'startShield', label: 'Aloituskilpi', suffix: '' },
]

/**
 * Returns a weapon/equipment item with any Admin catalog default stat overrides applied.
 * @template {Record<string, any>} T
 * @param {T | string | null | undefined} itemOrId
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 * @returns {T | null}
 */
export function effectiveItemStats(itemOrId, rules = getCatalogRules()) {
  const base = typeof itemOrId === 'string'
    ? allConsumables.find((c) => c.id === itemOrId)
    : itemOrId
  if (!base || typeof base !== 'object') return null
  const ruleStats = base.id ? catalogCardRule(base.id, rules)?.stats : null
  if (!ruleStats) return /** @type {T} */ (base)
  const next = { ...base }
  for (const [field, delta] of Object.entries(ruleStats)) {
    if (!Number.isFinite(Number(delta))) continue
    const targetKey = field === 'startShield' ? 'shieldGrant' : field
    const cur = Number(base[targetKey] ?? 0)
    const raw = cur + Number(delta)
    next[targetKey] = targetKey === 'speed' ? Math.max(-5, Math.round(raw)) : Math.max(0, Math.round(raw))
  }
  return /** @type {T} */ (next)
}

/**
 * Returns the hidden-stat roll specifications ({ key, label, suffix, min, max }) for a weapon/equipment card,
 * honoring Admin catalog overrides so updated defaults automatically update hidden stat caps everywhere!
 * @param {string | Record<string, any> | null | undefined} itemOrId
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 */
export function itemHiddenStatSpec(itemOrId, rules = getCatalogRules()) {
  const item = effectiveItemStats(itemOrId, rules)
  if (!item || typeof item !== 'object') return []
  const out = []
  for (const meta of HIDDEN_STAT_META) {
    const rawMax = Math.round(Number(item[meta.key] ?? 0))
    if (rawMax > 0) {
      const min = Math.max(1, Math.round(rawMax * 0.35))
      out.push({ ...meta, min, max: rawMax })
    }
  }
  return out
}

/** @param {string | Record<string, any> | null | undefined} itemOrId */
export function hasHiddenStats(itemOrId, rules = getCatalogRules()) {
  return itemHiddenStatSpec(itemOrId, rules).length > 0
}

/**
 * Rarity-scaled awakening / reroll rules:
 * - Common requires 3 duplicate sacrifice copies and has lower base chance (30–54%).
 * - Uncommon requires 2 copies (42–66%).
 * - Rare / Epic / Legendary require 1 copy with progressively higher chance.
 * - Unique requires one freely selected spare card; its entire chance range is 15% lower.
 * - Rerolling an already-awakened card gets a substantial chance bonus (+6..+16%) so re-rolling an
 *   existing card is clearly more rewarding than starting from scratch, while stats can roll either up or down.
 * @param {string | number | Record<string, any>} tierOrItem
 * @param {boolean} [isReroll]
 */
export function gearAwakenRules(tierOrItem, isReroll = false) {
  let rank = 0
  if (typeof tierOrItem === 'number') {
    rank = Math.max(0, Math.min(5, Math.floor(tierOrItem)))
  } else {
    const id = typeof tierOrItem === 'string'
      ? (tiers.some((t) => t.id === tierOrItem) ? tierOrItem : itemTier(tierOrItem).tier)
      : (tierOrItem?.id ? itemTier(tierOrItem.id).tier : 'common')
    rank = Math.max(0, tiers.findIndex((t) => t.id === id))
  }
  const table = [
    { sacrificeCopies: 3, costCoins: 0.5, baseChance: 42, rerollBonus: 16, spread: 12 }, // Common
    { sacrificeCopies: 2, costCoins: 1.0, baseChance: 54, rerollBonus: 15, spread: 12 }, // Uncommon
    { sacrificeCopies: 1, costCoins: 1.5, baseChance: 66, rerollBonus: 14, spread: 12 }, // Rare
    { sacrificeCopies: 1, costCoins: 2.0, baseChance: 76, rerollBonus: 12, spread: 10 }, // Epic
    { sacrificeCopies: 1, costCoins: 3.0, baseChance: 84, rerollBonus: 8,  spread: 8 },  // Legendary
    { sacrificeCopies: 1, anyMaterial: true, factor: .85, costCoins: 5.0, baseChance: 90, rerollBonus: 6,  spread: 8 },  // Unique
  ]
  const row = table[rank] ?? table[0]
  const adjusted = n => Math.round(n * (row.factor ?? 1))
  const raw = Math.min(96, row.baseChance + (isReroll ? row.rerollBonus : 0))
  const baseChance = adjusted(raw)
  const minChance = adjusted(Math.max(10, raw - row.spread))
  const maxChance = adjusted(Math.min(99, raw + row.spread))
  const rerollBonus = baseChance - adjusted(row.baseChance)
  return {
    rank, anyMaterial: Boolean(row.anyMaterial),
    sacrificeCopies: row.sacrificeCopies,
    totalRequiredOnAwaken: 1 + row.sacrificeCopies,
    costCoins: row.costCoins,
    rerollBonus,
    baseChance,
    minChance,
    maxChance,
    spread: adjusted(row.spread),
  }
}

/**
 * Compute quality % (0–100), unlocked count, and whether all hidden stats on an item are unlocked & at max.
 * @param {string | Record<string, any>} itemOrId
 * @param {Record<string, number> | null | undefined} stats
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 */
export function gearHiddenQuality(itemOrId, stats, rules = getCatalogRules()) {
  const specs = itemHiddenStatSpec(itemOrId, rules)
  if (!specs.length || !stats || typeof stats !== 'object') {
    return { qualityPct: 0, isMaxed: false, unlockedCount: 0, totalCount: specs.length }
  }
  let sumNorm = 0
  let maxed = true
  let unlockedCount = 0
  for (const spec of specs) {
    const raw = Number(stats[spec.key])
    if (!Number.isFinite(raw) || raw <= 0) {
      maxed = false
      continue
    }
    unlockedCount++
    const val = Math.max(spec.min, Math.min(spec.max, Math.round(raw)))
    if (val < spec.max) maxed = false
    const span = Math.max(1, spec.max - spec.min)
    sumNorm += spec.max === spec.min ? 1 : (val - spec.min) / span
  }
  return {
    qualityPct: unlockedCount > 0 ? Math.round((sumNorm / specs.length) * 100) : 0,
    isMaxed: unlockedCount === specs.length && maxed,
    unlockedCount,
    totalCount: specs.length,
  }
}

/**
 * Roll hidden stat values for a weapon/equipment card:
 * - While any hidden stat is still locked, unlocks ONLY ONE randomly chosen locked stat at a time
 *   (preserving any already-unlocked stats untouched).
 * - Once ALL hidden stats on the card are unlocked, rerolls ALL of them together in one roll
 *   (values can either improve or worsen, compensated by the higher reroll success chance).
 * @param {string | Record<string, any>} itemOrId
 * @param {Record<string, number> | null} [prevStats]
 * @param {() => number} [rng]
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 */
export function rollGearHiddenStats(itemOrId, prevStats = null, rng = Math.random, rules = getCatalogRules()) {
  const specs = itemHiddenStatSpec(itemOrId, rules)
  /** @type {Record<string, number>} */
  const next = {}
  if (!specs.length) return { hiddenStats: next, qualityPct: 0, isMaxed: false, unlockedKey: null }

  const lockedSpecs = []
  for (const spec of specs) {
    const prev = prevStats && Number.isFinite(Number(prevStats[spec.key])) ? Math.round(Number(prevStats[spec.key])) : 0
    if (prev > 0) {
      next[spec.key] = Math.max(spec.min, Math.min(spec.max, prev))
    } else {
      lockedSpecs.push(spec)
    }
  }

  if (lockedSpecs.length > 0) {
    const pickIdx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * lockedSpecs.length)
    const picked = lockedSpecs[pickIdx]
    const span = picked.max - picked.min + 1
    const rolled = picked.min + Math.floor(Math.max(0, Math.min(0.999999, rng())) * span)
    next[picked.key] = Math.max(picked.min, Math.min(picked.max, rolled))
    const { qualityPct, isMaxed } = gearHiddenQuality(itemOrId, next, rules)
    return { hiddenStats: next, qualityPct, isMaxed, unlockedKey: picked.key }
  }

  for (const spec of specs) {
    const span = spec.max - spec.min + 1
    const rolled = spec.min + Math.floor(Math.max(0, Math.min(0.999999, rng())) * span)
    next[spec.key] = Math.max(spec.min, Math.min(spec.max, rolled))
  }
  const { qualityPct, isMaxed } = gearHiddenQuality(itemOrId, next, rules)
  return { hiddenStats: next, qualityPct, isMaxed, unlockedKey: null }
}

/**
 * Sanitize hidden stat values against an item's canonical [min, max] specification.
 * @param {string} itemId
 * @param {any} raw
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 */
export function sanitizeItemHiddenStats(itemId, raw, rules = getCatalogRules()) {
  if (!raw || typeof raw !== 'object') return null
  const specs = itemHiddenStatSpec(itemId, rules)
  if (!specs.length) return null
  /** @type {Record<string, number>} */
  const out = {}
  let count = 0
  for (const spec of specs) {
    const n = Math.round(Number(raw[spec.key]))
    if (Number.isFinite(n) && n > 0) {
      out[spec.key] = Math.max(spec.min, Math.min(spec.max, n))
      count++
    }
  }
  return count > 0 ? out : null
}

/**
 * Sanitize per-slot awakenedMods attached to a hero Draft.
 * @param {any} raw
 * @param {string | null} weaponId
 * @param {Record<string, string | null>} parts
 */
export function sanitizeDraftAwakenedMods(raw, weaponId, parts) {
  if (!raw || typeof raw !== 'object') return undefined
  /** @type {Record<string, Record<string, number>>} */
  const out = {}
  let count = 0
  if (weaponId && raw.weapon) {
    const clean = sanitizeItemHiddenStats(weaponId, raw.weapon)
    if (clean) {
      out.weapon = clean
      count++
    }
  }
  for (const slot of slots) {
    const id = parts?.[slot]
    if (id && raw[slot]) {
      const clean = sanitizeItemHiddenStats(id, raw[slot])
      if (clean) {
        out[slot] = clean
        count++
      }
    }
  }
  return count > 0 ? out : undefined
}

/**
 * Sanitize a player's loose awakened gear card instances.
 * @param {any} rawList
 * @param {ReturnType<typeof getCatalogRules>} [rules]
 */
export function sanitizeAwakenedGearList(rawList, rules = getCatalogRules()) {
  if (!Array.isArray(rawList)) return []
  const out = []
  const seen = new Set()
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue
    const id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : ''
    const itemId = typeof entry.itemId === 'string' ? entry.itemId : ''
    if (!id || !itemId || seen.has(id)) continue
    const cleanStats = sanitizeItemHiddenStats(itemId, entry.hiddenStats, rules)
    if (!cleanStats) continue
    seen.add(id)
    const { qualityPct, isMaxed } = gearHiddenQuality(itemId, cleanStats, rules)
    out.push({
      id,
      itemId,
      hiddenStats: cleanStats,
      qualityPct,
      isMaxed,
      rerolls: Math.max(0, Math.floor(Number(entry.rerolls ?? 0) || 0)),
      createdAt: Number(entry.createdAt ?? 0) || 0,
    })
  }
  return out
}

/** @param {Draft} draft */
export function enforceDraftLimits(draft) {
  const parts = { ...starterDraft.parts }
  for (const slot of slots) {
    if (canEquipSlot(slot, draft.hero)) parts[slot] = draft.parts?.[slot] ?? null
  }
  const awakenedMods = sanitizeDraftAwakenedMods(draft.awakenedMods, draft.weapon ?? null, parts)
  return { ...draft, parts, ...(awakenedMods ? { awakenedMods } : { awakenedMods: undefined }) }
}

/** Return a fresh draft containing only the player's name and valid equipment IDs.
 * With a canonical hero, apply its unlocks instead of trusting the submitted tier.
 */
export function readDraft(value, hero = value?.hero ?? starterHero) {
  if (!value || typeof value.player !== 'string' || !value.parts) return null
  const player = value.player.trim()
  if (player.length > 25) return null
  const parts = { ...starterDraft.parts }
  for (const slot of slots) {
    if (value.parts[slot] == null) continue
    const item = equipment[slot].find((item) => item.id === value.parts[slot])
    if (!item) return null
    if (canEquipSlot(slot, hero)) parts[slot] = item.id
  }
  const weapon = value.weapon ?? null
  if (weapon !== null && !weapons.some((item) => item.id === weapon)) return null
  const background = value.background ?? starterDraft.background
  if (!backgrounds.some((entry) => entry.id === background)) return null
  const appearance = readAppearance(value.appearance)
  const awakenedMods = sanitizeDraftAwakenedMods(value.awakenedMods, weapon, parts)
  return {
    player,
    parts,
    weapon,
    background,
    hero,
    ...(appearance ? { appearance } : {}),
    ...(awakenedMods ? { awakenedMods } : {}),
  }
}

export const backgrounds = [
  { id: 'goth', label: 'Goth-katedraali' },
  { id: 'moon', label: 'Kuutorni' },
  { id: 'forest', label: 'Usvametsä' },
  { id: 'sun', label: 'Auringon temppeli' },
]

export const finishes = {
  regular: { color: '#b2bdc7', label: 'Tavallinen' },
  legendary: { color: '#f0be65', label: 'Legendaarinen holo' },
  unique: { color: '#80f2df', label: 'Uniikki prisma' },
}

export function cardGrade(draft) {
  // A fixed print keeps its own stock; equipment rarity stays in the slot markers.
  const print = fixedHero(draft.hero?.name)
  if (print) return print.tier === 5 ? 'unique' : print.tier === 4 ? 'legendary' : 'regular'
  const grades = Object.values(enforceDraftLimits(draft).parts).map(rarity)
  return draft.hero?.tier === 5 || grades.includes('unique') ? 'unique' : draft.hero?.tier === 4 || grades.includes('legendary') ? 'legendary' : 'regular'
}

/** Durability (max raid rounds before card breaks) scales by hero rarity tier:
 * Common (0): 5 rounds
 * Uncommon (1): 8 rounds
 * Rare (2): 12 rounds
 * Epic (3): 16 rounds
 * Legendary (4): 22 rounds
 * Unique (5): Infinity (never breaks! Auto-send caps at 30 rounds)
 */
export const AUTO_MAX_ROUNDS = 30
export function maxUsesForTier(tier = 0) {
  const t = Number(tier ?? 0)
  if (t <= 0) return 5
  if (t === 1) return 8
  if (t === 2) return 12
  if (t === 3) return 16
  if (t === 4) return 22
  return Infinity
}

export const maxUses = 8
export const GOLD_REPAIR_PER_USE = 0.1
export const GOLD_SHOP_PER_USE = 0.05
export const ultMax = 100
export const ultGainHit = 25
export const ultGainCrit = 55
export const ultGainDamaged = 10
export const freshCondition = { generation: 1, wounds: 0, spent: 0, fallen: false, ult: 0, repairingRounds: 0, repairingTotal: 0 }
export function conditionOf(draft, condition = freshCondition, rules = getCatalogRules()) {
  const maximum = cardStats(draft, rules).vitality
  const hp = condition.fallen ? 0 : Math.max(1, maximum - (condition.wounds ?? 0))
  const tierMax = raidUnit43(draft?.hero) ? Infinity : maxUsesForTier(draft?.hero?.tier ?? 0)
  const infinite = !Number.isFinite(tierMax)
  const spent = infinite ? 0 : Math.max(0, Math.min(tierMax, condition.spent ?? 0))
  return {
    hp,
    maximum,
    maxUses: tierMax,
    infinite,
    spent,
    uses: infinite ? Infinity : Math.max(0, tierMax - spent),
    ult: Math.min(ultMax, Math.max(0, condition.ult ?? 0)),
    repairingRounds: Math.max(0, condition.repairingRounds ?? 0),
    repairingTotal: Math.max(0, condition.repairingTotal ?? 0),
  }
}

/** @param {Draft} draft */
export function cardStats(draft, rules = getCatalogRules()) {
  const unit = raidUnit43(draft.hero)
  if (unit) return unitStats43(unit)
  draft = enforceDraftLimits(draft)
  const weapon = weapons.find((item) => item.id === draft.weapon)
  const affinity = new Map(weapon ? [[weapon.element, 2]] : [])
  const mods = heroBonuses(draft.hero)
  const syn = roleSynergyBonus(draft.hero, weapon?.role ?? '')
  const awWeapon = draft.awakenedMods?.weapon ?? null
  let attack = 10 + mods.attack + syn.attack + (weapon?.attack ?? 0)
  let shield = 3 + mods.shield + syn.shield + (weapon?.shield ?? 0)
  // Hidden stats (dodge, rarityFind, lootLuck, doubleAttack, shieldGrant) on weapons & equipment
  // stay LOCKED (0%) until awakened in Korttipaja, after which their exact rolled values apply!
  let doubleAttack = (mods.doubleAttack ?? 0) + (awWeapon?.doubleAttack ?? 0)
  let lootLuck = (mods.lootLuck ?? 0) + (awWeapon?.lootLuck ?? 0)
  let rarityFind = (mods.rarityFind ?? 0) + (awWeapon?.rarityFind ?? 0)
  let startShield = awWeapon?.shieldGrant ?? 0
  let dodge = 4 + (awWeapon?.dodge ?? 0)
  for (const slot of slots) {
    const item = equipment[slot].find((item) => item.id === draft.parts[slot])
    if (!item) continue
    const awSlot = draft.awakenedMods?.[slot] ?? null
    attack += item.attack
    shield += item.shield
    doubleAttack += awSlot?.doubleAttack ?? 0
    lootLuck += awSlot?.lootLuck ?? 0
    rarityFind += awSlot?.rarityFind ?? 0
    startShield += awSlot?.shieldGrant ?? 0
    dodge += awSlot?.dodge ?? 0
    const strength = item.element === 'shadow' ? 1 : 4
    affinity.set(item.element, (affinity.get(item.element) ?? 0) + strength)
  }
  const speed = Math.max(2, 7 + mods.speed + syn.speed + (weapon?.speed ?? 0) - (draft.parts.clothing === 'armor' ? 2 : 0))
  dodge = Math.min(45, Math.max(0, Math.round(dodge + Math.max(0, speed - 6) * 1.5 - (draft.parts.clothing === 'armor' ? 4 : 0))))
  const [element = 'shadow'] = [...affinity].sort((a, b) => b[1] - a[1])[0] ?? []
  const stats = {
    attack,
    shield,
    element,
    role: weapon?.role ?? 'Perustaistelija',
    unarmed: !weapon,
    synergy: syn.active ? syn.label : '',
    affinity: syn.affinity,
    vitality: 40 + mods.vitality + syn.vitality + shield + (weapon?.vitality ?? 0),
    speed,
    critical: 5 + mods.critical + syn.critical + (weapon?.critical ?? 0) + (draft.parts.glasses === 'visor' ? 5 : 0),
    heal: mods.heal + syn.heal + (weapon?.heal ?? 0),
    dodge,
    doubleAttack: Math.min(75, doubleAttack),
    lootLuck,
    rarityFind,
    startShield,
    guaranteedCritical: false,
    missChance: 0,
  }
  const hero = draft.hero ?? starterHero
  const hiddenFieldSet = new Set(['dodge', 'doubleAttack', 'lootLuck', 'rarityFind', 'startShield'])
  const sources = [
    { id: heroCatalogId(hero.name, hero.tier), isHero: true },
    { id: draft.weapon, isHero: false },
    ...Object.values(draft.parts).map((id) => ({ id, isHero: false })),
  ]
  const edited = new Set()
  for (const { id, isHero } of sources) {
    if (!id) continue
    const rule = catalogCardRule(id, rules)
    if (!rule.stats) continue
    for (const field of catalogCardFields) {
      if (rule.stats[field] === undefined) continue
      // Weapon/equipment hidden-stat catalog overrides define the awakenable max cap, never unawakened free stats!
      if (!isHero && hiddenFieldSet.has(field)) continue
      stats[field] += rule.stats[field]
      edited.add(field)
    }
  }
  const perks = [heroRarityPerk(hero.tier), itemRarityPerk(draft.weapon), ...slots.map(slot => itemRarityPerk(draft.parts[slot]))]
  let healthMultiplier = 1
  for (const perk of perks) {
    if (!perk) continue
    for (const [field, amount] of Object.entries(perk.stats ?? {})) {
      stats[field] += amount
      edited.add(field)
    }
    healthMultiplier *= 1 + (perk.healthPercent ?? 0) / 100
    stats.guaranteedCritical ||= Boolean(perk.guaranteedCritical)
    stats.missChance = Math.max(stats.missChance, perk.missChance ?? 0)
  }
  if (healthMultiplier !== 1) {
    stats.vitality = Math.round(stats.vitality * healthMultiplier)
    edited.add('vitality')
  }
  for (const field of edited) stats[field] = Math.max(0, stats[field])
  if (edited.has('vitality')) stats.vitality = Math.max(1, stats.vitality)
  if (edited.has('speed')) stats.speed = Math.max(2, stats.speed)
  if (edited.has('dodge')) stats.dodge = Math.min(45, stats.dodge)
  if (edited.has('critical')) stats.critical = Math.min(95, stats.critical)
  if (edited.has('doubleAttack')) stats.doubleAttack = Math.min(75, stats.doubleAttack)
  return stats
}

/** Composite combat power rating for sorting & comparing hero cards in Korttipaja and Varasto. */
export function heroPowerScore(draft, rules = getCatalogRules()) {
  const s = cardStats(draft, rules)
  return Math.round(
    (s.vitality ?? 0) * 0.65
    + (s.attack ?? 0) * 3.2
    + (s.shield ?? 0) * 2.8
    + (s.speed ?? 0) * 2.2
    + (s.guaranteedCritical ? 95 : (s.critical ?? 0)) * 1.15
    + (s.heal ?? 0) * 2.4
    + (s.doubleAttack ?? 0) * 1.2
  )
}

export const practiceMaxHealth = 100
