import { statSync } from 'node:fs'
import { createServer } from 'node:http'
import { isAbsolute } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { bossHourMs, publicTableState } from './workshop-core.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { corsHeaders, createRaidEngine, MAX_RULES_BODY_BYTES, playerLoginRequest, twitchIdToUuid, workshopRequest } from '../worker/workshop-api.ts'
import { createDrops } from './hourly-drop.mjs'

const databasePath = process.env.PIRSTALE_SQLITE_PATH
if (!databasePath || !isAbsolute(databasePath)) throw new Error('Set PIRSTALE_SQLITE_PATH to the absolute path of the imported SQLite database.')
const port = Number(process.env.PORT ?? 8788)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid API port.')

// Test for the database before opening SQLite, which otherwise creates an empty one.
if (!statSync(databasePath).isFile()) throw new Error('The SQLite database path must be a regular file.')
const database = new DatabaseSync(databasePath, { timeout: 5000 })
database.exec('PRAGMA journal_mode = WAL')
database.prepare('SELECT id FROM table_state LIMIT 0').all()

const env = { ...process.env, DB: createSqliteD1(database) }
const provider = env.PIRSTALE_DROP_PROVIDER
let chat, drops, dropTimer
if (provider === 'twitch' || provider === 'kick') {
  const connect = provider === 'kick' ? (await import('./kick-chat.mjs')).createKickChat
    : (await import('./twitch-chat.mjs')).createTwitchChat
  chat = connect({env, onClaim: event => drops.claim(event)})
  if (chat) {
    drops = createDrops({db:database,provider,chat,profileId:twitchIdToUuid,
      exclude: (env.PIRSTALE_DROP_EXCLUDE || '').split(',')})
    env.onPresence = drops.note
  } else {
    console.warn('hourly_chat_not_configured',provider)
    delete env.PIRSTALE_DROP_PROVIDER
  }
}
const engine = createRaidEngine(env)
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
const apiPaths = new Set(['/api/auth/player', '/api/workshop/table', '/api/drops'])
if (chat?.handle) apiPaths.add(`/api/chat/${provider}`)
const allowedOrigins = new Set((process.env.PIRSTALE_ALLOWED_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean))
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://127.0.0.1')
    if (!apiPaths.has(url.pathname)) {
      outgoing.writeHead(404).end()
      return
    }

    const origin = incoming.headers.origin
    if (origin && allowedOrigins.size && !allowedOrigins.has(origin)) {
      outgoing.writeHead(403, { Vary: 'Origin', 'Cache-Control': 'no-store' }).end()
      return
    }

    const method = incoming.method
    if (url.pathname === '/api/drops') {
      const cors = {'Cache-Control':'no-store','Access-Control-Allow-Origin':origin || '*',Vary:'Origin'}
      if (method !== 'GET') return outgoing.writeHead(405, {...cors,Allow:'GET'}).end()
      const payload = drops?.publicState() ?? {now: Date.now(),drop:null}
      return outgoing.writeHead(200,{...cors,'Content-Type':'application/json'}).end(JSON.stringify(payload))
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
        if (total > (chatRoute || url.searchParams.has('admin_rules') ? MAX_RULES_BODY_BYTES : maxBodyBytes)) {
          const request = new Request(url, { method, headers })
          outgoing.writeHead(413, { ...corsHeaders(request), Connection: 'close' }).end()
          return
        }
        chunks.push(chunk)
      }
      if (total) body = Buffer.concat(chunks, total)
    }

    const request = new Request(url, { method, headers, body })
    const response = chatRoute ? await chat.handle(request) : url.pathname === '/api/auth/player'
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
  if (drops) {
    const step = () => drops.tick().catch(error => console.warn('hourly_drop_failed',error?.name))
    void Promise.resolve().then(()=>chat.start()).then(step).catch(()=>console.warn('chat_start_failed',provider))
    dropTimer = setInterval(step, 1000)
  }
})

function stop() {
  stopping = true
  clearTimeout(alarm)
  clearInterval(dropTimer)
  chat?.stop()
  server.close()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)
