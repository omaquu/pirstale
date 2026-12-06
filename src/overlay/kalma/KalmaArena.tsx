import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { GraveyardMist } from './GraveyardMist'
import { GraveyardTerrain } from './GraveyardTerrain'
import { KalmaActor } from './KalmaActor'
import { makeKalmaEffect, moveDuration, type KalmaSlot, type KalmaTrial } from './kalmaTrial'

export { kalmaMoves, type KalmaMove, type KalmaTrial } from './kalmaTrial'

function KalmaAttack({ trial, slots, reducedMotion }: {
  trial: KalmaTrial
  slots: readonly KalmaSlot[]
  reducedMotion: boolean
}) {
  // Capture the formation once for this attack so damage and loot updates cannot move its targets.
  const targets = useRef(slots).current
  const effect = useMemo(() => makeKalmaEffect(trial.move, targets, trial.targetIndex), [targets, trial.move, trial.targetIndex])
  useEffect(() => () => effect?.dispose(), [effect])
  useFrame(() => {
    if (!effect) return
    const age = performance.now() - trial.at
    effect.visible = age >= 0 && age < moveDuration[trial.move]
    if (effect.visible) effect.seek(age / 1000, 1, reducedMotion)
  })
  return effect ? <primitive object={effect} /> : null
}

export default function KalmaArena({ reducedMotion, trial, defeated = false, slots = [] }: {
  reducedMotion: boolean
  trial?: KalmaTrial
  defeated?: boolean
  slots?: readonly KalmaSlot[]
}) {
  return <>
    <GraveyardTerrain />
    <GraveyardMist trial={trial} reducedMotion={reducedMotion} />
    {!defeated && <KalmaActor trial={trial} reducedMotion={reducedMotion} />}
    {!defeated && trial && <KalmaAttack key={trial.at} trial={trial} slots={slots} reducedMotion={reducedMotion} />}
  </>
}
