import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const distDir = join(process.cwd(), 'dist')
const indexHtml = join(distDir, 'index.html')

// Serve direct SPA entrypoints on GitHub Pages.
copyFileSync(indexHtml, join(distDir, '404.html'))
for (const route of ['viewer', 'korttipaja', 'play', 'overlay', 'admin', 'demo']) {
  const dir = join(distDir, route)
  mkdirSync(dir, { recursive: true })
  copyFileSync(indexHtml, join(dir, 'index.html'))
}
writeFileSync(join(distDir, '.nojekyll'), '')
const buildId = (process.env.GITHUB_SHA || String(Date.now())).slice(0, 16)
// OBS may hold onto an old document after Pages has retired its hashed modules.
// This must run BEFORE the entry script: React cannot recover its own missing bundle.
function guardObsEntry() {
  const url = new URL(location.href)
  if (url.searchParams.get('obs') !== '1') return
  let timer
  let deferred
  let replacing = false
  function recover() {
    if (replacing) return
    if (navigator.onLine === false) {
      window.addEventListener('online', recover, { once: true })
      return
    }
    const now = Date.now()
    const elapsed = now - Number(url.searchParams.get('_pirstaleRetry'))
    // A second broken lazy import is cached for the life of this document.
    // Coalesce retries instead of dropping the only recovery signal.
    if (elapsed >= 0 && elapsed < 30000) {
      clearTimeout(deferred)
      deferred = setTimeout(recover, 30050 - elapsed)
      return
    }
    replacing = true
    url.searchParams.set('_pirstaleRetry', String(now))
    location.replace(url.href)
  }
  window.addEventListener('pirstale:refresh-obs', recover)
  const moduleEvent = (e) => {
    if (!(e.target instanceof HTMLScriptElement) || e.target.type !== 'module') return
    if (e.type === 'error') recover()
    else {
      clearInterval(timer)
      window.removeEventListener('online', recover)
      window.removeEventListener('error', moduleEvent, true)
      window.removeEventListener('load', moduleEvent, true)
    }
  }
  window.addEventListener('error', moduleEvent, true)
  window.addEventListener('load', moduleEvent, true)
  window.addEventListener('online', recover)
  timer = setInterval(recover, 45000)
}
const shell = readFileSync(indexHtml, 'utf8')
const overlay = shell.replace(/<meta charset=[^>]+>/i, `$&
    <meta name="pirstale-build" content="${buildId}">
    <script>(${guardObsEntry.toString()})()</script>`)
if (shell === overlay || !/^[a-zA-Z0-9_-]+$/.test(buildId)) throw Error('Invalid OBS entry or build id')
writeFileSync(join(distDir, 'overlay', 'index.html'), overlay)
// Give the otherwise unversioned game frame and both scripts the same cache key.
const framePath = join(distDir, 'katko43', 'index.html')
if (existsSync(framePath)) {
  const frame = readFileSync(framePath, 'utf8')
  writeFileSync(framePath, frame.replace(/src="[.]\/boot[.]js(?:[?]v=[\w-]+)?"/, `src="./boot.js?v=${buildId}"`))
  writeFileSync(join(distDir, 'play', 'index.html'), shell.replace('<head>', `<head><meta name="pirstale-build" content="${buildId}">`))
}
writeFileSync(join(distDir, 'version.json'), JSON.stringify({ build: buildId, at: Date.now() }) + '\n')
copyFileSync(indexHtml, join(distDir, 'overlay', 'Iki-Turso-Meripoyta.html'))
console.log('Prepared GitHub Pages SPA routes in dist/ (404.html, viewer/, korttipaja/, play/, overlay/, admin/, demo/, .nojekyll, version.json)')
