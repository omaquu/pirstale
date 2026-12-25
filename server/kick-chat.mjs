import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto'

const api = 'https://api.kick.com/public/v1/'
const oauth = 'https://id.kick.com/oauth/'
const scope = 'user:read channel:read chat:write events:subscribe'
const event = 'chat.message.sent'
const cookie = '__Host-kick-connect'
const nonce = () => randomBytes(32).toString('base64url')

function reply(status, text = null, headers = {}) {
  return new Response(text, { status, headers: {
    'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", ...headers,
  } })
}

async function json(url, options) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw Error('Kick request failed')
  return response.json()
}

async function request(path, access, payload) {
  const headers = { Authorization: `Bearer ${access}` }
  if (payload) headers['Content-Type'] = 'application/json'
  return (await json(api + path, { method: payload ? 'POST' : 'GET', headers, body: JSON.stringify(payload) })).data
}

async function subscribe(access, broadcaster) {
  const path = 'events/subscriptions'
  const existing = await request(path, access)
  const match = existing.find(row => row.event === event && row.version === 1 &&
    row.method === 'webhook' && row.broadcaster_user_id === broadcaster)
  if (match?.id) return match.id
  // User access tokens subscribe on their own channel.
  const created = await request(path, access, { events: [{ name: event, version: 1 }], method: 'webhook' })
  const row = created.find(row => row.name === event && row.version === 1)
  if (row?.error || !row?.subscription_id) throw Error('Kick subscription failed')
  return row.subscription_id
}

async function publicKey() {
  const result = await json(api + 'public-key')
  const key = createPublicKey(result.data.public_key)
  if (key.asymmetricKeyType !== 'rsa') throw Error('Invalid Kick key')
  return key
}

export function createKickChat({ env, onClaim, onJoin }) {
  const { KICK_CHAT_CLIENT_ID: client_id, KICK_CHAT_CLIENT_SECRET: client_secret,
    KICK_CHAT_REDIRECT_URI: redirect_uri, KICK_CHAT_BROADCASTER_ID: owner } = env
  const broadcaster = Number(owner)
  const redirect = URL.parse(redirect_uri)
  if (!client_id || !client_secret || !Number.isSafeInteger(broadcaster) || broadcaster <= 0 ||
      String(broadcaster) !== owner || redirect?.protocol !== 'https:' ||
      redirect_uri !== `${redirect.origin}/api/chat/kick`) return null

  const pending = new Map()
  const seen = new Map()
  let running = false
  let session

  function connect() {
    const state = nonce()
    const verifier = nonce()
    const browser = nonce()
    if (pending.size >= 128) pending.delete(pending.keys().next().value)
    pending.set(state, { verifier, browser, expires: Date.now() + 300_000 })
    const params = new URLSearchParams({ client_id, response_type: 'code', redirect_uri, scope, state,
      code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') })
    return reply(302, null, {
      Location: `${oauth}authorize?${params}`,
      'Set-Cookie': `${cookie}=${browser}; Max-Age=300; Path=/; Secure; HttpOnly; SameSite=Lax`,
    })
  }

  async function token(fields) {
    const data = await json(oauth + 'token', { method: 'POST', body: new URLSearchParams({ client_id, client_secret, ...fields }) })
    if (data.scope != null && !scope.split(' ').every(s => data.scope.split(/\s+/).includes(s))) throw Error('Missing Kick scope')
    const expires = Date.now() + Number(data.expires_in) * 1000
    const refresh = data.refresh_token || fields.refresh_token
    if (!data.access_token || !refresh || !Number.isFinite(expires) || expires <= Date.now()) throw Error('Invalid Kick token')
    return { access: data.access_token, refresh, expires }
  }

  async function accessToken(current) {
    if (current.credentials.expires <= Date.now() + 60_000) {
      current.renewal ??= token({ grant_type: 'refresh_token', refresh_token: current.credentials.refresh })
        .finally(() => { current.renewal = undefined })
      current.credentials = await current.renewal
    }
    if (session !== current) throw Error('Kick chat stopped')
    return current.credentials.access
  }

  async function authorize(params, cookies) {
    const state = params.get('state')
    const flow = pending.get(state)
    const code = params.get('code')
    if (!flow || !code || flow.expires <= Date.now() || !cookies?.split(/; */).includes(`${cookie}=${flow.browser}`)) return reply(403)
    pending.delete(state)
    const credentials = await token({ grant_type: 'authorization_code', code, code_verifier: flow.verifier, redirect_uri })
    const users = await request('users', credentials.access)
    if (users?.length !== 1 || users[0].user_id !== broadcaster) return reply(403, 'Kirjaudu määritetyn Kick-kanavan omistajana.')
    const key = await publicKey()
    const subscription = await subscribe(credentials.access, broadcaster)
    if (!running) return reply(503)
    session = { credentials, key, subscription, keyUpdated: Date.now() }
    return reply(200, 'Kick-chat yhdistetty. Voit sulkea välilehden.')
  }

  async function webhook(req) {
    const current = session
    if (!current) return reply(503)
    const header = name => req.headers.get(`Kick-Event-${name}`)
    const id = header('Message-Id')
    const timestamp = header('Message-Timestamp')
    const signature = header('Signature')
    const now = Date.now()
    const fresh = time => time >= now - 300_000 && time <= now + 30_000
    if (!id || !/^[\w-]{1,128}$/.test(id) || !signature || !/^[A-Za-z0-9+/]+={0,2}$/.test(signature) ||
        !fresh(Date.parse(timestamp))) return reply(401)
    const body = Buffer.from(await req.arrayBuffer())
    if (body.length > 65536) return reply(413)
    const bytes = Buffer.concat([Buffer.from(`${id}.${timestamp}.`), body])
    if (!verify('RSA-SHA256', bytes, current.key, Buffer.from(signature, 'base64'))) return reply(401)
    if (current !== session || header('Type') !== event || header('Version') !== '1' ||
        header('Subscription-Id') !== current.subscription) return reply(204)

    const data = JSON.parse(body.toString('utf8'))
    const sender = data?.sender
    const messageId = data?.message_id
    const at = Date.parse(data?.created_at)
    const content = data?.content
    if ((content !== '!roll' && content !== '!claim' && content !== '!join') || data.broadcaster?.user_id !== broadcaster ||
        sender?.is_anonymous !== false || !Number.isSafeInteger(sender.user_id) || sender.user_id <= 0 ||
        typeof messageId !== 'string' || !messageId || !fresh(at)) return reply(204)

    // Reserve before awaiting application code, including concurrent Kick retries.
    for (const [key, until] of seen) {
      if (until > now) break
      seen.delete(key)
    }
    if (seen.has(messageId)) return reply(204)
    if (seen.size >= 10000) return reply(503)
    seen.set(messageId, now + 330_000)
    try {
      const name = typeof sender.username === 'string' ? sender.username : ''
      if (content === '!join') await onJoin?.({ id: String(sender.user_id), name, messageId, at })
      else await onClaim({ id: String(sender.user_id), name, messageId, at })
      return reply(204)
    } catch {
      seen.delete(messageId)
      return reply(503)
    }
  }

  return {
    start() { running = true },
    stop() { running = false; session = undefined; pending.clear() },
    async isLive() {
      const current = session
      if (!current) return false
      try {
        const access = await accessToken(current)
        // Refresh on trusted scheduler ticks, never at the request of an invalid signature.
        if (Date.now() - current.keyUpdated >= 300_000) {
          current.key = await publicKey()
          current.keyUpdated = Date.now()
        }
        current.subscription = await subscribe(access, broadcaster)
        const channels = await request(`channels?broadcaster_user_id=${broadcaster}`, access)
        return current === session && channels.some(row => row.broadcaster_user_id === broadcaster && row.stream?.is_live === true)
      } catch {
        return false
      }
    },
    async send(text) {
      if (!session || typeof text !== 'string' || !text.trim() || text.length > 500) throw Error('Kick chat unavailable')
      try {
        const access = await accessToken(session)
        const result = await request('chat', access, { type: 'user', broadcaster_user_id: broadcaster, content: text })
        if (result?.is_sent === true) return
      } catch { /* Never expose transport errors or provider responses to callers. */ }
      throw Error('Kick chat send failed')
    },
    async handle(req) {
      if (!running) return reply(503)
      const { pathname, searchParams } = new URL(req.url)
      if (pathname !== redirect.pathname) return reply(404)
      try {
        if (req.method === 'POST') return await webhook(req)
        if (req.method !== 'GET') return reply(405)
        if (searchParams.get('connect') === '1') return connect()
        return await authorize(searchParams, req.headers.get('cookie'))
      } catch {
        return reply(502, 'Kick-yhteys epäonnistui. Aloita valtuutus uudelleen.')
      }
    },
  }
}
