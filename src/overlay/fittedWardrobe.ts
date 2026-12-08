import { bodyJoint, playerJointCount } from './playerMotion.js'
import type { GaussianModel } from './GaussianActor'
import wardrobe from './fittedWardrobe.json'

type Garment = GaussianModel & { baseSamples: number; visible: Uint8Array }
const cache = new Map<string,Promise<Garment>>()
const modelNames = new Set(wardrobe)

export function requestGarment(clothing: string | null, male: boolean) {
  const name = clothing + (male ? '-m' : '-f')
  if (!modelNames.has(name)) return null
  const existing = cache.get(name)
  if (existing) return existing
  const pending = fetch(import.meta.env.BASE_URL+'cards/actors/perusasu/wardrobe/'+name+'.gz')
    .then(async response => {
      if (!response.ok || !response.body) throw new Error('Varusteen Gaussian-mallia ei voitu ladata.')
      const raw = new Uint8Array(await response.arrayBuffer())
      const decoded = raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b
        ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : raw.buffer
      const binary = new DataView(decoded)
      const count = binary.getUint32(0,true), baseSamples = binary.getUint32(4,true)
      const end = 8+18*count
      if (!count || binary.byteLength!==end+Math.ceil(baseSamples/8)) throw new Error('Virheellinen asun geometria.')
      const points=new Float32Array(count*10), rotations=new Float32Array(count*4), skin=new Float32Array(count)
      for (let i=0;i<count;i++) {
        const p=i*10, q=i*4
        for(let axis=0;axis<3;axis++) {
          points[p+axis]=binary.getInt16(8+2*(axis*count+i),true)/8192
          points[p+3+axis]=binary.getUint8(8+(6+axis)*count+i)/3800
          points[p+6+axis]=binary.getUint8(8+(9+axis)*count+i)/255
          rotations[q+axis]=binary.getInt8(8+(13+axis)*count+i)/127
        }
        rotations[q+3]=Math.sqrt(Math.max(0,1-rotations[q]**2-rotations[q+1]**2-rotations[q+2]**2))
        points[p+9]=binary.getUint8(8+12*count+i)/255
        const joint=binary.getUint16(8+16*count+2*i,true)/1024
        skin[i]=joint>=62 ? bodyJoint(points[p],points[p+1],joint===63) : joint
      }
      return {points,rotations,skin,baseSamples,visible:new Uint8Array(binary.buffer,end),jointCount:playerJointCount}
    }).catch(error=>{cache.delete(name);throw error})
  cache.set(name,pending)
  return pending
}
export type { Garment }
