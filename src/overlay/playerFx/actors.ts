import type { Scene } from 'three'
import { releaseMs } from '../playerBattlePose.js'
import type { ActorSlot } from '../InkActors'
import type { PatchFxSpec } from '../../cards/skillEffects'
import type { Brush } from './Brush'

// The actor and FX branches are siblings. Scope the lookup to their R3F scene,
// exactly like weapon sockets, so the workshop cannot affect raid playback.
const occupants = new WeakMap<Scene, ActorSlot[]>()
export function bindActors(scene: Scene, actors: ActorSlot[]) {
  occupants.set(scene, actors)
  return () => { if (occupants.get(scene) === actors) occupants.delete(scene) }
}

export function shotTime(scene: Scene, fx: PatchFxSpec) {
  if (!fx.sourceSlot || !fx.id.endsWith('-atk')) return
  const at = occupants.get(scene)?.find(s => s.id === fx.sourceSlot)?.attackAt
  if (at !== undefined && Number.isFinite(at)) return at + releaseMs
}

// The existing loot callback also emits a generic additive explosion. Only
// suppress it during a confirmed payout, never for a boss's gold counter.
export function coveredBySpotlight(scene: Scene, fx: PatchFxSpec) {
  if (!fx.id.startsWith('fx-') || fx.size !== 'medium') return false
  if (!(fx.effect === 'explosions/small-explosion' && fx.palette === 'gold') &&
      !(fx.effect === 'holy/heal' && fx.palette === 'arcane')) return false
  return !!occupants.get(scene)?.some(s => s.lootWon && !s.fallen)
}

export function drawDefense(b: Brush, slot: ActorSlot, now: number, reduced: boolean) {
  if (slot.fallen) return
  // Aamukehä grants permanent defense; it is not an on-hit proc.
  if (slot.draft?.hero?.skill === 'aura' && !Number.isFinite(slot.cheerAt)) {
    const p = b.point(...slot.position)
    p.y += .085*slot.scale
    const a = reduced ? 0 : now*.0013
    for (let i=0;i<3;i++) {
      const angle = a+i*2*Math.PI/3
      b.ring(p,.31*slot.scale,.025*slot.scale,0xffd871,.79,angle,1.7)
      b.star(b.offset(p,.30*slot.scale*Math.cos(angle),.018,.30*slot.scale*Math.sin(angle)),.052*slot.scale,0xfff6cf,.92)
    }
  }
  const dodge = slot.dodgeAt ?? -Infinity, block = slot.guardAt ?? -Infinity
  const age = now-Math.max(dodge,block)
  if (age<0 || age>=650) return
  const t = reduced ? .46 : age/650
  const p = b.point(...slot.position)
  p.y += .61*slot.scale
  b.opacity = Math.min(1, t*9, (1-t)*2)
  if (dodge>block) {
    for (let i=0;i<3;i++) {
      const x = t*.61-.22-i*.05
      b.stroke(b.screen(p,x,.14*i-.11), b.screen(p,x-.39,.14*i-.15),.023,0,0xafffff,.91)
    }
  } else {
    const r = .23+.09*t
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3, a2=(i+1)*Math.PI/3
      const start=b.screen(p,Math.sin(a)*r,Math.cos(a)*r)
      const end=b.screen(p,Math.sin(a2)*r,Math.cos(a2)*r)
      b.stroke(start,end,.019,.019,0xffd75a)
      b.triangle(start,end,p,0xffdf8f,.3,0xffbc47,0)
    }
  }
  b.opacity=1
}