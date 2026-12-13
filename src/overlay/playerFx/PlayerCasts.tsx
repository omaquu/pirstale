import { useLayoutEffect, useMemo } from 'react'
import { Vector3 } from 'three'
import type { PatchFxSpec } from '../../cards/skillEffects'
import { playerSocket } from '../playerSockets'
import { lifetime, playerSpell } from './catalog'
import { drawSpell } from './cast'
import { shotTime } from './actors'
import { StrokeLayer } from './StrokeLayer'

const capacity = 12

// Keep launch points by event, not by player: the second hit may be in flight
// before the previous entry ages out of the replay list.
export function PlayerCasts({ effects, reducedMotion }: { effects: PatchFxSpec[]; reducedMotion: boolean }) {
  const active = useMemo(() => new Map<string, { started: number; synced?: boolean; launch?: Vector3 }>(), [])
  useLayoutEffect(() => {
    for (const id of active.keys()) if (!effects.some(fx => fx.id === id)) active.delete(id)
    for (const fx of effects) {
      if (!active.has(fx.id) && playerSpell(fx)) active.set(fx.id, { started: performance.now() })
    }
  }, [active, effects])
  return <StrokeLayer name="Player casts" triangles={capacity*320} draw={(b, now, scene) => {
    for (let i=Math.max(0,effects.length-capacity);i<effects.length;i++) {
      const fx=effects[i], state=active.get(fx.id)
      if (!state) continue
      const spell=playerSpell(fx)
      if (!spell) continue
      if (!state.synced) {
        state.started=shotTime(scene,fx) ?? state.started
        state.synced=true
      }
      const t=(now-(fx.startedAt ?? state.started))*(fx.speed ?? 1)/(1000*lifetime(spell,fx))
      if (t<0 || t>=1) continue
      let from: Vector3 | undefined
      if (fx.from && fx.to) {
        const socket=fx.sourceSlot ? playerSocket(scene,fx.sourceSlot) : undefined
        if (socket?.releaseReady && !fx.beam) state.launch ??= socket.release.clone()
        from=state.launch ?? socket?.muzzle ?? b.point(...fx.from)
      }
      const target=fx.to ?? fx.position
      if (!target) continue
      b.opacity=reducedMotion ? .83 : Math.min(1,t*17,(1-t)*(from ? 12 : 3.8))
      drawSpell(b,spell,fx.palette ?? 'arcane',reducedMotion ? .52 : t,b.point(...target),from,fx.size==='large' ? 1.24 : 1)
    }
  }} />
}
