import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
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
writeFileSync(join(distDir, 'version.json'), JSON.stringify({ build: buildId, at: Date.now() }) + '\n')
copyFileSync(indexHtml, join(distDir, 'overlay', 'Iki-Turso-Meripoyta.html'))
console.log('Prepared GitHub Pages SPA routes in dist/ (404.html, viewer/, korttipaja/, play/, overlay/, admin/, demo/, .nojekyll, version.json)')
