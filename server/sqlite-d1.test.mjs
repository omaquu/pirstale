import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { normalizeBossRules, officialRaidBosses } from '../src/cards/raidBosses.mjs'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import { createSqliteD1 } from './sqlite-d1.mjs'

test('hosted raid reads an existing collection and saves attendance under the authenticated identity', async (t) => {
  const database = new DatabaseSync(':memory:')
  t.after(() => database.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) database.exec(readFileSync(new URL(migration, migrations), 'utf8'))

  const profileId = 'c77e9dbd-9753-5275-a37a-bc23c36cfb20'
  const env = { DB: createSqliteD1(database), PLAYER_SESSION_SECRET: 'test-secret-hosted-api' }
  const session = Buffer.from(JSON.stringify({ profileId, name: 'Testipelaaja', exp: Date.now() + 60000 })).toString('base64url')
  const signature = createHmac('sha256', env.PLAYER_SESSION_SECRET).update(session).digest('base64url')
  const headers = { Authorization: `Player ${session}.${signature}`, 'Content-Type': 'application/json' }
  const engine = createRaidEngine(env)
  const endpoint = 'http://127.0.0.1/api/workshop/table'
  database.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(profileId, JSON.stringify({ gold: 39.5 }), Date.now())

  const profile = await workshopRequest(new Request(`${endpoint}?profile=${profileId}`, { headers }), env, engine)
  assert.equal(profile.status, 200)
  assert.equal((await profile.json()).gold, 39.5)

  const attendance = await workshopRequest(new Request(`${endpoint}?attendance=1`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ profile: profileId }),
  }), env, engine)
  assert.equal(attendance.status, 200)
  assert.ok(database.prepare('SELECT last_seen_at FROM attendance WHERE profile_id = ?').get(profileId).last_seen_at)

  const duel = await workshopRequest(new Request(`${endpoint}?duels=1&profile=${profileId}`, { headers }), env, engine)
  assert.equal(duel.status, 200)
  assert.ok(database.prepare('SELECT handle FROM duel_players WHERE profile = ?').get(profileId).handle)
})

test('SQLite batches roll back all writes when a statement fails', () => {
  const database = new DatabaseSync(':memory:')
  try {
    database.exec('CREATE TABLE receipts (id INTEGER PRIMARY KEY)')
    const adapter = createSqliteD1(database)
    const insert = adapter.prepare('INSERT INTO receipts VALUES (?1)')
    assert.throws(() => adapter.batch([insert.bind(1), insert.bind(1)]), /UNIQUE/)
    assert.deepEqual(database.prepare('SELECT id FROM receipts').all(), [])
  } finally {
    database.close()
  }
})

test('hosted admin rule writes require authorization and survive an engine restart', async t => {
  const database = new DatabaseSync(':memory:')
  t.after(() => database.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) database.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  const env = { DB: createSqliteD1(database), PIRSTALE_ADMIN_TOKEN: 'test-admin' }
  const url = 'http://127.0.0.1/api/workshop/table'
  const engine = createRaidEngine(env)
  const body = JSON.stringify({ catalog: { cards: { wand: { status: 'vaulted' } } }, expectedRevision: 0 })
  const save = token => workshopRequest(new Request(url + '?admin_rules=1', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pirstale-Admin': token }, body,
  }), env, engine)

  assert.equal((await save('viewer')).status, 403)
  const accepted = await save(env.PIRSTALE_ADMIN_TOKEN)
  assert.equal(accepted.status, 200)
  assert.equal((await accepted.json()).rules.revision, 1)
  assert.equal((await save(env.PIRSTALE_ADMIN_TOKEN)).status, 409)

  const restarted = createRaidEngine(env)
  const snapshot = await workshopRequest(new Request(url + '?snapshot=1'), env, restarted)
  assert.equal(snapshot.status, 200)
  assert.equal((await snapshot.json()).rules.catalog.cards.wand.status, 'vaulted')

  const rotation = Object.keys(officialRaidBosses)
  const bosses = normalizeBossRules({ seasons: Array.from({ length: 12 }, (_, index) =>
    ({ id: `season-${index}`, name: `Season ${index}`, rotation })) })
  const fullSave = JSON.stringify({ bosses, expectedRevision: 1 })
  assert.ok(Buffer.byteLength(fullSave) > 32768)
  const saved = await workshopRequest(new Request(url + '?admin_rules=1', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pirstale-Admin': env.PIRSTALE_ADMIN_TOKEN }, body: fullSave,
  }), env, restarted)
  assert.equal(saved.status, 200)
  assert.equal((await saved.json()).rules.bosses.seasons.length, 12)
})

test('admin inspects, bans, deletes and unbans a player without reviving the deleted inventory', async t => {
  const database = new DatabaseSync(':memory:')
  t.after(() => database.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) database.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  const twitchSecret = 'test-only-extension'
  const env = { DB: createSqliteD1(database), PIRSTALE_ADMIN_TOKEN: 'test-admin', PLAYER_SESSION_SECRET: 'test-only-session',
    TWITCH_EXT_SECRET: Buffer.from(twitchSecret).toString('base64') }
  const id = 'c77e9dbd-9753-5275-a37a-bc23c36cfb20'
  const sumu = { id: 'usva-sumu', name: 'Sumu', tier: 0, affinity: 'Taikuri', packId: 'usvavala' }
  const player = {
    player: 'Testipelaaja', gold: 39.5, packs: 3, gearStock: { blade: 2 },
    active: sumu.id,
    heroes: [{ hero: sumu, draft: { player: 'Testipelaaja', hero: sumu, weapon: null, background: 'forest', parts: { wings: null, clothing: null, ears: null, glasses: null, tail: null } }, condition: { fallen: false, spent: 0, wounds: 0, generation: 1, ult: 0 } }],
  }
  database.prepare('INSERT INTO profiles VALUES (?, ?, ?)').run(id, JSON.stringify(player), Date.now())
  database.prepare('INSERT INTO attendance VALUES (?, ?)').run(id, Date.now())
  database.prepare('INSERT INTO pack_listings VALUES (?, ?, ?, ?, ?, ?)').run('test-listing', id, 'equipment', 500, Date.now(), '{}')
  const data = Buffer.from(JSON.stringify({ profileId: id, name: player.player, exp: Date.now() + 600000 })).toString('base64url')
  const token = data + '.' + createHmac('sha256', env.PLAYER_SESSION_SECRET).update(data).digest('base64url')
  let engine = createRaidEngine(env)
  const base = 'http://127.0.0.1/api/workshop/table'
  const adminHeader = { 'X-Pirstale-Admin': env.PIRSTALE_ADMIN_TOKEN }
  const get = (query, headers) => workshopRequest(new Request(base + query, { headers }), env, engine)
  const act = (action, headers = adminHeader) => workshopRequest(new Request(base + '?admin=1', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, targetProfile: id }),
  }), env, engine)
  const auth = { Authorization: 'Player ' + token }
  const detail = await get(`?admin=1&targetProfile=${id}`, adminHeader)
  const collection = await detail.json()
  assert.equal(collection.gold, 39.5)
  assert.ok(collection.heroes.length > 0)
  assert.equal(collection.gearStock.blade, 2)
  assert.equal((await act('ban_player', auth)).status, 403)
  const jwt = Buffer.from('{"alg":"HS256"}').toString('base64url') + '.' +
    Buffer.from(JSON.stringify({ user_id: '77', role: 'broadcaster', channel_id: '99', exp: Math.floor(Date.now() / 1000) + 60 })).toString('base64url')
  const extension = { Authorization: 'Bearer ' + jwt + '.' + createHmac('sha256', twitchSecret).update(jwt).digest('base64url') }
  assert.equal((await get('?admin=1', extension)).status, 200)
  assert.equal((await get(`?admin=1&targetProfile=${id}`, extension)).status, 403)
  assert.equal((await act('delete_player', extension)).status, 403)
  assert.equal((await act('ban_player')).status, 200)
  engine = createRaidEngine(env)
  const blocked = await get(`?profile=${id}`, auth)
  assert.equal(blocked.status, 403)
  assert.equal((await blocked.json()).error, 'player_banned')
  assert.equal((await get('?duels=1', auth)).status, 403)
  assert.equal((await get('?admin=1&duels=1', { ...auth, ...adminHeader })).status, 403)
  assert.equal((await (await get('?market=1')).json()).marketListings.length, 0)
  assert.equal((await act('delete_player')).status, 200)
  assert.equal((await get(`?admin=1&targetProfile=${id}`, adminHeader)).status, 404)
  assert.ok((await (await get('?admin=1', adminHeader)).json()).profiles.some(p => p.id === id && p.deleted && p.bannedAt))
  assert.equal((await get(`?profile=${id}`, auth)).status, 403)
  assert.equal((await act('unban_player')).status, 200)
  const fresh = await get(`?profile=${id}`, auth)
  assert.equal(fresh.status, 200)
  assert.equal((await fresh.json()).gold, 0)
  assert.equal(database.prepare('SELECT count(*) AS n FROM pack_listings').get().n, 0)
})
