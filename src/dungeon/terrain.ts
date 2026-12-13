import { spacing, type simulate } from './simulation.mjs'

export type Run = ReturnType<typeof simulate>
export type Beat = Run['events'][number]
export type Brush = CanvasRenderingContext2D
export const project = (x: number, y: number) => ({ x: (x - y) * 52, y: (x + y) * 27 })
const key = (x: number, y: number) => 1000 * x + y
const noise = (x: number, y: number) => Math.abs(Math.sin(x * 13.41 + y * 81.7) * 456.78) % 1

export function poly(c: Brush, color: string, ...points: number[]) {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1])
  c.closePath(); c.fillStyle = color; c.fill()
}
export function oval(c: Brush, color: string, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); c.fill()
}
export function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color); light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light; c.fillRect(x - r, y - r, r*2, r*2)
}

function slab(c: Brush, y: number, h: number, top: string, left: string, right: string, w = 52) {
  const d = w * 27 / 52
  poly(c, left, -w,y, 0,y+d, 0,y+d+h, -w,y+h)
  poly(c, right, w,y, 0,y+d, 0,y+d+h, w,y+h)
  poly(c, top, 0,y-d, w,y, 0,y+d, -w,y)
  poly(c, '#e1faff30', -w,y, 0,y+d, w,y, 0,y+d-2)
}

function floor(c: Brush, n: number, corridor: boolean) {
  slab(c, 0, 54 + n*28, '#18232f', '#172435', '#0d1625')
  for (let i = -2; i <= 2; i++) {
    const x = i * 18, h = 42 + noise(i,n)*48, y = 27 - Math.abs(i)*9
    poly(c, i<0 ? '#223245' : '#121d30', x-8,y, x+8,y, x+7,h, x-3,h+11, x-7,h-8)
  }
  slab(c, -2, 8, '#182432', '#314456', '#263243')
  const palette = ['#486277','#47596d','#536d79','#3c5365','#576779']
  for (const x of [-25, 0, 25]) {
    for (const y of x ? [-2] : [-15, 11]) {
      const tint = Math.floor(noise(x+n,y)*palette.length)
      c.save(); c.translate(x,y)
      slab(c, -2, 2, palette[tint], '#2b394b', '#1b293d', 24)
      poly(c, '#b6deee23', -22,-2, 0,-14, 17,-5, 0,-11)
      for (let i=0; i<5; i++) {
        c.fillStyle = i%2 ? '#202d424a' : '#efecdd29'
        c.fillRect(noise(n+x,i)*22-11, noise(y+n,i)*8-7, 1 + i%3, 1.5)
      }
      if (tint === 1) poly(c, '#263844', -14,3, -6,-3, 0,-3, 7,-9, 1,-1, -6,-1)
      c.restore()
    }
  }
  if (corridor) {
    poly(c, '#162632aa', 0,-14, 19,-4, 0,6, -19,-4)
    poly(c, '#7bc6c1', 0,-9, 10,-4, 0,1, -10,-4)
    poly(c, '#305865', 0,-7, 6,-4, 0,-1, -6,-4)
  }
}

function crystal(c: Brush, x: number, y: number, scale: number) {
  c.save(); c.translate(x, y); c.scale(scale,scale)
  glow(c, 0, -16, 57, '#18ffe650')
  for (const a of [-.57, .53, 0]) {
    c.save(); c.rotate(a); c.scale(1, 1-Math.abs(a)*.8)
    poly(c, '#145d78', -9,-27, 0,-43, 9,-29, 6,0, -6,0)
    poly(c, '#56d8ca', -9,-27, 0,-43, -1,-25, -3,-2)
    poly(c, '#bbfff0', -9,-27, 0,-43, 9,-29, -1,-24)
    poly(c, '#29aaa9', -1,-24, 9,-29, 6,-13)
    c.restore()
  }
  c.restore()
}

function web(c: Brush, direction: number) {
  c.save(); c.scale(direction,1); c.translate(0,-56)
  c.strokeStyle = '#c9ede990'; c.lineWidth = 1.15
  c.beginPath()
  for (let i=0; i<=5; i++) {
    const a = i*Math.PI/10
    c.moveTo(0,0); c.lineTo(Math.cos(a)*84,Math.sin(a)*58)
  }
  for (const r of [.22,.46,.74,.96]) {
    c.moveTo(84*r,0)
    for (let i=1; i<=5; i++) {
      const a=i*Math.PI/10, mid=(i-.5)*Math.PI/10
      c.quadraticCurveTo(Math.cos(mid)*72*r,Math.sin(mid)*45*r,Math.cos(a)*84*r,Math.sin(a)*58*r)
    }
  }
  c.stroke(); c.restore()
}

function pillar(c: Brush) {
  slab(c,-8,12,'#637383','#38485a','#1a2a3d',29)
  slab(c,-58,51,'#435365','#3f566b','#29374c',21)
  poly(c,'#203246',-15,-49,-5,-44,-5,-10,-15,-15)
  poly(c,'#deb774',-10,-41,-7,-37,-10,-26,-13,-37)
  slab(c,-64,10,'#7f8e93','#526a7c','#2e4155',26)
  slab(c,-69,5,'#465768','#8596a1','#4c6375',24)
  slab(c,-76,8,'#251824','#935738','#674330',18)
  glow(c,0,-85,96,'#ff912a88')
}

// Bake only the fixed stonework. All dynamic subjects use world-space foot positions.
export function buildTerrain(run: Run) {
  const tiles = new Map<number, {x:number, y:number, corridor:boolean}>()
  const walls = new Map<number, {x:number, y:number}>()
  const lights: ReturnType<typeof project>[] = []
  for (const r of run.rooms) {
    for (let x = r.x-1; x <= r.x+1; x++) for (let y = r.y-1; y <= r.y+1; y++) {
      tiles.set(key(x,y), {x,y,corridor:false})
    }
    if (r.parent < 0) continue
    const p = run.rooms[r.parent]
    for (let i = 2; i < spacing-1; i++) {
      const x = r.x + (p.x-r.x)*i/spacing, y = r.y + (p.y-r.y)*i/spacing
      tiles.set(key(x,y), {x,y,corridor:true})
    }
  }
  for (const tile of tiles.values()) {
    for (const [x,y] of [[tile.x-1,tile.y],[tile.x,tile.y-1]]) {
      if (!tiles.has(key(x,y))) walls.set(key(x,y), {x,y})
    }
  }
  const all = [...tiles.values(), ...walls.values()].sort((a,b) => a.x+a.y-b.x-b.y)
  const points = all.map(t => project(t.x,t.y))
  const ox = 160 - Math.min(...points.map(p=>p.x)), oy = 210 - Math.min(...points.map(p=>p.y))
  const image = document.createElement('canvas')
  image.width = Math.max(...points.map(p=>p.x)) + ox + 160
  image.height = Math.max(...points.map(p=>p.y)) + oy + 160
  const c = image.getContext('2d')!
  for (const {x,y} of all) {
    const pos = project(x,y), n = noise(x + run.seed, y + 97)
    c.setTransform(1,0,0,1, ox+pos.x, oy+pos.y)
    const tile = tiles.get(key(x,y))
    if (tile) {
      floor(c,n,tile.corridor)
      if (walls.has(key(x-1,y)) || walls.has(key(x,y-1))) {
        poly(c,'#04112755',-51,-2, 0,-29, 51,-2, 0,-11)
      }
      continue
    }
    const tall = !tiles.has(key(x-1,y)) && !tiles.has(key(x,y-1)) && !tiles.has(key(x-1,y-1))
    const height = tall ? 55 : 16
    slab(c, 0, 64, '#192339', '#1c2a3d', '#101c2c')
    for (let h=height; h>0; h-=18) {
      slab(c,h-height-18,17,'#485d6a',n>.55?'#354858':'#364555','#243447',51)
    }
    slab(c,-height-5,8, '#475e70','#5a7383','#384b5c')
    c.translate(0,-height-6)
    const corner = ((x+2)%spacing===0 && (y+1)%spacing===0) || ((y+2)%spacing===0 && (x+1)%spacing===0)
    if (corner && tall) {
      pillar(c); lights.push({x:pos.x,y:pos.y-height-84})
    } else if (n > .59) crystal(c,0,0, .6 + n*.7)
    else {
      slab(c,-5,5,'#546d78','#415a61','#2c4354',35)
      slab(c,-15,11,'#627982','#3d5260','#25364b',21)
    }
    if (tall && n < .3) web(c, n < .15 ? -1 : 1)
    for (let i=0; i<9; i++) {
      const dx = (n>.5 ? 1 : -1)*(13+i*3), dy = 25-Math.abs(dx)/2
      for (let j=0; j<noise(i,n)*8; j++) {
        poly(c,j%2?'#2d665d':'#3e8473',dx,dy+j*5,dx+6,dy+j*5+2,dx+2,dy+j*5+8)
      }
    }
  }
  const nest = run.rooms[run.boss]
  const {x,y} = project(nest.x,nest.y)
  c.setTransform(1,0,0,1,ox+x,oy+y)
  glow(c,0,-34,205,'#ac25593f')
  c.save(); c.scale(1,.52); c.strokeStyle='#c37d9cac'; c.lineWidth=2
  for (const radius of [108,114]) {
    c.beginPath(); c.arc(0,0,radius,0,Math.PI*2); c.stroke()
  }
  for (let i=0; i<12; i++) {
    c.rotate(Math.PI/6); poly(c,'#ee7899',0,108,5,96,0,81,-5,96)
  }
  c.restore()
  for (const dir of [-1,1]) {
    c.save(); c.translate(dir*134,-36); c.scale(1.35,1.42); web(c,-dir); c.restore()
  }
  return {image,ox,oy,lights}
}
