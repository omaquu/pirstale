import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { muumipappaCombat } from '../src/cards/muumipappaCombat.mjs'
import { wowPlayerCombat } from '../src/cards/wowPlayerCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

function makeEngine(allowPreviewBosses = true) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 11, 21))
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

test('Muumipappa and WoW-pelaaja are official raid bosses configurable in Admin Panel', async () => {
  assert.equal(isRaidBoss('muumipappa'), true)
  assert.equal(isOfficialRaidBoss('muumipappa'), true)
  assert.equal(isRaidBoss('wow-player'), true)
  assert.equal(isOfficialRaidBoss('wow-player'), true)

  const engine = makeEngine(false)
  const admin = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(admin.status, 200)
  assert.ok(admin.body.bosses.some(boss => boss.id === 'muumipappa' && boss.name === 'Muumipappa'))
  assert.ok(admin.body.bosses.some(boss => boss.id === 'wow-player' && boss.name === 'WoW-pelaaja'))

  for (const bossId of ['muumipappa', 'wow-player']) {
    const pick = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('boss=1'),
      input: { bossId },
    })
    assert.equal(pick.status, 200)
    assert.equal(pick.body.round.bossId, bossId)
  }
})

test('Muumipappa executes shotgun_blast (3 targets), groke_freeze (AoE + Frozen), pipe_smoke (3-target Blind), and double_barrel (2-target Stun)', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const { timeline } = resolveBattle(
    { bossId: 'muumipappa', bossName: 'Muumipappa', bossMaxHp: 60000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const shotgun = timeline.find(ev => ev.kind === 'muumipappa_move' && ev.muumipappaMove === 'shotgun_blast')
  const groke = timeline.find(ev => ev.kind === 'muumipappa_move' && ev.muumipappaMove === 'groke_freeze')
  const smoke = timeline.find(ev => ev.kind === 'muumipappa_move' && ev.muumipappaMove === 'pipe_smoke')
  const doubleB = timeline.find(ev => ev.kind === 'muumipappa_move' && ev.muumipappaMove === 'double_barrel')

  assert.ok(shotgun && shotgun.muumipappaTargets.length === 3, 'shotgun_blast must hit 3 players')
  assert.ok(groke && groke.muumipappaTargets.length === 5, 'groke_freeze must sweep all 5 players')
  assert.ok(smoke && smoke.muumipappaTargets.length === 3, 'pipe_smoke must blind 3 players')
  assert.ok(doubleB && doubleB.muumipappaTargets.length === 2, 'double_barrel must target 2 players')

  const grokeHits = timeline.filter(
    ev => ev.kind === 'muumipappa_hit' && ev.muumipappaMove === 'groke_freeze'
      && ev.atMs === groke.atMs + muumipappaCombat.groke_freeze.impactMs,
  )
  assert.equal(grokeHits.length, 5)
  assert.ok(grokeHits.every(h => h.frozen), 'groke_freeze must freeze all living players')

  const smokeHits = timeline.filter(
    ev => ev.kind === 'muumipappa_hit' && ev.muumipappaMove === 'pipe_smoke'
      && ev.atMs === smoke.atMs + muumipappaCombat.pipe_smoke.impactMs,
  )
  assert.equal(smokeHits.length, 3)
  assert.ok(smokeHits.every(h => h.blinded), 'pipe_smoke must blind 3 players')

  const doubleFinalHits = timeline.filter(
    ev => ev.kind === 'muumipappa_hit' && ev.muumipappaMove === 'double_barrel'
      && ev.atMs === doubleB.atMs + muumipappaCombat.double_barrel.impactTimesMs[1],
  )
  assert.equal(doubleFinalHits.length, 2)
  assert.ok(doubleFinalHits.every(h => h.stunned), 'double_barrel must stun 2 players')
  assert.equal(lootFlightStart(10000, 10000, true, 'muumipappa'), 13850)
})

test('WoW-pelaaja executes keyboard_smash (3-target Stun), energy_spill (AoE Fear), mic_rage (AoE Fear+Blind), and hot_pocket (2-target Burn)', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const { timeline } = resolveBattle(
    { bossId: 'wow-player', bossName: 'WoW-pelaaja', bossMaxHp: 60000, slots: makeGroup(5, 4000) },
    () => 1,
  )
  const kb = timeline.find(ev => ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'keyboard_smash')
  const spill = timeline.find(ev => ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'energy_spill')
  const mic = timeline.find(ev => ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'mic_rage')
  const pizza = timeline.find(ev => ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'hot_pocket')

  assert.ok(kb && kb.wowPlayerTargets.length === 3, 'keyboard_smash must hit 3 players')
  assert.ok(spill && spill.wowPlayerTargets.length === 5, 'energy_spill must hit all 5 players')
  assert.ok(mic && mic.wowPlayerTargets.length === 5, 'mic_rage must hit all 5 players')
  assert.ok(pizza && pizza.wowPlayerTargets.length === 2, 'hot_pocket must hit 2 players')

  const kbHits = timeline.filter(
    ev => ev.kind === 'wow_player_hit' && ev.wowPlayerMove === 'keyboard_smash'
      && ev.atMs === kb.atMs + wowPlayerCombat.keyboard_smash.impactMs,
  )
  assert.equal(kbHits.length, 3)
  assert.ok(kbHits.every(h => h.stunned), 'keyboard_smash must stun 3 players')

  const micHits = timeline.filter(
    ev => ev.kind === 'wow_player_hit' && ev.wowPlayerMove === 'mic_rage'
      && ev.atMs === mic.atMs + wowPlayerCombat.mic_rage.impactMs,
  )
  assert.equal(micHits.length, 5)
  assert.ok(micHits.every(h => h.feared && h.blinded), 'mic_rage must inflict fear and blindness')

  const pizzaFinalHits = timeline.filter(
    ev => ev.kind === 'wow_player_hit' && ev.wowPlayerMove === 'hot_pocket'
      && ev.atMs === pizza.atMs + wowPlayerCombat.hot_pocket.impactTimesMs[1],
  )
  assert.equal(pizzaFinalHits.length, 2)
  assert.ok(pizzaFinalHits.every(h => h.burning), 'hot_pocket must ignite 2 players')
  const openEnd = 14000
  const flight = lootFlightStart(10000, 10000, true, 'wow-player')
  assert.equal(flight, openEnd)
  const [first] = spiderGoldFlights({ bossId: 'wow-player', phase: 'REWARD', winner: 'party', combatReport: [{ slotId: 'p1', goldWon: 1 }] })
  assert.ok(flight + first.launchAtMs > openEnd)
  assert.equal(lootFlightStart(15500, 10000, true, 'wow-player'), 15500)
})

test('Muumipappa and WoW-pelaaja practice raids run cleanly for 1, 5, and 12 players with victory rewards and defeat', async () => {
  for (const bossId of ['muumipappa', 'wow-player']) {
    for (const count of [1, 5, 12]) {
      const engine = makeEngine(true)
      const res = await engine.handleRequest({
        method: 'POST',
        query: new URLSearchParams('demoRaid=1'),
        input: { bossId, count, outcome: 'victory' },
      })
      assert.equal(res.status, 200)
      assert.equal(res.body.round.bossId, bossId)
      assert.equal(res.body.round.slots.length, count)
      assert.equal(res.body.round.winner, 'party')
      assert.ok(spiderGoldFlights({ ...res.body.round, phase: 'REWARD' }).length >= 1)
    }
    const loseEngine = makeEngine(true)
    const defeat = await loseEngine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('demoRaid=1'),
      input: { bossId, count: 5, outcome: 'defeat' },
    })
    assert.equal(defeat.status, 200)
    assert.equal(defeat.body.round.winner, 'boss')
  }
})
