import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starterDraft, freshCondition } from '../src/cards/equipment.mjs'
import { starterHero } from '../src/cards/heroes.mjs'
import { addRainLoot, bossDamage, rollRaidWeather } from '../src/cards/raidWeather.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, publicTableState, resolveBattle, rollChestDrops } from './workshop-core.mjs'

const testHeroA = { id: 'usva-a', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
const testHeroB = { id: 'usva-b', name: 'Vaski', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
const testDraftA = { ...starterDraft, hero: testHeroA }
const seededProfile = () => ({
  active: testHeroA.id,
  heroes: [
    { hero: testHeroA, draft: testDraftA, condition: { ...freshCondition } },
    { hero: testHeroB, draft: { ...starterDraft, hero: testHeroB }, condition: { ...freshCondition } },
  ],
})

const opening = Date.UTC(2026, 11, 7, 17)
function fixture(t) {
  t.mock.method(Date, 'now', () => opening)
  let state = makeInitialTableState(opening)
  const profiles = new Map()
  const storage = {
    getTable: async () => state,
    setTable: async next => { state = structuredClone(next) },
    getProfile: async key => profiles.get(key) ?? seededProfile(),
    setProfile: async (key, profile) => profiles.set(key, profile),
  }
  let engine = createWorkshopEngine({ storage })
  return {
    req: (query, input, method = 'POST') => engine.handleRequest({ method, query: new URLSearchParams(query), input }),
    rotate: async () => {
      const now = (state.bossHour + 1) * bossHourMs
      // The next boss may recruit after combat and reward have finished.
      state.round = { ...state.round, phase: 'IDLE', phaseEndsAt: 0 }
      t.mock.method(Date, 'now', () => now)
      return engine.reconcile(now)
    },
    restart: () => { engine = createWorkshopEngine({ storage }) },
    profiles,
  }
}

test('the player avatar is saved on its active card and follows the card to the raid', async t => {
  const f = fixture(t)
  const profile = crypto.randomUUID()
  const initial = (await f.req('profile=' + profile, null, 'GET')).body
  const generation = initial.ownCondition.generation
  const otherCard = initial.heroes.find(({ hero }) => hero.id !== initial.active)
  const request = { ...initial.ownDraft, profile, generation, weapon: 'blade' }
  const appearance = { body: 'perusasu-m', face: 'face-3', hair: 2, color: 'purple', tone: 'olive', shape: { chest: 24, waist: 53 } }
  const update = (appearance, expectedAppearance, changes) => f.req('appearance=1',
    { ...request, appearance, expectedAppearance, ...changes }, 'PUT')
  assert.equal((await update(appearance, null, { generation: generation + 1 })).status, 409)
  assert.equal((await update(appearance, null, { hero: otherCard.hero })).status, 409)
  const [written, conflict] = await Promise.all([
    update(appearance, initial.ownDraft.appearance),
    update({ color: 'silver' }, initial.ownDraft.appearance),
  ])
  assert.equal(written.status, 200)
  assert.equal(conflict.status, 409)
  assert.deepEqual(written.body.ownDraft, { ...initial.ownDraft, appearance })
  assert.deepEqual(written.body.ownCondition, initial.ownCondition)
  assert.deepEqual(written.body.gearStock, initial.gearStock)
  assert.deepEqual(written.body.heroes.find(({ hero }) => hero.id === otherCard.hero.id), otherCard)
  assert.equal((await update(appearance)).status, 200)
  assert.equal((await f.req('', { ...initial.ownDraft, profile, generation, preserveAppearance: true }, 'PUT')).status, 200)
  f.restart()
  const saved = (await f.req('profile=' + profile, null, 'GET')).body
  assert.deepEqual(saved.ownDraft.appearance, appearance)
  const joined = await f.req('join=1', { ...saved.ownDraft, profile, generation })
  assert.deepEqual(joined.body.round.slots[0].draft.appearance, appearance)
  assert.equal((await update(null, appearance)).body.ownDraft.appearance, undefined)
  assert.deepEqual((await f.req('snapshot=1', null, 'GET')).body.round.slots[0].draft.appearance, appearance)

  const nextProfile = crypto.randomUUID()
  for (let i = 0; i < 11; i++) await f.req('join=1', { ...testDraftA, profile: crypto.randomUUID(), generation })
  const queued = await f.req('join=1', { ...testDraftA, profile: nextProfile, generation })
  assert.equal(queued.body.ownQueuePosition, 1)
  assert.equal((await update(appearance, null, { profile: nextProfile })).status, 200)
  const nextRound = await f.rotate()
  assert.deepEqual(nextRound.round.slots[0].draft.appearance, appearance)
})

test('simultaneous arrivals, retries, restarts and subsequent bosses retain FIFO order', async t => {
  const f = fixture(t)
  const keys = Array.from({ length: 27 }, () => crypto.randomUUID())
  const join = (i, player = `p${i + 1}`) => f.req('join=1', { ...testDraftA, profile: keys[i], player, generation: 1 })
  const results = await Promise.all(keys.map((_, i) => join(i)))
  assert.ok(results.every(r => r.status === 200))
  assert.equal(results[11].body.round.slots.length, 12)
  assert.equal(results[12].body.ownSlotId, null)
  assert.equal(results[12].body.ownQueuePosition, 1)
  assert.equal(results[26].body.queueLength, 15)
  const retry = await join(13, 'updated')
  assert.equal(retry.body.ownQueuePosition, 2)
  assert.equal(retry.body.queueLength, 15)
  f.restart()
  const privateView = await f.req('profile=' + keys[14], null, 'GET')
  assert.equal(privateView.body.ownQueuePosition, 3)
  const publicView = await f.req('snapshot=1', null, 'GET')
  assert.equal('waitlist' in publicView.body, false)
  assert.equal(JSON.stringify(publicView.body).includes(keys[12]), false)
  const next = await f.rotate()
  assert.deepEqual(next.round.slots.map(s => s.profile), keys.slice(12, 24))
  assert.equal(next.round.slots[1].draft.player, 'updated')
  assert.equal(next.waitlist.length, 3)
  assert.equal((await join(0)).body.ownQueuePosition, 4)
  const following = await f.rotate()
  assert.deepEqual(following.round.slots.map(s => s.profile), [...keys.slice(24), keys[0]])
  assert.equal(following.waitlist.length, 0)
})

test('recruitment skips unavailable cards, accepts cancellations and leaves waiting durability intact', async t => {
  const f = fixture(t)
  const keys = Array.from({ length: 16 }, () => crypto.randomUUID())
  for (const profile of keys) await f.req('join=1', { ...testDraftA, profile })
  await f.req('join=1', { profile: keys[12], cancelQueue: true })
  const damaged = f.profiles.get(keys[13]).heroes.find(r => r.hero.id === testHeroA.id)
  damaged.condition = { ...damaged.condition, spent: 5 }
  const state = await f.rotate()
  assert.deepEqual(state.round.slots.map(s => s.profile), keys.slice(14))
  assert.equal(state.round.slots[0].condition.spent, 0)
  assert.equal(publicTableState(state).queueLength, 0)
})

test('weather is drawn once per recruitment and stays fixed on reconnect and during battle', async t => {
  const rng = t.mock.method(Math, 'random', () => .29)
  const f = fixture(t)
  assert.equal(rollRaidWeather(() => .30), 'clear')
  assert.equal((await f.req('snapshot=1', null, 'GET')).body.round.weather, 'rain')
  rng.mock.mockImplementation(() => .99)
  f.restart()
  const joined = await f.req('join=1', { ...testDraftA, profile: crypto.randomUUID() })
  assert.equal(joined.body.round.weather, 'rain')
  const demo = await f.req('demoRaid=1', { bossId: 'iki-turso', count: 12 })
  assert.equal(demo.body.round.weather, 'clear')
  rng.mock.mockImplementation(() => .29)
  assert.equal((await f.req('demoRaid=1', { bossId: 'iki-turso', count: 12 })).body.round.weather, 'rain')
})

test('rain modifies actual boss and skull hits, gold total and chest receipts, including no loot on loss', t => {
  t.mock.method(Math, 'random', () => .20)
  const slots = ['a', 'b', 'c'].map(id => ({
    id, profile: crypto.randomUUID(), condition: freshCondition, maxHp: 600, startHp: 600,
    startUlt: 0, draft: { ...starterDraft, hero: starterHero, player: id, weapon: 'blade' },
  }))
  const encounter = (bossId, weather, bossMaxHp) => resolveBattle({ bossId, bossName: bossId, weather, bossMaxHp, slots }, () => 1)
  const dry = encounter('kalma', 'clear', 10000)
  const wet = encounter('kalma', 'rain', 10000)
  assert.equal(wet.timeline.find(e => e.kind === 'kalma_skull_hit').damage, bossDamage(5, 'rain'))
  const hit = result => result.timeline.find(e => e.kind === 'iki_hit')
  const ikiDry = encounter('iki-turso', 'clear', 10000)
  const ikiWet = encounter('iki-turso', 'rain', 10000)
  const dryHit = hit(ikiDry), wetHit = hit(ikiWet)
  assert.ok(dryHit && wetHit && dryHit.damage > 0)
  assert.equal(wetHit.damage, Math.round(dryHit.damage * 1.3))
  assert.equal(dry.winner, 'boss')
  assert.equal(wet.chestDrops.length, 0)
  assert.ok(wet.combatReport.every(r => r.goldWon === 0))
  const won = encounter('kalma', 'rain', 1)
  assert.equal(won.winner, 'party')
  assert.equal(won.combatReport.reduce((s, r) => s + Math.round(100 * r.goldWon), 0), 130)
  assert.equal(won.chestDrops.length, won.combatReport.reduce((s, r) => s + r.equipPacksWon + r.heroPacksWon, 0))
  const sim = slots.map(slot => ({ slot, stats: {}, hero: starterHero }))
  const clear = rollChestDrops({ bossId: 'kalma', slots }, sim)
  const rain = rollChestDrops({ bossId: 'kalma', weather: 'rain', slots }, sim)
  assert.equal(rain.length, clear.length * 2)
  assert.equal(new Set(rain.map(d => d.id)).size, rain.length)
  assert.equal(addRainLoot(clear, () => .30).length, clear.length)
})

test('a saved legacy arena without queue fields can be read and accept the next joining card', async t => {
  t.mock.method(Date, 'now', () => opening)
  let state = makeInitialTableState(opening)
  delete state.waitlist
  Object.assign(state, { bossId: 'warden' })
  Object.assign(state.round, { bossId: 'warden', bossName: 'Luuvartija' })
  const profiles = new Map()
  const engine = createWorkshopEngine({ storage: {
    getTable: async () => state,
    setTable: async next => { state = next },
    getProfile: async key => profiles.get(key) ?? seededProfile(),
    setProfile: async (key, profile) => profiles.set(key, profile),
  } })
  const key = crypto.randomUUID()
  const result = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('join=1'), input: { ...testDraftA, profile: key } })
  assert.equal(result.status, 200)
  assert.equal(result.body.round.bossId, 'iki-turso')
  assert.equal(result.body.queueLength, 0)
  assert.ok(result.body.ownSlotId)
})
