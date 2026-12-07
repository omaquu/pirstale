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
}

export const defaultRaidBoss = 'iki-turso'
export function isRaidBoss(id) {
  return typeof id === 'string' && Object.hasOwn(raidBosses, id)
}
export function raidBossId(id) {
  return isRaidBoss(id) ? id : defaultRaidBoss
}
