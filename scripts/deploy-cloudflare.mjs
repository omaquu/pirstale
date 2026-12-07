import { appendFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const origin = new URL(process.env.VITE_API_BASE || 'https://pirstale.kuronen-jukka.workers.dev').origin
const account = process.env.CLOUDFLARE_ACCOUNT_ID
const root = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(account)
const script = '/workers/scripts/pirstale'
const probe = randomUUID()
const safeMessage = value => String(value ?? '')
  .replaceAll(process.env.CLOUDFLARE_API_TOKEN || '\0', '[redacted]')
  .replaceAll(account || '\0', '[account]')
  .replace(/https?:\/\/\S+/g, '[url]')
  .slice(0, 360)
const report = (stage, detail) => console.log(JSON.stringify({ stage, ...detail }))

async function cloudflare(path, method = 'GET', body) {
  const response = await fetch(root + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  })
  const data = await response.json()
  if (!response.ok || !data.success) {
    report(path.includes('/tails') ? 'tail-api' : path.includes('telemetry') ? 'logs-api' : 'storage-api',
      { status: response.status, codes: data.errors?.map(error => error.code) })
    return null
  }
  return data.result
}
const settings = await cloudflare(script + '/settings')
const binding = settings?.bindings?.find(candidate => candidate.name === 'DB')
report('production-bindings', {
  database: binding?.type === 'd1',
  coordinator: settings?.bindings?.some(candidate => candidate.name === 'RAID_COORDINATOR' && candidate.type === 'durable_object_namespace'),
})
if (binding?.id) {
  const query = await cloudflare('/d1/database/' + encodeURIComponent(binding.id) + '/query', 'POST', {
    sql: "SELECT json_valid(data) AS valid, CASE WHEN json_valid(data) THEN json_type(data,'$.round') END AS round_type, CASE WHEN json_valid(data) THEN json_extract(data,'$.round.phase') END AS phase FROM table_state WHERE id='main'",
  })
  report('raid-state', { rows: query?.[0]?.results?.map(({ valid, round_type, phase }) => ({
    valid, round_type, phase: typeof phase === 'string' && /^[A-Z_]{1,24}$/.test(phase) ? phase : null,
  })) })
}

let tail
let socket
try {
  tail = await cloudflare(script + '/tails', 'POST', { filters: [] })
  if (tail?.url) {
    socket = new WebSocket(tail.url, 'trace-v1')
    socket.addEventListener('message', async event => {
      try {
        const data = JSON.parse(typeof event.data === 'string' ? event.data : await event.data.text())
        if (!data.event?.request?.url?.includes(probe)) return
        report('worker-event', {
          outcome: data.outcome,
          exceptions: data.exceptions?.map(exception => ({ name: exception.name, message: safeMessage(exception.message) })),
          errors: data.logs?.filter(log => log.level === 'error').map(log =>
            log.message?.filter(message => typeof message === 'string').map(safeMessage)),
        })
      } catch {}
    })
    await Promise.race([
      new Promise(resolve => {
        socket.addEventListener('open', resolve, { once: true })
        socket.addEventListener('error', resolve, { once: true })
      }),
      delay(7000),
    ])
    report('tail-open', { open: socket.readyState === WebSocket.OPEN })
  }
  await Promise.all([
    ['assets', 'GET', '/'],
    ['auth', 'GET', '/api/auth/player'],
    ['raid-preflight', 'OPTIONS', '/api/workshop/table'],
    ['raid-snapshot', 'GET', '/api/workshop/table?snapshot=1'],
  ].map(async ([name, method, path]) => {
    try {
      const url = new URL(path, origin)
      url.searchParams.set('diagnostic', probe)
      const response = await fetch(url, { method, signal: AbortSignal.timeout(10000) })
      const body = await response.text()
      let payload = null
      try { payload = JSON.parse(body) } catch {}
      const cfError = body.match(/error(?:\s|&nbsp;|<[^>]*>)+([1-9]\d{3})\b/i)?.[1]
      report(name, { status: response.status, round: Boolean(payload?.round?.id), code: cfError,
        apiError: typeof payload?.error === 'string' && /^[a-z_]{1,60}$/.test(payload.error) ? payload.error : undefined })
    } catch (error) { report(name, { failure: error.name }) }
  }))
  await delay(4500)
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close()
  if (tail?.id) await cloudflare(script + '/tails/' + encodeURIComponent(tail.id), 'DELETE')
}
const to = Date.now()
const telemetry = await cloudflare('/workers/observability/telemetry/query', 'POST', {
  queryId: 'pirstale-raid-diagnostic',
  timeframe: { from: to - 15 * 60 * 1000, to },
  dry: true,
  limit: 25,
  view: 'events',
  parameters: { filters: [{ key: '$metadata.service', operation: 'eq', type: 'string', value: 'pirstale' }] },
})
const logEvents = telemetry?.events?.events ?? []
report('stored-events', {
  count: logEvents.length,
  errors: logEvents.flatMap(event => {
    const source = event.source ?? {}
    const metadata = event.$metadata ?? {}
    const message = metadata.error ?? (metadata.level === 'error' ? metadata.message : undefined) ?? source.exception?.message
    return message ? [safeMessage(message)] : []
  }).slice(0, 8),
})
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'api_base=' + origin + '\n')
