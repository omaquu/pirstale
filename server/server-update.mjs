import { timingSafeEqual } from 'node:crypto'
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const DEFAULT_REPO = 'omaquu/pirstale'
const DEFAULT_COMMIT_FILE = '/opt/pirstale-hosted/DEPLOYED_COMMIT'
const DEFAULT_STATUS_FILE = '/var/lib/pirstale-hosted/update-status.json'
const RUNNING_STALE_MS = 5 * 60 * 1000
const UNIT_PATTERN = /^[a-z0-9@._-]+\.service$/i
const REPO_PATTERN = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i

function tokensMatch(expected, supplied) {
  if (typeof expected !== 'string' || typeof supplied !== 'string' || !expected || !supplied) return false
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(supplied, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

function readTextFile(path) {
  try { return readFileSync(path, 'utf8').trim() || null }
  catch { return null }
}

function readStatusFile(path) {
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    return raw && typeof raw === 'object' ? raw : null
  } catch {
    return null
  }
}

export function createServerUpdater({
  env = process.env,
  seasonAdmin,
  fetchImpl = globalThis.fetch,
  execImpl = execFile,
  now = Date.now,
} = {}) {
  const repo = REPO_PATTERN.test(env.PIRSTALE_UPDATE_REPO ?? '') ? env.PIRSTALE_UPDATE_REPO : DEFAULT_REPO
  const commitFile = env.PIRSTALE_DEPLOYED_COMMIT_FILE || DEFAULT_COMMIT_FILE
  const statusFile = env.PIRSTALE_UPDATE_STATUS_FILE || DEFAULT_STATUS_FILE
  const unit = UNIT_PATTERN.test(env.PIRSTALE_UPDATER_UNIT ?? '') ? env.PIRSTALE_UPDATER_UNIT : ''
  const triggerFile = (env.PIRSTALE_UPDATE_TRIGGER_FILE ?? '').trim()
  const customCmd = (env.PIRSTALE_UPDATER_CMD ?? '').trim()
  const configured = Boolean(triggerFile || unit || customCmd)

  let localRunningAt = 0
  let starting = false
  let seasonChanging = false

  async function fetchLatestCommit() {
    const response = await fetchImpl(`https://api.github.com/repos/${repo}/commits/main`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'pirstale-hp705-updater' },
      signal: AbortSignal.timeout(6500),
    })
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`)
    const data = await response.json()
    const sha = typeof data?.sha === 'string' ? data.sha : ''
    if (!/^[0-9a-f]{40}$/i.test(sha)) throw new Error('Invalid GitHub commit response')
    return {
      sha,
      shortSha: sha.slice(0, 7),
      message: String(data?.commit?.message ?? '').split('\n')[0].slice(0, 120),
      date: typeof data?.commit?.committer?.date === 'string' ? data.commit.committer.date : null,
    }
  }

  function triggerUpdater() {
    if (triggerFile) {
      writeFileSync(triggerFile, JSON.stringify({ requestedAt: now() }) + '\n', { mode: 0o644 })
      return Promise.resolve()
    }
    return new Promise((resolve, reject) => {
      const [file, args] = unit
        ? ['sudo', ['-n', 'systemctl', 'start', '--no-block', unit]]
        : [customCmd, []]
      execImpl(file, args, { timeout: 10000 }, (error, _stdout, stderr) => {
        if (error) reject(new Error(stderr?.trim() || error.message))
        else resolve()
      })
    })
  }

  async function handle(request, corsHeaders) {
    const headers = { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
    if (request.method !== 'GET' && request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { ...corsHeaders, Allow: 'GET, POST, OPTIONS' } })
    }
    if (!tokensMatch(env.PIRSTALE_ADMIN_TOKEN, request.headers.get('X-Pirstale-Admin'))) {
      return new Response(JSON.stringify({ error: 'broadcaster_only' }), { status: 403, headers })
    }

    const deployedCommit = readTextFile(commitFile)
    const status = readStatusFile(statusFile)
    const statusRunning = status?.state === 'running' && Number(status.startedAt ?? 0) > now() - RUNNING_STALE_MS
    const isRunning = starting || statusRunning || (localRunningAt > now() - 60000)
    const params = new URL(request.url).searchParams
    if (params.has('admin_katko_season')) {
      const respond = (status, data) => new Response(JSON.stringify(data), {status, headers})
      if (request.method !== 'POST' || params.size !== 1 || params.get('admin_katko_season') !== '1' ||
          request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
        return respond(400, {error:'Virheellinen kausipyyntö.'})
      }
      if (!seasonAdmin) return respond(503, {error:'Päivitä HP705 ensin.'})
      if (isRunning || seasonChanging) return respond(409, {error:'Ylläpitotoimi on jo käynnissä.'})
      seasonChanging = true
      try {
        const input = await request.json().catch(() => null)
        const {status:code,...result} = await seasonAdmin.change(input)
        return respond(code, result)
      } catch {
        return respond(500, {error:'Kaudenvaihto epäonnistui. Tarkista kausi ja palvelimen varmuuskopiointi.'})
      } finally { seasonChanging = false }
    }

    if (request.method === 'GET') {
      const url = new URL(request.url)
      let latest = null
      let checkError = null
      if (url.searchParams.get('check') === '1') {
        try { latest = await fetchLatestCommit() }
        catch (err) { checkError = err instanceof Error ? err.message : 'GitHub-tarkistus epäonnistui' }
      }
      const updateAvailable = Boolean(latest?.sha && deployedCommit && latest.sha !== deployedCommit)
      return new Response(JSON.stringify({
        configured,
        katkoSeason: seasonAdmin?.current() ?? null,
        repo,
        deployedCommit,
        shortDeployed: deployedCommit ? deployedCommit.slice(0, 7) : null,
        latest,
        checkError,
        updateAvailable,
        running: isRunning,
        seasonChanging,
        status,
      }), { status: 200, headers })
    }

    if (!configured) {
      return new Response(JSON.stringify({
        error: 'HP705-automaattipäivittäjää ei ole vielä otettu käyttöön. Aja kerran scripts/install-hp705-updater.sh Proxmox-konsolissa.',
      }), { status: 501, headers })
    }
    if (isRunning || seasonChanging) {
      return new Response(JSON.stringify({ error: seasonChanging ? 'Kaudenvaihto on jo käynnissä.' : 'Päivitys on jo käynnissä.' }), { status: 409, headers })
    }

    starting = true
    try {
      await triggerUpdater()
      localRunningAt = now()
      return new Response(JSON.stringify({ ok: true, state: 'running', startedAt: localRunningAt }), { status: 202, headers })
    } catch (err) {
      return new Response(JSON.stringify({
        error: 'Päivityspalvelun käynnistys epäonnistui: ' + (err instanceof Error ? err.message : 'tuntematon virhe'),
      }), { status: 500, headers })
    } finally { starting = false }
  }

  return { handle }
}
