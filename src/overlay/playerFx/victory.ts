import { Matrix4 } from 'three'
import type { ActorSlot } from '../InkActors'
import type { Brush } from './Brush'

const { sin, cos, PI, min, max } = Math

// Add a root track to the normal alternating leg/shoulder clip. Applying the
// same transform to all joints preserves the grip, hair, cloth and wing binds.
export function victoryTrack(id: string) {
  const root = new Matrix4(), joint = new Matrix4()
  let hash=0
  for (let i=0;i<id.length;i++) hash=(Math.imul(31,hash)+id.charCodeAt(i))>>>0
  const style=hash%4
  return (pose: Float32Array, slot: ActorSlot, now: number) => {
    const age=(now-(slot.cheerAt ?? -Infinity))*.001
    if (slot.fallen || age<0 || !Number.isFinite(age) || (!slot.lootWon && age>=2.4)) return
    if (now-(slot.attackAt ?? -Infinity)<1780 || now-(slot.hurtAt ?? -Infinity)<540) return
    const weight=min(1,age*5,slot.lootWon ? 1 : (2.4-age)*4)
    const beat=age*2*PI/.84, step=sin(beat), lift=step*step
    let x=0, y=0, yaw=0
    switch (style) {
      case 0: x=.075*step; y=.093*lift; yaw=.32*cos(beat); break
      case 1: y=.18*max(0,step)**2; yaw=.18*step; break
      case 2: x=.108*step; yaw=.49*step; y=.033*lift; break
      case 3: y=.064*lift; yaw=.68*sin(beat*.5); break
    }
    root.makeRotationY(weight*yaw).setPosition(weight*x,weight*y,0)
    for (let i=0;i<pose.length;i+=16) joint.fromArray(pose,i).premultiply(root).toArray(pose,i)
  }
}

/** A short pool of light follows each arrival, including coin-only rewards.
 * Older winners retain a seal, not a row of permanent full-height beams. */
export function drawSpotlight(b: Brush, slot: ActorSlot, now: number, reduced: boolean) {
  if (slot.fallen) return
  const packAt=slot.lootWon ? slot.cheerAt ?? -Infinity : -Infinity
  const coinAt=slot.goldAt ?? -Infinity
  const age=(now-max(packAt,coinAt<=now ? coinAt : -Infinity))*.001
  const hasPack=Number.isFinite(packAt) && packAt<=now
  if (age<0 || !Number.isFinite(age) || (!hasPack && age>=1.15)) return
  const hero=slot.lootWon==='hero', color=hero ? 0x4af5ff : 0xffb636, light=hero ? 0xd4ffff : 0xfff1a3
  const t=reduced ? .46 : age, length=hasPack ? 2.25 : 1.15
  const glow=reduced ? Number(age<length) : max(0,min(1,t*7,(length-age)*2.1))
  const o=b.point(...slot.position), radius=.277*slot.scale
  o.y+=.028
  b.disc(o,radius*1.14,color,hasPack ? .41 : glow*.31,true)
  b.ring(o,radius,.022,light,(hasPack ? .58 : 0)+glow*.42)
  if (glow<=0) return
  b.opacity=glow
  const top=b.offset(o,0,hasPack ? 2.28 : 1.45,0)
  // A low-alpha silhouette, grazed by two thin rims. No scene lights or shadow passes.
  b.stroke(o,top,radius,.045,color,.22,light,0)
  for (let j=0;j<2;j++) {
    const edge=b.screen(o,j ? radius : -radius,0)
    b.stroke(edge,top,.022,0,light,.54,light,0)
    b.ring(o,radius+.036,.013,color,.91,t*2+j*PI,2.38)
  }
  for (let i=0;i<9;i++) {
    const a=2.4*i+t*1.65, v=(t*.78+i*.618)%1
    const p=b.offset(o,radius*cos(a),v*1.63,radius*sin(a))
    b.star(p,.056*sin(v*PI),i%2 ? light : color)
  }
  if (hasPack) {
    const crown=b.offset(o,0,1.35+.045*sin(t*4),0)
    for (let i=-1;i<=1;i++) {
      const p=b.screen(crown,.086*i,0)
      b.stroke(p,b.screen(p,i*.042,i ? .116 : .17),.043,0,light,1,color)
    }
  }
  b.opacity=1
}
