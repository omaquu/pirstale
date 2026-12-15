import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

// Same deployment paths as Pages, but only the raid-oriented player tabs.
const raw = process.env.VITE_API_BASE || process.env.PIRSTALE_HOSTED_API_BASE
if (!raw) throw new Error('Provide the public HTTPS API origin via VITE_API_BASE; no browser-local fallback for a live test.')
const endpoint = new URL(raw)
if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/') {
  throw new Error('VITE_API_BASE must be an HTTPS origin without a path, query, credentials or hash')
}
const env = { ...process.env, VITE_API_BASE:endpoint.origin, VITE_BASE:process.env.VITE_BASE || '/pirstale/', VITE_STREAM_DEMO:'1' }
for (const args of [['node_modules/typescript/bin/tsc','--noEmit'],['node_modules/vite/bin/vite.js','build'],['scripts/prepare-pages.mjs']]) {
  execFileSync(process.execPath,args,{stdio:'inherit',env})
}
for (const path of ['demo/index.html','play/index.html','overlay/index.html','cards/market/usvavala.webp','cards/nyx/usvavala/reverse.webp']) {
  if (!existsSync('dist/'+path)) throw new Error('Demo build missing '+path)
}
console.log(`Web demo prepared locally in dist/ for ${env.VITE_BASE}, API ${endpoint.origin}. Not deployed.`)
