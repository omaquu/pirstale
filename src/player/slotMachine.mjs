export const slotSymbols = {
  cherry: { icon: '🍒', name: 'Kirsikka' },
  lemon: { icon: '🍋', name: 'Sitruuna' },
  bell: { icon: '🔔', name: 'Kello' },
  gold: { icon: '🪙', name: 'Kultakolikko' },
  equipment: { icon: '🛡️', name: 'Varusteet' },
  hero: { icon: '🃏', name: 'Hahmokortti' },
  weapons: { icon: '⚔️', name: 'Aseet' },
  grape: { icon: '🍇', name: 'Viinirypäleet' },
}

export const spinCostCents = 100

/** @typedef {keyof typeof slotSymbols} SlotSymbol */
/** @typedef {{ prize: keyof typeof slotChances, goldWon: number, symbols: SlotSymbol[], comboId?: string, comboLabel?: string }} SlotResult */

/** @type {{ symbol: SlotSymbol, cents: number, chance: number }[]} */
export const goldMatches = [
  { symbol: 'grape', cents: 20, chance: 4 },
  { symbol: 'cherry', cents: 40, chance: 4 },
  { symbol: 'lemon', cents: 80, chance: 5 },
  { symbol: 'bell', cents: 200, chance: 5 },
  { symbol: 'gold', cents: 300, chance: 4 },
]

/** Mixed (non-3-of-a-kind) winning combos so Onnenpotti produces varied reels and lock opportunities without winning every spin. */
export const mixedCombos = [
  { id: 'pair_gold', label: '2× Kultakolikko', cents: 60, chance: 2, pair: /** @type {SlotSymbol | null} */ ('gold') },
  { id: 'pair_bell', label: '2× Kello', cents: 40, chance: 3, pair: /** @type {SlotSymbol | null} */ ('bell') },
  { id: 'fruit_salad', label: 'Hedelmäkombo (🍒🍋🍇)', cents: 30, chance: 4, pair: /** @type {SlotSymbol | null} */ (null) },
]

const mixedComboTotalChance = mixedCombos.reduce((total, combo) => total + combo.chance, 0)

/** Rarest first: hero pack, weapon pack, equipment pack, then 3-of-a-kind & mixed gold combos (~37% win / 63% loss). */
export const slotChances = {
  gold: goldMatches.reduce((total, match) => total + match.chance, 0) + mixedComboTotalChance,
  equipment: 3,
  weapons: 2,
  hero: 1,
  loss: 63,
}

/** @type {SlotSymbol[]} */
export const initialSlotSymbols = ['lemon', 'grape', 'cherry']

/** @type {SlotSymbol[][]} */
const losingSequences = [
  ['cherry', 'cherry', 'bell'],
  ['lemon', 'lemon', 'grape'],
  ['hero', 'cherry', 'hero'],
  ['weapons', 'grape', 'weapons'],
  ['equipment', 'equipment', 'lemon'],
  ['grape', 'bell', 'lemon'],
]

/** @type {SlotSymbol[][]} */
const fruitSaladPermutations = [
  ['cherry', 'lemon', 'grape'],
  ['lemon', 'grape', 'cherry'],
  ['grape', 'cherry', 'lemon'],
  ['cherry', 'grape', 'lemon'],
  ['lemon', 'cherry', 'grape'],
  ['grape', 'lemon', 'cherry'],
]

/** @type {SlotSymbol[]} */
const pairFillers = ['cherry', 'lemon', 'grape', 'equipment', 'weapons']

/** @param {SlotSymbol} symbol @param {SlotResult['prize']} prize @returns {SlotResult} */
function matched(symbol, prize, cents = 0) {
  return { prize, goldWon: cents / 100, symbols: [symbol, symbol, symbol] }
}

/** Build a non-identical 3-reel combination for a mixed combo. @param {(typeof mixedCombos)[number]} combo @param {number} seed @returns {SlotResult} */
function mixedResult(combo, seed) {
  const idx = Math.abs(Math.floor(seed * 7))
  if (!combo.pair) {
    return {
      prize: 'gold',
      goldWon: combo.cents / 100,
      symbols: [...fruitSaladPermutations[idx % fruitSaladPermutations.length]],
      comboId: combo.id,
      comboLabel: combo.label,
    }
  }
  const filler = pairFillers[idx % pairFillers.length]
  const pos = idx % 3
  /** @type {SlotSymbol[]} */
  const symbols = [combo.pair, combo.pair, combo.pair]
  symbols[pos] = filler
  return {
    prize: 'gold',
    goldWon: combo.cents / 100,
    symbols,
    comboId: combo.id,
    comboLabel: combo.label,
  }
}

/** @type {Record<SlotSymbol, number>} */
export const DEFAULT_SLOT_ODDS = {
  hero: 1,
  weapons: 2,
  equipment: 3,
  gold: 4,
  bell: 5,
  lemon: 5,
  cherry: 4,
  grape: 4,
}

export const DEFAULT_SLOT_BOOST = {
  bossWinMultiplier: 2,
  bossWinMinutes: 15,
  scheduleEnabled: false,
  scheduleStart: '18:00',
  scheduleEnd: '20:00',
  scheduleMultiplier: 2,
  manualMultiplier: 1,
  manualEndsAt: 0,
}

function clampOdd(value, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.round(Math.max(0, Math.min(80, n)) * 10) / 10
}

function parseHm(value, fallback) {
  const s = typeof value === 'string' ? value.trim() : ''
  const m = /^(\d{1,2}):(\d{2})$/.exec(s)
  if (!m) return fallback
  const hh = Math.min(23, Math.max(0, Number(m[1])))
  const mm = Math.min(59, Math.max(0, Number(m[2])))
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

function hmToMinutes(hm) {
  const [h, m] = hm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** @param {unknown} raw @returns {Record<SlotSymbol, number>} */
export function normalizeSlotOdds(raw) {
  const s = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {}
  const out = {
    hero: clampOdd(s.hero, DEFAULT_SLOT_ODDS.hero),
    weapons: clampOdd(s.weapons, DEFAULT_SLOT_ODDS.weapons),
    equipment: clampOdd(s.equipment, DEFAULT_SLOT_ODDS.equipment),
    gold: clampOdd(s.gold, DEFAULT_SLOT_ODDS.gold),
    bell: clampOdd(s.bell, DEFAULT_SLOT_ODDS.bell),
    lemon: clampOdd(s.lemon, DEFAULT_SLOT_ODDS.lemon),
    cherry: clampOdd(s.cherry, DEFAULT_SLOT_ODDS.cherry),
    grape: clampOdd(s.grape, DEFAULT_SLOT_ODDS.grape),
  }
  const sum = Object.values(out).reduce((a, b) => a + b, 0)
  if (sum > 98) {
    const k = 98 / sum
    for (const key of /** @type {SlotSymbol[]} */ (Object.keys(out))) {
      out[key] = Math.round(out[key] * k * 10) / 10
    }
  }
  return out
}

/** @param {unknown} raw */
export function normalizeSlotBoost(raw) {
  const s = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {}
  const clampMult = (v, fb) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.round(Math.max(1, Math.min(10, n)) * 10) / 10 : fb
  }
  const mins = Number(s.bossWinMinutes)
  const endsAt = Number(s.manualEndsAt)
  return {
    bossWinMultiplier: clampMult(s.bossWinMultiplier, DEFAULT_SLOT_BOOST.bossWinMultiplier),
    bossWinMinutes: Number.isFinite(mins) ? Math.round(Math.max(0, Math.min(180, mins))) : DEFAULT_SLOT_BOOST.bossWinMinutes,
    scheduleEnabled: Boolean(s.scheduleEnabled),
    scheduleStart: parseHm(s.scheduleStart, DEFAULT_SLOT_BOOST.scheduleStart),
    scheduleEnd: parseHm(s.scheduleEnd, DEFAULT_SLOT_BOOST.scheduleEnd),
    scheduleMultiplier: clampMult(s.scheduleMultiplier, DEFAULT_SLOT_BOOST.scheduleMultiplier),
    manualMultiplier: clampMult(s.manualMultiplier, DEFAULT_SLOT_BOOST.manualMultiplier),
    manualEndsAt: Number.isFinite(endsAt) && endsAt > 0 ? Math.floor(endsAt) : 0,
  }
}

/** Compute active Onnenpotti multiplier from manual boost, scheduled daily hours, and boss-raid victory window. */
export function activeSlotMultiplier(rawBoost, now = Date.now(), lastRaidWinAt = 0) {
  const boost = normalizeSlotBoost(rawBoost)
  let multiplier = 1
  /** @type {'manual' | 'schedule' | 'boss_win' | null} */
  let reason = null
  let endsAt = 0

  if (boost.manualMultiplier > 1 && boost.manualEndsAt > now) {
    multiplier = boost.manualMultiplier
    reason = 'manual'
    endsAt = boost.manualEndsAt
  }
  if (boost.scheduleEnabled && boost.scheduleMultiplier > multiplier) {
    let curMin = 0
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(now))
      const hh = Number(parts.find(p => p.type === 'hour')?.value ?? 0)
      const mm = Number(parts.find(p => p.type === 'minute')?.value ?? 0)
      curMin = hh * 60 + mm
    } catch {
      const d = new Date(now)
      curMin = d.getHours() * 60 + d.getMinutes()
    }
    const startMin = hmToMinutes(boost.scheduleStart)
    const endMin = hmToMinutes(boost.scheduleEnd)
    const inWindow = startMin <= endMin
      ? (curMin >= startMin && curMin < endMin)
      : (curMin >= startMin || curMin < endMin)
    if (inWindow) {
      multiplier = boost.scheduleMultiplier
      reason = 'schedule'
      endsAt = 0
    }
  }
  if (boost.bossWinMultiplier > multiplier && boost.bossWinMinutes > 0 && Number.isFinite(lastRaidWinAt) && lastRaidWinAt > 0) {
    const bossEnds = lastRaidWinAt + boost.bossWinMinutes * 60000
    if (bossEnds > now) {
      multiplier = boost.bossWinMultiplier
      reason = 'boss_win'
      endsAt = bossEnds
    }
  }
  return { multiplier, reason, endsAt }
}

/** Multiply base odds by active boost multiplier, prioritizing packs/high prizes while preserving room for mixed combos & holds. */
export function effectiveSlotOdds(rawOdds, multiplier = 1) {
  const base = normalizeSlotOdds(rawOdds)
  const mult = Number.isFinite(multiplier) && multiplier > 1 ? Math.min(10, multiplier) : 1
  if (mult === 1) return base
  /** @type {SlotSymbol[]} */
  const highKeys = ['hero', 'weapons', 'equipment', 'gold', 'bell']
  /** @type {SlotSymbol[]} */
  const lowKeys = ['lemon', 'cherry', 'grape']
  /** @type {Record<SlotSymbol, number>} */
  const scaled = {
    hero: Math.round(base.hero * mult * 10) / 10,
    weapons: Math.round(base.weapons * mult * 10) / 10,
    equipment: Math.round(base.equipment * mult * 10) / 10,
    gold: Math.round(base.gold * mult * 10) / 10,
    bell: Math.round(base.bell * mult * 10) / 10,
    lemon: Math.round(base.lemon * (1 + (mult - 1) * 0.35) * 10) / 10,
    cherry: Math.round(base.cherry * (1 + (mult - 1) * 0.35) * 10) / 10,
    grape: Math.round(base.grape * (1 + (mult - 1) * 0.35) * 10) / 10,
  }
  const baseSum = Object.values(base).reduce((a, b) => a + b, 0)
  const cap = Math.min(48, Math.max(42, Math.round(baseSum * 0.78)))
  const highSum = highKeys.reduce((a, k) => a + scaled[k], 0)
  const lowSum = lowKeys.reduce((a, k) => a + scaled[k], 0)
  if (highSum + lowSum > cap) {
    if (highSum >= cap) {
      const kh = cap / highSum
      for (const k of highKeys) scaled[k] = Math.round(scaled[k] * kh * 10) / 10
      for (const k of lowKeys) scaled[k] = 0
    } else if (lowSum > 0) {
      const kl = (cap - highSum) / lowSum
      for (const k of lowKeys) scaled[k] = Math.round(scaled[k] * kl * 10) / 10
    }
  }
  return scaled
}

/**
 * A server-generated roll from 0 to 100 selects both the payout and the displayed symbols.
 * @param {number} roll
 * @param {boolean} [hasHeroPacks]
 * @param {boolean} [hasEquipmentPacks]
 * @param {boolean} [hasWeaponPacks]
 * @param {Partial<Record<SlotSymbol, number>>} [customOdds]
 */
export function resolveSlotSpin(roll, hasHeroPacks = true, hasEquipmentPacks = true, hasWeaponPacks = true, customOdds = undefined) {
  const odds = customOdds ? normalizeSlotOdds(customOdds) : DEFAULT_SLOT_ODDS
  if (roll < odds.hero) {
    if (hasHeroPacks) return matched('hero', 'hero')
    if (hasEquipmentPacks) return matched('equipment', 'equipment')
  }
  let threshold = odds.hero + odds.weapons
  if (roll >= odds.hero && roll < threshold && hasWeaponPacks) return matched('weapons', 'weapons')
  threshold += odds.equipment
  if (roll >= threshold - odds.equipment && roll < threshold && hasEquipmentPacks) return matched('equipment', 'equipment')
  for (const match of goldMatches) {
    const chance = odds[match.symbol] ?? match.chance
    threshold += chance
    if (roll >= threshold - chance && roll < threshold) return matched(match.symbol, 'gold', match.cents)
  }
  // Mixed (non-identical) winning combos share up to 9% of roll space (capped so >= 42% of spins stay losses).
  const mixedBudget = Math.max(0, Math.min(mixedComboTotalChance, 58 - threshold))
  if (mixedBudget > 0) {
    const scale = mixedBudget / mixedComboTotalChance
    for (const combo of mixedCombos) {
      const chance = combo.chance * scale
      threshold += chance
      if (roll >= threshold - chance && roll < threshold) return mixedResult(combo, roll)
    }
  }
  return { prize: /** @type {const} */ ('loss'), goldWon: 0, symbols: [...losingSequences[Math.floor(roll) % losingSequences.length]] }
}

/**
 * Reel hold, as on a real fruit machine: after a losing paid spin the player may lock one or two
 * reels for the next spin. A held spin can only pay the held symbol, and only when every locked reel
 * shows the same symbol. Each held spin returns less on average than a normal spin (about 0.5 gold
 * with packs valued at their shop price), so holding never beats the house.
 * Chance in percent, by the number of locked reels.
 * @type {Record<SlotSymbol, [number, number]>}
 */
export const holdWinChances = {
  cherry: [24, 50],
  lemon: [18, 38],
  bell: [10, 24],
  gold: [7, 17],
  equipment: [10, 24],
  hero: [4, 10],
  grape: [30, 60],
  weapons: [10, 24],
}

/** @type {Record<SlotSymbol, SlotResult['prize']>} */
const prizeOf = { cherry: 'gold', lemon: 'gold', bell: 'gold', gold: 'gold', equipment: 'equipment', hero: 'hero', grape: 'gold', weapons: 'weapons' }

/** Which reels may be locked after a spin: after any normal spin whose 3 reels are not all identical (loss or mixed combo). @param {{prize?: string, held?: boolean[], symbols?: SlotSymbol[]} | undefined} spin */
export const canHoldAfter = (spin) => Boolean(
  spin && !spin.held?.some(Boolean) && (
    spin.prize === 'loss' || (Array.isArray(spin.symbols) && new Set(spin.symbols).size > 1)
  ),
)

/** Validated hold mask with one or two locked reels, or undefined. @param {unknown} hold */
export function readHold(hold) {
  if (!Array.isArray(hold) || hold.length !== 3 || hold.some((value) => typeof value !== 'boolean')) return undefined
  const count = hold.filter(Boolean).length
  return count >= 1 && count <= 2 ? /** @type {boolean[]} */ (hold) : undefined
}

/** The symbol a hold can pay, or undefined when the locked reels disagree. @param {SlotSymbol[]} previous @param {boolean[]} hold */
export function heldSymbol(previous, hold) {
  const locked = previous.filter((_, reel) => hold[reel])
  return locked.length && locked.every((symbol) => symbol === locked[0]) ? locked[0] : undefined
}

/** Win chance in percent for a hold mask. @param {SlotSymbol[]} previous @param {boolean[]} hold */
export function holdChance(previous, hold) {
  const symbol = heldSymbol(previous, hold)
  const count = hold.filter(Boolean).length
  return symbol ? holdWinChances[symbol][count - 1] ?? 0 : 0
}

const reelKeys = /** @type {SlotSymbol[]} */ (Object.keys(slotSymbols))

/**
 * Resolve a held spin. `roll` is 0..99 and `pick` returns 0..1 for the free reels' symbols.
 * @param {number} roll @param {SlotSymbol[]} previous @param {boolean[]} hold @param {() => number} pick
 * @param {boolean} [hasHeroPacks] @param {boolean} [hasEquipmentPacks] @param {boolean} [hasWeaponPacks]
 * @param {number} [multiplier] @param {Partial<Record<SlotSymbol, number>>} [customOdds]
 * @returns {SlotResult & {held: boolean[]}}
 */
export function resolveHeldSpin(roll, previous, hold, pick, hasHeroPacks = true, hasEquipmentPacks = true, hasWeaponPacks = true, multiplier = 1, customOdds = undefined) {
  const symbol = heldSymbol(previous, hold)
  const available = symbol && (symbol !== 'hero' || hasHeroPacks) && (symbol !== 'equipment' || hasEquipmentPacks) && (symbol !== 'weapons' || hasWeaponPacks)
  const baseChance = holdChance(previous, hold)
  const scaled = symbol && customOdds
    ? baseChance * (normalizeSlotOdds(customOdds)[symbol] / Math.max(0.1, DEFAULT_SLOT_ODDS[symbol]))
    : baseChance * (multiplier > 1 ? Math.min(10, multiplier) : 1)
  const chance = Math.min(85, Math.max(0, scaled))
  if (symbol && available && roll < chance) {
    const cents = goldMatches.find((match) => match.symbol === symbol)?.cents ?? 0
    return { ...matched(symbol, prizeOf[symbol], cents), held: [...hold] }
  }
  const symbols = previous.map((current, reel) => hold[reel] ? current : reelKeys[Math.floor(pick() * reelKeys.length) % reelKeys.length])
  if (symbols.every((value) => value === symbols[0])) {
    // Never show three of a kind on a losing spin: move the first free reel one symbol on.
    const free = hold.findIndex((locked) => !locked)
    symbols[free] = reelKeys[(reelKeys.indexOf(symbols[free]) + 1) % reelKeys.length]
  }
  return { prize: 'loss', goldWon: 0, symbols, held: [...hold] }
}

/** @param {SlotSymbol[]} syms */
function isAccidentalMixedCombo(syms) {
  if (syms[0] === syms[1] && syms[1] === syms[2]) return true
  const goldCount = syms.filter((s) => s === 'gold').length
  const bellCount = syms.filter((s) => s === 'bell').length
  if (goldCount >= 2 || bellCount >= 2) return true
  const uniq = new Set(syms)
  return uniq.size === 3 && uniq.has('cherry') && uniq.has('lemon') && uniq.has('grape')
}

/** @type {SlotSymbol[]} */
const teaserPairPool = ['cherry', 'lemon', 'grape', 'equipment', 'weapons', 'hero']

/** Losing symbols for a normal spin drawn from `pick`, frequently showing 2 matching symbols to make Lukitse rewarding. @param {() => number} pick @returns {SlotSymbol[]} */
export function randomLosingSymbols(pick) {
  if (pick() < 0.58) {
    const pairSym = teaserPairPool[Math.floor(pick() * teaserPairPool.length) % teaserPairPool.length]
    let other = reelKeys[Math.floor(pick() * reelKeys.length) % reelKeys.length]
    if (other === pairSym) other = reelKeys[(reelKeys.indexOf(other) + 1) % reelKeys.length]
    const oddSlot = Math.floor(pick() * 3) % 3
    /** @type {SlotSymbol[]} */
    const syms = [pairSym, pairSym, pairSym]
    syms[oddSlot] = other
    if (!isAccidentalMixedCombo(syms)) return syms
  }
  for (let tries = 0; tries < 8; tries++) {
    const symbols = /** @type {SlotSymbol[]} */ ([0, 1, 2].map(() => reelKeys[Math.floor(pick() * reelKeys.length) % reelKeys.length]))
    if (!isAccidentalMixedCombo(symbols)) return symbols
  }
  return /** @type {SlotSymbol[]} */ (['cherry', 'cherry', 'bell'])
}

/**
 * Tuplaus (gamble), Casino only: straight after a gold win the player may stake that win on the
 * fourth reel. "2×" doubles it, a miss loses it. Even odds, so the house edge does not change.
 * The doubled win can be staked again, at most this many times in a row.
 */
export const doubleMaxRounds = 3

/** @typedef {{ cents: number, rounds: number }} SlotDouble */

/** A stored gamble offer, or null. @param {unknown} raw @returns {SlotDouble | null} */
export function readDouble(raw) {
  const value = /** @type {Partial<SlotDouble> | null} */ (raw && typeof raw === 'object' ? raw : null)
  if (!value || !Number.isSafeInteger(value.cents) || !Number.isSafeInteger(value.rounds)) return null
  const cents = /** @type {number} */ (value.cents)
  const rounds = /** @type {number} */ (value.rounds)
  return cents > 0 && rounds >= 0 && rounds < doubleMaxRounds ? { cents, rounds } : null
}

/** The gamble offer after a spin: only a gold win can be doubled. @param {SlotResult} spin */
export function doubleOfferAfter(spin) {
  const cents = Math.round(spin.goldWon * 100)
  return spin.prize === 'gold' && cents > 0 ? { cents, rounds: 0 } : null
}

/**
 * Resolve one gamble. `pick` returns 0..1. Returns the change in gold cents and the next offer.
 * @param {SlotDouble} offer @param {() => number} pick
 */
export function resolveDouble(offer, pick) {
  const won = pick() < 0.5
  const rounds = offer.rounds + 1
  return {
    won,
    deltaCents: won ? offer.cents : -offer.cents,
    reel: /** @type {'x2' | 'miss'} */ (won ? 'x2' : 'miss'),
    next: won && rounds < doubleMaxRounds ? { cents: offer.cents * 2, rounds } : null,
  }
}
