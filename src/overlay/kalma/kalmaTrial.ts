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
  skullTargetIndex: number
  skullHitAt: number
}
export type KalmaSlot = { position: readonly [number, number, number] }
export const KALMA_ORIGIN = [0, .03, -2.30] as const
export const KALMA_SCALE = .62

export const moveDuration: Record<KalmaMove, number> = {
  intro: 4200,
  skulls: KALMA_SKULLS_MS,
  vortex: KALMA_VORTEX_MS,
  shield: KALMA_SHIELD_MS,
  scratch: KALMA_SCRATCH_MS,
}

export function makeKalmaEffect(move: KalmaMove, slots: readonly KalmaSlot[], targetIndex?: number) {
  const centerIndex = targetIndex ?? Math.floor(slots.length / 2)
  const [x, y, z] = slots[centerIndex]?.position ?? actorTransform(0, 1).position
  if (move === 'intro') return undefined
  if (move === 'skulls') {
    const livePositions = slots.map(({ position: [px, py, pz] }) => [px, py + .60, pz] as const)
    const nearby = livePositions.filter((_, index) => index !== centerIndex)
      .sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z))
    return new KalmaSkulls([[x, y + .60, z], ...nearby.slice(0, 2)], [-.88, 2.45, -1.90])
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
