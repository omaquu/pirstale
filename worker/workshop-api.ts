import { createDuelStorage } from './duel-storage.ts'
import { loginRequest, verifySession, type LoginEnv } from './player-auth.ts'
import { createWorkshopEngine } from '../server/workshop-core.mjs'

type WorkshopDatabase = Parameters<typeof createDuelStorage>[0]
export type RaidEnvironment = LoginEnv & {
  DB: WorkshopDatabase
  PIRSTALE_KATKO43?: string
  // Only the hosted Node process supplies this bridge. Never trust a client flag.
  katko43?: {
    project: (key: string, value: unknown) => unknown
    restore: (key: string, value: unknown) => unknown
    afterCommit: (send: () => unknown) => void
    wrap: (engine: ReturnType<typeof createWorkshopEngine>) => ReturnType<typeof createWorkshopEngine>
  }
  TWITCH_EXT_SECRET?: string
  PIRSTALE_ADMIN_TOKEN?: string
  PIRSTALE_DROP_PROVIDER?: string
  onPresence?: (session: NonNullable<Awaited<ReturnType<typeof verifySession>>>) => void
  onDungeonNotice?: (text: string) => unknown
  onRaidNotice?: (text: string) => unknown
}

const TABLE_ROW_ID = 'main'
const MARKET_LOG_ROW_ID = 'market_log'
const MAX_MARKET_LOG = 300
const PLAYER_CHAT_ROW_ID = 'player_chat'
const MAX_CHAT_MESSAGES = 180
const MAX_BODY_BYTES = 4096
/** Admin saves can include up to twelve seasons, full boss settings and hall render profiles. */
export const MAX_RULES_BODY_BYTES = 64 * 1024

export function corsHeaders(request: Request): Record<string, string> {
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

export async function twitchIdToUuid(rawId: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`pirstale-twitch:${rawId}`)))
  hash[6] = (hash[6] & 0x0f) | 0x50
  hash[8] = (hash[8] & 0x3f) | 0x80
  const hex = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

export async function verifyTwitchJwt(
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

type PackListing = { id: string; seller: string; sellerName?: string; packId: string; priceCents: number; createdAt: number; expiresAt?: number; discount?: number; escrow?: unknown; mode?: 'buy_now' | 'auction'; bidCents?: number; bidder?: string; bidderName?: string; bidCount?: number }
type MarketLogEntry = {
  id: string
  at: number
  event: 'listed' | 'bid' | 'sold' | 'cancelled'
  mode: 'buy_now' | 'auction'
  itemKind: 'card' | 'gear' | 'pack'
  packId: string
  itemName: string
  tier?: number
  priceCents: number
  actor: string
  sellerName?: string
}
type StoredPackListing = Omit<PackListing, 'expiresAt' | 'discount' | 'escrow'> & { details: string }
const decodeListing = ({ details, ...listing }: StoredPackListing): PackListing => ({ ...listing, ...JSON.parse(details) })
type EconomyWrite = {
  profiles: [string, unknown][]
  listingToAdd?: PackListing
  listingToRemove?: string
  receipt: { key: string; action: string; result: unknown }
  marketLogEntry?: MarketLogEntry
}

function createD1Storage(db: WorkshopDatabase, bridge?: RaidEnvironment['katko43']) {
  const duels = createDuelStorage(db)
  const writeProfile = (key: string, value: unknown) => db
    .prepare(
      'INSERT INTO profiles (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
    )
    .bind(key, JSON.stringify(bridge ? bridge.restore(key,value) : value), Date.now())
  const writeTable = (next: unknown) => db.prepare(
    'INSERT INTO table_state (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).bind(TABLE_ROW_ID, JSON.stringify(next), Date.now())
  const listingSelect = 'SELECT id, seller, pack_id AS packId, price_cents AS priceCents, created_at AS createdAt, details FROM pack_listings'
  const sellerAvailable = 'NOT EXISTS (SELECT 1 FROM player_bans WHERE profile_id = pack_listings.seller)'
  return {
    duels,
    async listPackListings(owner: string | null, now: number) {
      const live = db.prepare(`${listingSelect} WHERE seller != ?1 AND seller != 'mirella' AND ${sellerAvailable} AND (json_extract(details, '$.expiresAt') IS NULL OR json_extract(details, '$.expiresAt') > ?2) ORDER BY created_at DESC LIMIT 100`).bind(owner ?? '', now)
      const results = owner ? await db.batch<StoredPackListing>([db.prepare(`${listingSelect} WHERE seller = ?1 ORDER BY created_at DESC`).bind(owner), live])
        : [await live.all<StoredPackListing>()]
      return results.flatMap(({ results: rows }) => rows.map(decodeListing))
    },
    async listMerchantCards() {
      const rows = await db.prepare(`${listingSelect} WHERE seller = 'mirella'`).all<StoredPackListing>()
      return rows.results.map(decodeListing)
    },
    async listExpiredAuctions(now: number) {
      const rows = await db.prepare(`${listingSelect} WHERE seller != 'mirella' AND json_extract(details, '$.mode') = 'auction' AND json_extract(details, '$.expiresAt') IS NOT NULL AND json_extract(details, '$.expiresAt') <= ?1 LIMIT 25`).bind(now).all<StoredPackListing>()
      return rows.results.map(decodeListing)
    },
    async listMarketLog() {
      const row = await db
        .prepare('SELECT data FROM table_state WHERE id = ?1')
        .bind(MARKET_LOG_ROW_ID)
        .first<{ data: string }>()
      if (!row?.data) return []
      try {
        const parsed = JSON.parse(row.data)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    },
    async listChatMessages() {
      const row = await db
        .prepare('SELECT data FROM table_state WHERE id = ?1')
        .bind(PLAYER_CHAT_ROW_ID)
        .first<{ data: string }>()
      if (!row?.data) return []
      try {
        const parsed = JSON.parse(row.data)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    },
    async appendChatMessage(entry: unknown) {
      const existingRow = await db
        .prepare('SELECT data FROM table_state WHERE id = ?1')
        .bind(PLAYER_CHAT_ROW_ID)
        .first<{ data: string }>()
      let prev: unknown[] = []
      if (existingRow?.data) {
        try {
          const parsed = JSON.parse(existingRow.data)
          if (Array.isArray(parsed)) prev = parsed
        } catch {}
      }
      const nextMessages = [...prev, entry].slice(-MAX_CHAT_MESSAGES)
      await db.prepare(
        'INSERT INTO table_state (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
      ).bind(PLAYER_CHAT_ROW_ID, JSON.stringify(nextMessages), Date.now()).run()
      return nextMessages
    },
    async getPackListing(id: string) {
      const row = await db.prepare(`${listingSelect} WHERE id = ?1 AND ${sellerAvailable}`).bind(id).first<StoredPackListing>()
      return row ? decodeListing(row) : null
    },
    async getEconomyReceipt(key: string, action: string) {
      const row = await db.prepare('SELECT result FROM economy_receipts WHERE profile_id = ?1 AND action_id = ?2')
        .bind(key, action).first<{ result: string }>()
      return row ? JSON.parse(row.result) : null
    },
    async commitEconomy({ profiles, listingToAdd, listingToRemove, receipt, marketLogEntry }: EconomyWrite) {
      const writes = [
        db.prepare('INSERT INTO economy_receipts (profile_id, action_id, result) VALUES (?1, ?2, ?3)')
          .bind(receipt.key, receipt.action, JSON.stringify(receipt.result)),
        ...profiles.flatMap(([key, value]) => [writeProfile(key,value), ...duels.profileWrite(key,value)]),
      ]
      if (listingToAdd) {
        const { id, seller, packId, priceCents, createdAt, ...details } = listingToAdd
        writes.push(db.prepare('INSERT INTO pack_listings (id, seller, pack_id, price_cents, created_at, details) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(id) DO UPDATE SET details = excluded.details')
          .bind(id, seller, packId, priceCents, createdAt, JSON.stringify(details)))
      }
      if (listingToRemove) writes.push(db.prepare('DELETE FROM pack_listings WHERE id = ?1').bind(listingToRemove))
      if (marketLogEntry) {
        const existingRow = await db
          .prepare('SELECT data FROM table_state WHERE id = ?1')
          .bind(MARKET_LOG_ROW_ID)
          .first<{ data: string }>()
        let prev: MarketLogEntry[] = []
        if (existingRow?.data) {
          try {
            const parsed = JSON.parse(existingRow.data)
            if (Array.isArray(parsed)) prev = parsed
          } catch {}
        }
        const nextLog = [marketLogEntry, ...prev].slice(0, MAX_MARKET_LOG)
        writes.push(db.prepare(
          'INSERT INTO table_state (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
        ).bind(MARKET_LOG_ROW_ID, JSON.stringify(nextLog), Date.now()))
      }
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
      await writeTable(next).run()
    },
    getPlayerBan: (key: string) => db.prepare('SELECT name, banned_at AS bannedAt FROM player_bans WHERE profile_id = ?1')
      .bind(key).first<{ name: string; bannedAt: number }>(),
    async moderatePlayer(action: 'ban_player' | 'unban_player' | 'delete_player', key: string, name: string, next: unknown, now: number) {
      if (action === 'unban_player') {
        await db.prepare('DELETE FROM player_bans WHERE profile_id = ?1').bind(key).run()
        return
      }
      const writes = [
        writeTable(next),
        db.prepare("DELETE FROM duel_matches WHERE status = 'pending' AND (sender = ?1 OR recipient = ?1)").bind(key),
      ]
      if (action === 'ban_player') {
        writes.push(db.prepare('INSERT INTO player_bans(profile_id, name, banned_at) VALUES (?1, ?2, ?3) ON CONFLICT(profile_id) DO NOTHING')
          .bind(key, name, now))
      } else {
        writes.push(
          db.prepare('DELETE FROM pack_listings WHERE seller = ?1').bind(key),
          db.prepare('DELETE FROM economy_receipts WHERE profile_id = ?1').bind(key),
          db.prepare('DELETE FROM attendance WHERE profile_id = ?1').bind(key),
          db.prepare('DELETE FROM duel_players WHERE profile = ?1').bind(key),
          db.prepare('DELETE FROM profiles WHERE id = ?1').bind(key),
        )
      }
      await db.batch(writes)
    },
    async getProfile(key: string) {
      const row = await db.prepare('SELECT data FROM profiles WHERE id = ?1').bind(key).first<{ data: string }>()
      if (!row) return null
      const profile = JSON.parse(row.data)
      return bridge ? bridge.project(key, profile) : profile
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
        .prepare(`SELECT p.id, p.data, p.updated_at AS updatedAt, a.last_seen_at AS lastSeenAt, b.name AS banName, b.banned_at AS bannedAt, COALESCE(a.last_seen_at, p.updated_at, 0) AS sortTs
          FROM profiles p
          LEFT JOIN attendance a ON a.profile_id = p.id
          LEFT JOIN player_bans b ON b.profile_id = p.id
          UNION ALL SELECT b.profile_id, NULL, NULL, NULL, b.name, b.banned_at, 0
          FROM player_bans b WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = b.profile_id)
          ORDER BY sortTs DESC`)
        .all<{ id: string; data: string | null; updatedAt: number | null; lastSeenAt: number | null; banName: string | null; bannedAt: number | null; sortTs: number }>()
      return rows.results.map(row => {
        const profile = row.data && JSON.parse(row.data)
        const heroes = Array.isArray(profile?.heroes) ? profile.heroes : []
        const chosen = heroes.find((r: { hero?: { id?: string } }) => r?.hero?.id === profile?.active) ?? heroes[0] ?? null
        const activeHero = chosen?.hero && chosen?.draft
          ? { hero: chosen.hero, draft: chosen.draft, condition: chosen.condition }
          : null
        const gearTotal = Object.values((profile?.gearStock ?? {}) as Record<string, number>).reduce((s, v) => s + Math.max(0, Number(v) || 0), 0)
        return {
          id: row.id,
          player: profile?.player || row.banName,
          heroCount: heroes.length || Number(Boolean(profile)),
          packs: profile?.packs ?? 0,
          characterPacks: profile?.characterPacks ?? 0,
          personalChests: profile?.personalChests ?? 0,
          gearTotal,
          gold: profile?.gold ?? 0,
          updatedAt: row.updatedAt,
          lastSeenAt: row.lastSeenAt ?? row.updatedAt,
          bannedAt: row.bannedAt,
          deleted: !profile,
          activeHero,
        }
      })
    },
  }
}

async function readBoundedJson(request: Request, limit = MAX_BODY_BYTES): Promise<{ ok: true; value: unknown } | { ok: false; status: number }> {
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
    if (total > limit) {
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

export function createRaidEngine(env: RaidEnvironment) {
  const dropProvider = (env.PIRSTALE_DROP_PROVIDER ?? '').trim().toLowerCase()
  const chatDrops = dropProvider === 'twitch' || dropProvider === 'kick' || dropProvider === 'both'
    || dropProvider === 'twitch,kick' || dropProvider === 'kick,twitch'
  const notice = (send?: (text:string) => unknown) => send && env.katko43
    ? (text:string) => env.katko43!.afterCommit(() => send(text)) : send ?? null
  const engine = createWorkshopEngine({ storage: createD1Storage(env.DB,env.katko43), chatDrops,
    onDungeonNotice: notice(env.onDungeonNotice), onRaidNotice: notice(env.onRaidNotice) })
  return env.katko43 ? env.katko43.wrap(engine) : engine
}

export function playerLoginRequest(request: Request, env: RaidEnvironment) {
  return loginRequest(request, env, twitchIdToUuid, async key => Boolean(await env.DB.prepare(
    'SELECT 1 FROM player_bans WHERE profile_id = ?1',
  ).bind(key).first()))
}

export async function workshopRequest(
  request: Request,
  env: RaidEnvironment,
  engine: ReturnType<typeof createRaidEngine>,
  ensureAlarm?: () => void,
): Promise<Response> {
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
    const parsed = await readBoundedJson(request, url.searchParams.has('admin_rules') ? MAX_RULES_BODY_BYTES : MAX_BODY_BYTES)
    if (!parsed.ok) {
      return new Response(null, { status: parsed.status, headers: cors })
    }
    input = parsed.value
  }

  try {
    // Only the server-side Kätkö adapter may supply a unit capability. A
    // Workshop draft, including a real Hero with a forged marker, is never one.
    const body = input as { unitTicket43?: unknown; katkoUnit?: unknown; hero?: {katkoUnit?: unknown} } | null
    if (body && (body.unitTicket43 !== undefined || body.katkoUnit !== undefined || body.hero?.katkoUnit !== undefined)) {
      return Response.json({ error: 'Valitse joukkokortti tililtäsi.' }, { status: 403, headers: cors })
    }
    const authHeader = request.headers.get('Authorization')
    const session = authHeader?.startsWith('Player ') ? await verifySession(authHeader.slice(7), env.PLAYER_SESSION_SECRET) : null
    const twitchAuth = session ? { profileId: session.profileId, role: 'viewer' } : await verifyTwitchJwt(authHeader, env.TWITCH_EXT_SECRET)
    if (authHeader && !twitchAuth) {
      return new Response(JSON.stringify({ error: 'invalid_twitch_jwt' }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    if (url.searchParams.has('katko43')) {
      const status = !twitchAuth ? 401 : !env.katko43 || env.PIRSTALE_KATKO43 !== '1' ? 503
        : request.method !== 'POST' ? 405
        : url.searchParams.size !== 1 || url.searchParams.get('katko43') !== '1' ? 400 : 0
      if (status) return Response.json({ error: status === 401 ? 'Kirjaudu Pirstaleen.' : status === 503
        ? 'Kätkö ei ole käytössä.' : 'Virheellinen Kätkö-pyyntö.' }, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })
    }
    if (url.searchParams.has('duels') && !twitchAuth) return new Response(JSON.stringify({error:'Kirjaudu kaksintaistelua varten.'}), {
      status:401,headers:{...cors,'Content-Type':'application/json; charset=utf-8'},
    })
    if (url.searchParams.has('dungeon') && request.method === 'POST' && !twitchAuth) {
      return new Response(JSON.stringify({ error: 'Kirjaudu sisään osallistuaksesi luolastoon.' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    if ((url.searchParams.has('chat') || url.searchParams.has('battle_action') || url.searchParams.has('upgrade_hero')) && request.method === 'POST' && !twitchAuth) {
      return new Response(JSON.stringify({ error: 'Kirjaudu sisään suorittaaksesi toiminnon.' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    const isAdminRoute = ['admin', 'admin_rules', 'boss', 'demoRaid'].some((key) => url.searchParams.has(key))
    const adminSecret = request.headers.get('X-Pirstale-Admin')
    const hasAdminKey = Boolean(env.PIRSTALE_ADMIN_TOKEN && adminSecret === env.PIRSTALE_ADMIN_TOKEN)
    const broadcasterLogin = (env as Record<string, unknown>).TWITCH_CHAT_BROADCASTER_LOGIN
    const adminLoginMatch = Boolean(
      session?.name && (
        session.name.toLowerCase() === 'omaquu'
        || (typeof broadcasterLogin === 'string' && broadcasterLogin.trim() && session.name.toLowerCase() === broadcasterLogin.trim().toLowerCase())
      ),
    )
    const isAdminUser = hasAdminKey || twitchAuth?.role === 'broadcaster' || twitchAuth?.role === 'moderator' || adminLoginMatch
    const isAdmin = hasAdminKey || twitchAuth?.role === 'broadcaster' || twitchAuth?.role === 'moderator'
    const action = (input as { action?: string } | null)?.action
    const playerManagement = url.searchParams.has('admin') && (url.searchParams.has('targetProfile') ||
      action === 'ban_player' || action === 'unban_player' || action === 'delete_player')
    if ((isAdminRoute && !isAdmin) || (playerManagement && !hasAdminKey)) {
      return new Response(JSON.stringify({ error: 'broadcaster_only' }), {
        status: 403,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }

    const query = new URLSearchParams(url.searchParams)
    if ((query.has('duels') || query.has('dungeon') || query.has('hideout') || query.has('chat') || query.has('battle_action') || query.has('upgrade_hero')) && twitchAuth) {
      query.set('profile',twitchAuth.profileId)
      if (session?.name) query.set('name',session.name)
      if (input && typeof input === 'object' && !Array.isArray(input)) {
        input={...input,profile:twitchAuth.profileId,...(session?.name && !(input as Record<string, unknown>).name ? { name: session.name } : {})}
      }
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

    ensureAlarm?.()

    // For EventSource requests without ?snapshot=1, ?profile=, or ?admin=1, emit a valid single-event SSE payload
    // with a short retry so browsers cleanly stay in sync without holding open Worker isolates.
    if (request.method === 'GET' && !isAdminRoute && !query.has('profile') && !query.has('snapshot') && !query.has('market') && !query.has('duels') && !query.has('dungeon') && !query.has('hideout') && !query.has('chat')) {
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
      actorProfile: twitchAuth?.profileId,
      canModeratePlayers: hasAdminKey,
    })
    if (session && result.status === 200 && (query.has('profile') || query.has('attendance'))) env.onPresence?.(session)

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
      const payload = isAdminUser && query.has('profile') && result.body && typeof result.body === 'object' && !Array.isArray(result.body)
        ? { ...(result.body as Record<string, unknown>), isAdmin: true }
        : result.body
      return new Response(JSON.stringify(payload), {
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