import { earAdjustment } from '../cards/earFit.mjs'
import { bodyJoint, playerHeadJoint, playerJointCount } from './playerMotion.js'
import { hairColors, skinTones, type Appearance, type BodyShape } from '../cards/appearance.mjs'
import hairParts from './avatarParts.json'
import raidParts from '../../public/cards/actors/parts.json'
import type { GaussianModel } from './GaussianActor'
import type { Draft } from '../cards/card'

import collectionParts from '../../public/cards/actors/gear-accessories.json'
import type { Garment } from './fittedWardrobe'

const fittedParts = { ...raidParts, ...collectionParts }

type Scan = GaussianModel & { rotations: Float32Array; tags: Uint8Array; proceduralBody?: boolean }
type Face = NonNullable<Appearance['face']>
const scans = new Map<string, Promise<Scan>>()

export function readPlayerScan(id: Face | 'player-male'): Promise<Scan> {
  const cached = scans.get(id)
  if (cached) return cached
  const path = id === 'original' ? 'player-base' : 'perusasu/' + id
  const pending = fetch(import.meta.env.BASE_URL + 'cards/actors/' + path + '.splat.gz').then(async response => {
    if (!response.ok || !response.body) throw new Error('Kasvojen tai pelaajamallin lataus epäonnistui.')
    const raw = new Uint8Array(await response.arrayBuffer())
    const decoded = raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b
      ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : raw.buffer
    const binary = new DataView(decoded)
    const count = binary.getUint32(0, true)
    if (!count || binary.byteLength !== count * 17 + 4) throw new Error('Virheellinen Gaussian-pelaajamalli.')
    const points = new Float32Array(count * 10), rotations = new Float32Array(count * 4)
    const skin = new Float32Array(count), tags = new Uint8Array(count)
    for (let i = 0; i < count; i++) {
      const p = i * 10, q = i * 4
      for (let axis = 0; axis < 3; axis++) {
        points[p + axis] = binary.getInt16(4 + (i + axis * count) * 2, true) / 8192
        points[p + 3 + axis] = binary.getUint8(4 + i + (6 + axis) * count) / 3800
        points[p + 6 + axis] = binary.getUint8(4 + i + (9 + axis) * count) / 255
        rotations[q + axis] = binary.getInt8(4 + i + (13 + axis) * count) / 127
      }
      points[p + 9] = binary.getUint8(4 + i + 12 * count) / 255
      rotations[q + 3] = Math.sqrt(Math.max(0, 1 - rotations[q] ** 2 - rotations[q+1] ** 2 - rotations[q+2] ** 2))
      tags[i] = binary.getUint8(4 + i + 16 * count)
      skin[i] = tags[i] & 1 ? playerHeadJoint : bodyJoint(points[p], points[p+1], false)
      if (id === 'original' && tags[i] && isOriginalHair(points, p)) tags[i] = 3
    }
    return { points, rotations, tags, skin, jointCount: playerJointCount, proceduralBody: id === 'player-male' }
  }).catch(error => {scans.delete(id); throw error})
  scans.set(id, pending)
  return pending
}

let hairstyleData: Promise<ArrayBuffer> | undefined
export function readHairBuffer() {
  return hairstyleData ??= fetch(import.meta.env.BASE_URL+'cards/actors/gear-avatar.splatbin')
    .then(response => {
      if (!response.ok) throw new Error('Kampauksen Gaussian-malli puuttuu.')
      return response.arrayBuffer()
    }).catch(error => { hairstyleData=undefined; throw error })
}

function isOriginalHair(points: Float32Array, p: number) {
  const x = Math.abs(points[p]-.003), y = points[p+1], z = points[p+2]
  const r = points[p+6], g = points[p+7], b = points[p+8]
  const scalp = y > 1.628 || x > .068 || z < -.057
  // The parted fringe ends lower at the temples. Preserve the eyes, brow line and lips.
  const fringe = y > 1.629 - .011 * Math.min(1,x/.071) && z > -.035
  const skinTone = r > g*1.17+.028 && r > b+.045
  return (scalp || fringe) && !skinTone && .30*r+.59*g+.11*b < .43
}

function bell(value: number, center: number, width: number) {
  return Math.exp(-Math.pow((value-center)/width,2))
}

function smooth(lo: number, hi: number, value: number) {
  const t = Math.max(0, Math.min(1, (value-lo)/(hi-lo)))
  return t*t*(3-2*t)
}

export function shapeTorso(points: Float32Array, p: number, shape: BodyShape, male: boolean) {
  const [x,y,z] = points.subarray(p,p+3)
  const width = Math.abs(x)
  if (y<.784 || y>1.397 || width>.223) return
  const band = (low: number, start: number, end: number, high: number) => smooth(low,start,y)*(1-smooth(end,high,y))
  const trunk = 1-smooth(.119,.169,width)
  const chest = (shape.chest ?? 0)*.01*band(1.068,1.161,1.292,1.397)*smooth(-.043,.069,z)*(1-smooth(.124,.178,width))
  const waist = (shape.waist ?? 0)*.01*band(.961,1.049,1.158,1.246)*smooth(-.032,.053,z)*trunk
  const hips = (shape.hips ?? 0)*.01*band(.784,.884,.990,1.117)*(1-smooth(-.087,-.012,z))*(1-smooth(.159,.222,width))
  points[p]=x*(1+.163*chest+.14*waist+.16*hips)
  points[p+2]=z+(male?.030:.021)*chest+.045*waist-.047*hips
}

function isScanSkin(points: Float32Array, p: number) {
  const r=points[p+6], g=points[p+7], b=points[p+8]
  return r>.27 && r>g*1.10+.012 && r>b+.034
}

function visibleInMaleGarment(x: number, y: number) {
  const arm = Math.abs(x) > .146+Math.max(0,1.29-y)*.34
  return y>1.409 || (arm && y<1.005 && y>.73)
}

type Part = keyof typeof fittedParts
type Anchor = { id: Part; joint: number; offset: [number, number, number]; scale: [number, number, number] }
function accessoryParts(parts: Draft['parts'], face: Face) {
  const list: Anchor[] = []
  const add = (id: string | null, joint: number, offset: Anchor['offset'], scale: Anchor['scale']) => {
    if (id && Object.hasOwn(fittedParts,id)) list.push({ id: id as Part, joint, offset, scale })
  }
  const face3 = face === 'face-3'
  const earFit = earAdjustment(face, parts.ears)
  add(parts.ears,playerHeadJoint,[.003,(face3?1.665:1.715)+earFit.y,-.066+earFit.z],[1.04,.99,1.08])
  add(parts.glasses,playerHeadJoint,[.003,face3?1.578:1.616,face3?.021:.048],[1.36,1.38,1.48])
  if (parts.wings) for (const [direction,side] of [['l',-1],['r',1]] as const) {
    add(parts.wings+'_'+direction,2,[side*.062,1.307,-.106],[1.51,1.51,1.51])
  }
  add(parts.tail,1,[0,.934,-.145],[1.42,1.42,1.42])
  return list
}

// Dress the scanned surface itself: sleeves and hem have identical skin weights to the body.
// Add the original collar, shoulder plates and hardware as raised relief on this fitted shell.
function dressSurface(points: Float32Array, p: number, joint: number, gear: string) {
  let x=points[p], y=points[p+1], z=points[p+2]
  const arm=joint>=4 && joint<12
  const hoodie=gear==='hoodie', bottom=hoodie?1.009:1.029
  if (y < (arm ? (hoodie?1.154:1.272) : bottom) || y > 1.429 || (!arm && Math.abs(x)<.062 && y>1.394)) return
  const side=Math.sign(x), armX=side*(.161 + Math.max(0,1.357-y)*.34)
  const center=arm?armX:0
  const centerZ=arm?-.045:-.025
  const a=Math.atan2(x-center,z-centerZ)
  const facing=z>centerZ && !arm
  const h=hoodie?.004:.006
  points[p]+=Math.sin(a)*h; points[p+2]+=Math.cos(a)*h
  const rib=(1+Math.cos(50*a+.9*Math.sin(40*y)))*.5
  const seam=(hoodie && facing && Math.abs(x)<.004) || (y<bottom+.016)
  const stripes=hoodie && facing && y>1.302 && Math.abs(Math.abs(x)-(.035+Math.max(0,1.4-y)*.13))<.003
  const trim= !hoodie && (arm || y>1.373 || Math.abs(y-1.10)<.014)
  const shade=.70+.18*Math.cos(a-.52)+.08*rib+.10*Math.min(1,points[p+7]*1.3)
  const color=hoodie ? stripes ? [.45,.81,.94] : seam ? [.48,.48,.56] : [.19,.14,.23]
    : trim ? [.82,.61,.29] : [.65,.70,.78]
  for(let k=0;k<3;k++) {
    points[p+6+k]=Math.min(1,color[k]*shade)
    points[p+3+k]*=1.05
  }
}

export function fitPerusasu(base: Scan, head: Scan, face: Face, male: boolean, color: string | undefined, parts: Draft['parts'], packed: ArrayBuffer, style?: Appearance['hair'], hairBuffer?: ArrayBuffer, fitted?: Garment, accessoryBuffer?: ArrayBuffer, shape?: BodyShape, tone?: Appearance['tone']): GaussianModel {
  const extras=accessoryParts(parts,face)
  const garment=parts.clothing==='hoodie'||parts.clothing==='armor' ? parts.clothing : null
  const hair = style && hairBuffer ? hairParts[`hair_${male?'m':'f'}_${style}`] : undefined
  const diff=head!==base
  const gain=tone && tone!=='original' ? skinTones[tone].gain : undefined
  if (fitted && !base.proceduralBody && fitted.baseSamples!==base.skin.length) throw new Error('Asu on sovitettu eri pelaajamalliin.')
  if (!diff && !male && (!color || color === 'natural') && !garment && !fitted && !extras.length && !hair && !shape && !gain) return base
  let bodyCount=base.skin.length
  if(diff) {bodyCount=head.skin.length; for(const tag of base.tags) if(!(tag&1)) bodyCount++}
  const capacity=bodyCount + (hair?.[1] ?? 0) + extras.reduce((n,a)=>n+fittedParts[a.id][1],0) + (fitted?.skin.length ?? 0) + (garment?raidParts[garment][1]:0)
  const points=new Float32Array(capacity*10), rotations=new Float32Array(capacity*4), skin=new Float32Array(capacity)
  const tint=hairColors.find(item=>item.id===color)?.tint
  const rgb=tint?[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16)/255):null
  const shapes = new Uint8Array(capacity)
  let used=0
  function scan(source: Scan, onlyHead: boolean) {
    for(let i=0;i<source.skin.length;i++){
      const tag=source.tags[i]
      const isHead=Boolean(tag&1)
      if((onlyHead && !isHead) || (diff && !onlyHead && isHead) || (hair && tag===3))continue
      if(!isHead && fitted) {
        const keep=base.proceduralBody ? visibleInMaleGarment(source.points[i*10],source.points[i*10+1]) : fitted.visible[i>>3] & (1<<(i&7))
        if(!keep) continue
      }
      const j=used++, p=j*10
      points.set(source.points.subarray(i*10,i*10+10),p)
      rotations.set(source.rotations.subarray(i*4,i*4+4),j*4)
      skin[j]=source.skin[i]
      if (gain && (source.proceduralBody ? Boolean(tag&4) : tag!==3 && isScanSkin(points,p))) {
        for(let k=0;k<3;k++)points[p+6+k]=Math.min(1,points[p+6+k]*gain[k])
      }
      if(!isHead){
        const x=points[p],y=points[p+1],z=points[p+2]
        if(male && !base.proceduralBody && skin[j]<4 && y>.80 && y<1.46) {
          const chest=bell(y,1.271,.080)*bell(Math.abs(x),.070,.083)
          const seat=bell(y,.914,.094)*bell(x,0,.15)
          points[p+2]-=.041*chest*Math.min(1,Math.max(0,(z+.01)/.066))
          points[p+2]+=.022*seat*Math.min(1,Math.max(0,(-z-.047)/.072))
          points[p]*=1+.09*bell(y,1.205,.12)-.035*seat
        }
        if(garment)dressSurface(points,p,skin[j],garment)
        if(shape && skin[j]<4)shapeTorso(points,p,shape,male)
      } else if(tag===3 && rgb){
        const light=.30*points[p+6]+.59*points[p+7]+.11*points[p+8]
        const shade=.23+Math.sqrt(light)*1.13
        for(let k=0;k<3;k++)points[p+6+k]=Math.min(1,rgb[k]*shade)
      }
    }
  }
  scan(base,false)
  if(diff)scan(head,true)
  if (hair && hairBuffer) {
    // All eight styles share the 1.100 m legacy scalp origin. Fit the cap to the
    // selected scan in its neck frame, then let its head joint animate the entire hairstyle.
    const [offset,length] = hair
    const view=new DataView(hairBuffer,offset,length*16)
    const centerY = face==='face-3' ? 1.593 : face==='face-2' ? 1.618 : 1.639
    const centerZ = face==='face-3' ? -.074 : -.062
    const scaleX = face==='face-2' || face==='face-3' ? 1.46 : 1.35
    const natural=male?[.37,.24,.17]:[.30,.22,.28]
    for(let i=0;i<length;i++){
      const row=i*16, p=used*10
      points[p]=.003+view.getInt16(row,true)/4096*scaleX
      points[p+1]=centerY+(view.getInt16(row+2,true)/4096-1.10)*1.25
      points[p+2]=centerZ+view.getInt16(row+4,true)/4096*1.41
      const radius=view.getUint16(row+10,true)/16384*1.13
      const shade=.27+view.getUint8(row+6)/255*.91
      for(let k=0;k<3;k++){
        points[p+3+k]=radius
        points[p+6+k]=(rgb??natural)[k]*shade
      }
      points[p+9]=.97; skin[used]=playerHeadJoint; rotations[used*4+3]=1; used++
    }
  }
  const decode=(id:Part,anchor?:Anchor)=>{
    const [offset,length]=fittedParts[id]
    const source=Object.hasOwn(collectionParts,id) ? accessoryBuffer : packed
    if (!source) throw new Error('Varusteen Gaussian-geometria puuttuu.')
    const d=new DataView(source,offset,length*16)
    for(let i=0;i<length;i++){
      const r=i*16,x=d.getInt16(r,true)/4096,y=d.getInt16(r+2,true)/4096,z=d.getInt16(r+4,true)/4096
      const p=used*10, q=used*4
      if(anchor){
        points[p]=anchor.offset[0]+x*anchor.scale[0]
        points[p+1]=anchor.offset[1]+y*anchor.scale[1]
        points[p+2]=anchor.offset[2]+z*anchor.scale[2]
        skin[used]=anchor.joint
      } else {
        // Original hood/cowl and armoured pauldrons are layered onto their measured shoulder roots.
        const panel=id==='armor' && Math.abs(x)>.086 && y>.053
        if(!panel && !(y>.099 && (z<-.004 || y>.122))) continue
        points[p]=x*(panel?1.45:1.17); points[p+1]=1.246+y*1.28
        points[p+2]=-.061+z*1.2
        skin[used]=bodyJoint(points[p],points[p+1],true)
        if(shape && skin[used]<4)shapeTorso(points,p,shape,male)
      }
      const radius=Math.max(.0014,d.getUint16(r+10,true)/16384*.72)
      for(let k=0;k<3;k++){
        points[p+3+k]=radius*(anchor?anchor.scale[k]:1.23)
        points[p+6+k]=d.getUint8(r+6+k)/255
      }
      shapes[used]=(d.getUint8(r+12) & 2) ? 1 : 0
      points[p+9]=.97;rotations[q+3]=1;used++
    }
  }
  if (fitted) {
    points.set(fitted.points,used*10)
    skin.set(fitted.skin,used)
    if(fitted.rotations) rotations.set(fitted.rotations,used*4)
    if(shape) for(let i=0;i<fitted.skin.length;i++) {
      if(fitted.skin[i]<4)shapeTorso(points,(used+i)*10,shape,male)
    }
    used+=fitted.skin.length
  }
  extras.forEach(a=>decode(a.id,a))
  if(garment)decode(garment)
  return {shapes:shapes.subarray(0,used),points:points.subarray(0,used*10),rotations:rotations.subarray(0,used*4),skin:skin.subarray(0,used),jointCount:playerJointCount}
}

