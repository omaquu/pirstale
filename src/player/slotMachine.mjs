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
