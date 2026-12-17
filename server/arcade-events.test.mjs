import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createArcadeEvents } from './arcade-events.mjs'
import { createViewerChests } from './viewer-chests.mjs'
import { normalizeProfile } from './workshop-core.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine } from '../worker/workshop-api.ts'

function makeDb() {
  const db = new DatabaseSync(':memory:')
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) {
    db.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  }
  return db
}

function seedProfile(db, id, patch = {}) {
  const base = normalizeProfile({ player: patch.player ?? 'Pelaaja', gold: 10, ...patch })
  db.prepare('INSERT INTO profiles(id, data, updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(id, JSON.stringify(base), Date.now())
}

function readProfile(db, id) {
  const raw = db.prepare('SELECT data FROM profiles WHERE id=?').get(id)?.data
  return normalizeProfile(raw ? JSON.parse(raw) : undefined)
}

test('Kourakone (!grab): 40/60 grab, custom admin config, and automatic refund on queue overflow when time runs out', async () => {
  const db = makeDb()
  let now = 1_700_000_000_000
  const sent = []
  const chat = { send: async (text) => { sent.push(text) } }
  // Seed custom admin claw config: cost 2 coins, 20s duration, 40% grab chance, 9s attempt
  db.prepare("INSERT INTO table_state(id, data, updated_at) VALUES('main', ?, ?)").run(JSON.stringify({
    rules: {
      casino: {
        claw: { costCoins: 2, durationSeconds: 20, grabChancePercent: 40, attemptSeconds: 9, usvavalaWeight: 100, weaponsWeight: 0, equipmentWeight: 0, coinWeight: 0 },
      },
    },
  }), now)

  const p1 = '11111111-1111-4111-8111-111111111111'
  const p2 = '22222222-2222-4222-8222-222222222222'
  const p3 = '33333333-3333-4333-8333-333333333333'
  const idMap = { '1': p1, '2': p2, '3': p3 }
  seedProfile(db, p1, { player: 'Aava', gold: 5 })
  seedProfile(db, p2, { player: 'Myrsky', gold: 5 })
  seedProfile(db, p3, { player: 'Kajo', gold: 5 })

  // Deterministic rand sequence:
  // Attempt 1 (Aava): grabRoll 0.10 -> 10 < 40 (WIN!), prizeRoll 0.1 -> Usvavala, targetX, targetZ
  // Attempt 2 (Myrsky): grabRoll 0.85 -> 85 >= 40 (MISS!), targetX, targetZ
  const seq = [0.10, 0.1, 0.5, 0.5, 0.85, 0.5, 0.5]
  let idx = 0
  const arcade = createArcadeEvents({
    db,
    chat,
    profileId: (id) => idMap[id],
    clock: () => now,
    rand: () => seq[idx++ % seq.length],
  })

  const trig = await arcade.triggerClawNow()
  assert.equal(trig.status, 200)
  assert.match(sent[0], /Kourakone saapui.*!grab.*20 s/)

  // Three players !grab right away; Aava starts immediately, Myrsky & Kajo queue
  await arcade.handleMessage({ id: '1', name: 'Aava', text: '!grab' })
  await arcade.handleMessage({ id: '2', name: 'Myrsky', text: '!grab' })
  await arcade.handleMessage({ id: '3', name: 'Kajo', text: '!grab' })

  assert.equal(readProfile(db, p1).gold, 3) // 5 - 2
  assert.equal(readProfile(db, p1).heroPackInventory.usvavala, 1) // Aava grabbed Usvavala!
  assert.equal(readProfile(db, p2).gold, 3)
  assert.equal(readProfile(db, p3).gold, 3)

  // Advance past Aava's attempt (9s) -> Myrsky starts at +10s; Aava's chat notice is delayed by 10s so stream isn't spoiled!
  now += 10_000
  await arcade.tick()
  assert.equal(arcade.publicState().claw.currentAttempt.name, 'Myrsky')
  assert.equal(arcade.publicState().claw.currentAttempt.grabbed, false)
  assert.ok(!sent.some(m => m.includes('@Aava') && m.includes('Usvavala-pakka')))

  // Advance past 20s session end (at +21s, Myrsky finishes, Aava's +10s delayed notice fires, & Kajo gets refunded!)
  now += 11_000
  await arcade.tick()
  assert.ok(sent.some(m => m.includes('@Aava') && m.includes('Usvavala-pakka')))
  assert.equal(arcade.publicState().claw.phase, 'closed')
  assert.equal(arcade.publicState().claw.refunded.length, 1)
  assert.equal(arcade.publicState().claw.refunded[0].name, 'Kajo')
  // Kajo got their 2 coins refunded atomically!
  assert.equal(readProfile(db, p3).gold, 5)
  assert.ok(sent.some(m => m.includes('rahat palautettu') && m.includes('@Kajo')))
})

test('Onnenpyörä (!gamble): help prompt, custom amount, !gamble all, and 0x/2x/10x payouts', async () => {
  const db = makeDb()
  let now = 1_700_000_000_000
  const sent = []
  const chat = { send: async (text) => { sent.push(text) } }
  const p1 = '44444444-4444-4444-8444-444444444444'
  seedProfile(db, p1, { player: 'Lumi', gold: 5 })

  // Sector 11 (10x Super Jätti) sits at the top of the 0..100 weight table (weight 98.5..100 -> rand 0.995)
  let nextRand = 0.995
  const arcade = createArcadeEvents({
    db,
    chat,
    profileId: () => p1,
    clock: () => now,
    rand: () => nextRand,
  })

  // 1) Bare !gamble replies with instructions
  await arcade.handleMessage({ id: '4', name: 'Lumi', text: '!gamble' })
  assert.ok(sent[0].includes('!gamble <summa>') && sent[0].includes('!gamble all'))

  // 2) !gamble 2 hits 10x jackpot -> 5 - 2 + 20 = 23 gold!
  now += 3000
  await arcade.handleMessage({ id: '4', name: 'Lumi', text: '!gamble 2' })
  assert.equal(readProfile(db, p1).gold, 23)
  assert.equal(arcade.publicState().wheel.multiplier, 10)
  assert.equal(arcade.publicState().wheel.jackpot, true)

  // Advance past reveal (+6s) -> not spoiled yet in chat!
  now += 6000
  await arcade.tick()
  assert.ok(!sent.some(m => m.includes('JÄTTIVOITTO 10×')))

  // Advance +10s more -> delayed chat announcement fires after stream latency!
  now += 10_000
  await arcade.tick()
  assert.ok(sent.some(m => m.includes('JÄTTIVOITTO 10×') && m.includes('@Lumi')))

  // 3) !gamble all with rand 0.01 -> sector 0 (0x lose all) -> gold becomes 0!
  nextRand = 0.01
  now += 5000
  await arcade.handleMessage({ id: '4', name: 'Lumi', text: '!gamble all' })
  assert.equal(readProfile(db, p1).gold, 0)
  assert.equal(arcade.publicState().wheel.multiplier, 0)
})

test('!pack chat command opens owned card pack and announces drawn hero/cards', async () => {
  const db = makeDb()
  const sent = []
  const chat = { send: async (text) => { sent.push(text) } }
  const p1 = '55555555-5555-4555-8555-555555555555'
  seedProfile(db, p1, { player: 'Sointu', heroPackInventory: { usvavala: 1 } })

  const vc = createViewerChests({
    db,
    chat,
    profileId: () => p1,
    openPack: async ({ packId, isHeroPack }) => {
      assert.equal(packId, 'usvavala')
      assert.equal(isHeroPack, true)
      return { status: 200, body: { characterLoot: { name: 'Kuunvarjo', tier: 4 }, loot: [] } }
    },
  })

  await vc.handleMessage({ id: '5', name: 'Sointu', text: '!pack', provider: 'twitch' })
  assert.ok(sent.some(m => m.includes('@Sointu avasi') && m.includes('Kuunvarjo')))
})

test('Kasino economy supports claw and wheel plays atomically via workshop-core', async () => {
  const db = makeDb()
  const storage = createSqliteD1(db)
  const engine = createRaidEngine({ DB: storage })
  const p1 = '66666666-6666-4666-8666-666666666666'
  seedProfile(db, p1, { player: 'Vaski', gold: 10 })

  const clawRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { kind: 'claw', profile: p1, action: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    actorProfile: p1,
  })
  assert.equal(clawRes.status, 200)
  assert.equal(clawRes.body.economyResult.kind, 'claw')
  assert.equal(typeof clawRes.body.economyResult.grabbed, 'boolean')

  const wheelRes = await engine.handleRequest({
    method: 'POST',
    query: new URLSearchParams('economy=1'),
    input: { kind: 'wheel', profile: p1, betCents: 100, action: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
    actorProfile: p1,
  })
  assert.equal(wheelRes.status, 200)
  assert.equal(wheelRes.body.economyResult.kind, 'wheel')
  assert.ok([0, 1, 2, 3, 5, 10].includes(wheelRes.body.economyResult.multiplier))
})

test('Kourakone auto-spawns on configured interval and probability when stream is live, deferring during active drop', async () => {
  const db = makeDb()
  let now = 1_700_000_000_000
  let dropActive = true
  const sent = []
  const chat = { isLive: async () => true, send: async (text) => { sent.push(text) } }
  db.prepare("INSERT INTO table_state(id, data, updated_at) VALUES('main', ?, ?)").run(JSON.stringify({
    rules: { casino: { claw: { spawnIntervalMinutes: 30, spawnChancePercent: 50 } } },
  }), now)

  const arcade = createArcadeEvents({
    db,
    chat,
    profileId: (id) => id,
    clock: () => now,
    rand: () => 0.2, // 20 < 50 -> triggers when due
    isDropActive: () => dropActive,
  })

  // First tick while live arms the 30-min timer
  await arcade.tick()
  assert.equal(arcade.publicState().claw, null)

  // At +30 min while a lootbox drop is active -> deferred by 5 min!
  now += 30 * 60_000
  await arcade.tick()
  assert.equal(arcade.publicState().claw, null)

  // At +35 min once drop is clear -> auto-spawns!
  dropActive = false
  now += 5 * 60_000
  await arcade.tick()
  assert.equal(arcade.publicState().claw.phase, 'open')
  assert.ok(sent.some(m => m.includes('Kourakone saapui')))
})
