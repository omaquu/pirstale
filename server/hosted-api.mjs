import { randomUUID, timingSafeEqual } from 'node:crypto'
import { statSync } from 'node:fs'
import { createServer } from 'node:http'
import { isAbsolute } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { bossHourMs, normalizeProfile, publicTableState } from './workshop-core.mjs'
import { maxUsesForTier } from '../src/cards/equipment.mjs'
import { katkoRelease } from './katko43/release.mjs'
import { createKatko43 } from './katko43/adapter.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { corsHeaders, createRaidEngine, MAX_RULES_BODY_BYTES, playerLoginRequest, twitchIdToUuid, verifyTwitchJwt, workshopRequest } from '../worker/workshop-api.ts'
import { verifySession } from '../worker/player-auth.ts'
import { createDrops } from './hourly-drop.mjs'
import { createSeasonAdmin } from './katko43/season-admin.mjs'
import { createServerUpdater } from './server-update.mjs'
import { createChatBotManager } from './chat-bot-auth.mjs'
import { createViewerChests } from './viewer-chests.mjs'
import { createArcadeEvents } from './arcade-events.mjs'
import { normalizeOverlayRules } from '../src/cards/gameRules.mjs'

const databasePath = process.env.PIRSTALE_SQLITE_PATH
if (!databasePath || !isAbsolute(databasePath)) throw new Error('Set PIRSTALE_SQLITE_PATH to the absolute path of the imported SQLite database.')
const port = Number(process.env.PORT ?? 8788)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid API port.')

// Test for the database before opening SQLite, which otherwise creates an empty one.
if (!statSync(databasePath).isFile()) throw new Error('The SQLite database path must be a regular file.')
const database = new DatabaseSync(databasePath, { timeout: 5000 })
database.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys=ON')
database.prepare('SELECT id FROM table_state LIMIT 0').all()

// Keep chat/drop jobs on their original connection. They have synchronous
// BEGIN/COMMIT sections and must never commit or roll back a Workshop turn.
// A second SQLite handle (not a second engine) serializes them via the WAL
// writer lock, also if a future engine operation spans an event-loop turn.
const workshopDb = new DatabaseSync(databasePath, { timeout: 5000 })
workshopDb.exec('PRAGMA foreign_keys=ON')
const env = { ...process.env, DB: createSqliteD1(workshopDb) }
env.PIRSTALE_KATKO43 = katkoRelease(process.env.PIRSTALE_KATKO43)
env.katko43 = createKatko43(workshopDb,env)
if (env.katko43) database.exec('PRAGMA busy_timeout=0')
const rawProvider = (env.PIRSTALE_DROP_PROVIDER ?? '').trim().toLowerCase()
const requestedProviders = new Set()
if (rawProvider === 'both') {
  requestedProviders.add('twitch')
  requestedProviders.add('kick')
} else if (rawProvider) {
  for (const part of rawProvider.split(',').map(s => s.trim())) {
    if (part === 'twitch' || part === 'kick') requestedProviders.add(part)
  }
  if (requestedProviders.has('twitch') && env.KICK_CHAT_CLIENT_ID) requestedProviders.add('kick')
  if (requestedProviders.has('kick') && env.TWITCH_CHAT_BROADCASTER_LOGIN) requestedProviders.add('twitch')
}
let engine
async function handleChatJoin(event, fallbackProvider) {
  if (!engine) return
  const src = event.provider === 'kick' || event.provider === 'twitch' ? event.provider : fallbackProvider
  const key = await twitchIdToUuid(src === 'kick' ? 'kick:' + event.id : String(event.id))
  const cleanName = String(event.name ?? '').trim().slice(0, 25) || 'Seikkailija'
  try {
    const rawTable = database.prepare("SELECT data FROM table_state WHERE id='main'").get()?.data
    const tbl = rawTable ? JSON.parse(rawTable) : null
    if (tbl?.round?.phase === 'PLAY_CARD') {
      const rawProf = database.prepare('SELECT data FROM profiles WHERE id=?').get(key)?.data
      const raw = rawProf ? JSON.parse(rawProf) : undefined
      const profile = normalizeProfile(raw && env.katko43 ? env.katko43.project(key,raw) : raw)
      const heroes = profile.heroes ?? []
      let activeRow = heroes.find(r => r.hero?.id === profile.active) ?? heroes[0]
      let starterGranted = null
      if (!activeRow) {
        const starter = viewerChests?.claimStarterChest(key, cleanName, src)
        if (starter?.granted && starter.row) {
          activeRow = starter.row
          starterGranted = starter.hero
        } else {
          await bridgeChat.send(`🃏 @${cleanName}: Sinulla ei ole vielä hahmokorttia! Nappaa arkku (!claim) tai käy kaupassa: https://pirstale.omaquu.com/play/#shop`).catch(() => {})
          return
        }
      }
      const cond = activeRow?.condition ?? {}
      const tierMax = maxUsesForTier(activeRow?.hero?.tier)
      if ((cond.repairingRounds ?? 0) > 0 || (Number.isFinite(tierMax) && (cond.spent ?? 0) >= tierMax)) {
        await bridgeChat.send(`🔧 @${cleanName}: Aktiivinen korttisi (${activeRow.hero.name}) on kulunut tai korjauksessa! Kirjoita !repair korjataksesi sen.`).catch(() => {})
        return
      }
      const res = await engine.handleRequest({
        method: 'POST',
        query: new URLSearchParams('join=1'),
        input: {
          ...activeRow.draft,
          player: cleanName,
          profile: key,
          generation: cond.generation ?? 1,
        },
        actorProfile: key,
      })
      if (res?.status === 200) {
        if (starterGranted) {
          await bridgeChat.send(`🎁⚔️ @${cleanName} sai Starter-arkun (✨ ${starterGranted.name} · Common) ja liittyi heti bossiraidiin! Muokkaa korttiasi: https://pirstale.omaquu.com/play/#workshop`).catch(() => {})
        } else {
          await bridgeChat.send(`⚔️ @${cleanName} liittyi bossiraidiin (${activeRow.hero.name})!`).catch(() => {})
        }
      } else if (starterGranted) {
        await bridgeChat.send(`🎁 @${cleanName} sai Starter-arkun (✨ ${starterGranted.name} · Common)! Valitse kortti taisteluun: https://pirstale.omaquu.com/play/#battle`).catch(() => {})
      } else {
        await bridgeChat.send(`⚔️ @${cleanName}: Liittyminen epäonnistui — valitse kortti selaimessa: https://pirstale.omaquu.com/play/#battle`).catch(() => {})
      }
      return
    }
    if (tbl?.dungeon?.phase === 'recruiting') {
      const res = await engine.handleRequest({
        method: 'POST',
        query: new URLSearchParams('dungeon=1'),
        input: { action: 'join', profile: key, name: cleanName, fromChat: true },
        actorProfile: key,
      })
      if (res?.status !== 200 && res?.body?.error) {
        await bridgeChat.send(`🏰 @${cleanName}: ${res.body.error}`).catch(() => {})
      }
      return
    }
    await viewerChests?.handleMessage({ id: event.id, name: cleanName, text: '!boss', provider: src })
  } catch (err) {
    console.error('chat_join_failed', src, err instanceof Error ? err.message : err)
  }
}
const chats = new Map()
let chat, drops, dropTimer
if (requestedProviders.size) {
  for (const name of requestedProviders) {
    const connect = name === 'kick' ? (await import('./kick-chat.mjs')).createKickChat
      : (await import('./twitch-chat.mjs')).createTwitchChat
    const instance = connect({
      env,
      onClaim: event => {
        void viewerChests?.noteActivity({ id: event.id, name: event.name, provider: name }).catch(() => {})
        return activeDrops().claim({ ...event, provider: name })
      },
      onJoin: event => {
        void viewerChests?.noteActivity({ id: event.id, name: event.name, provider: name }).catch(() => {})
        return handleChatJoin(event, name)
      },
    })
    if (instance) chats.set(name, instance)
    else console.warn('hourly_chat_not_configured', name)
  }
  if (chats.size) {
    const list = [...chats.values()]
    chat = list.length === 1 ? list[0] : {
      start: () => Promise.all(list.map(c => c.start())),
      stop: () => { for (const c of list) c.stop() },
      isLive: async () => (await Promise.all(list.map(c => c.isLive().catch(() => false)))).some(Boolean),
      send: async text => {
        const results = await Promise.allSettled(list.map(c => c.send(text)))
        if (!results.some(r => r.status === 'fulfilled')) throw new Error('All chat sends failed')
      },
    }
  } else {
    delete env.PIRSTALE_DROP_PROVIDER
  }
}
let viewerChests
let arcadeEvents
const chatBots = createChatBotManager({
  env,
  onClaim: event => {
    void viewerChests?.noteActivity({ id: event.id, name: event.name, provider: event.provider }).catch(() => {})
    return activeDrops().claim(event)
  },
  onJoin: event => {
    void viewerChests?.noteActivity({ id: event.id, name: event.name, provider: event.provider }).catch(() => {})
    return handleChatJoin(event, event.provider)
  },
  onMessage: async event => {
    void viewerChests?.noteActivity({ id: event.id, name: event.name, provider: event.provider }).catch(() => {})
    const handledArcade = await arcadeEvents?.handleMessage(event)
    if (handledArcade) return true
    return viewerChests?.handleMessage(event)
  },
})
function bridgeProviders() {
  const set = new Set([...chats.keys(), ...chatBots.connectedProviders()])
  return [...set]
}
const bridgeChat = {
  async isLive() {
    const checks = []
    if (chat) checks.push(chat.isLive().catch(() => false))
    if (chatBots.hasAny()) checks.push(chatBots.isLive().catch(() => false))
    if (!checks.length) return false
    return (await Promise.all(checks)).some(Boolean)
  },
  async roster() {
    const list = []
    if (typeof chat?.roster === 'function') {
      try { list.push(...(await chat.roster())) } catch {}
    }
    if (chatBots.hasAny()) {
      try { list.push(...(await chatBots.roster())) } catch {}
    }
    return list
  },
  async send(text) {
    const targets = []
    for (const [name, instance] of chats) {
      if (chatBots.isMessagesEnabled(name)) targets.push(instance.send(text))
    }
    if (chatBots.hasAny() && chatBots.isMessagesEnabled()) targets.push(chatBots.send(text))
    if (!targets.length) return
    const results = await Promise.allSettled(targets)
    if (!results.some(r => r.status === 'fulfilled')) throw new Error('All chat sends failed')
  },
}
viewerChests = createViewerChests({
  lockedHeroes: env.katko43?.locked,
  db: database,
  chat: bridgeChat,
  profileId: twitchIdToUuid,
  exclude: (env.PIRSTALE_DROP_EXCLUDE || '').split(','),
  isDropActive: () => Boolean((drops ?? manualDrops)?.publicState()?.drop),
  openPack: async ({ key, name, packId, isHeroPack }) => {
    if (!engine) return { status: 503, body: { error: 'Palvelin käynnistyy.' } }
    return engine.handleRequest({
      method: 'POST',
      query: new URLSearchParams(isHeroPack ? 'character=1' : 'open=1'),
      input: { action: randomUUID(), packId, player: name },
      actorProfile: key,
    })
  },
})
arcadeEvents = createArcadeEvents({
  db: database,
  chat: bridgeChat,
  profileId: twitchIdToUuid,
  exclude: (env.PIRSTALE_DROP_EXCLUDE || '').split(','),
  isDropActive: () => Boolean((drops ?? manualDrops)?.publicState()?.drop),
})
if (chat || chatBots.hasAny()) {
  const providers = bridgeProviders()
  drops = createDrops({
    db: database,
    provider: providers.length > 1 ? 'both' : (providers[0] ?? 'twitch'),
    chat: bridgeChat,
    profileId: twitchIdToUuid,
    exclude: (env.PIRSTALE_DROP_EXCLUDE || '').split(','),
  })
  env.onPresence = drops.note
}
env.onDungeonNotice = text => bridgeChat.send(text).catch(() => {})
env.onRaidNotice = text => bridgeChat.send(text).catch(() => {})
engine = createRaidEngine(env)
const serverUpdater = createServerUpdater({ env, seasonAdmin:createSeasonAdmin(workshopDb,env,databasePath) })
let manualDrops
function activeDrops() {
  if (drops) return drops
  manualDrops ??= createDrops({
    db: database,
    provider: bridgeProviders().length > 1 ? 'both' : (bridgeProviders()[0] ?? 'twitch'),
    chat: bridgeChat,
    profileId: twitchIdToUuid,
    exclude: (env.PIRSTALE_DROP_EXCLUDE || '').split(','),
  })
  return manualDrops
}
function hasAdminToken(header) {
  const expected = env.PIRSTALE_ADMIN_TOKEN
  if (typeof expected !== 'string' || typeof header !== 'string' || !expected || !header) return false
  const a = Buffer.from(expected, 'utf8'), b = Buffer.from(header, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}
function readOverlayLayout() {
  try {
    const data = database.prepare("SELECT data FROM table_state WHERE id='main'").get()?.data
    return normalizeOverlayRules(data ? JSON.parse(data).rules?.overlay : undefined)
  } catch { return normalizeOverlayRules(undefined) }
}
let alarm
let stopping = false

function schedule(delay) {
  if (!stopping) alarm = setTimeout(tick, delay)
}

async function tick() {
  try {
    const now = Date.now()
    const state = publicTableState(await engine.reconcile(now), now)
    const deadline = state.round.phaseEndsAt > now ? state.round.phaseEndsAt : state.nextBoss.arrivesAt
    schedule(Math.max(1000, Math.min(bossHourMs, deadline - now)))
  } catch (error) {
    console.error('raid_alarm_failed', error)
    schedule(5000)
  }
}

const maxBodyBytes = 4096
const apiPaths = new Set(['/api/katko43/status', '/api/auth/player', '/api/workshop/table', '/api/drops', '/api/admin/server-update', '/api/admin/drop', '/api/chat/kick'])
for (const [name, instance] of chats) {
  if (instance.handle) apiPaths.add(`/api/chat/${name}`)
}
const allowedOrigins = new Set((process.env.PIRSTALE_ALLOWED_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean))
const isTwitchExtOrigin = value => typeof value === 'string' && /^https:\/\/[a-z0-9-]+\.ext-twitch\.tv$/i.test(value)
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://127.0.0.1')
    if (!apiPaths.has(url.pathname) || (url.pathname === '/api/chat/kick' && !chats.has('kick') && !chatBots.connectedProviders().includes('kick'))) {
      outgoing.writeHead(404).end()
      return
    }

    const origin = incoming.headers.origin
    if (origin && allowedOrigins.size && !allowedOrigins.has(origin) && !isTwitchExtOrigin(origin)) {
      outgoing.writeHead(403, { Vary: 'Origin', 'Cache-Control': 'no-store' }).end()
      return
    }

    const method = incoming.method
    if (url.pathname === '/api/katko43/status') {
      const headers = origin ? { Origin: origin } : {}
      const cors = { ...corsHeaders(new Request(url, { headers })), 'Cache-Control': 'no-store' }
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'GET') return outgoing.writeHead(405, { ...cors, Allow:'GET, OPTIONS' }).end()
      return outgoing.writeHead(200, { ...cors, 'Content-Type':'application/json' })
        .end(JSON.stringify({ enabled: env.PIRSTALE_KATKO43 === '1' }))
    }
    const isDropsRead = url.pathname === '/api/drops'
      || (url.pathname === '/api/workshop/table' && url.searchParams.has('drops'))
    if (isDropsRead) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = { ...corsHeaders(new Request(url, { method, headers: reqHeaders })), 'Cache-Control': 'no-store' }
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'GET') return outgoing.writeHead(405, { ...cors, Allow: 'GET, OPTIONS' }).end()
      const basePayload = (drops ?? manualDrops)?.publicState() ?? { now: Date.now(), drop: null, overlay: readOverlayLayout() }
      const payload = { ...basePayload, chestAlert: viewerChests.publicAlert(), ...arcadeEvents.publicState(), katko43: env.PIRSTALE_KATKO43 === '1' }
      return outgoing.writeHead(200, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
    }
    const isAdminClaw = url.pathname === '/api/workshop/table' && url.searchParams.has('admin_claw')
    if (isAdminClaw) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      if (!hasAdminToken(reqHeaders.get('X-Pirstale-Admin'))) {
        return outgoing.writeHead(403, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'broadcaster_only' }))
      }
      const res = await arcadeEvents.triggerClawNow()
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(res))
    }
    const isAdminWheelTest = url.pathname === '/api/workshop/table' && url.searchParams.has('admin_wheel_test')
    if (isAdminWheelTest) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      if (!hasAdminToken(reqHeaders.get('X-Pirstale-Admin'))) {
        return outgoing.writeHead(403, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'broadcaster_only' }))
      }
      const res = await arcadeEvents.triggerWheelPreview()
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(res))
    }
    const isAdminChest = url.pathname === '/api/workshop/table' && url.searchParams.has('admin_chest')
    if (isAdminChest) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      if (!hasAdminToken(reqHeaders.get('X-Pirstale-Admin'))) {
        return outgoing.writeHead(403, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'broadcaster_only' }))
      }
      const res = await viewerChests.triggerRandomChest({ testFallback: true })
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(res))
    }
    const isOpenPersonalChests = url.pathname === '/api/workshop/table' && url.searchParams.has('open_personal_chests')
    if (isOpenPersonalChests) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      const auth = reqHeaders.get('Authorization') ?? ''
      const session = auth.startsWith('Player ') ? await verifySession(auth.slice(7).trim(), env.PLAYER_SESSION_SECRET) : null
      const twitchAuth = !session && auth.startsWith('Bearer ') ? await verifyTwitchJwt(auth, env.TWITCH_EXT_SECRET) : null
      if (!session && !twitchAuth) {
        return outgoing.writeHead(401, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Kirjaudu sisään avataksesi arkut.' }))
      }
      const profileId = session ? session.profileId : twitchAuth.profileId
      let playerName = session?.name ?? ''
      if (!playerName) {
        try {
          const raw = database.prepare('SELECT data FROM profiles WHERE id=?').get(profileId)?.data
          const parsed = raw ? JSON.parse(raw) : null
          playerName = String(parsed?.player || parsed?.ownDraft?.player || '').trim()
        } catch {}
      }
      const res = viewerChests.openChestsByKey(profileId, playerName || 'Seikkailija', session?.provider || 'twitch')
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(res))
    }
    const isClaimStarterChest = url.pathname === '/api/workshop/table' && url.searchParams.has('claim_starter_chest')
    if (isClaimStarterChest) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      const auth = reqHeaders.get('Authorization') ?? ''
      const session = auth.startsWith('Player ') ? await verifySession(auth.slice(7).trim(), env.PLAYER_SESSION_SECRET) : null
      const twitchAuth = !session && auth.startsWith('Bearer ') ? await verifyTwitchJwt(auth, env.TWITCH_EXT_SECRET) : null
      if (!session && !twitchAuth) {
        return outgoing.writeHead(401, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Kirjaudu Twitch- tai Kick-tilillä avataksesi Starter-arkun.' }))
      }
      const profileId = session ? session.profileId : twitchAuth.profileId
      let playerName = session?.name ?? ''
      if (!playerName) {
        try {
          const raw = database.prepare('SELECT data FROM profiles WHERE id=?').get(profileId)?.data
          const parsed = raw ? JSON.parse(raw) : null
          playerName = String(parsed?.player || parsed?.ownDraft?.player || '').trim()
        } catch {}
      }
      const res = viewerChests.claimStarterChest(profileId, playerName || 'Seikkailija', session?.provider || 'twitch')
      if (res.banned) {
        return outgoing.writeHead(403, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ok: false, error: 'Pelaaja on estetty.' }))
      }
      if (!res.granted) {
        return outgoing.writeHead(409, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ok: false, error: 'Starter-arkku on jo avattu tai sinulla on jo hahmokortti.' }))
      }
      return outgoing.writeHead(200, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ok: true, hero: res.hero, row: res.row }))
    }
    const isClaimDrop = url.pathname === '/api/workshop/table' && url.searchParams.has('claim_drop')
    if (isClaimDrop) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      const auth = reqHeaders.get('Authorization') ?? ''
      const session = auth.startsWith('Player ') ? await verifySession(auth.slice(7).trim(), env.PLAYER_SESSION_SECRET) : null
      const twitchAuth = !session && auth.startsWith('Bearer ') ? await verifyTwitchJwt(auth, env.TWITCH_EXT_SECRET) : null
      if (!session && !twitchAuth) {
        return outgoing.writeHead(401, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Kirjaudu sisään osallistuaksesi arkkuun.' }))
      }
      const profileId = session ? session.profileId : twitchAuth.profileId
      let playerName = session?.name ?? ''
      if (!playerName) {
        try {
          const raw = database.prepare('SELECT data FROM profiles WHERE id=?').get(profileId)?.data
          const parsed = raw ? JSON.parse(raw) : null
          playerName = String(parsed?.player || parsed?.ownDraft?.player || '').trim()
        } catch {}
      }
      const res = activeDrops().claimByProfileKey({ key: profileId, name: playerName || 'Seikkailija' })
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(res))
    }
    const isAdminDrop = url.pathname === '/api/admin/drop'
      || (url.pathname === '/api/workshop/table' && url.searchParams.has('admin_drop'))
    if (isAdminDrop) {
      const reqHeaders = new Headers()
      for (const [name, values] of Object.entries(incoming.headersDistinct)) for (const value of values) reqHeaders.append(name, value)
      const cors = corsHeaders(new Request(url, { method, headers: reqHeaders }))
      if (method === 'OPTIONS') return outgoing.writeHead(204, cors).end()
      if (method !== 'POST') return outgoing.writeHead(405, { ...cors, Allow: 'POST, OPTIONS' }).end()
      if (!hasAdminToken(reqHeaders.get('X-Pirstale-Admin'))) {
        return outgoing.writeHead(403, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'broadcaster_only' }))
      }
      const res = await activeDrops().triggerNow()
      const chatProviders = bridgeProviders()
      return outgoing.writeHead(res.status, { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ...res, chatProviders }))
    }
    const chatRoute = url.pathname.startsWith('/api/chat/')
    const headers = new Headers()
    for (const [name, values] of Object.entries(incoming.headersDistinct)) {
      for (const value of values) headers.append(name, value)
    }
    let body
    if (method !== 'GET' && method !== 'HEAD') {
      const chunks = []
      let total = 0
      for await (const chunk of incoming.iterator({ destroyOnReturn: false })) {
        total += chunk.length
        if (total > (chatRoute || url.searchParams.has('admin_rules') || url.searchParams.has('kick_webhook') ? MAX_RULES_BODY_BYTES : maxBodyBytes)) {
          const request = new Request(url, { method, headers })
          outgoing.writeHead(413, { ...corsHeaders(request), Connection: 'close' }).end()
          return
        }
        chunks.push(chunk)
      }
      if (total) body = Buffer.concat(chunks, total)
    }

    const request = new Request(url, { method, headers, body })
    const chatHandler = chatRoute ? chats.get(url.pathname.slice('/api/chat/'.length)) : undefined
    const isServerUpdate = url.pathname === '/api/admin/server-update'
      || (url.pathname === '/api/workshop/table' && (url.searchParams.has('server_update') || url.searchParams.has('admin_katko_season')))
    const isChatBot = url.pathname === '/api/workshop/table' && url.searchParams.has('chat_bot')
    const isKickWebhook = (url.pathname === '/api/workshop/table' && url.searchParams.has('kick_webhook'))
      || (url.pathname === '/api/chat/kick' && method === 'POST' && (!chatHandler || chatBots.connectedProviders().includes('kick')))
    const response = isServerUpdate
      ? await serverUpdater.handle(request, corsHeaders(request))
      : isChatBot
        ? await chatBots.handleAdminRequest(request, corsHeaders(request))
        : isKickWebhook
          ? await chatBots.handleKickWebhook(request)
          : chatHandler ? await chatHandler.handle(request) : url.pathname === '/api/auth/player'
            ? await playerLoginRequest(request, env)
            : await workshopRequest(request, env, engine)
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined)
  } catch (error) {
    console.error('hosted_api_error', error?.name)
    if (!outgoing.headersSent) outgoing.writeHead(500)
    outgoing.end()
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Pirstale API listening on 127.0.0.1:${port}`)
  schedule(0)
  const step = () => {
    const active = drops ?? (chatBots.hasAny() ? activeDrops() : manualDrops)
    void active?.tick().catch(error => console.warn('hourly_drop_failed', error?.name))
    void viewerChests.tick().catch(() => {})
    void arcadeEvents.tick().catch(() => {})
    void engine.reconcile(Date.now()).catch(() => {})
  }
  chatBots.start()
  if (drops && chat) {
    void Promise.resolve().then(() => chat.start()).then(step).catch(() => console.warn('chat_start_failed', rawProvider))
  } else if (chatBots.hasAny()) {
    step()
  }
  dropTimer = setInterval(step, 1000)
})

function stop() {
  stopping = true
  clearTimeout(alarm)
  clearInterval(dropTimer)
  chat?.stop()
  chatBots.stop()
  server.close()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)