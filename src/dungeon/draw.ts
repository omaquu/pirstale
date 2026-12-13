import { chest, monster } from './actors'
import { partyTracks } from './partyModels.mjs'
import type { PartyBridge } from './PartyLayer'
import { party } from './simulation.mjs'
import { buildTerrain, glow, oval, poly, project, type Beat, type Brush, type Run } from './terrain'

const clamp = (x: number) => Math.min(1,Math.max(0,x))
const smooth = (x: number) => clamp(x)**2 * (3 - 2*clamp(x))
const mix = (a: number,b: number,t: number) => a+(b-a)*t
const center = [[0,18],[-119,-4],[-66,56]]
function meter(c: Brush, w: number, ratio: number, color: string) {
  c.fillStyle='#100f21'; c.fillRect(-w/2-2,1,w+4,9)
  c.fillStyle='#463544'; c.fillRect(-w/2,3,w,5)
  c.fillStyle=color; c.fillRect(-w/2,3,w*ratio,5)
}
function label(c: Brush, x: number, y: number, value: string, color: string) {
  c.strokeStyle='#120e21'; c.lineWidth=5; c.textAlign='center'; c.font='bold 22px system-ui'
  c.strokeText(value,x,y); c.fillStyle=color; c.fillText(value,x,y)
}
function flame(c: Brush, x: number, y: number, time: number) {
  const flicker = 4*Math.sin(time*.017+x)+3*Math.cos(time*.009+y)
  glow(c,x,y,93+flicker,'#ffb4388c')
  poly(c,'#ee6d26',x-11,y,x-13,y-12,x-5,y-7,x+flicker,y-32,x+11,y-9,x+9,y+3,x,y+7)
  poly(c,'#fff4a8',x-7,y,x+2,y-18,x+7,y-3,x+4,y+5,x-3,y+5)
  c.fillStyle='#ffcb6b'
  for(let i=0;i<5;i++) c.fillRect(x+Math.sin(i*15+time*.003)*12,y-17-(time*.034+i*9)%40,2,3)
}
function motes(c: Brush, time: number, gold: boolean) {
  for (let i=0;i<16;i++) {
    const x = Math.sin(i*2.7 + time*.001)*42, y = -25-(i*29+time*.04)%85
    c.fillStyle = gold?'#fff5b4':'#83ffef'; c.fillRect(x,y,3,7); c.fillRect(x-2,y+2,7,3)
  }
}

export function createPainter(canvas: HTMLCanvasElement, run: Run, bridge: PartyBridge) {
  const sample = partyTracks(run)
  const c = canvas.getContext('2d')!
  const {image,ox,oy,lights} = buildTerrain(run)
  const cleared = new Map(run.events.filter(e=>e.kind==='clear').map(e=>[e.room,e.end]))
  const haze = c.createRadialGradient(0,0,138,0,0,380)
  haze.addColorStop(0,'#080e1900'); haze.addColorStop(.6,'#08132f44'); haze.addColorStop(1,'#080e19ae')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  // A single continuous alpha mask, not a dark rectangle over the broadcast.
  const mask = c.createRadialGradient(0,0,0,0,0,400)
  for (const [radius, alpha] of [[0,1],[.46,1],[.58,.95],[.72,.68],[.86,.24],[.95,.04],[1,0]]) {
    mask.addColorStop(radius,`rgba(0,0,0,${alpha})`)
  }
  return (e: Beat, ms: number) => {
    const t = clamp((ms-e.start)/(e.end-e.start)), clock = reduce ? 0 : ms
    const room = run.rooms[e.room], from = run.rooms[e.from], walking = e.kind==='walk'
    const a = project(from.x,from.y), b = project(room.x,room.y)
    const travel = smooth(t), x = mix(a.x,b.x,travel), y = mix(a.y,b.y,travel)
    const boss = room.kind==='boss', attack = e.kind==='strike', hurt = e.kind==='hurt'
    const recoil = reduce ? 0 : (1-t)**3 * Math.sin(t*21)*13
    const scale = canvas.width/800
    c.setTransform(scale,0,0,scale,400*scale,246*scale)
    c.clearRect(-400,-246,800,480)
    c.save(); c.scale(1,.585); glow(c,0,0,400,'#0c172d'); c.restore()
    c.drawImage(image,-ox-Math.round(x),-oy-Math.round(y))
    for (const light of lights) {
      if (Math.abs(light.x-x)<470 && Math.abs(light.y-y)<310) flame(c,light.x-x,light.y-y,clock)
    }
    glow(c,0,0,194,'#6acbdf16')
    // Direction markers only sit on carved exits, close to the visible fork.
    if (walking) {
      const marker = project((room.x+from.x)/2,(room.y+from.y)/2)
      c.save(); c.translate(marker.x-x,marker.y-y-9)
      c.globalAlpha = 1-smooth(t*2.15)
      c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
      const color = run.path.includes(room.id)?'#93ffeb':'#ffd370'
      glow(c,0,0,38,color+'77')
      for (const dx of [-11,2]) poly(c,color,dx,-12,dx+13,0,dx,12,dx+6,0)
      c.restore()
    }
    // Only the current door can reveal an approaching encounter. No adjacent-room leaks.
    const reveal = walking ? smooth((travel-.62)/.33) : 1
    const active = e.enemyHp>0 || walking || attack
    const enemyX = boss ? 111 : 85
    c.save(); c.translate(b.x-x+enemyX,b.y-y+2); c.globalAlpha = reveal
    if (room.kind==='loot') {
      chest(c,!walking)
      if (!walking) motes(c,clock,true)
    } else if (room.kind==='spring') {
      glow(c,0,-12,104,'#0affd289'); oval(c,'#254359',0,-2,43,21); oval(c,'#64f8db',0,-6,39,16)
      oval(c,'#238ab0',0,-7,31,11); motes(c,clock,false)
    } else if (room.kind!=='entry' && active && (cleared.get(room.id) ?? Infinity)>ms) {
      if (attack && !e.enemyHp) c.globalAlpha *= 1-t
      c.translate(hurt ? -24*(1-t)**3 : attack ? recoil : 0,0)
      monster(c,room.kind,clock)
      if (e.maxHp) meter(c,boss?116:72,e.enemyHp/e.maxHp,'#ff7584')
    }
    c.restore()
    const march = walking ? smooth(Math.min(t,1-t)*4) : 0
    const heading = Math.atan2(b.x-a.x,(b.y-a.y)*52/27)
    bridge.frame = center.map(([px,py],i) => {
      const pose = sample(i,e,ms)
      const shift = [1,-1,0][i]*.27*Math.sign(b.x-a.x)
      const lunge = reduce ? 0 : 17*Math.max(0,1-Math.abs(ms-pose.attackAt-580)/280)**2
      const x = mix(px,(b.x-a.x)*shift,march)+lunge
      const y = mix(py,(b.y-a.y)*shift,march)
      const facing = e.kind==='win' ? .12 : e.foe ? 1.05 : .42
      const yaw = mix(facing,heading,march)
      if (pose.visible) {
        c.save(); c.translate(x,y)
        oval(c,'#060b20a8',0,-2,24,8)
        meter(c,41,e.hp[i]/party[i].hp,party[i].color)
        c.restore()
      }
      return {...pose,x,y,yaw,targetX:enemyX}
    })
    bridge.render?.()
    const target = bridge.frame[e.actor]
    if (target && (attack || hurt)) {
      const color = hurt?'#ff808c':party[e.actor].color
      const tx = hurt?target.x:enemyX, ty = hurt?target.y-42:-43
      if (t<.42) {
        c.save(); c.globalAlpha=1-t/.42
        c.strokeStyle=color; c.lineWidth=4
        c.beginPath(); c.moveTo(target.x,target.y-31); c.quadraticCurveTo(23,-81,enemyX,-43); c.stroke()
        glow(c,tx,ty,72,color+'dc')
        for (let i=0;i<8;i++) {
          c.save(); c.translate(tx,ty); c.rotate(i*Math.PI/4)
          poly(c,'#fff7dd',9,-4,52+t*40,0,9,4); c.restore()
        }
        c.restore()
      }
      label(c,tx,ty-(boss&&!hurt?98:82)-t*22,`−${e.amount}`,color)
    }
    if (e.kind==='win') {c.save(); c.translate(enemyX,0); motes(c,clock,true); c.restore()}
    if (e.kind==='loss') glow(c,0,0,225,'#970d4370')
    c.save(); c.scale(1,.585)
    c.fillStyle=haze; c.fillRect(-401,-430,802,860)
    c.globalCompositeOperation='destination-in'; c.fillStyle=mask; c.fillRect(-401,-430,802,860); c.restore()
  }
}
