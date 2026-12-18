import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { MIMIC_DISGUISE_HP_FLOOR, mimicCombat, mimicDeath, mimicPowerPerSteal, mimicRotation } from '../src/cards/mimicCombat.mjs'
import { isOfficialRaidBoss, isRaidBoss } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { createWorkshopEngine, makeInitialTableState, resolveBattle } from './workshop-core.mjs'

function makeEngine(allowPreviewBosses = true) {
  let table = makeInitialTableState(Date.UTC(2026, 11, 11, 14))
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

const makeGroup = (count, hp = 4000, hero = starterHero, startUlt = 0) => Array.from({ length: count }, (_, index) => ({
  id: 'mimic-hero-' + index,
  condition: freshCondition,
  maxHp: hp,
  startHp: hp,
  startUlt,
  draft: { ...starterDraft, hero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

const mimicRound = (slots, bossMaxHp = 60000) => ({ bossId: 'mimic', bossName: 'Mimic', bossMaxHp, slots })

test('Mimic is selectable in a live rotation', () => {
  assert.equal(isRaidBoss('mimic'), true)
  assert.equal(isOfficialRaidBoss('mimic'), true)
})

test('Mimic always loses the initiative, even on a boss roll', () => {
  for (const roll of [1, 2, 3, 4, 5, 6]) {
    const { timeline } = resolveBattle(mimicRound(makeGroup(3)), () => roll)
    const initiative = timeline.find(ev => ev.kind === 'initiative')
    assert.equal(initiative.startingSide, 'party')
    assert.ok(initiative.roll >= 4)
  }
})

test('Disguise round: every hero strikes and every spin loses, then the reveal mirrors each hit back', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const slots = makeGroup(5)
  const { timeline } = resolveBattle(mimicRound(slots), () => 1)
  const reveal = timeline.find(ev => ev.kind === 'mimic_reveal')
  assert.ok(reveal, 'the Mimic must reveal itself')

  const spins = timeline.filter(ev => ev.kind === 'jackpot_spin')
  const results = timeline.filter(ev => ev.kind === 'jackpot_result')
  assert.equal(spins.length, 5)
  assert.ok(results.every(ev => ev.jackpotPrize === 'loss' && ev.atMs < reveal.atMs), 'nobody wins anything in the disguise')
  assert.equal(new Set(spins.map(ev => ev.slotId)).size, 5, 'each hero spins once')
  assert.ok(!timeline.some(ev => ev.kind === 'jackpot_spin' && ev.atMs > reveal.atMs))

  const firstHits = new Map(timeline.filter(ev => ev.kind === 'attack' && ev.atMs < reveal.atMs).map(ev => [ev.slotId, ev.damage]))
  assert.equal(firstHits.size, 5)
  const mirrorMove = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'mirror')
  assert.equal(mirrorMove.atMs, reveal.atMs + mimicCombat.reveal.durationMs)
  const mirrorHits = timeline.filter(ev => ev.kind === 'mimic_hit' && ev.mimicMove === 'mirror')
  assert.equal(mirrorHits.length, 5)
  for (const hit of mirrorHits) {
    assert.equal(hit.mirrored, firstHits.get(hit.targetId), 'the mirror returns exactly the hero\'s own hit')
    assert.equal(hit.damage + hit.shieldBlocked, hit.mirrored)
  }
  // No boss move happens before the mirror.
  assert.ok(!timeline.some(ev => ev.kind === 'mimic_move' && ev.mimicMove !== 'mirror' && ev.atMs < mirrorMove.atMs))
})

test('The disguise round cannot kill the Mimic before it reveals itself', (t) => {
  t.mock.method(Math, 'random', () => 0.01)
  const bossMaxHp = 60
  const { timeline } = resolveBattle(mimicRound(makeGroup(12), bossMaxHp), () => 6)
  const reveal = timeline.find(ev => ev.kind === 'mimic_reveal')
  assert.ok(reveal)
  assert.equal(reveal.bossHp, Math.ceil(bossMaxHp * MIMIC_DISGUISE_HP_FLOOR))
  const down = timeline.find(ev => ev.kind === 'boss_down')
  assert.ok(!down || down.atMs > reveal.atMs)
})

test('After the reveal the Mimic rotates its own moves with stun, poison and blind', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const { timeline } = resolveBattle(mimicRound(makeGroup(5, 9000), 90000), () => 1)
  const moves = timeline.filter(ev => ev.kind === 'mimic_move' && ev.mimicMove !== 'mirror').map(ev => ev.mimicMove)
  assert.deepEqual(moves.slice(0, 4), mimicRotation)
  const lash = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'tongue_lash')
  const chomp = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'chomp')
  const spit = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'coin_spit')
  const storm = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'reel_storm')
  assert.equal(lash.mimicTargets.length, 1)
  assert.equal(chomp.mimicTargets.length, 2)
  assert.equal(spit.mimicTargets.length, 3)
  assert.equal(storm.mimicTargets.length, 5)
  assert.ok(timeline.some(ev => ev.kind === 'mimic_hit' && ev.mimicMove === 'tongue_lash' && ev.stunned
    && ev.atMs === lash.atMs + mimicCombat.tongue_lash.impactMs))
  assert.ok(timeline.some(ev => ev.kind === 'mimic_hit' && ev.mimicMove === 'chomp' && ev.poisoned))
  assert.equal(
    timeline.filter(ev => ev.kind === 'mimic_hit' && ev.mimicMove === 'reel_storm' && ev.blinded
      && ev.atMs === storm.atMs + mimicCombat.reel_storm.impactMs).length,
    5,
  )
})

test('Reel storm blindness makes a blinded hero lose the turn on a coin flip', (t) => {
  let roll = 0.45
  t.mock.method(Math, 'random', () => roll)
  const { timeline } = resolveBattle(mimicRound(makeGroup(5, 9000), 90000), () => 1)
  const storm = timeline.find(ev => ev.kind === 'mimic_move' && ev.mimicMove === 'reel_storm')
  const lost = timeline.filter(ev => ev.kind === 'stun_skip' && ev.blinded && ev.atMs > storm.atMs)
  assert.ok(lost.length >= 5, 'with a roll under 50 % every blinded hero loses the next turn')
  assert.equal(mimicCombat.reel_storm.loseTurnChance, 0.5)

  roll = 0.55
  const lucky = resolveBattle(mimicRound(makeGroup(5, 9000), 90000), () => 1).timeline
  assert.ok(!lucky.some(ev => ev.kind === 'stun_skip' && ev.blinded), 'with a roll over 50 % nobody loses a turn')
})

test('Buff ultimates are stolen: the Mimic heals and grows stronger, the party gets the debuffs', (t) => {
  t.mock.method(Math, 'random', () => 0.45)
  const lyra = { ...starterHero, name: 'Lyra', tier: 4 }
  const { timeline } = resolveBattle(mimicRound(makeGroup(3, 9000, lyra, 100), 90000), () => 1)
  const steals = timeline.filter(ev => ev.kind === 'mimic_steal')
  assert.ok(steals.length > 0, 'a buff ultimate must be stolen')
  assert.ok(!timeline.some(ev => ev.kind === 'buff_ultimate'), 'the party never gets the buff against the Mimic')
  const first = steals[0]
  assert.equal(first.mimicPower, 1 + mimicPowerPerSteal)
  assert.equal(first.feared, true, '+attack buff becomes the party\'s damage debuff')
  assert.equal(first.critReduced, true, '+crit buff becomes the party\'s crit debuff')
  const later = timeline.find(ev => ev.kind === 'mimic_move' && ev.atMs > first.atMs)
  assert.ok(later.mimicPower > 1)
})

test('Mimic death: rewards leave the mouth when it spits them out', () => {
  assert.equal(lootFlightStart(10000, 10000, true, 'mimic'), 10000 + mimicDeath.lootFlight * 1000)
})

for (const count of [1, 5, 12]) {
  test(`Mimic demo raid runs cleanly with ${count} player(s)`, async () => {
    const engine = makeEngine(true)
    const res = await engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams('demoRaid=1'),
      input: { bossId: 'mimic', count, outcome: count === 5 ? 'victory' : count === 12 ? 'defeat' : undefined },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.round.bossId, 'mimic')
    assert.equal(res.body.round.slots.length, count)
    assert.ok(res.body.round.timeline.some(ev => ev.kind === 'mimic_reveal'))
    if (count === 5) {
      assert.equal(res.body.round.winner, 'party')
      assert.ok(spiderGoldFlights({ ...res.body.round, phase: 'REWARD' }).length > 0)
    }
    if (count === 12) assert.equal(res.body.round.winner, 'boss')
  })
}

test('Mimic arrival announcement is disguised identically as Onnenpotti and never leaks Mimic', async () => {
  const notices = []
  let table = makeInitialTableState(Date.UTC(2026, 11, 11, 14))
  const profiles = new Map()
  const engine = createWorkshopEngine({
    allowPreviewBosses: true,
    onRaidNotice: (text) => notices.push(text),
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = structuredClone(next) },
      getProfile: async (key) => profiles.get(key),
      setProfile: async (key, value) => { profiles.set(key, structuredClone(value)) },
    },
  })
  const mimicRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin=1'),
    input: { action: 'open_raid', bossId: 'mimic' },
  })
  assert.equal(mimicRes.status, 200)
  const mimicNotice = notices.at(-1)
  assert.ok(mimicNotice && mimicNotice.includes('ONNENPOTTI'), 'Mimic arrival must announce Onnenpotti')
  assert.ok(!/mimic/i.test(mimicNotice), 'Mimic arrival must never reveal the word Mimic')

  const jackpotRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('admin=1'),
    input: { action: 'open_raid', bossId: 'jackpot' },
  })
  assert.equal(jackpotRes.status, 200)
  const jackpotNotice = notices.at(-1)
  assert.equal(mimicNotice.replace(/\d+s/, 'Xs'), jackpotNotice.replace(/\d+s/, 'Xs'), 'Mimic and Onnenpotti arrival notices must match verbatim')
})
