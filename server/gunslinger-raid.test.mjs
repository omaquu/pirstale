import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { gunslingerCombat } from '../src/cards/gunslingerCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss, officialRaidBosses } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { rollRaidWeather, weatherPoolForBoss } from '../src/cards/raidWeather.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

function makeEngine(allowPreviewBosses = false) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 9, 12))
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
  id: 'west-hero-' + index,
  condition: freshCondition,
  maxHp: hp,
  startHp: hp,
  startUlt: 0,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

test('Billy the Kid is an official raid boss configurable in Admin Panel rotation & manual selection', async () => {
  assert.equal(isRaidBoss('gunslinger'), true)
  assert.equal(isOfficialRaidBoss('gunslinger'), true)
  assert.equal(Object.hasOwn(officialRaidBosses, 'gunslinger'), true)

  const engine = makeEngine(false)
  const admin = await engine.handleRequest({ method: 'GET', query: new URLSearchParams('admin=1') })
  assert.equal(admin.status, 200)
  assert.ok(admin.body.bosses.some(boss => boss.id === 'gunslinger' && boss.name === 'Billy the Kid'), 'Admin bosses list must include Billy the Kid')

  const manual = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('boss=1'),
    input: { bossId: 'gunslinger' },
  })
  assert.equal(manual.status, 200)
  assert.equal(manual.body.round.bossId, 'gunslinger')
  assert.equal(manual.body.round.bossName, 'Billy the Kid')
})

test('Billy the Kid combat executes 3-shot Quick Draw, 2-target 2-round Twin Stun, 5-round -30% Fear Stare Down, and all-target Dual Barrage Ult', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const slots = makeGroup(5, 4000)
  const { timeline } = resolveBattle(
    { bossId: 'gunslinger', bossName: 'Billy the Kid', bossMaxHp: 45000, slots },
    () => 1,
  )

  // 1) Quick Draw: fires 3 rapid shots across up to 3 distinct players at impactTimesMs [880, 1140, 1400]
  const qdMove = timeline.find(ev => ev.kind === 'gunslinger_move' && ev.gunslingerMove === 'quick_draw')
  assert.ok(qdMove, 'Expected quick_draw move')
  assert.equal(qdMove.gunslingerTargets.length, 3, 'quick_draw must target 3 distinct heroes')
  const qdHits = timeline.filter(
    ev => ev.kind === 'gunslinger_hit' && ev.gunslingerMove === 'quick_draw'
      && ev.atMs >= qdMove.atMs && ev.atMs <= qdMove.atMs + 2000,
  )
  assert.equal(qdHits.length, 3, 'Expected 3 rapid quick_draw shot hits')
  assert.deepEqual(
    qdHits.map(h => h.atMs - qdMove.atMs),
    gunslingerCombat.quick_draw.impactTimesMs,
    'Quick Draw shot timings must match [880, 1140, 1400]ms',
  )

  // 2) Twin Stun: fires BOTH revolvers simultaneously at 2 players -> DMG + 2-round STUN!
  const twinMove = timeline.find(ev => ev.kind === 'gunslinger_move' && ev.gunslingerMove === 'twin_stun')
  assert.ok(twinMove, 'Expected twin_stun move')
  assert.equal(twinMove.gunslingerTargets.length, 2, 'twin_stun must target 2 heroes')
  const twinHits = timeline.filter(
    ev => ev.kind === 'gunslinger_hit' && ev.gunslingerMove === 'twin_stun'
      && ev.atMs === twinMove.atMs + gunslingerCombat.twin_stun.impactMs,
  )
  assert.equal(twinHits.length, 2, 'Expected 2 simultaneous twin_stun hits')
  assert.ok(twinHits.every(h => h.damage > 0 && h.stunned === true && h.stunTurns === 2), 'Both twin_stun targets must receive 2-round stun')
  // Verify each stunned hero skips 2 consecutive turns via stun_skip!
  for (const tid of twinMove.gunslingerTargets) {
    const skips = timeline.filter(ev => ev.kind === 'stun_skip' && ev.slotId === tid && ev.atMs > twinMove.atMs)
    assert.ok(skips.length >= 2, `Expected stunned target ${tid} to skip 2 rounds, got ${skips.length}`)
    assert.equal(skips[0].stunTurnsLeft, 1, 'First stun_skip must leave 1 turn remaining')
    assert.equal(skips[1].stunTurnsLeft, 0, 'Second stun_skip must expire the 2-round stun')
  }

  // 3) Stare Down: applies Fear (-30% player damage) for the NEXT 5 FULL ROUNDS!
  const stareMove = timeline.find(ev => ev.kind === 'gunslinger_move' && ev.gunslingerMove === 'stare_down')
  assert.ok(stareMove, 'Expected stare_down move')
  const stareHits = timeline.filter(
    ev => ev.kind === 'gunslinger_hit' && ev.gunslingerMove === 'stare_down' && ev.atMs === stareMove.atMs + gunslingerCombat.stare_down.impactMs,
  )
  assert.equal(stareHits.length, 5, 'stare_down must affect all 5 living players')
  assert.ok(stareHits.every(h => h.feared === true), 'stare_down hits must carry feared: true')

  assert.equal(gunslingerCombat.stare_down.fearRounds, 5, 'Stare Down Fear debuff must last 5 full rounds')
  const attacksBeforeStare = timeline.filter(ev => ev.kind === 'attack' && ev.atMs < stareMove.atMs && !ev.missed)
  const actionsAfterStare = timeline.filter(
    ev => (ev.kind === 'attack' || ev.kind === 'ultimate') && ev.atMs > stareMove.atMs && !ev.missed,
  )
  const fearedActions = actionsAfterStare.filter(ev => ev.fearWeakened === true)
  // Every single player attack & ultimate across the subsequent rounds (up to 5 full rounds) is fear-weakened!
  assert.ok(actionsAfterStare.length >= 10, `Expected >=10 player actions after stare_down, got ${actionsAfterStare.length}`)
  assert.equal(fearedActions.length, actionsAfterStare.length, 'All subsequent player strikes/ultimates within 5 rounds must carry fearWeakened: true')
  const firstFearedAttack = actionsAfterStare.find(ev => ev.kind === 'attack' && ev.fearWeakened === true)
  assert.ok(firstFearedAttack, 'Expected fear-weakened player basic attack')
  assert.ok(
    firstFearedAttack.damage < attacksBeforeStare[0].damage,
    `Feared attack damage (${firstFearedAttack.damage}) must be ~30% lower than normal damage (${attacksBeforeStare[0].damage})`,
  )

  // 4) Dual Barrage Ultimate: shoots ALL 5 living players with AoE damage + knockdown!
  const ultMove = timeline.find(ev => ev.kind === 'gunslinger_move' && ev.gunslingerMove === 'dual_barrage')
  assert.ok(ultMove, 'Expected dual_barrage ultimate move')
  assert.equal(ultMove.gunslingerTargets.length, 5, 'dual_barrage must target all living players')
  const ultHits = timeline.filter(
    ev => ev.kind === 'gunslinger_hit' && ev.gunslingerMove === 'dual_barrage' && ev.atMs === ultMove.atMs + gunslingerCombat.dual_barrage.impactMs,
  )
  assert.equal(ultHits.length, 5)
  assert.ok(ultHits.every(h => h.damage > 0 && h.knockdown === true))
})

test('Gunslinger supports dual-option weather (sandstorm OR rain, never both at once)', () => {
  assert.deepEqual(weatherPoolForBoss('gunslinger'), ['sandstorm', 'rain'])
  const customWeather = {
    sandstorm: { chance: 0.30, bossDamageBonus: 0, missChance: 0.20, dropBonus: 0.30 },
    rain: { chance: 0.30, bossDamageBonus: 0.20, missChance: 0, dropBonus: 0.30 },
  }
  // Low roll picks sandstorm, mid roll picks rain, high roll stays clear — strictly ONE weather at a time!
  assert.equal(rollRaidWeather(() => 0.10, 'gunslinger', customWeather), 'sandstorm')
  assert.equal(rollRaidWeather(() => 0.30, 'gunslinger', customWeather), 'rain')
  assert.equal(rollRaidWeather(() => 0.85, 'gunslinger', customWeather), 'clear')
})

for (const count of [1, 5, 12]) {
  test(`Gunslinger raid runs cleanly with ${count} player(s) and syncs move/hit timeline`, async () => {
    const engine = makeEngine(true)
    const res = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('demoRaid=1'),
      input: { bossId: 'gunslinger', count, weather: count === 5 ? 'sandstorm' : count === 12 ? 'rain' : undefined },
    })
    assert.equal(res.status, 200)
    const { round } = res.body
    assert.equal(round.bossId, 'gunslinger')
    assert.equal(round.slots.length, count)
    if (count === 5) assert.equal(round.weather, 'sandstorm')
    if (count === 12) assert.equal(round.weather, 'rain')
    assert.ok(round.timeline.some(ev => ev.kind === 'gunslinger_move'), 'Timeline must contain gunslinger_move events')
    assert.ok(round.timeline.some(ev => ev.kind === 'gunslinger_hit'), 'Timeline must contain gunslinger_hit events')
  })
}

test('Gunslinger victory, reward chest timing, gold flight, and defeat outcomes work end-to-end', async () => {
  const engine = makeEngine(true)
  const victory = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'gunslinger', count: 5, outcome: 'victory' },
  })
  assert.equal(victory.status, 200)
  assert.equal(victory.body.round.winner, 'party')
  assert.ok(victory.body.round.timeline.some(ev => ev.kind === 'boss_down'))
  assert.equal(lootFlightStart(10000, 10000, true, 'gunslinger'), 14250)
  assert.ok(
    spiderGoldFlights({ ...victory.body.round, phase: 'REWARD' }).length > 0,
    'Reward round must produce gold coin flights from chest',
  )

  const defeatEngine = makeEngine(true)
  const defeat = await defeatEngine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('demoRaid=1'),
    input: { bossId: 'gunslinger', count: 5, outcome: 'defeat' },
  })
  assert.equal(defeat.status, 200)
  assert.equal(defeat.body.round.winner, 'boss')
})
