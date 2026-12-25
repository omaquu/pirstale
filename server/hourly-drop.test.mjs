import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine, twitchIdToUuid } from '../worker/workshop-api.ts'
import { createDrops } from './hourly-drop.mjs'

function fixture(t, pickFn) {
  const db = new DatabaseSync(':memory:'); t.after(() => db.close())
  const dir = new URL('../migrations/', import.meta.url)
  for (const name of readdirSync(dir).sort()) db.exec(readFileSync(new URL(name, dir), 'utf8'))
  const messages = []
  let now = 36000000, live = true
  const chat = { isLive: async () => live, roster: async () => [], send: async text => { messages.push(text) } }
  const engine = createRaidEngine({ DB: createSqliteD1(db) })
  const create = (provider = 'twitch', pick = pickFn ?? (() => 50)) =>
    createDrops({ db, provider, chat, clock: () => now, pick, profileId: twitchIdToUuid })
  const drops = create()
  const claim = (id, mid = id, at = now, sourceProvider) =>
    drops.claim({ id, messageId: mid, at, name: `player${id}`, provider: sourceProvider })
  const profile = async id => JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(await twitchIdToUuid(id))?.data ?? '{}')
  return { db, engine, drops, create, chat, messages, claim, profile, advance: n => { now += n }, setLive: v => { live = v }, now: () => now }
}

test('hourly !roll pack drop rolls dice immediately per participant, rechecks bans, and awards pack to highest roller', async t => {
  // packKind roll=0 (usvavala, 0<5), player100 rolls 42, player200 rolls 95 (banned!), player300 rolls 71
  const picks = [0, 41, 94, 70]
  const f = fixture(t, n => picks.length ? picks.shift() % n : 0)
  await f.drops.tick(); assert.equal(f.drops.publicState().drop, null)
  f.advance(3600000); await f.drops.tick()
  const event = f.drops.publicState().drop
  assert.equal(event.phase, 'open')
  assert.equal(event.packKind, 'usvavala')
  assert.match(f.messages[0], /!roll/)
  assert.ok(await f.claim('100', 'm1'))
  assert.equal(await f.claim('100', 'm2'), false)
  assert.ok(await f.claim('200', 'm3'))
  assert.ok(await f.claim('300', 'm4'))
  const live = f.drops.publicState().drop
  assert.equal(live.entries, 3)
  assert.equal(live.latestRoll.name, 'player300')
  assert.equal(live.latestRoll.roll, 71)
  assert.equal(live.topRolls[0].roll, 95)
  // Ban player200 before deadline -> player300 (71) beats player100 (42)!
  f.db.prepare('INSERT INTO player_bans VALUES (?,?,?)').run(await twitchIdToUuid('200'), 'Test', f.now())
  f.advance(120000); await f.create('twitch', n => picks.length ? picks.shift() % n : 0).tick()
  assert.equal((await f.profile('300')).heroPackInventory?.usvavala ?? 0, 1)
  assert.equal((await f.profile('100')).heroPackInventory?.usvavala ?? 0, 0)
  assert.equal((await f.profile('200')).heroPackInventory?.usvavala ?? 0, 0)
  const won = f.drops.publicState().drop
  assert.equal(won.phase, 'won')
  assert.equal(won.reward.kind, 'usvavala')
  assert.equal(won.reward.winningRoll, 71)
  assert.equal(won.name, 'player300')
  assert.equal(await f.claim('400', 'late'), false)
  f.advance(30001); await f.drops.tick(); assert.equal(f.drops.publicState().drop, null)
})

test('hourly !roll pack drop awards Usvavala hero pack to highest dice roller and pack opens cleanly', async t => {
  // packKind roll=2 (<5 => usvavala), player100 rolls 42, player200 rolls 89 => player200 wins
  const rolls = [2, 41, 88]
  const f = fixture(t, n => rolls.shift() % n)
  await f.drops.tick(); f.advance(3600000); await f.drops.tick()
  await f.claim('100', 'a'); await f.claim('200', 'b')
  f.advance(120000); await f.drops.tick()
  assert.equal((await f.profile('100')).heroPackInventory?.usvavala ?? 0, 0)
  assert.equal((await f.profile('200')).heroPackInventory?.usvavala ?? 0, 1)
  const won = f.drops.publicState().drop
  assert.equal(won.reward.kind, 'usvavala')
  assert.equal(won.reward.winningRoll, 89)
  assert.equal(won.name, 'player200')
  const key = await twitchIdToUuid('200')
  const pack = await f.engine.handleRequest({ method: 'POST', query: new URLSearchParams('character=1'), input: { profile: key, packId: 'usvavala', action: crypto.randomUUID() } })
  assert.equal(pack.status, 200); assert.equal(pack.body.characterLoot.packId, 'usvavala')
})

test('hourly !roll drop awards Arsenal (weapons) and Equipment card packs to highest dice roller and supports manual trigger', async t => {
  // Default weights: usvavala 5 (0..4), weapons 5 (5..9), equipment 5 (10..14)
  // Arsenal pack (roll=7), player100 rolls 78, player200 rolls 13 => player100 wins
  const arsenalRolls = [7, 77, 12]
  const f = fixture(t, n => arsenalRolls.shift() % n)
  const triggered = await f.drops.triggerNow()
  assert.equal(triggered.ok, true)
  assert.equal(f.drops.publicState().drop.phase, 'open')
  assert.equal(f.drops.publicState().drop.packKind, 'weapons')
  assert.equal((await f.drops.triggerNow()).status, 409)
  await f.claim('100', 'a'); await f.claim('200', 'b')
  f.advance(120000); await f.drops.tick()
  assert.equal((await f.profile('100')).heroPackInventory?.weapons ?? 0, 1)
  assert.equal((await f.profile('200')).heroPackInventory?.weapons ?? 0, 0)
  const wonArsenal = f.drops.publicState().drop
  assert.equal(wonArsenal.reward.kind, 'weapons')
  assert.equal(wonArsenal.reward.winningRoll, 78)
  const openArsenal = await f.engine.handleRequest({ method: 'POST', query: new URLSearchParams('open=1'), input: { profile: await twitchIdToUuid('100'), packId: 'weapons', action: crypto.randomUUID() } })
  assert.equal(openArsenal.status, 200)
  assert.equal(openArsenal.body.loot.length, 3)

  // Equipment pack (roll=12), player100 rolls 20, player200 rolls 86 => player200 wins
  f.advance(30000); await f.drops.tick()
  const equipRolls = [12, 19, 85]
  const dEquip = f.create('twitch', n => equipRolls.shift() % n)
  assert.equal((await dEquip.triggerNow()).ok, true)
  assert.equal(dEquip.publicState().drop.packKind, 'equipment')
  await dEquip.claim({ id: '100', messageId: 'e1', at: f.now(), name: 'player100' })
  await dEquip.claim({ id: '200', messageId: 'e2', at: f.now(), name: 'player200' })
  f.advance(120000); await dEquip.tick()
  assert.equal((await f.profile('200')).packs ?? 0, 1)
  assert.equal((await f.profile('100')).packs ?? 0, 0)
  const wonEquip = dEquip.publicState().drop
  assert.equal(wonEquip.reward.kind, 'equipment')
  assert.equal(wonEquip.reward.winningRoll, 86)
  const openEquip = await f.engine.handleRequest({ method: 'POST', query: new URLSearchParams('open=1'), input: { profile: await twitchIdToUuid('200'), packId: 'equipment', action: crypto.randomUUID() } })
  assert.equal(openEquip.status, 200)
  assert.equal(openEquip.body.loot.length, 3)
})

test('offline, empty claims and long outages do not grant rewards or backfill', async t => {
  const f = fixture(t)
  f.setLive(false); await f.drops.tick(); f.advance(7200000); await f.drops.tick()
  f.setLive(true); f.advance(60000); await f.drops.tick(); assert.equal(f.messages.length, 0)
  f.advance(3600000); await f.drops.tick(); assert.equal(f.messages.length, 1)
  f.advance(120000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'expired')
  // Long offline outage discards stale open drop without awarding
  f.advance(3600000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'open')
  f.advance(7200000); f.setLive(false)
  await f.create().tick()
  assert.equal(f.drops.publicState().drop, null)
})

test('Kick rolls use isolated kick: profile IDs and share the same pack roll round in both mode', async t => {
  // packKind=12 (equipment), Twitch rolls 35, Kick rolls 91 -> Kick wins equipment pack!
  const picks = [12, 34, 90]
  const f = fixture(t, n => picks.length ? picks.shift() % n : 0)
  const d = f.create('both', n => picks.length ? picks.shift() % n : 0)
  await d.tick(); f.advance(3600000); await d.tick()
  assert.ok(await d.claim({ id: '100', at: f.now(), messageId: 'twitch-event', name: 'TwitchPelaaja', provider: 'twitch' }))
  assert.ok(await d.claim({ id: '100', at: f.now(), messageId: 'kick-event', name: 'KickPelaaja', provider: 'kick' }))
  assert.equal(d.publicState().drop.entries, 2)
  assert.equal(d.publicState().drop.provider, 'both')
  f.advance(120000); await d.tick()
  assert.equal((await f.profile('100')).packs ?? 0, 0)
  assert.equal((await f.profile('kick:100')).packs ?? 0, 1)
})

test('when claim mode is configured, attendance does not also grant an unattended pack', async t => {
  const f = fixture(t), key = await twitchIdToUuid('100')
  const engine = createRaidEngine({ DB: createSqliteD1(f.db), PIRSTALE_DROP_PROVIDER: 'both' })
  f.db.prepare('INSERT INTO profiles VALUES (?,?,?)').run(key, JSON.stringify({ watchMs: 3599999 }), Date.now())
  f.db.prepare('INSERT INTO attendance VALUES (?,?)').run(key, Date.now() - 40000)
  const result = await engine.handleRequest({ method: 'POST', query: new URLSearchParams('attendance=1'), input: { profile: key } })
  assert.deepEqual(result.body.heroPackInventory, {})
})

test('configurable dropIntervalMinutes and dropChancePercent control automatic lootbox schedule', async t => {
  const rolls = [75, 20] // First 30-min check rolls 75 (>= 50 => miss), second 30-min check rolls 20 (< 50 => spawn!)
  const f = fixture(t, n => rolls.shift() % n)
  f.db.prepare("INSERT INTO table_state(id,data,updated_at) VALUES('main',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
    .run(JSON.stringify({ rules: { overlay: { dropIntervalMinutes: 30, dropChancePercent: 50 } } }), f.now())
  await f.drops.tick()
  assert.equal(f.drops.publicState().drop, null)
  // After 30 min -> roll 75 misses (50% chance)
  f.advance(30 * 60000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop, null)
  // After another 30 min -> roll 20 hits (< 50%) -> spawns!
  f.advance(30 * 60000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'open')
})

test('scheduled lootbox defers until 5 minutes after an active boss raid or dungeon finishes', async t => {
  const f = fixture(t, () => 50)
  await f.drops.tick()
  // Boss raid active right when hourly drop becomes due
  const raidEnds = f.now() + 3600000 + 60000
  f.db.prepare("INSERT INTO table_state(id,data,updated_at) VALUES('main',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
    .run(JSON.stringify({ round: { phase: 'REVEAL_AND_BATTLE', phaseEndsAt: raidEnds } }), f.now())
  f.advance(3600000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop, null)
  // Raid finishes and transitions to IDLE with lastRaidEndedAt
  f.advance(60000)
  f.db.prepare("UPDATE table_state SET data=? WHERE id='main'")
    .run(JSON.stringify({ round: { phase: 'IDLE' }, lastRaidEndedAt: f.now() }))
  // 2 minutes after raid end -> still deferred (< 5 min buffer)
  f.advance(2 * 60000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop, null)
  // 3 more minutes (= 5 min after raid end) -> spawns!
  f.advance(3 * 60000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'open')
})

test('!claim tolerates Twitch/Kick clock skew and Kick second-truncated created_at timestamps', async t => {
  const f = fixture(t, () => 50)
  const triggered = await f.drops.triggerNow()
  assert.equal(triggered.ok, true)
  const openedAt = f.now()
  // Kick created_at truncated 800ms before changedAt -> MUST succeed!
  assert.equal(await f.claim('101', 'kick-trunc', openedAt - 800, 'kick'), true)
  // Twitch clock 8s ahead of HP705 -> MUST succeed!
  assert.equal(await f.claim('102', 'twitch-ahead', openedAt + 8000, 'twitch'), true)
  // Stale replayed message 30s before drop opened -> STILL rejected!
  assert.equal(await f.claim('103', 'stale-replay', openedAt - 30000, 'twitch'), false)
  assert.equal(f.drops.publicState().drop.entries, 2)

  // Direct Battle-screen claim deduplicates cleanly with chat !claim via shared profile UUID!
  const key101 = await twitchIdToUuid('kick:101')
  const dupWeb = f.drops.claimByProfileKey({ key: key101, name: 'player101' })
  assert.equal(dupWeb.ok, true)
  assert.equal(dupWeb.alreadyClaimed, true)
  assert.equal(f.drops.publicState().drop.entries, 2)

  const key999 = await twitchIdToUuid('999')
  const freshWeb = f.drops.claimByProfileKey({ key: key999, name: 'WebPelaaja' })
  assert.equal(freshWeb.ok, true)
  assert.equal(freshWeb.alreadyClaimed, false)
  assert.equal(f.drops.publicState().drop.entries, 3)
})

test('configurable dropClaimSeconds sets !claim window duration for manual and scheduled lootboxes', async t => {
  const f = fixture(t, () => 50)
  f.db.prepare("INSERT INTO table_state(id,data,updated_at) VALUES('main',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
    .run(JSON.stringify({ rules: { overlay: { dropClaimSeconds: 45 } } }), f.now())
  const res = await f.drops.triggerNow()
  assert.equal(res.ok, true)
  assert.equal(res.drop.endsAt - res.drop.changedAt, 45000)
  assert.match(f.messages.at(-1), /45 sekunnin kuluessa/)
  f.advance(44000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'open')
  f.advance(1000); await f.drops.tick()
  assert.equal(f.drops.publicState().drop.phase, 'expired')
})

test('configurable admin pack drop weights control Usvavala, Arsenal, and Equipment pack ratios', async t => {
  // Set weights: 40 Usvavala (0..39), 30 Arsenal (40..69), 20 Equipment (70..89), total=90
  const picks = [35, 70, 65, 80, 85, 90]
  const f = fixture(t, n => picks.length ? picks.shift() % n : 0)
  f.db.prepare("INSERT INTO table_state(id,data,updated_at) VALUES('main',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
    .run(JSON.stringify({ rules: { overlay: { dropUsvavalaPercent: 40, dropArsenalPercent: 30, dropEquipmentPercent: 20 } } }), f.now())

  const expected = ['usvavala', 'weapons', 'equipment']
  for (let i = 0; i < expected.length; i++) {
    assert.equal((await f.drops.triggerNow()).ok, true)
    assert.equal(f.drops.publicState().drop.packKind, expected[i])
    assert.equal(await f.claim('100', `rate-${i}`), true)
    f.advance(120000); await f.drops.tick()
    assert.equal(f.drops.publicState().drop.reward.kind, expected[i])
    f.advance(30000); await f.drops.tick()
  }
})
