import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { kittCombat } from '../src/cards/kittCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss, officialRaidBosses } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

const testHero = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
const testDraft = { ...starterDraft, hero: testHero }

function makeEngine(allowPreviewBosses = false) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 8, 12))
  const profiles = new Map()
  return createWorkshopEngine({
    allowPreviewBosses,
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = structuredClone(next) },
      getProfile: async (key) => profiles.get(key) ?? {
        active: testHero.id,
        heroes: [{ hero: testHero, draft: testDraft, condition: { ...freshCondition } }],
      },
      setProfile: async (key, value) => { profiles.set(key, structuredClone(value)) },
    },
  })
}

const makeGroup = (count, hp = 4000) => Array.from({ length: count }, (_, index) => ({
  id: 'kitt-hero-' + index,
  condition: freshCondition,
  maxHp: hp,
  startHp: hp,
  startUlt: 0,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

test('K.I.T.T. is an official raid boss configurable in Admin Panel rotation & manual selection', async () => {
  assert.equal(isRaidBoss('kitt'), true)
  assert.equal(isOfficialRaidBoss('kitt'), true)
  assert.equal(Object.hasOwn(officialRaidBosses, 'kitt'), true)

  const engine = makeEngine(false)
  const admin = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(admin.status, 200)
  assert.ok(admin.body.bosses.some(boss => boss.id === 'kitt'), 'Admin bosses list must include K.I.T.T.')

  const saveRules = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin_rules'),
    input: {
      bosses: {
        rotation: ['kitt', 'spider'],
        balance: { kitt: { damageMultiplier: 1.15, durabilityMultiplier: 1.0, hpMultiplier: 1.25 } },
      },
      expectedRevision: 0,
    },
  })
  assert.equal(saveRules.status, 200)
  assert.deepEqual(saveRules.body.rules.bosses.rotation, ['kitt', 'spider'])

  const manual = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('boss=1'),
    input: { bossId: 'kitt' },
  })
  assert.equal(manual.status, 200)
  assert.equal(manual.body.round.bossId, 'kitt')
})

test('K.I.T.T. combat applies 2-target ram, 3-target 30% blind smoke, -15% EMP round debuff, and all-player donut AoE', (t) => {
  // Deterministic mock: random = 0.20 (< 0.30 blind miss threshold so blinded heroes miss!)
  t.mock.method(Math, 'random', () => 0.20)
  const slots = makeGroup(5, 4000)
  const { timeline } = resolveBattle(
    { bossId: 'kitt', bossName: 'K.I.T.T.', bossMaxHp: 25000, slots },
    () => 1, // boss starts first so boss acts before players each turn
  )

  // 1) Ram Charge hits 2 adjacent heroes with damage
  const ramMove = timeline.find(ev => ev.kind === 'kitt_move' && ev.kittMove === 'ram_charge')
  assert.ok(ramMove, 'Expected ram_charge move')
  assert.equal(ramMove.kittTargets.length, 2, 'ram_charge must target 2 heroes')
  const ramHits = timeline.filter(ev => ev.kind === 'kitt_hit' && ev.kittMove === 'ram_charge' && ev.atMs === ramMove.atMs + kittCombat.ram_charge.impactMs)
  assert.equal(ramHits.length, 2, 'ram_charge must emit 2 kitt_hit events')
  assert.ok(ramHits.every(h => h.damage > 0), 'Both ram_charge targets must take damage')

  // 2) Drone Smoke Bomb blinds up to 3 heroes -> 30% blind miss triggers with random=0.20
  const smokeMove = timeline.find(ev => ev.kind === 'kitt_move' && ev.kittMove === 'drone_smoke')
  assert.ok(smokeMove, 'Expected drone_smoke move')
  assert.equal(smokeMove.kittTargets.length, 3, 'drone_smoke must target 3 heroes')
  const smokeHits = timeline.filter(ev => ev.kind === 'kitt_hit' && ev.kittMove === 'drone_smoke' && ev.atMs === smokeMove.atMs + kittCombat.drone_smoke.impactMs)
  assert.equal(smokeHits.length, 3)
  assert.ok(smokeHits.every(h => h.blinded === true), 'All 3 smoke targets must receive blinded debuff')
  const blindMisses = timeline.filter(ev => ev.kind === 'attack' && ev.blindMiss === true && ev.missed === true)
  assert.ok(blindMisses.length >= 1, 'Blinded heroes must miss when roll < 0.30')

  // 3) EMP Neon Pulse weakens ALL players by 15% for the entire next player round
  const empMove = timeline.find(ev => ev.kind === 'kitt_move' && ev.kittMove === 'emp_pulse')
  assert.ok(empMove, 'Expected emp_pulse move')
  assert.equal(empMove.kittTargets.length, 5)
  const empAttacks = timeline.filter(ev => (ev.kind === 'attack' || ev.kind === 'ultimate') && ev.empWeakened === true)
  const normalAttacks = timeline.filter(ev => ev.kind === 'attack' && !ev.empWeakened && !ev.missed)
  assert.ok(empAttacks.length >= 1, 'Expected EMP-weakened player attacks after emp_pulse')
  assert.ok(normalAttacks.length >= 1, 'Expected normal unweakened attacks on non-EMP rounds')
  assert.ok(empAttacks[0].damage < normalAttacks[0].damage, 'EMP-weakened damage must be 15% lower than normal damage')

  // 4) Burnout Donut Sweep hits ALL living players with AoE damage
  const donutMove = timeline.find(ev => ev.kind === 'kitt_move' && ev.kittMove === 'donut_sweep')
  assert.ok(donutMove, 'Expected donut_sweep move')
  assert.equal(donutMove.kittTargets.length, 5, 'donut_sweep must target all living players')
  const donutHits = timeline.filter(ev => ev.kind === 'kitt_hit' && ev.kittMove === 'donut_sweep' && ev.atMs === donutMove.atMs + kittCombat.donut_sweep.impactMs)
  assert.equal(donutHits.length, 5, 'donut_sweep must deal AoE hits to all 5 living players')
  assert.ok(donutHits.every(h => h.damage > 0))
})

for (const count of [1, 5, 12]) {
  test(`K.I.T.T. raid runs cleanly with ${count} player(s) and syncs move/hit timeline`, async () => {
    const engine = makeEngine(true)
    const res = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('demoRaid=1'),
      input: { bossId: 'kitt', count },
    })
    assert.equal(res.status, 200)
    const round = res.body.round
    assert.equal(round.bossId, 'kitt')
    assert.equal(round.bossName, 'K.I.T.T.')
    assert.equal(round.slots.length, count)
    assert.ok(round.timeline.length > 0)

    const moves = round.timeline.filter(ev => ev.kind === 'kitt_move')
    const hits = round.timeline.filter(ev => ev.kind === 'kitt_hit')
    assert.ok(moves.length >= 1)
    assert.ok(hits.length >= 1)
    for (const mv of moves) {
      const expectedImpact = mv.atMs + kittCombat[mv.kittMove].impactMs
      const matchingHits = hits.filter(h => h.kittMove === mv.kittMove && h.atMs === expectedImpact)
      assert.ok(matchingHits.length >= 1)
    }
  })
}

test('K.I.T.T. victory produces boss_down, hood-chest timing, loot drops, and gold flights', async () => {
  const engine = makeEngine(true)
  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'kitt', count: 5, outcome: 'victory' },
  })
  assert.equal(res.status, 200)
  const round = res.body.round
  assert.equal(round.winner, 'party')
  assert.equal(round.bossHp, 0)
  assert.ok(round.timeline.some(ev => ev.kind === 'boss_down'))
  assert.ok(round.chestDrops.length > 0)

  const rewardRound = { ...round, phase: 'REWARD' }
  const gold = spiderGoldFlights(rewardRound)
  assert.ok(gold.length > 0)
  const start = lootFlightStart(10000, 10000, true, 'kitt')
  assert.equal(start, 13220)
})

test('K.I.T.T. defeat scenario produces boss victory and card_down events', async () => {
  const engine = makeEngine(true)
  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'kitt', count: 5, outcome: 'defeat' },
  })
  assert.equal(res.status, 200)
  const round = res.body.round
  assert.equal(round.winner, 'boss')
  assert.ok(round.bossHp > 0)
  assert.ok(round.timeline.some(ev => ev.kind === 'card_down'))
})

test('Admin open_raid opens a 1-12p recruitment lobby, dynamically scales HP, and supports custom drop rates, gold & season packs', async (t) => {
  const engine = makeEngine(false)
  const rulesRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin_rules'),
    input: {
      bosses: {
        rotation: ['kitt', 'spider', 'iki-turso'],
        balance: { kitt: { damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 } },
        rewards: { kitt: { equipDropMult: 0, heroDropMult: 3, rarityBonus: 35, goldReward: 3 } },
        seasonPacks: ['usvavala'],
      },
      expectedRevision: 0,
    },
  })
  assert.equal(rulesRes.status, 200)
  assert.equal(rulesRes.body.rules.bosses.rewards.kitt.goldReward, 3)
  assert.deepEqual(rulesRes.body.rules.bosses.seasonPacks, ['usvavala'])

  // Open a real recruitment lobby (PLAY_CARD) waiting for players to join
  const openRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin=1'),
    input: { action: 'open_raid', bossId: 'kitt' },
  })
  assert.equal(openRes.status, 200)
  assert.equal(openRes.body.round.phase, 'PLAY_CARD')
  assert.equal(openRes.body.round.bossId, 'kitt')
  assert.equal(openRes.body.round.slots.length, 0)

  // Join 1st player -> boss HP updates for 1 player
  const p1 = crypto.randomUUID()
  const join1 = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('join=1'),
    input: { ...testDraft, profile: p1, player: 'Sankari 1' },
  })
  assert.equal(join1.status, 200)
  const hp1 = join1.body.round.bossMaxHp

  // Join 11 more players (total 12) -> boss HP scales up significantly
  let hp5 = 0
  let hp12 = 0
  for (let i = 2; i <= 12; i++) {
    const res = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('join=1'),
      input: { ...testDraft, profile: crypto.randomUUID(), player: `Sankari ${i}` },
    })
    assert.equal(res.status, 200)
    if (i === 5) hp5 = res.body.round.bossMaxHp
    if (i === 12) hp12 = res.body.round.bossMaxHp
  }
  assert.ok(hp5 > hp1, `Expected 5p HP (${hp5}) > 1p HP (${hp1})`)
  assert.ok(hp12 > hp5 * 3, `Expected 12p HP (${hp12}) to be progressively tougher (>3x 5p HP ${hp5})`)

  // Admin can start battle immediately once players joined
  t.mock.method(Math, 'random', () => 0.15)
  const startRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin=1'),
    input: { action: 'start_battle' },
  })
  assert.equal(startRes.status, 200)
  assert.equal(startRes.body.round.phase, 'REVEAL_AND_BATTLE')

  // Verify 12p boss extra attacks trigger at 12p (with random=0.15 < 0.50) vs 0 extra attacks at 1p
  const soloBattle = resolveBattle({ bossId: 'kitt', bossName: 'K.I.T.T.', bossMaxHp: 25000, slots: makeGroup(1, 5000) }, () => 1)
  const fullBattle = resolveBattle({
    bossId: 'kitt',
    bossName: 'K.I.T.T.',
    bossMaxHp: 25000,
    slots: makeGroup(12, 5000),
    bossRewards: { equipDropMult: 0, heroDropMult: 3, rarityBonus: 35, goldReward: 3 },
    seasonPacks: ['usvavala'],
  }, () => 1)
  const soloBossMoves = soloBattle.timeline.filter(ev => ev.kind === 'kitt_move').length
  const fullBossMoves = fullBattle.timeline.filter(ev => ev.kind === 'kitt_move').length
  assert.ok(fullBossMoves > soloBossMoves, `Expected 12p extra boss attacks (${fullBossMoves}) > 1p (${soloBossMoves})`)

  // Verify custom goldReward (3 coins) & seasonPacks (['usvavala'] only!) on victory
  const winBattle = resolveBattle({
    bossId: 'kitt',
    bossName: 'K.I.T.T.',
    bossMaxHp: 10,
    slots: makeGroup(5, 5000),
    bossRewards: { equipDropMult: 0, heroDropMult: 3, rarityBonus: 35, goldReward: 3 },
    seasonPacks: ['usvavala'],
  }, () => 6)
  assert.equal(winBattle.winner, 'party')
  const totalGold = winBattle.combatReport.reduce((sum, entry) => sum + (entry.goldWon ?? 0), 0)
  assert.ok(Math.abs(totalGold - 3) < 0.05, `Expected ~3 gold total payout, got ${totalGold}`)
  assert.ok(winBattle.chestDrops.length > 0, 'Expected hero pack drops from seasonPacks')
  assert.ok(winBattle.chestDrops.every(d => d.packId === 'usvavala'), 'Only selected season pack (usvavala) may drop')
})

test('Seasons keep separate rotations, per-boss baseHp/extraAttackMax & packs, and queueNext sets the next scheduled boss', async (t) => {
  const startMs = Date.UTC(2026, 11, 8, 12, 0, 0)
  t.mock.method(Date, 'now', () => startMs)
  const engine = makeEngine(false)

  // Save Season 1 and Season 2 with distinct bosses, baseHp, extraAttackMax, and packs, activating Season 2
  const saveRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin_rules'),
    input: {
      bosses: {
        activeSeason: 'season-2',
        seasons: [
          {
            id: 'season-1',
            name: 'Season 1',
            rotation: ['iki-turso', 'spider', 'kitt'],
            balance: { kitt: { damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 } },
            rewards: { kitt: { baseHp: 680, extraAttackMax: 0.5, equipDropMult: 1.42, heroDropMult: 1.4, rarityBonus: 22, goldReward: 1 } },
            seasonPacks: ['equipment', 'usvavala'],
          },
          {
            id: 'season-2',
            name: 'Season 2',
            rotation: ['kitt'],
            balance: { kitt: { damageMultiplier: 1.25, durabilityMultiplier: 1, hpMultiplier: 1 } },
            rewards: { kitt: { baseHp: 900, extraAttackMax: 0.75, equipDropMult: 2, heroDropMult: 2, rarityBonus: 30, goldReward: 2 } },
            seasonPacks: ['weapons', 'equipment'],
          },
        ],
      },
      expectedRevision: 0,
    },
  })
  assert.equal(saveRes.status, 200)
  assert.equal(saveRes.body.rules.bosses.activeSeason, 'season-2')
  assert.deepEqual(saveRes.body.rules.bosses.rotation, ['kitt'])
  assert.equal(saveRes.body.rules.bosses.rewards.kitt.baseHp, 900)
  assert.equal(saveRes.body.rules.bosses.rewards.kitt.extraAttackMax, 0.75)
  assert.deepEqual(saveRes.body.rules.bosses.seasonPacks, ['weapons', 'equipment'])

  // Queue Varjolukki as next boss -> publicTableState.nextBoss.bossId reports 'spider' & next hour spawns 'spider'!
  const queueRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('boss=1'),
    input: { bossId: 'spider', queueNext: true },
  })
  assert.equal(queueRes.status, 200)
  assert.equal(queueRes.body.nextBoss.bossId, 'spider')
  assert.ok(queueRes.body.nextBoss.arrivesAt > startMs)

  // Advance to next boss hour -> queued spider spawns first!
  const nextHourState = await engine.reconcile(startMs + 60 * 60 * 1000)
  assert.equal(nextHourState.round.bossId, 'spider')
})