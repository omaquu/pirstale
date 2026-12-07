import { spawn } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const origin = process.env.VITE_API_BASE?.trim() || 'https://pirstale.kuronen-jukka.workers.dev'
const diagnostic = randomUUID()
const endpoint = new URL('/api/workshop/table', origin)
endpoint.search = new URLSearchParams({ snapshot: '1', diagnostic }).toString()
const cli = resolve('node_modules/wrangler/bin/wrangler.js')
const tail = spawn(process.execPath, [cli,'tail','pirstale','--format','json','--status','error','--method','GET'], {stdio:['ignore','pipe','pipe']})
let events = '', tailErrors = ''
tail.stdout.on('data', chunk => { if (events.length < 500000) events += chunk })
tail.stderr.on('data', chunk => { if (tailErrors.length < 25000) tailErrors += chunk })

await delay(4000)
for (let i=0; i<3; i++) {
  try {
    const response = await fetch(endpoint,{signal:AbortSignal.timeout(6000)})
    const data = await response.text()
    let hasRound = false
    try { hasRound = Boolean(JSON.parse(data).round?.id) } catch {}
    console.log(JSON.stringify({ diagnosticStatus:response.status,hasRound }))
    if (response.ok && hasRound) break
  } catch (e) { console.log(JSON.stringify({ diagnosticError:e.name })) }
  await delay(1200)
}
await delay(3500)
tail.kill()

const entries = events.split(/(?=^\{\r?$)/m)
let count = 0
for (const part of entries) {
  let event
  try { event = JSON.parse(part.trim()) } catch { continue }
  if (!event.event?.request?.url?.includes(diagnostic)) continue
  count++
  console.log(JSON.stringify({ outcome:event.outcome,
    exceptions:event.exceptions?.map(({name,message})=>({name,message:message?.slice(0,250)})) }))
}
console.log(JSON.stringify({capturedDiagnosticRequests:count, tailPermissionError:/403|10000|authentication|permission/i.test(tailErrors)}))
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'api_base=' + new URL(origin).origin + '\n')
