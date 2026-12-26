import { DurableObject } from 'cloudflare:workers'
import { bossHourMs, publicTableState } from '../server/workshop-core.mjs'
import { corsHeaders, createRaidEngine, playerLoginRequest, workshopRequest, type RaidEnvironment } from './workshop-api.ts'

const RAID_COORDINATOR_NAME = 'pirstale-table'

type WorkerEnv = Env & RaidEnvironment & {
  RAID_COORDINATOR: DurableObjectNamespace
  PIRSTALE_API_PAUSED?: string
  PIRSTALE_HOSTED_API_BASE?: string
}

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
    if (url.pathname === '/api/auth/player' || url.pathname === '/api/workshop/table' || url.pathname === '/api/chat/kick') {
      if (env.PIRSTALE_API_PAUSED === 'true') {
        return Response.json({ error: 'raid_unavailable', reason: 'maintenance' }, {
          status: 503,
          headers: { ...corsHeaders(request), 'Cache-Control': 'no-store', 'Retry-After': '60' },
        })
      }
      if (env.PIRSTALE_HOSTED_API_BASE) {
        const upstream = new URL(env.PIRSTALE_HOSTED_API_BASE)
        if (upstream.protocol !== 'https:' || upstream.origin === url.origin) throw new Error('Invalid hosted API origin.')
        upstream.pathname = url.pathname
        upstream.search = url.search
        return fetch(new Request(upstream, request), { redirect: 'manual' })
      }
    }
    if (url.pathname === '/api/auth/player') return playerLoginRequest(request, env)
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
  private engine: ReturnType<typeof createRaidEngine>
  private alarmInitialized = false
  private alarmInitialization?: Promise<void>

  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env)
    this.engine = createRaidEngine(env)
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
    if (this.env.PIRSTALE_API_PAUSED === 'true' || this.env.PIRSTALE_HOSTED_API_BASE) return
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

  fetch(request: Request): Promise<Response> {
    return workshopRequest(request, this.env, this.engine, () => this.ensureAlarm())
  }
}
