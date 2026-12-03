import { createWorkshopEngine } from '../server/workshop-core.mjs'

const TABLE_ROW_ID = 'main'
const MAX_BODY_BYTES = 4096

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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

function createD1Storage(db: D1Database) {
  return {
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
      await db
        .prepare(
          'INSERT INTO profiles (id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
        )
        .bind(key, JSON.stringify(value), Date.now())
        .run()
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname !== '/api/workshop/table') {
      return env.ASSETS.fetch(request)
    }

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
      const twitchAuth = await verifyTwitchJwt(authHeader, env.TWITCH_EXT_SECRET)
      if (authHeader && env.TWITCH_EXT_SECRET && !twitchAuth) {
        return new Response(JSON.stringify({ error: 'invalid_twitch_jwt' }), {
          status: 401,
          headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
        })
      }
      if (twitchAuth && url.searchParams.has('admin') && twitchAuth.role !== 'broadcaster' && twitchAuth.role !== 'moderator') {
        return new Response(JSON.stringify({ error: 'broadcaster_only' }), {
          status: 403,
          headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
        })
      }

      const query = new URLSearchParams(url.searchParams)
      if (twitchAuth) {
        if (query.has('profile')) query.set('profile', twitchAuth.profileId)
        if (input && typeof input === 'object' && !Array.isArray(input) && 'profile' in (input as Record<string, unknown>)) {
          input = { ...(input as Record<string, unknown>), profile: twitchAuth.profileId }
        }
      }

      const engine = createWorkshopEngine({
        storage: createD1Storage(env.DB),
      })

      // For EventSource requests without ?snapshot=1, ?profile=, or ?admin=1, emit a valid single-event SSE payload
      // with a short retry so browsers cleanly stay in sync without holding open Worker isolates.
      if (request.method === 'GET' && !query.has('profile') && !query.has('snapshot') && !query.has('admin')) {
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
          query: url.search,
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
          query: url.search,
          error: error instanceof Error ? error.message : String(error),
        }),
      )
      return new Response(JSON.stringify({ error: 'internal_error' }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
  },
} satisfies ExportedHandler<Env>
