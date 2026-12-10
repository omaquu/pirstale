// Onnenpotti sounds, synthesized with the Web Audio API (no sample files): button press, reel lock,
// spinning reels with a clunk as each reel lands, a win jingle and the tuplaus (gamble) sound in the
// style of Finnish fruit machines: a fast two-tone beep while the gamble runs, a rising run on a win and
// a falling buzz on a loss.

let context: AudioContext | undefined
let master: GainNode | undefined
let noise: AudioBuffer | undefined

function audio() {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return undefined
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = 0.45
    master.connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === 'suspended') void context.resume()
  return { ctx: context, out: master! }
}

/** One enveloped oscillator note. */
function tone(type: OscillatorType, from: number, to: number, start: number, length: number, level: number, out?: AudioNode) {
  const a = audio()
  if (!a) return
  const { ctx } = a
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + length)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(gain).connect(out ?? a.out)
  osc.start(start)
  osc.stop(start + length + 0.02)
}

/** A short filtered noise burst: clicks, clacks and coin rattle. */
function burst(start: number, length: number, frequency: number, q: number, level: number) {
  const a = audio()
  if (!a || !noise) return
  const { ctx } = a
  const source = ctx.createBufferSource()
  source.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = q
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(level, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  source.connect(filter).connect(gain).connect(a.out)
  source.start(start, Math.random() * 0.5)
  source.stop(start + length + 0.02)
}

const now = () => audio()?.ctx.currentTime ?? 0

/** PELAA and the lever: a plastic button click and a low thunk. */
export function playPress() {
  const t = now()
  burst(t, 0.03, 3200, 1.2, 0.7)
  tone('sine', 190, 70, t + 0.01, 0.12, 0.5)
}

/** Reel lock: a metallic double clack. */
export function playLock(locked = true) {
  const t = now()
  burst(t, 0.025, 4200, 3, 0.6)
  tone('square', locked ? 880 : 660, locked ? 1320 : 440, t, 0.05, 0.12)
  burst(t + 0.05, 0.03, 2400, 4, 0.45)
}

/** The stepped clatter of turning reels: a looped buffer of mechanical ticks over a motor hum. */
let spinLoop: { source: AudioBufferSourceNode; gain: GainNode } | undefined

function spinBuffer(ctx: AudioContext) {
  const length = ctx.sampleRate
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  const ticks = 22
  for (let i = 0; i < length; i++) {
    const t = i / ctx.sampleRate
    // Motor hum: a 50 Hz fundamental and a buzzy harmonic.
    let v = 0.09 * Math.sin(2 * Math.PI * 50 * t) + 0.04 * Math.sin(2 * Math.PI * 150 * t + 0.4)
    // Detent clicks, three reels slightly out of step.
    for (let reel = 0; reel < 3; reel++) {
      const phase = ((t * (ticks + reel * 2)) + reel * 0.31) % 1
      const age = phase / (ticks + reel * 2)
      if (age < 0.012) v += Math.exp(-age * 420) * Math.sin(2 * Math.PI * (1700 + reel * 260) * age) * 0.32
    }
    data[i] = v
  }
  return buffer
}

let cachedSpin: AudioBuffer | undefined

export function setReelsTurning(turning: boolean) {
  if (turning === Boolean(spinLoop)) return
  const a = audio()
  if (!a) return
  const { ctx, out } = a
  if (turning && !spinLoop) {
    cachedSpin ??= spinBuffer(ctx)
    const source = ctx.createBufferSource()
    source.buffer = cachedSpin
    source.loop = true
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 0.08)
    source.connect(gain).connect(out)
    source.start()
    spinLoop = { source, gain }
  } else if (!turning && spinLoop) {
    const { source, gain } = spinLoop
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12)
    source.stop(ctx.currentTime + 0.15)
    spinLoop = undefined
  }
}

/** A reel landing on its detent. Later reels sound a little lower. */
export function playReelStop(reel: number) {
  const t = now()
  burst(t, 0.05, 1400 - reel * 180, 2, 0.8)
  tone('triangle', 240 - reel * 30, 110, t, 0.09, 0.35)
}

/** Win jingle: a square-wave arpeggio that gets longer with the prize, then coins. */
export function playWin(gold: number) {
  const t = now()
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
  const count = gold >= 2 ? 6 : gold >= 0.5 ? 5 : 4
  const repeats = gold >= 3 ? 3 : gold >= 1 ? 2 : 1
  let at = t
  for (let r = 0; r < repeats; r++) {
    for (let i = 0; i < count; i++) {
      tone('square', notes[i], notes[i], at, 0.11, 0.1)
      tone('triangle', notes[i] / 2, notes[i] / 2, at, 0.11, 0.12)
      at += 0.075
    }
  }
  tone('square', notes[count - 1], notes[count - 1], at, 0.45, 0.1)
  tone('triangle', notes[count - 1] * 1.5, notes[count - 1] * 1.5, at, 0.45, 0.06)
  for (let c = 0; c < 4 + repeats * 3; c++) {
    const ct = at + 0.08 + c * 0.07
    tone('sine', 2400 + (c % 3) * 380, 2200 + (c % 3) * 380, ct, 0.12, 0.08)
    burst(ct, 0.03, 6000, 4, 0.2)
  }
}

/** Packs and other prizes: a bright upward sweep. */
export function playPrize() {
  const t = now()
  tone('sawtooth', 300, 1800, t, 0.5, 0.08)
  playWin(3)
}

/** Tuplaus running: the fast alternating two-tone beep of a Finnish fruit machine's gamble. */
let doubleTimer: number | undefined

export function setDoubleRunning(running: boolean) {
  if (running && doubleTimer === undefined) {
    let high = false
    const beep = () => {
      const t = now()
      high = !high
      tone('square', high ? 1046.5 : 784, high ? 1046.5 : 784, t, 0.07, 0.09)
    }
    beep()
    doubleTimer = window.setInterval(beep, 95)
  } else if (!running && doubleTimer !== undefined) {
    window.clearInterval(doubleTimer)
    doubleTimer = undefined
  }
}

/** The gamble is settled: a quick rising run when doubled, a falling buzz when lost. */
export function playDoubleResult(won: boolean) {
  setDoubleRunning(false)
  const t = now()
  if (won) {
    const run = [784, 880, 988, 1046.5, 1174.7, 1318.5, 1568, 2093]
    run.forEach((f, i) => tone('square', f, f, t + i * 0.045, 0.08, 0.1))
    tone('square', 2093, 2093, t + run.length * 0.045, 0.35, 0.09)
  } else {
    tone('sawtooth', 330, 70, t, 0.6, 0.14)
    tone('square', 165, 55, t + 0.02, 0.6, 0.08)
  }
}

/** One coin landing on a stack. */
export function playCoin(pitch = 0) {
  const t = now()
  const f = 2300 + pitch * 140
  tone('sine', f, f * 0.97, t, 0.09, 0.07)
  tone('sine', f * 1.5, f * 1.45, t, 0.06, 0.03)
  burst(t, 0.02, 7000, 3, 0.15)
}
