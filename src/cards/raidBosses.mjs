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
export const officialRaidBosses = { 'iki-turso': raidBosses['iki-turso'] }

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
