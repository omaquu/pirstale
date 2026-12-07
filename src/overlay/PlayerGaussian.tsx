import { use, useMemo, useRef } from 'react'
import { useLoader } from '@react-three/fiber'
import { FileLoader, type Group } from 'three'
import { GaussianActor } from './GaussianActor'
import type { ActorSlot } from './InkActors'
import { hasPlayerBase, visiblePlayerFace } from './playerBaseAvailable'
import { fitPerusasu, readHairBuffer, readPlayerScan } from './perusasuFit'
import { usePlayerBattleSampler, usePlayerWeaponModel } from './PlayerWeapon'
import { bodyFor } from '../cards/appearance.mjs'
import { playerModelScale } from './playerBattlePose.js'
import { raidSplatUrl } from './playerWeaponParts'
import { requestGarment } from './fittedWardrobe'
import { collectionBuffer } from './collectionBuffer'

export function usesPlayerGaussian(_slot: ActorSlot) {
  return hasPlayerBase
}

export function PlayerGaussian({ slot, reducedMotion }: { slot: ActorSlot; reducedMotion: boolean }) {
  const appearance = slot.draft.appearance
  const male = bodyFor(slot.draft) === 'm'
  const face = visiblePlayerFace(appearance, male)
  const baseRequest = readPlayerScan('original'), headRequest = readPlayerScan(face)
  const base = use(baseRequest), head = use(headRequest)
  const packed = useLoader(FileLoader, raidSplatUrl, loader => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const style = appearance?.hair
  const hair = style ? use(readHairBuffer()) : undefined
  const { clothing, wings, glasses, ears, tail } = slot.draft.parts
  const request = requestGarment(clothing,male)
  const fitted = request ? use(request) : undefined
  const accessoryRequest = collectionBuffer('gear-accessories',[ears,glasses,tail,wings && wings+'_l'])
  const accessories = accessoryRequest ? use(accessoryRequest) : undefined
  const body = useMemo(() => fitPerusasu(base,head,face,male,appearance?.color,
    {clothing,wings,glasses,ears,tail},packed,style,hair,fitted,accessories),
    [base,head,face,male,appearance?.color,clothing,wings,glasses,ears,tail,packed,style,hair,fitted,accessories])
  const data = usePlayerWeaponModel(body,slot.draft.weapon)
  const mount = useRef<Group>(null)
  const sample = usePlayerBattleSampler(slot,reducedMotion,mount)
  return <group ref={mount}><GaussianActor name="Perusasu" data={data} position={slot.position} yaw={slot.yaw}
    scale={slot.scale * playerModelScale} sample={sample} /></group>
}
