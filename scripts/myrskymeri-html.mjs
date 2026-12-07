import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const sourceFile = new URL('../public/overlay/references/Iki-Turso-Meripoyta.html', import.meta.url)
const sourceHash = '2a7f290d9dea6b80a2e374ba07bdd76dfe2d81935787b6e0757a335d7936c321'
export const myrskymeriRaidPage = 'overlay/Myrskymeri-raid.html'

// These anchors address the approved bundle's renderer, authoring controls and pose buffer.
// Check the source hash before adding hooks, so an updated export can never patch the wrong code.
export function makeMyrskymeriRaidHtml() {
  const source = readFileSync(sourceFile)
  if (createHash('sha256').update(source).digest('hex') !== sourceHash) {
    throw new Error('Review the Myrskymeri bridge anchors against the new HTML export.')
  }
  const hook = (html, anchor, replacement) => {
    const index = html.indexOf(anchor)
    if (index < 0 || html.indexOf(anchor, index + anchor.length) >= 0) {
      throw new Error('Expected exactly one Myrskymeri bridge anchor: ' + anchor)
    }
    return html.slice(0, index) + replacement + html.slice(index + anchor.length)
  }
  let html = source.toString('utf8')
  html = hook(html, '<body>', '<body class="raid-scene">')
  html = hook(html, '<meta name="theme-color" content="#131b19">', `<meta name="theme-color" content="#131b19">
<link rel="stylesheet" href="./myrskymeri-raid.css">
<script src="./myrskymeri-raid.js"></script>`)
  html = hook(html, 't=i.getContext("webgl2",{alpha:!1,antialias:!1,preserveDrawingBuffer:!0',
    't=i.getContext("webgl2",{alpha:myrskymeriRaid.transparent,antialias:!1,preserveDrawingBuffer:!0')
  html = hook(html, 'outColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    'outColor = ${globalThis.myrskymeriRaid.transparent ? "vec4(clamp(c, 0.0, 1.0) * center.a, center.a)" : "vec4(clamp(c, 0.0, 1.0), 1.0)"};')
  html = hook(html, 'document.documentElement.dataset.clip=ue}function _e(){',
    `document.documentElement.dataset.clip=ue;
myrskymeriRaid.connect({
  play:(name,seat)=>{k=seat;Ee(name)},
  durations:a,
  openingAge:Le.filmStart,
  setRain:rain=>{r.uniforms.uRain.value=Number(rain)},
  wake:()=>{Q=-1;fe=!0},
  openSettings:()=>document.querySelector("#render-toggle").click()
})}function _e(){`)
  html = hook(html, 'let ot=I-Z;ce();', 'let ot=myrskymeriRaid.clipAge(I-Z);ce();')
  html = hook(html, 'f.lookAt(_),f.updateMatrixWorld();let cn=',
    'f.lookAt(_),myrskymeriRaid.camera(f,_),f.updateMatrixWorld();let cn=')
  html = hook(html, 's.animateTable?.(I,r.pose,ot,X,H),r.poseTexture.needsUpdate=!0',
    's.animateTable?.(I,r.pose,ot,X,H),myrskymeriRaid.pose(s,r.pose),r.poseTexture.needsUpdate=!0')
  html = hook(html, 'n.setRenderTarget(null),n.render(g,f)}let ve=',
    'n.setRenderTarget(null),n.render(g,f),myrskymeriRaid.project(i,f,s,r.pose)}let ve=')
  return html
}

export function myrskymeriRaidPlugin() {
  return {
    name: 'myrskymeri-original-raid',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: myrskymeriRaidPage, source: makeMyrskymeriRaidHtml() })
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0]
        if (path !== '/' + myrskymeriRaidPage && path !== server.config.base + myrskymeriRaidPage) return next()
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(makeMyrskymeriRaidHtml())
      })
    },
  }
}
