import { statSync } from 'node:fs'
import { createServer } from 'node:http'
import { isAbsolute } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { bossHourMs, publicTableState } from './workshop-core.mjs'
import { createSqliteD1 } from './sqlite-d1.mjs'
import { corsHeaders, createRaidEngine, playerLoginRequest, workshopRequest } from '../worker/workshop-api.ts'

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
// Saved game rules carry the Casino and hall render profiles, so the admin rules route takes a larger body.
const maxRulesBodyBytes = 32768
const apiPaths = new Set(['/api/auth/player', '/api/workshop/table'])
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
        if (total > (url.searchParams.has('admin_rules') ? maxRulesBodyBytes : maxBodyBytes)) {
          const request = new Request(url, { method, headers })
          outgoing.writeHead(413, { ...corsHeaders(request), Connection: 'close' }).end()
          return
        }
        chunks.push(chunk)
      }
      if (total) body = Buffer.concat(chunks, total)
    }

    const request = new Request(url, { method, headers, body })
    const response = url.pathname === '/api/auth/player'
      ? await playerLoginRequest(request, env)
      : await workshopRequest(request, env, engine)
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined)
  } catch (error) {
    console.error('hosted_api_error', error)
    if (!outgoing.headersSent) outgoing.writeHead(500)
    outgoing.end()
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Pirstale API listening on 127.0.0.1:${port}`)
  schedule(0)
})

function stop() {
  stopping = true
  clearTimeout(alarm)
  server.close()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)
