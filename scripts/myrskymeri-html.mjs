import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fallTiming } from '../src/overlay/ikiTurso/cinematic.js'
import { playerBreathing } from '../src/overlay/playerBreathing.js'
import { applyMyrskymeriRenderSettings } from './myrskymeri-render-settings.mjs'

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
  // Keep the lid, interior and body in the original splat renderer. Type 14
  // carries the roof and the arched end caps through the hinge rotation.
  html = hook(html, 'F=(S,P,C,B)=>f(S.map((k,Y)=>k+(Y===2?.18:0)),P,C,.98,B,10)',
    'F=(S,P,C,B,kind=10)=>f(S.map((k,Y)=>k+(Y===2?.18:0)),P,C,.98,B,kind)')
  html = hook(html, 'F(k,[.014,.014,.014],X,[0,Math.sin(B),Math.cos(B)])',
    'F(k,[.014,.014,.014],X,[0,Math.sin(B),Math.cos(B)],14)')
  html = hook(html, 'F([S*.658,B,k],[.015,.014,.014],X?b[(P+C)%5]:x[(Math.floor(P*.24)+C%3)%5],[S,0,0])',
    'F([S*.658,B,k],[.015,.014,.014],X?b[(P+C)%5]:x[(Math.floor(P*.24)+C%3)%5],[S,0,0],B>1.509?14:10)')
  html = hook(html, 'for(let S=0;S<195;S++){let P=n()*it,C=.37+n()*.53',
    `for(let col=0;col<=48;col++)for(let row=0;row<=28;row++){
      const tone=[0x302022,0x382629,0x432d29][Math.floor(col/8)%3];
      F([(col/48-.5)*1.28,1.15,(row/28-.5)*.72],[.018,.012,.017],tone,[0,1,0],15);
    }
    for(let S=0;S<195;S++){let P=n()*it,C=.37+n()*.53`)
  html = hook(html, '  if (uTableLighting) {\n    vec4 surface=texelFetch(uSurfaceNormals',
    `  if (a.w == 14.0 && uDeath > 0.5) {
    float angle = -1.72 * smoothstep(6.32,${fallTiming.chestOpen.toFixed(2)},uFilm);
    float c = cos(angle), s = sin(angle);
    basis = mat3(1.,0.,0., 0.,c,s, 0.,-s,c);
    vec3 hinge = vec3(0.,1.505,-.198);
    center = hinge + basis * (center - hinge);
  }
  if (uTableLighting) {
    vec4 surface=texelFetch(uSurfaceNormals`)
  html = hook(html, 'if (a.w == 10.0 || a.w == 12.0) {', 'if (a.w == 10.0 || a.w == 14.0 || a.w == 15.0 || a.w == 12.0) {')
  html = hook(html, 'if (a.w == 10.0) {\n        center.y -= 0.47 * (1.0 - bloom);',
    'if (a.w != 12.0) {\n        center.y -= 0.47 * (1.0 - bloom);')
  html = hook(html, 'center.y += glint * 0.26;\n        pigment.a *= bloom * pow(sin(glint * 3.14159), 4.0) * 0.67;',
    `center.x *= .55;
        center.z = .18 + (center.z - .18) * .34;
        center.y = 1.38 + glint * .43;
        pigment.a *= smoothstep(${fallTiming.chestOpen.toFixed(2)},7.55,uFilm) * pow(sin(glint * 3.14159), 4.0) * .67;`)
  html = hook(html, 'document.documentElement.dataset.clip=ue}function _e(){',
    `document.documentElement.dataset.clip=ue;
myrskymeriRaid.connect({
  play:(name,seat,preserveOrbit)=>{let follow=J;k=seat;Ee(name);if(preserveOrbit)J=follow},
  durations:a,
  openingAge:Le.filmStart,
  breathe:${playerBreathing.toString()},
  chestOpenAge:${fallTiming.chestOpen},
  setRain:rain=>{r.uniforms.uRain.value=Number(rain)},
  wake:()=>{Q=-1;fe=!0},
  openSettings:()=>document.querySelector("#render-toggle").click()
})}function _e(){`)
  html = hook(html, 'let ot=I-Z;ce();', 'let ot=myrskymeriRaid.clipAge(I-Z);ce();')
  html = hook(html, 'Le.cinematicFilm&&C.checked?Le.cinematicFilm(ot,ue):Le.film(ot,ue)',
    'myrskymeriRaid.film(ot,ue,Le.film,Le.cinematicFilm,C.checked)')
  html = hook(html, '(Le.cameraSway??.019)*Math.sin(I*.49)',
    'myrskymeriRaid.cameraSway((Le.cameraSway??.019)*Math.sin(I*.49),J)')
  html = hook(html, 'f.lookAt(_),f.updateMatrixWorld();let cn=',
    'f.lookAt(_),myrskymeriRaid.camera(f,_),f.updateMatrixWorld();let cn=')
  html = hook(html, 's.animateTable?.(I,r.pose,ot,X,H),r.poseTexture.needsUpdate=!0',
    's.animateTable?.(I,r.pose,ot,X,H),myrskymeriRaid.pose(s,r.pose),r.poseTexture.needsUpdate=!0')
  html = hook(html, 'n.setRenderTarget(null),n.render(g,f)}let ve=',
    'n.setRenderTarget(null),n.render(g,f),myrskymeriRaid.project(i,f,s,r.pose)}let ve=')
  return applyMyrskymeriRenderSettings(html, hook)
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
