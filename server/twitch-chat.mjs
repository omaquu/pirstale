import { dirname, isAbsolute, join } from 'node:path'
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const callback = 'http://localhost:8799/api/chat/twitch'
const scopes = ['moderator:read:chatters', 'user:read:chat', 'user:write:chat']
const validId = id => typeof id === 'string' && /^[1-9]\d*$/.test(id)
const nonempty = s => typeof s === 'string' && s.length > 0

function save(env, grant) {
  const file = tokenPath(env)
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  restricted(dirname(file), true)
  const temp = `${file}.${randomBytes(16).toString('hex')}`
  try {
    writeFileSync(temp, JSON.stringify(grant), { flag: 'wx', mode: 0o600, flush: true })
    renameSync(temp, file)
  } finally {
    rmSync(temp, { force: true })
  }
}

// Never propagate upstream bodies, request details or nested transport errors to the host logger.
async function request(fetch, url, options) {
  try {
    const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) })
    if (response.ok) return await response.json()
    await response.body?.cancel()
    if (response.status === 401) return null
  } catch { /* fail closed */ }
  throw new Error('Twitch request failed')
}

async function validate(env, fetch, grant) {
  check(nonempty(grant.access_token) && nonempty(grant.refresh_token))
  const user = await request(fetch, 'https://id.twitch.tv/oauth2/validate', {
    headers: { Authorization: `OAuth ${grant.access_token}` },
  })
  if (user === null) return null
  check(user?.client_id === env.TWITCH_CLIENT_ID && user.login === env.TWITCH_CHAT_BROADCASTER_LOGIN)
  check(validId(user.user_id) && (grant.user_id === undefined || grant.user_id === user.user_id))
  check(Array.isArray(user.scopes) && scopes.every(scope => user.scopes.includes(scope)))
  check(Number.isFinite(user.expires_in) && user.expires_in > 0)
  return user
}

async function exchange(env, fetch, fields, previous) {
  const tokens = await request(fetch, 'https://id.twitch.tv/oauth2/token', {
    method: 'POST', body: new URLSearchParams({
      client_id: env.TWITCH_CLIENT_ID, client_secret: env.TWITCH_CLIENT_SECRET, ...fields,
    }),
  })
  check(tokens)
  const grant = { access_token: tokens.access_token, refresh_token: tokens.refresh_token, user_id: previous?.user_id }
  const user = await validate(env, fetch, grant)
  check(user)
  grant.user_id = user.user_id
  if (previous) check(load(env).refresh_token === previous.refresh_token)
  save(env, grant)
  return { grant, user }
}

export function createChatAuthorization({ env, fetch = globalThis.fetch }) {
  tokenPath(env)
  const state = randomBytes(32).toString('hex')
  const verifier = randomBytes(32).toString('base64url')
  const deadline = Date.now() + 300000
  let used = false
  const query = new URLSearchParams({
    client_id: env.TWITCH_CLIENT_ID, response_type: 'code', redirect_uri: callback,
    code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    force_verify: 'true', scope: scopes.join(' '), state,
  })
  return {
    url: `https://id.twitch.tv/oauth2/authorize?${query}`,
    get used() { return used },
    async finish(url) {
      const params = url.searchParams
      const received = params.get('state')
      check(!used && Date.now() < deadline && url.origin + url.pathname === callback)
      check(params.getAll('state').length === 1 && /^[a-f0-9]{64}$/.test(received))
      check(timingSafeEqual(Buffer.from(received), Buffer.from(state)))
      used = true
      check(!params.has('error') && params.getAll('code').length === 1 && params.get('code'))
      await exchange(env, fetch, { grant_type: 'authorization_code', code_verifier: verifier, code: params.get('code'), redirect_uri: callback })
    },
  }
}

function check(ok) {
  if (!ok) throw new Error('Twitch chat unavailable')
}

function tokenPath(env) {
  check(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET && /^[a-z0-9_]{1,25}$/.test(env.TWITCH_CHAT_BROADCASTER_LOGIN ?? ''))
  check(isAbsolute(env.PIRSTALE_SQLITE_PATH))
  return join(dirname(env.PIRSTALE_SQLITE_PATH), 'twitch-chat', 'tokens.json')
}

function restricted(path, directory) {
  const stat = lstatSync(path)
  check(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1)
  if (process.getuid) check(stat.uid === process.getuid() && !(stat.mode & 0o077))
}

function load(env) {
  const file = tokenPath(env)
  restricted(dirname(file), true)
  restricted(file, false)
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function createTwitchChat({ env, onClaim, onJoin, fetch = globalThis.fetch, WebSocket = globalThis.WebSocket }) {
  if (env.TWITCH_CHAT_ENABLED !== '1') return null
  let running = false
  let retry
  let active
  let delay = 1000

  function disconnect(c) {
    if (!c || active !== c) return
    active = undefined
    clearTimeout(c.validation)
    clearTimeout(c.watchdog)
    clearTimeout(c.handoff)
    c.next?.close()
    c.socket?.close()
    if (running) {
      retry = setTimeout(connect, delay).unref()
      delay = Math.min(delay * 2, 60000)
    }
  }

  function connected(c) {
    return !!c && active === c && !!c.subscription
  }

  function scheduleValidation(c, user) {
    if (active !== c) return
    clearTimeout(c.validation)
    const seconds = Math.max(10, Math.min(3300, user.expires_in - 60))
    c.validation = setTimeout(() => authorize(c).catch(() => disconnect(c)), seconds * 1000).unref()
  }

  async function rotate(c, previous) {
    if (previous !== c.grant) return
    if (!c.refresh) {
      c.refresh = exchange(env, fetch, {
        grant_type: 'refresh_token', refresh_token: previous.refresh_token,
      }, previous).then(({ grant, user }) => {
        c.grant = grant
        scheduleValidation(c, user)
      }).catch(() => {
        disconnect(c)
        throw new Error('Twitch authorization failed')
      }).finally(() => { c.refresh = null })
    }
    await c.refresh
  }

  async function authorize(c) {
    const previous = c.grant
    const user = await validate(env, fetch, previous)
    if (active !== c || c.grant !== previous) return
    if (!user || user.expires_in <= 90) await rotate(c, previous)
    else scheduleValidation(c, user)
  }

  async function helix(c, path, body, retryAuth = true) {
    check(c && active === c)
    const previous = c.grant
    const result = await request(fetch, `https://api.twitch.tv/helix/${path}`, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      headers: { 'Client-Id': env.TWITCH_CLIENT_ID, Authorization: `Bearer ${c.grant.access_token}`, 'Content-Type': 'application/json' },
    })
    check(active === c)
    if (result === null) {
      if (!retryAuth) disconnect(c)
      check(retryAuth)
      await rotate(c, previous)
      return helix(c, path, body, false)
    }
    check(Array.isArray(result?.data))
    return result
  }

  const recent = new Set()
  async function claim(c, metadata, { subscription: sub, event }) {
    const text = event?.message?.text
    if (!connected(c) || sub?.id !== c.subscription || sub.status !== 'enabled' ||
        sub.type !== 'channel.chat.message' || sub.version !== '1' ||
        metadata.subscription_type !== sub.type || metadata.subscription_version !== sub.version ||
        sub.condition?.broadcaster_user_id !== c.id || sub.condition.user_id !== c.id ||
        event?.broadcaster_user_id !== c.id || event.source_broadcaster_user_id != null ||
        (text !== '!roll' && text !== '!claim' && text !== '!join')) return
    const id = event.chatter_user_id
    const name = event.chatter_user_name || event.chatter_user_login
    const messageId = event.message_id
    const at = Date.parse(metadata.message_timestamp)
    const age = Date.now() - at
    if (!validId(id) || !nonempty(name) || !nonempty(messageId) || recent.has(messageId) ||
        !Number.isFinite(at) || age < -5000 || age > 600000) return
    recent.add(messageId)
    if (recent.size > 10000) recent.delete(recent.values().next().value)
    try {
      if (text === '!join') await onJoin?.({ id, name, messageId, at })
      else await onClaim({ id, name, messageId, at })
    }
    catch { console.warn('twitch_chat_claim_failed') }
  }

  function watch(c) {
    clearTimeout(c.watchdog)
    c.watchdog = setTimeout(() => disconnect(c), c.timeout ?? 15000).unref()
  }

  function openSocket(c, url) {
    const socket = new WebSocket(url)
    const fail = () => {
      if (c.socket === socket || c.next === socket) disconnect(c)
    }
    socket.addEventListener('close', fail)
    socket.addEventListener('error', fail)
    socket.addEventListener('message', e => { message(c, socket, e.data).catch(fail) })
    return socket
  }

  async function message(c, socket, data) {
    if (active !== c || (socket !== c.socket && socket !== c.next)) return
    const { metadata, payload } = JSON.parse(data)
    const type = metadata.message_type
    if (type === 'revocation') return disconnect(c)
    if (type === 'session_reconnect') {
      const url = payload.session.reconnect_url
      const parsed = new URL(url)
      check(connected(c) && !c.next && parsed.protocol === 'wss:' && !parsed.username && !parsed.password &&
        !parsed.port && (parsed.hostname === 'twitch.tv' || parsed.hostname.endsWith('.twitch.tv')))
      c.next = openSocket(c, url)
      c.handoff = setTimeout(() => disconnect(c), 15000).unref()
      return
    }
    if (socket === c.socket && (type === 'notification' || type === 'session_keepalive')) {
      if (c.session) watch(c)
      if (type === 'notification') return claim(c, metadata, payload)
    }
    if (type === 'session_welcome') {
      const s = payload.session
      check(nonempty(s.id) && s.status === 'connected')
      check(Number.isInteger(s.keepalive_timeout_seconds) && s.keepalive_timeout_seconds > 0 && s.keepalive_timeout_seconds <= 600)
      c.timeout = s.keepalive_timeout_seconds * 1000 + 1000
      watch(c)
      if (socket === c.next) {
        // Twitch transfers the subscription, so never POST again on this path.
        clearTimeout(c.handoff)
        const old = c.socket
        c.socket = socket
        c.session = s.id
        c.next = null
        old.close()
        return
      }
      check(!c.session)
      c.session = s.id
      const { data: [sub] } = await helix(c, 'eventsub/subscriptions', {
        type: 'channel.chat.message', version: '1',
        condition: { broadcaster_user_id: c.id, user_id: c.id },
        transport: { method: 'websocket', session_id: s.id },
      })
      check(nonempty(sub?.id) && sub.status === 'enabled')
      c.subscription = sub.id
      console.info('twitch_chat_connected')
      delay = 1000
    }
  }

  async function connect() {
    const c = active = {}
    try {
      c.grant = load(env)
      c.id = c.grant.user_id
      check(validId(c.id))
      await authorize(c)
      if (active !== c) return
      c.socket = openSocket(c, 'wss://eventsub.wss.twitch.tv/ws')
      watch(c)
    } catch {
      disconnect(c)
    }
  }

  return {
    start() {
      if (running) return
      running = true
      return connect()
    },
    stop() {
      running = false
      clearTimeout(retry)
      disconnect(active)
    },
    async isLive() {
      const c = active
      if (!connected(c)) return false
      try {
        const { data: streams } = await helix(c, `streams?user_id=${c.id}`)
        return connected(c) && streams.some(s => s.user_id === c.id && s.type === 'live')
      } catch { return false }
    },
    async roster() {
      const c = active
      check(connected(c))
      const query = new URLSearchParams({ broadcaster_id: c.id, moderator_id: c.id, first: '1000' })
      const chatters = new Map()
      const seen = new Set()
      for (;;) {
        const { data, pagination } = await helix(c, `chat/chatters?${query}`)
        for (const row of data) {
          const name = row.user_name || row.user_login
          check(validId(row.user_id) && nonempty(name))
          chatters.set(row.user_id, { id: row.user_id, name })
        }
        const cursor = pagination?.cursor
        if (!cursor) return [...chatters.values()]
        check(nonempty(cursor) && !seen.has(cursor))
        seen.add(cursor)
        query.set('after', cursor)
      }
    },
    async send(text) {
      const c = active
      check(connected(c) && nonempty(text) && text.trim() && [...text].length <= 500)
      const { data } = await helix(c, 'chat/messages', { broadcaster_id: c.id, sender_id: c.id, message: text })
      check(data[0]?.is_sent === true)
    },
  }
}
