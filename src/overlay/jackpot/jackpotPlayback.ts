// Shared playback helpers for the Onnenpotti raid: the 3D arena, the bottom reel strip and the
// camera all read the same turn list, built from the server timeline.
import { MathUtils } from 'three'
import { jackpotReelStops, type jackpotRewardsFor, type JackpotPrize, type JackpotSymbol } from '../../cards/jackpotRaid.mjs'

export type JackpotTurn = {
  slotId: string
  name: string
  /** performance.now() times. */
  hitAt: number
  spinAt: number
  resultAt: number
  symbols: JackpotSymbol[]
  prize: JackpotPrize
  gold: number
}

export type JackpotShow = {
  /** performance.now() time of the surprise reveal. */
  introAt?: number
  turns?: JackpotTurn[]
  finaleAt?: number
  finaleWon?: boolean
  rewards?: ReturnType<typeof jackpotRewardsFor>
}

export const idleReelSymbols: JackpotSymbol[] = ['lemon', 'grape', 'cherry']
/** Reel order on every drum; index k sits at drum angle k * TAU / 8. */
export const reelOrder: readonly JackpotSymbol[] = ['cherry', 'lemon', 'bell', 'gold', 'equipment', 'hero', 'grape', 'weapons']

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const cue = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b)
export const easeInOutCubic = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
export const easeOutBack = (u: number) => {
  const c = 1.9
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2
}

export const isWin = (prize?: JackpotPrize) => prize !== undefined && prize !== 'loss'

/** The turn on stage right now (from just before its hit), and the one before it. */
export function currentTurn(show: JackpotShow, now: number) {
  const turns = show.turns ?? []
  let index = -1
  for (let i = 0; i < turns.length; i++) if (now >= turns[i].hitAt - 250) index = i
  return { turn: index >= 0 ? turns[index] : undefined, previous: index > 0 ? turns[index - 1] : undefined, index, total: turns.length }
}

/** Seconds since the reveal, the current turn's lever and its result. */
export function playbackAges(show: JackpotShow, now: number) {
  const { turn } = currentTurn(show, now)
  const introAge = show.introAt === undefined ? Infinity : (now - show.introAt) / 1000
  const hitAge = turn ? (now - turn.hitAt) / 1000 : -Infinity
  const spinAge = turn ? (now - turn.spinAt) / 1000 : -Infinity
  const resultAge = turn ? (now - turn.resultAt) / 1000 : -Infinity
  const finaleAge = show.finaleAt === undefined ? -Infinity : (now - show.finaleAt) / 1000
  return { turn, introAge, hitAge, spinAge, resultAge, finaleAge }
}

/** Continuous reel position in symbol units, matching the drum order in jackpotSceneData. */
export function reelPosition(reel: number, show: JackpotShow, now: number) {
  const { turn, previous } = currentTurn(show, now)
  const from = (previous?.symbols ?? idleReelSymbols)[reel]
  const start = reelOrder.indexOf(from)
  const introAge = show.introAt === undefined ? Infinity : (now - show.introAt) / 1000
  let p = start
  // A playful attract spin right after the reveal.
  if (!turn && introAge > 3.1 && introAge < 4.9) p += 14 * easeInOutCubic(clamp01((introAge - 3.1 - reel * 0.14) / 1.4))
  if (!turn) return p
  const spinAge = (now - turn.spinAt) / 1000
  if (spinAge < 0) return p
  const stops = jackpotReelStops(turn.symbols)
  const stop = stops[reel] / 1000
  const tease = reel === 2 && stops[2] > stops[1] + 1600
  const target = reelOrder.indexOf(turn.symbols[reel])
  const delta = (((target - start) % reelOrder.length) + reelOrder.length) % reelOrder.length
  const laps = Math.max(1, Math.round(((tease ? 3.2 : stop) * 9) / reelOrder.length))
  const travel = reelOrder.length * laps + delta
  // Wind-up, long blur, then the reel slows and snaps onto the payline. The teasing last reel
  // keeps a long, slow crawl so every symbol passing the line is readable.
  const u = clamp01(spinAge / stop)
  const ease = tease ? 1 - (1 - u) ** 4 : easeInOutCubic(u)
  p = start - (spinAge < 0.2 ? 0.25 * Math.sin((spinAge / 0.2) * Math.PI) : 0) + travel * ease
  if (spinAge > stop) {
    const after = spinAge - stop
    p += Math.sin(after * 22) * 0.16 * Math.exp(-after * 9)
  }
  return p
}

/** Seconds of the current turn's reels: which have stopped and whether the last one teases. */
export function reelState(show: JackpotShow, now: number) {
  const { turn } = currentTurn(show, now)
  if (!turn) return { stopped: 3, tease: false, spinning: false }
  const age = now - turn.spinAt
  const stops = jackpotReelStops(turn.symbols)
  const stopped = age < 0 ? 3 : stops.filter((ms) => age >= ms).length
  return { stopped, tease: stops[2] > stops[1] + 1600 && stopped === 2, spinning: age >= 0 && stopped < 3 }
}

/** Reels are still turning for the current turn. */
export function reelsSpinning(show: JackpotShow, now: number) {
  const { turn } = currentTurn(show, now)
  if (!turn) return false
  return reelState(show, now).spinning
}
