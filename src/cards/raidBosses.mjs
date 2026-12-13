import { defaultWeatherRules, normalizeWeatherRules, validateWeatherRules } from './raidWeather.mjs'
import { jackpotOddsFor, jackpotRewardsFor, validJackpotOdds, validJackpotRewards } from './jackpotRaid.mjs'

export const raidBosses = {
  kela: {
    id: 'kela', name: 'KELA', element: 'gold', baseline5Hp: 675,
    resistances: ['gold'], weaknesses: ['fire', 'lightning'],
    equipDropMult: 1.42, heroDropMult: 1.40, rarityBonus: 22, goldReward: 1, difficulty: 1.20,
  },
  kalma: {
    id: 'kalma', name: 'Kalma', element: 'shadow', baseline5Hp: 660,
    resistances: ['shadow'], weaknesses: ['gold', 'fire'],
    equipDropMult: 1.40, heroDropMult: 1.40, rarityBonus: 22, goldReward: 1, difficulty: 1.18,
  },
  'iki-turso': {
    id: 'iki-turso',
    name: 'Iki-Turso',
    element: 'water',
    baseline5Hp: 700,
    resistances: ['water', 'ice'],
    weaknesses: ['lightning'],
    equipDropMult: 1.45,
    heroDropMult: 1.43,
    rarityBonus: 24,
    goldReward: 1,
    difficulty: 1.26,
  },
  spider: {
    id: 'spider', name: 'Varjolukki', element: 'poison', baseline5Hp: 630,
    resistances: ['shadow'], weaknesses: ['fire', 'gold'],
    equipDropMult: 1.35, heroDropMult: 1.35, rarityBonus: 20, goldReward: 1, difficulty: 1.14,
  },
  kitt: {
    id: 'kitt', name: 'K.I.T.T.', element: 'fire', baseline5Hp: 680,
    resistances: ['fire'], weaknesses: ['lightning', 'water'],
    equipDropMult: 1.42, heroDropMult: 1.40, rarityBonus: 22, goldReward: 1, difficulty: 1.20,
  },
  sandworm: {
    id: 'sandworm', name: 'Hiekkamato', element: 'fire', baseline5Hp: 710,
    resistances: ['fire', 'poison'], weaknesses: ['water', 'ice'],
    equipDropMult: 1.44, heroDropMult: 1.42, rarityBonus: 23, goldReward: 1, difficulty: 1.22,
  },
  gunslinger: {
    id: 'gunslinger', name: 'Billy the Kid', element: 'fire', baseline5Hp: 690,
    resistances: ['fire'], weaknesses: ['water', 'shadow'],
    equipDropMult: 1.44, heroDropMult: 1.42, rarityBonus: 23, goldReward: 1, difficulty: 1.22,
  },
  lilith: {
    id: 'lilith', name: 'Lilith', element: 'shadow', baseline5Hp: 720,
    resistances: ['shadow', 'fire'], weaknesses: ['gold', 'ice'],
    equipDropMult: 1.48, heroDropMult: 1.45, rarityBonus: 25, goldReward: 1, difficulty: 1.26,
  },
  godzilla: {
    id: 'godzilla', name: 'Godzilla', element: 'lightning', baseline5Hp: 760,
    resistances: ['water', 'lightning'], weaknesses: ['ice', 'shadow'],
    equipDropMult: 1.50, heroDropMult: 1.46, rarityBonus: 26, goldReward: 1, difficulty: 1.28,
  },
  // Surprise casino raid: no combat. Prizes come from src/cards/jackpotRaid.mjs.
  jackpot: {
    id: 'jackpot', name: 'Onnenpotti', element: 'gold', baseline5Hp: 500,
    resistances: [], weaknesses: [],
    equipDropMult: 0, heroDropMult: 0, rarityBonus: 0, goldReward: 0, difficulty: 1,
  },
  mimic: {
    id: 'mimic', name: 'Mimic', element: 'gold', baseline5Hp: 700,
    resistances: ['gold'], weaknesses: ['fire', 'lightning'],
    equipDropMult: 1.46, heroDropMult: 1.44, rarityBonus: 24, goldReward: 1, difficulty: 1.24,
  },
  minotaur: {
    id: 'minotaur', name: 'Minotaurus', element: 'fire', baseline5Hp: 700,
    resistances: ['fire'], weaknesses: ['water', 'ice'],
    equipDropMult: 1.44, heroDropMult: 1.42, rarityBonus: 23, goldReward: 1, difficulty: 1.22,
  },
  muumipappa: {
    id: 'muumipappa', name: 'Muumipappa', element: 'ice', baseline5Hp: 720,
    resistances: ['ice', 'water'], weaknesses: ['fire', 'shadow'],
    equipDropMult: 1.48, heroDropMult: 1.45, rarityBonus: 25, goldReward: 1, difficulty: 1.24,
  },
  'wow-player': {
    id: 'wow-player', name: 'WoW-pelaaja', element: 'poison', baseline5Hp: 740,
    resistances: ['poison', 'lightning'], weaknesses: ['water', 'gold'],
    equipDropMult: 1.50, heroDropMult: 1.46, rarityBonus: 26, goldReward: 1, difficulty: 1.26,
  },
}

export const defaultRaidBoss = 'iki-turso'
export const officialRaidBosses = {
  'iki-turso': raidBosses['iki-turso'],
  spider: raidBosses.spider,
  kitt: raidBosses.kitt,
  sandworm: raidBosses.sandworm,
  gunslinger: raidBosses.gunslinger,
  lilith: raidBosses.lilith,
  godzilla: raidBosses.godzilla,
  kalma: raidBosses.kalma,
  minotaur: raidBosses.minotaur,
  mimic: raidBosses.mimic,
  jackpot: raidBosses.jackpot,
  muumipappa: raidBosses.muumipappa,
  'wow-player': raidBosses['wow-player'],
}
const defaultRotation = ['iki-turso', 'spider', 'kitt', 'sandworm', 'gunslinger', 'lilith', 'godzilla', 'muumipappa', 'wow-player']
export const bossMultiplierBounds = Object.freeze({ min: 0.1, max: 10 })
/** Onnenpotti can replace a scheduled hourly raid as a surprise. Chance is a fraction (0..1). */
export const SURPRISE_RAID_BOSS = 'jackpot'
export const surpriseChanceBounds = Object.freeze({ min: 0, max: 1 })
export const defaultSurpriseChance = 0
export const rotationWeightMax = 100
export const rotationWeightFor = (weights, id) => weights?.[id] ?? 1
export const bossRewardBounds = Object.freeze({
  baseHp: { min: 100, max: 50000 },
  extraAttackMax: { min: 0, max: 1 },
  equipDropMult: { min: 0, max: 10 },
  heroDropMult: { min: 0, max: 10 },
  rarityBonus: { min: 0, max: 100 },
  goldReward: { min: 0, max: 100 },
})
export const allSeasonPackIds = Object.freeze([
  'equipment',
  'weapons',
  'classic',
  'beta',
  'cyberpunk',
  'streamer',
  'vaporwave',
  'dark',
  'neko',
  'usvavala',
])
export const defaultSeasonPacks = Object.freeze([
  'equipment',
  'cyberpunk',
  'streamer',
  'vaporwave',
  'dark',
  'neko',
])
export const season2DefaultPacks = Object.freeze([
  'equipment',
  'weapons',
  'cyberpunk',
  'vaporwave',
])

const defaultBossBalance = Object.freeze({ damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 })
const balanceKeys = Object.keys(defaultBossBalance)
const rewardKeys = Object.keys(bossRewardBounds)

export function defaultBossRewards(id) {
  const boss = raidBosses[id] ?? raidBosses[defaultRaidBoss]
  return {
    baseHp: boss.baseline5Hp,
    extraAttackMax: 0.5,
    equipDropMult: boss.equipDropMult,
    heroDropMult: boss.heroDropMult,
    rarityBonus: boss.rarityBonus,
    goldReward: boss.goldReward ?? 1,
  }
}

function makeDefaultSeason(id, name, rotation, seasonPacks) {
  const officialIds = Object.keys(officialRaidBosses)
  return {
    id,
    name,
    rotation: [...rotation],
    balance: Object.fromEntries(officialIds.map(bossId => [bossId, { ...defaultBossBalance }])),
    rewards: Object.fromEntries(officialIds.map(bossId => [bossId, defaultBossRewards(bossId)])),
    seasonPacks: [...seasonPacks],
    weather: normalizeWeatherRules(defaultWeatherRules),
    surpriseChance: defaultSurpriseChance,
    jackpotOdds: jackpotOddsFor(),
    jackpotRewards: jackpotRewardsFor(),
    rotationMode: 'ordered',
    rotationWeights: {},
  }
}

export function createDefaultSeasons() {
  return [
    makeDefaultSeason('season-1', 'Season 1', defaultRotation, defaultSeasonPacks),
    makeDefaultSeason('season-2', 'Season 2', ['lilith', 'godzilla', 'gunslinger', 'kitt', 'sandworm'], season2DefaultPacks),
  ]
}

export const defaultBossRules = Object.freeze({
  activeSeason: 'season-1',
  rotation: Object.freeze(defaultRotation),
  balance: Object.freeze(Object.fromEntries(Object.keys(officialRaidBosses).map(id => [id, defaultBossBalance]))),
  rewards: Object.freeze(Object.fromEntries(Object.keys(officialRaidBosses).map(id => [id, Object.freeze(defaultBossRewards(id))]))),
  seasonPacks: defaultSeasonPacks,
  weather: defaultWeatherRules,
  seasons: Object.freeze(createDefaultSeasons()),
})

/**
 * Extra boss attack chance scaled by party size (1..12 players):
 * - 1 player: 0% (fair solo)
 * - 5 players: ~36% of maxChance (~18% at default 50%)
 * - 12 players: maxChance (default 50%)
 */
export function bossExtraAttackChance(playerCount, maxChance = 0.5) {
  const count = Math.max(1, Math.min(12, Math.round(Number(playerCount) || 1)))
  if (count <= 1) return 0
  const cap = Number.isFinite(maxChance) ? Math.max(0, Math.min(1, maxChance)) : 0.5
  return Math.min(cap, ((count - 1) / 11) * cap)
}

export function isOfficialRaidBoss(id) {
  return typeof id === 'string' && Object.hasOwn(officialRaidBosses, id)
}

export function officialRaidBossId(id) {
  return isOfficialRaidBoss(id) ? id : defaultRaidBoss
}

export function isRaidBoss(id) {
  return typeof id === 'string' && Object.hasOwn(raidBosses, id)
}
export function raidBossId(id) {
  return isRaidBoss(id) ? id : defaultRaidBoss
}

const isMultiplier = value => Number.isFinite(value) && value >= bossMultiplierBounds.min && value <= bossMultiplierBounds.max
const isInRange = (value, bounds) => Number.isFinite(value) && value >= bounds.min && value <= bounds.max
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function normalizeBossBalance(raw) {
  return {
    damageMultiplier: isMultiplier(raw?.damageMultiplier) ? raw.damageMultiplier : 1,
    durabilityMultiplier: isMultiplier(raw?.durabilityMultiplier) ? raw.durabilityMultiplier : 1,
    hpMultiplier: isMultiplier(raw?.hpMultiplier) ? raw.hpMultiplier : 1,
  }
}

export function normalizeBossRewards(id, raw) {
  const base = defaultBossRewards(id)
  return {
    baseHp: isInRange(raw?.baseHp, bossRewardBounds.baseHp) ? Math.round(raw.baseHp) : base.baseHp,
    extraAttackMax: isInRange(raw?.extraAttackMax, bossRewardBounds.extraAttackMax) ? raw.extraAttackMax : base.extraAttackMax,
    equipDropMult: isInRange(raw?.equipDropMult, bossRewardBounds.equipDropMult) ? raw.equipDropMult : base.equipDropMult,
    heroDropMult: isInRange(raw?.heroDropMult, bossRewardBounds.heroDropMult) ? raw.heroDropMult : base.heroDropMult,
    rarityBonus: isInRange(raw?.rarityBonus, bossRewardBounds.rarityBonus) ? raw.rarityBonus : base.rarityBonus,
    goldReward: isInRange(raw?.goldReward, bossRewardBounds.goldReward) ? raw.goldReward : base.goldReward,
  }
}

export function bossBalanceFor(rules, id) {
  return normalizeBossBalance(isOfficialRaidBoss(id) ? rules?.balance?.[id] : undefined)
}

export function bossRewardsFor(rules, id) {
  const source = rules?.rewards ? rules.rewards[id] : rules
  return normalizeBossRewards(id, source)
}

export function normalizeSeasonPacks(raw) {
  if (!Array.isArray(raw)) return [...defaultSeasonPacks]
  return [...new Set(raw.filter(id => typeof id === 'string' && allSeasonPackIds.includes(id)))]
}

export function seasonPacksFor(rules) {
  return normalizeSeasonPacks(rules?.seasonPacks)
}

export function weatherRulesFor(rules) {
  return normalizeWeatherRules(rules?.weather)
}

function normalizeSeasonEntry(raw, fallback) {
  const officialIds = Object.keys(officialRaidBosses)
  const savedRotation = Array.isArray(raw?.rotation) ? [...new Set(raw.rotation.filter(isOfficialRaidBoss))] : []
  const rotation = savedRotation.length ? savedRotation : [...fallback.rotation]
  const rotationWeights = Object.fromEntries(Object.entries(raw?.rotationWeights ?? {}).filter(([id, weight]) =>
    isOfficialRaidBoss(id) && Number.isInteger(weight) && weight >= 0 && weight <= rotationWeightMax))
  const rotationMode = raw?.rotationMode === 'weighted' && rotation.some(id => rotationWeightFor(rotationWeights, id) > 0) ? 'weighted' : 'ordered'
  const id = typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 32) : fallback.id
  const name = typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 40) : fallback.name
  return {
    id,
    name,
    rotation,
    balance: Object.fromEntries(officialIds.map(bossId => [bossId, bossBalanceFor(raw, bossId)])),
    rewards: Object.fromEntries(officialIds.map(bossId => [bossId, normalizeBossRewards(bossId, raw?.rewards?.[bossId])])),
    seasonPacks: Array.isArray(raw?.seasonPacks) ? normalizeSeasonPacks(raw.seasonPacks) : [...fallback.seasonPacks],
    weather: raw?.weather ? normalizeWeatherRules(raw.weather) : normalizeWeatherRules(fallback.weather),
    surpriseChance: isInRange(raw?.surpriseChance, surpriseChanceBounds) ? raw.surpriseChance
      : fallback.surpriseChance ?? defaultSurpriseChance,
    jackpotOdds: jackpotOddsFor(raw?.jackpotOdds ?? fallback.jackpotOdds),
    jackpotRewards: jackpotRewardsFor(raw?.jackpotRewards ?? fallback.jackpotRewards),
    rotationMode,
    rotationWeights,
  }
}

export function normalizeBossRules(raw) {
  const defaults = createDefaultSeasons()
  const officialIds = Object.keys(officialRaidBosses)
  const topRotation = Array.isArray(raw?.rotation) ? [...new Set(raw.rotation.filter(isOfficialRaidBoss))] : []
  const hasExplicitSeasons = Array.isArray(raw?.seasons) && raw.seasons.length > 0

  let seasons
  if (hasExplicitSeasons) {
    const seen = new Set()
    seasons = []
    for (let i = 0; i < raw.seasons.length; i++) {
      const entry = raw.seasons[i]
      if (!isRecord(entry)) continue
      const fallback = defaults[i] ?? makeDefaultSeason(`season-${i + 1}`, `Season ${i + 1}`, officialIds, defaultSeasonPacks)
      const normalized = normalizeSeasonEntry(entry, fallback)
      if (seen.has(normalized.id)) continue
      seen.add(normalized.id)
      seasons.push(normalized)
    }
    if (!seasons.length) seasons = defaults
  } else {
    const s1 = normalizeSeasonEntry(
      {
        id: 'season-1',
        name: 'Season 1',
        rotation: topRotation.length ? topRotation : defaults[0].rotation,
        balance: raw?.balance,
        rewards: raw?.rewards,
        seasonPacks: raw?.seasonPacks,
        weather: raw?.weather,
        surpriseChance: raw?.surpriseChance,
        jackpotOdds: raw?.jackpotOdds,
        jackpotRewards: raw?.jackpotRewards,
        rotationMode: raw?.rotationMode,
        rotationWeights: raw?.rotationWeights,
      },
      defaults[0],
    )
    seasons = [s1, defaults[1]]
  }

  const activeSeasonId = typeof raw?.activeSeason === 'string' && seasons.some(s => s.id === raw.activeSeason)
    ? raw.activeSeason
    : seasons[0].id
  const active = seasons.find(s => s.id === activeSeasonId) ?? seasons[0]

  return {
    activeSeason: active.id,
    rotation: [...active.rotation],
    balance: Object.fromEntries(officialIds.map(id => [id, { ...active.balance[id] }])),
    rewards: Object.fromEntries(officialIds.map(id => [id, { ...active.rewards[id] }])),
    seasonPacks: [...active.seasonPacks],
    weather: normalizeWeatherRules(active.weather),
    surpriseChance: active.surpriseChance,
    jackpotOdds: { ...active.jackpotOdds },
    jackpotRewards: { ...active.jackpotRewards },
    rotationMode: active.rotationMode,
    rotationWeights: { ...active.rotationWeights },
    seasons,
  }
}

function validateSeasonConfig(raw) {
  const rotation = raw?.rotation
  if (!Array.isArray(rotation) || !rotation.length || !rotation.every(isOfficialRaidBoss) ||
      new Set(rotation).size !== rotation.length) {
    throw new Error('Valitse bossikiertoon vähintään yksi virallinen bossi. Sama bossi voi olla kierrossa kerran.')
  }
  if (raw.balance !== undefined) {
    if (!isRecord(raw.balance)) throw new Error('Bossien tasapainoasetukset ovat virheelliset.')
    for (const [id, values] of Object.entries(raw.balance)) {
      if (!isOfficialRaidBoss(id) || !isRecord(values) ||
          Object.entries(values).some(([key, value]) => !balanceKeys.includes(key) || !isMultiplier(value))) {
        throw new Error('Bossien vahinko-, kestävyys- ja HP-kertoimien pitää olla välillä 0,1–10.')
      }
    }
  }
  if (raw.rewards !== undefined) {
    if (!isRecord(raw.rewards)) throw new Error('Bossien palkinto- ja drop-asetukset ovat virheelliset.')
    for (const [id, values] of Object.entries(raw.rewards)) {
      if (!isOfficialRaidBoss(id) || !isRecord(values) ||
          Object.entries(values).some(([key, value]) => !rewardKeys.includes(key) || !isInRange(value, bossRewardBounds[key]))) {
        throw new Error('Bossien HP-, lisähyökkäys-, drop-, rarity- tai kolikkoarvot ovat sallitun rajan ulkopuolella.')
      }
    }
  }
  if (raw.seasonPacks !== undefined) {
    if (!Array.isArray(raw.seasonPacks) ||
        raw.seasonPacks.some(id => typeof id !== 'string' || !allSeasonPackIds.includes(id))) {
      throw new Error('Seasonin korttipakkojen valinta on virheellinen.')
    }
  }
  if (raw.weather !== undefined) {
    validateWeatherRules(raw.weather)
  }
  if (raw.surpriseChance !== undefined && !isInRange(raw.surpriseChance, surpriseChanceBounds)) {
    throw new Error('Onnenpotti-yllätysraidin todennäköisyyden pitää olla 0–100 %.')
  }
  if (raw.jackpotOdds !== undefined && !validJackpotOdds(raw.jackpotOdds)) {
    throw new Error('Onnenpotin palkintojen todennäköisyydet ovat kokonaisprosentteja ja niiden summa voi olla enintään 100 %.')
  }
  if (raw.jackpotRewards !== undefined && !validJackpotRewards(raw.jackpotRewards)) {
    throw new Error('Onnenpotin palkintomäärät tai raritybonus ovat sallitun alueen ulkopuolella.')
  }
  if (raw.rotationMode !== undefined && raw.rotationMode !== 'ordered' && raw.rotationMode !== 'weighted') {
    throw new Error('Bossikierron valintatapa on virheellinen.')
  }
  if (raw.rotationWeights !== undefined && (!isRecord(raw.rotationWeights) ||
      Object.entries(raw.rotationWeights).some(([id, weight]) => !isOfficialRaidBoss(id) ||
        !Number.isInteger(weight) || weight < 0 || weight > rotationWeightMax))) {
    throw new Error('Bossien painot ovat kokonaislukuja väliltä 0–100.')
  }
  if (raw.rotationMode === 'weighted' && !rotation.some(id => rotationWeightFor(raw.rotationWeights, id) > 0)) {
    throw new Error('Anna vähintään yhdelle kierrossa olevalle bossille paino yli nollan.')
  }
}

export function validateBossRules(raw) {
  if (!isRecord(raw)) throw new Error('Bossiasetukset puuttuvat.')
  if (raw.seasons !== undefined) {
    if (!Array.isArray(raw.seasons) || !raw.seasons.length || raw.seasons.length > 12) {
      throw new Error('Seasoneita pitää olla 1–12.')
    }
    const ids = new Set()
    for (const season of raw.seasons) {
      if (!isRecord(season) || typeof season.id !== 'string' || !season.id.trim() || typeof season.name !== 'string' || !season.name.trim()) {
        throw new Error('Jokaisella seasonilla pitää olla nimi ja tunnus.')
      }
      if (ids.has(season.id.trim())) throw new Error('Seasonin tunnus ei voi olla sama kahdesti.')
      ids.add(season.id.trim())
      validateSeasonConfig(season)
    }
    if (raw.activeSeason !== undefined && !ids.has(raw.activeSeason)) {
      throw new Error('Valittu aktiivinen season puuttuu listalta.')
    }
  } else {
    validateSeasonConfig(raw)
  }
  return normalizeBossRules(raw)
}

export function surpriseChanceFor(rules) {
  return normalizeBossRules(rules).surpriseChance
}

export function liveRaidBossId(id) {
  return officialRaidBossId(id)
}

export function nextScheduledBoss(rules, previousId) {
  const { rotation } = normalizeBossRules(rules)
  return rotation[(rotation.indexOf(previousId) + 1) % rotation.length]
}

export function rotationBossForHour(rules, previousId, run, hour, heldId) {
  const { rotation, rotationMode, rotationWeights } = normalizeBossRules(rules)
  if (rotationMode !== 'weighted') return rotation[(rotation.indexOf(previousId) + 1) % rotation.length]
  if (rotation.includes(heldId) && rotationWeightFor(rotationWeights, heldId) > 0) return heldId
  const key = `${run ?? ''}:${hour}`
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b)
  const total = rotation.reduce((sum, id) => sum + rotationWeightFor(rotationWeights, id), 0)
  let roll = ((hash ^ (hash >>> 16)) >>> 0) / 4294967296 * total
  return rotation.find(id => (roll -= rotationWeightFor(rotationWeights, id)) < 0) ?? rotation[0]
}
