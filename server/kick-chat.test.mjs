import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { test } from 'node:test'
import { createKickChat } from './kick-chat.mjs'

test('player credentials alone never enable operator chat', () => {
  assert.equal(createKickChat({ env: { KICK_CLIENT_ID: 'player', KICK_CLIENT_SECRET: 'example' } }), null)
})
const url = 'https://api.example.org/api/chat/kick'
const env = {
  KICK_CHAT_CLIENT_ID: 'client', KICK_CHAT_CLIENT_SECRET: 'example-secret',
  KICK_CHAT_BROADCASTER_ID: '42', KICK_CHAT_REDIRECT_URI: url,
}
async function begin(chat) {
  const response = await chat.handle(new Request(`${url}?connect=1`))
  assert.equal(response.status, 302)
  const auth = new URL(response.headers.get('location'))
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /Secure/)
  assert.match(cookie, /SameSite=Lax/)
  assert.equal(auth.origin + auth.pathname, 'https://id.kick.com/oauth/authorize')
  assert.equal(auth.searchParams.get('redirect_uri'), url)
  assert.equal(auth.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(auth.searchParams.get('scope'), 'user:read channel:read chat:write events:subscribe')
  assert.ok(!auth.href.includes(env.KICK_CHAT_CLIENT_SECRET))
  const callback = `${url}?code=test-code&state=${auth.searchParams.get('state')}`
  return { callback, cookie: cookie.split(';')[0], challenge: auth.searchParams.get('code_challenge') }
}

test('operator PKCE is bound to the browser and the configured numeric owner, not the name', async t => {
  const chat = createKickChat({ env, onClaim: assert.fail })
  let requests = 0
  let verifier
  t.mock.method(globalThis, 'fetch', async (endpoint, opts) => {
    requests++
    if (endpoint === 'https://id.kick.com/oauth/token') {
      verifier = opts.body.get('code_verifier')
      return Response.json({ access_token: 'example-access', refresh_token: 'example-refresh', expires_in: 3600 })
    }
    if (endpoint === 'https://api.kick.com/public/v1/users') return Response.json({ data: [{ user_id: 43, name: 'Owner' }] })
    throw Error('unexpected')
  })
  chat.start()
  assert.equal(await chat.isLive(), false)
  await assert.rejects(chat.send('test'))
  const { callback, cookie, challenge } = await begin(chat)
  assert.equal((await chat.handle(new Request(callback))).status, 403)
  assert.equal(requests, 0)
  const finish = () => chat.handle(new Request(callback, { headers: { cookie } }))
  const result = await finish()
  assert.equal(result.status, 403)
  assert.equal(requests, 2)
  assert.equal(createHash('sha256').update(verifier).digest('base64url'), challenge)
  assert.doesNotMatch(await result.text(), /example-|test-code/)
  assert.equal((await finish()).status, 403)
  assert.equal(requests, 2)
  assert.equal(await chat.isLive(), false)
  chat.stop()
})
const event = 'chat.message.sent'
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 })
const pem = keys.publicKey.export({ type: 'spki', format: 'pem' })
const subscription = { broadcaster_user_id: 42, event, version: 1, method: 'webhook', id: 'sub' }

async function setup(t, overrides = {}) {
  const claims = []
  const chat = createKickChat({ env, onClaim: claim => claims.push(claim) })
  const state = {
    channels: [{ broadcaster_user_id: 42, stream: { is_live: true } }],
    subscriptions: [], sent: true, calls: [], expires: 3600, ...overrides,
  }
  t.mock.method(globalThis, 'fetch', async (endpoint, opts) => {
    const path = endpoint.replace('https://api.kick.com/public/v1/', '')
    state.calls.push({ path, ...opts })
    if (path === 'https://id.kick.com/oauth/token') {
      const refresh = opts.body.get('grant_type') === 'refresh_token'
      return Response.json({ access_token: refresh ? 'renewed' : 'access', refresh_token: 'refresh', scope: state.scope, expires_in: refresh ? 3600 : state.expires })
    }
    if (path === 'users') return Response.json({ data: [{ user_id: 42 }] })
    if (path === 'public-key') return Response.json({ data: { public_key: state.key ?? pem } })
    if (path === 'events/subscriptions') {
      if (opts.method === 'GET') return Response.json({ data: state.subscriptions })
      if (state.denied) return Response.json({ data: [{ name: event, version: 1, error: 'denied' }] })
      state.subscriptions.push(subscription)
      return Response.json({ data: [{ name: event, version: 1, subscription_id: 'sub' }] })
    }
    if (path === 'channels?broadcaster_user_id=42') return Response.json({ data: state.channels })
    if (path === 'chat') return Response.json({ data: { is_sent: state.sent } })
    throw Error(`unexpected ${path}`)
  })
  chat.start()
  t.after(() => chat.stop())
  const { callback, cookie } = await begin(chat)
  const response = await chat.handle(new Request(callback, { headers: { cookie } }))
  return { chat, claims, state, response }
}

test('requires a valid key and confirmed chat subscription before reporting the exact channel live', async t => {
  const { chat, state, response } = await setup(t)
  assert.equal(response.status, 200)
  assert.equal(await chat.isLive(), true)
  const post = state.calls.find(c => c.path === 'events/subscriptions' && c.method === 'POST')
  assert.deepEqual(JSON.parse(post.body), { events: [{ name: event, version: 1 }], method: 'webhook' })
  assert.ok(state.calls.some(c => c.path === 'public-key'))
  state.channels = [{ broadcaster_user_id: 42, stream: { is_live: false } }, { broadcaster_user_id: 43, stream: { is_live: true } }]
  assert.equal(await chat.isLive(), false)
  state.channels = null
  assert.equal(await chat.isLive(), false)
  chat.stop()
  assert.equal(await chat.isLive(), false)
})

test('a per-event error in HTTP 200 leaves chat unavailable', async t => {
  const { response, chat } = await setup(t, { denied: true })
  assert.equal(response.status, 502)
  assert.equal(await chat.isLive(), false)
  await assert.rejects(chat.send('test'))
})

test('sends on the authorized channel only, refreshes once in parallel, requires is_sent', async t => {
  const { chat, state } = await setup(t, { subscriptions: [subscription], expires: 10 })
  const [live] = await Promise.all([chat.isLive(), chat.send('Arvonta!')])
  assert.equal(live, true)
  const renewals = state.calls.filter(c => c.body instanceof URLSearchParams && c.body.get('grant_type') === 'refresh_token')
  assert.equal(renewals.length, 1)
  assert.equal(renewals[0].body.get('refresh_token'), 'refresh')
  const post = state.calls.find(c => c.path === 'chat')
  assert.equal(post.headers.Authorization, 'Bearer renewed')
  assert.deepEqual(JSON.parse(post.body), { type: 'user', broadcaster_user_id: 42, content: 'Arvonta!' })
  assert.equal(state.calls.filter(c => c.path === 'events/subscriptions' && c.method === 'POST').length, 0)
  state.sent = false
  await assert.rejects(chat.send('Viesti'), /Kick chat send failed/)
  chat.stop()
  await assert.rejects(chat.send('Viesti'))
})

function delivery({ data = {}, headers = {}, time = Date.now(), modify = '', key = keys.privateKey, id = '01HXYZ' } = {}) {
  const timestamp = new Date(time).toISOString()
  const body = JSON.stringify({ message_id: 'msg-1', broadcaster: { user_id: 42 },
    sender: { is_anonymous: false, user_id: 71, username: 'Maija' }, content: '!claim', created_at: timestamp, ...data }, null, 2)
  const signature = sign('RSA-SHA256', Buffer.from(`${id}.${timestamp}.${body}`), key)
  return new Request(url, { method: 'POST', body: body + modify, headers: {
    'Kick-Event-Message-Id': id, 'Kick-Event-Message-Timestamp': timestamp,
    'Kick-Event-Type': event, 'Kick-Event-Version': '1', 'Kick-Event-Subscription-Id': 'sub',
    'Kick-Event-Signature': signature.toString('base64'), ...headers,
  } })
}

test('verifies raw bytes and emits the sender ID and original chat time only once', async t => {
  const { chat, claims } = await setup(t)
  const at = Date.now() - 1500
  const data = { created_at: new Date(at).toISOString(), replies_to: { sender: { user_id: 100 } } }
  assert.equal((await chat.handle(delivery({ modify: ' ' }))).status, 401)
  assert.equal((await chat.handle(delivery({ headers: { 'Kick-Event-Message-Id': 'changed' } }))).status, 401)
  assert.equal((await chat.handle(delivery({ time: Date.now() - 600_000 }))).status, 401)
  assert.equal((await chat.handle(delivery({ time: Date.now() + 600_000 }))).status, 401)
  for (const id of ['one', 'one', 'two']) assert.equal((await chat.handle(delivery({ id, data }))).status, 204)
  assert.deepEqual(claims, [{ id: '71', name: 'Maija', messageId: 'msg-1', at }])
})

test('ignores wrong channel, event, subscription, anonymous, unsafe and inexact chat payloads', async t => {
  const { chat, claims } = await setup(t)
  for (const headers of [{ 'Kick-Event-Type': 'channel.followed' }, { 'Kick-Event-Version': '2' }, { 'Kick-Event-Subscription-Id': 'other' }]) {
    await chat.handle(delivery({ headers }))
  }
  for (const data of [{ content: '!CLAIM' }, { content: ' !claim' }, { content: '!claim x' }, { content: '!claim\n' },
    { broadcaster: { user_id: 43 } }, { sender: { user_id: 77, username: 'Maija', is_anonymous: true } },
    { sender: { username: 'Maija' } }, { sender: { user_id: 0 } }, { sender: { user_id: Number.MAX_SAFE_INTEGER + 1 } },
    { created_at: new Date(0).toISOString() }, { created_at: 'invalid' }, { message_id: '' }]) {
    assert.equal((await chat.handle(delivery({ data }))).status, 204)
  }
  assert.deepEqual(claims, [])
})

test('missing chat permission prevents readiness even with an otherwise valid login', async t => {
  const { chat, response } = await setup(t, { scope: 'user:read events:subscribe channel:read' })
  assert.equal(response.status, 502)
  assert.equal(await chat.isLive(), false)
})

test('reloads a rotated public key before the next raffle without accepting forged payloads', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const { chat, state, claims } = await setup(t)
  const replacement = generateKeyPairSync('rsa', { modulusLength: 2048 })
  state.key = replacement.publicKey.export({ type: 'spki', format: 'pem' })
  t.mock.timers.tick(600_000)
  assert.equal(await chat.isLive(), true)
  assert.equal((await chat.handle(delivery())).status, 401)
  assert.equal((await chat.handle(delivery({ key: replacement.privateKey }))).status, 204)
  assert.equal(claims.length, 1)
})
