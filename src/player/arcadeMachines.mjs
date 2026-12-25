// Shared logic and configurable rules for Kourakone (Claw Machine) and Onnenpyörä (Wheel of Fortune).
// Runs in both Node 24 server (HP705) and browser (Kasino + OBS Overlay + Admin Panel).

export const DEFAULT_CLAW_RULES = Object.freeze({
  costCoins: 1,
  durationSeconds: 120,
  grabChancePercent: 40,
  attemptSeconds: 9,
  spawnIntervalMinutes: 60,
  spawnChancePercent: 35,
  usvavalaWeight: 5,
  weaponsWeight: 5,
  equipmentWeight: 5,
  coinWeight: 85,
  coinAmount: 1,
})

function clampNum(value, min, max, fallback, decimals = 2) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  const factor = Math.pow(10, decimals)
  return Math.round(Math.min(max, Math.max(min, n)) * factor) / factor
}

export function normalizeClawRules(raw) {
  const s = raw && typeof raw === 'object' ? raw : {}
  return {
    costCoins: clampNum(s.costCoins, 0.1, 100, DEFAULT_CLAW_RULES.costCoins, 2),
    durationSeconds: Math.round(clampNum(s.durationSeconds, 20, 600, DEFAULT_CLAW_RULES.durationSeconds, 0)),
    grabChancePercent: clampNum(s.grabChancePercent, 1, 100, DEFAULT_CLAW_RULES.grabChancePercent, 1),
    attemptSeconds: Math.round(clampNum(s.attemptSeconds, 5, 20, DEFAULT_CLAW_RULES.attemptSeconds, 0)),
    spawnIntervalMinutes: Math.round(clampNum(s.spawnIntervalMinutes, 0, 480, DEFAULT_CLAW_RULES.spawnIntervalMinutes, 0)),
    spawnChancePercent: Math.round(clampNum(s.spawnChancePercent, 0, 100, DEFAULT_CLAW_RULES.spawnChancePercent, 0)),
    usvavalaWeight: clampNum(s.usvavalaWeight, 0, 100, DEFAULT_CLAW_RULES.usvavalaWeight, 1),
    weaponsWeight: clampNum(s.weaponsWeight, 0, 100, DEFAULT_CLAW_RULES.weaponsWeight, 1),
    equipmentWeight: clampNum(s.equipmentWeight, 0, 100, DEFAULT_CLAW_RULES.equipmentWeight, 1),
    coinWeight: clampNum(s.coinWeight, 0, 100, DEFAULT_CLAW_RULES.coinWeight, 1),
    coinAmount: clampNum(s.coinAmount, 0.1, 100, DEFAULT_CLAW_RULES.coinAmount, 2),
  }
}

/**
 * Compute boosted Kourakone grab chance with diminishing returns (+15% at 2×, max 60% unless base is higher)
 * so boost feels rewarding without turning every grab into a guaranteed win.
 */
export function effectiveClawGrabChance(basePercent, boostMultiplier = 1) {
  const base = clampNum(basePercent, 1, 100, DEFAULT_CLAW_RULES.grabChancePercent, 1)
  const boost = Number.isFinite(boostMultiplier) && boostMultiplier > 1 ? Math.min(10, boostMultiplier) : 1
  if (boost <= 1) return base
  const cap = Math.max(base, 60)
  const bonus = Math.round(Math.min(20, 15 * Math.sqrt(boost - 1)) * 10) / 10
  return Math.min(cap, Math.round((base + bonus) * 10) / 10)
}

/**
 * Roll a single Kourakone grab attempt.
 * First rolls `grabChancePercent` (default 40% grab / 60% slip, gently boosted during casino boost up to 60%),
 * then picks from the configured prize pool (5% Usvavala, 5% Arsenal, 5% Equipment, 85% Coins).
 */
export function rollClawAttempt(rawRules, available = {}, rand = Math.random, boostMultiplier = 1) {
  const rules = normalizeClawRules(rawRules)
  const boost = Number.isFinite(boostMultiplier) && boostMultiplier > 1 ? Math.min(10, boostMultiplier) : 1
  const effectiveGrabChance = effectiveClawGrabChance(rules.grabChancePercent, boost)
  const effectiveCoinAmount = Math.round(rules.coinAmount * boost * 100) / 100
  const grabRoll = rand() * 100
  if (grabRoll >= effectiveGrabChance) {
    return { grabbed: false, reward: null, boostMultiplier: boost, grabChancePercent: effectiveGrabChance }
  }
  const pool = []
  if (rules.usvavalaWeight > 0 && available.usvavala !== false) {
    pool.push({ kind: 'usvavala', packId: 'usvavala', label: 'Usvavala-pakka', weight: rules.usvavalaWeight })
  }
  if (rules.weaponsWeight > 0 && available.weapons !== false) {
    pool.push({ kind: 'weapons', packId: 'weapons', label: 'Arsenal-pakka', weight: rules.weaponsWeight })
  }
  if (rules.equipmentWeight > 0 && available.equipment !== false) {
    pool.push({ kind: 'equipment', packId: 'equipment', label: 'Equipment-pakka', weight: rules.equipmentWeight })
  }
  if (rules.coinWeight > 0) {
    const cents = Math.max(1, Math.round(effectiveCoinAmount * 100))
    const label = effectiveCoinAmount === 1 ? '1 kolikko' : `${effectiveCoinAmount} kolikkoa`
    pool.push({ kind: 'coin', cents, coins: cents / 100, label, weight: rules.coinWeight })
  }
  if (!pool.length) {
    const cents = Math.max(1, Math.round(effectiveCoinAmount * 100))
    return {
      grabbed: true,
      boostMultiplier: boost,
      grabChancePercent: effectiveGrabChance,
      reward: { kind: 'coin', cents, coins: cents / 100, label: effectiveCoinAmount === 1 ? '1 kolikko' : `${effectiveCoinAmount} kolikkoa` },
    }
  }
  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0)
  let cursor = rand() * totalWeight
  for (const item of pool) {
    cursor -= item.weight
    if (cursor <= 0) {
      const { weight: _w, ...reward } = item
      return { grabbed: true, boostMultiplier: boost, grabChancePercent: effectiveGrabChance, reward }
    }
  }
  const { weight: _w, ...fallback } = pool[pool.length - 1]
  return { grabbed: true, boostMultiplier: boost, grabChancePercent: effectiveGrabChance, reward: fallback }
}

/**
 * 12 sectors for Onnenpyörä (Wheel of Fortune):
 * Lose all (0×), 1× (own stake back), 2×, 3×, plus two giant jackpot ("jätti") sectors: 5× and 10×.
 * Total weight = 100 (60% lose, 18% 1×, 11% 2×, 6% 3×, 3.5% 5×, 1.5% 10× → ~90.5% RTP, 40% non-loss).
 */
export const WHEEL_SECTORS = Object.freeze([
  Object.freeze({ index: 0, id: 'lose-0', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#241226', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 1, id: 'x2-0', multiplier: 2, label: '2×', shortLabel: '2×', jackpot: false, color: '#114d3a', accent: '#3cf2a6', weight: 11 }),
  Object.freeze({ index: 2, id: 'lose-1', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#1b1021', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 3, id: 'x3-0', multiplier: 3, label: '3×', shortLabel: '3×', jackpot: false, color: '#163b72', accent: '#5dcaff', weight: 6 }),
  Object.freeze({ index: 4, id: 'lose-2', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#241226', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 5, id: 'x5', multiplier: 5, label: '5×', shortLabel: 'JÄTTI 5×', jackpot: true, color: '#8a4d06', accent: '#ffd95e', weight: 3.5 }),
  Object.freeze({ index: 6, id: 'lose-3', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#1b1021', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 7, id: 'x1-0', multiplier: 1, label: '1×', shortLabel: 'OMAT TAKAISIN', jackpot: false, color: '#3b3216', accent: '#f0cc6c', weight: 9 }),
  Object.freeze({ index: 8, id: 'lose-4', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#241226', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 9, id: 'x1-1', multiplier: 1, label: '1×', shortLabel: 'OMAT TAKAISIN', jackpot: false, color: '#3b3216', accent: '#f0cc6c', weight: 9 }),
  Object.freeze({ index: 10, id: 'lose-5', multiplier: 0, label: '0×', shortLabel: 'HÄVIÖ', jackpot: false, color: '#1b1021', accent: '#7e3652', weight: 10 }),
  Object.freeze({ index: 11, id: 'x10', multiplier: 10, label: '10×', shortLabel: 'SUPER 10×', jackpot: true, color: '#64137a', accent: '#ff90ff', weight: 1.5 }),
])

const TOTAL_WHEEL_WEIGHT = WHEEL_SECTORS.reduce((sum, s) => sum + s.weight, 0)

export function spinWheelOfFortune(betCents, rand = Math.random, boostMultiplier = 1) {
  const stake = Math.max(0, Math.round(Number(betCents) || 0))
  const boost = Number.isFinite(boostMultiplier) && boostMultiplier > 1 ? Math.min(10, boostMultiplier) : 1
  let cursor = rand() * TOTAL_WHEEL_WEIGHT
  let chosen = WHEEL_SECTORS[0]
  for (const sector of WHEEL_SECTORS) {
    cursor -= sector.weight
    if (cursor <= 0) {
      chosen = sector
      break
    }
  }
  const effectiveMultiplier = chosen.multiplier > 0
    ? Math.round(chosen.multiplier * boost * 10) / 10
    : 0
  const payoutCents = Math.round(stake * effectiveMultiplier)
  const fmtMult = Number.isInteger(effectiveMultiplier) ? `${effectiveMultiplier}×` : `${effectiveMultiplier.toLocaleString('fi-FI')}×`
  const label = effectiveMultiplier > 0 ? fmtMult : '0×'
  const shortLabel = boost > 1 && effectiveMultiplier > 0
    ? (chosen.jackpot ? `JÄTTI ${fmtMult}` : fmtMult)
    : chosen.shortLabel
  return {
    sectorIndex: chosen.index,
    sectorId: chosen.id,
    multiplier: effectiveMultiplier,
    baseMultiplier: chosen.multiplier,
    boostMultiplier: boost,
    label,
    shortLabel,
    jackpot: chosen.jackpot,
    betCents: stake,
    payoutCents,
  }
}
