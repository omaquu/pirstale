import type { BossKind } from '../cards/card'

export const CAMERA_POS: [number, number, number] = [7.2, 7.6, 8.8]
export const CAMERA_TARGET: [number, number, number] = [-0.15, 0.95, 0.18]

export const BOSS_POS: [number, number, number] = [0, 0.03, -2.30]
export const BOSS_YAW = 0.34

export function bossTargetPos(bossId: BossKind): [number, number, number] {
  if (bossId === 'spider') return [0, 1.18, -2.05]
  if (bossId === 'ember') return [0, 1.72, -1.95]
  if (bossId === 'angler') return [0, 1.38, -1.98]
  if (bossId === 'wasp') return [0, 1.68, -1.92]
  return [0, 1.62, -1.85]
}

export function bossMouthPos(bossId: BossKind): [number, number, number] {
  if (bossId === 'spider') return [0.18, 1.04, -1.68]
  if (bossId === 'ember') return [0.22, 1.76, -1.52]
  if (bossId === 'angler') return [0.16, 1.32, -1.48]
  if (bossId === 'wasp') return [0.14, 1.48, -1.52]
  return [0.28, 1.86, -1.48]
}

export function spiderSpinneretPos(): [number, number, number] {
  return [0.22, 1.30, -1.58]
}

export function cardScale(count: number) {
  if (count <= 1) return 0.56
  if (count <= 3) return 0.52
  if (count <= 5) return 0.49
  if (count <= 7) return 0.43
  return 0.37
}

/**
 * Curved semicircle / horseshoe arc around the circular tabletop rim (supports 1..10 cards cleanly!).
 * Angle 0 = front-center (+Z), negative = left arc, positive = right arc.
 */
function arcAngle(index: number, count: number) {
  const safeCount = Math.max(1, count)
  if (safeCount === 1) return 0
  // Center the curved semicircle slightly toward the isometric camera (+0.26 rad) so all 10 cards spread evenly across the foreground rim!
  const centerBias = safeCount <= 3 ? 0 : safeCount <= 5 ? 0.14 : 0.28
  const maxHalfSpan = safeCount <= 5 ? (safeCount - 1) * 0.21 : Math.min(1.28, 0.88 + (safeCount - 5) * 0.08)
  const t = (index / (safeCount - 1)) * 2 - 1 // -1 .. +1
  return centerBias + t * maxHalfSpan
}

export function cardTransform(index: number, count: number): {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: number
} {
  const theta = arcAngle(index, count)
  // Oval table outer arc matching tableWidth (0.86) x tableLength (1.08)
  const rx = 2.95
  const rz = 3.35
  const x = Math.sin(theta) * rx
  const z = 0.05 + Math.cos(theta) * rz
  const y = 0.036
  return {
    position: [x, y, z],
    // Flat on the tabletop, rotated tangent to the horseshoe rim!
    rotation: [-Math.PI / 2, 0, theta],
    scale: cardScale(count),
  }
}

export function actorTransform(index: number, count: number): {
  position: [number, number, number]
  yaw: number
  scale: number
} {
  const theta = arcAngle(index, count)
  // Matching inner semicircle arc so all 1..10 heroes face the Boss with clear sightlines!
  const rx = count <= 5 ? 1.85 : 2.15
  const rz = count <= 5 ? 1.55 : 1.88
  const x = Math.sin(theta) * rx
  const z = -0.35 + Math.cos(theta) * rz
  const y = 0.03
  // Face directly toward BOSS_POS!
  const dx = BOSS_POS[0] - x
  const dz = BOSS_POS[2] - z
  const yaw = Math.atan2(dx, dz)
  return {
    position: [x, y, z],
    yaw,
    scale: count <= 6 ? 1.0 : 0.92,
  }
}
