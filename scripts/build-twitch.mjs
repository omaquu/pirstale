import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const distDir = join(root, 'dist')
const outDir = join(root, 'dist-twitch')

if (!existsSync(join(distDir, 'index.html'))) {
  throw new Error('dist/index.html not found. Run Vite build with VITE_BASE=./ first.')
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
cpSync(distDir, outDir, { recursive: true })

const rawHtml = readFileSync(join(distDir, 'index.html'), 'utf8')
// Strip inline <script> and <style> blocks (Twitch Extension CSP forbids 'unsafe-inline') and crossorigin on relative assets.
const baseHtml = rawHtml
  .replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>\s*/gi, '')
  .replace(/<style[^>]*>[\s\S]*?<\/style>\s*/gi, '')
  .replace(/\s+crossorigin(?==|\s|>)/gi, '')
const helperTag = '    <script src="https://extension-files.twitch.tv/helper/v1/twitch-ext.min.js"></script>\n'

function makeEntryHtml(view, title) {
  const metaTag = `    <meta name="pirstale-view" content="${view}" />\n`
  let html = baseHtml
  if (/<title>.*<\/title>/i.test(html)) {
    html = html.replace(/<title>.*<\/title>/i, `<title>${title}</title>`)
  }
  if (view === 'extension-overlay') {
    html = html
      .replace(/<meta\s+name="theme-color"[^>]*>\s*/i, '')
      .replace(/<html([^>]*)>/i, '<html$1 class="pirstale-ext-overlay-root">')
      .replace(/<body([^>]*)>/i, '<body$1 class="pirstale-ext-overlay-root">')
  }
  return html.replace('</head>', `${metaTag}${helperTag}  </head>`)
}

// Remove OBS-only standalone HTML files and raid-only 3D binaries not used in the Twitch Extension.
rmSync(join(outDir, 'overlay'), { recursive: true, force: true })
rmSync(join(outDir, 'index.html'), { force: true })
rmSync(join(outDir, 'cards', 'actors', 'raid.splatbin'), { force: true })

writeFileSync(join(outDir, 'video_component.html'), makeEntryHtml('extension-component', 'Pirstale · Korttipaja'))
writeFileSync(join(outDir, 'video_overlay.html'), makeEntryHtml('extension-overlay', 'Pirstale · Korttipaja'))
writeFileSync(join(outDir, 'panel.html'), makeEntryHtml('extension-component', 'Pirstale · Korttipaja'))
writeFileSync(join(outDir, 'mobile.html'), makeEntryHtml('extension-component', 'Pirstale · Korttipaja'))
writeFileSync(join(outDir, 'config.html'), makeEntryHtml('admin', 'Pirstale · Admin-asetukset'))

console.log('Built CSP-clean Twitch Extension bundle in dist-twitch/ (video_component.html, video_overlay.html, panel.html, mobile.html, config.html)')
