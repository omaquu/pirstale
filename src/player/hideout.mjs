/**
 * Pure ESM game rules & state helpers for "Usvakätkö" (3D Gaussian-Splat 2.5D IdleRPG,
 * Step-by-Step Questline, Tower Defense with Wear & Automated Repair Conduits,
 * Mini-Satisfactory Conveyor Logistics, Hireable Gatherers & Multi-Square Expansion).
 * Zero external dependencies so it runs identically on HP705 Node 24 and Vite/React.
 */

export const DAILY_HIDEOUT_COIN_CAP_CENTS = 75 // Base (Lv.0-1) 0.75 🪙 / day
export const DAILY_HIDEOUT_COIN_CAP_BY_LEVEL = [75, 75, 100, 200, 400, 600] // Lv.0-1: 0.75, Lv.2: 1, Lv.3: 2, Lv.4: 4, Lv.5: 6 🪙/pv

export function dailyHideoutCoinCapCents(campfireLevel = 1) {
  const lvl = Math.max(0, Math.min(MAX_HIDEOUT_LEVEL, Math.floor(Number(campfireLevel) || 0)))
  return DAILY_HIDEOUT_COIN_CAP_BY_LEVEL[lvl] ?? DAILY_HIDEOUT_COIN_CAP_CENTS
}
export const MAX_HIDEOUT_LEVEL = 5
export const MAX_TOWER_LEVEL = 3
export const TOWER_PAD_COUNT = 6
export const CHEST_SHARDS_PER_CHEST = 10
export const MAX_PERSONAL_CHESTS = 3
export const WAVE_CLAIM_COOLDOWN_MS = 20_000
export const WORLD_KILL_COOLDOWN_MS = 2_500
export const WORLD_MINE_COOLDOWN_MS = 2_500
export const DUST_REFINE_SHARD_COST = 20
export const WORLD_NODE_KINDS = ['shards', 'ore', 'dust']
export const WORLD_BIOMES = {
  forest: { id: 'forest', name: 'Usvametsä', icon: '🌲', sky: '#09151d', floorA: 0x1a3830, floorB: 0x0f211c, accent: '#56f5dc' },
  quarry: { id: 'quarry', name: 'Kristallilouhos', icon: '🏔️', sky: '#171114', floorA: 0x3b2c25, floorB: 0x201917, accent: '#ffaa4c' },
  marsh: { id: 'marsh', name: 'Verisuo', icon: '🍄', sky: '#120e1b', floorA: 0x25243d, floorB: 0x151424, accent: '#c98aff' },
  peaks: { id: 'peaks', name: 'Revontulivuoret', icon: '❄️', sky: '#0b1624', floorA: 0x243b4d, floorB: 0x13222e, accent: '#7ce8ff' },
}

export const HIDEOUT_BUILDING_IDS = ['campfire', 'mine', 'forge', 'patrol', 'vault']
export const FACTORY_MACHINE_IDS = [
  'depot',
  'shard_belt',
  'main_belt',
  'extractor',
  'smelter',
  'assembler',
  'packager',
  'mint',
  'generator',
  'repair_hub',
  'repair_conduit',
]
export const TOWER_TYPES = ['rune', 'frost', 'flame']
export const FACTORY_FOCUS_MODES = ['balanced', 'ingots', 'gold', 'crystals']
export const WORKER_IDS = ['shard_miner', 'ore_hauler', 'rune_collector']
export const SECTOR_IDS = ['camp', 'quarry', 'grove', 'citadel']

export const HIDEOUT_BUILDINGS = {
  campfire: {
    id: 'campfire',
    name: 'Nuotio → Linnoitus',
    icon: '🏰',
    summary: 'Keskirakennus! Kehittyy nuotiosta kivitorniksi ja kultalinnaksi. Nostaa päivän kolikkokattoa (0,75→6 🪙), max-tasoa, virtaa ja HP:ta.',
    effectByLevel: (lvl) =>
      lvl <= 0
        ? 'Ei rakennettu — rakenna ensin keskirakennus Lv.1!'
        : `Linnoitus Lv.${lvl} (${fortressMaxHp(lvl)} HP) · Katto ${(dailyHideoutCoinCapCents(lvl) / 100).toFixed(2).replace('.', ',')} 🪙/pv · Offline ${4 + (clampLevel(lvl) - 1) * 2} h · ${baseCampfirePowerMW(lvl)} MW`,
  },
  mine: {
    id: 'mine',
    name: 'Sirpalekaivos',
    icon: '⛏️',
    summary: 'Kaivostalo, josta palkkaat Sirpalekaivajat! Tuottaa myös passiivisesti Usvasirpaleita, Riimupölyä ja kolikkotihkua.',
    effectByLevel: (lvl) => {
      if (lvl <= 0) return 'Ei rakennettu — rakenna avataksesi Sirpalekaivajat!'
      const r = passiveRatesPerHour(lvl)
      return `${r.shards}/h sirp. · ${r.dust}/h pöly · ${(r.goldCents / 100).toFixed(2)}🪙/h`
    },
  },
  forge: {
    id: 'forge',
    name: 'Kätköpaja',
    icon: '⚒️',
    summary: 'Valmistaa Korjauskittejä (-1 kulumaa kortille), jalostaa pölyä ja mahdollistaa Riimunkerääjien palkkauksen.',
    effectByLevel: (lvl) => {
      if (lvl <= 0) return 'Ei rakennettu — rakenna avataksesi Pajan & Riimunkerääjät!'
      const c = repairKitCost(lvl)
      return `Korjauskitti ${c.shards} sirp. + ${c.dust} pöly · Jalostus +${4 + lvl} pöly`
    },
  },
  patrol: {
    id: 'patrol',
    name: 'Partiokartta',
    icon: '🧭',
    summary: 'Lähetä Usvavala-korttejasi automaattisille partioretkille keräämään saalista.',
    effectByLevel: (lvl) =>
      lvl <= 0
        ? 'Ei rakennettu — rakenna avataksesi Partioretket!'
        : `${patrolHeroSlots(lvl)} partiokorttia · +${Math.round((patrolYieldMultiplier(lvl) - 1) * 100)}% saalis`,
  },
  vault: {
    id: 'vault',
    name: 'Aarrekomero',
    icon: '🦉',
    summary: 'Kokoaa 10 Arkun palasta oikeaksi aarrearkuksi ja nostaa harvinaisia löytöjä.',
    effectByLevel: (lvl) =>
      lvl <= 0
        ? 'Ei rakennettu — rakenna avataksesi Arkkujen kokoamisen!'
        : `+${Math.round((vaultBonusMultiplier(lvl) - 1) * 100)}% arkun palasia & varustelöytöjä`,
  },
}

/** Mini-Satisfactory logistics, dual conveyor belts, processing & automated tower repair! */
export const FACTORY_MACHINES = {
  depot: {
    id: 'depot',
    name: 'Keräysasema',
    icon: '📥',
    mwPerLevel: 3,
    summary: 'Keräilijöiden keskus! Palkkaa täältä Malminkantajia & Riimunkerääjiä. Tehostaa kaikkia keräilijöitä +20% / taso.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 20}% keräilijänopeus · -${lvl * 3} MW`,
  },
  shard_belt: {
    id: 'shard_belt',
    name: 'Sirpalelinjasto',
    icon: '💎',
    mwPerLevel: 3,
    summary: 'Sirpalekaivajien oma liukuhihna Sirpalekaivokselta Keräysasemalle! Nostaa sirpaleiden siirtoa +25% / taso.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (kaivajat kantavat käsin)' : `Sirpalehihna +${lvl * 25}% sirpaleet · -${lvl * 3} MW`,
  },
  main_belt: {
    id: 'main_belt',
    name: 'Malmilinjasto',
    icon: '🛤️',
    mwPerLevel: 4,
    summary: 'Malminkantajien & tehtaan pääliukuhihna: vie malmin Keräysasemalta ja kaivurilta Sulattoon & Kokoajaan (+25% / taso).',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (ei automaattihihnaa)' : `Malmihihna +${lvl * 25}% siirto · -${lvl * 4} MW`,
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
    name: 'Sulatto (Jalostus)',
    icon: '🔥',
    mwPerLevel: 8,
    summary: 'Jalostaa 2 Raakamalmia → 1 Riimuharkko (torneihin, linjastoihin ja Kokoajaan).',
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
  mint: {
    id: 'mint',
    name: 'Kultalinjasto (Rahapaja)',
    icon: '🪙',
    mwPerLevel: 9,
    summary: 'Takoo Sulaton Harkoista (2 🧱 → +0,12 🪙) kolikoita kultahihnalla! Pysähtyy kun päivän katto täyttyy — lunasta kullat päivittäin.',
    effectByLevel: (lvl) =>
      lvl === 0
        ? 'Ei rakennettu — rakenna tehdäksesi kultaa linjastolla!'
        : `Jopa ${((lvl * 3 * 12) / 100).toFixed(2).replace('.', ',')} 🪙/h (2 🧱/erä) · -${lvl * 9} MW`,
  },
  generator: {
    id: 'generator',
    name: 'Riimugeneraattori',
    icon: '⚡',
    mwPerLevel: -25,
    summary: 'Tuottaa sähkötehoa (+25 MW / taso) tehtaan koneille, linjastoille ja puolustustorneille.',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (0 MW)' : `+${lvl * 25} MW sähkötehoa`,
  },
  repair_hub: {
    id: 'repair_hub',
    name: 'Korjaustalo',
    icon: '🛠️',
    mwPerLevel: 5,
    summary: 'Tekee manuaalisesta korjauksesta +25% tehokkaampaa ja avaa automaattiset Korjauslinjastot!',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (korjaa tornit käsin)' : `Korjausteho +${lvl * 25}% · -${lvl * 5} MW`,
  },
  repair_conduit: {
    id: 'repair_conduit',
    name: 'Korjauslinjastot',
    icon: '🔌',
    mwPerLevel: 6,
    summary: 'Kytkee Korjaustalon suoraan puolustustorneihin — korjaa tornit automaattisesti kuluttaen 1💎 / korjaus!',
    effectByLevel: (lvl) => lvl === 0 ? 'Ei kytketty' : `Automaattikorjaus ${lvl * 18} HP/pulssi (vaatii 💎) · -${lvl * 6} MW`,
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
    range: 4.4,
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
    range: 3.8,
    fireRate: 0.85,
    baseDamage: 10,
    slow: 0.45,
    splash: 1.15,
    summary: 'Hidastaa kaikkia alueen vihollisia 45% ja suojaa torneja & linnoitusta.',
  },
  flame: {
    id: 'flame',
    name: 'Liekkimörssäri',
    icon: '🔥',
    color: '#ff8a3d',
    mw: 8,
    range: 4.1,
    fireRate: 0.55,
    baseDamage: 28,
    slow: 0,
    splash: 1.7,
    summary: 'Raskas aluetulimörssäri, joka räjäyttää hämähäkki- ja panssarilaumat.',
  },
}

/** Hireable 3D Gaussian Splat Gatherers who physically walk around camp collecting resources! */
export const WORKER_DEFS = {
  shard_miner: {
    id: 'shard_miner',
    name: 'Sirpalekaivaja',
    icon: '⛏️',
    color: '#52f7dc',
    houseLabel: '⛏️ Sirpalekaivos',
    maxCount: 4,
    shardsPerHour: 14,
    orePerHour: 0,
    dustPerHour: 0,
    summary: 'Palkataan Sirpalekaivokselta! Hakee tyhjin repuin kaivokselta ja kantaa keltaiset sirpalekuormat Sirpalelinjastolle (+14💎/h).',
  },
  ore_hauler: {
    id: 'ore_hauler',
    name: 'Malminkantaja',
    icon: '🪨',
    color: '#ffab4c',
    houseLabel: '📥 Keräysasema / 🪨 Malmikaivuri',
    maxCount: 4,
    shardsPerHour: 0,
    orePerHour: 18,
    dustPerHour: 0,
    summary: 'Palkataan Keräysasemalta tai Malmikaivurista! Hakee malmia louhokselta ja toimittaa keltaiset kuormat Malmilinjastolle (+18🪨/h).',
  },
  rune_collector: {
    id: 'rune_collector',
    name: 'Riimunkerääjä',
    icon: '✨',
    color: '#c98aff',
    houseLabel: '📥 Keräysasema / ⚒️ Kätköpaja',
    maxCount: 3,
    shardsPerHour: 5,
    orePerHour: 0,
    dustPerHour: 4,
    summary: 'Palkataan Keräysasemalta tai Kätköpajasta! Kerää aukiolta riimupölyt ja kantaa ne pajaan (+4✨/h, +5💎/h).',
  },
}

/**
 * Multi-Square World Expansion ("Neliöt") — 2x2 grid of 3D Gaussian-Splat sectors.
 * Each new square has its own buildings + an inter-square Conveyor Belt delivering loot back to Base!
 */
export const SECTOR_DEFS = {
  camp: {
    id: 'camp',
    index: 1,
    name: 'Usvakätkö',
    subtitle: 'Pääleiri · Linnoitus, Tornit & Jalostus',
    icon: '🏕️',
    themeColor: '#52f7dc',
    unlockReq: null,
    buildings: [],
  },
  quarry: {
    id: 'quarry',
    index: 2,
    name: 'Riimulouhos',
    subtitle: 'Kallio-neliö · Malmi, Liukuhihna & Voima',
    icon: '🏔️',
    themeColor: '#ffaa4c',
    unlockReq: { campfire: 2, prevSector: 'camp', shards: 90, ingots: 8, crystals: 0 },
    buildings: [
      {
        id: 'quarry_belt',
        name: 'Louhoksen liukuhihna',
        icon: '🛤️',
        mwPerLevel: 5,
        summary: 'Yhdistää Riimulouhoksen pääleirin jalostukseen! Nostaa koko louhoksen tuottoa +30% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu (käsinkanto)' : `Yhdistetty tukikohtaan +${lvl * 30}% · -${lvl * 5} MW`,
      },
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
        summary: 'Tuottaa +35 MW sähkötehoa kaikille neliöille, hihnoille ja torneille.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 35} MW kaikille neliöille`,
      },
    ],
  },
  grove: {
    id: 'grove',
    index: 3,
    name: 'Revontulilehto',
    subtitle: 'Metsä-neliö · Pöly, Hihna & Pyhättö',
    icon: '🌲',
    themeColor: '#76f59e',
    unlockReq: { campfire: 3, prevSector: 'quarry', shards: 220, ingots: 24, crystals: 4 },
    buildings: [
      {
        id: 'grove_belt',
        name: 'Lehdon kuljetuslinja',
        icon: '🛤️',
        mwPerLevel: 5,
        summary: 'Siirtää Riimupölyn ja yrtit suoraan tukikohtaan! Nostaa koko lehdon tuottoa +30% / taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `Yhdistetty tukikohtaan +${lvl * 30}% · -${lvl * 5} MW`,
      },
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
        summary: 'Vahvistaa kaikkia puolustustorneja ja linnoitusta (+18% / taso) + pidentää offlinea +2 h/taso.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 18}% puolustus · +${lvl * 2} h offline`,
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
        id: 'citadel_belt',
        name: 'Linnakkeen pikahihna',
        icon: '🛤️',
        mwPerLevel: 6,
        summary: 'Kuljettaa jalostetut Voimakiteet ja arkun palaset suoraan pääleiriin (+30% / taso).',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `Pikahihna +${lvl * 30}% · -${lvl * 6} MW`,
      },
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
        summary: 'Massiivinen +60 MW energiareaktori ja +15% tuotto KAIKILLE neliöille & keräilijöille.',
        effectByLevel: (lvl) => lvl === 0 ? 'Ei rakennettu' : `+${lvl * 60} MW · +${lvl * 15}% kaikki tuotto`,
      },
    ],
  },
}

export const ALL_SECTOR_BUILDINGS = [
  ...SECTOR_DEFS.quarry.buildings.map((b) => ({ ...b, sectorId: 'quarry' })),
  ...SECTOR_DEFS.grove.buildings.map((b) => ({ ...b, sectorId: 'grove' })),
  ...SECTOR_DEFS.citadel.buildings.map((b) => ({ ...b, sectorId: 'citadel' })),
]

/**
 * Step-by-Step Guided Questline — builds EVERY house, the center building, BOTH conveyor belts & expansion from scratch!
 */
export const HIDEOUT_QUESTS = [
  {
    id: 'q1_wave',
    step: 1,
    title: 'Torju ensimmäinen usva-aalto',
    description: 'Aukio on vielä tyhjä! Paina 3D-kentällä "⚡ Käytä Usvapurkaus" kerätäksesi ensimmäiset sirpaleet.',
    targetTab: 'buildings',
    reward: { shards: 18, ore: 4, ingots: 0, dust: 2 },
    check: (h) => (h.wavesCleared || 0) >= 1,
  },
  {
    id: 'q2_campfire',
    step: 2,
    title: 'Rakenna keskirakennus: Nuotioalttari (Lv.1)',
    description: 'Klikkaa tyhjää keskitonttia 3D-kentällä (tai 🏗️ Tukikohta) ja rakenna 🏰 Nuotioalttari Lv.1 — se antaa virtaa ja avaa muut talot!',
    targetTab: 'buildings',
    reward: { shards: 24, ore: 6, ingots: 0, dust: 2 },
    check: (h) => (h.buildings.campfire || 0) >= 1,
  },
  {
    id: 'q3_tower',
    step: 3,
    title: 'Rakenna ensimmäinen puolustustorni',
    description: 'Klikkaa tornipaikkaa 3D-kentällä ja rakenna 🔮 Riimutorni suojelemaan Nuotioalttariasi!',
    targetTab: 'towers',
    reward: { shards: 26, ore: 8, ingots: 2, dust: 2 },
    check: (h) => h.towers.some(Boolean),
  },
  {
    id: 'q4_mine_worker',
    step: 4,
    title: 'Rakenna Sirpalekaivos & palkkaa Sirpalekaivaja',
    description: 'Klikkaa vasemman yläkulman tonttia 3D:ssä: rakenna ⛏️ Sirpalekaivos Lv.1 ja palkkaa suoraan talosta ensimmäinen Sirpalekaivaja!',
    targetTab: 'buildings',
    reward: { shards: 32, ore: 8, ingots: 2, dust: 3 },
    check: (h) => (h.buildings.mine || 0) >= 1 && (h.workers.shard_miner || 0) >= 1,
  },
  {
    id: 'q5_shard_belt',
    step: 5,
    title: 'Rakenna Keräysasema & Sirpalelinjasto',
    description: 'Klikkaa vasemman reunan hihnalinjaa tai avaa 🏭 Tehdas: rakenna 📥 Keräysasema ja 💎 Sirpalelinjasto (kaivajien oma liukuhihna)!',
    targetTab: 'factory',
    reward: { shards: 36, ore: 10, ingots: 3, dust: 4 },
    check: (h) => (h.factory.machines.depot || 0) >= 1 && (h.factory.machines.shard_belt || 0) >= 1,
  },
  {
    id: 'q6_ore_line',
    step: 6,
    title: 'Rakenna Malmikaivuri, palkkaa Malminkantaja & Malmilinjasto',
    description: 'Rakenna 🪨 Malmikaivuri, palkkaa Keräysasemalta 🪨 Malminkantaja ja rakenna 🛤️ Malmilinjasto (tehtaan pääliukuhihna)!',
    targetTab: 'factory',
    reward: { shards: 44, ore: 14, ingots: 4, dust: 5 },
    check: (h) => (h.factory.machines.extractor || 0) >= 1 && (h.workers.ore_hauler || 0) >= 1 && (h.factory.machines.main_belt || 0) >= 1,
  },
  {
    id: 'q7_smelter_forge',
    step: 7,
    title: 'Rakenna Sulatto & Kätköpaja',
    description: 'Rakenna 🔥 Sulatto jalostamaan malmit harkoiksi ja ⚒️ Kätköpaja (oikean yläkulman tontti) korjauskittejä & pölyä varten!',
    targetTab: 'buildings',
    reward: { shards: 50, ore: 12, ingots: 5, dust: 6 },
    check: (h) => (h.factory.machines.smelter || 0) >= 1 && (h.buildings.forge || 0) >= 1,
  },
  {
    id: 'q8_patrol_vault',
    step: 8,
    title: 'Rakenna Partiokartta & Aarrekomero',
    description: 'Viimeistele pääleirin talot: klikkaa tontteja ja rakenna 🧭 Partiokartta (vasen alakulma) sekä 🦉 Aarrekomero (oikea alakulma)!',
    targetTab: 'buildings',
    reward: { shards: 56, ore: 14, ingots: 6, dust: 8 },
    check: (h) => (h.buildings.patrol || 0) >= 1 && (h.buildings.vault || 0) >= 1,
  },
  {
    id: 'q9_repair_auto',
    step: 9,
    title: 'Automatisoi tornien korjaus',
    description: 'Tornit kuluvat taistelussa! Rakenna 🛠️ Korjaustalo ja kytke 🔌 Korjauslinjastot, tai klikkaa vaurioituneita torneja käsin.',
    targetTab: 'factory',
    reward: { shards: 68, ore: 16, ingots: 8, dust: 8 },
    check: (h) => (h.factory.machines.repair_hub || 0) >= 1 && (h.factory.machines.repair_conduit || 0) >= 1,
  },
  {
    id: 'q10_expand',
    step: 10,
    title: 'Kehitä Linnoitus Lv.2 & laajenna Neliölle 2',
    description: 'Päivitä 🏰 Nuotioalttari tasolle 2 kivitorniksi, valtaa 🏔️ Riimulouhos (🗺️ Neliöt) ja rakenna Louhoksen liukuhihna!',
    targetTab: 'sectors',
    reward: { shards: 120, ore: 30, ingots: 16, dust: 14 },
    check: (h) => (h.buildings.campfire || 0) >= 2 && h.sectors.unlocked.includes('quarry') && (h.sectors.buildings.quarry_belt || 0) >= 1,
  },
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

export function fortressMaxHp(campfireLevel, hideout) {
  const lvl = clampLevel(campfireLevel, 0, MAX_HIDEOUT_LEVEL)
  const wardLvl = clampLevel(hideout?.sectors?.buildings?.grove_ward ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const base = lvl <= 0 ? 60 : 100 + (lvl - 1) * 75
  return Math.round(base * (1 + wardLvl * 0.18))
}

export function baseCampfirePowerMW(campfireLevel) {
  const lvl = clampLevel(campfireLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl <= 0) return 0
  return 24 + (lvl - 1) * 18
}

export function offlineCapHours(campfireLevel, hideout) {
  const lvl = clampLevel(campfireLevel, 0, MAX_HIDEOUT_LEVEL)
  const wardLvl = clampLevel(hideout?.sectors?.buildings?.grove_ward ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const base = lvl <= 0 ? 2 : 4 + (lvl - 1) * 2
  return base + wardLvl * 2
}

export function offlineCapMs(campfireLevel, hideout) {
  return offlineCapHours(campfireLevel, hideout) * 3600_000
}

export function passiveRatesPerHour(mineLevel) {
  const lvl = clampLevel(mineLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl <= 0) return { shards: 0, dust: 0, goldCents: 0 }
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
  const lvl = clampLevel(patrolLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl <= 0) return 0
  if (lvl >= 4) return 3
  if (lvl >= 2) return 2
  return 1
}

export function patrolYieldMultiplier(patrolLevel) {
  const lvl = clampLevel(patrolLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl <= 0) return 1.0
  const table = [1.0, 1.16, 1.32, 1.50, 1.72]
  return table[lvl - 1]
}

export function vaultBonusMultiplier(vaultLevel, hideout) {
  const lvl = clampLevel(vaultLevel, 0, MAX_HIDEOUT_LEVEL)
  const table = [1.0, 1.14, 1.28, 1.44, 1.62]
  const shrine = clampLevel(hideout?.sectors?.buildings?.owl_shrine ?? 0, 0, MAX_HIDEOUT_LEVEL)
  return (lvl <= 0 ? 1.0 : table[lvl - 1]) + shrine * 0.14
}

export function upgradeCost(buildingId, currentLevel) {
  const lvl = clampLevel(currentLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl >= MAX_HIDEOUT_LEVEL) return null
  if (lvl === 0) {
    if (buildingId === 'campfire') return { shards: 10, dust: 0, goldCents: 0 }
    if (buildingId === 'mine') return { shards: 14, dust: 0, goldCents: 0 }
    if (buildingId === 'forge') return { shards: 22, dust: 2, goldCents: 0 }
    if (buildingId === 'patrol') return { shards: 24, dust: 2, goldCents: 0 }
    return { shards: 26, dust: 3, goldCents: 0 }
  }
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
    { shards: 14, ingots: 0, dust: 0 },
    { shards: 34, ingots: 4, dust: 3 },
    { shards: 74, ingots: 12, dust: 9 },
    { shards: 145, ingots: 26, dust: 18 },
    { shards: 250, ingots: 52, dust: 38 },
  ]
  const row = table[lvl]
  if (machineId === 'depot' || machineId === 'shard_belt' || machineId === 'main_belt') {
    return { shards: Math.round(row.shards * 0.85), ingots: lvl === 0 ? 0 : Math.ceil(row.ingots * 0.6), dust: lvl === 0 ? 0 : row.dust }
  }
  if (machineId === 'repair_hub' || machineId === 'repair_conduit') {
    return { shards: Math.round(row.shards * 1.1), ingots: lvl === 0 ? 2 : row.ingots, dust: lvl === 0 ? 1 : row.dust }
  }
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
  const shards = Math.round((20 + count * 26 + count * count * 14) * mult)
  const ingots = count === 0 ? 0 : Math.round((3 + count * 5) * mult)
  const dust = workerId === 'rune_collector' ? 3 + count * 5 : count * 2
  return { shards, ingots, dust }
}

export function sectorBuildingUpgradeCost(sectorId, currentLevel) {
  const lvl = clampLevel(currentLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl >= MAX_HIDEOUT_LEVEL) return null
  const tierMul = sectorId === 'citadel' ? 2.1 : sectorId === 'grove' ? 1.45 : 1.0
  const base = [
    { shards: 32, ingots: 4, dust: 2, crystals: 0 },
    { shards: 72, ingots: 10, dust: 7, crystals: 1 },
    { shards: 140, ingots: 22, dust: 16, crystals: 3 },
    { shards: 245, ingots: 40, dust: 30, crystals: 6 },
    { shards: 400, ingots: 68, dust: 52, crystals: 11 },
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
  const hubLvl = clampLevel(hideout?.factory?.machines?.repair_hub ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const disc = Math.max(0.55, 1 - hubLvl * 0.08)
  return {
    shards: Math.max(8, Math.round(base.shards * disc)),
    dust: Math.max(2, Math.round(base.dust * disc)),
  }
}

export function dustRefineYield(forgeLevel) {
  const lvl = clampLevel(forgeLevel, 0, MAX_HIDEOUT_LEVEL)
  if (lvl <= 0) return 0
  return 4 + lvl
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
    focus: FACTORY_FOCUS_MODES.includes(src.focus) ? src.focus : 'balanced',
    machines: {
      depot: clampLevel(m.depot ?? 0, 0, MAX_HIDEOUT_LEVEL),
      shard_belt: clampLevel(m.shard_belt ?? 0, 0, MAX_HIDEOUT_LEVEL),
      main_belt: clampLevel(m.main_belt ?? 0, 0, MAX_HIDEOUT_LEVEL),
      generator: clampLevel(m.generator ?? 0, 0, MAX_HIDEOUT_LEVEL),
      extractor: clampLevel(m.extractor ?? 0, 0, MAX_HIDEOUT_LEVEL),
      smelter: clampLevel(m.smelter ?? 0, 0, MAX_HIDEOUT_LEVEL),
      assembler: clampLevel(m.assembler ?? 0, 0, MAX_HIDEOUT_LEVEL),
      packager: clampLevel(m.packager ?? 0, 0, MAX_HIDEOUT_LEVEL),
      mint: clampLevel(m.mint ?? 0, 0, MAX_HIDEOUT_LEVEL),
      repair_hub: clampLevel(m.repair_hub ?? 0, 0, MAX_HIDEOUT_LEVEL),
      repair_conduit: clampLevel(m.repair_conduit ?? 0, 0, MAX_HIDEOUT_LEVEL),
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
  const depotLvl = clampLevel(hideout?.factory?.machines?.depot ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const reactorLvl = clampLevel(hideout?.sectors?.buildings?.shard_reactor ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const mul = (1 + depotLvl * 0.2) * (1 + reactorLvl * 0.15)
  return {
    shards: Math.round((w.shard_miner * WORKER_DEFS.shard_miner.shardsPerHour + w.rune_collector * WORKER_DEFS.rune_collector.shardsPerHour) * mul),
    ore: Math.round(w.ore_hauler * WORKER_DEFS.ore_hauler.orePerHour * mul),
    dust: Math.round(w.rune_collector * WORKER_DEFS.rune_collector.dustPerHour * mul),
    totalWorkers: w.shard_miner + w.ore_hauler + w.rune_collector,
  }
}

export function powerGridStats(hideout) {
  const campfire = clampLevel(hideout?.buildings?.campfire ?? 0, 0, MAX_HIDEOUT_LEVEL)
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

export function getActiveQuest(hideout) {
  const done = new Set(Array.isArray(hideout?.completedQuests) ? hideout.completedQuests : [])
  for (const q of HIDEOUT_QUESTS) {
    if (!done.has(q.id)) {
      return { ...q, ready: q.check(hideout) }
    }
  }
  return null
}

export function normalizeHideout(raw, now = Date.now()) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const b = src.buildings && typeof src.buildings === 'object' ? src.buildings : {}
  const campfire = clampLevel(b.campfire ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const buildings = {
    campfire,
    mine: Math.min(campfire, clampLevel(b.mine ?? 0, 0, MAX_HIDEOUT_LEVEL)),
    forge: Math.min(campfire, clampLevel(b.forge ?? 0, 0, MAX_HIDEOUT_LEVEL)),
    patrol: Math.min(campfire, clampLevel(b.patrol ?? 0, 0, MAX_HIDEOUT_LEVEL)),
    vault: Math.min(campfire, clampLevel(b.vault ?? 0, 0, MAX_HIDEOUT_LEVEL)),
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

  const validQuestIds = new Set(HIDEOUT_QUESTS.map((q) => q.id))
  const completedQuests = Array.isArray(src.completedQuests)
    ? Array.from(new Set(src.completedQuests.filter((id) => typeof id === 'string' && validQuestIds.has(id))))
    : []

  const rawMining = src.worldMining && typeof src.worldMining === 'object' ? src.worldMining : null
  const worldMining = rawMining && WORLD_NODE_KINDS.includes(rawMining.nodeKind)
    ? {
        chunkX: Math.max(-99, Math.min(99, Math.trunc(Number(rawMining.chunkX) || 0))),
        chunkY: Math.max(-99, Math.min(99, Math.trunc(Number(rawMining.chunkY) || 0))),
        biome: WORLD_BIOMES[rawMining.biome] ? rawMining.biome : 'forest',
        nodeKind: rawMining.nodeKind,
        nodeName: typeof rawMining.nodeName === 'string' ? rawMining.nodeName.slice(0, 48) : 'Kristallisuoni',
        danger: clampLevel(rawMining.danger ?? 1, 1, 5),
        heroName: typeof rawMining.heroName === 'string' ? rawMining.heroName.slice(0, 32) : 'Usvavartija',
        heroPower: Math.max(10, Math.min(200, Math.floor(Number(rawMining.heroPower) || 14))),
        startedAt: Number.isFinite(Number(rawMining.startedAt)) && Number(rawMining.startedAt) > 0
          ? Math.min(now, Number(rawMining.startedAt))
          : now,
      }
    : null

  return {
    shards: Math.max(0, Math.floor(Number(src.shards) || 0)),
    dust: Math.max(0, Math.floor(Number(src.dust) || 0)),
    chestFragments: Math.max(0, Math.floor(Number(src.chestFragments) || 0)),
    buildings,
    factory: normalizeFactory(src.factory),
    towers: normalizeTowers(src.towers),
    workers: normalizeWorkers(src.workers),
    sectors: normalizeSectors(src.sectors),
    completedQuests,
    worldMining,
    lastWorldKillAt: Math.max(0, Math.floor(Number(src.lastWorldKillAt) || 0)),
    lastWorldMineAt: Math.max(0, Math.floor(Number(src.lastWorldMineAt) || 0)),
    worldKills: Math.max(0, Math.floor(Number(src.worldKills) || 0)),
    lastCollectedAt,
    patrol,
    dailyGoldDay: today,
    dailyGoldCents: sameDay ? Math.max(0, Math.min(dailyHideoutCoinCapCents(buildings.campfire), Math.floor(Number(src.dailyGoldCents) || 0))) : 0,
    lastWaveClaimAt: Math.max(0, Math.floor(Number(src.lastWaveClaimAt) || 0)),
    wavesCleared: Math.max(0, Math.floor(Number(src.wavesCleared) || 0)),
    totalPatrols: Math.max(0, Math.floor(Number(src.totalPatrols) || 0)),
    totalRepairs: Math.max(0, Math.floor(Number(src.totalRepairs) || 0)),
  }
}

export function remainingDailyCoinCents(hideout, now = Date.now()) {
  const today = hideoutDayKey(now)
  const spentToday = hideout.dailyGoldDay === today ? (hideout.dailyGoldCents || 0) : 0
  const cap = dailyHideoutCoinCapCents(hideout?.buildings?.campfire ?? 1)
  return Math.max(0, cap - spentToday)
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
  const fm = norm.factory.machines
  const reactorMul = 1 + (sb.shard_reactor || 0) * 0.15
  const shardBeltMul = 1 + (fm.shard_belt || 0) * 0.25
  const mainBeltMul = 1 + (fm.main_belt || 0) * 0.25
  const quarryBeltMul = 1 + (sb.quarry_belt || 0) * 0.30
  const groveBeltMul = 1 + (sb.grove_belt || 0) * 0.30
  const citadelBeltMul = 1 + (sb.citadel_belt || 0) * 0.30
  const workers = workerHourlyYield(norm.workers, norm)

  // Square 1 (Camp) + Hired Workers + Expansion Squares (boosted by their dedicated conveyor belts!)
  let shards = Math.floor(hours * ((rates.shards + workers.shards) * shardBeltMul + (sb.crystal_drill || 0) * 22 * quarryBeltMul) * reactorMul)
  const dust = Math.floor(hours * (rates.dust + workers.dust + (sb.rune_tree || 0) * 9 * groveBeltMul) * reactorMul)
  let rawCents = Math.floor(hours * (rates.goldCents + (sb.grand_treasury || 0) * 3 * citadelBeltMul))
  let chestFragments = Math.floor(hours * (sb.grand_treasury || 0) * 0.35 * citadelBeltMul * reactorMul)

  // Mini-Satisfactory belt chain simulation (fed by Extractor + Ore Haulers + Quarry Deep Mine!)
  const extractedOre = Math.floor(hours * (fm.extractor * 24 * eff * mainBeltMul + workers.ore * mainBeltMul + (sb.deep_mine || 0) * 36 * quarryBeltMul) * reactorMul)
  const totalOreAvail = norm.factory.ore + extractedOre

  const focus = norm.factory.focus || 'balanced'
  const smelterFocusMul = focus === 'ingots' ? 1.5 : 1
  const mintFocusMul = focus === 'ingots' || focus === 'crystals' ? 0 : focus === 'gold' ? 1.35 : 1

  const maxSmelt = Math.floor(hours * fm.smelter * 12 * smelterFocusMul * eff * mainBeltMul * reactorMul)
  const smeltedIngots = Math.min(maxSmelt, Math.floor(totalOreAvail / 2))
  const bonusRefineryIngots = Math.floor(hours * (sb.mega_refinery || 0) * 10 * smelterFocusMul * eff * citadelBeltMul * reactorMul)
  const oreDelta = extractedOre - smeltedIngots * 2

  const dailyGoldCapCents = dailyHideoutCoinCapCents(norm.buildings.campfire)
  const dailyGoldRemainingCents = remainingDailyCoinCents(norm, now)

  const totalIngotsAvail = norm.factory.ingots + smeltedIngots + bonusRefineryIngots
  // Gold Mint conveyor line (2 Ingots -> +0.12 🪙): halts automatically once today's daily cap is full so ingots aren't wasted!
  const coinsNeededToday = Math.max(0, dailyGoldRemainingCents - rawCents)
  const maxMintBatchesByCap = coinsNeededToday > 0 ? Math.ceil(coinsNeededToday / 12) : 0
  const maxMintRate = Math.floor(hours * (fm.mint || 0) * 3 * mintFocusMul * eff * mainBeltMul * reactorMul)
  const mintedBatches = Math.min(maxMintRate, maxMintBatchesByCap, Math.floor(totalIngotsAvail / 2))
  const mintedCoinsCents = mintedBatches * 12
  rawCents += mintedCoinsCents

  const ingotsAfterMint = totalIngotsAvail - mintedBatches * 2
  const totalShardsAvail = norm.shards + shards
  const assemblerFocusMul =
    focus === 'ingots'
      ? 0
      : focus === 'crystals'
        ? 1.35
        : focus === 'gold' && rawCents < dailyGoldRemainingCents
          ? 0
          : 1
  const maxAssemble = Math.floor(hours * fm.assembler * 6 * assemblerFocusMul * eff * mainBeltMul * reactorMul)
  const assembledCrystals = Math.min(maxAssemble, Math.floor(ingotsAfterMint / 2), Math.floor(totalShardsAvail / 2))
  const bonusRefineryCrystals = Math.floor(hours * (sb.mega_refinery || 0) * 3 * eff * citadelBeltMul * reactorMul)
  const ingotsDelta = smeltedIngots + bonusRefineryIngots - mintedBatches * 2 - assembledCrystals * 2
  shards -= assembledCrystals * 2

  const totalCrystalsAvail = norm.factory.crystals + assembledCrystals + bonusRefineryCrystals
  const maxPackage = Math.floor(hours * fm.packager * 2 * eff * reactorMul)
  const packagedBatches = Math.min(maxPackage, Math.floor(totalCrystalsAvail / 4))
  const crystalsDelta = assembledCrystals + bonusRefineryCrystals - packagedBatches * 4
  chestFragments += packagedBatches
  rawCents += packagedBatches * 3

  const goldCents = Math.min(rawCents, dailyGoldRemainingCents)
  const goldCapFull = dailyGoldRemainingCents <= 0 || rawCents >= dailyGoldRemainingCents
  return {
    elapsedMs,
    capMs,
    capped: now - norm.lastCollectedAt >= capMs,
    efficiency: eff,
    shards,
    dust,
    goldCents,
    rawGoldCents: rawCents,
    mintedCoinsCents,
    goldCapFull,
    dailyGoldCapCents,
    dailyGoldRemainingCents,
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
  const campLvl = clampLevel(hideout?.buildings?.campfire ?? 0, 0, MAX_HIDEOUT_LEVEL)
  const mLvl = clampLevel(mineLevel, 0, MAX_HIDEOUT_LEVEL)
  const campfireBonus = 1 + Math.max(0, campLvl - 1) * 0.22
  const shards = Math.round((4 + Math.floor(mLvl * 1.1) + Math.floor(rand() * 3)) * tdBonus * campfireBonus)
  const ore = Math.round((2 + Math.floor(rand() * 3)) * tdBonus * campfireBonus)
  const dust = rand() < Math.min(0.9, (0.35 + mLvl * 0.08) * tdBonus) ? 1 : 0
  const goldCents = rand() < 0.55 ? 1 : 2
  const chestFragments = rand() < Math.min(0.38, (0.05 + towerDefenseRating(towers, hideout) * 0.001) * vaultBonusMultiplier(vaultLevel, hideout)) ? 1 : 0
  return { shards, ore, dust, goldCents, chestFragments }
}

/* ================================ PROCEDURAL OPEN WORLD MINI-RPG & AFK MINING */

function chunkHash(cx, cy, salt = 0) {
  let h = Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263) ^ Math.imul(salt, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Deterministic procedural generator for any Open World chunk (cx, cy). */
export function describeOpenWorldChunk(cx, cy) {
  const x = Math.max(-99, Math.min(99, Math.trunc(Number(cx) || 0)))
  const y = Math.max(-99, Math.min(99, Math.trunc(Number(cy) || 0)))
  const dist = Math.abs(x) + Math.abs(y)
  const danger = Math.max(1, Math.min(5, 1 + Math.floor(dist / 2)))
  const biomeKeys = Object.keys(WORLD_BIOMES)
  const biomeId = dist === 0 ? 'forest' : biomeKeys[Math.floor(chunkHash(x, y, 7) * biomeKeys.length)]
  const biome = WORLD_BIOMES[biomeId]

  const nodeNames = { shards: 'Sirpalekivi', ore: 'Malmisuoni', dust: 'Riimukristalli' }
  const nodes = []
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + chunkHash(x, y, 20 + i) * 0.9
    const radius = 2.6 + chunkHash(x, y, 40 + i) * 2.5
    const nx = Math.round(Math.cos(angle) * radius * 100) / 100
    const nz = Math.round(Math.sin(angle) * radius * 0.8 * 100) / 100
    const rKind = chunkHash(x, y, 60 + i)
    const kind = rKind < 0.42 ? 'shards' : rKind < 0.80 ? 'ore' : 'dust'
    nodes.push({
      id: `${x}_${y}_n${i}`,
      kind,
      name: `${nodeNames[kind]} (Lv.${danger})`,
      x: nx,
      z: nz,
    })
  }

  const mobCount = Math.min(6, 3 + Math.floor(danger / 2))
  const breeds = ['mite', 'swarm', 'bat']
  const mobs = []
  for (let i = 0; i < mobCount; i++) {
    const angle = (i / mobCount) * Math.PI * 2 + chunkHash(x, y, 90 + i) * 1.1
    const radius = 2.2 + chunkHash(x, y, 110 + i) * 3.1
    const elite = danger >= 2 && i === 0
    const breed = breeds[Math.floor(chunkHash(x, y, 130 + i) * breeds.length)]
    mobs.push({
      id: `${x}_${y}_m${i}`,
      breed,
      elite,
      x: Math.round(Math.cos(angle) * radius * 100) / 100,
      z: Math.round(Math.sin(angle) * radius * 0.8 * 100) / 100,
      maxHp: Math.round((32 + (danger - 1) * 20) * (elite ? 2.1 : 1)),
    })
  }

  return { cx: x, cy: y, danger, biomeId, biome, nodes, mobs }
}

export function computeWorldMobLoot(danger, elite, rand = Math.random) {
  const d = clampLevel(danger, 1, 5)
  const goldCents = elite ? 2 : 1 // 0.01 🪙 per mob, 0.02 🪙 per elite!
  const shards = 2 + d + Math.floor(rand() * 3) + (elite ? 3 : 0)
  const ore = 1 + d + Math.floor(rand() * 3) + (elite ? 2 : 0)
  const dust = rand() < (0.22 + d * 0.08 + (elite ? 0.35 : 0)) ? 1 : 0
  const chestFragments = elite && rand() < 0.14 ? 1 : 0
  return { goldCents, shards, ore, dust, chestFragments }
}

export function computeWorldMineHit(nodeKind, danger, rand = Math.random) {
  const d = clampLevel(danger, 1, 5)
  if (nodeKind === 'ore') return { shards: 0, ore: 3 + d + Math.floor(rand() * 3), dust: 0 }
  if (nodeKind === 'dust') return { shards: 1, ore: 0, dust: 1 + (rand() < 0.35 + d * 0.1 ? 1 : 0) }
  return { shards: 3 + d + Math.floor(rand() * 3), ore: 0, dust: 0 }
}

export function pendingAfkMiningYield(hideout, now = Date.now()) {
  const norm = normalizeHideout(hideout, now)
  const wm = norm.worldMining
  if (!wm) return { active: false, elapsedMs: 0, capMs: 0, shards: 0, ore: 0, dust: 0, goldCents: 0 }
  const capMs = offlineCapMs(norm.buildings.campfire, norm)
  const elapsedMs = Math.max(0, Math.min(capMs, now - wm.startedAt))
  const hours = elapsedMs / 3600_000
  const powerMul = 1 + Math.min(1.5, Math.max(0, (wm.heroPower - 10) / 70))
  const dangerMul = 1 + (wm.danger - 1) * 0.22
  const scale = hours * powerMul * dangerMul

  const shards = wm.nodeKind === 'shards' ? Math.floor(scale * 26) : Math.floor(scale * 4)
  const ore = wm.nodeKind === 'ore' ? Math.floor(scale * 34) : Math.floor(scale * 4)
  const dust = wm.nodeKind === 'dust' ? Math.floor(scale * 9) : Math.floor(scale * 1.2)
  const rawCents = Math.floor(hours * (2 + wm.danger))
  const goldCents = Math.min(rawCents, remainingDailyCoinCents(norm, now))
  return { active: true, elapsedMs, capMs, capped: now - wm.startedAt >= capMs, shards, ore, dust, goldCents }
}
