import { actorTransform, TABLE_SLOT_COUNT } from '../formation'
import { biteTiming, clips, sweepTiming, timing } from './cinematic.js'
import { buildScene } from './model.js'

export const IKI_ORIGIN = [0, 0.045, -3.2] as const
export const IKI_SCALE = 0.37
export const IKI_TARGET: [number, number, number] = [0, 1.55, -2.94]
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
  age: number, targetIndex?: number, effects?: IkiPoseEffects) {
  if (!move || age >= clips[move].duration) {
    model.animate(timing.duration + Math.max(0, age - (move ? clips[move].duration : 0)), pose, 0, effects, 'intro')
  } else {
    const target = targetIndex === undefined ? undefined
      : ikiTarget(targetIndex, move).map((value, i) => (value - IKI_ORIGIN[i]) / IKI_SCALE)
    model.animate(Math.max(0, age), pose, 0, effects, move, target)
  }
}

const areaHits: Partial<Record<IkiMove, IkiHit[]>> = {}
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
  if (areaHits[move]) return areaHits[move]!
  const rig = getIkiRig()
  const pose = new Float32Array(rig.jointCount * 16)
  const pending = new Set(crew.keys())
  const hits: IkiHit[] = []
  const start = move === 'dive' ? 2600 : sweepTiming.start * 1000
  const stop = move === 'dive' ? 4300 : sweepTiming.end * 1000 + 80
  for (let ms = start; ms <= stop; ms += 8) {
    const effects: IkiPoseEffects = {}
    sampleIkiPose(rig, pose, move, ms / 1000, undefined, effects)
    const [x, y, z] = ikiWorld(effects.head!)
    if (y < .27 || y > 1.05) continue
    for (const index of pending) {
      const position = crew[index]
      if (Math.hypot(x - position[0], z - position[2]) > (move === 'dive' ? .26 : .41)) continue
      hits.push({ index, ms, position })
      pending.delete(index)
    }
  }
  return areaHits[move] = hits
}
