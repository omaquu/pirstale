import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const distDir = join(process.cwd(), 'dist')
const indexHtml = join(distDir, 'index.html')

// Direct SPA entrypoints for GitHub Pages so /pirstale/viewer, /pirstale/overlay, and /pirstale/admin return HTTP 200.
copyFileSync(indexHtml, join(distDir, '404.html'))
for (const route of ['viewer', 'overlay', 'admin']) {
  const dir = join(distDir, route)
  mkdirSync(dir, { recursive: true })
  copyFileSync(indexHtml, join(dir, 'index.html'))
}
writeFileSync(join(distDir, '.nojekyll'), '')
console.log('Prepared GitHub Pages SPA routes in dist/ (404.html, viewer/, overlay/, admin/, .nojekyll)')
