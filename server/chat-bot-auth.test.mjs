import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createChatBotManager } from './chat-bot-auth.mjs'

const cors = { 'Access-Control-Allow-Origin': 'https://omaquu.github.io' }

test('chat-bot-auth enforces admin token, persists Twitch and Kick grants, and sends test messages', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pirstale-chatbot-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))

  const sent = []
  const fakeFetch = async (url, opts) => {
    const u = String(url)
    if (u === 'https://id.twitch.tv/oauth2/token') {
      return Response.json({ access_token: 'tw-acc-1', refresh_token: 'tw-ref-1', expires_in: 3600 })
    }
    if (u === 'https://id.twitch.tv/oauth2/validate') {
      return Response.json({
        client_id: 'tw-client',
        login: 'omaquu',
        user_id: '123456',
        scopes: ['moderator:read:chatters', 'user:read:chat', 'user:write:chat'],
        expires_in: 3600,
      })
    }
    if (u === 'https://api.twitch.tv/helix/chat/messages') {
      sent.push({ provider: 'twitch', body: JSON.parse(opts.body) })
      return Response.json({ data: [{ is_sent: true }] })
    }
    if (u === 'https://id.kick.com/oauth/token') {
      return Response.json({ access_token: 'kk-acc-1', refresh_token: 'kk-ref-1', expires_in: 3600 })
    }
    if (u === 'https://api.kick.com/public/v1/users') {
      return Response.json({ data: [{ user_id: 778899, name: 'OmaquuKick' }] })
    }
    if (u === 'https://api.kick.com/public/v1/events/subscriptions') {
      return Response.json({ data: [] })
    }
    if (u === 'https://api.kick.com/public/v1/chat') {
      sent.push({ provider: 'kick', body: JSON.parse(opts.body) })
      return Response.json({ data: { is_sent: true } })
    }
    return new Response(null, { status: 404 })
  }

  const env = {
    PIRSTALE_ADMIN_TOKEN: 'admin-secret',
    PIRSTALE_CHAT_BOT_DIR: dir,
    TWITCH_CLIENT_ID: 'tw-client',
    TWITCH_CLIENT_SECRET: 'tw-secret',
    KICK_CLIENT_ID: 'kk-client',
    KICK_CLIENT_SECRET: 'kk-secret',
    PLAYER_REDIRECT_URI: 'https://omaquu.github.io/pirstale/play/',
  }

  const mgr = createChatBotManager({ env, fetchImpl: fakeFetch, WebSocketImpl: null })
  const adminHeaders = { 'X-Pirstale-Admin': 'admin-secret', 'Content-Type': 'application/json' }
  const verifier = 'a'.repeat(64)

  const denied = await mgr.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1'), cors)
  assert.equal(denied.status, 403)

  const initial = await (await mgr.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', { headers: adminHeaders }), cors)).json()
  assert.equal(initial.twitch.available, true)
  assert.equal(initial.twitch.connected, false)
  assert.equal(initial.kick.available, true)
  assert.equal(initial.kick.connected, false)

  const twRes = await mgr.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'connect', provider: 'twitch', code: 'tw-code', verifier }),
  }), cors)
  assert.equal(twRes.status, 200)
  const twBody = await twRes.json()
  assert.equal(twBody.status.twitch.connected, true)
  assert.equal(twBody.status.twitch.login, 'omaquu')

  const kkRes = await mgr.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'connect', provider: 'kick', code: 'kk-code', verifier }),
  }), cors)
  assert.equal(kkRes.status, 200)
  const kkBody = await kkRes.json()
  assert.equal(kkBody.status.kick.connected, true)
  assert.equal(kkBody.status.kick.name, 'OmaquuKick')

  // Reload from disk to verify persistence across restarts
  const reloaded = createChatBotManager({ env, fetchImpl: fakeFetch, WebSocketImpl: null })
  assert.deepEqual(reloaded.connectedProviders(), ['twitch', 'kick'])

  const testRes = await reloaded.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'test', provider: 'both' }),
  }), cors)
  assert.equal(testRes.status, 200)
  assert.equal(sent.length, 2)
  assert.equal(sent[0].provider, 'twitch')
  assert.equal(sent[1].provider, 'kick')

  // Disable Kick messages only — Twitch must still receive messages, and setting must persist across reload
  const muteKickRes = await reloaded.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'messages', provider: 'kick', enabled: false }),
  }), cors)
  assert.equal(muteKickRes.status, 200)
  const muteKickBody = await muteKickRes.json()
  assert.equal(muteKickBody.status.twitch.messagesEnabled, true)
  assert.equal(muteKickBody.status.kick.messagesEnabled, false)
  assert.equal(reloaded.isMessagesEnabled('twitch'), true)
  assert.equal(reloaded.isMessagesEnabled('kick'), false)
  await reloaded.send('vain twitchiin')
  assert.equal(sent.length, 3)
  assert.equal(sent[2].provider, 'twitch')

  const reloadedKickMuted = createChatBotManager({ env, fetchImpl: fakeFetch, WebSocketImpl: null })
  assert.equal(reloadedKickMuted.isMessagesEnabled('twitch'), true)
  assert.equal(reloadedKickMuted.isMessagesEnabled('kick'), false)
  await reloadedKickMuted.send('edelleen vain twitchiin')
  assert.equal(sent.length, 4)
  assert.equal(sent[3].provider, 'twitch')

  // Mute Twitch as well -> neither receives messages
  const muteTwRes = await reloadedKickMuted.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'messages', provider: 'twitch', enabled: false }),
  }), cors)
  assert.equal(muteTwRes.status, 200)
  assert.equal(reloadedKickMuted.isMessagesEnabled(), false)
  await reloadedKickMuted.send('ei kumpaankaan')
  assert.equal(sent.length, 4)

  // Re-enable both
  const unmuteRes = await reloadedKickMuted.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'messages', enabled: true }),
  }), cors)
  assert.equal(unmuteRes.status, 200)
  assert.equal(reloadedKickMuted.isMessagesEnabled('twitch'), true)
  assert.equal(reloadedKickMuted.isMessagesEnabled('kick'), true)
  await reloadedKickMuted.send('taas molempiin')
  assert.equal(sent.length, 6)

  const discRes = await reloaded.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'disconnect', provider: 'twitch' }),
  }), cors)
  assert.equal(discRes.status, 200)
  assert.deepEqual(reloaded.connectedProviders(), ['kick'])
})

test('Kick webhook delivers !join, !claim and chat commands even when optional fields are omitted', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pirstale-kick-wh-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' })

  const joins = []
  const claims = []
  const messages = []
  const subPosts = []
  const fakeFetch = async (url, opts) => {
    const u = String(url)
    if (u === 'https://id.kick.com/oauth/token') {
      return Response.json({ access_token: 'kk-acc', refresh_token: 'kk-ref', expires_in: 3600 })
    }
    if (u === 'https://api.kick.com/public/v1/users') {
      return Response.json({ data: [{ user_id: 777, name: 'omaquu' }] })
    }
    if (u === 'https://api.kick.com/public/v1/events/subscriptions') {
      if (opts?.method === 'POST') {
        subPosts.push(JSON.parse(opts.body))
        return Response.json({ data: [{ name: 'chat.message.sent', version: 1, subscription_id: 'sub-777' }] })
      }
      return Response.json({ data: [] })
    }
    if (u === 'https://api.kick.com/public/v1/public-key') {
      return Response.json({ data: { public_key: pubPem } })
    }
    throw new Error('Unexpected fetch: ' + u)
  }

  const env = {
    PIRSTALE_ADMIN_TOKEN: 'admin-tok',
    PIRSTALE_CHAT_BOT_DIR: dir,
    KICK_CLIENT_ID: 'kk-client',
    KICK_CLIENT_SECRET: 'kk-secret',
  }
  const mgr = createChatBotManager({
    env,
    fetchImpl: fakeFetch,
    WebSocketImpl: null,
    onJoin: e => joins.push(e),
    onClaim: e => claims.push(e),
    onMessage: e => messages.push(e),
  })
  const adminHeaders = { 'Content-Type': 'application/json', 'X-Pirstale-Admin': 'admin-tok' }
  const connRes = await mgr.handleAdminRequest(new Request('http://127.0.0.1/api/workshop/table?chat_bot=1', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ action: 'connect', provider: 'kick', code: 'kk-code', verifier: 'b'.repeat(64) }),
  }), cors)
  assert.equal(connRes.status, 200)
  const connBody = await connRes.json()
  assert.equal(connBody.status.kick.listening, true)
  assert.equal(subPosts[0]?.method, 'webhook')
  assert.equal(subPosts[0]?.broadcaster_user_id, undefined, 'own-channel user token subscription omits broadcaster_user_id first')

  const signedWebhook = (msgId, payload) => {
    const ts = new Date().toISOString()
    const bodyStr = JSON.stringify(payload)
    const sig = sign('RSA-SHA256', Buffer.from(`${msgId}.${ts}.${bodyStr}`), privateKey).toString('base64')
    return new Request('https://pirstale-api.omaquu.com/api/workshop/table?kick_webhook=1', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Kick-Event-Message-Id': msgId,
        'Kick-Event-Message-Timestamp': ts,
        'Kick-Event-Type': 'chat.message.sent',
        'Kick-Event-Version': '1',
        'Kick-Event-Signature': sig,
      },
      body: bodyStr,
    })
  }

  // !join with omitted is_anonymous and omitted created_at (fallback to signed timestamp)
  const r1 = await mgr.handleKickWebhook(signedWebhook('m-join-1', {
    message_id: 'm-join-1',
    broadcaster: { user_id: 777 },
    sender: { user_id: 9001, username: 'KickSankari' },
    content: '!join',
  }))
  assert.equal(r1.status, 204)
  assert.equal(joins.length, 1)
  assert.equal(joins[0].id, '9001')
  assert.equal(joins[0].name, 'KickSankari')
  assert.equal(joins[0].provider, 'kick')

  // !claim
  const r2 = await mgr.handleKickWebhook(signedWebhook('m-claim-1', {
    message_id: 'm-claim-1',
    broadcaster: { user_id: 777 },
    sender: { user_id: 9001, username: 'KickSankari', is_anonymous: false },
    content: '!CLAIM',
    created_at: new Date().toISOString(),
  }))
  assert.equal(r2.status, 204)
  assert.equal(claims.length, 1)

  // !roll with flat top-level broadcaster_user_id and sender.name (Kick Public API v1 format)
  const rRoll = await mgr.handleKickWebhook(signedWebhook('m-roll-1', {
    message_id: 'm-roll-1',
    broadcaster_user_id: 777,
    sender: { user_id: 9002, name: 'KickRullaaja' },
    content: '!roll',
    created_at: new Date().toISOString(),
  }))
  assert.equal(rRoll.status, 204)
  assert.equal(claims.length, 2)
  assert.equal(claims[1].id, '9002')
  assert.equal(claims[1].name, 'KickRullaaja')
  assert.equal(claims[1].provider, 'kick')

  // !boss command routes to onMessage
  const r3 = await mgr.handleKickWebhook(signedWebhook('m-boss-1', {
    message_id: 'm-boss-1',
    broadcaster: { user_id: 777 },
    sender: { user_id: 9001, username: 'KickSankari', is_anonymous: false },
    content: '!boss',
  }))
  assert.equal(r3.status, 204)
  assert.equal(messages.length, 1)
  assert.equal(messages[0].text, '!boss')
})
