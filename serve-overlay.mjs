import { execFile } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWorkshopHandler } from './server/workshop.mjs'

const dist = fileURLToPath(new URL('./dist/', import.meta.url))
const host = '127.0.0.1'
const port = Number(process.env.PORT) || 4173
const viewerUrl = `http://${host}:${port}/korttipaja/`
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.gz': 'application/octet-stream',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.splatbin': 'application/octet-stream',
  '.png': 'image/png',
}

try {
  await access(join(dist, 'index.html'))
} catch {
  console.error('dist/index.html puuttuu. Luo koontiversio komennolla npm run build.')
  process.exit(1)
}

const workshop = createWorkshopHandler()
const server = createServer((req, res) => workshop(req, res, () => servePage(req, res)))

async function servePage(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const path = req.url?.split('?')[0] ?? ''
  const page = ['/', '/overlay', '/overlay/', '/overlay/Iki-Turso-Meripoyta.html', '/viewer', '/viewer/', '/korttipaja', '/korttipaja/', '/play', '/play/', '/admin', '/admin/'].includes(path)
  const relativePath = page ? 'index.html' : path.slice(1)
  const assets = /^(assets|cards)(\/[a-z\d_-]+)+\.(js|css|png|webp|webm|splatbin|splat\.gz)$/i
  const myrskymeri = [
    'overlay/references/Iki-Turso-Meripoyta.html', 'overlay/Myrskymeri-raid.html',
    'overlay/myrskymeri-raid.js', 'overlay/myrskymeri-raid.css', 'overlay/myrskymeri-render-settings.js',
  ].includes(relativePath)
  if (!page && !myrskymeri && !assets.test(relativePath)) {
    res.writeHead(404).end()
    return
  }
  const filename = join(dist, relativePath)
  const metadata = await stat(filename).catch(() => undefined)
  if (!metadata?.isFile()) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': contentTypes[extname(filename)],
    'Content-Length': metadata.size,
    'Cache-Control': 'no-cache',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  const stream = createReadStream(filename)
  stream.on('error', () => res.destroy())
  stream.pipe(res)
}

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Portti ${port} on jo käytössä.` : error.message)
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log('Pirstale 0.4.0')
  console.log(`OBS          http://${host}:${port}/overlay?obs=1`)
  console.log(`Korttipaja   ${viewerUrl}`)
  console.log(`Pelaajasivu  http://${host}:${port}/play/`)
  console.log(`Esikatselu   http://${host}:${port}/overlay?preview=1`)
  if (process.platform === 'win32' && process.argv.includes('--open-viewer')) {
    execFile('cmd.exe', ['/d', '/c', 'start', '""', viewerUrl], {
      windowsVerbatimArguments: true,
      windowsHide: true,
    }, (error) => {
      if (error) console.error(`Avaa korttipaja selaimessa osoitteella ${viewerUrl}.`)
    })
  }
})
