import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshCondition, starterDraft, weaponCards, collection } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { jackpotChances, jackpotCoinRainGold, jackpotResultAfterSpinMs, jackpotReelStops, jackpotTiming, resolveJackpotSpin } from '../src/cards/jackpotRaid.mjs'
import { isOfficialRaidBoss, isRaidBoss } from '../src/cards/raidBosses.mjs'
import { lootFlightStart, podiumStartsAt, spiderGoldFlights } from '../src/cards/raidResults.mjs'
import { rollRaidWeather } from '../src/cards/raidWeather.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, resolveBattle, resolveJackpotRound } from './workshop-core.mjs'

const profileKey = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const makeGroup = (count, hp = 120) => Array.from({ length: count }, (_, index) => ({
  id: 'jackpot-slot-' + index,
  profile: profileKey(index + 1),
  condition: { ...freshCondition, spent: 2 },
  maxHp: hp,
  startHp: hp,
  startUlt: 10,
  draft: { ...starterDraft, hero: starterHero, player: 'Pelaaja ' + (index + 1), weapon: 'blade' },
}))

const round = (count, jackpotForce) => ({
  id: 'jackpot-round', bossId: 'jackpot', bossName: 'Onnenpotti', bossMaxHp: 500, bossHp: 500,
  slots: makeGroup(count), ...(jackpotForce ? { jackpotForce } : {}),
})

test('Onnenpotti can be selected in the live rota and always uses clear weather', () => {
  assert.equal(isRaidBoss('jackpot'), true)
  assert.equal(isOfficialRaidBoss('jackpot'), true)
  assert.equal(rollRaidWeather(() => 0, 'jackpot'), 'clear')
})

test('spin odds cover every roll once and can lose', () => {
  const counts = { hero: 0, gear: 0, gold: 0, coinRain: 0, loss: 0 }
  for (let roll = 0; roll < 100; roll++) {
    const spin = resolveJackpotSpin(roll)
    counts[spin.prize]++
    if (spin.prize === 'loss') assert.ok(new Set(spin.symbols).size > 1, 'a losing spin must not show three of a kind')
    else assert.equal(new Set(spin.symbols).size, 1)
  }
  assert.deepEqual(counts, jackpotChances)
  assert.ok(jackpotChances.loss > 0)
  assert.equal(resolveJackpotSpin(0, false).prize, 'gear', 'disabled hero packs fall through to the next tier')
})

for (const count of [1, 5, 12]) {
  test(`each of ${count} heroes takes a turn: hit, own spin, own result`, () => {
    const result = resolveBattle(round(count, 'gold'))
    const attacks = result.timeline.filter(ev => ev.kind === 'attack')
    const spins = result.timeline.filter(ev => ev.kind === 'jackpot_spin')
    const results = result.timeline.filter(ev => ev.kind === 'jackpot_result')
    const ids = makeGroup(count).map(slot => slot.id)
    assert.deepEqual(attacks.map(ev => ev.slotId), ids)
    assert.deepEqual(spins.map(ev => ev.slotId), ids)
    assert.deepEqual(results.map(ev => ev.slotId), ids)
    for (let i = 0; i < count; i++) {
      assert.equal(spins[i].atMs, attacks[i].atMs + jackpotTiming.leverAfterHitMs)
      assert.equal(results[i].atMs, spins[i].atMs + jackpotResultAfterSpinMs(spins[i].jackpotSymbols))
      if (i + 1 < count) assert.equal(attacks[i + 1].atMs, results[i].atMs + jackpotTiming.holdAfterResultMs, 'the next turn starts after the result is shown')
    }
    const done = result.timeline.find(ev => ev.kind === 'boss_down')
    assert.equal(done.atMs, results.at(-1).atMs + jackpotTiming.finaleAfterLastResultMs)
    assert.equal(result.combatReport.length, count)
    for (const outcome of Object.values(result.outcomes)) {
      assert.equal(outcome.hp, 120, 'the machine never hurts heroes')
      assert.equal(outcome.goldWon, 0.25)
    }
  })
}

test('reels stop one by one and the last one teases when the first two match', () => {
  const plain = jackpotReelStops(['cherry', 'bell', 'lemon'])
  const tease = jackpotReelStops(['hero', 'hero', 'grape'])
  assert.ok(plain[0] < plain[1] && plain[1] < plain[2])
  assert.ok(plain[2] - plain[1] >= plain[1] - plain[0], 'the last reel is the slowest')
  assert.ok(tease[2] > plain[2], 'a possible win keeps the last reel spinning longer')
})

test('prizes are personal: winners get their own prize and losers get nothing', () => {
  const result = resolveJackpotRound(round(6, 'mixed'))
  const bySlot = Object.fromEntries(result.timeline.filter(ev => ev.kind === 'jackpot_result').map(ev => [ev.slotId, ev.jackpotPrize]))
  assert.deepEqual(Object.values(bySlot), ['hero', 'loss', 'gear', 'gold', 'loss', 'coinRain'])
  const out = (i) => result.outcomes['jackpot-slot-' + i]
  const rain = jackpotCoinRainGold
  assert.equal(out(0).heroPackIds.length, 1)
  assert.equal(out(0).goldWon, rain)
  assert.deepEqual([out(1).heroPackIds.length, out(1).gearWon.length, out(1).goldWon], [0, 0, rain], 'a loser only shares the coin rain')
  assert.equal(out(2).gearWon.length, 2)
  assert.equal(out(3).goldWon, 0.25 + rain)
  assert.equal(out(5).goldWon, rain)
  assert.equal(result.chestDrops.filter(drop => drop.slotId === 'jackpot-slot-0').length, 1)
  assert.equal(result.chestDrops.filter(drop => drop.slotId === 'jackpot-slot-2').length, 2)
  assert.equal(result.chestDrops.length, 3)
  assert.equal(result.winner, 'party')
})

test('without the coin rain combo a loser wins nothing while a neighbour wins', () => {
  const result = resolveJackpotRound({ ...round(3), jackpotForce: undefined }, (() => {
    const rolls = [0, 0.0, 0, 0.99, 0, 0.99]
    let i = 0
    return () => rolls[i++ % rolls.length]
  })())
  const prizes = result.timeline.filter(ev => ev.kind === 'jackpot_result').map(ev => ev.jackpotPrize)
  assert.deepEqual(prizes, ['hero', 'loss', 'loss'])
  assert.equal(result.outcomes['jackpot-slot-0'].heroPackIds.length, 1)
  for (const i of [1, 2]) {
    const outcome = result.outcomes['jackpot-slot-' + i]
    assert.deepEqual([outcome.heroPackIds.length, outcome.gearWon.length, outcome.goldWon], [0, 0, 0])
  }
})

test('jackpot gives every hero who spun it a hero pack that flies from the machine', () => {
  const result = resolveJackpotRound(round(5, 'hero'))
  assert.equal(result.winner, 'party')
  assert.equal(result.chestDrops.length, 5)
  assert.ok(result.chestDrops.every(drop => drop.kind === 'hero' && drop.packId))
  for (const outcome of Object.values(result.outcomes)) {
    assert.equal(outcome.heroPackIds.length, 1)
    assert.equal(outcome.goldWon, 0)
  }
})

test('second tier gives the winner one weapon card and one equipment card', () => {
  const result = resolveJackpotRound(round(3, 'gear'))
  const weaponIds = new Set(weaponCards.map(card => card.id))
  const equipmentIds = new Set(collection.map(card => card.id))
  for (const outcome of Object.values(result.outcomes)) {
    assert.equal(outcome.gearWon.length, 2)
    assert.ok(weaponIds.has(outcome.gearWon[0]))
    assert.ok(equipmentIds.has(outcome.gearWon[1]))
  }
  assert.equal(result.chestDrops.length, 6)
})

test('when nobody wins the round plays the sad ending', () => {
  const result = resolveJackpotRound(round(4, 'loss'))
  assert.equal(result.winner, 'boss')
  assert.equal(result.chestDrops.length, 0)
  assert.equal(result.timeline.filter(ev => ev.kind === 'jackpot_result' && ev.jackpotPrize === 'loss').length, 4)
  assert.ok(result.timeline.at(-1).kind === 'jackpot_miss')
  assert.ok(!result.timeline.some(ev => ev.kind === 'boss_down'))
  assert.ok(Object.values(result.outcomes).every(outcome => outcome.goldWon === 0 && outcome.heroPackIds.length === 0))
})

test('prizes are not flown a second time when the round ends', () => {
  const result = resolveJackpotRound(round(3, 'hero'))
  const reward = { bossId: 'jackpot', phase: 'REWARD', winner: 'party', startedAt: 20000, defeatedAt: 19000,
    chestDrops: result.chestDrops, combatReport: result.combatReport }
  assert.equal(spiderGoldFlights(reward).length, 0, 'coins already flew to each winner after their spin')
  assert.equal(lootFlightStart(20000, 19000, true, 'jackpot'), 20000)
  assert.equal(podiumStartsAt(reward), 22200)
})

test('settlement pays prizes on the server and spends no durability', async () => {
  const now = Date.UTC(2026, 11, 10, 12, 30)
  let table = makeInitialTableState(now)
  const profiles = new Map()
  const engine = createWorkshopEngine({
    allowPreviewBosses: true,
    storage: {
      getTable: async () => table,
      setTable: async (next) => { table = structuredClone(next) },
      getProfile: async (key) => profiles.get(key),
      setProfile: async (key, value) => { profiles.set(key, structuredClone(value)) },
    },
  })
  const sumu = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const slots = makeGroup(2).map(slot => ({ ...slot, draft: { ...slot.draft, hero: { ...sumu } } }))
  for (const slot of slots) {
    profiles.set(slot.profile, { active: sumu.id, heroes: [{ hero: sumu, draft: slot.draft, condition: { ...freshCondition } }] })
  }
  table = {
    ...table, bossHour: Math.floor(now / bossHourMs), bossId: 'jackpot',
    round: { ...round(2, 'gear'), slots, phase: 'PLAY_CARD', scheduled: false, startedAt: now - 7000, phaseEndsAt: now - 1,
      timeline: [], chestDrops: [], combatReport: [], winner: null },
  }
  await engine.reconcile(now)
  assert.equal(table.round.phase, 'REVEAL_AND_BATTLE')
  await engine.reconcile(table.round.phaseEndsAt + 1)
  assert.equal(table.round.phase, 'REWARD')
  for (const slot of slots) {
    const profile = profiles.get(slot.profile)
    const gear = Object.entries(profile.gearStock ?? {}).filter(([, n]) => n > 0)
    assert.equal(gear.reduce((sum, [, n]) => sum + n, 0), 2)
    const hero = profile.heroes.find(row => row.hero.id === sumu.id)
    assert.equal(hero.condition.spent ?? 0, 0, 'surprise raid must not wear the card')
  }
})

test('admin surprise chance inserts Onnenpotti before the rotation boss, which arrives the hour after', async (t) => {
  const { normalizeBossRules, validateBossRules, nextScheduledBoss } = await import('../src/cards/raidBosses.mjs')
  assert.equal(normalizeBossRules(undefined).surpriseChance, 0, 'surprise raids stay off until the admin enables them')
  assert.throws(() => validateBossRules({ rotation: ['kitt'], surpriseChance: 1.5 }), /Onnenpotti/)
  const rules = validateBossRules({ rotation: ['kitt', 'spider'], surpriseChance: 0.25 })
  assert.equal(rules.surpriseChance, 0.25)
  assert.equal(rules.seasons.find(s => s.id === rules.activeSeason).surpriseChance, 0.25)

  const start = Date.UTC(2026, 11, 10, 12)
  let state = { ...makeInitialTableState(start + 600001), rules: { bosses: { rotation: ['kitt', 'spider'], surpriseChance: 1 } } }
  state = { ...state, bossId: 'kitt', scheduledBossId: 'kitt', round: { ...state.round, bossId: 'kitt', phase: 'IDLE' } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async () => undefined,
    setProfile: async () => {},
  } })
  t.mock.method(Math, 'random', () => 0.5)
  const surprise = await engine.reconcile(start + bossHourMs)
  assert.equal(surprise.round.bossId, 'jackpot')
  assert.equal(surprise.round.phase, 'PLAY_CARD')
  assert.equal(surprise.round.weather, 'clear')
  assert.equal(surprise.scheduledBossId, 'kitt', 'the rotation position does not advance')
  assert.equal(nextScheduledBoss(state.rules.bosses, surprise.scheduledBossId), 'spider')

  // The surprise survives a reload on a live (non-preview) engine and the next hour returns to the rotation.
  state = { ...state,
    round: { ...state.round, phase: 'IDLE' }, bossHour: Math.floor((start + bossHourMs) / bossHourMs) }
  assert.equal((await engine.reconcile(start + bossHourMs + 1000)).bossId, 'jackpot')
  const after = await engine.reconcile(start + 2 * bossHourMs)
  assert.equal(after.round.bossId, 'spider')
})

test('Onnenpotti is opt-in: queued cards are not seated automatically', async (t) => {
  const start = Date.UTC(2026, 11, 10, 12)
  const queued = makeGroup(2).map(slot => ({ ...slot, draft: { ...slot.draft, hero: { ...starterHero } } }))
  let state = { ...makeInitialTableState(start + 600001), rules: { bosses: { rotation: ['kitt'], surpriseChance: 1 } }, waitlist: queued }
  state = { ...state, bossId: 'kitt', scheduledBossId: 'kitt', round: { ...state.round, bossId: 'kitt', phase: 'IDLE' } }
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async () => undefined,
    setProfile: async () => {},
  } })
  t.mock.method(Math, 'random', () => 0.5)
  const surprise = await engine.reconcile(start + bossHourMs)
  assert.equal(surprise.round.bossId, 'jackpot')
  assert.equal(surprise.round.slots.length, 0, 'nobody is put in the machine without joining')
  assert.equal(surprise.waitlist.length, 2, 'queued cards wait for the next regular boss')
})

test('admin can open Onnenpotti right away on the live table', async () => {
  let state = makeInitialTableState(Date.UTC(2026, 11, 10, 12, 30))
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async (value) => { state = structuredClone(value) },
    getProfile: async () => undefined,
    setProfile: async () => {},
  } })
  const opened = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('admin=1'), input: { action: 'open_raid', bossId: 'jackpot' } })
  assert.equal(opened.status, 200)
  assert.equal(opened.body.round.bossId, 'jackpot')
  assert.equal(opened.body.round.phase, 'PLAY_CARD')
})
