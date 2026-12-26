import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createViewerChests } from './viewer-chests.mjs'
import { normalizeProfile } from './workshop-core.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine } from '../worker/workshop-api.ts'
import {
  DAILY_HIDEOUT_COIN_CAP_CENTS,
  MAX_PERSONAL_CHESTS,
  dailyHideoutCoinCapCents,
  normalizeHideout,
  pendingPassiveYield,
  remainingDailyCoinCents,
} from '../src/player/hideout.mjs'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'

function makeDb() {
  const db = new DatabaseSync(':memory:')
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) {
    db.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  }
  return db
}

function seedProfile(db, id, patch = {}) {
  const base = normalizeProfile({ player: patch.player ?? 'Pelaaja', gold: 1, ...patch })
  db.prepare('INSERT INTO profiles(id, data, updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(id, JSON.stringify(base), Date.now())
}

function readProfile(db, id) {
  const raw = db.prepare('SELECT data FROM profiles WHERE id=?').get(id)?.data
  return normalizeProfile(raw ? JSON.parse(raw) : undefined)
}

test('Starter Chest: grants 1 Common Usvavala hero once on first !join and cannot be re-claimed even after losing hero', () => {
  const db = makeDb()
  const chests = createViewerChests({ db })
  const p1 = '11111111-1111-4111-8111-111111111111'
  seedProfile(db, p1, { player: 'UusiPelaaja', heroes: [] })

  const first = chests.claimStarterChest(p1, 'UusiPelaaja', 'twitch')
  assert.equal(first.granted, true)
  assert.equal(first.hero.tier, 0)
  assert.ok(['Sumu', 'Vaski', 'Kajo', 'Sara', 'Luoto'].includes(first.hero.name))

  const saved = readProfile(db, p1)
  assert.equal(saved.starterChestClaimed, true)
  assert.equal(saved.heroes.length, 1)
  assert.equal(saved.active, first.hero.id)

  // OBS alert should be queued
  const alert = chests.publicAlert()
  assert.ok(alert)
  assert.equal(alert.kind, 'opened')
  assert.equal(alert.name, 'UusiPelaaja')
  assert.ok(alert.items[0].label.includes('Starter-arkku'))

  // Simulate player selling/deleting their starter hero -> still cannot re-claim!
  seedProfile(db, p1, { ...saved, heroes: [], active: null })
  const second = chests.claimStarterChest(p1, 'UusiPelaaja', 'twitch')
  assert.equal(second.granted, false)
})

test('Usvakätkö Hideout: passive collect, daily coin cap, campfire gate, patrols, forge repair, chest craft, wave cooldown', async () => {
  const db = makeDb()
  const engine = createRaidEngine({ DB: createSqliteD1(db) })
  const p1 = '22222222-2222-4222-8222-222222222222'
  const now = Date.now()

  const heroObj = { id: 'hero-sumu-1', name: 'Sumu', tier: 0, prefix: 0, suffix: 0, skill: '', affinity: 'Taikuri' }
  const heroRow = {
    hero: heroObj,
    draft: { ...starterDraft, hero: heroObj, background: 'forest' },
    condition: { ...freshCondition, spent: 2 },
  }

  // Seed profile with 6 hours of offline time (capped at 4h for Lv.1 campfire)
  seedProfile(db, p1, {
    player: 'Kätköilijä',
    gold: 2,
    personalChests: 2,
    heroes: [heroRow],
    active: heroObj.id,
    hideout: {
      shards: 60,
      dust: 15,
      chestFragments: 20,
      buildings: { campfire: 1, mine: 1, forge: 1, patrol: 1, vault: 1 },
      lastCollectedAt: now - 6 * 3600_000,
      dailyGoldDay: new Date(now).toISOString().slice(0, 10),
      dailyGoldCents: 72, // only 3 cents left before 75c daily cap!
      lastWaveClaimAt: 0,
    },
  })

  const postHideout = (input) => engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams(`hideout=1&profile=${p1}`),
    input: { ...input, profile: p1 },
    actorProfile: p1,
  })

  // 1. Collect offline passive yield (4h cap * 12 shards/h = 48 shards, 4*2 = 8 dust, coins clamped to remaining 3 cents!)
  const col = await postHideout({ kind: 'collect' })
  assert.equal(col.status, 200)
  assert.equal(col.body.hideoutResult.shards, 48)
  assert.equal(col.body.hideoutResult.dust, 8)
  assert.equal(col.body.hideoutResult.goldCents, 3)
  assert.equal(col.body.hideout.dailyGoldCents, DAILY_HIDEOUT_COIN_CAP_CENTS)

  // 2. Trying to upgrade Mine to Lv.2 while Campfire is Lv.1 must be rejected (409)
  const blockedMine = await postHideout({ kind: 'upgrade', buildingId: 'mine' })
  assert.equal(blockedMine.status, 409)

  // Upgrade Campfire Lv.1 -> Lv.2 succeeds, then Mine Lv.1 -> Lv.2 succeeds!
  const upCamp = await postHideout({ kind: 'upgrade', buildingId: 'campfire' })
  assert.equal(upCamp.status, 200)
  assert.equal(upCamp.body.hideout.buildings.campfire, 2)

  const upMine = await postHideout({ kind: 'upgrade', buildingId: 'mine' })
  assert.equal(upMine.status, 200)
  assert.equal(upMine.body.hideout.buildings.mine, 2)

  // 3. Start patrol -> early claim rejected (409) -> fast-forward patrol end -> claim succeeds
  const startP = await postHideout({ kind: 'start_patrol', missionId: 'mist_scout', heroIds: [heroObj.id] })
  assert.equal(startP.status, 200)
  assert.equal(startP.body.hideout.patrol.missionId, 'mist_scout')

  const earlyClaim = await postHideout({ kind: 'claim_patrol' })
  assert.equal(earlyClaim.status, 409)

  // Move patrol endsAt into the past in SQLite to verify completion claim
  const cur = readProfile(db, p1)
  cur.hideout.patrol.endsAt = Date.now() - 1000
  seedProfile(db, p1, cur)

  const claimedP = await postHideout({ kind: 'claim_patrol' })
  assert.equal(claimedP.status, 200)
  assert.equal(claimedP.body.hideout.patrol, null)
  assert.equal(claimedP.body.hideout.totalPatrols, 1)
  // Campfire was upgraded to Lv.2 (raising daily cap from 75c -> 100c), so patrol grants coins under the new Lv.2 cap!
  assert.ok(claimedP.body.hideoutResult.goldCents > 0)
  assert.ok(claimedP.body.hideout.dailyGoldCents <= dailyHideoutCoinCapCents(2))

  // 4. Forge Repair Kit reduces hero spent durability from 2 -> 1
  const beforeRep = readProfile(db, p1)
  beforeRep.hideout.shards = 100
  beforeRep.hideout.dust = 30
  seedProfile(db, p1, beforeRep)

  const rep = await postHideout({ kind: 'craft_repair', targetId: heroObj.id })
  assert.equal(rep.status, 200)
  assert.equal(rep.body.hideoutResult.spentRemaining, 1)
  assert.equal(readProfile(db, p1).heroes[0].condition.spent, 1)

  // 5. Vault craft chest: 2/3 -> 3/3 succeeds, second attempt fails 409 because personalChests cap is 3/3!
  const chest1 = await postHideout({ kind: 'craft_chest' })
  assert.equal(chest1.status, 200)
  assert.equal(chest1.body.personalChests, MAX_PERSONAL_CHESTS)

  const chest2 = await postHideout({ kind: 'craft_chest' })
  assert.equal(chest2.status, 409)

  // 6. Dust refine: 20 shards -> 5 dust (forge Lv.1)
  const beforeRef = readProfile(db, p1)
  const ref = await postHideout({ kind: 'refine_dust' })
  assert.equal(ref.status, 200)
  assert.equal(ref.body.hideout.shards, beforeRef.hideout.shards - 20)
  assert.equal(ref.body.hideout.dust, beforeRef.hideout.dust + 5)

  // 7. Wave claim succeeds once, immediate second wave claim blocked with 429 rate-limit!
  const w1 = await postHideout({ kind: 'wave_claim' })
  assert.equal(w1.status, 200)
  assert.equal(w1.body.hideout.wavesCleared, 1)

  const w2 = await postHideout({ kind: 'wave_claim' })
  assert.equal(w2.status, 429)

  // 8. Mini-Satisfactory Factory & Tower Defense build/upgrade/demolish/ship
  const beforeFac = readProfile(db, p1)
  beforeFac.hideout.shards = 200
  beforeFac.hideout.dust = 40
  beforeFac.hideout.factory.ingots = 20
  beforeFac.hideout.factory.crystals = 8
  seedProfile(db, p1, beforeFac)

  const upGen = await postHideout({ kind: 'upgrade_factory', machineId: 'generator' })
  assert.equal(upGen.status, 200)
  assert.equal(upGen.body.hideout.factory.machines.generator, 1)

  const upAsm = await postHideout({ kind: 'upgrade_factory', machineId: 'assembler' })
  assert.equal(upAsm.status, 200)
  assert.equal(upAsm.body.hideout.factory.machines.assembler, 1)

  const shipFrag = await postHideout({ kind: 'ship_crystals', mode: 'chest_fragment' })
  assert.equal(shipFrag.status, 200)
  assert.equal(shipFrag.body.hideout.factory.crystals, 4)

  const buildRune = await postHideout({ kind: 'build_tower', padIndex: 0, type: 'rune' })
  assert.equal(buildRune.status, 200)
  assert.equal(buildRune.body.hideout.towers[0].type, 'rune')
  assert.equal(buildRune.body.hideout.towers[0].level, 1)

  const upgradeRune = await postHideout({ kind: 'build_tower', padIndex: 0 })
  assert.equal(upgradeRune.status, 200)
  assert.equal(upgradeRune.body.hideout.towers[0].level, 2)

  const demoRune = await postHideout({ kind: 'demolish_tower', padIndex: 0 })
  assert.equal(demoRune.status, 200)
  assert.equal(demoRune.body.hideout.towers[0], null)

  // 9. Hire Gatherer Workers & unlock Square 2 (Riimulouhos) + build Quarry buildings producing alongside Camp!
  const beforeExp = readProfile(db, p1)
  beforeExp.hideout.shards = 350
  beforeExp.hideout.dust = 40
  beforeExp.hideout.factory.ingots = 40
  beforeExp.hideout.factory.crystals = 6
  seedProfile(db, p1, beforeExp)

  const hireMiner = await postHideout({ kind: 'hire_worker', workerId: 'shard_miner' })
  assert.equal(hireMiner.status, 200)
  assert.equal(hireMiner.body.hideout.workers.shard_miner, 1)

  const buildDepot = await postHideout({ kind: 'upgrade_factory', machineId: 'depot' })
  assert.equal(buildDepot.status, 200)

  const hireHauler = await postHideout({ kind: 'hire_worker', workerId: 'ore_hauler' })
  assert.equal(hireHauler.status, 200)
  assert.equal(hireHauler.body.hideout.workers.ore_hauler, 1)

  // Cannot unlock Grove before Quarry!
  const skipToGrove = await postHideout({ kind: 'unlock_sector', sectorId: 'grove' })
  assert.equal(skipToGrove.status, 409)

  // Unlock Square 2 (Quarry) — Campfire is already Lv.2
  const unlockQuarry = await postHideout({ kind: 'unlock_sector', sectorId: 'quarry' })
  assert.equal(unlockQuarry.status, 200)
  assert.ok(unlockQuarry.body.hideout.sectors.unlocked.includes('quarry'))

  // Build Crystal Drill (+22 shards/h) and Hydro Turbine (+35 MW) on Square 2
  const buildDrill = await postHideout({ kind: 'upgrade_sector_building', buildingId: 'crystal_drill' })
  assert.equal(buildDrill.status, 200)
  assert.equal(buildDrill.body.hideout.sectors.buildings.crystal_drill, 1)

  const buildHydro = await postHideout({ kind: 'upgrade_sector_building', buildingId: 'hydro_turbine' })
  assert.equal(buildHydro.status, 200)
  assert.equal(buildHydro.body.hideout.sectors.buildings.hydro_turbine, 1)

  // Verify simultaneous passive yield after 2 hours:
  // Mine Lv.2 (19/h) + 1 Shard Miner (14/h * 1.2 depot = 17/h) + Quarry Crystal Drill Lv.1 (22/h) = 58 shards/h -> 116 shards in 2h!
  const multi = readProfile(db, p1)
  multi.hideout.factory.machines.assembler = 0 // isolate raw shard yield
  multi.hideout.lastCollectedAt = Date.now() - 2 * 3600_000
  seedProfile(db, p1, multi)

  const multiCollect = await postHideout({ kind: 'collect' })
  assert.equal(multiCollect.status, 200)
  assert.equal(multiCollect.body.hideoutResult.shards, 116)

  // 10. Step-by-Step Quest claim, Repair House gate on Repair Conduit, & auto-repair conduit pulse
  const q1 = await postHideout({ kind: 'claim_quest', questId: 'q1_wave' })
  assert.equal(q1.status, 200)
  assert.ok(q1.body.hideout.completedQuests.includes('q1_wave'))
  const q1Dup = await postHideout({ kind: 'claim_quest', questId: 'q1_wave' })
  assert.equal(q1Dup.status, 409)

  // Cannot build repair_conduit before repair_hub!
  const conduitBlocked = await postHideout({ kind: 'upgrade_factory', machineId: 'repair_conduit' })
  assert.equal(conduitBlocked.status, 409)

  const buildHub = await postHideout({ kind: 'upgrade_factory', machineId: 'repair_hub' })
  assert.equal(buildHub.status, 200)
  const buildConduit = await postHideout({ kind: 'upgrade_factory', machineId: 'repair_conduit' })
  assert.equal(buildConduit.status, 200)

  const shardsBeforePulse = buildConduit.body.hideout.shards
  const pulse = await postHideout({ kind: 'repair_conduit_pulse', count: 1 })
  assert.equal(pulse.status, 200)
  assert.equal(pulse.body.hideout.shards, shardsBeforePulse - 1)

  // Build Quarry Conveyor Belt (inter-square logistics!)
  const buildQBelt = await postHideout({ kind: 'upgrade_sector_building', buildingId: 'quarry_belt' })
  assert.equal(buildQBelt.status, 200)
  assert.equal(buildQBelt.body.hideout.sectors.buildings.quarry_belt, 1)

  // 11. Procedural Open World: mob kill (+0.01 gold), manual mining, & persistent offline AFK mining
  const resetCap = readProfile(db, p1)
  resetCap.hideout.dailyGoldCents = 0
  seedProfile(db, p1, resetCap)

  const mobKill = await postHideout({ kind: 'world_mob_kill', chunkX: 2, chunkY: -1, elite: false })
  assert.equal(mobKill.status, 200)
  assert.equal(mobKill.body.hideoutResult.goldCents, 1)
  assert.equal(mobKill.body.hideout.worldKills, 1)

  // Rate limit blocks immediate repeat kill
  const mobKillSpam = await postHideout({ kind: 'world_mob_kill', chunkX: 2, chunkY: -1, elite: false })
  assert.equal(mobKillSpam.status, 429)

  const mineHit = await postHideout({ kind: 'world_mine_hit', chunkX: 2, chunkY: -1, nodeKind: 'ore' })
  assert.equal(mineHit.status, 200)
  assert.ok(mineHit.body.hideoutResult.ore >= 4)

  // Start AFK offline mining, close page (fast-forward 2 hours in SQLite), and collect & stop!
  const startAfk = await postHideout({ kind: 'world_start_afk_mining', chunkX: 3, chunkY: 2, nodeKind: 'shards' })
  assert.equal(startAfk.status, 200)
  assert.equal(startAfk.body.hideout.worldMining.chunkX, 3)
  assert.equal(startAfk.body.hideout.worldMining.nodeKind, 'shards')

  const afkProf = readProfile(db, p1)
  afkProf.hideout.worldMining.startedAt = Date.now() - 2 * 3600_000
  seedProfile(db, p1, afkProf)

  const collectAfk = await postHideout({ kind: 'world_collect_afk_mining', stop: true })
  assert.equal(collectAfk.status, 200)
  assert.ok(collectAfk.body.hideoutResult.shards >= 40)
  assert.ok(collectAfk.body.hideoutResult.goldCents >= 1)
  assert.equal(collectAfk.body.hideout.worldMining, null)
})

test('Usvakätkö Hideout: fresh Lv.0 start, build center + houses, hire from houses, & build both separate conveyor lines', async () => {
  const db = makeDb()
  const engine = createRaidEngine({ DB: createSqliteD1(db) })
  const p2 = '33333333-3333-4333-8333-333333333333'
  seedProfile(db, p2, { player: 'Rakentaja', gold: 0, heroes: [] })

  const postHideout = (input) => engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams(`hideout=1&profile=${p2}`),
    input: { ...input, profile: p2 },
    actorProfile: p2,
  })

  // Fresh hideout starts completely unbuilt (Lv.0 center, Lv.0 houses, Lv.0 belts & machines!)
  const fresh = readProfile(db, p2).hideout
  assert.deepEqual(fresh.buildings, { campfire: 0, mine: 0, forge: 0, patrol: 0, vault: 0 })
  assert.equal(fresh.factory.machines.shard_belt, 0)
  assert.equal(fresh.factory.machines.main_belt, 0)
  assert.equal(fresh.factory.machines.depot, 0)
  assert.equal(fresh.factory.machines.extractor, 0)
  assert.equal(fresh.factory.machines.smelter, 0)

  // Cannot build Mine before Campfire Lv.1, cannot hire workers before their house is built!
  const mineEarly = await postHideout({ kind: 'upgrade', buildingId: 'mine' })
  assert.equal(mineEarly.status, 409)
  const minerEarly = await postHideout({ kind: 'hire_worker', workerId: 'shard_miner' })
  assert.equal(minerEarly.status, 409)
  const haulerEarly = await postHideout({ kind: 'hire_worker', workerId: 'ore_hauler' })
  assert.equal(haulerEarly.status, 409)

  // Step 1: Wave 1 -> claim q1_wave -> enough shards to build Center Campfire Lv.1!
  const w1 = await postHideout({ kind: 'wave_claim' })
  assert.equal(w1.status, 200)
  const q1 = await postHideout({ kind: 'claim_quest', questId: 'q1_wave' })
  assert.equal(q1.status, 200)

  // Step 2: Build Central Nuotioalttari Lv.1 -> claim q2_campfire!
  const buildCamp = await postHideout({ kind: 'upgrade', buildingId: 'campfire' })
  assert.equal(buildCamp.status, 200)
  assert.equal(buildCamp.body.hideout.buildings.campfire, 1)
  const q2 = await postHideout({ kind: 'claim_quest', questId: 'q2_campfire' })
  assert.equal(q2.status, 200)

  // Give resources to build Mine, hire Sirpalekaivaja, build Depot + Sirpalelinjasto, Extractor + Malminkantaja + Malmilinjasto
  const p = readProfile(db, p2)
  p.hideout.shards = 250
  p.hideout.dust = 20
  seedProfile(db, p2, p)

  const buildMine = await postHideout({ kind: 'upgrade', buildingId: 'mine' })
  assert.equal(buildMine.status, 200)
  assert.equal(buildMine.body.hideout.buildings.mine, 1)

  const hireMiner = await postHideout({ kind: 'hire_worker', workerId: 'shard_miner' })
  assert.equal(hireMiner.status, 200)
  assert.equal(hireMiner.body.hideout.workers.shard_miner, 1)

  const buildDepot = await postHideout({ kind: 'upgrade_factory', machineId: 'depot' })
  assert.equal(buildDepot.status, 200)
  const buildShardBelt = await postHideout({ kind: 'upgrade_factory', machineId: 'shard_belt' })
  assert.equal(buildShardBelt.status, 200)
  assert.equal(buildShardBelt.body.hideout.factory.machines.shard_belt, 1)

  const buildExtractor = await postHideout({ kind: 'upgrade_factory', machineId: 'extractor' })
  assert.equal(buildExtractor.status, 200)
  const hireHauler = await postHideout({ kind: 'hire_worker', workerId: 'ore_hauler' })
  assert.equal(hireHauler.status, 200)
  const buildMainBelt = await postHideout({ kind: 'upgrade_factory', machineId: 'main_belt' })
  assert.equal(buildMainBelt.status, 200)
  assert.equal(buildMainBelt.body.hideout.factory.machines.main_belt, 1)

  // Quest steps q4_mine_worker, q5_shard_belt, q6_ore_line are all claimable!
  assert.equal((await postHideout({ kind: 'claim_quest', questId: 'q4_mine_worker' })).status, 200)
  assert.equal((await postHideout({ kind: 'claim_quest', questId: 'q5_shard_belt' })).status, 200)
  assert.equal((await postHideout({ kind: 'claim_quest', questId: 'q6_ore_line' })).status, 200)
})

test('Hideout daily coin cap scales with campfire/fortress level (0.75 / 1 / 2 / 4 / 6 coins)', () => {
  assert.equal(dailyHideoutCoinCapCents(0), 75)
  assert.equal(dailyHideoutCoinCapCents(1), 75)
  assert.equal(dailyHideoutCoinCapCents(2), 100)
  assert.equal(dailyHideoutCoinCapCents(3), 200)
  assert.equal(dailyHideoutCoinCapCents(4), 400)
  assert.equal(dailyHideoutCoinCapCents(5), 600)

  const now = Date.UTC(2026, 11, 18, 12, 0)
  const day = new Date(now).toISOString().slice(0, 10)
  const lv5 = normalizeHideout({ buildings: { campfire: 5 }, dailyGoldDay: day, dailyGoldCents: 250 }, now)
  assert.equal(lv5.dailyGoldCents, 250)
  assert.equal(remainingDailyCoinCents(lv5, now), 350)
})

test('Kultalinjasto (mint) produces coins from ingots, halts at daily cap without stacking across days, and shows dynamic cap errors', async t => {
  // Keep the three-hour same-day probe inside the original UTC day, even on evening runs.
  t.mock.method(Date, 'now', () => Date.UTC(2026, 6, 1, 12))
  const db = makeDb()
  const engine = createRaidEngine({ DB: createSqliteD1(db) })
  const p3 = '44444444-4444-4444-8444-444444444444'
  const now = Date.now()
  const today = new Date(now).toISOString().slice(0, 10)

  seedProfile(db, p3, {
    player: 'Rahapajuri',
    gold: 0,
    heroes: [],
    hideout: {
      shards: 500,
      dust: 100,
      buildings: { campfire: 4, mine: 4, forge: 2, patrol: 1, vault: 1 },
      factory: {
        ore: 400,
        ingots: 120,
        crystals: 10,
        machines: {
          depot: 2,
          shard_belt: 2,
          main_belt: 3,
          generator: 4,
          extractor: 4,
          smelter: 4,
          assembler: 0,
          packager: 0,
          mint: 0,
          repair_hub: 0,
          repair_conduit: 0,
        },
      },
      lastCollectedAt: now,
      dailyGoldDay: today,
      dailyGoldCents: 0,
    },
  })

  const postHideout = (input) => engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams(`hideout=1&profile=${p3}`),
    input: { ...input, profile: p3 },
    actorProfile: p3,
  })

  // Build Kultalinjasto (mint) Lv.1 -> Lv.2 -> Lv.3
  for (let lvl = 1; lvl <= 3; lvl++) {
    const up = await postHideout({ kind: 'upgrade_factory', machineId: 'mint' })
    assert.equal(up.status, 200)
    assert.equal(up.body.hideout.factory.machines.mint, lvl)
  }

  // Leave unclaimed for 3 days (72h): must cap at single-day Lv.4 limit (400 cents = 4.00 coins), never 3 days!
  const prof = readProfile(db, p3)
  prof.hideout.lastCollectedAt = now - 72 * 3600_000
  seedProfile(db, p3, prof)

  const previewYield = pendingPassiveYield(prof.hideout, now)
  assert.equal(previewYield.dailyGoldCapCents, 400)
  assert.equal(previewYield.goldCents, 400)
  assert.equal(previewYield.goldCapFull, true)
  assert.ok(previewYield.mintedCoinsCents > 0)

  // Claim today's coins
  const col = await postHideout({ kind: 'collect' })
  assert.equal(col.status, 200)
  assert.equal(col.body.hideoutResult.goldCents, 400)
  assert.equal(col.body.hideout.dailyGoldCents, 400)
  assert.equal(col.body.gold, 4)

  // Same day: ship_crystals for coins is blocked and displays the Lv.4 cap (4,00 🪙), not hardcoded 0,75 🪙!
  const shipBlocked = await postHideout({ kind: 'ship_crystals', mode: 'coins' })
  assert.equal(shipBlocked.status, 409)
  assert.ok(shipBlocked.body.error.includes('4,00 🪙'), `unexpected error: ${shipBlocked.body.error}`)

  // Further time passing on the same day produces 0 extra gold and wastes 0 ingots in the mint
  const afterClaim = readProfile(db, p3)
  const laterSameDay = pendingPassiveYield(afterClaim.hideout, now + 3 * 3600_000)
  assert.equal(laterSameDay.goldCents, 0)
  assert.equal(laterSameDay.mintedCoinsCents, 0)
  assert.equal(laterSameDay.goldCapFull, true)

  // Factory Focus ('ingots'): boosts Smelter by +50% and pauses Mint & Assembler so 100% of ingots stay in stock!
  const prepFocus = readProfile(db, p3)
  prepFocus.hideout.dailyGoldCents = 0
  prepFocus.hideout.factory.machines.assembler = 3
  prepFocus.hideout.factory.ore = 800
  prepFocus.hideout.factory.ingots = 10
  prepFocus.hideout.lastCollectedAt = now - 2 * 3600_000
  seedProfile(db, p3, prepFocus)

  const balYield = pendingPassiveYield(prepFocus.hideout, now)
  const setIngotFocus = await postHideout({ kind: 'set_factory_focus', focus: 'ingots' })
  assert.equal(setIngotFocus.status, 200)
  assert.equal(setIngotFocus.body.hideout.factory.focus, 'ingots')

  const ingotYield = pendingPassiveYield(setIngotFocus.body.hideout, now)
  assert.ok(ingotYield.smeltedIngots > balYield.smeltedIngots, 'ingot focus boosts smelter output')
  assert.equal(ingotYield.mintedCoinsCents, 0)
  assert.equal(ingotYield.assembledCrystals, 0)
  assert.equal(ingotYield.ingotsDelta, ingotYield.smeltedIngots)
})
