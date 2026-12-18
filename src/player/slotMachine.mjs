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
/** @typedef {{ prize: keyof typeof slotChances, goldWon: number, symbols: SlotSymbol[] }} SlotResult */

/** @type {{ symbol: SlotSymbol, cents: number, chance: number }[]} */
export const goldMatches = [
  { symbol: 'grape', cents: 20, chance: 20 },
  { symbol: 'cherry', cents: 40, chance: 14 },
  { symbol: 'lemon', cents: 80, chance: 10 },
  { symbol: 'bell', cents: 200, chance: 6 },
  { symbol: 'gold', cents: 300, chance: 4 },
]

/** Rarest first: hero pack, weapon pack, equipment pack, then the gold prizes. About 0.57 gold back per spin. */
export const slotChances = {
  gold: goldMatches.reduce((total, match) => total + match.chance, 0),
  equipment: 3,
  weapons: 2,
  hero: 1,
  loss: 40,
}

/** @type {SlotSymbol[]} */
export const initialSlotSymbols = ['lemon', 'grape', 'cherry']

/** @type {SlotSymbol[][]} */
const losingSequences = [initialSlotSymbols, ['cherry', 'cherry', 'bell'], ['gold', 'lemon', 'gold'], ['grape', 'bell', 'lemon']]

/** @param {SlotSymbol} symbol @param {SlotResult['prize']} prize @returns {SlotResult} */
function matched(symbol, prize, cents = 0) {
  return { prize, goldWon: cents / 100, symbols: [symbol, symbol, symbol] }
}

/** @type {Record<SlotSymbol, number>} */
export const DEFAULT_SLOT_ODDS = {
  hero: 1,
  weapons: 2,
  equipment: 3,
  gold: 4,
  bell: 6,
  lemon: 10,
  cherry: 14,
  grape: 20,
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

/** Multiply base odds by active boost multiplier, capping total win probability at 98%. */
export function effectiveSlotOdds(rawOdds, multiplier = 1) {
  const base = normalizeSlotOdds(rawOdds)
  const mult = Number.isFinite(multiplier) && multiplier > 1 ? Math.min(10, multiplier) : 1
  if (mult === 1) return base
  /** @type {Record<SlotSymbol, number>} */
  const scaled = {
    hero: Math.round(base.hero * mult * 10) / 10,
    weapons: Math.round(base.weapons * mult * 10) / 10,
    equipment: Math.round(base.equipment * mult * 10) / 10,
    gold: Math.round(base.gold * mult * 10) / 10,
    bell: Math.round(base.bell * mult * 10) / 10,
    lemon: Math.round(base.lemon * mult * 10) / 10,
    cherry: Math.round(base.cherry * mult * 10) / 10,
    grape: Math.round(base.grape * mult * 10) / 10,
  }
  const sum = Object.values(scaled).reduce((a, b) => a + b, 0)
  if (sum > 98) {
    const k = 98 / sum
    for (const key of /** @type {SlotSymbol[]} */ (Object.keys(scaled))) {
      scaled[key] = Math.round(scaled[key] * k * 10) / 10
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
  return { prize: /** @type {const} */ ('loss'), goldWon: 0, symbols: losingSequences[Math.floor(roll) % losingSequences.length] }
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

/** Which reels may be locked after a spin: only after a normal spin that lost. @param {{prize?: string, held?: boolean[]} | undefined} spin */
export const canHoldAfter = (spin) => spin?.prize === 'loss' && !spin.held?.some(Boolean)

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

/** Losing symbols for a normal spin drawn from `pick`, so holds start from varied reels. @param {() => number} pick */
export function randomLosingSymbols(pick) {
  const symbols = /** @type {SlotSymbol[]} */ ([0, 1, 2].map(() => reelKeys[Math.floor(pick() * reelKeys.length) % reelKeys.length]))
  if (symbols[0] === symbols[1] && symbols[1] === symbols[2]) symbols[2] = reelKeys[(reelKeys.indexOf(symbols[2]) + 1) % reelKeys.length]
  return symbols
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
