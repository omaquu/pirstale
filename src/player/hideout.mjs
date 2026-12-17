/**
 * Pure ESM game rules & state helpers for "Usvakätkö" (3D Gaussian-Splat 2.5D IdleRPG,
 * Tower Defense, Mini-Satisfactory Factory, Hireable Gatherers & Multi-Square Expansion).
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
export const WORKER_IDS = ['shard_miner', 'ore_hauler', 'rune_collector']
export const SECTOR_IDS = ['camp', 'quarry', 'grove', 'citadel']

export const HIDEOUT_BUILDINGS = {
  campfire: {
    id: 'campfire',
    name: 'Nuotioalttari',
    icon: '🔥',
    summary: 'Määrittää muiden rakennusten max-tason, offline-katon ja avaa uusia neliöitä.',
    effectByLevel: (lvl) => `Max-taso ${lvl} · Offline ${4 + (clampLevel(lvl) - 1) * 2} h · ${baseCampfirePowerMW(lvl)} MW`,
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
    mwPerLevel: -25,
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

/** Hireable 3D Gaussian Splat Gatherers who physically walk around camp collecting resources! */
export const WORKER_DEFS = {
  shard_miner: {
    id: 'shard_miner',
    name: 'Sirpalekaivaja',
    icon: '⛏️',
    color: '#52f7dc',
    maxCount: 4,
    shardsPerHour: 14,
    orePerHour: 0,
    dustPerHour: 0,
    summary: 'Vaelsi kaivoksen ja alttarin väliä keräten automaattisesti +14 sirpaletta/h.',
  },
  ore_hauler: {
    id: 'ore_hauler',
    name: 'Malminkantaja',
    icon: '🪨',
    color: '#ffab4c',
    maxCount: 4,
    shardsPerHour: 0,
    orePerHour: 18,
    dustPerHour: 0,
    summary: 'Kantaa raakamalmia suoraan Sulaton hihnalle (+18 malmia/h).',
  },
  rune_collector: {
    id: 'rune_collector',
    name: 'Riimunkerääjä',
    icon: '✨',
    color: '#c98aff',
    maxCount: 3,
    shardsPerHour: 5,
    orePerHour: 0,
    dustPerHour: 4,
    summary: 'Kerää kaatuneiden hirviöiden pölyt ja sirpaleet (+4 pölyä/h, +5 sirpaletta/h).',
  },
}

/**
 * Multi-Square World Expansion ("Neliöt") — 2x2 grid of 3D Gaussian-Splat sectors.
 * Every unlocked square produces simultaneously in the background!
 */
export const SECTOR_DEFS = {
  camp: {
    id: 'camp',
    index: 1,
    name: 'Usvakätkö',
    subtitle: 'Pääleiri · Tornit & Tehdas',
    icon: '🏕️',
    themeColor: '#52f7dc',
    unlockReq: null,
    buildings: [],
  },
  quarry: {
    id: 'quarry',
    index: 2,
    name: 'Riimulouhos',
    subtitle: 'Kallio-neliö · Malmi & Voima',
    icon: '🏔️',
    themeColor: '#ffaa4c',
    unlockReq: { campfire: 2, prevSector: 'camp', shards: 90, ingots: 8, crystals: 0 },
    buildings: [
      {
        id: 'crystal_drill',
        name: 'Kristallipora',
        icon: '💎',
        mwPerLevel: 7,
        summary: 'Louhii rikkaita sirpalesuonia (+22 sirpaletta/h / taso) pääleirin rinnalla.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 22} sirpaletta/h · -${lvl * 7} MW`,
      },
      {
        id: 'deep_mine',
        name: 'Syväkaivos',
        icon: '🪨',
        mwPerLevel: 8,
        summary: 'Syöttää pääleirin Sulattoa valtavalla malmivirralla (+36 malmia/h / taso).',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 36} malmia/h · -${lvl * 8} MW`,
      },
      {
        id: 'hydro_turbine',
        name: 'Vesivoimala',
        icon: '⚡',
        mwPerLevel: -35,
        summary: 'Tuottaa +35 MW sähkötehoa kaikille neliöille ja torneille.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 35} MW kaikille neliöille`,
      },
      {
        id: 'ore_tram',
        name: 'Malmivaunu',
        icon: '🚂',
        mwPerLevel: 6,
        summary: 'Nopeuttaa pääleirin Sulattoa ja Kokoajaa +15% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 15}% tehdastuotto · -${lvl * 6} MW`,
      },
    ],
  },
  grove: {
    id: 'grove',
    index: 3,
    name: 'Revontulilehto',
    subtitle: 'Metsä-neliö · Pöly & Pyhättö',
    icon: '🌲',
    themeColor: '#76f59e',
    unlockReq: { campfire: 3, prevSector: 'quarry', shards: 220, ingots: 24, crystals: 4 },
    buildings: [
      {
        id: 'rune_tree',
        name: 'Riimupuu',
        icon: '✨',
        mwPerLevel: 4,
        summary: 'Tuottaa runsaasti Riimupölyä automaattisesti (+9 pölyä/h / taso).',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 9} pölyä/h · -${lvl * 4} MW`,
      },
      {
        id: 'owl_shrine',
        name: 'Pöllöpyhättö',
        icon: '🦉',
        mwPerLevel: 6,
        summary: 'Nostaa partioretkien & aaltojen arkun palasten löytötodennäköisyyttä +14% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 14}% arkun palaset · -${lvl * 6} MW`,
      },
      {
        id: 'grove_ward',
        name: 'Lehtomuuri',
        icon: '🛡️',
        mwPerLevel: 6,
        summary: 'Vahvistaa kaikkia puolustustorneja ja nostaa aaltosaalista +18% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 18}% tornivoima · -${lvl * 6} MW`,
      },
      {
        id: 'herb_garden',
        name: 'Yrttitarha',
        icon: '🌿',
        mwPerLevel: 4,
        summary: 'Pidentää offline-kertymän kattoa +2 h / taso ja keventää korjauskittiä -8% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 2} h offline · -${lvl * 8}% korjauskulu`,
      },
    ],
  },
  citadel: {
    id: 'citadel',
    index: 4,
    name: 'Pirstalelinnake',
    subtitle: 'Vuoristo-neliö · Voimakiteet & Holvi',
    icon: '🏰',
    themeColor: '#f5c758',
    unlockReq: { campfire: 4, prevSector: 'grove', shards: 420, ingots: 48, crystals: 12 },
    buildings: [
      {
        id: 'mega_refinery',
        name: 'Megajalostamo',
        icon: '⚙️',
        mwPerLevel: 14,
        summary: 'Tuottaa suoraan +3 Voimakidettä/h ja +10 Harkkoa/h tasoa kohti.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 3}🔷/h · +${lvl * 10}🧱/h · -${lvl * 14} MW`,
      },
      {
        id: 'grand_treasury',
        name: 'Aarreholvi',
        icon: '👑',
        mwPerLevel: 10,
        summary: 'Kerää passiivisesti Arkun palasia (+0,35/h / taso) ja kolikkotihkua (+3c/h / taso).',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${(lvl * 0.35).toFixed(2)}🗝️/h · +${(lvl * 0.03).toFixed(2)}🪙/h`,
      },
      {
        id: 'shard_reactor',
        name: 'Pirstalereaktori',
        icon: '⚡',
        mwPerLevel: -60,
        summary: 'Massiivinen +60 MW energiareaktori ja +12% tuotto KAIKILLE neliöille.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 60} MW · +${lvl * 12}% kaikki tuotto`,
      },
      {
        id: 'star_beacon',
        name: 'Tähtimajakka',
        icon: '🌟',
        mwPerLevel: 10,
        summary: 'Tehostaa kaikkien palkattujen keräilijöiden tuottoa +25% / taso!',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 25}% keräilijäteho · -${lvl * 10} MW`,
      },
    ],
  },
}

export const ALL_SECTOR_BUILDINGS = [
  ...SECTOR_DEFS.quarry.buildings.map((b) => ({ ...b, sectorId: 'quarry' })),
  ...SECTOR_DEFS.grove.buildings.map((b) => ({ ...b, sectorId: 'grove' })),
  ...SECTOR_DEFS.citadel.buildings.map((b) => ({ ...b, sectorId: 'citadel' })),
]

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

export function offlineCapHours(campfireLevel, hideout) {
  const gardenLvl = hideout?.sectors?.buildings?.herb_garden ?? 0
  return 4 + (clampLevel(campfireLevel) - 1) * 2 + clampLevel(gardenLvl, 0, MAX_HIDEOUT_LEVEL) * 2
}

export function offlineCapMs(campfireLevel, hideout) {
  return offlineCapHours(campfireLevel, hideout) * 3600_000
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

export function vaultBonusMultiplier(vaultLevel, hideout) {
  const table = [1.0, 1.14, 1.28, 1.44, 1.62]
  const shrine = clampLevel(hideout?.sectors?.buildings?.owl_shrine ?? 0, 0, MAX_HIDEOUT_LEVEL)
  return table[clampLevel(vaultLevel) - 1] + shrine * 0.14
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

export function workerHireCost(workerId, currentCount) {
  const def = WORKER_DEFS[workerId]
  if (!def) return null
  const count = clampLevel(currentCount, 0, def.maxCount)
  if (count >= def.maxCount) return null
  const mult = workerId === 'rune_collector' ? 1.3 : 1.0
  const shards = Math.round((22 + count * 28 + count * count * 14) * mult)
  const ingots = count === 0 ? 0 : Math.round((3 + count * 5) * mult)
  const dust = workerId === 'rune_collector' ? 3 + count * 5 : count * 2
  return { shards, ingots, dust }
}

export function sectorBuildingUpgradeCost(sectorId, currentLevel) {
  const lvl = clampLevel(currentLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl >= MAX_HIDEOUT_LEVEL) return null
  const tierMul = sectorId === 'citadel' ? 2.1 : sectorId === 'grove' ? 1.45 : 1.0
  const base = [
    { shards: 35, ingots: 4, dust: 2, crystals: 0 },
    { shards: 75, ingots: 10, dust: 7, crystals: 1 },
    { shards: 145, ingots: 22, dust: 16, crystals: 3 },
    { shards: 250, ingots: 40, dust: 30, crystals: 6 },
    { shards: 410, ingots: 68, dust: 52, crystals: 11 },
  ][lvl]
  return {
    shards: Math.round(base.shards * tierMul),
    ingots: Math.round(base.ingots * tierMul),
    dust: Math.round(base.dust * tierMul),
    crystals: sectorId === 'quarry' && lvl < 2 ? 0 : Math.round(base.crystals * tierMul),
  }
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

export function repairKitCost(forgeLevel, hideout) {
  const lvl = clampLevel(forgeLevel)
  const table = [
    { shards: 45, dust: 10 },
    { shards: 38, dust: 8 },
    { shards: 32, dust: 7 },
    { shards: 26, dust: 6 },
    { shards: 20, dust: 4 },
  ]
  const base = table[lvl - 1]
  const gardenLvl = clampLevel(hideout?.sectors?.buildings?.herb_garden ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const disc = Math.max(0.55, 1 - gardenLvl * 0.08)
  return {
    shards: Math.max(8, Math.round(base.shards * disc)),
    dust: Math.max(2, Math.round(base.dust * disc)),
  }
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

export function normalizeWorkers(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  return {
    shard_miner: clampLevel(src.shard_miner ?? 0, 0, WORKER_DEFS.shard_miner.maxCount),
    ore_hauler: clampLevel(src.ore_hauler ?? 0, 0, WORKER_DEFS.ore_hauler.maxCount),
    rune_collector: clampLevel(src.rune_collector ?? 0, 0, WORKER_DEFS.rune_collector.maxCount),
  }
}

export function normalizeSectors(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const unlockedSet = new Set(['camp'])
  if (Array.isArray(src.unlocked)) {
    for (const id of src.unlocked) {
      if (SECTOR_IDS.includes(id)) unlockedSet.add(id)
    }
  }
  const rawB = src.buildings && typeof src.buildings === 'object' ? src.buildings : {}
  const buildings = {}
  for (const b of ALL_SECTOR_BUILDINGS) {
    buildings[b.id] = unlockedSet.has(b.sectorId) ? clampLevel(rawB[b.id] ?? 0, 0, MAX_HIDEOUT_LEVEL) : 0
  }
  return {
    unlocked: SECTOR_IDS.filter((id) => unlockedSet.has(id)),
    buildings,
  }
}

export function workerHourlyYield(workers, hideout) {
  const w = normalizeWorkers(workers)
  const beaconLvl = clampLevel(hideout?.sectors?.buildings?.star_beacon ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const mul = 1 + beaconLvl * 0.25
  return {
    shards: Math.round((w.shard_miner * WORKER_DEFS.shard_miner.shardsPerHour + w.rune_collector * WORKER_DEFS.rune_collector.shardsPerHour) * mul),
    ore: Math.round(w.ore_hauler * WORKER_DEFS.ore_hauler.orePerHour * mul),
    dust: Math.round(w.rune_collector * WORKER_DEFS.rune_collector.dustPerHour * mul),
    totalWorkers: w.shard_miner + w.ore_hauler + w.rune_collector,
  }
}

export function powerGridStats(hideout) {
  const campfire = clampLevel(hideout?.buildings?.campfire ?? 1)
  const factory = normalizeFactory(hideout?.factory)
  const towers = normalizeTowers(hideout?.towers)
  const sectors = normalizeSectors(hideout?.sectors)
  let capacityMW = baseCampfirePowerMW(campfire) + factory.machines.generator * 25
  let usedMW = 0
  for (const id of FACTORY_MACHINE_IDS) {
    const def = FACTORY_MACHINES[id]
    if (def.mwPerLevel > 0) usedMW += (factory.machines[id] || 0) * def.mwPerLevel
  }
  for (const t of towers) {
    if (t && TOWER_DEFS[t.type]) usedMW += TOWER_DEFS[t.type].mw * t.level
  }
  for (const b of ALL_SECTOR_BUILDINGS) {
    const lvl = sectors.buildings[b.id] || 0
    if (lvl <= 0) continue
    if (b.mwPerLevel < 0) capacityMW += lvl * Math.abs(b.mwPerLevel)
    else usedMW += lvl * b.mwPerLevel
  }
  const efficiency = usedMW <= capacityMW ? 1 : Math.max(0.35, capacityMW / Math.max(1, usedMW))
  return { capacityMW, usedMW, overloaded: usedMW > capacityMW, efficiency }
}

export function towerDefenseRating(towers, hideout) {
  let rating = 0
  for (const t of normalizeTowers(towers)) {
    if (t) rating += t.level * (t.type === 'flame' ? 14 : t.type === 'frost' ? 11 : 10)
  }
  const wardLvl = clampLevel(hideout?.sectors?.buildings?.grove_ward ?? 0, 0, MAX_HIDEOUT_LEVEL)
  return Math.round(rating * (1 + wardLvl * 0.18))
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
    workers: normalizeWorkers(src.workers),
    sectors: normalizeSectors(src.sectors),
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
  const capMs = offlineCapMs(norm.buildings.campfire, norm)
  const elapsedMs = Math.max(0, Math.min(capMs, now - norm.lastCollectedAt))
  const hours = elapsedMs / 3600_000
  const rates = passiveRatesPerHour(norm.buildings.mine)
  const grid = powerGridStats(norm)
  const eff = grid.efficiency

  const sb = norm.sectors.buildings
  const reactorMul = 1 + (sb.shard_reactor || 0) * 0.12
  const tramMul = 1 + (sb.ore_tram || 0) * 0.15
  const workers = workerHourlyYield(norm.workers, norm)

  // Square 1 (Camp) + Hired Workers + Expansion Squares (Quarry, Grove, Citadel) produce simultaneously!
  let shards = Math.floor(hours * (rates.shards + workers.shards + (sb.crystal_drill || 0) * 22) * reactorMul)
  const dust = Math.floor(hours * (rates.dust + workers.dust + (sb.rune_tree || 0) * 9) * reactorMul)
  let rawCents = Math.floor(hours * (rates.goldCents + (sb.grand_treasury || 0) * 3))
  let chestFragments = Math.floor(hours * (sb.grand_treasury || 0) * 0.35 * reactorMul)

  // Mini-Satisfactory belt chain simulation (fed by Extractor + Ore Haulers + Quarry Deep Mine!)
  const fm = norm.factory.machines
  const extractedOre = Math.floor(hours * (fm.extractor * 24 * eff + workers.ore + (sb.deep_mine || 0) * 36) * reactorMul)
  const totalOreAvail = norm.factory.ore + extractedOre

  const maxSmelt = Math.floor(hours * fm.smelter * 12 * eff * tramMul * reactorMul)
  const smeltedIngots = Math.min(maxSmelt, Math.floor(totalOreAvail / 2))
  const bonusRefineryIngots = Math.floor(hours * (sb.mega_refinery || 0) * 10 * eff * reactorMul)
  const oreDelta = extractedOre - smeltedIngots * 2

  const totalIngotsAvail = norm.factory.ingots + smeltedIngots + bonusRefineryIngots
  const totalShardsAvail = norm.shards + shards
  const maxAssemble = Math.floor(hours * fm.assembler * 6 * eff * tramMul * reactorMul)
  const assembledCrystals = Math.min(maxAssemble, Math.floor(totalIngotsAvail / 2), Math.floor(totalShardsAvail / 2))
  const bonusRefineryCrystals = Math.floor(hours * (sb.mega_refinery || 0) * 3 * eff * reactorMul)
  const ingotsDelta = smeltedIngots + bonusRefineryIngots - assembledCrystals * 2
  shards -= assembledCrystals * 2

  const totalCrystalsAvail = norm.factory.crystals + assembledCrystals + bonusRefineryCrystals
  const maxPackage = Math.floor(hours * fm.packager * 2 * eff * reactorMul)
  const packagedBatches = Math.min(maxPackage, Math.floor(totalCrystalsAvail / 4))
  const crystalsDelta = assembledCrystals + bonusRefineryCrystals - packagedBatches * 4
  chestFragments += packagedBatches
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
    smeltedIngots: smeltedIngots + bonusRefineryIngots,
    assembledCrystals: assembledCrystals + bonusRefineryCrystals,
    packagedBatches,
  }
}

function randInt(min, max, rand) {
  if (max <= min) return min
  return min + Math.floor(rand() * (max - min + 1))
}

export function computePatrolRewards(missionId, totalPower, patrolLevel, vaultLevel, rand = Math.random, hideout) {
  const mission = PATROL_MISSIONS.find((m) => m.id === missionId) ?? PATROL_MISSIONS[0]
  const powerScale = 1 + Math.min(1.5, Math.max(0, (totalPower - 10) / 90))
  const yieldMul = patrolYieldMultiplier(patrolLevel) * powerScale
  const vaultMul = vaultBonusMultiplier(vaultLevel, hideout)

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

export function computeWaveReward(mineLevel, vaultLevel, towers = [], rand = Math.random, hideout) {
  const tdBonus = 1 + Math.min(1.5, towerDefenseRating(towers, hideout) / 90)
  const beaconMul = 1 + (hideout?.sectors?.buildings?.star_beacon || 0) * 0.2
  const shards = Math.round((3 + Math.floor(clampLevel(mineLevel) * 1.1) + Math.floor(rand() * 3)) * tdBonus)
  const ore = Math.round((2 + Math.floor(rand() * 3)) * tdBonus)
  const dust = rand() < Math.min(0.9, (0.35 + clampLevel(mineLevel) * 0.08) * tdBonus) ? 1 : 0
  const goldCents = rand() < 0.55 ? 1 : 2
  const chestFragments = rand() < Math.min(0.38, (0.05 + towerDefenseRating(towers, hideout) * 0.001) * vaultBonusMultiplier(vaultLevel, hideout) * beaconMul) ? 1 : 0
  return { shards, ore, dust, goldCents, chestFragments }
}
