/**
 * Pure ESM game rules & state helpers for "Usvakätkö" (3D Gaussian-Splat 2.5D IdleRPG,
 * Tower Defense & Mini-Satisfactory Factory).
 * Zero external dependencies so it runs identically on HP705 Node 24 and Vite/React.
 */

export const DAILY_HIDEOUT_COIN_CAP_CENTS = 75 // 0.75 🪙 / day max across all hideout sources
export const MAX_HIDEOUT_LEVEL = 5
export const MAX_TOWER_LEVEL = 3
export const TOWER_PAD_COUNT = 6
export const CHEST_SHARDS_PER_CHEST = 10
export const MAX_PERSONAL_CHESTS = 3
export const WAVE_CLAIM_COOLDOWN_MS = 20_000
export const DUST_REFINE_SHARD_COST = 20

export const HIDEOUT_BUILDING_IDS = ['campfire', 'mine', 'forge', 'patrol', 'vault']
export const FACTORY_MACHINE_IDS = ['generator', 'extractor', 'smelter', 'assembler', 'packager']
export const TOWER_TYPES = ['rune', 'frost', 'flame']

export const HIDEOUT_BUILDINGS = {
  campfire: {
    id: 'campfire',
    name: 'Nuotioalttari',
    icon: '🔥',
    summary: 'Määrittää muiden rakennusten max-tason, offline-katon ja perusvirran (MW).',
    effectByLevel: (lvl) => `Max-taso ${lvl} · Offline ${offlineCapHours(lvl)} h · ${baseCampfirePowerMW(lvl)} MW`,
  },
  mine: {
    id: 'mine',
    name: 'Sirpalekaivos',
    icon: '⛏️',
    summary: 'Tuottaa passiivisesti Usvasirpaleita, Riimupölyä ja pientä kolikkotihkua.',
    effectByLevel: (lvl) => {
      const r = passiveRatesPerHour(lvl)
      return `${r.shards}/h sirp. · ${r.dust}/h pöly · ${(r.goldCents / 100).toFixed(2)}🪙/h`
    },
  },
  forge: {
    id: 'forge',
    name: 'Kätköpaja',
    icon: '⚒️',
    summary: 'Valmistaa Korjauskittejä (-1 kulumaa kortille) ja jalostaa sirpaleista pölyä.',
    effectByLevel: (lvl) => {
      const c = repairKitCost(lvl)
      return `Korjauskitti ${c.shards} sirp. + ${c.dust} pöly · Jalostus +${4 + lvl} pöly`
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

/** Mini-Satisfactory factory machines connected via animated 3D conveyor belts. */
export const FACTORY_MACHINES = {
  generator: {
    id: 'generator',
    name: 'Riimugeneraattori',
    icon: '⚡',
    mwPerLevel: -25, // negative = produces +25 MW per level!
    summary: 'Tuottaa sähkötehoa (+25 MW / taso) tehtaan koneille ja puolustustorneille.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (0 MW)' : `+${lvl * 25} MW sähkötehoa`,
  },
  extractor: {
    id: 'extractor',
    name: 'Malmikaivuri',
    icon: '🪨',
    mwPerLevel: 6,
    summary: 'Louhii Riimumalmia hihnalle Sulattoa varten.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei käynnissä' : `${lvl * 24} malmia/h · -${lvl * 6} MW`,
  },
  smelter: {
    id: 'smelter',
    name: 'Sulatto',
    icon: '🔥',
    mwPerLevel: 8,
    summary: 'Sulattaa 2 Raakamalmia → 1 Riimuharkko (torneihin ja Kokoajaan).',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei käynnissä' : `${lvl * 12} harkkoa/h · -${lvl * 8} MW`,
  },
  assembler: {
    id: 'assembler',
    name: 'Kokoaja',
    icon: '⚙️',
    mwPerLevel: 10,
    summary: 'Yhdistää 2 Riimuharkkoa + 2 Sirpaletta → 1 Voimakide.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei käynnissä' : `${lvl * 6} voimakidettä/h · -${lvl * 10} MW`,
  },
  packager: {
    id: 'packager',
    name: 'Pakkaamo',
    icon: '📦',
    mwPerLevel: 8,
    summary: 'Muuntaa Voimakiteet automaattisesti Arkun palasiksi ja kolikkotihkuksi!',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei käynnissä' : `${lvl * 2} kide-erää/h · -${lvl * 8} MW`,
  },
}

/** 3 Gaussian Splat Defense Towers placeable on the 6 perimeter pads around the Hideout. */
export const TOWER_DEFS = {
  rune: {
    id: 'rune',
    name: 'Riimutorni',
    icon: '🔮',
    color: '#4ff5d8',
    mw: 5,
    range: 4.3,
    fireRate: 1.05,
    baseDamage: 16,
    slow: 0,
    splash: 0,
    summary: 'Nopea pitkän kantaman riimusalama yksittäisiin vihollisiin.',
  },
  frost: {
    id: 'frost',
    name: 'Jääpylväs',
    icon: '❄️',
    color: '#6ecbff',
    mw: 6,
    range: 3.7,
    fireRate: 0.85,
    baseDamage: 10,
    slow: 0.45,
    splash: 1.15,
    summary: 'Hidastaa kaikkia alueen vihollisia 45% ja antaa aikaa muille torneille.',
  },
  flame: {
    id: 'flame',
    name: 'Liekkimörssäri',
    icon: '🔥',
    color: '#ff8a3d',
    mw: 8,
    range: 4.0,
    fireRate: 0.55,
    baseDamage: 28,
    slow: 0,
    splash: 1.65,
    summary: 'Raskas aluetulimörssäri, joka räjäyttää hämähäkki- ja sienilaumat.',
  },
}

export const PATROL_MISSIONS = [
  {
    id: 'mist_scout',
    name: 'Usvapartio',
    durationMs: 15 * 60_000,
    durationLabel: '15 min',
    description: 'Nopea kierros leirin rajoilla — tasaisesti sirpaleita, malmia ja sänssi arkun palaseen.',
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

export function clampLevel(lvl, min = 1, max = MAX_HIDEOUT_LEVEL) {
  const n = Math.floor(Number(lvl))
  if (!Number.isFinite(n)) return min
  return Math.max(min, Math.min(max, n))
}

export function baseCampfirePowerMW(campfireLevel) {
  return 20 + (clampLevel(campfireLevel) - 1) * 15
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

export function factoryUpgradeCost(machineId, currentLevel) {
  const lvl = clampLevel(currentLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl >= MAX_HIDEOUT_LEVEL) return null
  // Level 0 -> 1 is cheap so players can get belts rolling right away!
  const table = [
    { shards: 16, ingots: 0, dust: 0 },
    { shards: 36, ingots: 4, dust: 3 },
    { shards: 78, ingots: 12, dust: 9 },
    { shards: 150, ingots: 28, dust: 20 },
    { shards: 260, ingots: 55, dust: 40 },
  ]
  const row = table[lvl]
  if (machineId === 'extractor' || machineId === 'smelter' || machineId === 'generator') {
    return { shards: row.shards, ingots: lvl === 0 ? 0 : Math.ceil(row.ingots * 0.7), dust: row.dust }
  }
  return row
}

export function towerBuildCost(type, currentLevel = 0) {
  if (!TOWER_TYPES.includes(type)) return null
  const lvl = clampLevel(currentLevel, 0, MAX_TOWER_LEVEL)
  if (lvl >= MAX_TOWER_LEVEL) return null
  const mult = type === 'flame' ? 1.3 : type === 'frost' ? 1.15 : 1.0
  const base = [
    { shards: 18, ingots: 2 },
    { shards: 45, ingots: 8 },
    { shards: 95, ingots: 20 },
  ][lvl]
  return {
    shards: Math.round(base.shards * mult),
    ingots: lvl === 0 && type === 'rune' ? 0 : Math.round(base.ingots * mult),
  }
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

export function normalizeFactory(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const m = src.machines && typeof src.machines === 'object' ? src.machines : {}
  return {
    ore: Math.max(0, Math.floor(Number(src.ore) || 0)),
    ingots: Math.max(0, Math.floor(Number(src.ingots) || 0)),
    crystals: Math.max(0, Math.floor(Number(src.crystals) || 0)),
    machines: {
      generator: clampLevel(m.generator ?? 0, 0, MAX_HIDEOUT_LEVEL),
      extractor: clampLevel(m.extractor ?? 1, 0, MAX_HIDEOUT_LEVEL),
      smelter: clampLevel(m.smelter ?? 1, 0, MAX_HIDEOUT_LEVEL),
      assembler: clampLevel(m.assembler ?? 0, 0, MAX_HIDEOUT_LEVEL),
      packager: clampLevel(m.packager ?? 0, 0, MAX_HIDEOUT_LEVEL),
    },
  }
}

export function normalizeTowers(raw) {
  const arr = Array.isArray(raw) ? raw : []
  const out = []
  for (let i = 0; i < TOWER_PAD_COUNT; i++) {
    const slot = arr[i]
    if (slot && typeof slot === 'object' && TOWER_TYPES.includes(slot.type)) {
      out.push({ type: slot.type, level: clampLevel(slot.level ?? 1, 1, MAX_TOWER_LEVEL) })
    } else {
      out.push(null)
    }
  }
  return out
}

export function powerGridStats(hideout) {
  const campfire = clampLevel(hideout?.buildings?.campfire ?? 1)
  const factory = normalizeFactory(hideout?.factory)
  const towers = normalizeTowers(hideout?.towers)
  const capacityMW = baseCampfirePowerMW(campfire) + factory.machines.generator * 25
  let usedMW = 0
  for (const id of FACTORY_MACHINE_IDS) {
    const def = FACTORY_MACHINES[id]
    if (def.mwPerLevel > 0) usedMW += (factory.machines[id] || 0) * def.mwPerLevel
  }
  for (const t of towers) {
    if (t && TOWER_DEFS[t.type]) usedMW += TOWER_DEFS[t.type].mw * t.level
  }
  const efficiency = usedMW <= capacityMW ? 1 : Math.max(0.35, capacityMW / Math.max(1, usedMW))
  return { capacityMW, usedMW, overloaded: usedMW > capacityMW, efficiency }
}

export function towerDefenseRating(towers) {
  let rating = 0
  for (const t of normalizeTowers(towers)) {
    if (t) rating += t.level * (t.type === 'flame' ? 14 : t.type === 'frost' ? 11 : 10)
  }
  return rating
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
    factory: normalizeFactory(src.factory),
    towers: normalizeTowers(src.towers),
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
  const grid = powerGridStats(norm)
  const eff = grid.efficiency

  // Base mine yield
  let shards = Math.floor(hours * rates.shards)
  const dust = Math.floor(hours * rates.dust)
  let rawCents = Math.floor(hours * rates.goldCents)

  // Mini-Satisfactory belt chain simulation over elapsed hours
  const fm = norm.factory.machines
  const extractedOre = Math.floor(hours * fm.extractor * 24 * eff)
  const totalOreAvail = norm.factory.ore + extractedOre

  const maxSmelt = Math.floor(hours * fm.smelter * 12 * eff)
  const smeltedIngots = Math.min(maxSmelt, Math.floor(totalOreAvail / 2))
  const oreDelta = extractedOre - smeltedIngots * 2

  const totalIngotsAvail = norm.factory.ingots + smeltedIngots
  const totalShardsAvail = norm.shards + shards
  const maxAssemble = Math.floor(hours * fm.assembler * 6 * eff)
  const assembledCrystals = Math.min(maxAssemble, Math.floor(totalIngotsAvail / 2), Math.floor(totalShardsAvail / 2))
  const ingotsDelta = smeltedIngots - assembledCrystals * 2
  shards -= assembledCrystals * 2

  const totalCrystalsAvail = norm.factory.crystals + assembledCrystals
  const maxPackage = Math.floor(hours * fm.packager * 2 * eff)
  const packagedBatches = Math.min(maxPackage, Math.floor(totalCrystalsAvail / 4))
  const crystalsDelta = assembledCrystals - packagedBatches * 4
  const chestFragments = packagedBatches
  rawCents += packagedBatches * 3

  const goldCents = Math.min(rawCents, remainingDailyCoinCents(norm, now))
  return {
    elapsedMs,
    capMs,
    capped: now - norm.lastCollectedAt >= capMs,
    efficiency: eff,
    shards,
    dust,
    goldCents,
    rawGoldCents: rawCents,
    oreDelta,
    ingotsDelta,
    crystalsDelta,
    chestFragments,
    extractedOre,
    smeltedIngots,
    assembledCrystals,
    packagedBatches,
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
  const ore = Math.max(2, Math.round(shards * 0.45))
  const goldCents = Math.max(1, Math.round(randInt(mission.baseCents[0], mission.baseCents[1], rand) * (1 + (yieldMul - 1) * 0.45)))

  const chestChance = Math.min(1, mission.chestShardChance * vaultMul)
  let chestFragments = 0
  if (rand() < chestChance) {
    chestFragments = randInt(mission.chestShardRange[0], mission.chestShardRange[1], rand)
    if (vaultLevel >= 4 && rand() < 0.25) chestFragments += 1
  }

  const gearChance = Math.min(0.45, mission.gearChance * vaultMul)
  const wonGear = rand() < gearChance

  return { shards, dust, ore, goldCents, chestFragments, wonGear }
}

export function computeWaveReward(mineLevel, vaultLevel, towers = [], rand = Math.random) {
  const tdBonus = 1 + Math.min(1.2, towerDefenseRating(towers) / 90)
  const shards = Math.round((3 + Math.floor(clampLevel(mineLevel) * 1.1) + Math.floor(rand() * 3)) * tdBonus)
  const ore = Math.round((2 + Math.floor(rand() * 3)) * tdBonus)
  const dust = rand() < Math.min(0.85, (0.35 + clampLevel(mineLevel) * 0.08) * tdBonus) ? 1 : 0
  const goldCents = rand() < 0.55 ? 1 : 2
  const chestFragments = rand() < Math.min(0.28, (0.05 + towerDefenseRating(towers) * 0.001) * vaultBonusMultiplier(vaultLevel)) ? 1 : 0
  return { shards, ore, dust, goldCents, chestFragments }
}
