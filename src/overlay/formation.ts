import type { BossKind } from '../cards/card'

export const BOSS_POS: [number, number, number] = [0, 0.04, -1.78]

export function bossTargetPos(bossId: BossKind): [number, number, number] {
  return bossId === 'spider' ? [0, 1.18, -1.52] : [0, 1.48, -1.38]
}

export function cardScale(count: number) {
  if (count <= 1) return 0.84
  if (count === 2) return 0.78
  if (count === 3) return 0.74
  if (count === 4) return 0.68
  if (count === 5) return 0.62
  return Math.max(0.45, 3.1 / count)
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
  const spacing = Math.min(1.42, 6.2 / safeCount)
  const x = offset * spacing
  const y = 0.50
  const z = 2.68 - Math.abs(norm) * 0.22
  return {
    position: [x, y, z],
    rotation: [-0.48, norm * -0.11, norm * -0.02],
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
  const spacing = Math.min(1.42, 6.2 / safeCount)
  const x = offset * spacing * 0.78
  const y = 0.02
  const z = 0.55 - norm * norm * 0.14
  return {
    position: [x, y, z],
    yaw: Math.PI - norm * 0.18,
    scale: safeCount <= 3 ? 0.96 : 0.84,
  }
}
