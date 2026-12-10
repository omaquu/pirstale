// Shared rules and timings for the Onnenpotti surprise raid: a casino slot
// machine that every seated hero strikes once before it spins a single time.
// The server resolves the spin and every reward; the overlay only replays it.

export const JACKPOT_BASE_Z = -1.92
export const JACKPOT_MACHINE_SCALE = 1.04
/** Coin tray where packs, cards and coins leave the machine. @type {[number, number, number]} */
export const jackpotLootOrigin = [0, 0.62 * JACKPOT_MACHINE_SCALE, JACKPOT_BASE_Z + 0.72 * JACKPOT_MACHINE_SCALE]

/** Reel symbols reuse the casino machine icons so players recognise them. */
export const jackpotSymbols = {
  cherry: { icon: '🍒', name: 'Kirsikka' },
  lemon: { icon: '🍋', name: 'Sitruuna' },
  bell: { icon: '🔔', name: 'Kello' },
  gold: { icon: '🪙', name: 'Kultakolikko' },
  equipment: { icon: '⚔️', name: 'Aseet' },
  hero: { icon: '🃏', name: 'Hahmokortti' },
  grape: { icon: '🍇', name: 'Viinirypäleet' },
}

/** @typedef {keyof typeof jackpotSymbols} JackpotSymbol */
/** @typedef {'hero' | 'gear' | 'gold' | 'loss'} JackpotPrize */
/** @typedef {{ prize: JackpotPrize, symbols: JackpotSymbol[], goldEach: number }} JackpotSpin */

/** Coin prizes are paid to every participant. Chances are out of 100. */
export const jackpotGoldMatches = [
  { symbol: 'cherry', goldEach: 0.25, chance: 17 },
  { symbol: 'lemon', goldEach: 0.4, chance: 11 },
  { symbol: 'bell', goldEach: 0.75, chance: 7 },
  { symbol: 'gold', goldEach: 1.25, chance: 4 },
]

/** Chances out of 100. Nothing is guaranteed: a spin can lose. */
export const jackpotChances = {
  hero: 5,
  gear: 12,
  gold: jackpotGoldMatches.reduce((total, match) => total + match.chance, 0),
  loss: 0,
}
jackpotChances.loss = 100 - jackpotChances.hero - jackpotChances.gear - jackpotChances.gold

/** @type {JackpotSymbol[][]} */
const nearMisses = [
  ['hero', 'hero', 'grape'],
  ['equipment', 'equipment', 'lemon'],
  ['cherry', 'bell', 'cherry'],
  ['gold', 'gold', 'cherry'],
  ['grape', 'lemon', 'bell'],
  ['bell', 'hero', 'equipment'],
]

/**
 * One integer roll from 0 to 99 selects the prize and the displayed reels.
 * A prize tier whose cards are disabled in the catalog falls through to the next row.
 * @returns {JackpotSpin}
 */
export function resolveJackpotSpin(roll, hasHeroPacks = true, hasGear = true) {
  const value = Math.max(0, Math.min(99, Math.floor(Number(roll) || 0)))
  if (value < jackpotChances.hero && hasHeroPacks) return { prize: 'hero', symbols: ['hero', 'hero', 'hero'], goldEach: 0 }
  let threshold = jackpotChances.hero + jackpotChances.gear
  if (value < threshold && hasGear) return { prize: 'gear', symbols: ['equipment', 'equipment', 'equipment'], goldEach: 0 }
  for (const match of jackpotGoldMatches) {
    const floor = threshold
    threshold += match.chance
    if (value >= floor && value < threshold) {
      return { prize: 'gold', symbols: [match.symbol, match.symbol, match.symbol], goldEach: match.goldEach }
    }
  }
  return { prize: 'loss', symbols: nearMisses[value % nearMisses.length], goldEach: 0 }
}

/** Playback timings shared by the server timeline and the 3D arena (ms). */
export const jackpotTiming = {
  introMs: 6200,
  firstHitMs: 900,
  hitSpacingMs: 820,
  leverAfterLastHitMs: 1250,
  reelStopsMs: [2100, 3000, 4300],
  resultAfterSpinMs: 4700,
  winHoldMs: 2400,
  lossHoldMs: 2400,
  lootOpenMs: 1350,
}

export const jackpotPrizeText = {
  hero: '🃏 JACKPOT! Jokainen sankari saa hahmokorttipaketin!',
  gear: '⚔️ Kolme miekkaa! Jokainen sankari saa ase- ja varustekortin!',
  gold: '🪙 Kolikkosade! Jokainen sankari saa kultaa!',
  loss: '💔 Ei voittoa tällä kertaa… Onnenpotti jäi tyhjäksi.',
}
