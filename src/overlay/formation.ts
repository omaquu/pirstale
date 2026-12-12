import type { BossKind } from '../cards/card'
import { IKI_TOWER_Z } from './ikiTurso/placement.js'

export const CAMERA_POS: [number, number, number] = [7.2, 7.6, 8.8]
export const CAMERA_TARGET: [number, number, number] = [-0.15, 0.95, 0.18]

export const BOSS_POS: [number, number, number] = [0, 0.03, -2.30]
export const BOSS_YAW = 0.34

export const TABLE_SLOT_COUNT = 12
export const CARD_SLOT_SCALE = 0.365

export function bossTargetPos(bossId: BossKind): [number, number, number] {
  if (bossId === 'iki-turso') return [0, 1.55, IKI_TOWER_Z + .26]
  if (bossId === 'spider') return [0, 1.18, -2.05]
  if (bossId === 'kitt') return [0, 0.52, -1.58]
  if (bossId === 'sandworm') return [0, 1.35, -1.72]
  if (bossId === 'gunslinger') return [0, 1.48, -1.78]
  if (bossId === 'lilith') return [0, 1.56, -1.78]
  if (bossId === 'godzilla') return [0, 1.65, -1.92]
  if (bossId === 'muumipappa') return [0, 1.45, -1.78]
  if (bossId === 'wow-player') return [0, 1.38, -1.72]
  if (bossId === 'minotaur') return [0, 1.75, -1.97]
  if (bossId === 'mimic') return [0, 1.15, -1.45]
  if (bossId === 'jackpot') return [0, 1.05, -1.45]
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

export function bossHandPos(bossId: BossKind, arm: 'left' | 'right' | 'both' = 'right'): [number, number, number] {
  const side = arm === 'left' ? -1 : 1
  if (bossId === 'ember') return [side * 0.96, 2.25, -1.78]
  if (bossId === 'warden') return [side * 0.92, 2.18, -1.75]
  if (bossId === 'angler') return [0.14, 1.82, -1.42]
  if (bossId === 'wasp') return [side * 0.45, 1.38, -1.55]
  return [side * 0.65, 1.12, -1.65]
}

export function spiderSpinneretPos(): [number, number, number] {
  return [0.22, 1.30, -1.58]
}

/**
 * Exact angle for each of the 12 fixed tabletop slots spanning lamp-to-lamp around the curved oval front rim!
 * Left lamp sits at ~-104 deg, right lamp sits at ~+104 deg -> 12 slots span cleanly -82 deg .. +82 deg.
 */
export function tableSlotAngle(slotIndex: number): number {
  const clamped = Math.max(0, Math.min(TABLE_SLOT_COUNT - 1, slotIndex))
  const t = (clamped / (TABLE_SLOT_COUNT - 1)) * 2 - 1 // -1 .. +1
  return t * 1.43
}

/**
 * Exact 3D position, tabletop rotation & scale for a fixed tabletop card slot pad (0..11).
 * Both RitualTable pads AND HologramCard cards use this exact transform so every card sits 100% inside its slot!
 */
export function tableSlotTransform(slotIndex: number): {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: number
} {
  const theta = tableSlotAngle(slotIndex)
  const rx = 2.94
  const rz = 3.36
  const x = Math.sin(theta) * rx
  const z = 0.04 + Math.cos(theta) * rz
  const y = 0.036
  return {
    position: [x, y, z],
    rotation: [-Math.PI / 2, 0, theta],
    scale: CARD_SLOT_SCALE,
  }
}

export function slotIndexFor(index: number, count: number): number {
  const safeCount = Math.max(1, Math.min(TABLE_SLOT_COUNT, count))
  const start = Math.floor((TABLE_SLOT_COUNT - safeCount) / 2)
  return Math.max(0, Math.min(TABLE_SLOT_COUNT - 1, start + index))
}

export function cardScale(_count: number) {
  return CARD_SLOT_SCALE
}

export function cardTransform(index: number, count: number): {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: number
} {
  return tableSlotTransform(slotIndexFor(index, count))
}

export function actorTransform(index: number, count: number): {
  position: [number, number, number]
  yaw: number
  scale: number
} {
  const theta = tableSlotAngle(slotIndexFor(index, count))
  // Matching inner semicircle arc so every hero stands directly behind/in front of their exact card slot facing the Boss!
  const rx = count <= 5 ? 1.86 : 2.14
  const rz = count <= 5 ? 1.62 : 1.92
  const x = Math.sin(theta) * rx
  const z = -0.32 + Math.cos(theta) * rz
  const y = 0.03
  const dx = BOSS_POS[0] - x
  const dz = BOSS_POS[2] - z
  const yaw = Math.atan2(dx, dz)
  return {
    position: [x, y, z],
    yaw,
    scale: count <= 6 ? 1.0 : 0.92,
  }
}
