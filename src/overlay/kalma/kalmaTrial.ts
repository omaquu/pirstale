import { castSkulls } from '../../cards/kalmaOrbits.mjs'
import { castingPalmAt } from './kalma.js'
import { actorTransform } from '../formation'
import { KALMA_SHIELD_MS, KalmaShield } from './effects/shield'
import { KALMA_SKULLS_MS, KalmaSkulls } from './effects/skulls'
import { KALMA_SCRATCH_MS, KalmaScratch } from './effects/scratch'
import { KALMA_VORTEX_MS, KalmaVortex } from './effects/vortex'

export const kalmaMoves = [
  ['intro', 'Paluun usva'],
  ['skulls', 'Kiertävät pääkallot'],
  ['vortex', 'Luupyörremyrsky'],
  ['shield', 'Kilpiluusto'],
  ['scratch', 'Luurangon raapaisu'],
] as const

export type KalmaMove = typeof kalmaMoves[number][0]
export type KalmaTrial = { move: KalmaMove; at: number; targetIndex?: number }
export type KalmaCombat = {
  shieldHp: number
  shieldMaxHp: number
  shieldAt: number
  skullsAt: number
  skullTargetIndices: number[]
  skullHitAt: number
}
export type KalmaSlot = { fallen?: boolean; position: readonly [number, number, number] }
export const KALMA_ORIGIN = [0, .03, -2.30] as const
export const KALMA_SCALE = .62

export function skullCastOrigin(time: number): [number, number, number] {
  const [x,y,z] = castingPalmAt(time)
  return [x*KALMA_SCALE+KALMA_ORIGIN[0], y*KALMA_SCALE+KALMA_ORIGIN[1], z*KALMA_SCALE+KALMA_ORIGIN[2]]
}

export const moveDuration: Record<KalmaMove, number> = {
  intro: 4200,
  skulls: KALMA_SKULLS_MS,
  vortex: KALMA_VORTEX_MS,
  shield: KALMA_SHIELD_MS,
  scratch: KALMA_SCRATCH_MS,
}

export function makeKalmaEffect(move: KalmaMove, slots: readonly KalmaSlot[], targetIndex?: number) {
  const centerIndex = targetIndex ?? Math.floor(slots.length / 2)
  const [x, , z] = slots[centerIndex]?.position ?? actorTransform(0, 1).position
  if (move === 'intro') return undefined
  if (move === 'skulls') {
    const livePositions = slots.map(({ position: [px, py, pz] }) => [px, py + .60, pz] as const)
    const indices = slots.flatMap((slot, index) => slot.fallen ? [] : [index])
    return new KalmaSkulls(castSkulls(indices, centerIndex).map(i => livePositions[i]), skullCastOrigin)
  }
  if (move === 'vortex') {
    const effect = new KalmaVortex()
    effect.position.set(x, .015, z)
    effect.scale.setScalar(.81)
    return effect
  }
  if (move === 'shield') {
    const effect = new KalmaShield()
    effect.position.set(0, .015, -1.23)
    effect.scale.setScalar(.61)
    return effect
  }
  const effect = new KalmaScratch()
  const size = .64
  effect.position.set(x, .015, z - size)
  effect.scale.setScalar(size)
  return effect
}
