import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

// Prefer the live Worker's binding so existing collections survive a database rename.
const cli = resolve('node_modules/wrangler/bin/wrangler.js')
const run = (args, stdio = 'inherit') => execFileSync(process.execPath, [cli, ...args], { stdio, encoding: 'utf8' })
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'))
const pagesOnly = process.env.GITHUB_ACTIONS === 'true'
  && /^\[pages only\]$/im.test(execFileSync('git', ['log', '-1', '--format=%B'], { encoding: 'utf8' }))
if (pagesOnly) {
  const origin = process.env.VITE_API_BASE?.trim() ||
    (process.env.GITHUB_REPOSITORY === 'omaquu/pirstale' ? 'https://pirstale.kuronen-jukka.workers.dev' : '')
  if (!origin || new URL(origin).protocol !== 'https:') throw new Error('Configure VITE_API_BASE for this Pages-only build.')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'api_base=' + new URL(origin).origin + '\n')
  console.log('Pages-only release. Reusing the existing raid API origin.')
  process.exit(0)
}
const binding = config.d1_databases.find(database => database.binding === 'DB')
const databases = JSON.parse(run(['d1', 'list', '--json'], ['ignore', 'pipe', 'inherit']))
const accountUrl = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)
async function cloudflare(path, options = {}, allowMissingWorker = false) {
  const response = await fetch(accountUrl + path, {
    ...options,
    headers: { Authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20000),
  })
  const data = await response.json()
  if (allowMissingWorker && response.status === 404 && data.errors?.some(error => error.code === 10007)) return null
  if (!response.ok || !data.success) throw new Error('Cloudflare ' + path + ' failed (' + response.status + '): ' + JSON.stringify(data.errors))
  return data.result
}
const settings = await cloudflare('/workers/scripts/' + encodeURIComponent(config.name) + '/settings', {}, true)
const live = settings?.bindings?.find(item => item.name === binding.binding)
if (live && (live.type !== 'd1' || !live.id)) throw new Error('The live DB binding must identify a D1 database.')
const configured = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim()
  || (binding.database_id === '00000000-0000-0000-0000-000000000000' ? null : binding.database_id)
if (configured && live && configured !== live.id) throw new Error('Configured database differs from the live Worker binding.')
const id = live?.id || configured
let database = databases.find(item => id ? item.uuid === id : item.name === binding.database_name)
if (id && !database) throw new Error('The designated D1 database is inaccessible.')
if (!database) {
  const candidates = databases.filter(item => /pirstale|raid|workshop/i.test(item.name))
  if (candidates.length === 1) {
    const candidate = candidates[0]
    const sql = "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('profiles','table_state','attendance')"
    const query = await cloudflare('/d1/database/' + encodeURIComponent(candidate.uuid) + '/query', { method: 'POST', body: JSON.stringify({ sql }) })
    if (query[0]?.success && query[0].results?.length === 3) database = candidate
  }
  if (!database && candidates.length) throw new Error('Set the repository variable CLOUDFLARE_D1_DATABASE_ID to select the raid database. Candidate names: ' + candidates.map(item => item.name).join(', '))
  if (!database) database = await cloudflare('/d1/database', { method: 'POST', body: JSON.stringify({ name: binding.database_name }) })
}
if (!database.uuid) throw new Error('D1 did not return a database identifier.')
binding.database_id = database.uuid
binding.database_name = database.name || binding.database_name
console.log('Applying migrations to ' + binding.database_name)
const filename = resolve('wrangler.production.' + randomUUID() + '.local.json')
try {
  writeFileSync(filename, JSON.stringify(config))
  run(['d1', 'migrations', 'apply', 'DB', '--remote', '--config', filename])
  const log = run(['deploy', '--config', filename], ['ignore', 'pipe', 'inherit'])
  process.stdout.write(log)
  const origin = process.env.VITE_API_BASE?.trim() || log.match(/https:\/\/[a-z\d.-]+\.workers\.dev\b/i)?.[0]
  if (!origin || new URL(origin).protocol !== 'https:') throw new Error('Worker deployed. Configure VITE_API_BASE with its HTTPS origin.')
  const api = new URL('/api/workshop/table?snapshot=1', origin)
  let verified = false
  let failure
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const response = await fetch(api, { signal: AbortSignal.timeout(8000) })
      const snapshot = await response.json().catch(() => null)
      if (response.ok && snapshot?.round?.id) { verified = true; break }
      failure = { status: response.status, reason: snapshot?.error === 'raid_unavailable' &&
        typeof snapshot.reason === 'string' && /^[a-z_]{1,40}$/.test(snapshot.reason) ? snapshot.reason : undefined }
    } catch { failure = { reason: 'connection_failed' } }
    await new Promise(resolve => setTimeout(resolve, 3000))
  }
  if (!verified) throw new Error('Published Worker did not return a raid snapshot at ' + api.origin + ': ' + JSON.stringify(failure))
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'api_base=' + api.origin + '\n')
} finally {
  rmSync(filename, { force: true })
}
