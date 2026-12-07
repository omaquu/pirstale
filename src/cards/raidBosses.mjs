export const raidBosses = {
  kalma: {
    id: 'kalma', name: 'Kalma', element: 'shadow', baseline5Hp: 660,
    resistances: ['shadow'], weaknesses: ['gold', 'fire'],
    equipDropMult: 1.40, heroDropMult: 1.40, rarityBonus: 22, difficulty: 1.18,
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
    difficulty: 1.26,
  },
  spider: {
    id: 'spider', name: 'Varjolukki', element: 'poison', baseline5Hp: 630,
    resistances: ['shadow'], weaknesses: ['fire', 'gold'],
    equipDropMult: 1.35, heroDropMult: 1.35, rarityBonus: 20, difficulty: 1.14,
  },
}

export const defaultRaidBoss = 'iki-turso'
export const officialRaidBosses = { 'iki-turso': raidBosses['iki-turso'], spider: raidBosses.spider }
export const bossMultiplierBounds = Object.freeze({ min: 0.1, max: 10 })
const defaultBossBalance = Object.freeze({ damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 })
const balanceKeys = Object.keys(defaultBossBalance)
export const defaultBossRules = Object.freeze({
  rotation: Object.freeze(Object.keys(officialRaidBosses)),
  balance: Object.freeze(Object.fromEntries(Object.keys(officialRaidBosses).map(id => [id, defaultBossBalance]))),
})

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
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function normalizeBossBalance(raw) {
  return {
    damageMultiplier: isMultiplier(raw?.damageMultiplier) ? raw.damageMultiplier : 1,
    durabilityMultiplier: isMultiplier(raw?.durabilityMultiplier) ? raw.durabilityMultiplier : 1,
    hpMultiplier: isMultiplier(raw?.hpMultiplier) ? raw.hpMultiplier : 1,
  }
}

export function bossBalanceFor(rules, id) {
  return normalizeBossBalance(isOfficialRaidBoss(id) ? rules?.balance?.[id] : undefined)
}

export function normalizeBossRules(raw) {
  const rotation = Array.isArray(raw?.rotation) ? [...new Set(raw.rotation.filter(isOfficialRaidBoss))] : []
  return {
    rotation: rotation.length ? rotation : [...defaultBossRules.rotation],
    balance: Object.fromEntries(defaultBossRules.rotation.map(id => [id, bossBalanceFor(raw, id)])),
  }
}

export function validateBossRules(raw) {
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
  return normalizeBossRules(raw)
}

export function nextScheduledBoss(rules, previousId) {
  const { rotation } = normalizeBossRules(rules)
  return rotation[(rotation.indexOf(previousId) + 1) % rotation.length]
}
