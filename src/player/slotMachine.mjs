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

/** A server-generated integer roll from 0 to 99 selects both the payout and the displayed symbols. */
export function resolveSlotSpin(roll, hasHeroPacks = true, hasEquipmentPacks = true, hasWeaponPacks = true) {
  if (roll < slotChances.hero) {
    if (hasHeroPacks) return matched('hero', 'hero')
    if (hasEquipmentPacks) return matched('equipment', 'equipment')
  }
  let threshold = slotChances.hero + slotChances.weapons
  if (roll >= slotChances.hero && roll < threshold && hasWeaponPacks) return matched('weapons', 'weapons')
  threshold += slotChances.equipment
  if (roll >= threshold - slotChances.equipment && roll < threshold && hasEquipmentPacks) return matched('equipment', 'equipment')
  for (const match of goldMatches) {
    threshold += match.chance
    if (roll >= threshold - match.chance && roll < threshold) return matched(match.symbol, 'gold', match.cents)
  }
  return { prize: /** @type {const} */ ('loss'), goldWon: 0, symbols: losingSequences[roll % losingSequences.length] }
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
 * @returns {SlotResult & {held: boolean[]}}
 */
export function resolveHeldSpin(roll, previous, hold, pick, hasHeroPacks = true, hasEquipmentPacks = true, hasWeaponPacks = true) {
  const symbol = heldSymbol(previous, hold)
  const available = symbol && (symbol !== 'hero' || hasHeroPacks) && (symbol !== 'equipment' || hasEquipmentPacks) && (symbol !== 'weapons' || hasWeaponPacks)
  if (symbol && available && roll < holdChance(previous, hold)) {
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
