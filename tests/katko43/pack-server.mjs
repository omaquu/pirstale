// Disposable browser QA only. The actual Workshop API, catalog and 0.43 adapter own every transaction.
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, createHmac } from 'node:crypto'
import { readdirSync, readFileSync, existsSync, createReadStream } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { build } from 'esbuild'
import { createRaidEngine, workshopRequest } from '../../worker/workshop-api.ts'
import { createKatko43 } from '../../server/katko43/adapter.mjs'
import { createSqliteD1 } from '../../server/sqlite-d1.mjs'

const db = new DatabaseSync(':memory:')
for (const file of readdirSync('migrations').filter(x => x.endsWith('.sql')).sort()) db.exec(readFileSync(`migrations/${file}`, 'utf8'))
const secret = randomBytes(32).toString('hex')
const env = { DB: createSqliteD1(db), PLAYER_SESSION_SECRET: secret, PIRSTALE_KATKO43: '1' }
env.katko43 = createKatko43(db, env)
const engine = createRaidEngine(env)
// The production bridge registers the same campaign catalog used for draws.
const { campaignCards } = await import('../../src/katko/force35.mjs')
const { strict: assert } = await import('node:assert')
const prints = JSON.parse(readFileSync('src/viewer/PackKatkoCards.json','utf8'))
assert.equal(prints.length, campaignCards.length)
for (const row of prints) {
  const card = campaignCards[row.id]
  for (const key of Object.keys(row)) {
    const expected = key === 'heal' ? card.ops.find(op => op[0] === 'heal')?.[1] ?? 0 : card[key]
    assert.equal(row[key], expected, `${row.name}: ${key}`)
  }
}
const session = () => {
  const profileId = randomUUID()
  db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(profileId, JSON.stringify({ gold: 2 }), Date.now())
  const account = { profileId, name: 'Koepelaaja', exp: Date.now() + 300000 }
  const raw = Buffer.from(JSON.stringify(account)).toString('base64url')
  return { ...account, token: raw + '.' + createHmac('sha256', secret).update(raw).digest('base64url') }
}
const bundle = await build({
  entryPoints: { game: 'src/main.tsx', gallery: 'tests/katko43/prints.tsx' },
  outdir: 'tests/katko43/unused', bundle: true, write: false, format: 'esm', splitting: true,
  loader: { '.webp': 'file' }, jsx: 'automatic', target: 'chrome130', logLevel: 'error', minify: true,
  define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', PROD: true }),
    'process.env.NODE_ENV': '"production"', __PIRSTALE_PLAYER_FACES__: '[]',
    __PIRSTALE_PLAYER_BASE__: 'false', __PIRSTALE_PLAYER_MALE__: 'false' },
})
const files = new Map(bundle.outputFiles.map(f => ['/' + f.path.split(/[\\/]/).at(-1), f.contents]))
const mime = { '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.jpg':'image/jpeg' }
const dir = resolve('public') + sep
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://127.0.0.1')
    const p = url.pathname
    if (p === '/api/workshop/table') {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const r = await workshopRequest(new Request(url, { method: req.method, headers: req.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined }), env, engine)
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return
    }
    if (p === '/play/' || p === '/gallery/') {
      const main = p === '/play/' ? 'game' : 'gallery'
      const start = url.searchParams.has('new') ? `sessionStorage.setItem('pirstale.account.session',${JSON.stringify(JSON.stringify(session()))})` : ''
      const css = [...files.keys()].filter(f => f.endsWith('.css')).sort((a,b) => a==='/game.css' ? 1 : b==='/game.css' ? -1 : 0)
      res.setHeader('content-type','text/html;charset=utf-8')
      res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div>
        ${css.map(f=>`<link rel="stylesheet" href="${f}">`).join('')}<script>${start}</script><script type="module" src="/${main}.js"></script>`)
      return
    }
    res.setHeader('content-type',mime[extname(p)] ?? 'application/octet-stream')
    if (files.has(p)) { res.end(files.get(p)); return }
    const file = resolve('public', '.' + decodeURIComponent(p))
    if (file.startsWith(dir) && existsSync(file) && extname(file)) { createReadStream(file).pipe(res); return }
    res.writeHead(404); res.end()
  } catch (e) { console.error(e); res.writeHead(500); res.end() }
})
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port))
process.stdin.on('end',()=>process.exit()).resume()
