import type { BossKind } from '../cards/card'

// Diagonal 3/4 battle arena layout matching user's Image 1 sketch:
// Camera sits at front-right-up (+6.8, +7.2, +8.4) looking toward (-0.25, 0.85, 0.20),
// so -Z maps to TOP-RIGHT (Boss) and +Z maps to BOTTOM-LEFT (Kortit).
export const CAMERA_POS: [number, number, number] = [7.2, 7.6, 8.8]
export const CAMERA_TARGET: [number, number, number] = [-0.15, 0.95, 0.18]

export const BOSS_POS: [number, number, number] = [0, 0.03, -2.30]
export const BOSS_YAW = 0.34 // Slight 3/4 turn toward camera so dragon skull/teeth read in profile

export function bossTargetPos(bossId: BossKind): [number, number, number] {
  return bossId === 'spider' ? [0, 1.18, -2.05] : bossId === 'ember' ? [0, 1.72, -1.95] : [0, 1.62, -1.85]
}

export function bossMouthPos(bossId: BossKind): [number, number, number] {
  // Exact world position of boss jaws standing ON TOP of their platform plinth!
  return bossId === 'spider' ? [0.18, 1.04, -1.68] : bossId === 'ember' ? [0.22, 1.76, -1.52] : [0.28, 1.86, -1.48]
}

export function spiderSpinneretPos(): [number, number, number] {
  // World position of Varjolukki's abdomen spinnerets when spun 180° to fire web toward heroes
  return [0.22, 1.30, -1.58]
}

export function cardScale(count: number) {
  if (count <= 1) return 0.56
  if (count === 2) return 0.54
  if (count === 3) return 0.52
  if (count === 4) return 0.51
  if (count === 5) return 0.50
  return Math.max(0.38, 2.45 / count)
}

export function cardTransform(index: number, count: number): {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: number
} {
  const safeCount = Math.max(1, count)
  const mid = (safeCount - 1) / 2
  const offset = index - mid
  const norm = safeCount > 1 ? offset / Math.max(1, mid) : 0
  const spacing = Math.min(0.95, 4.75 / safeCount)
  const x = offset * spacing
  const y = 0.036
  const z = 2.95 - Math.abs(norm) * 0.14
  return {
    position: [x, y, z],
    // Flat directly on the tabletop inside the glowing card slots (face normal +Y)
    rotation: [-Math.PI / 2, 0, 0],
    scale: cardScale(safeCount),
  }
}

export function actorTransform(index: number, count: number): {
  position: [number, number, number]
  yaw: number
  scale: number
} {
  const safeCount = Math.max(1, count)
  const mid = (safeCount - 1) / 2
  const offset = index - mid
  const norm = safeCount > 1 ? offset / Math.max(1, mid) : 0
  const spacing = Math.min(0.96, 4.10 / safeCount)
  const x = offset * spacing
  const y = 0.03
  const z = 0.74 - norm * norm * 0.10
  return {
    position: [x, y, z],
    // Face directly toward the Boss (-Z, top-right on screen) with slight formation convergence!
    yaw: Math.PI - 0.14 - norm * 0.12,
    // Authored directly at exact native arena scale (1.24u tall) — zero runtime shrinking or scaling!
    scale: 1.0,
  }
}
