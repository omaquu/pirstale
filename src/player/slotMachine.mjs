export const slotSymbols = {
  cherry: { icon: '🍒', name: 'Kirsikka' },
  lemon: { icon: '🍋', name: 'Sitruuna' },
  bell: { icon: '🔔', name: 'Kello' },
  gold: { icon: '🪙', name: 'Kultakolikko' },
  equipment: { icon: '⚔️', name: 'Aseet' },
  hero: { icon: '🃏', name: 'Hahmokortti' },
  grape: { icon: '🍇', name: 'Viinirypäleet' },
}

export const spinCostCents = 100

/** @typedef {keyof typeof slotSymbols} SlotSymbol */
/** @typedef {{ prize: keyof typeof slotChances, goldWon: number, symbols: SlotSymbol[] }} SlotResult */

/** @type {{ symbol: SlotSymbol, cents: number, chance: number }[]} */
export const goldMatches = [
  { symbol: 'cherry', cents: 50, chance: 17 },
  { symbol: 'lemon', cents: 80, chance: 10 },
  { symbol: 'bell', cents: 200, chance: 5 },
  { symbol: 'gold', cents: 300, chance: 3 },
]

export const slotChances = {
  gold: goldMatches.reduce((total, match) => total + match.chance, 0),
  equipment: 8,
  hero: 2,
  loss: 55,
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
export function resolveSlotSpin(roll, hasHeroPacks = true, hasEquipmentPacks = true) {
  if (roll < slotChances.hero && hasHeroPacks) return matched('hero', 'hero')
  let threshold = slotChances.hero + slotChances.equipment
  if (roll < threshold && hasEquipmentPacks) return matched('equipment', 'equipment')
  for (const match of goldMatches) {
    threshold += match.chance
    if (roll >= threshold - match.chance && roll < threshold) return matched(match.symbol, 'gold', match.cents)
  }
  return { prize: /** @type {const} */ ('loss'), goldWon: 0, symbols: losingSequences[roll % losingSequences.length] }
}

/**
 * Reel hold, as on a real fruit machine: after a losing paid spin the player may lock one or two
 * reels for the next spin. A held spin can only pay the held symbol, and only when every locked reel
 * shows the same symbol. Each held spin returns less on average than a normal spin (about 0.62 gold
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
  grape: [0, 0],
}

/** @type {Record<SlotSymbol, SlotResult['prize']>} */
const prizeOf = { cherry: 'gold', lemon: 'gold', bell: 'gold', gold: 'gold', equipment: 'equipment', hero: 'hero', grape: 'loss' }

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
export function resolveHeldSpin(roll, previous, hold, pick, hasHeroPacks = true, hasEquipmentPacks = true) {
  const symbol = heldSymbol(previous, hold)
  const available = symbol && (symbol !== 'hero' || hasHeroPacks) && (symbol !== 'equipment' || hasEquipmentPacks)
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
