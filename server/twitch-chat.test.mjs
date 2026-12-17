import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, existsSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as api from './twitch-chat.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'twitch-chat-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const env = {
    TWITCH_CHAT_ENABLED: '1', TWITCH_CHAT_BROADCASTER_LOGIN: 'streamer',
    TWITCH_CLIENT_ID: 'client', TWITCH_CLIENT_SECRET: 'secret',
    PIRSTALE_SQLITE_PATH: join(dir, 'test.sqlite'),
  }
  return { env, file: join(dir, 'twitch-chat', 'tokens.json') }
}

test('requires explicit opt-in and waits offline without a grant', async t => {
  const { env, file } = fixture(t)
  assert.equal(api.createTwitchChat({ env: { ...env, TWITCH_CHAT_ENABLED: '0' } }), null)
  const chat = api.createTwitchChat({ env, fetch: () => assert.fail(), WebSocket: class { constructor() { assert.fail() } } })
  t.after(() => chat.stop())
  await chat.start()
  assert.equal(await chat.isLive(), false)
  await assert.rejects(chat.roster())
  await assert.rejects(chat.send('test'))
  assert.equal(existsSync(file), false)
})

const scopes = ['moderator:read:chatters', 'user:read:chat', 'user:write:chat']
const profile = { client_id: 'client', login: 'streamer', user_id: '123', scopes, expires_in: 14400 }
const token = { access_token: 'access', refresh_token: 'rotate&+', expires_in: 14400 }
const callback = 'http://localhost:8799/api/chat/twitch'

function setup(env, user = profile) {
  const requests = []
  const flow = api.createChatAuthorization({ env, fetch: async (url, options) => {
    requests.push({ url, ...options })
    return Response.json(url.endsWith('/token') ? token : user)
  } })
  const url = new URL(flow.url)
  const state = url.searchParams.get('state')
  return { requests, url, finish: (value = state) => flow.finish(new URL(`${callback}?code=example&state=${value}`)) }
}

test('one-use loopback grant exchanges code server-side and persists only validated tokens', async t => {
  const { env, file } = fixture(t)
  const { url, finish, requests } = setup(env)
  const q = url.searchParams
  assert.equal(url.origin + url.pathname, 'https://id.twitch.tv/oauth2/authorize')
  assert.equal(q.get('client_id'), 'client')
  assert.equal(q.get('redirect_uri'), callback)
  assert.equal(q.get('response_type'), 'code')
  assert.deepEqual(q.get('scope').split(' ').sort(), scopes)
  assert.ok(!url.href.includes('secret'))
  assert.match(q.get('state'), /^[0-9a-f]{64}$/)
  assert.notEqual(q.get('state'), setup(env).url.searchParams.get('state'))
  await assert.rejects(finish('x'.repeat(64)))
  assert.equal(requests.length, 0)
  await finish()
  await assert.rejects(finish())
  assert.equal(requests.length, 2)
  assert.equal(requests[0].url, 'https://id.twitch.tv/oauth2/token')
  assert.equal(requests[0].redirect, 'error')
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].body.get('code'), 'example')
  assert.equal(requests[0].body.get('redirect_uri'), callback)
  assert.equal(requests[0].body.get('client_secret'), 'secret')
  assert.equal(requests[1].url, 'https://id.twitch.tv/oauth2/validate')
  assert.equal(requests[1].headers.Authorization, 'OAuth access')
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { user_id: '123', access_token: 'access', refresh_token: 'rotate&+' })
  if (process.getuid) assert.equal(statSync(file).mode & 0o777, 0o600)
})

test('never installs wrong channel, app, ID, expired or underscoped authorization', async t => {
  const { env, file } = fixture(t)
  for (const bad of [{ login: 'other' }, { client_id: 'other' }, { user_id: 'user' }, { expires_in: 0 }, { scopes: scopes.slice(1) }]) {
    await assert.rejects(setup(env, { ...profile, ...bad }).finish())
    assert.equal(existsSync(file), false)
  }
  t.mock.timers.enable({ apis: ['Date'] })
  const expired = setup(env)
  t.mock.timers.tick(301000)
  await assert.rejects(expired.finish())
  assert.equal(expired.requests.length, 0)
})

const flush = () => new Promise(resolve => setImmediate(resolve))
const condition = { user_id: '123', broadcaster_user_id: '123' }
const subscription = { id: 'sub', type: 'channel.chat.message', version: '1', status: 'enabled', condition }
const session = { id: 'session', status: 'connected', keepalive_timeout_seconds: 10 }
const stream = { user_id: '123', type: 'live' }

async function harness(t, opts = {}) {
  const { env, file } = fixture(t)
  await setup(env).finish()
  const requests = [], sockets = [], claims = []
  const responses = {
    '/oauth2/validate': profile,
    '/helix/eventsub/subscriptions': { data: [subscription] },
    '/helix/streams': { data: [stream] }, ...opts.responses,
  }
  class Socket extends EventTarget {
    constructor(url) {
      super()
      this.url = url
      sockets.push(this)
    }
    close() { this.closed = true; this.dispatchEvent(new Event('close')) }
    async emit(message_type, payload, extra = {}) {
      const metadata = { message_type, message_timestamp: new Date().toISOString(), ...extra }
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ metadata, payload }) }))
      await flush()
    }
  }
  const chat = api.createTwitchChat({
    env, WebSocket: Socket, onClaim: opts.onClaim ?? (claim => claims.push(claim)),
    fetch: async (target, options) => {
      const url = new URL(target)
      requests.push({ url, ...options })
      const reply = responses[url.pathname]
      const value = typeof reply === 'function' ? await reply(url, options) : reply
      return value instanceof Response ? value : Response.json(value, { status: url.pathname.endsWith('subscriptions') ? 202 : 200 })
    },
  })
  t.after(() => chat.stop())
  await chat.start()
  const socket = sockets[0]
  return { file, chat, sockets, requests, claims, responses, socket, welcome: () => socket.emit('session_welcome', { session }) }
}

test('validates at startup, subscribes once on welcome, requires connected live channel', async t => {
  const { chat, requests, socket, responses, welcome } = await harness(t)
  await chat.start()
  assert.equal(await chat.isLive(), false)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url.pathname, '/oauth2/validate')
  assert.equal(socket.url, 'wss://eventsub.wss.twitch.tv/ws')
  await welcome()
  assert.equal(requests[1].url.href, 'https://api.twitch.tv/helix/eventsub/subscriptions')
  assert.equal(requests[1].method, 'POST')
  assert.deepEqual(JSON.parse(requests[1].body), {
    type: 'channel.chat.message', version: '1', condition, transport: { method: 'websocket', session_id: session.id },
  })
  assert.equal(await chat.isLive(), true)
  assert.equal(requests[2].url.href, 'https://api.twitch.tv/helix/streams?user_id=123')
  assert.equal(requests[2].headers.Authorization, 'Bearer access')
  assert.equal(requests[2].headers['Client-Id'], 'client')
  for (const data of [[], [{ ...stream, user_id: '456' }], [{ ...stream, type: '' }]]) {
    responses['/helix/streams'] = { data }
    assert.equal(await chat.isLive(), false)
  }
  responses['/helix/streams'] = { data: [stream] }
  socket.close()
  assert.equal(await chat.isLive(), false)
})

test('wrong account at startup never opens a socket; failed subscription never enables draws', async t => {
  const bad = await harness(t, { responses: { '/oauth2/validate': { ...profile, user_id: '456' } } })
  assert.equal(bad.sockets.length, 0)
  const h = await harness(t, { responses: { '/helix/eventsub/subscriptions': new Response('', { status: 403 }) } })
  await h.welcome()
  assert.equal(await h.chat.isLive(), false)
  assert.ok(h.socket.closed)
})

test('paginates all chatters by stable ID, deduplicates overlap and refuses partial results', async t => {
  const { chat, welcome, responses, requests } = await harness(t)
  await welcome()
  const first = { user_id: '777', user_login: 'alpha', user_name: 'Alpha' }
  const last = { user_id: '888', user_login: 'beta', user_name: 'Beta' }
  const path = '/helix/chat/chatters'
  responses[path] = url => url.searchParams.has('after')
    ? { data: [first, last], pagination: {} }
    : { data: [first], pagination: { cursor: 'a+b=' } }
  assert.deepEqual(await chat.roster(), [{ id: '777', name: 'Alpha' }, { id: '888', name: 'Beta' }])
  assert.deepEqual(Object.fromEntries(requests.at(-1).url.searchParams), {
    first: '1000', broadcaster_id: '123', moderator_id: '123', after: 'a+b=',
  })
  let calls = 0
  responses[path] = () => ++calls > 2 ? { data: [] } : { data: [first], pagination: { cursor: 'stuck' } }
  await assert.rejects(chat.roster())
  assert.equal(calls, 2)
  responses[path] = { data: [{ ...last, user_id: 'beta' }], pagination: {} }
  await assert.rejects(chat.roster())
})

test('sends as broadcaster only and rejects Twitch drops, invalid text, HTTP and transport failures without leaking', async t => {
  const { chat, welcome, responses, requests } = await harness(t)
  await welcome()
  const path = '/helix/chat/messages'
  responses[path] = { data: [{ is_sent: true }] }
  for (const bad of ['', 'a'.repeat(501)]) await assert.rejects(chat.send(bad))
  await chat.send('Hei!')
  assert.equal(requests.at(-1).method, 'POST')
  assert.deepEqual(JSON.parse(requests.at(-1).body), { broadcaster_id: '123', sender_id: '123', message: 'Hei!' })
  for (const response of [{ data: [{ is_sent: false }] }, new Response('secret', { status: 429 }), () => { throw Error('secret') }]) {
    responses[path] = response
    await assert.rejects(chat.send('Test'), e => !String(e).includes('secret'))
  }
})

const event = {
  broadcaster_user_id: '123', chatter_user_id: '456', chatter_user_name: 'Viewer',
  message_id: 'chat-id', message: { text: '!claim' }, source_broadcaster_user_id: null,
}
function notify(socket, changes = {}, sub = subscription, metadata = {}) {
  return socket.emit('notification', { subscription: sub, event: { ...event, ...changes } }, {
    subscription_type: subscription.type, subscription_version: '1', message_id: 'delivery', ...metadata,
  })
}

test('exact local subscription claim only; immutable Twitch ID, timestamp and bounded replay protection', async t => {
  const { claims, socket, welcome } = await harness(t)
  await notify(socket)
  await welcome()
  for (const text of ['!Claim', ' !claim', '!claim ', '!claim\n', '!claim now', '@me !claim']) {
    await notify(socket, { message: { text } })
  }
  for (const bad of [{ broadcaster_user_id: '888' }, { source_broadcaster_user_id: '888' }, { message_id: '' }, { chatter_user_id: 'viewer' }]) {
    await notify(socket, bad)
  }
  for (const bad of [{ id: 'foreign' }, { type: 'channel.follow' }, { condition: { ...condition, user_id: '456' } }]) {
    await notify(socket, {}, { ...subscription, ...bad })
  }
  await notify(socket, {}, subscription, { message_timestamp: 'bad' })
  await notify(socket, {}, subscription, { message_timestamp: new Date(Date.now() - 700000).toISOString() })
  assert.deepEqual(claims, [])
  const at = Date.now() - 321
  await notify(socket, {}, subscription, { message_timestamp: new Date(at).toISOString() })
  await notify(socket)
  assert.deepEqual(claims, [{ id: '456', name: 'Viewer', messageId: 'chat-id', at }])
})

test('sync errors and rejected promises from onClaim never abort chat or escape', async t => {
  let count = 0
  const h = await harness(t, { onClaim() {
    if (++count === 1) throw Error('sync')
    return Promise.reject(Error('async'))
  } })
  await h.welcome()
  await notify(h.socket)
  await notify(h.socket, { message_id: 'new' })
  assert.equal(count, 2)
  assert.equal(await h.chat.isLive(), true)
})

test('concurrent 401s rotate once, validate and persist the replacement, then retry once', async t => {
  const h = await harness(t)
  await h.welcome()
  h.responses['/helix/streams'] = (_, opts) => opts.headers.Authorization === 'Bearer renewed'
    ? { data: [stream] } : new Response('', { status: 401 })
  h.responses['/oauth2/token'] = { access_token: 'renewed', refresh_token: 'new-refresh' }
  assert.deepEqual(await Promise.all([h.chat.isLive(), h.chat.isLive()]), [true, true])
  const rotations = h.requests.filter(r => r.url.pathname === '/oauth2/token')
  assert.equal(rotations.length, 1)
  assert.equal(rotations[0].body.get('refresh_token'), 'rotate&+')
  assert.equal(rotations[0].body.get('grant_type'), 'refresh_token')
  assert.deepEqual(JSON.parse(readFileSync(h.file, 'utf8')), { access_token: 'renewed', refresh_token: 'new-refresh', user_id: '123' })
  h.responses['/helix/streams'] = () => new Response('', { status: 401 })
  h.responses['/oauth2/token'] = () => new Response('', { status: 400 })
  assert.equal(await h.chat.isLive(), false)
  assert.ok(h.socket.closed)
})

test('expired grant refreshes on boot, hourly validation drops access on identity change', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let calls = 0
  const h = await harness(t, { responses: {
    '/oauth2/validate': () => ++calls === 1 ? new Response('', { status: 401 }) : profile,
    '/oauth2/token': { access_token: 'renewed', refresh_token: 'new-refresh' },
  } })
  assert.equal(calls, 2)
  await h.welcome()
  assert.equal(h.requests.at(-1).headers.Authorization, 'Bearer renewed')
  h.responses['/oauth2/validate'] = { ...profile, user_id: '999' }
  for (let i = 0; i < 360 && !h.socket.closed; i++) {
    t.mock.timers.tick(10000)
    await h.socket.emit('session_keepalive', {})
  }
  assert.equal(h.requests.filter(r => r.url.pathname === '/oauth2/validate').length, 3)
  assert.ok(h.socket.closed)
})

test('Twitch handoff keeps old session until welcome, no duplicate subscription, revocation fails closed', async t => {
  const h = await harness(t)
  await h.welcome()
  const url = 'wss://eventsub.wss.twitch.tv/ws?reconnect=a%2Bb'
  await h.socket.emit('session_reconnect', { session: { ...session, reconnect_url: url } })
  const next = h.sockets[1]
  assert.equal(next.url, url)
  assert.ok(!h.socket.closed)
  await notify(h.socket)
  await next.emit('session_welcome', { session: { ...session, id: 'moved' } })
  assert.ok(h.socket.closed)
  await notify(h.socket, { message_id: 'old' })
  await notify(next, { message_id: 'new' })
  assert.deepEqual(h.claims.map(c => c.messageId), ['chat-id', 'new'])
  assert.equal(h.requests.filter(r => r.url.pathname.endsWith('/subscriptions')).length, 1)
  await next.emit('revocation', { subscription })
  assert.equal(await h.chat.isLive(), false)
  assert.ok(next.closed)
})

test('timeouts reconnect from scratch, unsafe reconnect URL ignored, stop cancels pending retry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const h = await harness(t)
  await h.welcome()
  t.mock.timers.tick(8000)
  await h.socket.emit('session_keepalive', {})
  t.mock.timers.tick(8000)
  assert.ok(!h.socket.closed)
  t.mock.timers.tick(4000)
  assert.ok(h.socket.closed)
  t.mock.timers.tick(3000)
  await flush()
  const next = h.sockets[1]
  await next.emit('session_welcome', { session })
  await next.emit('session_reconnect', { session: { reconnect_url: 'wss://eventsub.wss.twitch.tv.evil.example/' } })
  assert.ok(next.closed)
  h.chat.stop()
  t.mock.timers.tick(70000)
  await flush()
  assert.equal(h.sockets.length, 2)
})

test('operator callback listens on loopback only, protects state and rejects wrong host/requests', async t => {
  const { env, file } = fixture(t)
  const { listen } = await import('../scripts/twitch-chat-setup.mjs')
  const { request } = await import('node:http')
  const server = await listen({ env, port: 0, fetch: async url => Response.json(url.endsWith('/token') ? token : profile) })
  t.after(() => server.close())
  const { address, port } = server.address()
  assert.equal(address, '127.0.0.1')
  function get(path, host = 'localhost:8799') {
    return new Promise((resolve, reject) => {
      request({ host: address, port, path, headers: { Host: host } }, res => {
        let text = ''
        res.on('data', chunk => { text += chunk })
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
      }).on('error', reject).end()
    })
  }
  assert.equal((await get('/start', 'wrong.example')).status, 403)
  const start = await get('/start')
  assert.equal(start.status, 302)
  const state = new URL(start.headers.location).searchParams.get('state')
  assert.equal(start.headers['cache-control'], 'no-store')
  assert.equal(start.headers['referrer-policy'], 'no-referrer')
  assert.equal((await get('/api/chat/twitch?state=bad&code=x')).status, 400)
  assert.equal(existsSync(file), false)
  const ok = await get(`/api/chat/twitch?state=${state}&code=example`)
  assert.equal(ok.status, 200)
  assert.doesNotMatch(ok.text, /access|secret|example|rotate/)
  assert.ok(!ok.text.includes(state))
  assert.equal(existsSync(file), true)
  assert.equal(server.listening, false)
})

test('binds authorization code to a per-request PKCE verifier kept off the front channel', async t => {
  const { createHash } = await import('node:crypto')
  const { env } = fixture(t)
  const flow = setup(env)
  assert.equal(flow.url.searchParams.get('code_challenge_method'), 'S256')
  await flow.finish()
  const verifier = flow.requests[0].body.get('code_verifier')
  assert.match(verifier, /^[A-Za-z0-9_-]{43,128}$/)
  assert.ok(!flow.url.href.includes(verifier))
  assert.equal(flow.url.searchParams.get('code_challenge'), createHash('sha256').update(verifier).digest('base64url'))
})

test('safe operator status identifies when subscription actually succeeds, no secrets or payloads', async t => {
  const logs = []
  t.mock.method(console, 'info', (...args) => logs.push(args))
  const h = await harness(t)
  assert.deepEqual(logs, [])
  await h.welcome()
  assert.deepEqual(logs, [['twitch_chat_connected']])
})
