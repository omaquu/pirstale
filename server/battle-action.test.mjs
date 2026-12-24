import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'
import { starterDraft } from '../src/cards/equipment.mjs'

const SECRET = 'test-battle-action-secret-9999'
const b64u = (bytes) => Buffer.from(bytes).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

function makeEnv() {
  const raw = new DatabaseSync(':memory:')
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) {
    raw.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  }
  const DB = createSqliteD1(raw)
  const env = { DB, PLAYER_SESSION_SECRET: SECRET, PIRSTALE_ADMIN_TOKEN: 'admin-test-tok' }
  const engine = createRaidEngine(env)
  return { raw, env, engine }
}

async function authHeader(profileId, name) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const data64 = b64u(enc.encode(JSON.stringify({ profileId, name, provider: 'twitch', exp: Date.now() + 60000 })))
  const sig = b64u(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data64))))
  return { Authorization: `Player ${data64}.${sig}`, 'Content-Type': 'application/json' }
}

test('browser player can choose next-turn skill before battle and it executes on first turn', async () => {
  const { raw, env, engine } = makeEnv()
  const profileId = '33333333-3333-5333-8333-333333333333'
  const headers = await authHeader(profileId, 'omaquu')

  // Seed profile with an owned hero & start a boss round
  const hero = { id: 'h-test-1', name: 'Kaiku', tier: 2, affinity: 'mage', skill: 'nova' }
  const heroDraft = { ...starterDraft, hero, player: 'omaquu' }
  raw.prepare('INSERT INTO profiles (id, data, updated_at) VALUES (?, ?, ?)').run(
    profileId,
    JSON.stringify({
      player: 'omaquu',
      active: hero.id,
      starterChestClaimed: true,
      heroes: [{ hero, draft: heroDraft, condition: { generation: 1, spent: 0, wounds: 0, ult: 0, fallen: false, repairingRounds: 0 } }],
    }),
    Date.now(),
  )

  const spawn = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?admin=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pirstale-Admin': 'admin-test-tok' },
      body: JSON.stringify({ action: 'open_raid', bossId: 'lilith' }),
    }),
    env,
    engine,
  )
  assert.equal(spawn.status, 200)

  const join = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?join=1', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...heroDraft, profile: profileId, generation: 1 }),
    }),
    env,
    engine,
  )
  assert.equal(join.status, 200)

  // Choose 'guard' skill for first turn
  const pick = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?battle_action=1', {
      method: 'POST',
      headers,
      body: JSON.stringify({ profile: profileId, action: 'guard' }),
    }),
    env,
    engine,
  )
  assert.equal(pick.status, 200)
  const pickBody = await pick.json()
  assert.equal(pickBody.battleAction, 'guard')
  assert.equal(pickBody.round.slots[0].queuedAction, 'guard')

  // Start battle and verify Puolustusasento executed in the timeline!
  const start = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?admin=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pirstale-Admin': 'admin-test-tok' },
      body: JSON.stringify({ action: 'start_battle' }),
    }),
    env,
    engine,
  )
  assert.equal(start.status, 200)
  const started = await start.json()
  assert.equal(started.round.phase, 'REVEAL_AND_BATTLE')
  const guardEv = started.round.timeline.find((e) => e.kind === 'buff_ultimate' && e.ultName === 'Puolustusasento')
  assert.ok(guardEv, 'Expected Puolustusasento event in battle timeline')
})
