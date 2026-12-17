import { releasedPack } from './packRelease.mjs'

export const catalogCardFields = /** @type {const} */ ([
  'attack', 'shield', 'vitality', 'speed', 'critical', 'heal', 'dodge',
  'doubleAttack', 'lootLuck', 'rarityFind', 'startShield',
])
export const catalogStatuses = /** @type {const} */ (['approved', 'pending', 'vaulted'])
/** @typedef {typeof catalogStatuses[number]} CatalogStatus */
/** @typedef {Partial<Record<typeof catalogCardFields[number], number>>} CatalogStats */
/** @typedef {{status?:CatalogStatus, weight?:number, stats?:CatalogStats}} CatalogCardRule */
/** @typedef {{status?:CatalogStatus, weight?:number, raidChance?:number, cardWeights?:Record<string,number>}} CatalogPackRule */
/** @typedef {{cards:Record<string,CatalogCardRule>, packs:Record<string,CatalogPackRule>}} CatalogRules */
const rarityIds = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique']
const cardIdPattern = /^(?:[a-z][a-z\d_-]{0,80}|hero:[a-z][a-z\d_-]{0,40}(?::(?:common|uncommon|rare|epic|legendary|unique))?)$/i
const packIds = ['equipment', 'weapons', 'classic', 'beta', 'cyberpunk', 'streamer', 'vaporwave', 'dark', 'neko', 'usvavala']

/** @type {CatalogRules} */
const emptyCatalog = Object.freeze({ cards: Object.freeze({}), packs: Object.freeze({}) })
let currentCatalog = emptyCatalog

const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value))
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max

function readRule(raw, kind) {
  if (!isRecord(raw)) return null
  const keys = kind === 'cards' ? ['status', 'weight', 'stats'] : ['status', 'weight', 'raidChance', 'cardWeights']
  if (Object.keys(raw).some(key => !keys.includes(key))) return null
  const rule = {}
  if (Object.hasOwn(raw, 'status')) {
    if (!catalogStatuses.includes(raw.status)) return null
    rule.status = raw.status
  }
  if (Object.hasOwn(raw, 'weight')) {
    if (raw.weight !== 0 && !inRange(raw.weight, .0001, 100)) return null
    rule.weight = raw.weight
  }
  if (Object.hasOwn(raw, 'raidChance')) {
    if (!inRange(raw.raidChance, 0, 1)) return null
    rule.raidChance = raw.raidChance
  }
  if (Object.hasOwn(raw, 'cardWeights')) {
    if (!isRecord(raw.cardWeights) || Object.entries(raw.cardWeights).length > 1000 ||
      Object.entries(raw.cardWeights).some(([key, weight]) => !cardIdPattern.test(key) ||
        key === 'constructor' || (weight !== 0 && !inRange(weight, .0001, 100)))) return null
    rule.cardWeights = { ...raw.cardWeights }
  }
  if (Object.hasOwn(raw, 'stats')) {
    if (!isRecord(raw.stats) || Object.entries(raw.stats).some(([field, value]) =>
      !catalogCardFields.includes(field) || !inRange(value, -250, 250))) return null
    rule.stats = { ...raw.stats }
  }
  return rule
}

/** Validate the complete saved document. Missing maps represent untouched defaults.
 * @returns {CatalogRules | null}
 */
export function validateCatalogRules(input) {
  if (!isRecord(input) || Object.keys(input).some(key => key !== 'cards' && key !== 'packs')) return null
  const parsed = { cards: {}, packs: {} }
  for (const kind of ['cards', 'packs']) {
    if (!Object.hasOwn(input, kind)) continue
    if (!isRecord(input[kind])) return null
    const entries = Object.entries(input[kind])
    if (entries.length > (kind === 'cards' ? 1000 : packIds.length)) return null
    for (const [id, raw] of entries) {
      if (kind === 'cards' ? !cardIdPattern.test(id) || id === 'constructor' : !packIds.includes(id)) return null
      const rule = readRule(raw, kind)
      if (!rule) return null
      parsed[kind][id] = rule
    }
  }
  return parsed
}

export function normalizeCatalogRules(input) {
  return validateCatalogRules(input) ?? emptyCatalog
}

export function getCatalogRules() {
  return currentCatalog
}

export function setCatalogRules(value) {
  currentCatalog = normalizeCatalogRules(value)
}

/** @param {string} name @param {number|string} [tier] */
export function heroCatalogId(name, tier) {
  const rarity = typeof tier === 'number' ? rarityIds[tier] : tier
  return 'hero:' + name + (rarityIds.includes(rarity) ? ':' + rarity : '')
}

/** @returns {CatalogCardRule} */
export function catalogCardRule(id, rules = currentCatalog) {
  const [kind, name, rarity] = id.split(':')
  const exact = rules?.cards?.[id]
  if (kind !== 'hero' || !rarity) return exact ?? {}
  const family = rules?.cards?.[heroCatalogId(name)]
  if (!family) return exact ?? {}
  if (!exact) return family
  return {
    ...family,
    ...exact,
    stats: { ...family.stats, ...exact.stats },
    status: family.status === 'pending' || family.status === 'vaulted' ? family.status : exact.status ?? family.status,
  }
}

/** @returns {CatalogPackRule} */
export function catalogPackRule(id, rules = currentCatalog) {
  return rules?.packs?.[id] ?? {}
}

export function forPack(rules = currentCatalog, id) {
  return { ...rules, drawPackId: id }
}

export function packCardWeight(id, packId, rules = currentCatalog) {
  const weights = catalogPackRule(packId, rules).cardWeights
  const [kind, name, rarity] = id.split(':')
  const family = kind === 'hero' && rarity ? weights?.[heroCatalogId(name)] : undefined
  return family === 0 ? 0 : weights?.[id] ?? family ?? 1
}

export function cardAllowed(id, rules = currentCatalog) {
  const rule = catalogCardRule(id, rules)
  return (!rule.status || rule.status === 'approved') && rule.weight !== 0 && packCardWeight(id, rules.drawPackId, rules) !== 0
}

export function packAllowed(id, rules = currentCatalog) {
  if (!releasedPack(id)) return false
  const status = catalogPackRule(id, rules).status
  return !status || status === 'approved'
}

export function catalogCardWeight(id, rules = currentCatalog) {
  return cardAllowed(id, rules) ? (catalogCardRule(id, rules).weight ?? 1) * packCardWeight(id, rules.drawPackId, rules) : 0
}

export function catalogPackWeight(id, rules = currentCatalog) {
  return packAllowed(id, rules) ? catalogPackRule(id, rules).weight ?? 1 : 0
}

/** Returns the index of a positive-weight candidate, or -1 if none are available. */
export function weightedIndex(weights, random = Math.random) {
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  if (total <= 0) return -1
  let roll = random() * total
  let last = -1
  for (const [index, weight] of weights.entries()) {
    if (weight <= 0) continue
    last = index
    roll -= weight
    if (roll < 0) return index
  }
  return last
}