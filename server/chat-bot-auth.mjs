import { createPublicKey, randomBytes, timingSafeEqual, verify } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'

const TWITCH_AUTHORIZE = 'https://id.twitch.tv/oauth2/authorize'
const TWITCH_TOKEN = 'https://id.twitch.tv/oauth2/token'
const TWITCH_VALIDATE = 'https://id.twitch.tv/oauth2/validate'
const TWITCH_SCOPES = ['moderator:read:chatters', 'user:read:chat', 'user:write:chat']

const KICK_API = 'https://api.kick.com/public/v1/'
const KICK_OAUTH = 'https://id.kick.com/oauth/'
const KICK_SCOPES = ['user:read', 'channel:read', 'chat:write', 'events:subscribe']
const KICK_EVENT = 'chat.message.sent'

const DEFAULT_REDIRECT = 'https://pirstale.omaquu.com/play/'
const validNumericId = id => typeof id === 'string' && /^[1-9]\d*$/.test(id)
const nonempty = s => typeof s === 'string' && s.length > 0
// Strip 7TV/BTTV/Chatterino invisible duplicate-bypass characters (U+E0000..E007F, U+034F, zero-width spaces)
const cleanChatText = raw =>
  String(raw ?? '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\u034F\uFEFF\u{E0000}-\u{E007F}]/gu, '')
    .trim()
const chatCommandToken = cleaned => cleaned.split(/\s+/)[0]?.toLowerCase() ?? ''

function tokensMatch(expected, supplied) {
  if (typeof expected !== 'string' || typeof supplied !== 'string' || !expected || !supplied) return false
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(supplied, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

function storeDir(env) {
  if (env.PIRSTALE_CHAT_BOT_DIR && isAbsolute(env.PIRSTALE_CHAT_BOT_DIR)) return env.PIRSTALE_CHAT_BOT_DIR
  if (env.PIRSTALE_SQLITE_PATH && isAbsolute(env.PIRSTALE_SQLITE_PATH)) {
    return join(dirname(env.PIRSTALE_SQLITE_PATH), 'chat-bot')
  }
  return null
}

function readTokenFile(dir, name) {
  if (!dir) return null
  const file = join(dir, `${name}.json`)
  try {
    const st = lstatSync(file)
    if (!st.isFile() || st.nlink !== 1) return null
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    return raw && typeof raw === 'object' ? raw : null
  } catch {
    return null
  }
}

function writeTokenFile(dir, name, data) {
  if (!dir) return
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, `${name}.json`)
  const tmp = `${file}.${randomBytes(12).toString('hex')}`
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}

function removeTokenFile(dir, name) {
  if (!dir) return
  rmSync(join(dir, `${name}.json`), { force: true })
}

export function createChatBotManager({
  env = process.env,
  onClaim,
  onJoin,
  onMessage,
  fetchImpl = globalThis.fetch,
  WebSocketImpl = globalThis.WebSocket,
  now = Date.now,
} = {}) {
  const dir = storeDir(env)
  const redirectUri = env.PLAYER_REDIRECT_URI || DEFAULT_REDIRECT
  const twitchClientId = (env.TWITCH_CLIENT_ID ?? '').trim()
  const twitchClientSecret = (env.TWITCH_CLIENT_SECRET ?? '').trim()
  const kickClientId = (env.KICK_CHAT_CLIENT_ID || env.KICK_CLIENT_ID || '').trim()
  const kickClientSecret = (env.KICK_CHAT_CLIENT_SECRET || env.KICK_CLIENT_SECRET || '').trim()

  const twitchAvailable = Boolean(twitchClientId && twitchClientSecret)
  const kickAvailable = Boolean(kickClientId && kickClientSecret)

  let started = false
  // The bot may be a separate (moderator) account: messages go to the configured channel, not the bot's own.
  const savedSettings = readTokenFile(dir, 'settings') ?? {}
  let configuredTwitchLogin = String(env.TWITCH_CHAT_BROADCASTER_LOGIN || savedSettings.twitchLogin || '').trim().toLowerCase()
  let configuredKickId = Number(env.KICK_CHAT_BROADCASTER_ID || savedSettings.kickId)
  const legacyMessagesEnabled = savedSettings.messagesEnabled !== false
  let twitchMessagesEnabled = savedSettings.twitchMessagesEnabled !== undefined
    ? savedSettings.twitchMessagesEnabled !== false
    : legacyMessagesEnabled
  let kickMessagesEnabled = savedSettings.kickMessagesEnabled !== undefined
    ? savedSettings.kickMessagesEnabled !== false
    : legacyMessagesEnabled
  let twitchChannelCache = null

  function persistSettings() {
    const kickRaw = Number.isSafeInteger(configuredKickId) && configuredKickId > 0 ? String(configuredKickId) : ''
    writeTokenFile(dir, 'settings', {
      twitchLogin: configuredTwitchLogin,
      kickId: kickRaw,
      messagesEnabled: twitchMessagesEnabled || kickMessagesEnabled,
      twitchMessagesEnabled,
      kickMessagesEnabled,
    })
  }
  const kickChannelId = () => Number.isSafeInteger(configuredKickId) && configuredKickId > 0 ? configuredKickId : kickGrant?.user_id

  // --- Twitch runtime ---
  let twitchGrant = readTokenFile(dir, 'twitch')
  let twitchActive = null
  let twitchRetry = null
  let twitchDelay = 1500
  const twitchRecent = new Set()

  async function twitchFetchJson(url, options) {
    const res = await fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) })
    if (res.status === 401) {
      await res.body?.cancel?.()
      return { unauthorized: true, data: null }
    }
    if (!res.ok) {
      await res.body?.cancel?.()
      throw new Error(`Twitch HTTP ${res.status}`)
    }
    return { unauthorized: false, data: await res.json() }
  }

  async function validateTwitch(accessToken) {
    const { unauthorized, data } = await twitchFetchJson(TWITCH_VALIDATE, {
      headers: { Authorization: `OAuth ${accessToken}` },
    })
    if (unauthorized || !data) return null
    if (data.client_id !== twitchClientId || !validNumericId(data.user_id)) return null
    return data
  }

  async function exchangeTwitch(fields) {
    const { data: tokens } = await twitchFetchJson(TWITCH_TOKEN, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: twitchClientId,
        client_secret: twitchClientSecret,
        ...fields,
      }),
    })
    if (!nonempty(tokens?.access_token) || !nonempty(tokens?.refresh_token)) {
      throw new Error('Twitch ei palauttanut voimassa olevaa avainta.')
    }
    const validated = await validateTwitch(tokens.access_token)
    if (!validated) throw new Error('Twitch-avaimen vahvistus epäonnistui.')
    const scopes = Array.isArray(validated.scopes) ? validated.scopes : []
    if (!scopes.includes('user:write:chat') || !scopes.includes('user:read:chat')) {
      throw new Error('Twitch-kirjautumiselta puuttui chat-oikeus (user:read:chat / user:write:chat).')
    }
    const grant = {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      user_id: validated.user_id,
      login: validated.login || '',
      display_name: validated.login || '',
      expires_in: Number(validated.expires_in) || 3600,
      updatedAt: now(),
    }
    twitchGrant = grant
    writeTokenFile(dir, 'twitch', grant)
    return { grant, validated }
  }

  async function twitchChannelId() {
    if (!configuredTwitchLogin || configuredTwitchLogin === twitchGrant?.login) return twitchGrant?.user_id
    if (twitchChannelCache?.login === configuredTwitchLogin) return twitchChannelCache.id
    const res = await twitchHelix(`users?login=${encodeURIComponent(configuredTwitchLogin)}`)
    const id = res?.data?.[0]?.id
    if (!validNumericId(id)) throw new Error(`Twitch-kanavaa "${configuredTwitchLogin}" ei löytynyt.`)
    twitchChannelCache = { login: configuredTwitchLogin, id }
    return id
  }

  let twitchRefreshPromise = null
  async function refreshTwitch() {
    if (!twitchGrant?.refresh_token) throw new Error('Twitch-chattibotti ei ole yhdistetty.')
    if (!twitchRefreshPromise) {
      twitchRefreshPromise = exchangeTwitch({
        grant_type: 'refresh_token',
        refresh_token: twitchGrant.refresh_token,
      }).finally(() => { twitchRefreshPromise = null })
    }
    return (await twitchRefreshPromise).grant
  }

  async function twitchHelix(path, body, retryAuth = true) {
    if (!twitchGrant?.access_token) throw new Error('Twitch-chattibotti ei ole yhdistetty.')
    const { unauthorized, data } = await twitchFetchJson(`https://api.twitch.tv/helix/${path}`, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        'Client-Id': twitchClientId,
        Authorization: `Bearer ${twitchGrant.access_token}`,
        'Content-Type': 'application/json',
      },
    })
    if (unauthorized) {
      if (!retryAuth) throw new Error('Twitch-valtuutus vanhentui. Yhdistä botti uudelleen.')
      await refreshTwitch()
      return twitchHelix(path, body, false)
    }
    return data
  }

  function disconnectTwitchSocket(conn, reconnect = true) {
    if (!conn || twitchActive !== conn) return
    twitchActive = null
    clearTimeout(conn.watchdog)
    clearTimeout(conn.handoff)
    try { conn.next?.close?.() } catch {}
    try { conn.socket?.close?.() } catch {}
    if (reconnect && started && twitchGrant && twitchAvailable) {
      clearTimeout(twitchRetry)
      twitchRetry = setTimeout(() => { void connectTwitchSocket() }, twitchDelay)
      twitchRetry.unref?.()
      twitchDelay = Math.min(twitchDelay * 2, 60000)
    }
  }

  function watchTwitch(conn) {
    clearTimeout(conn.watchdog)
    conn.watchdog = setTimeout(() => disconnectTwitchSocket(conn, true), conn.timeout ?? 20000)
    conn.watchdog.unref?.()
  }

  function openTwitchSocket(conn, url) {
    if (typeof WebSocketImpl !== 'function') return null
    const socket = new WebSocketImpl(url)
    const fail = () => {
      if (conn.socket === socket || conn.next === socket) disconnectTwitchSocket(conn, true)
    }
    socket.addEventListener('close', fail)
    socket.addEventListener('error', fail)
    socket.addEventListener('message', e => {
      handleTwitchWsMessage(conn, socket, e.data).catch(fail)
    })
    return socket
  }

  async function handleTwitchWsMessage(conn, socket, rawData) {
    if (twitchActive !== conn || (socket !== conn.socket && socket !== conn.next)) return
    const { metadata, payload } = JSON.parse(String(rawData))
    const type = metadata?.message_type
    if (type === 'revocation') return disconnectTwitchSocket(conn, true)
    if (type === 'session_reconnect') {
      const url = payload?.session?.reconnect_url
      const parsed = URL.parse(url)
      if (!parsed || parsed.protocol !== 'wss:' || !(parsed.hostname === 'twitch.tv' || parsed.hostname.endsWith('.twitch.tv'))) {
        return disconnectTwitchSocket(conn, true)
      }
      conn.next = openTwitchSocket(conn, url)
      conn.handoff = setTimeout(() => disconnectTwitchSocket(conn, true), 15000)
      conn.handoff.unref?.()
      return
    }
    if (socket === conn.socket && (type === 'notification' || type === 'session_keepalive')) {
      if (conn.session) watchTwitch(conn)
      if (type === 'notification') {
        const sub = payload?.subscription
        const event = payload?.event
        const text = cleanChatText(event?.message?.text)
        if (!conn.subscription || sub?.id !== conn.subscription || sub?.type !== 'channel.chat.message') return
        if (event?.broadcaster_user_id !== conn.channelId ||
            (event?.source_broadcaster_user_id != null && event.source_broadcaster_user_id !== conn.channelId)) return
        const id = event.chatter_user_id
        const name = event.chatter_user_name || event.chatter_user_login
        const messageId = event.message_id
        const at = Date.parse(metadata.message_timestamp)
        if (!validNumericId(id) || !nonempty(name) || !nonempty(messageId) || twitchRecent.has(messageId) || !Number.isFinite(at)) return
        twitchRecent.add(messageId)
        if (twitchRecent.size > 10000) twitchRecent.delete(twitchRecent.values().next().value)
        const cmd = chatCommandToken(text)
        try {
          if (cmd === '!join') await onJoin?.({ id, name, messageId, at, provider: 'twitch' })
          else if (cmd === '!roll' || cmd === '!roll!' || cmd === '!claim' || cmd === '!claim!') await onClaim?.({ id, name, messageId, at, provider: 'twitch' })
          else await onMessage?.({ id, name, text, messageId, at, provider: 'twitch' })
        } catch {
          console.warn('twitch_chatbot_command_failed')
        }
      }
      return
    }
    if (type === 'session_welcome') {
      const s = payload?.session
      if (!nonempty(s?.id)) return disconnectTwitchSocket(conn, true)
      const keepalive = Number(s.keepalive_timeout_seconds) || 15
      conn.timeout = Math.max(10, Math.min(600, keepalive)) * 1000 + 2000
      watchTwitch(conn)
      if (socket === conn.next) {
        clearTimeout(conn.handoff)
        const old = conn.socket
        conn.socket = socket
        conn.session = s.id
        conn.next = null
        try { old?.close?.() } catch {}
        return
      }
      conn.session = s.id
      const res = await twitchHelix('eventsub/subscriptions', {
        type: 'channel.chat.message',
        version: '1',
        condition: { broadcaster_user_id: conn.channelId, user_id: conn.userId },
        transport: { method: 'websocket', session_id: s.id },
      })
      const sub = res?.data?.[0]
      if (!nonempty(sub?.id) || sub.status !== 'enabled') {
        return disconnectTwitchSocket(conn, true)
      }
      conn.subscription = sub.id
      twitchDelay = 1500
      console.info('twitch_chatbot_connected', twitchGrant?.login || conn.userId)
    }
  }

  async function connectTwitchSocket() {
    if (!started || !twitchAvailable || !twitchGrant?.access_token) return
    if (twitchActive) disconnectTwitchSocket(twitchActive, false)
    const conn = { userId: twitchGrant.user_id, session: null, subscription: null, socket: null, next: null }
    twitchActive = conn
    try {
      const valid = await validateTwitch(twitchGrant.access_token)
      if (!valid || Number(valid.expires_in) <= 90) {
        await refreshTwitch()
        conn.userId = twitchGrant.user_id
      }
      conn.channelId = await twitchChannelId()
      if (twitchActive !== conn) return
      conn.socket = openTwitchSocket(conn, 'wss://eventsub.wss.twitch.tv/ws')
      if (conn.socket) watchTwitch(conn)
    } catch {
      disconnectTwitchSocket(conn, true)
    }
  }

  // --- Kick runtime ---
  let kickGrant = readTokenFile(dir, 'kick')
  let kickPublicKey = null
  let kickKeyUpdated = 0
  let kickSubscriptionId = null
  let kickSubError = null
  let kickSubLastAttemptAt = 0
  let kickLastWebhookAt = null
  let kickLastDropReason = null
  let kickLastCommand = null
  let kickRefreshPromise = null
  const kickSeen = new Map()

  async function kickFetchJson(url, options) {
    const res = await fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) })
    if (!res.ok) {
      let detail = ''
      try { detail = (await res.text()).replace(/\s+/g, ' ').trim().slice(0, 180) } catch {}
      throw new Error(detail ? `Kick HTTP ${res.status}: ${detail}` : `Kick HTTP ${res.status}`)
    }
    return res.json()
  }

  async function kickRequest(path, accessToken, payload) {
    const headers = { Authorization: `Bearer ${accessToken}` }
    if (payload) headers['Content-Type'] = 'application/json'
    const json = await kickFetchJson(KICK_API + path, {
      method: payload ? 'POST' : 'GET',
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
    })
    return json?.data
  }

  async function exchangeKick(fields) {
    const data = await kickFetchJson(KICK_OAUTH + 'token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: kickClientId,
        client_secret: kickClientSecret,
        ...fields,
      }),
    })
    const expires = now() + (Number(data?.expires_in) || 3600) * 1000
    const refresh = data?.refresh_token || fields.refresh_token
    if (!nonempty(data?.access_token) || !nonempty(refresh)) {
      throw new Error('Kick ei palauttanut voimassa olevaa avainta.')
    }
    const users = await kickRequest('users', data.access_token)
    const me = Array.isArray(users) ? users[0] : null
    const userId = Number(me?.user_id)
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error('Kick-käyttäjätietojen haku epäonnistui.')
    }
    const grant = {
      access_token: data.access_token,
      refresh_token: refresh,
      expires,
      user_id: userId,
      name: String(me?.name || me?.username || `kick-${userId}`),
      updatedAt: now(),
    }
    kickGrant = grant
    writeTokenFile(dir, 'kick', grant)
    // Best-effort webhook subscription (works if Kick app has webhook URL configured; sending works either way).
    await ensureKickSubscription(grant.access_token, kickChannelId()).catch((err) => {
      kickSubError = err instanceof Error ? err.message : 'Kick-webhook-tilaus epäonnistui.'
    })
    return grant
  }

  async function kickAccessToken() {
    if (!kickGrant?.access_token) throw new Error('Kick-chattibotti ei ole yhdistetty.')
    if (Number(kickGrant.expires ?? 0) <= now() + 60000) {
      if (!kickRefreshPromise) {
        kickRefreshPromise = exchangeKick({
          grant_type: 'refresh_token',
          refresh_token: kickGrant.refresh_token,
        }).finally(() => { kickRefreshPromise = null })
      }
      await kickRefreshPromise
    }
    return kickGrant.access_token
  }

  async function ensureKickSubscription(accessToken, broadcasterId) {
    kickSubLastAttemptAt = now()
    const targetId = Number(broadcasterId || kickChannelId())
    if (!Number.isSafeInteger(targetId) || targetId <= 0) {
      kickSubError = 'Kick-kanavan ID puuttuu.'
      return null
    }
    kickSubError = null
    const existing = await kickRequest('events/subscriptions', accessToken)
    const match = Array.isArray(existing) ? existing.find(row =>
      (row.event === KICK_EVENT || row.name === KICK_EVENT)
      && Number(row.version ?? 1) === 1
      && (!row.method || row.method === 'webhook')
      && (!row.broadcaster_user_id || Number(row.broadcaster_user_id) === targetId)) : null
    if (match?.id || match?.subscription_id) {
      kickSubscriptionId = match.id || match.subscription_id
      return kickSubscriptionId
    }
    // User access tokens subscribe on their own channel without broadcaster_user_id;
    // when targeting a separate channel, try with broadcaster_user_id first and fall back to without.
    const ownChannel = Number(kickGrant?.user_id) === targetId
    const payloads = ownChannel
      ? [
          { events: [{ name: KICK_EVENT, version: 1 }], method: 'webhook' },
          { broadcaster_user_id: targetId, events: [{ name: KICK_EVENT, version: 1 }], method: 'webhook' },
        ]
      : [
          { broadcaster_user_id: targetId, events: [{ name: KICK_EVENT, version: 1 }], method: 'webhook' },
          { events: [{ name: KICK_EVENT, version: 1 }], method: 'webhook' },
        ]
    let created = null
    let lastErr = null
    for (const payload of payloads) {
      try {
        created = await kickRequest('events/subscriptions', accessToken, payload)
        lastErr = null
        break
      } catch (err) {
        lastErr = err
      }
    }
    if (lastErr) throw lastErr
    const row = Array.isArray(created) ? created.find(r => (r.name === KICK_EVENT || r.event === KICK_EVENT) && Number(r.version ?? 1) === 1) : null
    if (row?.error) {
      kickSubscriptionId = null
      kickSubError = String(row.error)
      return null
    }
    if (row?.subscription_id || row?.id) {
      kickSubscriptionId = row.subscription_id || row.id
      return kickSubscriptionId
    }
    kickSubError = 'Kick ei palauttanut webhook-tilauksen tunnusta (tarkista Kick-sovelluksen Webhook-asetus).'
    return null
  }

  async function ensureKickPublicKey() {
    if (kickPublicKey && now() - kickKeyUpdated < 300000) return kickPublicKey
    const res = await kickFetchJson(KICK_API + 'public-key')
    const key = createPublicKey(res.data.public_key)
    if (key.asymmetricKeyType !== 'rsa') throw new Error('Invalid Kick public key')
    kickPublicKey = key
    kickKeyUpdated = now()
    return key
  }

  async function sendTwitch(text) {
    if (!twitchAvailable || !twitchGrant?.user_id) throw new Error('Twitch ei ole yhdistetty.')
    const res = await twitchHelix('chat/messages', {
      broadcaster_id: await twitchChannelId(),
      sender_id: twitchGrant.user_id,
      message: text,
    })
    if (res?.data?.[0]?.is_sent !== true) throw new Error('Twitch hylkäsi viestin lähetyksen.')
  }

  async function sendKick(text) {
    if (!kickAvailable || !kickGrant?.user_id) throw new Error('Kick ei ole yhdistetty.')
    const access = await kickAccessToken()
    const channel = kickChannelId()
    // Prefer the Kick app's own bot account; fall back to posting as the logged-in user.
    for (const type of ['bot', 'user']) {
      try {
        const res = await kickRequest('chat', access, { type, broadcaster_user_id: channel, content: text })
        if (res?.is_sent === true) return
      } catch { /* try next sender type */ }
    }
    throw new Error('Kick hylkäsi viestin lähetyksen.')
  }

  async function isTwitchLive() {
    if (!twitchAvailable || !twitchGrant?.user_id) return false
    try {
      const channel = await twitchChannelId()
      const res = await twitchHelix(`streams?user_id=${channel}`)
      return Array.isArray(res?.data) && res.data.some(s => s.user_id === channel && s.type === 'live')
    } catch {
      return false
    }
  }

  async function isKickLive() {
    if (!kickAvailable || !kickGrant?.user_id) return false
    try {
      const access = await kickAccessToken()
      const channel = kickChannelId()
      if (!kickSubscriptionId && now() - kickSubLastAttemptAt >= 300000) {
        await ensureKickSubscription(access, channel).catch((err) => {
          kickSubError = err instanceof Error ? err.message : 'Kick-webhook-tilaus epäonnistui.'
        })
      }
      const channels = await kickRequest(`channels?broadcaster_user_id=${channel}`, access)
      return Array.isArray(channels) && channels.some(row => row.broadcaster_user_id === channel && row.stream?.is_live === true)
    } catch {
      return false
    }
  }

  function statusPayload() {
    return {
      redirect: redirectUri,
      messagesEnabled: twitchMessagesEnabled || kickMessagesEnabled,
      twitch: {
        available: twitchAvailable,
        connected: Boolean(twitchAvailable && twitchGrant?.access_token),
        listening: Boolean(twitchActive?.subscription),
        messagesEnabled: twitchMessagesEnabled,
        login: twitchGrant?.login ?? null,
        channel: configuredTwitchLogin || twitchGrant?.login || null,
        channelSetting: configuredTwitchLogin,
        userId: twitchGrant?.user_id ?? null,
        updatedAt: twitchGrant?.updatedAt ?? null,
        clientId: twitchAvailable ? twitchClientId : null,
        authorize: TWITCH_AUTHORIZE,
        scope: TWITCH_SCOPES.join(' '),
      },
      kick: {
        available: kickAvailable,
        connected: Boolean(kickAvailable && kickGrant?.access_token),
        listening: Boolean(kickSubscriptionId),
        subscriptionError: kickSubError,
        lastWebhookAt: kickLastWebhookAt,
        lastDropReason: kickLastDropReason,
        lastCommand: kickLastCommand,
        messagesEnabled: kickMessagesEnabled,
        name: kickGrant?.name ?? null,
        channelId: kickChannelId() ?? null,
        channelSetting: Number.isSafeInteger(configuredKickId) && configuredKickId > 0 ? String(configuredKickId) : '',
        userId: kickGrant?.user_id ?? null,
        updatedAt: kickGrant?.updatedAt ?? null,
        clientId: kickAvailable ? kickClientId : null,
        authorize: KICK_OAUTH + 'authorize',
        scope: KICK_SCOPES.join(' '),
      },
    }
  }

  function connectedProviders() {
    const out = []
    if (twitchAvailable && twitchGrant?.access_token) out.push('twitch')
    if (kickAvailable && kickGrant?.access_token) out.push('kick')
    return out
  }

  async function sendAll(text) {
    const providers = connectedProviders().filter(p => p === 'twitch' ? twitchMessagesEnabled : kickMessagesEnabled)
    if (!providers.length) return
    const tasks = providers.map(p => p === 'twitch' ? sendTwitch(text) : sendKick(text))
    const results = await Promise.allSettled(tasks)
    if (!results.some(r => r.status === 'fulfilled')) {
      const reasons = results.map((r, i) => `${providers[i]}: ${r.reason?.message || 'virhe'}`).join('; ')
      throw new Error(reasons)
    }
  }

  async function handleAdminRequest(request, corsHeaders) {
    const headers = { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
    if (request.method !== 'GET' && request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { ...corsHeaders, Allow: 'GET, POST, OPTIONS' } })
    }
    if (!tokensMatch(env.PIRSTALE_ADMIN_TOKEN, request.headers.get('X-Pirstale-Admin'))) {
      return new Response(JSON.stringify({ error: 'broadcaster_only' }), { status: 403, headers })
    }
    if (request.method === 'GET') {
      return new Response(JSON.stringify(statusPayload()), { status: 200, headers })
    }
    let body
    try { body = await request.json() } catch {
      return new Response(JSON.stringify({ error: 'Virheellinen JSON-pyyntö.' }), { status: 400, headers })
    }
    const action = body?.action
    const provider = body?.provider
    if (action === 'connect') {
      const code = typeof body?.code === 'string' ? body.code : ''
      const verifier = typeof body?.verifier === 'string' ? body.verifier : ''
      if (!code || code.length > 2048 || !/^[a-zA-Z0-9_-]{43,128}$/.test(verifier)) {
        return new Response(JSON.stringify({ error: 'Virheellinen kirjautumiskoodi.' }), { status: 400, headers })
      }
      try {
        if (provider === 'twitch') {
          if (!twitchAvailable) return new Response(JSON.stringify({ error: 'Twitch OAuth ei ole konfiguroitu palvelimella.' }), { status: 503, headers })
          await exchangeTwitch({
            grant_type: 'authorization_code',
            code,
            code_verifier: verifier,
            redirect_uri: redirectUri,
          })
          void connectTwitchSocket()
          return new Response(JSON.stringify({ ok: true, status: statusPayload() }), { status: 200, headers })
        }
        if (provider === 'kick') {
          if (!kickAvailable) return new Response(JSON.stringify({ error: 'Kick OAuth ei ole konfiguroitu palvelimella.' }), { status: 503, headers })
          await exchangeKick({
            grant_type: 'authorization_code',
            code,
            code_verifier: verifier,
            redirect_uri: redirectUri,
          })
          return new Response(JSON.stringify({ ok: true, status: statusPayload() }), { status: 200, headers })
        }
        return new Response(JSON.stringify({ error: 'Tuntematon palvelu.' }), { status: 400, headers })
      } catch (err) {
        return new Response(JSON.stringify({
          error: err instanceof Error ? err.message : 'Chattibotin yhdistäminen epäonnistui.',
        }), { status: 400, headers })
      }
    }
    if (action === 'channel') {
      const login = String(body?.twitchLogin ?? '').trim().toLowerCase().replace(/^@/, '')
      const kickRaw = String(body?.kickId ?? '').trim()
      if (login && !/^[a-z0-9_]{1,25}$/.test(login)) return new Response(JSON.stringify({ error: 'Virheellinen Twitch-kanavan nimi.' }), { status: 400, headers })
      if (kickRaw && !/^[1-9]\d{0,12}$/.test(kickRaw)) return new Response(JSON.stringify({ error: 'Kick-kanavan ID on numero.' }), { status: 400, headers })
      configuredTwitchLogin = login
      configuredKickId = kickRaw ? Number(kickRaw) : NaN
      twitchChannelCache = null
      persistSettings()
      if (started && twitchAvailable && twitchGrant?.access_token) void connectTwitchSocket()
      if (kickAvailable && kickGrant?.access_token) {
        kickSubscriptionId = null
        await kickAccessToken()
          .then(token => ensureKickSubscription(token, kickChannelId()))
          .catch((err) => { kickSubError = err instanceof Error ? err.message : 'Kick-webhook-tilaus epäonnistui.' })
      }
      return new Response(JSON.stringify({ ok: true, status: statusPayload() }), { status: 200, headers })
    }
    if (action === 'resubscribe' && provider === 'kick') {
      if (!kickAvailable || !kickGrant?.access_token) {
        return new Response(JSON.stringify({ error: 'Kick ei ole yhdistetty.' }), { status: 400, headers })
      }
      kickSubscriptionId = null
      try {
        const token = await kickAccessToken()
        await ensureKickSubscription(token, kickChannelId())
      } catch (err) {
        kickSubError = err instanceof Error ? err.message : 'Kick-webhook-tilaus epäonnistui.'
      }
      return new Response(JSON.stringify({ ok: Boolean(kickSubscriptionId), error: kickSubError, status: statusPayload() }), { status: 200, headers })
    }
    if (action === 'messages') {
      const enabled = body?.enabled !== false
      if (provider === 'twitch') twitchMessagesEnabled = enabled
      else if (provider === 'kick') kickMessagesEnabled = enabled
      else {
        twitchMessagesEnabled = enabled
        kickMessagesEnabled = enabled
      }
      persistSettings()
      return new Response(JSON.stringify({ ok: true, status: statusPayload() }), { status: 200, headers })
    }
    if (action === 'disconnect') {
      if (provider === 'twitch') {
        clearTimeout(twitchRetry)
        disconnectTwitchSocket(twitchActive, false)
        twitchGrant = null
        removeTokenFile(dir, 'twitch')
      } else if (provider === 'kick') {
        kickGrant = null
        kickSubscriptionId = null
        kickSubError = null
        kickLastWebhookAt = null
        kickLastDropReason = null
        kickLastCommand = null
        removeTokenFile(dir, 'kick')
      } else {
        return new Response(JSON.stringify({ error: 'Tuntematon palvelu.' }), { status: 400, headers })
      }
      return new Response(JSON.stringify({ ok: true, status: statusPayload() }), { status: 200, headers })
    }
    if (action === 'test') {
      const targets = provider === 'twitch' ? ['twitch'] : provider === 'kick' ? ['kick'] : connectedProviders()
      if (!targets.length) {
        return new Response(JSON.stringify({ error: 'Yhdistä ensin Twitch- tai Kick-chattibotti.' }), { status: 400, headers })
      }
      const msg = '🎲 Pirstale-chattibotti yhdistetty! (!roll ja !join valmiina)'
      const results = {}
      let anyOk = false
      for (const t of targets) {
        try {
          if (t === 'twitch') await sendTwitch(msg)
          else await sendKick(msg)
          results[t] = { ok: true }
          anyOk = true
        } catch (err) {
          results[t] = { ok: false, error: err instanceof Error ? err.message : 'Lähetys epäonnistui' }
        }
      }
      return new Response(JSON.stringify({ ok: anyOk, results, status: statusPayload() }), { status: anyOk ? 200 : 502, headers })
    }
    return new Response(JSON.stringify({ error: 'Tuntematon toiminto.' }), { status: 400, headers })
  }

  function parseKickTimestamp(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value < 1e12 ? Math.round(value * 1000) : Math.round(value)
    }
    const raw = String(value ?? '').trim()
    if (!raw) return NaN
    if (/^\d{10,13}$/.test(raw)) {
      const n = Number(raw)
      return raw.length <= 10 ? n * 1000 : n
    }
    return Date.parse(raw)
  }

  async function handleKickWebhook(request) {
    const curNow = now()
    kickLastWebhookAt = curNow
    if (!kickGrant?.user_id) {
      kickLastDropReason = 'Kick-botti ei ole kirjautunut'
      return new Response(null, { status: 503 })
    }
    const header = name => request.headers.get(`Kick-Event-${name}`)?.trim() ?? null
    const id = header('Message-Id')
    const timestamp = header('Message-Timestamp')
    const rawSignature = header('Signature')
    const signature = rawSignature ? rawSignature.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/') : null
    const eventType = header('Type')
    const eventVersion = header('Version')
    const headerAt = parseKickTimestamp(timestamp)
    const fresh = time => Number.isFinite(time) && time >= curNow - 300000 && time <= curNow + 60000
    if (!id || !/^[\w.:/-]{1,256}$/.test(id) || !signature || !/^[A-Za-z0-9+/]+={0,2}$/.test(signature) || !fresh(headerAt)) {
      kickLastDropReason = !id || !signature
        ? 'Puuttuva Kick-Event-otsikko (Message-Id / Signature)'
        : !fresh(headerAt)
          ? `Vanhentunut webhook-aikaleima (${timestamp || 'puuttuu'})`
          : 'Virheellinen Kick-Event-otsikon muoto'
      console.warn('kick_webhook_401', kickLastDropReason)
      return new Response(null, { status: 401 })
    }
    const body = Buffer.from(await request.arrayBuffer())
    if (body.length > 65536) return new Response(null, { status: 413 })
    try {
      const bytes = Buffer.concat([Buffer.from(`${id}.${timestamp}.`), body])
      const sigBuf = Buffer.from(signature, 'base64')
      let key = await ensureKickPublicKey()
      let ok = verify('RSA-SHA256', bytes, key, sigBuf)
      if (!ok) {
        // Retry once with a freshly fetched Kick public key in case Kick rotated its key.
        kickPublicKey = null
        kickKeyUpdated = 0
        key = await ensureKickPublicKey()
        ok = verify('RSA-SHA256', bytes, key, sigBuf)
      }
      if (!ok) {
        kickLastDropReason = 'RSA-allekirjoituksen tarkistus epäonnistui'
        console.warn('kick_webhook_401', kickLastDropReason)
        return new Response(null, { status: 401 })
      }
    } catch (err) {
      kickLastDropReason = `Julkisen avaimen haku epäonnistui: ${err instanceof Error ? err.message : 'virhe'}`
      console.warn('kick_webhook_503', kickLastDropReason)
      return new Response(null, { status: 503 })
    }
    if (eventType !== KICK_EVENT || Number(eventVersion ?? 1) !== 1) {
      kickLastDropReason = `Ohitettu tapahtumatyyppi: ${eventType || '?'} v${eventVersion || '?'}`
      return new Response(null, { status: 204 })
    }
    let rawData
    try { rawData = JSON.parse(body.toString('utf8')) } catch {
      kickLastDropReason = 'Virheellinen JSON webhook-rungossa'
      return new Response(null, { status: 400 })
    }
    const data = rawData?.data && typeof rawData.data === 'object' && !rawData?.sender ? rawData.data : rawData
    const content = cleanChatText(data?.content ?? data?.message?.content)
    const sender = data?.sender ?? data?.author
    const messageId = nonempty(data?.message_id) ? data.message_id : (nonempty(data?.id) ? data.id : id)
    const parsedAt = parseKickTimestamp(data?.created_at)
    const at = Number.isFinite(parsedAt) ? parsedAt : headerAt
    const broadcasterId = Number(
      data?.broadcaster?.user_id
      ?? data?.broadcaster?.id
      ?? data?.broadcaster_user_id
      ?? data?.channel_id
      ?? data?.channelId
    )
    const expectedChannelId = Number(kickChannelId())
    const senderId = Number(sender?.user_id ?? sender?.userId ?? sender?.id ?? data?.sender_user_id)
    if (broadcasterId !== expectedChannelId) {
      kickLastDropReason = `Kanava-ID ei täsmää (saatiin ${broadcasterId || '?'}, odotettiin ${expectedChannelId || '?'})`
      console.warn('kick_webhook_drop', kickLastDropReason)
      return new Response(null, { status: 204 })
    }
    if (sender?.is_anonymous === true || !Number.isSafeInteger(senderId) || senderId <= 0 ||
        !nonempty(messageId) || !fresh(at)) {
      kickLastDropReason = sender?.is_anonymous === true
        ? 'Anonyymi lähettäjä'
        : !Number.isSafeInteger(senderId) || senderId <= 0
          ? 'Puuttuva lähettäjän user_id'
          : !nonempty(messageId)
            ? 'Puuttuva message_id'
            : 'Vanhentunut aikaleima'
      console.warn('kick_webhook_drop', kickLastDropReason)
      return new Response(null, { status: 204 })
    }
    kickLastDropReason = null
    for (const [k, until] of kickSeen) {
      if (until > curNow) break
      kickSeen.delete(k)
    }
    if (kickSeen.has(messageId)) return new Response(null, { status: 204 })
    kickSeen.set(messageId, curNow + 330000)
    try {
      const name = String(sender?.username || sender?.name || sender?.slug || sender?.channel_slug || '').trim() || `kick-${senderId}`
      const cmd = chatCommandToken(content)
      kickLastCommand = `${cmd || content.slice(0, 24) || '(tyhjä)'} · ${name}`
      if (cmd === '!join') await onJoin?.({ id: String(senderId), name, messageId, at, provider: 'kick' })
      else if (cmd === '!roll' || cmd === '!roll!' || cmd === '!claim' || cmd === '!claim!') await onClaim?.({ id: String(senderId), name, messageId, at, provider: 'kick' })
      else await onMessage?.({ id: String(senderId), name, text: content, messageId, at, provider: 'kick' })
      return new Response(null, { status: 204 })
    } catch (err) {
      kickSeen.delete(messageId)
      kickLastDropReason = `Käsittelyvirhe: ${err instanceof Error ? err.message : 'virhe'}`
      console.error('kick_webhook_handler_error', kickLastDropReason)
      return new Response(null, { status: 503 })
    }
  }

  return {
    start() {
      if (started) return
      started = true
      if (twitchAvailable && twitchGrant?.access_token) void connectTwitchSocket()
      if (kickAvailable && kickGrant?.access_token) {
        void kickAccessToken()
          .then(token => ensureKickSubscription(token, kickChannelId()))
          .catch((err) => { kickSubError = err instanceof Error ? err.message : 'Kick-webhook-tilaus epäonnistui.' })
      }
    },
    stop() {
      started = false
      clearTimeout(twitchRetry)
      disconnectTwitchSocket(twitchActive, false)
    },
    connectedProviders,
    hasAny() { return connectedProviders().length > 0 },
    async isLive() {
      const checks = []
      if (twitchAvailable && twitchGrant?.access_token) checks.push(isTwitchLive())
      if (kickAvailable && kickGrant?.access_token) checks.push(isKickLive())
      if (!checks.length) return false
      return (await Promise.all(checks)).some(Boolean)
    },
    async roster() {
      if (!twitchAvailable || !twitchGrant?.user_id) return []
      try {
        const broadcasterId = await twitchChannelId()
        const q = new URLSearchParams({ broadcaster_id: broadcasterId, moderator_id: twitchGrant.user_id, first: '100' })
        const res = await twitchHelix(`chat/chatters?${q}`)
        return Array.isArray(res?.data)
          ? res.data.map(row => ({ id: row.user_id, name: row.user_name || row.user_login, provider: 'twitch' })).filter(r => validNumericId(r.id) && nonempty(r.name))
          : []
      } catch { return [] }
    },
    send: sendAll,
    isMessagesEnabled: (provider) => provider === 'twitch'
      ? twitchMessagesEnabled
      : provider === 'kick'
        ? kickMessagesEnabled
        : (twitchMessagesEnabled || kickMessagesEnabled),
    handleAdminRequest,
    handleKickWebhook,
    status: statusPayload,
  }
}
