import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { createRaidEngine, workshopRequest } from '../worker/workshop-api.ts'

const SECRET = 'test-chat-secret-1234567890'
const b64u = (bytes) => Buffer.from(bytes).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

function makeEnv() {
  const raw = new DatabaseSync(':memory:')
  const migrations = new URL('../migrations/', import.meta.url)
  for (const migration of readdirSync(migrations).sort()) {
    raw.exec(readFileSync(new URL(migration, migrations), 'utf8'))
  }
  const DB = createSqliteD1(raw)
  const env = { DB, PLAYER_SESSION_SECRET: SECRET }
  const engine = createRaidEngine(env)
  return { raw, DB, env, engine }
}

async function authHeader(profileId, name) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const data64 = b64u(enc.encode(JSON.stringify({ profileId, name, provider: 'twitch', exp: Date.now() + 60000 })))
  const sig = b64u(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data64))))
  return { Authorization: `Player ${data64}.${sig}` }
}

test('player chat persists across restarts, filters channels, rejects guests and rate-limits', async () => {
  const { DB, env, engine } = makeEnv()
  const p1 = '11111111-1111-5111-8111-111111111111'
  const p2 = '22222222-2222-5222-8222-222222222222'

  // Guest can read empty chat
  const res0 = await workshopRequest(new Request('https://pirstale.test/api/workshop/table?chat=1'), env, engine)
  assert.equal(res0.status, 200)
  const body0 = await res0.json()
  assert.deepEqual(body0.messages, [])

  // Guest cannot post
  const guestPost = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?chat=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'general', text: 'Moi!' }),
    }),
    env,
    engine,
  )
  assert.equal(guestPost.status, 401)

  // Authenticated player posts to general
  const h1 = await authHeader(p1, 'omaquu')
  const post1 = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?chat=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h1 },
      body: JSON.stringify({ channel: 'general', text: '  Hyvä   kierros!\n' }),
    }),
    env,
    engine,
  )
  assert.equal(post1.status, 200)
  const b1 = await post1.json()
  assert.equal(b1.ok, true)
  assert.equal(b1.message.name, 'omaquu')
  assert.equal(b1.message.channel, 'general')
  assert.equal(b1.message.text, 'Hyvä kierros!')

  // Immediate second message from same player hits cooldown (429)
  const spam = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?chat=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h1 },
      body: JSON.stringify({ channel: 'general', text: 'spam' }),
    }),
    env,
    engine,
  )
  assert.equal(spam.status, 429)

  // Second player posts to guild channel
  const h2 = await authHeader(p2, 'roippe')
  const post2 = await workshopRequest(
    new Request('https://pirstale.test/api/workshop/table?chat=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h2 },
      body: JSON.stringify({ channel: 'guild', text: 'Kuka heittää seuraavaks?' }),
    }),
    env,
    engine,
  )
  assert.equal(post2.status, 200)

  // New engine instance on same DB still reads persisted messages & filters channel
  const engine2 = createRaidEngine({ DB, PLAYER_SESSION_SECRET: SECRET })
  const resAll = await workshopRequest(new Request('https://pirstale.test/api/workshop/table?chat=1'), env, engine2)
  const allBody = await resAll.json()
  assert.equal(allBody.messages.length, 2)

  const resGuild = await workshopRequest(new Request('https://pirstale.test/api/workshop/table?chat=1&channel=guild'), env, engine2)
  const guildBody = await resGuild.json()
  assert.equal(guildBody.messages.length, 1)
  assert.equal(guildBody.messages[0].name, 'roippe')
})
