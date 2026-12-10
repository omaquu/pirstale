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
  /** On the drums for the Kasino's weapon pack; the raid jackpot never lands on it. */
  weapons: { icon: '🗡️', name: 'Asepakka' },
}

/** @typedef {keyof typeof jackpotSymbols} JackpotSymbol */
/** @typedef {'hero' | 'gear' | 'gold' | 'coinRain' | 'loss'} JackpotPrize */
/** @typedef {{ prize: JackpotPrize, symbols: JackpotSymbol[], goldEach: number }} JackpotSpin */

/** Personal coin prizes, paid only to the hero who spun them. Chances are out of 100. */
export const jackpotGoldMatches = [
  { symbol: 'cherry', goldEach: 0.25, chance: 17 },
  { symbol: 'lemon', goldEach: 0.4, chance: 11 },
  { symbol: 'bell', goldEach: 0.75, chance: 7 },
]

/** Three gold coins is the shared combo: every participant gets this much gold. */
export const jackpotCoinRainGold = 0.5

/**
 * Chances out of 100 for one hero's own spin. Every hero spins once; nothing is
 * guaranteed. Only the coin rain combo pays the whole party.
 */
export const jackpotChances = {
  hero: 5,
  gear: 12,
  gold: jackpotGoldMatches.reduce((total, match) => total + match.chance, 0),
  coinRain: 4,
  loss: 0,
}
jackpotChances.loss = 100 - jackpotChances.hero - jackpotChances.gear - jackpotChances.gold - jackpotChances.coinRain

/** @type {JackpotSymbol[][]} */
const nearMisses = [
  ['hero', 'hero', 'grape'],
  ['equipment', 'equipment', 'lemon'],
  ['cherry', 'bell', 'cherry'],
  ['gold', 'gold', 'cherry'],
  ['grape', 'lemon', 'bell'],
  ['bell', 'hero', 'equipment'],
  ['grape', 'grape', 'gold'],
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
  if (value >= threshold && value < threshold + jackpotChances.coinRain) {
    return { prize: 'coinRain', symbols: ['gold', 'gold', 'gold'], goldEach: jackpotCoinRainGold }
  }
  return { prize: 'loss', symbols: nearMisses[value % nearMisses.length], goldEach: 0 }
}

/** First roll of each prize tier, for forced preview spins. */
export const jackpotForcedRolls = {
  hero: 0,
  gear: jackpotChances.hero,
  gold: jackpotChances.hero + jackpotChances.gear,
  coinRain: jackpotChances.hero + jackpotChances.gear + jackpotChances.gold,
  loss: 99,
}
/** Preview sequence that shows every outcome in turn. */
export const jackpotMixedPreview = ['hero', 'loss', 'gear', 'gold', 'loss', 'coinRain']

/**
 * Playback timings shared by the server timeline and the 3D arena (ms).
 * Each hero takes a turn: hit the machine, pull the lever, watch the reels, see the result.
 */
export const jackpotTiming = {
  introMs: 6200,
  firstTurnMs: 900,
  turnMs: 4300,
  leverAfterHitMs: 600,
  reelStopsMs: [1100, 1650, 2300],
  resultAfterSpinMs: 2650,
  finaleAfterLastResultMs: 1200,
  winHoldMs: 2400,
  lossHoldMs: 2400,
  lootOpenMs: 1350,
}

/** Short per-hero result line. */
export function jackpotResultText(prize, goldEach = 0) {
  const gold = Number(goldEach).toLocaleString('fi-FI')
  if (prize === 'hero') return '🃏 JACKPOT! Hahmokorttipaketti!'
  if (prize === 'gear') return '⚔️ Ase- ja varustekortti!'
  if (prize === 'gold') return `🪙 +${gold} kultaa`
  if (prize === 'coinRain') return `🪙 KOLIKKOSADE! Kaikille +${gold} kultaa!`
  return '💔 Ei voittoa'
}

export const jackpotFinaleText = {
  win: '🎰 Onnenpotti maksoi! Voitot lentävät voittajille.',
  loss: '💔 Kukaan ei voittanut tällä kertaa… Onnenpotti jäi tyhjäksi.',
}
