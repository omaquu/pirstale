import { SeaSplatSurface, type SeaBoardData, type SeaSurfaceProps } from './SeaSplatSurface'
import { IKI_ORIGIN, IKI_SCALE } from './rig'

const seaColors = [0x142035,0x192a3e,0x1c3147,0x20384f,0x244258,0x284a5e]
const foamColors = [0x537987,0x6b95a1,0x84aeb6,0xa9cbd0,0xd1e4dc]
const crestColors = [0x527888,0x729ba2,0x9abdc5]
const turn = Math.PI * 2

// Source: Space / Pirstale / Bossit / Iki-Turso / Iki-Turso.html, revision 12.
// Map the near sea and spray onto the play surface and extend the swell beyond it.
function buildReferenceWater(board: SeaBoardData, width: number, length: number): SeaBoardData {
  const centers: number[] = [], radii: number[] = [], pigments: number[] = [], modes: number[] = [], anchors: number[] = []
  for (let i = 0; i < board.modes.length; i++) {
    const mode = board.modes[i]
    if (mode === 0 || mode === 1 || mode === 4 || mode === 5 || mode >= 9) continue
    centers.push(...board.centers.subarray(i*3,i*3+3))
    radii.push(...board.radii.subarray(i*3,i*3+3))
    pigments.push(...board.pigments.subarray(i*4,i*4+4))
    anchors.push(...board.anchors.subarray(i*3,i*3+3))
    modes.push(mode)
  }
  let seed = 2616709
  const random = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const jitter = () => random() - .5
  const sx = width / 6.9, sz = length / 8.6
  const fits = (x: number,z: number,margin: number) => (x/width)**2 + (z/length)**2 < margin**2
  const shade = (swatches: number[], value: number) => swatches[Math.max(0,Math.min(swatches.length-1,Math.floor(value)))]
  function splat(x: number,y: number,z: number,rx: number,ry: number,rz: number,color: number,opacity: number,mode: number) {
    const gain = 1 + jitter() * .08
    centers.push(x,y,z)
    radii.push(rx,ry,rz)
    pigments.push(((color>>16)&255)*gain/255,((color>>8)&255)*gain/255,(color&255)*gain/255,opacity)
    modes.push(mode)
    anchors.push(0,0,0)
  }

  const step = .205
  for (let iz = -34; iz <= 56; iz++) for (let ix = -34; ix <= 34; ix++) {
    const x = (ix+jitter()*.81)*step, z = (iz+jitter()*.81)*step
    const px = x*sx, pz = (z-2.1)*sz
    if (!fits(px,pz,.994)) continue
    const current = Math.sin(x*.53+z*.70+.82*Math.sin(z*.39))*.66 + Math.sin(-x*1.82+z*1.29)*.38
    const rough = Math.sin(x*5.2+z*2.9+jitter()*1.7)
    const color = shade(seaColors,2.32+current*1.52+rough*.52+jitter()*1.2)
    const size = step*(.58+random()*.18)
    splat(px,-.10+jitter()*.013*IKI_SCALE,pz,size*sx,.022*IKI_SCALE,size*.86*sz,color,.975,1)
  }

  // The source uses progressively larger cells beyond the near sea.
  for (const [inner,outer,spacing] of [[0,16.3,.32],[16,33,.52],[32.5,62,1.02]]) {
    const cells = Math.ceil(outer / spacing)
    for (let iz = -cells; iz <= cells; iz++) for (let ix = -cells; ix <= cells; ix++) {
      const x = (ix+jitter()*.81)*spacing, z = (iz+jitter()*.81)*spacing
      const range = Math.hypot(x,z)
      if (range < inner || range > outer) continue
      const px = x*sx, pz = (z-2.1)*sz
      if (fits(px,pz,.982)) continue
      const current = Math.sin(x*.53+z*.70+.82*Math.sin(z*.39))*.66 + Math.sin(-x*1.82+z*1.29)*.38
      const rough = Math.sin(x*5.2+z*2.9+jitter()*1.7)
      const color = shade(seaColors,2.32+current*1.52+rough*.52+jitter()*1.2)
      const size = spacing*(.62+random()*.18)
      splat(px,-.104+jitter()*.013*IKI_SCALE,pz,size*sx,.022*IKI_SCALE,size*.86*sz,color,.975,3)
    }
  }

  for (let streak = 0; streak < 180; streak++) {
    const angle = turn*random(), distance = 3+17*random()
    const x = Math.cos(angle)*distance, z = Math.sin(angle)*distance
    const span = .32+random()*1.5, width = .06+random()*.16
    for (let i = 0; i < Math.ceil(span*34); i++) {
      const along = jitter()*span, across = jitter()*width
      const px = (x+along)*sx, pz = (z-along*.62+across+Math.sin(along*3)*.10-2.1)*sz
      const size = .012+random()*.036
      splat(px,-.10+.02*IKI_SCALE,pz,size*2.2*sx,.014*IKI_SCALE,size*sz,crestColors[i%3],.50+random()*.32,4)
    }
  }

  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 1560; i++) {
    const angle = turn*random()
    const breakup = Math.sin(angle*8+ring*2.8)+.68*Math.cos(angle*17-1.6*ring)
    if (breakup < -.35+ring*.32 && random()<.91) continue
    const radius = (2.22+.46*ring+breakup*.15+.12*Math.sin(angle*3)+random()**2*(.33-ring*.05))*IKI_SCALE
    const x = Math.cos(angle)*radius, z = IKI_ORIGIN[2]+Math.sin(angle)*radius
    if (!fits(x,z,.99)) continue
    const color = shade(foamColors,1.7+breakup*.69+random()*2.6-ring*.58)
    const size = (.012+random()*.026)*IKI_SCALE
    const y = -.10+(.05+Math.sin(angle*11)*.034+random()*.073)*IKI_SCALE
    splat(x,y,z,size*1.7,.012*IKI_SCALE+size*.31,size*1.2,color,.65+random()*.33,5)
  }

  const jets = [.12,1.52,2.38,4.27]
  for (let i = 0; i < 1760; i++) {
    const angle = jets[i%jets.length]+jitter()*.78, radius = (2.2+random()*.62)*IKI_SCALE
    const y = -.10+(.06+random()**3*.76)*IKI_SCALE
    const size = (.012+random()**2*.029)*IKI_SCALE
    const color = shade(foamColors,random()*foamColors.length)
    splat(Math.cos(angle)*radius,y,IKI_ORIGIN[2]+Math.sin(angle)*radius,size,size*1.17,size,color,.51+random()*.36,2)
  }

  for (let i = 0; i < 1100; i++) {
    const x = jitter()*width*3.5, z = jitter()*length*3.5
    if (Math.hypot(x,z-IKI_ORIGIN[2]) < 2.65*IKI_SCALE) continue
    const size = (.024+random()*.029)*IKI_SCALE*1.6
    for (let k = 0; k < 13; k++) {
      splat(x,-.10,z,size,.011*IKI_SCALE,size,i%4===0 ? 0xb7d4da : 0x7dabbc,.54,10+k)
    }
    if (i%2===0) splat(x,-.10,z,.019*IKI_SCALE,.053*IKI_SCALE,.019*IKI_SCALE,0xb0d1d9,.74,23)
  }
  for (let i = 0; i < 1300; i++) {
    const x = jitter()*width*3.5, z = jitter()*length*3.5
    splat(x,random()*8*IKI_SCALE,z,.010*IKI_SCALE,(.061+random()*.064)*IKI_SCALE,.010*IKI_SCALE,
      0x6085a4,.16+random()*.26,9)
  }

  return {
    centers: Float32Array.from(centers), radii: Float32Array.from(radii),
    pigments: Float32Array.from(pigments), modes: Float32Array.from(modes), anchors: Float32Array.from(anchors),
  }
}

export default function ReferenceSeaSurface(props: SeaSurfaceProps) {
  return <SeaSplatSurface {...props} referenceWater={buildReferenceWater} />
}
