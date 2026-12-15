import test from 'node:test'
import assert from 'node:assert/strict'
import { playerLoginRequest, workshopRequest } from '../worker/workshop-api.ts'
import { checkStreamDemo } from '../scripts/check-stream-demo.mjs'

const origin = 'https://omaquu.github.io'
const base = origin + '/pirstale/'
const api = 'https://pirstale-api.omaquu.com'
const html = '<div id="root"></div><script type="module" crossorigin src="/pirstale/assets/index-Test.js"></script>'
const moduleResponse = text => new Response(text, { headers: { 'Content-Type': 'text/javascript' } })
const page = text => new Response(text, { headers: { 'Content-Type': 'text/html' } })
const config = {
  TWITCH_CLIENT_ID: 'fixture-twitch', TWITCH_CLIENT_SECRET: 'fixture-only',
  KICK_CLIENT_ID: 'fixture-kick', KICK_CLIENT_SECRET: 'fixture-only', PLAYER_SESSION_SECRET: 'fixture-only',
}

// Exercise the real read-only handlers without a database or any provider traffic.
async function fixture(request) {
  const url = new URL(request.url)
  if (request.url === base + 'assets/index-Test.js') return moduleResponse(`const base="${api}", path="/api/workshop/table";import("./PlayerHub-X.js")`)
  if (request.url === base + 'assets/PlayerHub-X.js') return moduleResponse('import "./playerProfile-Y.js"')
  if (request.url === base + 'assets/playerProfile-Y.js') return moduleResponse('"/api/auth/player?provider=";"Kirjaudu Twitchillä";"Kirjaudu Kickillä"')
  if (url.origin === origin) return page(html)
  if (url.pathname === '/api/auth/player') return playerLoginRequest(request, config)
  if (request.method === 'OPTIONS') return workshopRequest(request, config)
  throw Error('unexpected request')
}

test('Pages player, OBS and admin, compiled API, both providers and CORS; no login or table GET', async () => {
  const calls = []
  const result = await checkStreamDemo(async (url, init) => {
    const request = new Request(url, init)
    calls.push(request)
    return fixture(request)
  })
  assert.ok(result.length > 0 && result.every(row => row.ok), JSON.stringify(result))
  assert.doesNotMatch(JSON.stringify(result), /fixture/)
  assert.deepEqual(calls.map(r => `${r.method} ${r.url}`).sort(), [
    ...['play/', 'overlay/?obs=1', 'admin/', 'assets/index-Test.js', 'assets/PlayerHub-X.js', 'assets/playerProfile-Y.js'].map(path => 'GET ' + base + path),
    ...['twitch', 'kick'].flatMap(provider => ['GET', 'OPTIONS'].map(method => `${method} ${api}/api/auth/player?provider=${provider}`)),
    `OPTIONS ${api}/api/workshop/table`,
  ].sort())
  for (const request of calls) {
    assert.equal(request.redirect, 'manual')
    assert.equal(request.credentials, 'omit')
    assert.equal(request.body, null)
    assert.equal(request.headers.has('authorization'), false)
    if (request.url.startsWith(api)) assert.equal(request.headers.get('origin'), origin)
    if (request.method === 'OPTIONS') {
      const table = request.url.endsWith('/table')
      assert.equal(request.headers.get('access-control-request-method'), table ? 'GET' : 'POST')
      assert.equal(request.headers.get('access-control-request-headers'), table ? 'authorization' : 'content-type')
    }
  }
})

async function failures(change) {
  const results = await checkStreamDemo(async (url, init) => {
    const request = new Request(url, init)
    return change(request, await fixture(request))
  })
  assert.doesNotMatch(JSON.stringify(results), /fixture/)
  return results.filter(row => !row.ok)
}

test('missing config fails the provider even when preflight succeeds', async () => {
  const failed = await failures((req, res) => req.url.endsWith('=kick') ? playerLoginRequest(req, {}) : res)
  assert.equal(failed.length, 1)
  assert.match(failed[0].label, /kick/)
  assert.match(failed[0].reason, /503.*KICK_CLIENT_ID.*KICK_CLIENT_SECRET.*PLAYER_SESSION_SECRET/)
})

test('reject mismatched callbacks, extra scopes, empty IDs, unexpected fields or cached config', async () => {
  for (const change of [{ redirect: base + 'play' }, { authorize: 'https://fixture.invalid' }, { scope: 'chat:read' }, { id: ' ' }, { secret: 'fixture' }, null]) {
    const failed = await failures(async (req, res) => {
      if (!req.url.endsWith('=twitch') || req.method !== 'GET') return res
      const headers = new Headers(res.headers)
      if (!change) headers.delete('cache-control')
      return Response.json({ ...await res.json(), ...change }, { headers })
    })
    assert.equal(failed.length, 1)
    assert.match(failed[0].label, /twitch/)
  }
})

test('CORS must work for both JSON callback and authenticated player profile', async () => {
  const failed = await failures((req, res) => {
    if (req.method === 'OPTIONS') res.headers.delete('access-control-allow-headers')
    if (req.url.endsWith('=kick')) res.headers.set('access-control-allow-origin', '*')
    return res
  })
  assert.equal(failed.length, 4)
  assert.ok(failed.every(row => /CORS/.test(row.reason)))
})

test('fail closed on untrusted script paths, unexpected bundles, external redirects and network errors', async () => {
  for (const invalid of [() => page(html.replace('/pirstale/', 'https://fixture.invalid/pirstale/')), () => Response.redirect('https://fixture.invalid'), () => { throw Error('fixture') }]) {
    const failed = await failures((req, res) => req.url === base + 'play/' ? invalid() : res)
    assert.match(failed[0].label, /play/)
  }
  const failed = await failures((req, res) => {
    if (req.url.endsWith('/admin/')) return page(html.replace('index-Test', 'index-Stale'))
    if (req.url.endsWith('index-Test.js')) return moduleResponse('const api="https://fixture.invalid"')
    return res
  })
  assert.equal(failed.length, 2)
})
