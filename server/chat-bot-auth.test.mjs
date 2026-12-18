import { test } from 'node:test'
import assert from 'node:assert/strict'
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
