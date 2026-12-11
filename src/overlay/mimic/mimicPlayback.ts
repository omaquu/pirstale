// Mimic playback: the disguise round reuses the Onnenpotti turns; after the reveal the arena,
// effects and camera read the Mimic's moves from this show, built from the server timeline.
import { JACKPOT_BASE_Z, JACKPOT_MACHINE_SCALE } from '../../cards/jackpotRaid.mjs'
import { mimicCombat, mimicDeath } from '../../cards/mimicCombat.mjs'
import { cue } from '../jackpot/jackpotPlayback'

export type MimicMove = 'reveal' | 'mirror' | 'tongue_lash' | 'chomp' | 'coin_spit' | 'reel_storm' | 'steal'

export type MimicAction = {
  move: MimicMove
  /** performance.now() time the move starts. */
  at: number
  targetIds: string[]
  /** Hero whose buff the Mimic stole (steal only). */
  fromId?: string
}

export type MimicShow = {
  revealAt?: number
  actions: MimicAction[]
  deathAt?: number
}

const S = JACKPOT_MACHINE_SCALE
/** World point between the jaws, where shards, coins and the tongue leave the Mimic. */
export const MIMIC_MOUTH: [number, number, number] = [0, 1.18 * S, JACKPOT_BASE_Z + 0.5 * S]
/** After death the Mimic itself is the chest: its rewards leave from between the open jaws. */
export const mimicLootOrigin: [number, number, number] = [0, 1.05 * S, JACKPOT_BASE_Z + 0.45 * S]
/** Height the legs lift the body after the reveal (world units, before scale). */
export const MIMIC_LIFT = 0.22

export const durationOf = (move: MimicMove) => (mimicCombat[move]?.durationMs ?? 3000) / 1000
export const impactOf = (move: MimicMove) => (mimicCombat[move]?.impactMs ?? 1000) / 1000

/** The move playing now, with its age in seconds. */
export function currentAction(show: MimicShow | undefined, now: number) {
  if (!show) return undefined
  let found: { action: MimicAction; age: number } | undefined
  for (const action of show.actions) {
    const age = (now - action.at) / 1000
    if (age >= 0 && age < durationOf(action.move) + 0.2) found = { action, age }
  }
  return found
}

export function revealAge(show: MimicShow | undefined, now: number) {
  return show?.revealAt === undefined ? -Infinity : (now - show.revealAt) / 1000
}

export function deathAge(show: MimicShow | undefined, now: number) {
  return show?.deathAt === undefined ? -Infinity : (now - show.deathAt) / 1000
}

/** 0 before the reveal, 1 once the teeth, eyes, tongue and legs are out. */
export function revealed(show: MimicShow | undefined, now: number) {
  return cue(revealAge(show, now), 1.6, 2.6)
}

export { mimicDeath }

export type MimicPose = {
  /** Lid opening, 0 closed .. 1 wide (about 55°). */
  open: number
  appear: number
  legs: number
  lift: number
  yaw: number
  /** World-space lunge offset on the felt. */
  dx: number
  dz: number
  tongue: number
  tonguePitch: number
  tongueYaw: number
  rage: number
  swell: number
  shake: number
  sink: number
  tilt: number
  sad: number
  /** Reel spin speed boost (reel storm). */
  reelSpin: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const pulse = (t: number, a: number, b: number, c: number, d: number) => cue(t, a, b) * (1 - cue(t, c, d))

export function mimicPose(show: MimicShow | undefined, now: number, seatOf: (id: string) => [number, number, number] | undefined): MimicPose {
  const pose: MimicPose = { open: 0, appear: 0, legs: 0, lift: 0, yaw: 0, dx: 0, dz: 0, tongue: 1, tonguePitch: 0, tongueYaw: 0, rage: 0, swell: 0, shake: 0, sink: 0, tilt: 0, sad: 0, reelSpin: 0 }
  if (!show) return pose
  const t = now / 1000
  const r = revealAge(show, now)
  if (r < 0) return pose

  // Reveal: rattle, cracks, legs, the jaws fling open with a roar, then it settles into a grin.
  pose.shake = r < 2.4 ? cue(r, 0, 1.4) * (0.4 + 0.6 * Math.abs(Math.sin(r * 7))) : 1 - cue(r, 3.3, 5.6) * 0.92
  const crack = r < 1.6 ? cue(r, 0.8, 1.0) * Math.max(0, Math.sin(r * 18)) * 0.18 : 0
  const fling = cue(r, 2.2, 2.75)
  const settle = cue(r, 5.4, 6.3)
  pose.appear = cue(r, 2.15, 2.5)
  pose.legs = cue(r, 1.5, 2.3)
  pose.lift = MIMIC_LIFT * pose.legs
  pose.rage = cue(r, 2.2, 2.6) * (1 - 0.55 * settle)
  const roarWag = r > 3.3 && r < 5.6 ? Math.sin((r - 3.3) * 9) * 0.05 : 0
  pose.open = Math.max(crack, fling * (1 - settle * 0.62)) + roarWag
  pose.tongue = 1 + cue(r, 2.8, 3.3) * 0.7 * (1 - settle)
  pose.tonguePitch = -0.25 * cue(r, 2.8, 3.3) * (1 - settle)
  pose.tongueYaw = r > 3.3 && r < 5.6 ? Math.sin(r * 6) * 0.35 : 0
  if (r > 6.3) {
    // Idle: a slow hungry breath with the jaws ajar.
    pose.open = 0.36 + 0.08 * Math.sin(t * 2.1)
    pose.tongueYaw = Math.sin(t * 1.3) * 0.12
    pose.shake = 0
  }

  const current = currentAction(show, now)
  if (current) {
    const { action, age } = current
    const hit = impactOf(action.move)
    const targets = action.targetIds.map(seatOf).filter(Boolean) as [number, number, number][]
    const aim = targets.length
      ? targets.reduce((acc, p) => [acc[0] + p[0] / targets.length, 0, acc[2] + p[2] / targets.length], [0, 0, 0])
      : [0, 0, 2]
    const aimYaw = Math.atan2(aim[0], aim[2] - JACKPOT_BASE_Z)
    const turn = pulse(age, 0.1, 0.5, durationOf(action.move) - 0.7, durationOf(action.move) - 0.1)
    if (action.move === 'tongue_lash') {
      pose.yaw = aimYaw * turn
      pose.open = Math.max(pose.open, 0.75 * pulse(age, 0.3, 0.7, hit + 0.5, hit + 0.9))
      // The tongue root sits 0.22 behind the body centre; reach the target's chest.
      const dist = Math.hypot(aim[0], aim[2] - JACKPOT_BASE_Z) + 0.22 * S
      const reach = Math.max(1, dist / (0.62 * S))
      const shoot = age < hit ? cue(age, hit - 0.35, hit) : 1 - cue(age, hit + 0.15, hit + 0.75)
      pose.tongue = 1 + (reach - 1) * shoot
      pose.tonguePitch = Math.atan2((MIMIC_LIFT + 0.97) * S - 0.7, dist) * shoot
    } else if (action.move === 'chomp') {
      pose.yaw = aimYaw * turn
      const lunge = pulse(age, hit - 0.5, hit - 0.05, hit + 0.4, hit + 1.1)
      pose.dx = Math.sin(aimYaw) * 0.9 * lunge
      pose.dz = Math.cos(aimYaw) * 0.9 * lunge
      pose.open = age < hit ? Math.max(pose.open, cue(age, 0.4, hit - 0.15)) : clamp01(Math.abs(Math.sin((age - hit) * 11)) * 0.5 * (1 - cue(age, hit + 0.4, hit + 1.2)))
      pose.rage = Math.max(pose.rage, 0.8 * pulse(age, 0.3, 0.8, hit + 0.6, hit + 1.4))
    } else if (action.move === 'coin_spit') {
      pose.yaw = aimYaw * turn
      const spit = pulse(age, 0.5, 0.9, hit + 0.6, hit + 1.0)
      pose.open = Math.max(pose.open, 0.85 * spit)
      pose.swell = pulse(age, 0.2, 0.9, 0.95, 1.2) * 0.08
      pose.tilt = -Math.abs(Math.sin(Math.max(0, age - (hit - 0.5)) * 12)) * 0.07 * spit
    } else if (action.move === 'reel_storm') {
      pose.open = Math.max(pose.open, 0.6 * pulse(age, 0.3, 0.7, hit + 0.4, hit + 1.2))
      pose.reelSpin = pulse(age, 0.2, 0.6, hit + 0.6, hit + 1.6)
      pose.yaw = cue(age, 0.5, hit) * Math.PI * 2
      pose.rage = Math.max(pose.rage, pose.reelSpin)
    } else if (action.move === 'mirror') {
      pose.open = Math.max(pose.open, 0.95 * pulse(age, 0.3, 0.8, hit + 0.8, hit + 1.6))
      pose.swell = pulse(age, 0.2, hit - 0.2, hit, hit + 0.4) * 0.1
      pose.rage = Math.max(pose.rage, 0.5)
    } else if (action.move === 'steal') {
      pose.open = Math.max(pose.open, 0.8 * pulse(age, 0.1, 0.4, hit + 0.3, hit + 0.9))
      pose.swell = pulse(age, hit - 0.2, hit + 0.1, hit + 0.5, hit + 1.2) * 0.12
    }
  }

  // Death: shudder, frantic chomping, the legs fold, the jaws gape and the rewards are spat out.
  // The Mimic stays on the table as an open chest.
  const d = deathAge(show, now)
  if (d >= 0) {
    const D = mimicDeath
    pose.shake = d < D.gape ? 0.8 : d < D.spit + 0.3 ? 0.35 : 0
    pose.rage = 1 - cue(d, D.chompFrenzy, D.gape)
    const gape = cue(d, D.gape, D.gape + 0.35)
    const frenzy = d >= D.chompFrenzy && d < D.gape ? Math.abs(Math.sin(d * 14)) * 0.6 : 0.3
    const settle = cue(d, D.settle, D.settle + 0.6)
    const retch = d > D.spit - 0.15 && d < D.spit + 0.5 ? Math.sin((d - D.spit + 0.15) / 0.65 * Math.PI) * 0.12 : 0
    pose.open = frenzy * (1 - gape) + gape * (1.2 - 0.3 * settle) + retch
    pose.tongue = 1 + cue(d, D.spit + 0.2, D.settle) * 0.55
    pose.tonguePitch = cue(d, D.spit + 0.2, D.settle) * 0.55
    pose.tongueYaw = 0
    pose.legs = 1 - cue(d, D.legsFold, D.gape)
    pose.lift = MIMIC_LIFT * pose.legs
    pose.tilt = -retch * 0.6
    pose.swell = d > D.gape && d < D.spit ? cue(d, D.gape, D.spit) * 0.06 : 0
    pose.sad = 0.65 * cue(d, D.chompFrenzy, D.settle)
    pose.yaw = 0
    pose.dx = 0
    pose.dz = 0
    pose.reelSpin = 0
  }
  return pose
}
