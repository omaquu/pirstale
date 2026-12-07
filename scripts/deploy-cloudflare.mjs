import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

// Use the checked-in Wrangler version and the existing, named production database.
const cli = resolve('node_modules/wrangler/bin/wrangler.js')
const run = (args, stdio = 'inherit') => execFileSync(process.execPath, [cli, ...args], { stdio, encoding: 'utf8' })
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'))
const binding = config.d1_databases.find(database => database.binding === 'DB')
const databases = JSON.parse(run(['d1', 'list', '--json'], ['ignore', 'pipe', 'inherit']))
const matching = databases.filter(database => database.name === binding.database_name)
if (matching.length !== 1 || !matching[0].uuid) throw new Error('Exactly one existing ' + binding.database_name + ' database is required in the target account.')
if (binding.database_id !== '00000000-0000-0000-0000-000000000000' && binding.database_id !== matching[0].uuid) {
  throw new Error('Production DB identifier differs from the configured database.')
}
binding.database_id = matching[0].uuid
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
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const response = await fetch(api, { signal: AbortSignal.timeout(8000) })
      if (response.ok && (await response.json()).round?.id) { verified = true; break }
    } catch { /* Routing may take a few seconds after deployment. */ }
    await new Promise(resolve => setTimeout(resolve, 3000))
  }
  if (!verified) throw new Error('Published Worker did not return a raid snapshot at ' + api.origin)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'api_base=' + api.origin + '\n')
} finally {
  rmSync(filename, { force: true })
}
