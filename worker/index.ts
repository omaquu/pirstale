import { createDuelStorage } from './duel-storage'
import { loginRequest, verifySession, type LoginEnv } from './player-auth'
import { DurableObject } from 'cloudflare:workers'
import { bossHourMs, createWorkshopEngine, publicTableState } from '../server/workshop-core.mjs'

const TABLE_ROW_ID = 'main'
const RAID_COORDINATOR_NAME = 'pirstale-table'
const MAX_BODY_BYTES = 4096

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Pirstale-Admin',
    Vary: 'Origin',
  }
}

type TwitchJwtClaims = {
  user_id?: string
  opaque_user_id?: string
  channel_id?: string
  role?: string
  exp?: number
}

function base64UrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/')
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function twitchIdToUuid(rawId: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`pirstale-twitch:${rawId}`)))
  hash[6] = (hash[6] & 0x0f) | 0x50
  hash[8] = (hash[8] & 0x3f) | 0x80
  const hex = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

async function verifyTwitchJwt(
  authHeader: string | null,
  secretBase64?: string,
): Promise<{ profileId: string; role: string; channelId: string } | null> {
  if (!authHeader || !secretBase64) return null
  const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(authHeader.trim())
  if (!match) return null
  const [headerB64, payloadB64, sigB64] = match[1].split('.')
  try {
    const secretRaw = atob(secretBase64.trim())
    const secretBytes = new Uint8Array(secretRaw.length)
    for (let i = 0; i < secretRaw.length; i++) secretBytes[i] = secretRaw.charCodeAt(i)
    const key = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToBytes(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`),
    )
    if (!valid) return null
    const claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64))) as TwitchJwtClaims
    if (typeof claims.exp === 'number' && claims.exp * 1000 <= Date.now()) return null
    const rawUser = claims.user_id || claims.opaque_user_id
    if (!rawUser) return null
    return {
      profileId: await twitchIdToUuid(rawUser),
      role: claims.role ?? 'viewer',
      channelId: claims.channel_id ?? '',
    }
  } catch {
    return null
  }
}

type PackListing = { id: string; seller: string; packId: string; priceCents: number; createdAt: number; expiresAt?: number; discount?: number; escrow?: unknown }
type StoredPackListing = Omit<PackListing, 'expiresAt' | 'discount' | 'escrow'> & { details: string }
const decodeListing = ({ details, ...listing }: StoredPackListing): PackListing => ({ ...listing, ...JSON.parse(details) })
type EconomyWrite = {
  profiles: [string, unknown][]
  listingToAdd?: PackListing
  listingToRemove?: string
  receipt: { key: string; action: string; result: unknown }
}

function createD1Storage(db: D1Database) {
  const duels = createDuelStorage(db)
  const writeProfile = (key: string, value: unknown) => db
    .prepare(
      'INSERT INTO profiles (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
    )
    .bind(key, JSON.stringify(value), Date.now())
  const listingSelect = 'SELECT id, seller, pack_id AS packId, price_cents AS priceCents, created_at AS createdAt, details FROM pack_listings'
  return {
    duels,
    async listPackListings(owner: string | null, now: number) {
      const live = db.prepare(`${listingSelect} WHERE seller != ?1 AND seller != 'mirella' AND (json_extract(details, '$.expiresAt') IS NULL OR json_extract(details, '$.expiresAt') > ?2) ORDER BY created_at DESC LIMIT 100`).bind(owner ?? '', now)
      const results = owner ? await db.batch<StoredPackListing>([db.prepare(`${listingSelect} WHERE seller = ?1 ORDER BY created_at DESC`).bind(owner), live])
        : [await live.all<StoredPackListing>()]
      return results.flatMap(({ results: rows }) => rows.map(decodeListing))
    },
    async listMerchantCards() {
      const rows = await db.prepare(`${listingSelect} WHERE seller = 'mirella'`).all<StoredPackListing>()
      return rows.results.map(decodeListing)
    },
    async getPackListing(id: string) {
      const row = await db.prepare(`${listingSelect} WHERE id = ?1`).bind(id).first<StoredPackListing>()
      return row ? decodeListing(row) : null
    },
    async getEconomyReceipt(key: string, action: string) {
      const row = await db.prepare('SELECT result FROM economy_receipts WHERE profile_id = ?1 AND action_id = ?2')
        .bind(key, action).first<{ result: string }>()
      return row ? JSON.parse(row.result) : null
    },
    async commitEconomy({ profiles, listingToAdd, listingToRemove, receipt }: EconomyWrite) {
      const writes = [
        db.prepare('INSERT INTO economy_receipts (profile_id, action_id, result) VALUES (?1, ?2, ?3)')
          .bind(receipt.key, receipt.action, JSON.stringify(receipt.result)),
        ...profiles.flatMap(([key, value]) => [writeProfile(key,value), ...duels.profileWrite(key,value)]),
      ]
      if (listingToAdd) {
        const { id, seller, packId, priceCents, createdAt, expiresAt, discount, escrow } = listingToAdd
        writes.push(db.prepare('INSERT INTO pack_listings (id, seller, pack_id, price_cents, created_at, details) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(id) DO UPDATE SET details = excluded.details')
          .bind(id, seller, packId, priceCents, createdAt, JSON.stringify({ expiresAt, discount, escrow })))
      }
      if (listingToRemove) writes.push(db.prepare('DELETE FROM pack_listings WHERE id = ?1').bind(listingToRemove))
      await db.batch(writes)
    },
    async getTable() {
      const row = await db
        .prepare('SELECT data FROM table_state WHERE id = ?1')
        .bind(TABLE_ROW_ID)
        .first<{ data: string }>()
      return row ? JSON.parse(row.data) : null
    },
    async setTable(next: unknown) {
      await db
        .prepare(
          'INSERT INTO table_state (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
        )
        .bind(TABLE_ROW_ID, JSON.stringify(next), Date.now())
        .run()
    },
    async getProfile(key: string) {
      const row = await db.prepare('SELECT data FROM profiles WHERE id = ?1').bind(key).first<{ data: string }>()
      return row ? JSON.parse(row.data) : null
    },
    async setProfile(key: string, value: unknown) {
      await db.batch([writeProfile(key,value), ...duels.profileWrite(key,value)])
    },
    async getAttendance(key: string) {
      const row = await db
        .prepare('SELECT last_seen_at FROM attendance WHERE profile_id = ?1')
        .bind(key)
        .first<{ last_seen_at: number }>()
      return row ? Number(row.last_seen_at) : null
    },
    async setAttendance(key: string, ts: number) {
      await db
        .prepare(
          'INSERT INTO attendance (profile_id, last_seen_at) VALUES (?1, ?2) ON CONFLICT(profile_id) DO UPDATE SET last_seen_at = excluded.last_seen_at',
        )
        .bind(key, ts)
        .run()
    },
    async listProfiles() {
      const rows = await db
        .prepare('SELECT id, data FROM profiles ORDER BY updated_at DESC LIMIT 200')
        .all<{ id: string; data: string }>()
      return (rows.results ?? []).map((row) => ({ id: row.id, ...JSON.parse(row.data) }))
    },
  }
}

async function readBoundedJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; status: number }> {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') return { ok: false, status: 415 }

  const reader = request.body?.getReader()
  if (!reader) return { ok: false, status: 400 }

  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_BODY_BYTES) {
      await reader.cancel()
      return { ok: false, status: 413 }
    }
    chunks.push(value)
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(merged)) }
  } catch {
    return { ok: false, status: 400 }
  }
}

type WorkerEnv = Env & LoginEnv & { RAID_COORDINATOR: DurableObjectNamespace; PIRSTALE_ADMIN_TOKEN?: string }

function raidFailureReason(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (/spending (cap|limit)/i.test(message)) return 'spending_limit'
  if (/daily|per day/i.test(message)) return 'daily_limit'
  if (/free tier|free plan|quota|limit exceeded|exceeded.*limit/i.test(message)) return 'usage_limit'
  if (/not a function|undefined.*(binding|namespace)|class.*(not found|not exported|does not exist)/i.test(message)) return 'binding_error'
  if (/overload/i.test(message)) return 'overloaded'
  if (/internal error/i.test(message)) return 'runtime_error'
  return 'coordinator_error'
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/auth/player') return loginRequest(request, env, twitchIdToUuid)
    if (url.pathname !== '/api/workshop/table') return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
    const cacheKey = request.method === 'GET' && url.search === '?snapshot=1' && !request.headers.has('Authorization')
      ? new Request(url) : null
    if (cacheKey) {
      const cached = await caches.default.match(cacheKey).catch(() => undefined)
      if (cached) {
        const headers = new Headers(cached.headers)
        for (const [name, value] of Object.entries(corsHeaders(request))) headers.set(name, value)
        headers.set('Cache-Control', 'no-store')
        return new Response(cached.body, { status: cached.status, headers })
      }
    }
    try {
      const coordinator = env.RAID_COORDINATOR
      const response = await coordinator.get(coordinator.idFromName(RAID_COORDINATOR_NAME)).fetch(request)
      if (cacheKey && response.ok) {
        const headers = new Headers(response.headers)
        headers.delete('Access-Control-Allow-Origin')
        headers.delete('Vary')
        headers.set('Cache-Control', 'public, max-age=4')
        const cached = new Response(response.clone().body, { status: response.status, headers })
        ctx.waitUntil(caches.default.put(cacheKey, cached).catch(() => {}))
      }
      return response
    } catch (error) {
      const reason = raidFailureReason(error)
      console.error('raid_coordinator_unavailable', reason, error)
      return Response.json({ error: 'raid_unavailable', reason }, {
        status: 503,
        headers: {
          ...corsHeaders(request),
          'Access-Control-Expose-Headers': 'Retry-After',
          'Cache-Control': 'no-store',
          'Retry-After': ['usage_limit', 'daily_limit', 'spending_limit'].includes(reason) ? '60' : '2',
        },
      })
    }
  },
} satisfies ExportedHandler<WorkerEnv>

export class RaidCoordinator extends DurableObject<WorkerEnv> {
  private engine: ReturnType<typeof createWorkshopEngine>
  private alarmInitialized = false
  private alarmInitialization?: Promise<void>

  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env)
    this.engine = createWorkshopEngine({ storage: createD1Storage(env.DB) })
  }

  private ensureAlarm() {
    if (this.alarmInitialized || this.alarmInitialization) return
    // Keep requests serving the persisted raid while alarm storage recovers.
    this.alarmInitialization = this.initializeAlarm()
      .catch(error => console.error('raid_alarm_initialization_failed', error))
      .finally(() => { this.alarmInitialization = undefined })
    this.ctx.waitUntil(this.alarmInitialization)
  }

  private async initializeAlarm() {
    if (await this.ctx.storage.getAlarm() === null) {
      await this.ctx.storage.setAlarm((Math.floor(Date.now() / bossHourMs) + 1) * bossHourMs)
    }
    this.alarmInitialized = true
  }

  async alarm() {
    // The D1 table is shared. A retired coordinator must never advance it.
    if (!this.ctx.id.equals(this.env.RAID_COORDINATOR.idFromName(RAID_COORDINATOR_NAME))) return
    this.alarmInitialized = true
    await this.alarmInitialization
    try {
      const now = Date.now()
      const state = publicTableState(await this.engine.reconcile(now), now)
      // Let an active raid settle before applying a boss rotation that is already due.
      const deadline = state.round.phaseEndsAt > now
        ? state.round.phaseEndsAt : state.nextBoss.arrivesAt
      await this.ctx.storage.setAlarm(Math.max(now + 1000, deadline))
    } catch (error) {
      this.alarmInitialized = false
      throw error
    }
  }

  async fetch(request: Request): Promise<Response> {
    const env = this.env
    const url = new URL(request.url)

    const cors = corsHeaders(request)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors })
    }

    if (request.method !== 'GET' && request.method !== 'POST' && request.method !== 'PUT') {
      return new Response(null, { status: 405, headers: { ...cors, Allow: 'GET, POST, PUT, OPTIONS' } })
    }

    let input: unknown = null
    if (request.method === 'POST' || request.method === 'PUT') {
      const parsed = await readBoundedJson(request)
      if (!parsed.ok) {
        return new Response(null, { status: parsed.status, headers: cors })
      }
      input = parsed.value
    }

    try {
      const authHeader = request.headers.get('Authorization')
      const session = authHeader?.startsWith('Player ') ? await verifySession(authHeader.slice(7), env.PLAYER_SESSION_SECRET) : null
      const twitchAuth = session ? { profileId: session.profileId, role: 'viewer' } : await verifyTwitchJwt(authHeader, env.TWITCH_EXT_SECRET)
      if (authHeader && !twitchAuth) {
        return new Response(JSON.stringify({ error: 'invalid_twitch_jwt' }), {
          status: 401,
          headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
        })
      }
      if (url.searchParams.has('duels') && !twitchAuth) return new Response(JSON.stringify({error:'Kirjaudu kaksintaistelua varten.'}), {
        status:401,headers:{...cors,'Content-Type':'application/json; charset=utf-8'},
      })
      const isAdminRoute = ['admin', 'boss', 'demoRaid'].some((key) => url.searchParams.has(key))
      const adminSecret = request.headers.get('X-Pirstale-Admin')
      const isAdmin = twitchAuth?.role === 'broadcaster' || twitchAuth?.role === 'moderator'
        || (!!env.PIRSTALE_ADMIN_TOKEN && adminSecret === env.PIRSTALE_ADMIN_TOKEN)
      if (isAdminRoute && !isAdmin) {
        return new Response(JSON.stringify({ error: 'broadcaster_only' }), {
          status: 403,
          headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
        })
      }

      const query = new URLSearchParams(url.searchParams)
      if (query.has('duels') && twitchAuth) {
        query.set('profile',twitchAuth.profileId)
        if (session?.name) query.set('name',session.name)
        if (input && typeof input === 'object' && !Array.isArray(input)) input={...input,profile:twitchAuth.profileId}
      }
      const requestedProfiles = [query.get('profile'), (input as { profile?: string } | null)?.profile]
      if (!twitchAuth && requestedProfiles.some(id => typeof id === 'string' && id[14] === '5')) {
        return new Response(null, { status: 401, headers: cors })
      }
      if (twitchAuth) {
        if (query.has('profile')) query.set('profile', twitchAuth.profileId)
        if (input && typeof input === 'object' && !Array.isArray(input) && 'profile' in (input as Record<string, unknown>)) {
          input = { ...(input as Record<string, unknown>), profile: twitchAuth.profileId, ...(session ? {player: session.name} : {}) }
        }
      }

      this.ensureAlarm()
      const engine = this.engine

      // For EventSource requests without ?snapshot=1, ?profile=, or ?admin=1, emit a valid single-event SSE payload
      // with a short retry so browsers cleanly stay in sync without holding open Worker isolates.
      if (request.method === 'GET' && !query.has('profile') && !query.has('snapshot') && !query.has('admin') && !query.has('market') && !query.has('duels')) {
        const pub = await engine.getPublicState()
        const body = `retry: 1200\ndata: ${JSON.stringify(pub)}\n\n`
        return new Response(body, {
          status: 200,
          headers: {
            ...cors,
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-store',
          },
        })
      }

      const result = await engine.handleRequest({
        method: request.method,
        query,
        input,
      })

      console.log(
        JSON.stringify({
          message: 'workshop_api',
          method: request.method,
          actions: [...url.searchParams.keys()].filter((key) => key !== 'profile'),
          status: result.status,
        }),
      )

      const extraHeaders = 'headers' in result && result.headers ? result.headers : {}

      if ('body' in result && result.body !== undefined) {
        return new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: {
            ...cors,
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...extraHeaders,
          },
        })
      }

      return new Response(null, {
        status: result.status,
        headers: { ...cors, ...extraHeaders },
      })
    } catch (error) {
      console.error(
        JSON.stringify({
          message: 'workshop_api_error',
          method: request.method,
          actions: [...url.searchParams.keys()].filter((key) => key !== 'profile'),
          error: error instanceof Error ? error.message : String(error),
        }),
      )
      return new Response(JSON.stringify({ error: 'internal_error' }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
  }
}
