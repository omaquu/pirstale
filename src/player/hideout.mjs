/**
 * Pure ESM game rules & state helpers for "Usvakätkö" (2.5D IdleRPG & Hideout).
 * Zero external dependencies so it runs identically on HP705 Node 24 and Vite/React.
 */

export const DAILY_HIDEOUT_COIN_CAP_CENTS = 75 // 0.75 🪙 / day max across all hideout sources
export const MAX_HIDEOUT_LEVEL = 5
export const CHEST_SHARDS_PER_CHEST = 10
export const MAX_PERSONAL_CHESTS = 3
export const WAVE_CLAIM_COOLDOWN_MS = 20_000
export const DUST_REFINE_SHARD_COST = 20

export const HIDEOUT_BUILDING_IDS = ['campfire', 'mine', 'forge', 'patrol', 'vault']

export const HIDEOUT_BUILDINGS = {
  campfire: {
    id: 'campfire',
    name: 'Nuotioalttari',
    icon: '🔥',
    summary: 'Määrittää muiden rakennusten enimmäistason ja pidentää offline-kertymää.',
    effectByLevel: (lvl) => `Max-taso ${lvl} · Offline-katto ${offlineCapHours(lvl)} h`,
  },
  mine: {
    id: 'mine',
    name: 'Sirpalekaivos',
    icon: '⛏️',
    summary: 'Tuottaa passiivisesti Usvasirpaleita, Riimupölyä ja pientä kolikkotihkua.',
    effectByLevel: (lvl) => {
      const r = passiveRatesPerHour(lvl)
      return `${r.shards}/h sirpaletta · ${r.dust}/h pölyä · ${(r.goldCents / 100).toFixed(2)}🪙/h`
    },
  },
  forge: {
    id: 'forge',
    name: 'Kätköpaja',
    icon: '⚒️',
    summary: 'Valmistaa Korjauskittejä (-1 kulumaa kortille) ja jalostaa sirpaleista pölyä.',
    effectByLevel: (lvl) => {
      const c = repairKitCost(lvl)
      return `Korjauskitti ${c.shards} sirp. + ${c.dust} pölyä · Jalostus +${4 + lvl} pölyä`
    },
  },
  patrol: {
    id: 'patrol',
    name: 'Partiokartta',
    icon: '🧭',
    summary: 'Lähetä Usvavala-korttejasi automaattisille partioretkille keräämään saalista.',
    effectByLevel: (lvl) => `${patrolHeroSlots(lvl)} partiokorttia · +${Math.round((patrolYieldMultiplier(lvl) - 1) * 100)}% saalis`,
  },
  vault: {
    id: 'vault',
    name: 'Aarrekomero',
    icon: '🦉',
    summary: 'Kokoaa 10 Arkun palasta oikeaksi aarrearkuksi ja nostaa harvinaisia löytöjä.',
    effectByLevel: (lvl) => `+${Math.round((vaultBonusMultiplier(lvl) - 1) * 100)}% arkun palasia & varustelöytöjä`,
  },
}

export const PATROL_MISSIONS = [
  {
    id: 'mist_scout',
    name: 'Usvapartio',
    durationMs: 15 * 60_000,
    durationLabel: '15 min',
    description: 'Nopea kierros leirin rajoilla — tasaisesti sirpaleita ja pieni mahdollisuus arkun palaseen.',
    baseShards: [10, 18],
    baseDust: [2, 4],
    baseCents: [3, 6],
    chestShardChance: 0.38,
    chestShardRange: [1, 1],
    gearChance: 0.03,
  },
  {
    id: 'raven_trek',
    name: 'Korppiretki',
    durationMs: 60 * 60_000,
    durationLabel: '1 h',
    description: 'Tunnin retki syvemmälle metsään — runsaammin pölyä, arkun palasia ja varustemahdollisuus.',
    baseShards: [32, 52],
    baseDust: [7, 13],
    baseCents: [9, 17],
    chestShardChance: 0.85,
    chestShardRange: [1, 2],
    gearChance: 0.11,
  },
  {
    id: 'deep_mist',
    name: 'Syväusvan etsintä',
    durationMs: 240 * 60_000,
    durationLabel: '4 h',
    description: 'Pitkä offline-retki yön tai tauon ajaksi — taattuja arkun palasia ja paras varustesänssi.',
    baseShards: [95, 145],
    baseDust: [22, 36],
    baseCents: [22, 36],
    chestShardChance: 1.0,
    chestShardRange: [2, 3],
    gearChance: 0.25,
  },
]

const TIER_POWER = [10, 17, 26, 38, 54, 72]

export function clampLevel(lvl) {
  const n = Math.floor(Number(lvl) || 1)
  return Math.max(1, Math.min(MAX_HIDEOUT_LEVEL, n))
}

export function offlineCapHours(campfireLevel) {
  return 4 + (clampLevel(campfireLevel) - 1) * 2
}

export function offlineCapMs(campfireLevel) {
  return offlineCapHours(campfireLevel) * 3600_000
}

export function passiveRatesPerHour(mineLevel) {
  const lvl = clampLevel(mineLevel)
  const shardsTable = [12, 19, 28, 39, 52]
  const dustTable = [2, 4, 6, 9, 13]
  const centsTable = [2, 3, 4, 5, 7]
  return {
    shards: shardsTable[lvl - 1],
    dust: dustTable[lvl - 1],
    goldCents: centsTable[lvl - 1],
  }
}

export function patrolHeroSlots(patrolLevel) {
  const lvl = clampLevel(patrolLevel)
  if (lvl >= 4) return 3
  if (lvl >= 2) return 2
  return 1
}

export function patrolYieldMultiplier(patrolLevel) {
  const table = [1.0, 1.16, 1.32, 1.50, 1.72]
  return table[clampLevel(patrolLevel) - 1]
}

export function vaultBonusMultiplier(vaultLevel) {
  const table = [1.0, 1.14, 1.28, 1.44, 1.62]
  return table[clampLevel(vaultLevel) - 1]
}

export function upgradeCost(buildingId, currentLevel) {
  const lvl = clampLevel(currentLevel)
  if (lvl >= MAX_HIDEOUT_LEVEL) return null
  const base = [
    { shards: 30, dust: 5, goldCents: 0 },
    { shards: 75, dust: 16, goldCents: 15 },
    { shards: 155, dust: 36, goldCents: 35 },
    { shards: 290, dust: 72, goldCents: 75 },
  ][lvl - 1]
  if (buildingId === 'campfire') {
    return {
      shards: Math.round(base.shards * 1.15),
      dust: Math.round(base.dust * 1.15),
      goldCents: base.goldCents,
    }
  }
  return base
}

export function repairKitCost(forgeLevel) {
  const lvl = clampLevel(forgeLevel)
  const table = [
    { shards: 45, dust: 10 },
    { shards: 38, dust: 8 },
    { shards: 32, dust: 7 },
    { shards: 26, dust: 6 },
    { shards: 20, dust: 4 },
  ]
  return table[lvl - 1]
}

export function dustRefineYield(forgeLevel) {
  return 4 + clampLevel(forgeLevel)
}

export function heroExpeditionPower(row) {
  if (!row?.hero) return 10
  const tierIdx = Math.max(0, Math.min(TIER_POWER.length - 1, Math.floor(Number(row.hero.tier) || 0)))
  let power = TIER_POWER[tierIdx]
  const draft = row.draft
  if (draft?.weapon) power += 6
  if (draft?.parts && typeof draft.parts === 'object') {
    for (const val of Object.values(draft.parts)) {
      if (val) power += 5
    }
  }
  return power
}

export function hideoutDayKey(now = Date.now()) {
  const d = new Date(now)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function normalizeHideout(raw, now = Date.now()) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const b = src.buildings && typeof src.buildings === 'object' ? src.buildings : {}
  const campfire = clampLevel(b.campfire ?? 1)
  const buildings = {
    campfire,
    mine: Math.min(campfire, clampLevel(b.mine ?? 1)),
    forge: Math.min(campfire, clampLevel(b.forge ?? 1)),
    patrol: Math.min(campfire, clampLevel(b.patrol ?? 1)),
    vault: Math.min(campfire, clampLevel(b.vault ?? 1)),
  }
  const today = hideoutDayKey(now)
  const sameDay = src.dailyGoldDay === today
  const rawPatrol = src.patrol && typeof src.patrol === 'object' ? src.patrol : null
  const validMission = rawPatrol ? PATROL_MISSIONS.find((m) => m.id === rawPatrol.missionId) : null
  const patrol = validMission && Array.isArray(rawPatrol.heroIds) && rawPatrol.heroIds.length > 0
    ? {
        missionId: validMission.id,
        heroIds: rawPatrol.heroIds.map(String).slice(0, 3),
        heroNames: Array.isArray(rawPatrol.heroNames) ? rawPatrol.heroNames.map(String).slice(0, 3) : [],
        power: Math.max(10, Math.floor(Number(rawPatrol.power) || 10)),
        startedAt: Number(rawPatrol.startedAt) || now,
        endsAt: Number(rawPatrol.endsAt) || (now + validMission.durationMs),
      }
    : null

  const lastCollectedAt = Number.isFinite(Number(src.lastCollectedAt)) && Number(src.lastCollectedAt) > 0
    ? Math.min(now, Number(src.lastCollectedAt))
    : now

  return {
    shards: Math.max(0, Math.floor(Number(src.shards) || 0)),
    dust: Math.max(0, Math.floor(Number(src.dust) || 0)),
    chestFragments: Math.max(0, Math.floor(Number(src.chestFragments) || 0)),
    buildings,
    lastCollectedAt,
    patrol,
    dailyGoldDay: today,
    dailyGoldCents: sameDay ? Math.max(0, Math.min(DAILY_HIDEOUT_COIN_CAP_CENTS, Math.floor(Number(src.dailyGoldCents) || 0))) : 0,
    lastWaveClaimAt: Math.max(0, Math.floor(Number(src.lastWaveClaimAt) || 0)),
    wavesCleared: Math.max(0, Math.floor(Number(src.wavesCleared) || 0)),
    totalPatrols: Math.max(0, Math.floor(Number(src.totalPatrols) || 0)),
    totalRepairs: Math.max(0, Math.floor(Number(src.totalRepairs) || 0)),
  }
}

export function remainingDailyCoinCents(hideout, now = Date.now()) {
  const today = hideoutDayKey(now)
  const spentToday = hideout.dailyGoldDay === today ? (hideout.dailyGoldCents || 0) : 0
  return Math.max(0, DAILY_HIDEOUT_COIN_CAP_CENTS - spentToday)
}

export function pendingPassiveYield(hideout, now = Date.now()) {
  const norm = normalizeHideout(hideout, now)
  const capMs = offlineCapMs(norm.buildings.campfire)
  const elapsedMs = Math.max(0, Math.min(capMs, now - norm.lastCollectedAt))
  const hours = elapsedMs / 3600_000
  const rates = passiveRatesPerHour(norm.buildings.mine)
  const shards = Math.floor(hours * rates.shards)
  const dust = Math.floor(hours * rates.dust)
  const rawCents = Math.floor(hours * rates.goldCents)
  const goldCents = Math.min(rawCents, remainingDailyCoinCents(norm, now))
  return {
    elapsedMs,
    capMs,
    capped: now - norm.lastCollectedAt >= capMs,
    shards,
    dust,
    goldCents,
    rawGoldCents: rawCents,
  }
}

function randInt(min, max, rand) {
  if (max <= min) return min
  return min + Math.floor(rand() * (max - min + 1))
}

export function computePatrolRewards(missionId, totalPower, patrolLevel, vaultLevel, rand = Math.random) {
  const mission = PATROL_MISSIONS.find((m) => m.id === missionId) ?? PATROL_MISSIONS[0]
  const powerScale = 1 + Math.min(1.5, Math.max(0, (totalPower - 10) / 90))
  const yieldMul = patrolYieldMultiplier(patrolLevel) * powerScale
  const vaultMul = vaultBonusMultiplier(vaultLevel)

  const shards = Math.max(1, Math.round(randInt(mission.baseShards[0], mission.baseShards[1], rand) * yieldMul))
  const dust = Math.max(1, Math.round(randInt(mission.baseDust[0], mission.baseDust[1], rand) * yieldMul))
  const goldCents = Math.max(1, Math.round(randInt(mission.baseCents[0], mission.baseCents[1], rand) * (1 + (yieldMul - 1) * 0.45)))

  const chestChance = Math.min(1, mission.chestShardChance * vaultMul)
  let chestFragments = 0
  if (rand() < chestChance) {
    chestFragments = randInt(mission.chestShardRange[0], mission.chestShardRange[1], rand)
    // Extra fragment bonus at high vault levels
    if (vaultLevel >= 4 && rand() < 0.25) chestFragments += 1
  }

  const gearChance = Math.min(0.45, mission.gearChance * vaultMul)
  const wonGear = rand() < gearChance

  return {
    shards,
    dust,
    goldCents,
    chestFragments,
    wonGear,
  }
}

export function computeWaveReward(mineLevel, vaultLevel, rand = Math.random) {
  const shards = 3 + Math.floor(clampLevel(mineLevel) * 1.1) + Math.floor(rand() * 3)
  const dust = rand() < (0.35 + clampLevel(mineLevel) * 0.08) ? 1 : 0
  const goldCents = rand() < 0.55 ? 1 : 2
  const chestFragments = rand() < (0.05 * vaultBonusMultiplier(vaultLevel)) ? 1 : 0
  return { shards, dust, goldCents, chestFragments }
}
