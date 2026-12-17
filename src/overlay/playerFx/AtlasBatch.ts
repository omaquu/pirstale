import { BufferAttribute, BufferGeometry, DynamicDrawUsage, type Vector3 } from 'three'
import type { Brush } from './Brush'
import type { Spell } from './catalog'

// World-space width, vertical lift from the event target and exposure. Use a
// subdued secondary so overlapping ultimate layers don't erase the silhouette.
const look: Record<Spell, [number, number, number]> = {
  nova:[2.13,0,1.3], punch:[1.95,0,1.25], reap:[2.25,0,1.2], sword:[2.15,0,1.18], bash:[1.95,.12,1.15], tines:[2.25,.25,1.18],
  beam:[1.36,0,1.55], arrow:[1.04,0,.83], fireball:[1.49,0,1.34], pulse:[1.23,.09,1.24],
  lance:[1.14,0,1.18], spark:[1.14,0,1.35], orb:[.97,0,1.54],
  eclipse:[2.3,.77,1.05], shade:[2.15,.77,1.16], rupture:[2.85,.64,1.3], plasma:[1.9,.61,.8],
  stars:[2.96,1.08,1.35], pillar:[1.6,.59,.9], vortex:[2.64,.15,1.24], frost:[2.15,.66,1.35],
  rally:[1.81,.49,1.1], shower:[2.24,.46,1.22], moon:[1.92,.36,1.27], blessing:[2.47,.74,.85],
  bolt:[2.93,1.15,1.6], storm:[2.11,.69,.78], dawn:[2.94,.76,1.28], meteor:[2.61,1.25,1.18],
  cinders:[2.12,.7,1.12], heal:[1.13,.14,1.44], crit:[1.53,0,1.38], fanfare:[2.41,.63,1.02],
  wave:[1.67,.22,.52], flare:[1.82,.33,1.06],
}

// One indexed quad per event, two adjacent animation frames per quad. No
// independent playback clock or texture transform shared between casts.
export class AtlasBatch extends BufferGeometry {
  private readonly vertices: BufferAttribute
  private readonly frames: BufferAttribute
  private readonly mixGain: BufferAttribute
  private used = 0

  constructor(capacity: number) {
    super()
    const field = (name: string, size: number) => {
      const a = new BufferAttribute(new Float32Array(capacity*4*size), size).setUsage(DynamicDrawUsage)
      this.setAttribute(name, a)
      return a
    }
    this.vertices = field('position',3)
    this.frames = field('frames',4)
    this.mixGain = field('mixGain',2)
    const indices = []
    for (let i=0;i<capacity*4;i+=4) indices.push(i,i+1,i+2, i+2,i+1,i+3)
    this.setIndex(indices)
    this.setDrawRange(0,0)
  }
  reset() { this.used = 0 }
  finish() {
    this.setDrawRange(0, this.used*6)
    if (this.used) this.vertices.needsUpdate = this.frames.needsUpdate = this.mixGain.needsUpdate = true
  }
  paint(b: Brush, index: number, spell: Spell, t: number, target: Vector3, from: Vector3 | undefined, scale: number) {
    if (this.used*4 >= this.vertices.count) return
    const [width,lift,exposure] = look[spell]
    const size = width * scale
    const center = b.point().copy(target)
    let angle = 0
    if (from && spell !== 'beam') {
      center.lerpVectors(from,target,t)
      center.y += Math.sin(Math.PI*t)*.24
      const axis = b.point().subVectors(target,from)
      const heading = Math.atan2(axis.dot(b.up),axis.dot(b.right))
      if (spell === 'fireball' || spell === 'arrow') {
        angle = heading - (spell === 'arrow' ? .44 : 0)
        center.addScaledVector(axis.normalize(), -size*(spell === 'arrow' ? .24 : .18))
      } else if (spell === 'lance') angle = heading - Math.PI*.5
    }
    center.y += lift*scale
    const frame = t*15, f = Math.floor(frame), g = Math.min(f+1,15)
    const x = index%6*4, y = Math.floor(index/6)*4
    const ca = Math.cos(angle)*size, sa = Math.sin(angle)*size
    const gain = exposure*b.brightness*b.opacity
    for (let i=0;i<4;i++) {
      const j = this.used*4+i, u = i%2, v = i>>1
      const p = b.screen(center,ca*(u-.5)-sa*(v-.5),sa*(u-.5)+ca*(v-.5))
      this.vertices.setXYZ(j,p.x,p.y,p.z)
      // Atlas origin is top left (flipY=false). Leave one texel on all sides.
      const a = x+(1+94*u)/96, c = y+(95-94*v)/96
      this.frames.setXYZW(j,(a+f%4)/24,(c+Math.floor(f/4))/24,(a+g%4)/24,(c+Math.floor(g/4))/24)
      this.mixGain.setXY(j,frame-f,gain)
    }
    this.used++
  }
}
