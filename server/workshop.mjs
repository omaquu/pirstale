import { createDuelLedger } from './duel-ledger.mjs'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createEconomyLedger } from './economy-ledger.mjs'
import { bossHourMs, createWorkshopEngine, makeInitialTableState, normalizeProfile } from './workshop-core.mjs'

const progressPath = process.env.RAID_WORKSHOP_SAVE ?? fileURLToPath(new URL('../workshop-progress.local', import.meta.url))
const playWindowMs = Math.max(200, Number(process.env.RAID_PLAY_MS ?? 600000))
const rewardWindowMs = process.env.RAID_REWARD_MS ? Math.max(200, Number(process.env.RAID_REWARD_MS)) : undefined

function readProgress() {
  try {
    return new Map(JSON.parse(readFileSync(progressPath, 'utf8')))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return new Map()
  }
}

// Local Node workshop + SSE coordinator powered by shared workshop-core.mjs.
export function createWorkshopHandler() {
  const ledger = readProgress()
  const attendance = new Map()
  const listeners = new Set()
  const savedTable = ledger.get('raid:table')
  let tableState = savedTable?.version === 6 && savedTable.round ? savedTable : makeInitialTableState()
  let phaseTimer = null

  function scheduleNextPhase(state) {
    if (phaseTimer) {
      clearTimeout(phaseTimer)
      phaseTimer = null
    }
    const now = Date.now()
    const endsAt = state.round.phase === 'IDLE'
      ? (Math.floor(now / bossHourMs) + 1) * bossHourMs
      : state.round.phaseEndsAt
    if (endsAt > 0) {
      const delay = Math.max(25, endsAt - now + 20)
      phaseTimer = setTimeout(() => {
        phaseTimer = null
        void engine.reconcile(Date.now())
      }, delay)
      phaseTimer.unref()
    }
  }

  function writeLedger(updated) {
    const temporary = progressPath + '.tmp.local'
    writeFileSync(temporary, JSON.stringify([...updated]), 'utf8')
    renameSync(temporary, progressPath)
    ledger.clear()
    for (const [id, value] of updated) ledger.set(id, value)
  }

  const storage = {
    duels: createDuelLedger(() => ledger,writeLedger,normalizeProfile),
    async getTable() {
      return tableState
    },
    async setTable(next) {
      writeLedger(new Map(ledger).set('raid:table', next))
      tableState = next
      scheduleNextPhase(next)
    },
    async getProfile(key) {
      return ledger.get(key) ?? null
    },
    async setProfile(key, value) {
      const updated = new Map(ledger)
      updated.set(key, value)
      writeLedger(updated)
    },
    ...createEconomyLedger(() => ledger, writeLedger),
    async getAttendance(key) {
      return attendance.get(key) ?? null
    },
    async setAttendance(key, ts) {
      attendance.set(key, ts)
    },
    async listProfiles() {
      return [...ledger.entries()].filter(([id]) => id !== 'raid:table' && !id.startsWith('economy:') && !id.startsWith('duel:')).map(([id, value]) => ({ id, ...value }))
    },
  }

  const engine = createWorkshopEngine({
    storage,
    playWindowMs,
    rewardWindowMs,
    onBroadcast(pub) {
      const payload = 'data: ' + JSON.stringify(pub) + '\n\n'
      for (const listener of listeners) listener.write(payload)
    },
  })
  scheduleNextPhase(tableState)

  return async function workshop(req, res, next) {
    if (req.url?.split('?')[0] !== '/api/workshop/table') return next()
    const query = new URLSearchParams(req.url.split('?')[1])

    if (req.method === 'GET' && !query.has('profile') && !query.has('snapshot') && !query.has('admin') && !query.has('admin_rules') && !query.has('market') && !query.has('duels')) {
      const pub = await engine.getPublicState()
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      })
      res.write('data: ' + JSON.stringify(pub) + '\n\n')
      listeners.add(res)
      res.once('close', () => listeners.delete(res))
      return
    }

    if (req.method !== 'GET' && req.method !== 'POST' && req.method !== 'PUT') {
      res.writeHead(405, { Allow: 'GET, POST, PUT' }).end()
      return
    }

    let input = null
    if (req.method === 'POST' || req.method === 'PUT') {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        res.writeHead(415).end()
        return
      }
      try {
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > (query.has('admin_rules') ? 32768 : 4096)) {
            res.writeHead(413).end()
            return
          }
          chunks.push(chunk)
        }
        input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        res.writeHead(400).end()
        return
      }
    }

    try {
      const result = await engine.handleRequest({ method: req.method, query, input })
      if (result.body !== undefined) {
        res
          .writeHead(result.status, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            ...(result.headers ?? {}),
          })
          .end(JSON.stringify(result.body))
      } else {
        res.writeHead(result.status, result.headers ?? {}).end()
      }
    } catch {
      res.writeHead(400).end()
    }
  }
}
