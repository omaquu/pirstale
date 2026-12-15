import { pathToFileURL } from 'node:url'

const origin = 'https://omaquu.github.io'
const base = origin + '/pirstale/'
const api = 'https://pirstale-api.omaquu.com'
const redirect = base + 'play/'
const providers = {
  twitch: { authorize: 'https://id.twitch.tv/oauth2/authorize', scope: '' },
  kick: { authorize: 'https://id.kick.com/oauth/authorize', scope: 'user:read' },
}

// Only fixed diagnostics reach stdout. Never echo a response, URL parameter, ID or fetch error.
class CheckFailure extends Error {}
function expect(condition, message) {
  if (!condition) throw new CheckFailure(message)
}
async function check(label, run) {
  try {
    await run()
    return { label, ok: true }
  } catch (error) {
    const reason = error instanceof CheckFailure ? error.message : 'verkko-, aikakatkaisu- tai lukuvirhe'
    return { label, ok: false, reason }
  }
}

export async function checkStreamDemo(request = fetch) {
  async function read(url, preflight, providerName) {
    const headers = url.startsWith(api + '/') ? { Origin: origin } : {}
    if (preflight) {
      headers['Access-Control-Request-Method'] = preflight.method
      headers['Access-Control-Request-Headers'] = preflight.header
    }
    const response = await request(url, {
      method: preflight ? 'OPTIONS' : 'GET', headers, credentials: 'omit', redirect: 'manual',
      cache: 'no-store', signal: AbortSignal.timeout(15000),
    })
    if (providerName && response.status === 503) {
      const prefix = providerName.toUpperCase()
      throw new CheckFailure(`HTTP 503: tarkista ${prefix}_CLIENT_ID, ${prefix}_CLIENT_SECRET ja PLAYER_SESSION_SECRET`)
    }
    expect(response.status === 200 || (preflight && response.status === 204), `HTTP ${response.status}`)
    if (headers.Origin) expect(response.headers.get('access-control-allow-origin') === origin, 'CORS: Origin')
    if (preflight) {
      const allows = (key, value) => response.headers.get('access-control-allow-' + key)?.toLowerCase().split(/\s*,\s*/).includes(value.toLowerCase())
      expect(allows('methods', preflight.method) && allows('headers', preflight.header), 'CORS: metodi tai otsake')
    }
    return response
  }

  // Vite entry and selected local chunks only; do not evaluate JS or follow arbitrary links.
  async function entry(url) {
    const response = await read(url)
    const html = await response.text()
    const script = html.match(/<script\b[^>]*\btype="module"[^>]*\bsrc="\/pirstale\/assets\/(index-[\w-]+\.js)"/)
    expect(response.headers.get('content-type')?.startsWith('text/html') && html.includes('id="root"') && script, 'Pages: sovellus puuttuu')
    return script[1]
  }
  async function chunk(file) {
    const response = await read(base + 'assets/' + file)
    expect(/^(text|application)\/javascript\b/i.test(response.headers.get('content-type')), 'Pages: virheellinen JS')
    return response.text()
  }
  const playEntry = entry(redirect)
  async function route(path) {
    const [file, playFile] = await Promise.all([entry(base + path), playEntry.catch(() => null)])
    expect(!playFile || file === playFile, 'Pages: eri JS-versio kuin pelaajasivulla')
  }
  async function player() {
    const index = await chunk(await playEntry)
    expect(index.includes(`"${api}"`) && index.includes('/api/workshop/table'), 'tarkista Pagesin VITE_API_BASE')
    const hub = index.match(/\/(PlayerHub-[\w-]+\.js)"/)
    expect(hub, 'PlayerHub puuttuu')
    const player = await chunk(hub[1])
    const account = player.match(/\/((?:playerProfile|AccountMenu)-[\w-]+\.js)"/)
    const login = player.includes('/api/auth/player') || !account ? player : await chunk(account[1])
    expect(['/api/auth/player', 'Kirjaudu Twitchillä', 'Kirjaudu Kickillä'].every(s => login.includes(s)), 'tarkista kirjautumispainikkeet ja JS-palat')
  }
  async function provider(name, expected) {
    const response = await read(`${api}/api/auth/player?provider=${name}`, undefined, name)
    expect(response.headers.get('content-type')?.startsWith('application/json'), 'odotettiin JSON-vastausta')
    expect(response.headers.get('cache-control')?.split(/\s*,\s*/).includes('no-store'), 'Cache-Control: no-store puuttuu')
    const data = await response.json()
    expect(typeof data?.id === 'string' && data.id.trim(), 'Client ID puuttuu')
    expect(Object.keys(data).every(key => ['id', 'authorize', 'redirect', 'scope'].includes(key)), 'odottamattomia kenttiä')
    expect(data.redirect === redirect, 'virheellinen PLAYER_REDIRECT_URI')
    expect(data.authorize === expected.authorize && data.scope === expected.scope, 'virheellinen authorize tai scope')
  }
  return Promise.all([
    check('Pages /play/ + API ja kirjautumiskoodi', player),
    check('Pages /overlay/?obs=1', () => route('overlay/?obs=1')),
    check('Pages /admin/', () => route('admin/')),
    // Even a table snapshot can reconcile an overdue round. OPTIONS stops before the engine.
    check('Pelaajaprofiilin CORS', () => read(api + '/api/workshop/table', { method: 'GET', header: 'authorization' })),
    ...Object.entries(providers).flatMap(([name, expected]) => [
      check(`${name} OAuth-asetukset`, () => provider(name, expected)),
      check(`${name} CORS`, () => read(`${api}/api/auth/player?provider=${name}`, { method: 'POST', header: 'content-type' })),
    ]),
  ])
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await checkStreamDemo()
  for (const row of results) console.log(row.ok ? `OK  ${row.label}` : `EI  ${row.label}: ${row.reason}`)
  console.log('Vain julkinen esikoe. Ei kirjautumista, pöydän tilan lukua tai OBS-kuvan tarkistusta.')
  if (results.some(row => !row.ok)) process.exitCode = 1
}
