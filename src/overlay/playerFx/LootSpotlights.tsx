import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type { ActorSlot } from '../InkActors'
import { bindActors, drawDefense } from './actors'
import { StrokeLayer } from './StrokeLayer'
import { drawSpotlight } from './victory'

export function LootSpotlights({ actors, reducedMotion }: { actors: ActorSlot[]; reducedMotion: boolean }) {
  const scene = useThree(state => state.scene)
  useLayoutEffect(() => bindActors(scene, actors), [scene, actors])
  if (!actors.some(s => s.draft.hero?.skill === 'aura' || s.lootWon || Number.isFinite(s.goldAt) || Number.isFinite(s.guardAt) || Number.isFinite(s.dodgeAt))) return null
  return <StrokeLayer name="Player defense and loot" triangles={12*300} order={8} draw={(b,now) => {
    for (const slot of actors) {
      drawDefense(b,slot,now,reducedMotion)
      drawSpotlight(b,slot,now,reducedMotion)
    }
  }} />
}
