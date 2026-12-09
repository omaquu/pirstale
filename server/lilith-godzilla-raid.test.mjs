import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { lilithCombat } from '../src/cards/lilithCombat.mjs'
import { godzillaCombat } from '../src/cards/godzillaCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

function makeEngine(allowPreviewBosses = true) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 9, 14))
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
  id: 'raid-hero-' + index,
  condition: freshCondition,
  maxHp: hp,
  startHp: hp,
  startUlt: 0,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

test('Lilith and Godzilla are official raid bosses configurable in Admin Panel rotation & manual selection', async () => {
  assert.equal(isRaidBoss('lilith'), true)
  assert.equal(isOfficialRaidBoss('lilith'), true)
  assert.equal(isRaidBoss('godzilla'), true)
  assert.equal(isOfficialRaidBoss('godzilla'), true)

  const engine = makeEngine(false)
  const admin = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(admin.status, 200)
  assert.ok(admin.body.bosses.some(boss => boss.id === 'lilith' && boss.name === 'Lilith'))
  assert.ok(admin.body.bosses.some(boss => boss.id === 'godzilla' && boss.name === 'Godzilla'))

  for (const bossId of ['lilith', 'godzilla']) {
    const pick = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('boss=1'),
      input: { bossId },
    })
    assert.equal(pick.status, 200)
    assert.equal(pick.body.round.bossId, bossId)
  }
})

test('Lilith executes all 5 moves: blood_petals, crimson_chains (Soul-Link shared dmg), blood_tornado (Fear+Blind NO stun), blood_blight (Crit -50%), claw_slash (L->R 2-hit)', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const { timeline } = resolveBattle(
    { bossId: 'lilith', bossName: 'Lilith', bossMaxHp: 60000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const petals = timeline.find(ev => ev.kind === 'lilith_move' && ev.lilithMove === 'blood_petals')
  const chains = timeline.find(ev => ev.kind === 'lilith_move' && ev.lilithMove === 'crimson_chains')
  const tornado = timeline.find(ev => ev.kind === 'lilith_move' && ev.lilithMove === 'blood_tornado')
  const blight = timeline.find(ev => ev.kind === 'lilith_move' && ev.lilithMove === 'blood_blight')
  const claw = timeline.find(ev => ev.kind === 'lilith_move' && ev.lilithMove === 'claw_slash')

  assert.ok(petals && petals.lilithTargets.length === 5, 'blood_petals must rain AoE on all 5 players')
  assert.ok(chains && chains.lilithTargets.length === 2, 'crimson_chains must link 2 targets')
  assert.ok(tornado && tornado.lilithTargets.length === 5, 'blood_tornado must hit all 5 players')
  assert.ok(blight && blight.lilithTargets.length === 5, 'blood_blight puddle must hit all 5 players')
  assert.ok(claw && claw.lilithTargets.length === 1, 'claw_slash must target 1 player')

  // Soul-Link: crimson_chains applies linked + subsequent hits mirror 50% damage via linkShared
  const chainHits = timeline.filter(
    ev => ev.kind === 'lilith_hit' && ev.lilithMove === 'crimson_chains'
      && ev.atMs === chains.atMs + lilithCombat.crimson_chains.impactMs && ev.linked,
  )
  assert.equal(chainHits.length, 2, 'crimson_chains must apply Soul-Link to 2 players')
  const sharedHits = timeline.filter(ev => ev.kind === 'lilith_hit' && ev.linkShared)
  assert.ok(sharedHits.length > 0, 'Soul-Link must mirror damage to the linked partner')

  // Blood Tornado: Fear + Blind (miss chance), NO stun
  const tornadoHits = timeline.filter(
    ev => ev.kind === 'lilith_hit' && ev.lilithMove === 'blood_tornado'
      && ev.atMs === tornado.atMs + lilithCombat.blood_tornado.impactMs,
  )
  assert.equal(tornadoHits.length, 5)
  assert.ok(tornadoHits.every(h => h.feared && h.blinded && !h.stunned), 'blood_tornado inflicts Fear + Blind and does NOT stun')

  // Blood Blight: Crit chance reduced (-50%)
  const blightHits = timeline.filter(
    ev => ev.kind === 'lilith_hit' && ev.lilithMove === 'blood_blight'
      && ev.atMs === blight.atMs + lilithCombat.blood_blight.impactMs && hCritCheck(ev),
  )
  assert.equal(blightHits.length, 5, 'blood_blight must apply critReduced debuff to all 5 players')

  // Claw Slash: 2 melee hits (Left 780ms -> Right 1240ms)
  const clawHits = timeline.filter(
    ev => ev.kind === 'lilith_hit' && ev.lilithMove === 'claw_slash'
      && (ev.atMs === claw.atMs + lilithCombat.claw_slash.impactTimesMs[0] || ev.atMs === claw.atMs + lilithCombat.claw_slash.impactTimesMs[1]),
  )
  assert.equal(clawHits.length, 2, 'claw_slash must deal 2 melee hits (Left -> Right)')
  assert.equal(lootFlightStart(10000, 10000, true, 'lilith'), 14350)
})

function hCritCheck(ev) {
  return Boolean(ev.critReduced)
}

test('Godzilla executes atomic_breath (4-target laser), kaiju_stomp (3-target Stun), building_throw (2 targets), and titan_roar (Less Damage -30% · 3k)', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const { timeline } = resolveBattle(
    { bossId: 'godzilla', bossName: 'Godzilla', bossMaxHp: 55000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const laser = timeline.find(ev => ev.kind === 'godzilla_move' && ev.godzillaMove === 'atomic_breath')
  const stomp = timeline.find(ev => ev.kind === 'godzilla_move' && ev.godzillaMove === 'kaiju_stomp')
  const bThrow = timeline.find(ev => ev.kind === 'godzilla_move' && ev.godzillaMove === 'building_throw')
  const roar = timeline.find(ev => ev.kind === 'godzilla_move' && ev.godzillaMove === 'titan_roar')
  assert.ok(laser && laser.godzillaTargets.length === 4, 'atomic_breath must sweep up to 4 targets')
  assert.ok(stomp && stomp.godzillaTargets.length === 3, 'kaiju_stomp must hit 3 adjacent targets')
  assert.ok(bThrow && bThrow.godzillaTargets.length === 2, 'building_throw must hurl skyscraper chunk at 2 targets')
  assert.ok(roar && roar.godzillaTargets.length === 5, 'titan_roar must hit all living players')

  const stompHits = timeline.filter(
    ev => ev.kind === 'godzilla_hit' && ev.godzillaMove === 'kaiju_stomp'
      && ev.atMs === stomp.atMs + godzillaCombat.kaiju_stomp.impactMs && ev.stunned,
  )
  assert.equal(stompHits.length, 3, 'kaiju_stomp must stun 3 targets per cast')
  const throwHits = timeline.filter(
    ev => ev.kind === 'godzilla_hit' && ev.godzillaMove === 'building_throw'
      && ev.atMs === bThrow.atMs + godzillaCombat.building_throw.impactMs,
  )
  assert.equal(throwHits.length, 2, 'building_throw must deal impact damage to 2 players')
  const roarHits = timeline.filter(
    ev => ev.kind === 'godzilla_hit' && ev.godzillaMove === 'titan_roar'
      && ev.atMs === roar.atMs + godzillaCombat.titan_roar.impactMs && ev.feared,
  )
  assert.equal(roarHits.length, 5, 'titan_roar must inflict Less Damage debuff on all 5 players per cast')
  assert.equal(godzillaCombat.titan_roar.fearRounds, 3)
  assert.equal(lootFlightStart(10000, 10000, true, 'godzilla'), 14450)
})

for (const bossId of ['lilith', 'godzilla']) {
  for (const count of [1, 5, 12]) {
    test(`${bossId} demo raid runs cleanly with ${count} player(s) and victory chest`, async () => {
      const engine = makeEngine(true)
      const res = await engine.handleRequest({
        method: 'POST',
        query: new URLSearchParams('demoRaid=1'),
        input: { bossId, count, outcome: count === 5 ? 'victory' : undefined },
      })
      assert.equal(res.status, 200)
      assert.equal(res.body.round.bossId, bossId)
      assert.equal(res.body.round.slots.length, count)
      if (count === 5) {
        assert.equal(res.body.round.winner, 'party')
        assert.ok(spiderGoldFlights({ ...res.body.round, phase: 'REWARD' }).length > 0)
      }
    })
  }
}
