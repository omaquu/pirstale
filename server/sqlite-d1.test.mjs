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
