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

export const jackpotPrizeKeys = /** @type {const} */ (['hero', 'gear', 'gold', 'coinRain'])
export const jackpotRewardBounds = Object.freeze({
  rarityBonus: { min: 0, max: 150, initial: 0 },
  heroPacks: { min: 1, max: 5, initial: 1 },
  weapons: { min: 1, max: 5, initial: 1 },
  equipment: { min: 1, max: 5, initial: 1 },
})

/** @param {unknown} [input] */
export function jackpotRewardsFor(input) {
  const raw = /** @type {Partial<Record<keyof typeof jackpotRewardBounds, number>> | undefined} */ (input)
  const fields = Object.keys(jackpotRewardBounds)
  return /** @type {Record<keyof typeof jackpotRewardBounds, number>} */ (Object.fromEntries(fields.map(key => {
    const { min, max, initial } = jackpotRewardBounds[key]
    return [key, Number.isInteger(raw?.[key]) && raw[key] >= min && raw[key] <= max ? raw[key] : initial]
  })))
}

export function validJackpotRewards(raw) {
  const normalized = jackpotRewardsFor(raw)
  return raw != null && typeof raw === 'object' && Object.entries(normalized).every(([key, value]) => raw[key] === value)
}

export function validJackpotOdds(odds) {
  return odds != null && typeof odds === 'object' && jackpotPrizeKeys.every(key =>
    Number.isInteger(odds[key]) && odds[key] >= 0 && odds[key] <= 100)
    && jackpotPrizeKeys.reduce((total, key) => total + odds[key], 0) <= 100
}

/** @param {unknown} [odds] */
export function jackpotOddsFor(odds) {
  const { hero, gear, gold, coinRain } = validJackpotOdds(odds) ? odds : jackpotChances
  return { hero, gear, gold, coinRain, loss: 100 - hero - gear - gold - coinRain }
}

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
export function resolveJackpotSpin(roll, hasHeroPacks = true, hasGear = true, odds = jackpotChances) {
  const value = Math.max(0, Math.min(99, Math.floor(Number(roll) || 0)))
  if (value < odds.hero && hasHeroPacks) return { prize: 'hero', symbols: ['hero', 'hero', 'hero'], goldEach: 0 }
  const threshold = odds.hero + odds.gear
  if (value < threshold && hasGear) return { prize: 'gear', symbols: ['equipment', 'equipment', 'equipment'], goldEach: 0 }
  if (value >= threshold && value < threshold + odds.gold) {
    const goldRoll = (value - threshold) * jackpotChances.gold / odds.gold
    let goldLimit = 0
    for (const match of jackpotGoldMatches) {
      goldLimit += match.chance
      if (goldRoll < goldLimit) return { prize: 'gold', symbols: [match.symbol, match.symbol, match.symbol], goldEach: match.goldEach }
    }
  }
  if (value >= threshold + odds.gold && value < threshold + odds.gold + odds.coinRain) {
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
 * Each hero takes a turn: hit the machine, pull the lever, watch the reels stop one by one,
 * see the result. The last reel crawls when the first two match, so the table can hold its breath.
 */
export const jackpotTiming = {
  introMs: 6200,
  firstTurnMs: 900,
  leverAfterHitMs: 600,
  reelStopsMs: [1400, 2500, 3700],
  teaseStopMs: 5400,
  resultAfterStopMs: 450,
  holdAfterResultMs: 1400,
  finaleAfterLastResultMs: 1200,
  winHoldMs: 2400,
  lossHoldMs: 2400,
  lootOpenMs: 1350,
  prizeFlightMs: 1100,
}

/** Reel stop times after the lever (ms). The last reel teases when the first two match. */
export function jackpotReelStops(symbols) {
  const [first, second, last] = jackpotTiming.reelStopsMs
  const tease = Array.isArray(symbols) && symbols[0] === symbols[1]
  return [first, second, tease ? jackpotTiming.teaseStopMs : last]
}

/** Result time after the lever for these reels (ms). */
export function jackpotResultAfterSpinMs(symbols) {
  return jackpotReelStops(symbols)[2] + jackpotTiming.resultAfterStopMs
}

/** Short per-hero result line. */
export function jackpotResultText(prize, goldEach = 0, rewards = jackpotRewardsFor()) {
  const gold = Number(goldEach).toLocaleString('fi-FI')
  if (prize === 'hero') return `🃏 JACKPOT! ${rewards.heroPacks} × hahmopakka`
  if (prize === 'gear') return `⚔️ ${rewards.weapons} × asekortti ja ${rewards.equipment} × varustekortti`
  if (prize === 'gold') return `🪙 +${gold} kultaa`
  if (prize === 'coinRain') return `🪙 KOLIKKOSADE! Kaikille +${gold} kultaa!`
  return '💔 Ei voittoa'
}

export const jackpotFinaleText = {
  win: '🎰 Onnenpotti maksoi! Voitot lentävät voittajille.',
  loss: '💔 Kukaan ei voittanut tällä kertaa… Onnenpotti jäi tyhjäksi.',
}

/** Losing reels for a disguised spin (the Mimic never pays). */
export function jackpotLossSymbols(index) {
  const i = Math.abs(Math.floor(Number(index) || 0)) % nearMisses.length
  return nearMisses[i]
}
