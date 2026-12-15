import { spacing, type simulate } from './simulation.mjs'

export type Run = ReturnType<typeof simulate>
export type Beat = Run['events'][number]
import { noise, oval, poly, slab, glow, type Brush } from './pigment'
import { dunes, grove } from './wilderness'
export { glow, oval, type Brush } from './pigment'
export const project = (x: number, y: number) => ({ x: (x - y) * 52, y: (x + y) * 27 })
import { tileKey as key } from './sight.mjs'
function floor(c: Brush, n: number, corridor: boolean) {
  slab(c, 0, 54 + n*28, '#18232f', '#172435', '#0d1625')
  for (let i = -2; i <= 2; i++) {
    const x = i * 18, h = 42 + noise(i,n)*48, y = 27 - Math.abs(i)*9
    poly(c, i<0 ? '#223245' : '#121d30', x-8,y, x+8,y, x+7,h, x-3,h+11, x-7,h-8)
  }
  slab(c, -2, 8, '#182432', '#314456', '#263243')
  const palette = ['#414a71','#393e63','#425e77','#334666','#495780']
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
  glow(c,0,-88,57,'#ff9348bd')
  poly(c,'#f45127',-12,-77,-11,-91,-5,-85,-3,-111,3,-98,8,-94,11,-99,10,-79,0,-73)
  poly(c,'#ffcc39',-8,-77,-4,-93,0,-89,2,-99,8,-80,1,-75)
  poly(c,'#fff686',-5,-76,0,-89,4,-78,0,-75)

}

// Bake only the fixed stonework. All dynamic subjects use world-space foot positions.
export function buildTerrain(run: Run) {
  const tiles = new Map<number, {x:number, y:number, corridor:boolean, bridge:number}>()
  const walls = new Map<number, {x:number, y:number}>()

  for (const r of run.rooms) {
    for (let x = r.x-1; x <= r.x+1; x++) for (let y = r.y-1; y <= r.y+1; y++) {
      tiles.set(key(x,y), {x,y,corridor:false,bridge:0})
    }
    if (r.parent < 0) continue
    const p = run.rooms[r.parent]
    for (let i = 2; i < spacing-1; i++) {
      const x = r.x + (p.x-r.x)*i/spacing, y = r.y + (p.y-r.y)*i/spacing
      tiles.set(key(x,y), {x,y,corridor:true,bridge:p.x===r.x?-1:1})
    }
  }
  for (const tile of tiles.values()) {
    for (const [x,y] of [[tile.x-1,tile.y],[tile.x,tile.y-1],[tile.x-1,tile.y-1],[tile.x+1,tile.y],[tile.x,tile.y+1],[tile.x+1,tile.y+1]]) {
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
    // Place high silhouettes behind the playable plane, never across an entrance.
    const tall = !tiles.has(key(x-1,y)) && !tiles.has(key(x,y-1)) && !tiles.has(key(x-1,y-1))
    if(run.biome==='forest') { grove(c,n,!tile,tall,tile?.bridge??0); continue }
    if(run.biome==='desert') { dunes(c,n,!tile,tall); continue }
    if (tile) {
      floor(c,n,tile.corridor)
      if (walls.has(key(x-1,y)) || walls.has(key(x,y-1))) {
        poly(c,'#04112755',-51,-2, 0,-29, 51,-2, 0,-11)
      }
      continue
    }
    const height = tall ? 39 : 4
    slab(c, 0, 64, '#192339', '#1c2a3d', '#101c2c',53)
    for (let h=height; h>0; h-=18) {
      slab(c,h-height-18,17,'#26304c',n>.55?'#434672':'#344467','#232748',51)
    }
    slab(c,-height-5,8, '#475e70','#5a7383','#384b5c')
    c.translate(0,-height-6)
    const corner = ((x+2)%spacing===0 && (y+1)%spacing===0) || ((y+2)%spacing===0 && (x+1)%spacing===0)
    if (tall && (corner || n>.83)) {
      pillar(c)
    } else if (n > .41 || tall) crystal(c,0,0, tall ? .87+n*.52 : .28+n*.38)
    else {
      slab(c,-5,5,'#546d78','#415a61','#2c4354',35)
      slab(c,-15,11,'#627982','#3d5260','#25364b',21)
    }
    if (tall && n < .46) web(c, n < .23 ? -1 : 1)
    for (let i=0; i<9; i++) {
      const dx = (n>.5 ? 1 : -1)*(13+i*3), dy = 25-Math.abs(dx)/2
      for (let j=0; j<noise(i,n)*8; j++) {
        poly(c,j%2?'#2d665d':'#3e8473',dx,dy+j*5,dx+6,dy+j*5+2,dx+2,dy+j*5+8)
      }
    }
  }
  // Reserve the crossing stones for route information: a gilded lozenge
  // marks a side path, three light chevrons point along the main trail.
  for(const room of run.rooms.slice(1)) {
    const from=run.rooms[room.parent],dx=(room.x-from.x)/spacing,dy=(room.y-from.y)/spacing
    const pos=project(from.x+dx*1.78,from.y+dy*1.78)
    c.setTransform(dx-dy,0,0,1,ox+pos.x,oy+pos.y)
    c.save();c.scale(1,.52);c.rotate((dx+dy)*Math.PI/4)
    if(!run.path.includes(room.id)) {
      glow(c,0,0,34,'#ff913899')
      poly(c,'#63303c',-18,0,0,-14,18,0,0,14)
      poly(c,'#ffd044',-15,0,0,-11,15,0,0,11)
      poly(c,'#fffbc1',-15,0,0,-11,5,0)
      poly(c,'#9b3d19',-7,0,0,-6,7,0,0,6)
    } else for(const i of [-10,0,10]) {
      poly(c,'#173246',i-5,-13,i+7,0,i-5,13,i-5,5,i,0,i-5,-5)
      poly(c,'#96fcdf',i-5,-13,i+5,0,i-5,13,i-5,6,i,0,i-5,-6)
    }
    c.restore()
  }
  if(run.biome==='vault') for(const r of run.rooms) {
    const pos=project(r.x,r.y)
    for(const dir of [-1,1]) {
      c.setTransform(dir,0,0,1,ox+pos.x,oy+pos.y)
      c.save();c.translate(-142,-34);c.scale(1.05,1);web(c,1);c.restore()
      c.save();c.translate(-96,-54);c.scale(.66,.66);pillar(c);c.restore()
      crystal(c,-147,-6,.62)
    }
  }
  const nest = run.rooms[run.boss]
  const {x,y} = project(nest.x,nest.y)
  c.setTransform(1,0,0,1,ox+x,oy+y)
  if(run.biome==='desert') {
    oval(c,'#ad5938',93,1,65,31)
    oval(c,'#572541',93,1,54,24)
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16
      oval(c,i%2?'#b46937':'#f3a448',93+60*Math.cos(a),1+28*Math.sin(a),6,4)
    }
  }
  if(run.biome!=='vault') return {image,ox,oy,tiles}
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
  return {image,ox,oy,tiles}
}
