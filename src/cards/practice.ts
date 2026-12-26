import { useSyncExternalStore } from 'react'
import { createDuelLedger } from '../../server/duel-ledger.mjs'
import { playerSession } from '../player/account'
import type { BossKind, KelaAttack, PracticeTable } from './card'
import { createEconomyLedger } from '../../server/economy-ledger.mjs'
import { createWorkshopEngine, normalizeProfile } from '../../server/workshop-core.mjs'
import { getTwitchAuthToken } from './twitch'
import { setCatalogRules } from './catalogRules.mjs'
import { setCasinoRenderDefaults, setObsHideTableBossHp, setRaidRenderDefaults } from '../overlay/devRenderSettings'
import { setSharedCasinoHallSettings, setSharedCasinoSlotConfig } from '../player/casino/casinoHallSettings'

const API_STORAGE_KEY = 'pirstale.api.override'
const LOCAL_TABLE_KEY = 'pirstale.local.table.v6'
const LOCAL_PROFILES_KEY = 'pirstale.local.profiles.v6'
const LOCAL_ATTENDANCE_KEY = 'pirstale.local.attendance.v6'
const CHANNEL_NAME = 'pirstale-workshop-v6'
const DEFAULT_TABLE_URL = '/api/workshop/table'
const configuredApiBase = (import.meta.env.VITE_API_BASE as string | undefined)?.trim().replace(/\/+$/, '')
const configuredTableUrl = configuredApiBase
  ? configuredApiBase.endsWith(DEFAULT_TABLE_URL) ? configuredApiBase : configuredApiBase + DEFAULT_TABLE_URL
  : DEFAULT_TABLE_URL

function resolveTableUrl(): string {
  // Public builds must never send a player's session to a link-supplied host.
  if (import.meta.env.PROD) return configuredTableUrl
  try {
    const params = new URLSearchParams(window.location.search)
    const apiParam = params.get('api')
    if (apiParam !== null) {
      const cleaned = apiParam.trim().replace(/\/+$/, '')
      if (cleaned) {
        sessionStorage.setItem(API_STORAGE_KEY, cleaned)
        return cleaned.endsWith('/api/workshop/table') ? cleaned : `${cleaned}/api/workshop/table`
      }
      sessionStorage.removeItem(API_STORAGE_KEY)
    }
    const stored = sessionStorage.getItem(API_STORAGE_KEY)
    if (stored) {
      return stored.endsWith('/api/workshop/table') ? stored : `${stored}/api/workshop/table`
    }
  } catch {
    /* Ignore storage access issues */
  }
  return configuredTableUrl
}

export const tableUrl = resolveTableUrl()
const usesSnapshotPolling = (() => {
  try {
    const host = new URL(tableUrl, window.location.href).hostname
    return host === 'pirstale-api.omaquu.com' || host.endsWith('.workers.dev')
  }
  catch { return false }
})()

type BackendMode = 'unknown' | 'remote' | 'local'
let backendMode: BackendMode = 'unknown'
export function isBrowserLocalTable() { return backendMode === 'local' }
let detectPromise: Promise<'remote' | 'local'> | null = null
let localEngine: ReturnType<typeof createWorkshopEngine> | null = null
let broadcastChannel: BroadcastChannel | null = null
const localSubscribers = new Set<(table: PracticeTable) => void>()
const catalogSubscribers = new Set<() => void>()
let catalogRevision = -1

function receiveRules(value: { rules?: PracticeTable['rules']; lastRaidWinAt?: number; table?: { rules?: PracticeTable['rules']; lastRaidWinAt?: number } } | null) {
  const lastWin = Number.isFinite(value?.lastRaidWinAt)
    ? value?.lastRaidWinAt
    : Number.isFinite(value?.table?.lastRaidWinAt)
      ? value?.table?.lastRaidWinAt
      : undefined
  const rules = value?.rules ?? value?.table?.rules
  if (rules?.casino) {
    setSharedCasinoSlotConfig(rules.casino.slotOdds, rules.casino.slotBoost, lastWin)
  } else if (Number.isFinite(lastWin)) {
    setSharedCasinoSlotConfig(undefined, undefined, lastWin)
  }
  if (!rules || rules.revision <= catalogRevision) return
  catalogRevision = rules.revision
  setCatalogRules(rules.catalog)
  if (rules.casino) {
    setSharedCasinoHallSettings(rules.casino)
    setCasinoRenderDefaults(rules.casino.render)
  }
  if (rules.overlay?.render) {
    setRaidRenderDefaults(rules.overlay.render)
  }
  if (rules.overlay) {
    setObsHideTableBossHp(Boolean(rules.overlay.hideTableBossHp))
  }
  for (const listener of catalogSubscribers) listener()
}

function subscribeCatalog(listener: () => void) {
  catalogSubscribers.add(listener)
  return () => { catalogSubscribers.delete(listener) }
}

export function useCatalogRevision() {
  return useSyncExternalStore(subscribeCatalog, () => catalogRevision)
}

function readJsonStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJsonStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Continue in-memory if localStorage is full */
  }
}

// Old browser saves kept unequipped cards alongside the local draft. Move them into
// the same ledger as local trades, once, before exposing a local shop balance.
function migrateBrowserInventory(profileId: string) {
  const save = readJsonStore<{ profile?: string; copies?: Record<string,number> } | null>('card-raid.workshop.v3', null)
  if (save?.profile !== profileId || !save.copies) return
  const profiles = readJsonStore<Record<string, Record<string,unknown>>>(LOCAL_PROFILES_KEY, {})
  if (profiles[profileId]?.browserCardsImported) return
  const profile = normalizeProfile(profiles[profileId])
  const stock: Record<string,number> = { ...profile.gearStock }
  for (const [id,count] of Object.entries(save.copies)) {
    if (Number.isSafeInteger(count) && count > 0) stock[id] = (stock[id] ?? 0) + count
  }
  profiles[profileId] = { ...profile, gearStock:stock, browserCardsImported:true }
  localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(profiles))
}

function getLocalEngine() {
  if (localEngine) return localEngine
  if (typeof BroadcastChannel !== 'undefined' && !broadcastChannel) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME)
    broadcastChannel.onmessage = (event) => {
      const data = event.data as PracticeTable
      if (data?.version === 6) {
        for (const fn of localSubscribers) fn(data)
      }
    }
  }

  const storage = {
    duels: createDuelLedger(
      () => new Map(Object.entries(readJsonStore<Record<string, unknown>>('pirstale.local.duels.v1', {}))),
      (updated: Map<string, unknown>) => localStorage.setItem('pirstale.local.duels.v1', JSON.stringify(Object.fromEntries(updated))),
      normalizeProfile,
      () => new Map(Object.entries(readJsonStore<Record<string, unknown>>(LOCAL_PROFILES_KEY, {}))),
    ),
    async getTable() {
      return readJsonStore<Record<string, unknown> | null>(LOCAL_TABLE_KEY, null)
    },
    async setTable(next: unknown) {
      writeJsonStore(LOCAL_TABLE_KEY, next)
    },
    async getProfile(key: string) {
      const all = readJsonStore<Record<string, unknown>>(LOCAL_PROFILES_KEY, {})
      return all[key] ?? null
    },
    async setProfile(key: string, value: unknown) {
      const all = readJsonStore<Record<string, unknown>>(LOCAL_PROFILES_KEY, {})
      all[key] = value
      writeJsonStore(LOCAL_PROFILES_KEY, all)
    },
    ...createEconomyLedger(
      () => new Map(Object.entries(readJsonStore<Record<string, unknown>>(LOCAL_PROFILES_KEY, {}))),
      (updated: Map<string, unknown>) => localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(Object.fromEntries(updated))),
    ),
    async getAttendance(key: string) {
      const all = readJsonStore<Record<string, number>>(LOCAL_ATTENDANCE_KEY, {})
      return typeof all[key] === 'number' ? all[key] : null
    },
    async setAttendance(key: string, ts: number) {
      const all = readJsonStore<Record<string, number>>(LOCAL_ATTENDANCE_KEY, {})
      all[key] = ts
      writeJsonStore(LOCAL_ATTENDANCE_KEY, all)
    },
    async listProfiles() {
      const all = readJsonStore<Record<string, Record<string, unknown>>>(LOCAL_PROFILES_KEY, {})
      const bans = readJsonStore<Record<string, { name: string; bannedAt: number }>>('pirstale.local.bans.v1', {})
      const seen = new Set<string>()
      const rows: Record<string, unknown>[] = Object.entries(all).filter(([id]) => !id.startsWith('economy:')).map(([id, value]) => {
        seen.add(id)
        return { id, ...value, heroCount: Array.isArray(value?.heroes) ? value.heroes.length : 0, bannedAt: bans[id]?.bannedAt ?? null }
      })
      for (const [id, ban] of Object.entries(bans)) {
        if (!seen.has(id)) rows.push({ id, player: ban.name, packs: 0, heroCount: 0, bannedAt: ban.bannedAt, deleted: true })
      }
      return rows
    },
    async getPlayerBan(key: string) {
      const bans = readJsonStore<Record<string, { name: string; bannedAt: number }>>('pirstale.local.bans.v1', {})
      return bans[key] ?? null
    },
    async moderatePlayer(action: 'ban_player' | 'unban_player' | 'delete_player', key: string, name: string, next: unknown, now: number) {
      const bans = readJsonStore<Record<string, { name: string; bannedAt: number }>>('pirstale.local.bans.v1', {})
      if (action === 'unban_player') {
        delete bans[key]
        writeJsonStore('pirstale.local.bans.v1', bans)
        return
      }
      writeJsonStore(LOCAL_TABLE_KEY, next)
      if (action === 'ban_player') {
        bans[key] = { name, bannedAt: now }
        writeJsonStore('pirstale.local.bans.v1', bans)
      } else {
        const all = readJsonStore<Record<string, unknown>>(LOCAL_PROFILES_KEY, {})
        delete all[key]
        writeJsonStore(LOCAL_PROFILES_KEY, all)
      }
    },
  }

  localEngine = createWorkshopEngine({
    storage,
    onBroadcast(pub: PracticeTable) {
      for (const fn of localSubscribers) fn(pub)
      broadcastChannel?.postMessage(pub)
    },
  })
  return localEngine
}

async function detectBackend(): Promise<'remote' | 'local'> {
  if (backendMode !== 'unknown') return backendMode
  if (tableUrl !== DEFAULT_TABLE_URL) {
    backendMode = 'remote'
    return backendMode
  }
  if (detectPromise) return detectPromise
  detectPromise = (async () => {
    try {
      const response = await fetch(`${tableUrl}?snapshot=1`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      })
      if ((response.ok || response.status === 503) && response.headers.get('content-type')?.includes('application/json')) {
        const data = (await response.json()) as Partial<PracticeTable> & { error?: string }
        if (data?.version === 6 || data?.error === 'raid_unavailable') {
          backendMode = 'remote'
          return 'remote'
        }
      }
    } catch {
      /* Static hosting without API server — switch cleanly to browser-local engine */
    }
    backendMode = 'local'
    return 'local'
  })()
  return detectPromise
}

const ADMIN_ACCESS_KEY = 'pirstale.admin.access'

function adminAccessStorageKey() {
  const endpoint = new URL(tableUrl, location.origin).href
  return endpoint === new URL(configuredTableUrl, location.origin).href
    ? ADMIN_ACCESS_KEY
    : `${ADMIN_ACCESS_KEY}:${endpoint}`
}

export function setWorkshopAdminAccess(token: string) {
  sessionStorage.setItem(adminAccessStorageKey(), token.trim())
}

export function hasWorkshopAdminAccess(): boolean {
  try {
    return Boolean(sessionStorage.getItem(adminAccessStorageKey()))
  } catch {
    return false
  }
}

export async function adminEndpointFetch(path: string, init?: RequestInit): Promise<Response> {
  const endpoint = new URL(path, new URL(tableUrl, window.location.href))
  const headers = new Headers(init?.headers)
  const adminToken = sessionStorage.getItem(adminAccessStorageKey())
  if (adminToken) headers.set('X-Pirstale-Admin', adminToken)
  return fetch(endpoint.href, { cache: 'no-store', ...init, headers })
}

export async function workshopFetch(query = '', init?: RequestInit): Promise<Response> {
  const mode = await detectBackend()
  if (mode === 'remote') {
    const token = getTwitchAuthToken()
    const headers = new Headers(init?.headers)
    if (['admin', 'admin_rules', 'boss', 'demoRaid'].some((key) => new URLSearchParams(query).has(key))) {
      const adminToken = sessionStorage.getItem(adminAccessStorageKey())
      if (adminToken) headers.set('X-Pirstale-Admin', adminToken)
    }
    const session = playerSession()
    if (session && !token) headers.set('Authorization', 'Player '+session.token)
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    const response = await fetch(`${tableUrl}${query}`, { cache: 'no-store', ...init, headers })
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      try { receiveRules(await response.clone().json()) } catch { /* Leave response handling to the caller. */ }
    }
    return response
  }

  if (playerSession()) return new Response(null, {status:503})
  const engine = getLocalEngine()
  const method = (init?.method ?? 'GET').toUpperCase()
  const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query)
  let input: unknown = null
  if (typeof init?.body === 'string' && init.body.length > 0) {
    try {
      input = JSON.parse(init.body)
    } catch {
      return new Response(null, { status: 400 })
    }
  }
  const handle = async () => {
    const profileId = params.get('profile') ?? (input as { profile?: string } | null)?.profile
    if (profileId && method === 'GET') migrateBrowserInventory(profileId)
    return engine.handleRequest({ method, query: params, input, canModeratePlayers: true })
  }
  const result = await (navigator.locks ? navigator.locks.request(CHANNEL_NAME, handle) : handle())
  if ('body' in result && result.body !== undefined) {
    if (result.status === 200) receiveRules(result.body as { rules?: PracticeTable['rules'] })
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return new Response(null, { status: result.status })
}

export function subscribeTable(onState: (table: PracticeTable) => void, onConnection: (connected: boolean) => void) {
  let revision = -1
  let lastSig = ''
  let run = ''
  let active = true
  let streaming = false
  let stream: EventSource | null = null
  let poll: number | undefined
  let snapshotPoll: number | undefined
  const abort = new AbortController()

  function receive(value: PracticeTable) {
    if (!active) return
    if (value?.version !== 6) {
      onConnection(false)
      return
    }
    onConnection(true)
    if (run !== value.run) {
      run = value.run
      revision = -1
      lastSig = ''
    }
    const sig = `${value.revision}|${value.bossId ?? ''}|${value.round?.id ?? ''}|${value.round?.phase ?? ''}|${value.round?.slots?.length ?? 0}|${value.round?.bossHp ?? ''}|${value.queueLength ?? 0}|${value.rules?.revision ?? 0}|${value.lastRaidWinAt ?? 0}`
    if (value.revision <= revision && sig === lastSig) return
    revision = Math.max(revision, value.revision)
    lastSig = sig
    receiveRules(value)
    onState(value)
  }

  async function snapshot(request = new AbortController()) {
    // Many OBS CEF builds have AbortController but no AbortSignal.any().
    const cancel = () => request.abort()
    abort.signal.addEventListener('abort', cancel, { once: true })
    const deadline = window.setTimeout(cancel, 8500)
    let retryAfterMs = 0
    try {
      const response = await fetch(`${tableUrl}?snapshot=1&_t=${Date.now()}`, {
        cache: 'no-store',
        signal: request.signal,
      })
      const retryAfter = Number(response.headers.get('Retry-After'))
      if (Number.isFinite(retryAfter) && retryAfter > 0) retryAfterMs = retryAfter * 1000
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        const value = (await response.json()) as PracticeTable
        if (request.signal.aborted) return { value: null, retryAfterMs }
        if (!streaming) receive(value)
        return { value, retryAfterMs }
      } else if (active && !streaming) {
        onConnection(false)
      }
    } catch {
      if (active && !streaming && !request.signal.aborted) onConnection(false)
    } finally {
      clearTimeout(deadline)
      abort.signal.removeEventListener('abort', cancel)
    }
    return { value: null, retryAfterMs }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== LOCAL_TABLE_KEY || !event.newValue) return
    try {
      const value = JSON.parse(event.newValue) as PracticeTable
      if (value?.version === 6) receive(value)
    } catch {
      /* Ignore malformed storage events */
    }
  }

  void detectBackend().then(async (mode) => {
    if (!active) return
    if (mode === 'local') {
      const engine = getLocalEngine()
      const readState = () => navigator.locks
        ? navigator.locks.request(CHANNEL_NAME, () => engine.getPublicState())
        : engine.getPublicState()
      localSubscribers.add(receive)
      window.addEventListener('storage', onStorage)
      receive((await readState()) as PracticeTable)
      if (!active) return
      poll = window.setInterval(() => {
        void readState().then((pub) => receive(pub as PracticeTable))
      }, 600)
      return
    }

    if (usesSnapshotPolling) {
      // These hosts return a single SSE event per response. Use one snapshot request at a time.
      let backoff = 1200
      let pending: AbortController | undefined
      let notBefore = 0
      let lastWake = -Infinity
      async function pollSnapshot(wake = false) {
        if (!active || (pending && !wake)) return
        if (wake && Date.now() < notBefore) return
        if (snapshotPoll !== undefined) clearTimeout(snapshotPoll)
        // A hidden browser source can be suspended in the middle of a fetch.
        pending?.abort()
        const request = new AbortController()
        pending = request
        const { value, retryAfterMs } = await snapshot(request)
        if (!active || pending !== request) return
        pending = undefined
        const healthy = value?.version === 6
        if (request.signal.aborted) onConnection(false)
        backoff = healthy ? 1200 : Math.min(Math.round(backoff * 1.5), 10000)
        notBefore = healthy ? 0 : Date.now() + retryAfterMs
        const interval = healthy ? (value.round?.phase === 'IDLE' ? 2200 : 1800) : Math.max(backoff, retryAfterMs)
        snapshotPoll = window.setTimeout(() => { void pollSnapshot() }, interval)
      }
      const onWake = (event: Event) => {
        if (event.type === 'pageshow' && !(event as PageTransitionEvent).persisted) return
        if (event.type.startsWith('obsSource')) {
          const detail = (event as CustomEvent).detail
          if (detail?.visible === false || detail?.active === false) return
        } else if (document.visibilityState === 'hidden') return
        const now = performance.now()
        if (now - lastWake < 350) return
        lastWake = now
        void pollSnapshot(true)
      }
      const events = ['online', 'pageshow', 'obsSourceVisibleChanged', 'obsSourceActiveChanged']
      for (const name of events) window.addEventListener(name, onWake)
      document.addEventListener('visibilitychange', onWake)
      abort.signal.addEventListener('abort', () => {
        for (const name of events) window.removeEventListener(name, onWake)
        document.removeEventListener('visibilitychange', onWake)
      })
      void pollSnapshot()
      return
    }

    stream = new EventSource(tableUrl)
    stream.onmessage = ({ data }) => {
      try {
        const value = JSON.parse(data) as PracticeTable
        streaming = value?.version === 6
        receive(value)
      } catch {
        onConnection(false)
      }
    }
    stream.onerror = () => {
      streaming = false
    }
    void snapshot()
    poll = window.setInterval(() => {
      if (!streaming) void snapshot()
    }, 1000)
  })

  return () => {
    active = false
    abort.abort()
    localSubscribers.delete(receive)
    window.removeEventListener('storage', onStorage)
    stream?.close()
    if (poll !== undefined) clearInterval(poll)
    if (snapshotPoll !== undefined) clearTimeout(snapshotPoll)
  }
}

// Test controls use the real combat engine with a disposable, browser-only table.
export function createPracticeRaid(showcase = false) {
  let table: unknown
  const profiles = new Map<string, unknown>()
  const engine = createWorkshopEngine({
    allowPreviewBosses: true,
    showcase,
    rewardWindowMs: showcase ? 8500 : undefined,
    storage: {
      getTable: async () => table,
      setTable: async (value: unknown) => { table = value },
      getProfile: async (key: string) => profiles.get(key),
      setProfile: async (key: string, value: unknown) => { profiles.set(key, value) },
    },
  })
  return {
    async start(bossId: BossKind, count: number, chest = false, outcome?: 'victory' | 'defeat', weather?: 'clear' | 'rain' | 'sandstorm' | 'sunlight',
      jackpotPrize?: 'hero' | 'gear' | 'gold' | 'coinRain' | 'loss' | 'mixed', kelaRehearsal?: KelaAttack) {
      const result = await engine.handleRequest({
        method: 'POST',
        query: new URLSearchParams(chest ? 'admin=1' : 'demoRaid=1'),
        input: { bossId, count, outcome, weather, jackpotPrize, kelaRehearsal, action: chest ? 'trigger_chest' : undefined },
      })
      return 'body' in result ? result.body as PracticeTable : undefined
    },
    async snapshot() {
      const result = await engine.handleRequest({ method: 'GET', query: new URLSearchParams(), input: undefined })
      return 'body' in result ? result.body as PracticeTable : undefined
    },
  }
}
