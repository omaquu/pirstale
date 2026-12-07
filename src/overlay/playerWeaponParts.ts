import { fitWeaponFingers } from './playerGrip.js'
import raidParts from '../../public/cards/actors/parts.json'
import collectionWeapons from '../../public/cards/actors/gear-weapons.json'
import type { GaussianModel } from './GaussianActor'
import { arrowJoint, battleJointCount, offhandJoint, stringJoint, weaponJoint, weaponScale } from './playerBattlePose.js'

const tableBytes = Math.max(...Object.values(raidParts).map(([offset,count]) => offset + count * 16))
export const raidSplatUrl = `${import.meta.env.BASE_URL}cards/actors/raid.splatbin?v=${tableBytes}`

type WeaponPart = keyof typeof raidParts | keyof typeof collectionWeapons
const manifests = { ...raidParts, ...collectionWeapons }
const weaponParts: Record<string, WeaponPart[]> = {
  blade: ['blade'], bow: ['bow'], wand: ['wand'], relic: ['relic'], shield: ['tank_sword','shield'], trident: ['trident'],
}

export function attachPlayerWeapon(body: GaussianModel, style: string | null, data: ArrayBuffer, item?: string | null, collectionData?: ArrayBuffer): GaussianModel {
  const extra = item && Object.hasOwn(collectionWeapons,item) ? item as keyof typeof collectionWeapons : null
  const parts = extra ? (style==='shield' ? ['tank_sword' as const,extra] : [extra]) : style && weaponParts[style]
  if (!parts) return { ...body, jointCount: battleJointCount }
  const total = body.skin.length + parts.reduce((sum,id) => sum + manifests[id][1], 0)
  const points = new Float32Array(total * 10), skin = new Float32Array(total)
  const rotations = new Float32Array(total * 4)
  points.set(body.points)
  skin.set(body.skin)
  if (body.rotations) rotations.set(body.rotations)
  else for (let i=0;i<body.skin.length;i++) rotations[i*4+3]=1
  const normals = body.normals ? new Float32Array(total * 3) : undefined
  if (body.normals) normals!.set(body.normals)
  fitWeaponFingers(points,rotations,normals,body.skin,style==='bow' || style==='shield')
  const shapes = new Uint8Array(total)
  if (body.shapes) shapes.set(body.shapes)
  let index = body.skin.length
  for (const id of parts) {
    const [offset,count] = manifests[id]
    const buffer = extra===id ? collectionData : data
    if (!buffer) throw new Error('Aseen Gaussian-geometria puuttuu.')
    const view = new DataView(buffer,offset,count*16)
    for (let i=0;i<count;i++,index++) {
      const row = i * 16, p = index * 10
      const x = view.getInt16(row,true)/4096, y = view.getInt16(row+2,true)/4096, z = view.getInt16(row+4,true)/4096
      points[p]=x*weaponScale; points[p+1]=y*weaponScale; points[p+2]=z*weaponScale
      const size = Math.max(.0012,view.getUint16(row+10,true)/16384*.72)*weaponScale
      for (let axis=0;axis<3;axis++) {
        points[p+3+axis]=size
        points[p+6+axis]=view.getUint8(row+6+axis)/255
        if(normals) normals[index*3+axis]=view.getUint8(row+13+axis)/127.5-1
      }
      shapes[index] = (view.getUint8(row+12) & 2) ? 1 : 0
      points[p+9]=.97
      rotations[index*4+3]=1
      let joint = style==='bow' || (style==='shield' && id!=='tank_sword') ? offhandJoint : weaponJoint
      if (style==='bow') {
        // The original baker stores riser, string and nocked arrow in one part.
        const stringZ = extra ? -.116 : -.145
        if (x>.006 && Math.abs(y-.012)<.023 && z>-.152) joint=arrowJoint
        else if (Math.abs(x)<.007 && Math.abs(z-stringZ)<.006 && Math.abs(y)<.333) {
          joint=offhandJoint + (stringJoint-offhandJoint)*(1-Math.abs(y)/.34)
        }
      }
      skin[index]=joint
    }
  }
  return {points,skin,rotations,normals,shapes,jointCount:battleJointCount}
}
