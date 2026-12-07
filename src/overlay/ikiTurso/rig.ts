import { ikiTursoCombat } from '../../cards/ikiTursoCombat.mjs'
import { actorTransform, TABLE_SLOT_COUNT } from '../formation'
import { biteTiming, clips, timing } from './cinematic.js'
import { buildScene } from './model.js'
import { IKI_SCALE, IKI_TOWER_Z } from './placement.js'

export const IKI_ORIGIN = [0, 0.045, IKI_TOWER_Z] as const
export { IKI_SCALE }
export const IKI_TARGET: [number, number, number] = [0, 1.55, IKI_TOWER_Z + .26]
export const SEA_DECK = 0.087

export const ikiMoves = [
  ['dive', 'Sukellus ja paluu'],
  ['sweep', 'Pääpyyhkäisy 180°'],
  ['attack', 'Vesihyökkäys'],
  ['bite', 'Puremaisku'],
  ['intro', 'Nousu vedestä'],
] as const
export type IkiMove = typeof ikiMoves[number][0]
export type IkiTrial = { move: IkiMove; at: number; targetIndex?: number }
export type IkiPoseEffects = { head?: number[]; mouth?: number[]; jet?: number[]; sweepTip?: number[] }
export const IKI_JET_TRAVEL = .40

export function ikiTarget(index: number, move: IkiMove): [number, number, number] {
  const [x, y, z] = seaActorTransform(index).position
  return [x, y + (move === 'bite' ? .56 : .62), z]
}

export function ikiWorld(point: number[]): [number, number, number] {
  return [IKI_ORIGIN[0] + point[0] * IKI_SCALE, IKI_ORIGIN[1] + point[1] * IKI_SCALE,
    IKI_ORIGIN[2] + point[2] * IKI_SCALE]
}
export type IkiHit = { index: number; ms: number; position: [number, number, number] }

export function seaActorTransform(index: number) {
  const { position: [x, , z], scale } = actorTransform(index, TABLE_SLOT_COUNT)
  return {
    position: [x, SEA_DECK, z] as [number, number, number],
    yaw: Math.atan2(-x, IKI_ORIGIN[2] - z),
    scale: scale * .76,
  }
}

export function seaHeave(x: number, z: number, t: number) {
  return .014 * Math.sin(x * 1.5 + z * 1.1 - t * 1.7)
}

const crew = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => seaActorTransform(index).position)
let model: ReturnType<typeof buildScene> | undefined

export function getIkiRig() {
  return model ??= buildScene(crew.map(([x, y, z]) => [
    x / IKI_SCALE, (y + .56 - IKI_ORIGIN[1]) / IKI_SCALE, (z - IKI_ORIGIN[2]) / IKI_SCALE,
  ]))
}

export function sampleIkiPose(model: ReturnType<typeof buildScene>, pose: Float32Array, move: IkiMove | undefined,
  age: number, targetIndex?: number, effects?: IkiPoseEffects, effectsOnly = false) {
  if (!move || age >= clips[move].duration) {
    model.animate(timing.duration + Math.max(0, age - (move ? clips[move].duration : 0)), pose, 0, effects, 'intro', undefined, effectsOnly)
  } else {
    const target = targetIndex === undefined ? undefined
      : ikiTarget(targetIndex, move).map((value, i) => (value - IKI_ORIGIN[i]) / IKI_SCALE)
    model.animate(Math.max(0, age), pose, 0, effects, move, target, effectsOnly)
  }
}

export type WaterContact = { at: number; x: number; z: number; strength: number }
const introBreach = ikiWorld([-2.02,-.18,1.59])
export const introWaterContact: WaterContact = { at: 1.31, x: introBreach[0], z: introBreach[2], strength: 1.55 }
let diveWaterContacts: WaterContact[] | undefined

/** Find the four mean-waterline crossings on the same spline used to draw the head. */
export function ikiDiveWaterContacts() {
  if (diveWaterContacts) return diveWaterContacts
  const rig = getIkiRig()
  const sample: IkiPoseEffects = {}
  const headAt = (at: number) => {
    rig.animate(at, undefined, 0, sample, 'dive')
    return ikiWorld(sample.head!)
  }
  diveWaterContacts = [[2.3, 3.9, 1.4], [4.9, 6.4, 1.65], [8.45, 9.2, 1.32], [10.1, 11, 1.10]]
    .map(([start, end, strength]) => {
      const wasAbove = headAt(start)[1] > -.10
      for (let i = 0; i < 10; i++) {
        const mid = (start + end) / 2
        if ((headAt(mid)[1] > -.10) === wasAbove) start = mid
        else end = mid
      }
      const at = (start + end) / 2
      const [x, , z] = headAt(at)
      return { at, x, z, strength }
    })
  return diveWaterContacts
}

export function ikiDiveHits() {
  return ikiHits('dive')
}

export function ikiHits(move: IkiMove, targetIndex?: number): IkiHit[] {
  if (move === 'bite' || move === 'attack') {
    if (targetIndex === undefined) return []
    const time = move === 'bite' ? biteTiming.contact : clips.attack.jet.start + IKI_JET_TRAVEL
    return [{ index: targetIndex, ms: Math.round(time * 1000), position: crew[targetIndex] }]
  }
  if (move === 'intro') return []
  return ikiTursoCombat[move].impact.map((ms, index) => ({ index, ms, position: crew[index] }))
}
