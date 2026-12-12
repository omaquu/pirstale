export const rainChance = 0.30
export const rainBonus = 0.30
export const rainDescription = 'Vesisade · Bossin vahinko +30 % · Voitosta saalista +30 %'

export const sandstormChance = 0.30
export const sandstormMissChance = 0.20
export const sandstormBonus = 0.30
export const sandstormDescription = 'Hiekkamyrsky · Pelaajien huti +20 % · Voitosta saalista +30 %'

export const sunlightChance = 0.30
export const sunlightMissChance = 0.20
export const sunlightBonus = 0.30
export const sunlightDescription = 'Häikäisy (Verhot auki) · Pelaajien huti +20 % · Voitosta saalista +30 %'

export const weatherEffectIds = Object.freeze(['rain', 'sandstorm', 'sunlight'])

export const weatherEffectBounds = Object.freeze({
  chance: { min: 0, max: 1 },
  bossDamageBonus: { min: 0, max: 2 },
  missChance: { min: 0, max: 0.8 },
  dropBonus: { min: 0, max: 2 },
})

export const defaultWeatherRules = Object.freeze({
  rain: Object.freeze({
    chance: rainChance,
    bossDamageBonus: rainBonus,
    missChance: 0,
    dropBonus: rainBonus,
  }),
  sandstorm: Object.freeze({
    chance: sandstormChance,
    bossDamageBonus: 0,
    missChance: sandstormMissChance,
    dropBonus: sandstormBonus,
  }),
  sunlight: Object.freeze({
    chance: sunlightChance,
    bossDamageBonus: 0,
    missChance: sunlightMissChance,
    dropBonus: sunlightBonus,
  }),
})

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const inRange = (value, bounds) => Number.isFinite(value) && value >= bounds.min && value <= bounds.max
const effectKeys = Object.keys(weatherEffectBounds)

export function normalizeWeatherEffect(kind, raw) {
  const base = defaultWeatherRules[kind] ?? defaultWeatherRules.rain
  return {
    chance: inRange(raw?.chance, weatherEffectBounds.chance) ? raw.chance : base.chance,
    bossDamageBonus: inRange(raw?.bossDamageBonus, weatherEffectBounds.bossDamageBonus) ? raw.bossDamageBonus : base.bossDamageBonus,
    missChance: inRange(raw?.missChance, weatherEffectBounds.missChance) ? raw.missChance : base.missChance,
    dropBonus: inRange(raw?.dropBonus, weatherEffectBounds.dropBonus) ? raw.dropBonus : base.dropBonus,
  }
}

export function normalizeWeatherRules(raw) {
  return {
    rain: normalizeWeatherEffect('rain', raw?.rain),
    sandstorm: normalizeWeatherEffect('sandstorm', raw?.sandstorm),
    sunlight: normalizeWeatherEffect('sunlight', raw?.sunlight),
  }
}

export function validateWeatherRules(raw) {
  if (!isRecord(raw)) throw new Error('Sääilmiöiden asetukset ovat virheelliset.')
  for (const [kind, values] of Object.entries(raw)) {
    if (!weatherEffectIds.includes(kind) || !isRecord(values) ||
        Object.entries(values).some(([key, value]) => !effectKeys.includes(key) || !inRange(value, weatherEffectBounds[key]))) {
      throw new Error('Sääilmiön todennäköisyys-, vahinko-, huti- tai drop-arvo on sallitun rajan ulkopuolella.')
    }
  }
  return normalizeWeatherRules(raw)
}

export function weatherPoolForBoss(bossId) {
  if (bossId === 'jackpot') return []
  if (bossId === 'sandworm') return ['sandstorm']
  if (bossId === 'gunslinger') return ['sandstorm', 'rain']
  if (bossId === 'wow-player') return ['sunlight']
  return ['rain']
}

export function weatherKindForBoss(bossId) {
  if (bossId === 'sandworm') return 'sandstorm'
  if (bossId === 'wow-player') return 'sunlight'
  return 'rain'
}

export function weatherEffectConfig(weather, weatherRules) {
  if (weather !== 'rain' && weather !== 'sandstorm' && weather !== 'sunlight') {
    return { chance: 0, bossDamageBonus: 0, missChance: 0, dropBonus: 0 }
  }
  const rules = normalizeWeatherRules(weatherRules)
  return rules[weather]
}

/** @param {string | undefined} bossId @param {any} [weatherRules] */
export function rollRaidWeather(random = Math.random, bossId = undefined, weatherRules = undefined) {
  const pool = weatherPoolForBoss(bossId)
  if (!pool.length) return 'clear'
  if (pool.length === 1) {
    const kind = pool[0]
    const cfg = weatherEffectConfig(kind, weatherRules)
    return random() < cfg.chance ? kind : 'clear'
  }
  // Dual-weather arena (e.g. Wild West Gunslinger supports sandstorm OR rain, NEVER both at once!)
  const weights = pool.map(kind => ({ kind, chance: weatherEffectConfig(kind, weatherRules).chance }))
  const sum = weights.reduce((acc, w) => acc + w.chance, 0)
  if (sum <= 0) return 'clear'
  const combinedChance = Math.min(1, Math.max(...weights.map(w => w.chance)) + Math.min(...weights.map(w => w.chance)) * 0.5)
  const r = random()
  if (r >= combinedChance) return 'clear'
  const pick = (r / combinedChance) * sum
  let cursor = 0
  for (const w of weights) {
    cursor += w.chance
    if (pick < cursor) return w.kind
  }
  return weights[weights.length - 1].kind
}

/** @param {number} amount @param {string | undefined} weather @param {any} [weatherRules] */
export function bossDamage(amount, weather, weatherRules = undefined) {
  const bonus = weatherEffectConfig(weather, weatherRules).bossDamageBonus
  return bonus > 0 ? Math.round(amount * (1 + bonus)) : amount
}

/** @param {string | undefined} weather @param {any} [weatherRules] */
export function weatherMissChance(weather, weatherRules = undefined) {
  return weatherEffectConfig(weather, weatherRules).missChance
}

/** @param {string | undefined} weather @param {any} [weatherRules] */
export function weatherDropBonus(weather, weatherRules = undefined) {
  return weatherEffectConfig(weather, weatherRules).dropBonus
}

/** @param {string | undefined} weather @param {any} [weatherRules] */
export function weatherDescription(weather, weatherRules = undefined) {
  if (weather !== 'rain' && weather !== 'sandstorm' && weather !== 'sunlight') return ''
  const cfg = weatherEffectConfig(weather, weatherRules)
  const title = weather === 'sandstorm' ? 'Hiekkamyrsky' : weather === 'sunlight' ? 'Häikäisy (Verhot auki)' : 'Vesisade'
  const parts = [title]
  if (cfg.bossDamageBonus > 0) parts.push(`Bossin vahinko +${Math.round(cfg.bossDamageBonus * 100)} %`)
  if (cfg.missChance > 0) parts.push(`Pelaajien huti +${Math.round(cfg.missChance * 100)} %`)
  if (cfg.dropBonus > 0) parts.push(`Voitosta saalista +${Math.round(cfg.dropBonus * 100)} %`)
  return parts.join(' · ')
}

// A pack is indivisible. Each normal drop has its own roll to award a second
// copy to its original recipient, so every pack type receives the same uplift.
/** @param {any[]} drops @param {() => number} [random] @param {string} [weather] @param {any} [weatherRules] */
export function addRainLoot(drops, random = Math.random, weather = 'rain', weatherRules = undefined) {
  const bonus = weatherDropBonus(weather, weatherRules)
  const result = []
  for (const drop of drops) {
    result.push(drop)
    if (bonus > 0 && random() < bonus) {
      result.push({ ...drop, id: crypto.randomUUID(), weatherBonus: true })
    }
  }
  return result.map((drop, index) => {
    const launchAtMs = 750 + index * 480
    return { ...drop, launchAtMs, landAtMs: launchAtMs + (drop.landAtMs - drop.launchAtMs) }
  })
}
