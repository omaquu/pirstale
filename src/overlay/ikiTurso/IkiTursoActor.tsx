import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef, type RefObject } from 'react'
import type { Group } from 'three'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { GaussianActor } from '../GaussianActor'
import { beaconBearing, fallTiming } from './cinematic.js'
import { beaconReach } from './beaconOcclusion.js'
import { IkiReferenceEffects, IkiTreasure, selectCloud } from './IkiReferenceEffects'
import { useIkiShadowMesh } from './IkiShadowMesh'
import { IkiWaterEffects } from './IkiWaterEffects'
import { getIkiRig, IKI_ORIGIN, IKI_SCALE, sampleIkiPose, type IkiTrial } from './rig'

export { IkiTreasure } from './IkiReferenceEffects'

function MasonryFracture({ startedAt }: { startedAt: number }) {
  const rig = useMemo(getIkiRig, [])
  const data = useMemo(() => selectCloud(9), [])
  const pieces = useRef<Group>(null)
  const pose = useCallback((out: Float32Array) => {
    const age = Math.max(0, (performance.now() - startedAt) / 1000)
    rig.animate(Math.min(age, fallTiming.duration), out, 0, undefined, 'death')
  }, [rig, startedAt])
  useFrame(() => {
    if (pieces.current) pieces.current.visible = (performance.now() - startedAt) / 1000 >= fallTiming.fracture
  })
  return <>
    <group ref={pieces} visible={false}>
      <GaussianActor name="Murtuneen majakan kivipinnat" data={data} position={IKI_ORIGIN}
        scale={IKI_SCALE} sample={pose} sea />
    </group>
    <group position={IKI_ORIGIN} scale={IKI_SCALE}>
      <IkiReferenceEffects layer="fracture" startedAt={startedAt} />
    </group>
    <IkiTreasure startedAt={startedAt} />
  </>
}

export default function IkiTursoActor({ trial, reducedMotion, defeatedAt, beam }: {
  trial?: IkiTrial; reducedMotion: boolean; defeatedAt?: number; beam: RefObject<number>
}) {
  const rig = useMemo(getIkiRig, [])
  const data = useMemo(() => selectCloud(0), [])
  const roof = useMemo(() => selectCloud(14), [])
  const shadow = useIkiShadowMesh()
  const dead = defeatedAt !== undefined && Number.isFinite(defeatedAt)
  const sample = useCallback((pose: Float32Array, time: number) => {
    if (dead) {
      const age = Math.max(0, (performance.now() - defeatedAt) / 1000)
      rig.animate(Math.min(age, fallTiming.duration), pose, 0, undefined, 'death')
    } else {
      const age = trial ? (performance.now() - trial.at) / 1000 : reducedMotion ? 0 : time
      sampleIkiPose(rig, pose, trial?.move, age, trial?.targetIndex)
    }
  }, [rig, trial, reducedMotion, dead, defeatedAt])
  const sampleBody = (pose: Float32Array, time: number) => {
    sample(pose,time)
    shadow.update(pose)
    beam.current=beaconReach(pose,rig.shadowBody,rig.shadowHead,beaconBearing(reducedMotion?0:time))
  }
  return <>
    <ArenaArtLayer kind="boss" renderOrder={4} solidSurface>
      {shadow.skin}
      <GaussianActor name="Majakan umpinainen kuparikatto" data={roof} position={IKI_ORIGIN}
        scale={IKI_SCALE} sample={sample} sea solidSurface />
      <GaussianActor name="Iki-Turso ja majakka" data={data} position={IKI_ORIGIN}
        scale={IKI_SCALE} sample={sampleBody} sea />
    </ArenaArtLayer>
    {shadow.element}
    <group position={IKI_ORIGIN} scale={IKI_SCALE}>
      <IkiReferenceEffects layer="weather" startedAt={defeatedAt} reducedMotion={reducedMotion} beam={beam} />
    </group>
    {dead && <MasonryFracture startedAt={defeatedAt} />}
    {!dead && trial && <IkiWaterEffects trial={trial} />}
  </>
}
