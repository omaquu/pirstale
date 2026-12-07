import { use, useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { FileLoader } from 'three'
import { GaussianActor } from './GaussianActor'
import type { ActorSlot } from './InkActors'
import { hasPlayerBase, visiblePlayerFace } from './playerBaseAvailable'
import { fitPerusasu, readPlayerScan } from './perusasuFit'
import { usePlayerBattleSampler, usePlayerWeaponModel } from './PlayerWeapon'
import { playerModelScale } from './playerBattlePose.js'
import { raidSplatUrl } from './playerWeaponParts'

export function usesPlayerGaussian(slot: ActorSlot) {
  return hasPlayerBase && (slot.draft.appearance?.body?.startsWith('perusasu') || (!slot.draft.appearance && slot.draft.hero?.name === 'Selia'))
}

export function PlayerGaussian({ slot, reducedMotion }: { slot: ActorSlot; reducedMotion: boolean }) {
  const appearance = slot.draft.appearance
  const male = appearance?.body === 'perusasu-m'
  const face = visiblePlayerFace(appearance)
  const baseRequest = readPlayerScan('original'), headRequest = readPlayerScan(face)
  const base = use(baseRequest), head = use(headRequest)
  const packed = useLoader(FileLoader, raidSplatUrl, loader => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const { clothing, wings, glasses, ears, tail } = slot.draft.parts
  const body = useMemo(() => fitPerusasu(base,head,face,male,appearance?.color,
    {clothing,wings,glasses,ears,tail},packed),
    [base,head,face,male,appearance?.color,clothing,wings,glasses,ears,tail,packed])
  const data = usePlayerWeaponModel(body,slot.draft.weapon)
  const sample = usePlayerBattleSampler(slot,reducedMotion)
  return <GaussianActor name="Perusasu" data={data} position={slot.position} yaw={slot.yaw}
    scale={slot.scale * playerModelScale} sample={sample} />
}
