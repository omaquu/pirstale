import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { sandwormCombat } from '../src/cards/sandwormCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss, officialRaidBosses } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { addRainLoot, bossDamage, rollRaidWeather, weatherDescription } from '../src/cards/raidWeather.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

function makeEngine(allowPreviewBosses = false) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 8, 12))
  const profiles = new Map()
  return createWorkshopEngine({
    allowPreviewBosses,
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = structuredClone(next) },
      getProfile: async (key) => profiles.get(key),
      setProfile: async (key, value) => { profiles.set(key, structuredClone(value)) },
    },
  })
}

const makeGroup = (count, hp = 4000) => Array.from({ length: count }, (_, index) => ({
  id: 'worm-hero-' + index,
  condition: freshCondition,
  maxHp: hp,
  startHp: hp,
  startUlt: 0,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

test('Sandworm is an official raid boss configurable in Admin Panel rotation & manual selection', async () => {
  assert.equal(isRaidBoss('sandworm'), true)
  assert.equal(isOfficialRaidBoss('sandworm'), true)
  assert.equal(Object.hasOwn(officialRaidBosses, 'sandworm'), true)

  const engine = makeEngine(false)
  const admin = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(admin.status, 200)
  assert.ok(admin.body.bosses.some(boss => boss.id === 'sandworm'), 'Admin bosses list must include Hiekkamato')

  const manual = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('boss=1'),
    input: { bossId: 'sandworm' },
  })
  assert.equal(manual.status, 200)
  assert.equal(manual.body.round.bossId, 'sandworm')
})

test('Sandworm combat executes 3-wave burrow earthquake AoE, 4-target sky dive knockdown, and 3-rock spit barrage', (t) => {
  t.mock.method(Math, 'random', () => 0.25)
  const slots = makeGroup(6, 4000)
  const { timeline } = resolveBattle(
    { bossId: 'sandworm', bossName: 'Hiekkamato', bossMaxHp: 25000, slots },
    () => 1,
  )

  // 1) Burrow Quake: underground AoE hitting ALL 6 heroes across 3 separate seismic waves!
  const quakeMove = timeline.find(ev => ev.kind === 'sandworm_move' && ev.sandwormMove === 'burrow_quake')
  assert.ok(quakeMove, 'Expected burrow_quake move')
  assert.equal(quakeMove.sandwormTargets.length, 6, 'burrow_quake must target all living players')
  for (const offsetMs of sandwormCombat.burrow_quake.impactTimesMs) {
    const waveHits = timeline.filter(
      ev => ev.kind === 'sandworm_hit' && ev.sandwormMove === 'burrow_quake' && ev.atMs === quakeMove.atMs + offsetMs,
    )
    assert.equal(waveHits.length, 6, `Expected 6 AoE hits at earthquake wave +${offsetMs}ms`)
    assert.ok(waveHits.every(h => h.damage > 0))
  }

  // 2) Sky Dive: stretches tall and crashes onto up to 4 adjacent players with knockdown
  const diveMove = timeline.find(ev => ev.kind === 'sandworm_move' && ev.sandwormMove === 'sky_dive')
  assert.ok(diveMove, 'Expected sky_dive move')
  assert.equal(diveMove.sandwormTargets.length, 4, 'sky_dive must hit up to 4 adjacent players')
  const diveHits = timeline.filter(
    ev => ev.kind === 'sandworm_hit' && ev.sandwormMove === 'sky_dive' && ev.atMs === diveMove.atMs + sandwormCombat.sky_dive.impactMs,
  )
  assert.equal(diveHits.length, 4)
  assert.ok(diveHits.every(h => h.damage > 0 && h.knockdown === true))

  // 3) Rock Spit: spits 3 jagged rocks at 1 target hero across 3 rapid impact timestamps!
  const rockMove = timeline.find(ev => ev.kind === 'sandworm_move' && ev.sandwormMove === 'rock_spit')
  assert.ok(rockMove, 'Expected rock_spit move')
  assert.equal(rockMove.sandwormTargets.length, 1, 'rock_spit targets 1 hero')
  for (const offsetMs of sandwormCombat.rock_spit.impactTimesMs) {
    const rockHits = timeline.filter(
      ev => ev.kind === 'sandworm_hit' && ev.sandwormMove === 'rock_spit' && ev.atMs === rockMove.atMs + offsetMs,
    )
    assert.equal(rockHits.length, 1, `Expected 1 rock hit at +${offsetMs}ms`)
    assert.ok(rockHits[0].damage > 0)
  }
})

test('Boss attacks have a critical hit chance that boosts damage and marks critical: true', (t) => {
  const rng = t.mock.method(Math, 'random', () => 0.50)
  const normal = resolveBattle(
    { bossId: 'sandworm', bossName: 'Hiekkamato', bossMaxHp: 25000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const normalHit = normal.timeline.find(ev => ev.kind === 'sandworm_hit' && !ev.dodged)
  assert.ok(normalHit && !normalHit.critical, 'Non-crit hit should not be marked critical')

  rng.mock.mockImplementation(() => 0.08) // below 0.14 boss crit chance!
  const critBattle = resolveBattle(
    { bossId: 'sandworm', bossName: 'Hiekkamato', bossMaxHp: 25000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const critHit = critBattle.timeline.find(ev => ev.kind === 'sandworm_hit' && ev.critical === true)
  assert.ok(critHit, 'Expected boss hit to critically strike when roll < 0.14')
  assert.ok(critHit.damage > normalHit.damage, `Crit damage (${critHit.damage}) must exceed normal damage (${normalHit.damage})`)
})

test('Sandstorm environment effect causes player miss chance, +30% loot/gold bonus, and is configurable in Admin Sääilmiöt', async (t) => {
  assert.equal(rollRaidWeather(() => 0.15, 'sandworm'), 'sandstorm')
  assert.equal(rollRaidWeather(() => 0.35, 'sandworm'), 'clear')
  assert.equal(bossDamage(20, 'sandstorm'), 20, 'Default sandstorm does not buff boss damage')
  assert.equal(
    addRainLoot([{ id: 'd1', launchAtMs: 750, landAtMs: 1650 }], () => 0.25, 'sandstorm').length,
    2,
    'Sandstorm grants +30% extra drop bonus',
  )
  assert.match(weatherDescription('sandstorm'), /Hiekkamyrsky.*huti \+20 %.*saalista \+30 %/)

  const engine = makeEngine(false)
  const saveRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin_rules'),
    input: {
      bosses: {
        rotation: ['iki-turso', 'spider', 'kitt', 'sandworm'],
        weather: {
          rain: { chance: 0.45, bossDamageBonus: 0.25, missChance: 0.05, dropBonus: 0.40 },
          sandstorm: { chance: 0.50, bossDamageBonus: 0.10, missChance: 0.35, dropBonus: 0.30 },
        },
      },
      expectedRevision: 0,
    },
  })
  assert.equal(saveRes.status, 200)
  assert.equal(saveRes.body.rules.bosses.weather.rain.chance, 0.45)
  assert.equal(saveRes.body.rules.bosses.weather.sandstorm.chance, 0.50)
  assert.equal(saveRes.body.rules.bosses.weather.sandstorm.missChance, 0.35)
  assert.equal(saveRes.body.rules.bosses.weather.sandstorm.dropBonus, 0.30)

  t.mock.method(Math, 'random', () => 0.10)
  const battle = resolveBattle(
    { bossId: 'sandworm', bossName: 'Hiekkamato', bossMaxHp: 2000, slots: makeGroup(5, 4000), weather: 'sandstorm' },
    () => 6,
  )
  const stormMisses = battle.timeline.filter(ev => ev.kind === 'attack' && ev.weatherMiss === true && ev.missed === true)
  assert.ok(stormMisses.length >= 1, 'Sandstorm must cause players to miss strikes based on missChance')
})

for (const count of [1, 5, 12]) {
  test(`Sandworm raid runs cleanly with ${count} player(s) and syncs move/hit timeline`, async () => {
    const engine = makeEngine(true)
    const res = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('demoRaid=1'),
      input: { bossId: 'sandworm', count },
    })
    assert.equal(res.status, 200)
    const round = res.body.round
    assert.equal(round.bossId, 'sandworm')
    assert.equal(round.bossName, 'Hiekkamato')
    assert.equal(round.slots.length, count)
    assert.ok(round.timeline.length > 0)

    const moves = round.timeline.filter(ev => ev.kind === 'sandworm_move')
    const hits = round.timeline.filter(ev => ev.kind === 'sandworm_hit')
    assert.ok(moves.length >= 1)
    assert.ok(hits.length >= 1)
    for (const mv of moves) {
      const spec = sandwormCombat[mv.sandwormMove]
      const expectedOffsets = spec.impactTimesMs ?? [spec.impactMs]
      for (const offset of expectedOffsets) {
        const matchingHits = hits.filter(h => h.sandwormMove === mv.sandwormMove && h.atMs === mv.atMs + offset)
        assert.ok(matchingHits.length >= 1)
      }
    }
  })
}

test('Sandworm victory produces boss_down, crater-chest timing, loot drops, and gold flights', async () => {
  const engine = makeEngine(true)
  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'sandworm', count: 5, outcome: 'victory', weather: 'sandstorm' },
  })
  assert.equal(res.status, 200)
  const round = res.body.round
  assert.equal(round.weather, 'sandstorm')
  assert.equal(round.winner, 'party')
  assert.equal(round.bossHp, 0)
  assert.ok(round.timeline.some(ev => ev.kind === 'boss_down'))
  assert.ok(round.chestDrops.length > 0)

  const rewardRound = { ...round, phase: 'REWARD' }
  const gold = spiderGoldFlights(rewardRound)
  assert.ok(gold.length > 0)
  const start = lootFlightStart(10000, 10000, true, 'sandworm')
  assert.equal(start, 15200)
})

test('Sandworm defeat scenario produces boss victory and card_down events', async () => {
  const engine = makeEngine(true)
  const res = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'sandworm', count: 5, outcome: 'defeat' },
  })
  assert.equal(res.status, 200)
  const round = res.body.round
  assert.equal(round.winner, 'boss')
  assert.ok(round.bossHp > 0)
  assert.ok(round.timeline.some(ev => ev.kind === 'card_down'))
})
