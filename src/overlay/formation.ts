import type { BossKind } from '../cards/card'

// Diagonal 3/4 battle arena layout matching user's Image 1 sketch:
// Camera sits at front-right-up (+6.8, +7.2, +8.4) looking toward (-0.25, 0.85, 0.20),
// so -Z maps to TOP-RIGHT (Boss) and +Z maps to BOTTOM-LEFT (Kortit).
export const CAMERA_POS: [number, number, number] = [6.8, 7.2, 8.4]
export const CAMERA_TARGET: [number, number, number] = [-0.25, 0.82, 0.25]

export const BOSS_POS: [number, number, number] = [0, 0.04, -2.55]
export const BOSS_YAW = 0.34 // Slight 3/4 turn toward camera so dragon skull/teeth read in profile

export function bossTargetPos(bossId: BossKind): [number, number, number] {
  return bossId === 'spider' ? [0, 1.15, -2.25] : [0, 1.48, -2.05]
}

export function cardScale(count: number) {
  if (count <= 1) return 0.76
  if (count === 2) return 0.70
  if (count === 3) return 0.64
  if (count === 4) return 0.57
  if (count === 5) return 0.52
  return Math.max(0.40, 2.6 / count)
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
  const spacing = Math.min(1.42, 5.75 / safeCount)
  const x = offset * spacing
  const y = 0.52
  const z = 3.22 - Math.abs(norm) * 0.14
  return {
    position: [x, y, z],
    // Applied with rotation.order = 'YXZ': turn toward 3/4 camera (+Y), then lean back (-X)
    rotation: [-0.46, 0.64 - norm * 0.05, 0],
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
  const spacing = Math.min(1.12, 4.55 / safeCount)
  const x = offset * spacing
  const y = 0.03
  const z = 0.76 - norm * norm * 0.12
  return {
    position: [x, y, z],
    yaw: Math.PI - norm * 0.14,
    scale: safeCount <= 2 ? 0.66 : 0.55,
  }
}
