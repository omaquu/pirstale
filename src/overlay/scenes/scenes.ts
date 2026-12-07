import { Surface, tau, type Vec } from '../minotaur/geometry'

export const scenes = [
  { id: 'lahderauniot', title: 'Lähderauniot', description: 'Sammaloitunut holvikäytävä ja kivisilta kirkkaan lähteen yllä.', background: '#0b171b' },
  { id: 'kuukappeli', title: 'Kuukappeli', description: 'Sininen kuunvalo ja kynttilät rikkoutuneissa goottilaisissa holveissa.', background: '#111820' },
  { id: 'neonkuja', title: 'Neonkuja', description: 'Märkä asfaltti, yön viimeinen kahvila ja kadulle pysähtynyt auto.', background: '#160f24' },
] as const
export type SceneId = typeof scenes[number]['id']

type Paint = [shadow: number, light: number]
const rock: Paint = [0x303a39, 0x9ca49a]
const chapelStone: Paint = [0x263344, 0x748fa5]
const moss: Paint = [0x253d22, 0x8cad4c]
const wood: Paint = [0x28241b, 0x755838]

export function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function pigment([a, b]: Paint, amount: number) {
  const t = Math.max(0, Math.min(1, amount))
  const blend = (bit: number) => Math.round(((a >> bit) & 255) * (1 - t) + ((b >> bit) & 255) * t)
  return (blend(16) << 16) | (blend(8) << 8) | blend(0)
}

export function stonePainter(seed: number, spacing = .065) {
  const s = new Surface()
  const random = seeded(seed)
  function panel(a: Vec, b: Vec, c: Vec, d: Vec, normal: Vec, paint: Paint, step = spacing) {
    const w = Math.ceil(Math.hypot(...b.map((v,i)=>v-a[i])) / step)
    const h = Math.ceil(Math.hypot(...d.map((v,i)=>v-a[i])) / step)
    for (let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const u=(i+.5)/w, v=(j+.5)/h
      const p=a.map((val,k)=>(1-v)*(val*(1-u)+b[k]*u)+v*(d[k]*(1-u)+c[k]*u)) as Vec
      s.dot(p,normal,step*.82,pigment(paint,.37+.40*random()),1,.43,1)
    }
  }
  function block(at: Vec, dimensions: Vec, paint: Paint, yaw = 0, step = spacing) {
    const c = Math.cos(yaw), sn = Math.sin(yaw)
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3
      const nu = Math.max(1, Math.ceil(dimensions[u] / step)), nv = Math.max(1, Math.ceil(dimensions[v] / step))
      for (const sign of [-1, 1]) {
        if (axis === 1 && sign < 0 && at[1] - dimensions[1] / 2 < -.12) continue
        const n: Vec = [0, 0, 0]
        n[axis] = sign
        const normal: Vec = [c * n[0] + sn * n[2], n[1], c * n[2] - sn * n[0]]
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const p: Vec = [0, 0, 0]
          p[axis] = sign * dimensions[axis] / 2 + (random() - .5) * step * .14
          p[u] = ((i + .5) / nu - .5) * dimensions[u]
          p[v] = ((j + .5) / nv - .5) * dimensions[v]
          const shade = .33 + .33 * random() + .20 * normal[1] + .10 * normal[2] - .15 * normal[0]
          s.dot([at[0] + p[0] * c + p[2] * sn, at[1] + p[1], at[2] - p[0] * sn + p[2] * c],
            normal, step * .82, pigment(paint, shade), 1, .49, 1)
        }
      }
    }
  }
  function floor(rx: number, rz: number, height: (x: number, z: number) => number, paint: (x: number, z: number) => Paint) {
    for (let row = -Math.ceil(rz / spacing); row <= Math.ceil(rz / spacing); row++) {
      for (let col = -Math.ceil(rx / spacing); col <= Math.ceil(rx / spacing); col++) {
        const x = (col + (row & 1) * .5) * spacing, z = row * spacing
        if (Math.abs(x / rx) ** 6 + Math.abs(z / rz) ** 6 > 1) continue
        const y = height(x, z)
        s.dot([x, y, z], [y - height(x + .05, z), .05, y - height(x, z + .05)],
          spacing * .86, pigment(paint(x, z), .37 + .31 * random() + .17 * Math.sin(x * 2 - z)), 1, .36, 1)
      }
    }
    for (let i = 0; i < 250; i++) {
      const a = i / 250 * tau, c = Math.cos(a), sn = Math.sin(a)
      const x = Math.sign(c) * Math.abs(c) ** (1 / 3) * rx
      const z = Math.sign(sn) * Math.abs(sn) ** (1 / 3) * rz
      for (let j = 0; j < 5; j++) {
        s.dot([x, height(x, z) - spacing * j, z], [c, .1, sn], spacing * .92,
          pigment(rock, .19 + .38 * random()), 1, .6, 1)
      }
    }
  }
  function arch(x: number, z: number, base: number, halfSpan: number, rise: number, paint: Paint, pointed = true) {
    for (const side of [-1, 1]) {
      for (let level = 0; level < 6; level++) {
        block([x + side * halfSpan, base + .13 + level * .205, z], [level % 3 ? .22 : .3, .19, .37], paint, (random() - .5) * .075)
      }
      const centerY = base + 1.24
      function path(t: number): Vec {
        const a = t * Math.PI / (pointed ? 3 : 2)
        const center = pointed ? halfSpan * (2 * Math.cos(a) - 1) : halfSpan * Math.cos(a)
        return [x + side * center, centerY + rise * Math.sin(a), z]
      }
      for (let i = 0; i < 9; i++) {
        const p = path((i+.07) / 9), next = path((i+.88) / 9)
        const color = pigment(paint, .38 + random() * .43)
        for (const dz of [-.135, 0, .135]) {
          s.rod([p[0], p[1], z + dz], [next[0], next[1], z + dz], .094, color, .046)
        }
        for (const edge of [-1,1]) {
          const x1=p[0] + side*.081*edge, x2=next[0] + side*.081*edge
          s.rod([x1,p[1],z+.207],[x2,next[1],z+.207],.026,pigment(paint,.65+.12*edge),.032)
        }
      }
    }
  }
  function tree(x: number, z: number, base: number, h: number, bend: number) {
    s.shape = 0
    const point = (t: number): Vec => [x + Math.sin(t * 3) * bend, base + h * t, z + .19 * t]
    s.tube(point, t => .15 * (1 - t) + .043, (t, a) => pigment(wood, .30 + .35 * Math.sin(a * 6 + t * 9) ** 2), .053)
    for (let i = 0; i < 8; i++) {
      const root = point(.51 + i * .06), a = i * 2.4
      const end: Vec = [root[0] + .63 * Math.sin(a), root[1] + .31, root[2] + .55 * Math.cos(a)]
      s.rod(root, end, .042, 0x64492f, .046)
      for (let leaf = 0; leaf < 95; leaf++) {
        const ang = random() * tau, spread = random() ** .65
        s.dot([end[0] + Math.cos(ang) * .5 * spread, end[1] + .28 * (random() - .45), end[2] + Math.sin(ang) * .35 * spread],
          [0, 1, .2], .036 + random() * .029, pigment(moss, random()), 1, .64, 0)
      }
    }
  }
  function foliage(x: number, y: number, z: number, count: number, radius: number) {
    for (let i = 0; i < count; i++) {
      const a = random() * tau, r = Math.sqrt(random()) * radius
      s.dot([x + Math.sin(a) * r, y + random() ** 2 * .18, z + Math.cos(a) * r],
        [Math.sin(a), .7, Math.cos(a)], .025 + random() * .028, pigment(moss, random()), 1, .60, 0)
    }
  }
  return { s, random, block, floor, arch, tree, foliage, panel }
}

function ruins() {
  const { s, random, block, floor, arch, tree, foliage } = stonePainter(218)
  const water: Paint = [0x11383f, 0x32766f]
  const bank = (x: number, z: number) => Math.abs(x) > 2.25 + .16 * Math.sin(z * 2) || z < -1.05
  floor(2.85, 2.12, (x, z) => bank(x, z) ? .02 + .055 * Math.sin(x * 5 + z * 3) : -.12 + .009 * Math.sin(x * 11 + z * 15),
    (x, z) => bank(x, z) ? moss : water)
  s.shape = 1
  for (const [x, z, width, height] of [[-1.6,-1.34,.5,1.08],[-.44,-1.51,.64,1.36],[.92,-1.52,.62,1.19],[2,-1.38,.46,.91]]) {
    block([x, .10, z], [width * 2 + .26, .30, .67], rock)
    arch(x, z, .24, width, height, rock)
    for (let i = 0; i < 8; i++) foliage(x + (random() - .5) * width * 2, .28 + i * .26, z + .18, 19, .21)
  }
  for (let i = 0; i < 5; i++) block([-.51, -.06 + (4 - i) * .064, -.89 + i * .16], [1.32 - i * .07, .19, .27], rock)
  for (let i = 0; i < 20; i++) {
    const t = i / 19, x = .8 + 1.74 * t, y = -.07 + .45 * Math.sin(t * Math.PI)
    block([x, y, .12], [.095, .15, .66], rock)
    block([x, y + .14, -.20], [.095, .20, .09], rock)
    block([x, y + .14, .44], [.095, .20, .09], rock)
  }
  tree(-2.2,-1.32,.08,2.80,.36)
  tree(2.49,-1.15,.06,1.94,-.36)
  for (let i = 0; i < 58; i++) {
    const x = (random() - .5) * 5.3, z = (random() - .5) * 4
    if (bank(x,z)) foliage(x,.07,z,32,.21)
    else for (let j = 0; j < 9; j++)
      s.dot([x + j * .037, -.103 + .006 * Math.sin(x * 11 + z * 15), z + .009 * Math.sin(j * .66)], [0,1,0], .024, pigment([0x417c70,0xb7cc9d],random()*.72), 1, .19, 0)
  }
  for (let i=0;i<34;i++) {
    const z=(random()-.5)*3.95, x=(i%2===0 ? -1 : 1)*(2.18+random()*.54)
    block([x,.023,z],[.13+random()*.24,.14+random()*.08,.16+random()*.21],rock,random()*.8)
  }
  return s.finish(1)
}

function chapel() {
  const { s, random, block, floor, arch, foliage } = stonePainter(1551)
  floor(2.7, 2.22, (x,z) => .016 * Math.sin(x * 13 + z * 9), (x,z) => {
    const seam = Math.abs(Math.sin(x*7.3)) < .16 || Math.abs(Math.sin(z*7.3)) < .16
    return seam ? [0x172936,0x365162] : [0x293d50,0x647d8b]
  })
  s.shape = 1
  for (let row = 0; row < 7; row++) for (let i = 0; i < 14; i++) {
    const x = (i - 6.5 + .5 * (row & 1)) * .39
    block([x,.11 + row * .20,-1.87], [.37,.182,.34], chapelStone)
  }
  for (const x of [-1.76,-.57,.61,1.8]) {
    arch(x,-1.58,.04,.48,.94,chapelStone)
    for (let row = 0; row < 15; row++) for (let i = 0; i < 7; i++) {
      const dx = (i - 3 + .5 * (row & 1)) * .102, y = .37 + row * .118
      if (Math.abs(dx) > .42 - Math.max(0,y - 1.28) * .42) continue
      s.dot([x + dx, y, -1.406], [0,0,1], .05,
        pigment([0x397e9a,0xc0ebe4],.34 + random() * .63), 1, .37, 1)
    }
    for (const dx of [-.205,0,.205]) s.rod([x+dx,.39,-1.34],[x+dx,1.81-Math.abs(dx),-1.34],.020,0x385d67,.029)
    for (const y of [.66,1.04,1.43]) s.rod([x-.34,y,-1.339],[x+.34,y,-1.339],.022,0x375661,.032)
  }
  for (const side of [-1,1]) for (let i = 0; i < 9; i++) {
    const z = -1.71 + i * .43
    for (let j = 0; j < 6 - Math.floor(i / 2); j++) {
      block([side * (2.43 + j * .017),.12 + j * .26,z], [.29,.243,.39], chapelStone)
    }
  }
  for (let i = 0; i < 3; i++) block([0,-.10 + i * .087,2.34 - i * .18],[1.30,.15,.28],chapelStone)
  for (let i = 0; i < 5; i++) block([0,.021 + i * .11,-.62 - i * .11],[1.91,.16,.51],chapelStone)
  block([0,.65,-1.06],[1.34,.26,.54],rock)
  for (const side of [-1,1]) for (const z of [.10,.67,1.19]) {
    const x=side*1.17
    block([x,.21,z],[.76,.10,.26],wood)
    block([x,.32,z-.102],[.77,.19,.075],wood)
    for (const dx of [-.27,.27]) block([x+dx,.093,z],[.08,.18,.23],wood)
  }
  for (const x of [-1.62,-.52,0,.52,1.62]) {
    const y = Math.abs(x) > 1 ? .51 : .80, z = Math.abs(x) > 1 ? -.34 : -.93
    block([x,y-.23,z],[.15,.27,.15],rock)
    s.rod([x,y-.12,z],[x,y+.05,z],.027,0xffcb86,.021)
    s.dot([x,y+.075,z],[0,1,0],.065,0xffb141,1,.91,0)
    s.dot([x,y+.083,z+.008],[0,1,0],.034,0xfff0b2,1,.9,0)
  }
  for (let i = 0; i < 22; i++) foliage((random()-.5)*4.7,.05,-1.3+random()*.35,20,.13)
  return s.finish(1)
}

function neonAlley() {
  const { s, random, block, floor, panel } = stonePainter(8051,.055)
  const concrete: Paint = [0x332b42,0x655b73]
  const asphalt: Paint = [0x181b27,0x33394c]
  floor(2.76,1.91,(_x,z) => z < -.58 ? .05 : -.071,(_x,z) => z < -.58 ? concrete : asphalt)
  s.shape = 1
  for (let i = 0; i < 12; i++) block([(i-5.5)*.443,-.02,-.56],[.43,.17,.13],concrete)
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * .438, y = .15 + j * .216
    if (j < 6 && i > 2 && i < 9) continue
    block([x,y,-1.67],[.42,.206,.28],j < 6 ? [0x362d43,0x6a556d] : concrete)
  }
  block([-.82,.63,-1.67],[.65,1.18,.21],[0x1e1a2a,0x393042])
  block([.65,.71,-1.63],[1.82,.79,.22],[0x262037,0x724165])
  for (const x of [-.26,.33,.94,1.54]) block([x,.727,-1.484],[.034,.84,.075],[0x221f31,0x342c44],0,.027)
  block([.65,.34,-1.43],[1.93,.105,.15],concrete)
  for (let j=0;j<13;j++) {
    const z=-1.52+j*.049
    block([-.81,1.42-j*.023,z],[1.49,.045,.053],[0x152431,0x435268],0,.042)
  }
  const pink: Paint = [0xab265e,0xff7cba]
  block([.03,1.84,-1.35],[.37,.59,.19],[0x492845,0x792753])
  for (const [a,b] of [
    [[-.1,2.06,-1.22],[.15,2.06,-1.22]],[[.15,2.06,-1.22],[.15,1.6,-1.22]],[[.15,1.6,-1.22],[-.1,1.6,-1.22]],[[ -.1,1.6,-1.22],[-.1,2.06,-1.22]],
    [[-.05,1.93,-1.204],[.10,1.93,-1.204]],[[-.04,1.93,-1.204],[.045,1.76,-1.204]],[[.045,1.76,-1.204],[.108,1.93,-1.204]],
  ] as [Vec,Vec][]) s.rod(a,b,.016,pigment(pink,.88),.024)
  const steel: Paint = [0x365766,0x75939d]
  const glass: Paint = [0x10232d,0x435768]
  const world = ([x,y,z]:Vec):Vec => [x*.995-z*.10+.62,y,z*.995+x*.10+.16]
  const face = (a:Vec,b:Vec,c:Vec,d:Vec,n:Vec,p:Paint) => panel(world(a),world(b),world(c),world(d),n,p,.035)
  const body: Vec[] = [[-1.11,.132,.344],[1.11,.132,.344],[1.07,.293,.375],[-1.09,.308,.376]]
  for (const side of [-1,1]) {
    const c = (p:Vec):Vec=>[p[0],p[1],p[2]*side]
    face(c(body[0]),c(body[1]),c(body[2]),c(body[3]),[0,.13,side],steel)
    face(c([-.59,.305,.375]),c([.56,.305,.375]),c([.34,.55,.287]),c([-.47,.55,.287]),[0,.41,side],glass)
    for (const [low,high] of [[-.59,-.47],[-.05,-.05],[.56,.34]]) {
      s.rod(world(c([low,.305,.377])),world(c([high,.553,.291])),.019,0x7994a0,.028)
    }
    s.rod(world(c(body[3])),world(c(body[2])),.02,0x97aaa6,.036)
  }
  face([-.47,.55,-.287],[.34,.55,-.287],[.34,.55,.287],[-.47,.55,.287],[0,1,0],steel)
  face([.56,.304,.375],[.56,.304,-.375],[.34,.55,-.287],[.34,.55,.287],[.7,.7,0],glass)
  face([-.59,.307,-.375],[-.59,.307,.375],[-.47,.55,.287],[-.47,.55,-.287],[-.7,.7,0],glass)
  face([.56,.304,-.375],[1.08,.293,-.375],[1.08,.293,.375],[.56,.304,.375],[.18,1,0],steel)
  face([-1.09,.308,-.376],[-.59,.307,-.375],[-.59,.307,.375],[-1.09,.308,.376],[0,1,0],steel)
  face([1.11,.132,-.344],[1.11,.132,.344],[1.08,.292,.375],[1.08,.292,-.375],[1,0,0],steel)
  face([-1.11,.132,.344],[-1.11,.132,-.344],[-1.09,.308,-.376],[-1.09,.308,.376],[-1,0,0],steel)
  for (const side of [-1,1]) for (const x of [-.06,1.44]) {
    const z = .15 + side * .388, rr = .192
    for(let i=0;i<80;i++) {
      const angle = i * 2.399963, r = Math.sqrt(i/80) * rr
      s.dot([x + r * Math.cos(angle),.139 + r * Math.sin(angle),z],
        [0,0,side],.047,pigment(r > .14 ? [0x131824,0x2a303b] : [0x4d6370,0x80939a],random()),1,.43,1)
    }
  }
  for (const z of [-.245,.245]) {
    block(world([1.114,.237,z]),[.056,.08,.14],[0xe58a54,0xffe6af],-.1,.029)
    block(world([-1.116,.249,z]),[.038,.07,.12],[0x94283a,0xd94754],-.1,.029)
  }
  block(world([1.114,.176,0]),[.058,.064,.30],[0x1e2d38,0x364b54],-.1,.027)
  for (let i=0;i<125;i++) {
    const f=random(), x=1.86+f*.79,z=.53+random()*.44+(f-.5)*.24
    s.dot([x,-.062,z],[0,1,0],.014+random()*.039,pigment([0x35313a,0xbba279],(1-f)*random()*.68),1,.25,0)
  }
  for (let i=0;i<700;i++) {
    const x = -.23 + (random() - .5) * (.25 + random() * 1.55), z = -.47 + random() * 2.22
    if (x > -.42 && z > -.28 && z < .57) continue
    s.dot([x,-.062,z],[0,1,0],.019 + random() * .042,pigment([0x291e34,0xbc478f],random() ** 2*.73),1,.25,0)
  }
  return s.finish(1)
}

const builders = { lahderauniot: ruins, kuukappeli: chapel, neonkuja: neonAlley }
type Diorama = ReturnType<typeof ruins>
const cache = new Map<SceneId, Diorama>()
export function buildScene(id: SceneId) {
  let model = cache.get(id)
  if (!model) {
    model = builders[id]()
    cache.set(id, model)
  }
  return model
}
