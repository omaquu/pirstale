// Kasino sounds and 8-bit music, synthesized with the Web Audio API (no sample files): button press, reel lock,
// spinning reels with a clunk as each reel lands, a win jingle and the tuplaus (gamble) sound in the
// style of Finnish fruit machines: a fast two-tone beep while the gamble runs, a rising run on a win and
// a falling buzz on a loss.

import { getDevRenderSettings, subscribeDevRenderSettings } from '../../overlay/devRenderSettings'

let context: AudioContext | undefined
let master: GainNode | undefined
let musicBus: GainNode | undefined
let noise: AudioBuffer | undefined
let userGestured = false

if (typeof window !== 'undefined') {
  const markGestured = () => {
    userGestured = true
    if (context?.state === 'suspended') void context.resume()
  }
  window.addEventListener('pointerdown', markGestured, { passive: true })
  window.addEventListener('keydown', markGestured, { passive: true })
}

const MUSIC_MUTE_KEY = 'pirstale.music.muted'
let musicMuted = (() => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(MUSIC_MUTE_KEY) === '1' } catch { return false }
})()
const muteListeners = new Set<() => void>()

export function isMusicMuted() { return musicMuted }
export function setMusicMuted(muted: boolean) {
  const next = Boolean(muted)
  if (next === musicMuted) return
  musicMuted = next
  try { localStorage.setItem(MUSIC_MUTE_KEY, next ? '1' : '0') } catch { /* ignore */ }
  applyVolumes()
  if (!next && context?.state === 'suspended') void context.resume()
  muteListeners.forEach((fn) => fn())
}
export function toggleMusicMuted() { setMusicMuted(!musicMuted) }
export function subscribeMusicMuted(listener: () => void) {
  muteListeners.add(listener)
  return () => { muteListeners.delete(listener) }
}

/** The sound effect and music volumes follow the Dev settings (Kasinon äänet & musiikki) and mute button. */
function applyVolumes() {
  if (!context || !master || !musicBus) return
  const cfg = getDevRenderSettings()
  const t = context.currentTime
  master.gain.setTargetAtTime(0.62 * cfg.casinoSfxVolume, t, 0.05)
  musicBus.gain.setTargetAtTime(musicMuted ? 0 : 0.5 * cfg.casinoMusicVolume, t, 0.08)
}

function audio() {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return undefined
  if (!context) {
    if (!userGestured) return undefined
    context = new AudioContext()
    // A gentle limiter keeps the louder jingles from clipping over the music.
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 6
    limiter.connect(context.destination)
    master = context.createGain()
    master.connect(limiter)
    musicBus = context.createGain()
    musicBus.connect(limiter)
    applyVolumes()
    subscribeDevRenderSettings(applyVolumes)
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === 'suspended') {
    if (!userGestured) return undefined
    void context.resume()
  }
  return { ctx: context, out: master!, music: musicBus! }
}

/** One enveloped oscillator note. */
function tone(type: OscillatorType | 'pulse12' | 'pulse25', from: number, to: number, start: number, length: number, level: number, out?: AudioNode) {
  const a = audio()
  if (!a) return
  const { ctx } = a
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  if (type === 'pulse12' || type === 'pulse25') osc.setPeriodicWave(pulseWave(ctx, type === 'pulse12' ? 0.125 : 0.25))
  else osc.type = type
  osc.frequency.setValueAtTime(from, start)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + length)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(gain).connect(out ?? a.out)
  osc.start(start)
  osc.stop(start + length + 0.02)
}

/** The narrow pulse waves of 8-bit sound chips, built once per duty cycle. */
const pulses = new Map<number, PeriodicWave>()
function pulseWave(ctx: AudioContext, duty: number) {
  let wave = pulses.get(duty)
  if (!wave) {
    const harmonics = 48
    const real = new Float32Array(harmonics)
    const imag = new Float32Array(harmonics)
    for (let n = 1; n < harmonics; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty)
    wave = ctx.createPeriodicWave(real, imag)
    pulses.set(duty, wave)
  }
  return wave
}

/** A short filtered noise burst: clicks, clacks and coin rattle. */
function burst(start: number, length: number, frequency: number, q: number, level: number, out?: AudioNode) {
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
  source.connect(filter).connect(gain).connect(out ?? a.out)
  source.start(start, Math.random() * 0.5)
  source.stop(start + length + 0.02)
}

const now = () => audio()?.ctx.currentTime ?? 0

/** PELAA and the lever: a snappy click, a punchy thunk and a quick 8-bit chirp. */
export function playPress() {
  const t = now()
  burst(t, 0.035, 3600, 1.2, 0.9)
  tone('sine', 230, 60, t + 0.008, 0.16, 0.75)
  tone('pulse25', 660, 1320, t + 0.01, 0.07, 0.16)
}

/** Reel lock: a metallic double clack and a rising (lock) or falling (release) blip. */
export function playLock(locked = true) {
  const t = now()
  burst(t, 0.03, 4400, 3, 0.8)
  tone('pulse25', locked ? 880 : 1320, locked ? 1760 : 660, t, 0.09, 0.2)
  tone('pulse25', locked ? 1320 : 880, locked ? 2640 : 440, t + 0.06, 0.08, 0.14)
  burst(t + 0.05, 0.035, 2400, 4, 0.6)
}

/** The stepped clatter of turning reels: a looped buffer of mechanical ticks over a motor hum. */
let spinLoop: { source: AudioBufferSourceNode; gain: GainNode } | undefined

function spinBuffer(ctx: AudioContext) {
  const length = ctx.sampleRate
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  const ticks = 26
  for (let i = 0; i < length; i++) {
    const t = i / ctx.sampleRate
    // Motor hum: a 50 Hz fundamental and a buzzy harmonic.
    let v = 0.1 * Math.sin(2 * Math.PI * 50 * t) + 0.05 * Math.sin(2 * Math.PI * 150 * t + 0.4)
    // Detent clicks, three reels slightly out of step.
    for (let reel = 0; reel < 3; reel++) {
      const phase = ((t * (ticks + reel * 2)) + reel * 0.31) % 1
      const age = phase / (ticks + reel * 2)
      if (age < 0.012) v += Math.exp(-age * 420) * Math.sin(2 * Math.PI * (1800 + reel * 260) * age) * 0.4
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
    gain.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.06)
    source.connect(gain).connect(out)
    source.start()
    spinLoop = { source, gain }
    // A rising start-up whirr.
    tone('pulse12', 220, 880, ctx.currentTime, 0.25, 0.08)
  } else if (!turning && spinLoop) {
    const { source, gain } = spinLoop
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12)
    source.stop(ctx.currentTime + 0.15)
    spinLoop = undefined
  }
}

/** A reel landing on its detent: a heavy clunk and a blip that climbs reel by reel. */
export function playReelStop(reel: number) {
  const t = now()
  burst(t, 0.06, 1500 - reel * 160, 2, 1)
  tone('triangle', 260 - reel * 30, 90, t, 0.12, 0.5)
  tone('pulse25', 523.25 * 2 ** (reel * 4 / 12), 523.25 * 2 ** (reel * 4 / 12), t + 0.01, 0.06, 0.12)
}

/** Win jingle: a fast 8-bit fanfare that gets longer with the prize, then a shower of coins. */
export function playWin(gold: number) {
  const t = now()
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
  const count = gold >= 2 ? 6 : gold >= 0.5 ? 5 : 4
  const repeats = gold >= 3 ? 3 : gold >= 1 ? 2 : 1
  let at = t
  for (let r = 0; r < repeats; r++) {
    for (let i = 0; i < count; i++) {
      tone('pulse25', notes[i], notes[i], at, 0.09, 0.16)
      tone('pulse12', notes[i] * 2, notes[i] * 2, at + 0.02, 0.06, 0.05)
      tone('triangle', notes[i] / 2, notes[i] / 2, at, 0.09, 0.2)
      at += 0.058
    }
  }
  // Final chord with a quick vibrato-like double strike.
  const top = notes[count - 1]
  for (const k of [0, 0.09]) {
    tone('pulse25', top, top, at + k, 0.4 - k, 0.15)
    tone('pulse25', top * 1.26, top * 1.26, at + k, 0.4 - k, 0.08)
    tone('triangle', top / 4, top / 4, at + k, 0.4 - k, 0.22)
  }
  burst(at, 0.12, 9000, 1, 0.25)
  for (let c = 0; c < 5 + repeats * 4; c++) {
    const ct = at + 0.1 + c * 0.055
    tone('sine', 2400 + (c % 3) * 380, 2200 + (c % 3) * 380, ct, 0.12, 0.1)
    burst(ct, 0.03, 6000, 4, 0.25)
  }
}

/** Packs and other prizes: a bright upward sweep into the biggest fanfare. */
export function playPrize() {
  const t = now()
  tone('sawtooth', 300, 2400, t, 0.45, 0.1)
  tone('pulse12', 150, 1200, t, 0.45, 0.08)
  playWin(3)
}

/* ------------------------------------------------------------------ music */

export type Track =
  | 'hall' | 'machine' | 'double'
  | 'battle' | 'hideout' | 'workshop' | 'inventory' | 'market' | 'shop' | 'wiki' | 'duels'
type Voice = { wave: Parameters<typeof tone>[0]; notes: (number | null)[]; gate: number; level: number; octave?: number }
type Song = { bpm: number; level: number; voices: Voice[]; kick: number[]; snare: number[]; hat: number[]; hatLevel: number }

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
/** Notes as "E5 - G5 = C6": a note name, "-" a rest, "=" holds the previous note one more step. */
function notes(text: string) {
  const out: (number | null)[] = []
  for (const token of text.trim().split(/\s+/)) {
    if (token === '-') out.push(null)
    else if (token === '=') out.push(-1)
    else {
      const match = /^([A-G]#?)(\d)$/.exec(token)
      if (!match) throw new Error('note ' + token)
      out.push(12 * (Number(match[2]) + 1) + NOTE[match[1]])
    }
  }
  return out
}
const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
/** Repeat a chord's tones as a 16-step arpeggio for each chord root given. */
function arpeggio(chords: [number, number, number][], pattern: number[]) {
  return chords.flatMap(chord => pattern.map(i => i < 0 ? null : chord[i % 3] + 12 * Math.floor(i / 3)))
}
const steps = (text: string) => text.replace(/\s/g, '').split('').map(c => c === 'x' ? 1 : c === 'o' ? 0.55 : 0)

// Chord tones as MIDI numbers.
const Am: [number, number, number] = [57, 60, 64], F: [number, number, number] = [53, 57, 60]
const C: [number, number, number] = [60, 64, 67], G: [number, number, number] = [55, 59, 62]
const E: [number, number, number] = [52, 56, 59], Dm: [number, number, number] = [50, 53, 57]
const Em: [number, number, number] = [52, 55, 59], D: [number, number, number] = [50, 54, 57]
const A: [number, number, number] = [57, 61, 64], Bb: [number, number, number] = [58, 62, 65]
const Gm: [number, number, number] = [55, 58, 62]

const SONGS: Record<Track, Song> = {
  // The hall: a laid-back minor lounge loop, quiet under everything.
  hall: {
    bpm: 100, level: 0.7, hatLevel: 0.05,
    kick: steps('x....... x....... '.repeat(8)), snare: steps('....o.......o... '.repeat(8)), hat: steps('..o...o...o...o. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.9, level: 0.32, notes: notes(`
        A2 = = - - - E3 - A2 = = - G2 - E2 -   F2 = = - - - C3 - F2 = = - E2 - C2 -
        C3 = = - - - G2 - C3 = = - E3 - G2 -   G2 = = - - - D3 - G2 = = - B2 - D3 -
        A2 = = - - - E3 - A2 = = - G2 - E2 -   F2 = = - - - C3 - F2 = = - E2 - C2 -
        G2 = = - - - D3 - G2 = = - B2 - D3 -   E2 = = - - - B2 - E2 = = - G#2 - B2 -`) },
      { wave: 'pulse12', gate: 0.5, level: 0.06, notes: arpeggio([Am, F, C, G, Am, F, G, E], [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1, 1, -1]) },
      { wave: 'pulse25', gate: 0.85, level: 0.08, octave: 12, notes: notes(`
        - - - - - - - - - - - - - - - -   - - - - - - - - - - - - - - - -
        - - - - - - - - - - - - - - - -   - - - - - - - - - - - - - - - -
        E4 = = = C4 = D4 = E4 = = = A3 = = =   F4 = = = E4 = C4 = A3 = = = - - - -
        D4 = = = B3 = G3 = D4 = E4 = F4 = = =   E4 = = = = = = = G#3 = = = B3 = = =`) },
    ],
  },
  // Onnenpotti: a bouncy major fruit machine tune.
  machine: {
    bpm: 128, level: 0.8, hatLevel: 0.06,
    kick: steps('x...x...x...x... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..x...x...x...x. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.6, level: 0.34, notes: notes(`
        C3 - G2 - C3 - G2 - C3 - G2 - E3 - G2 -   A2 - E2 - A2 - E2 - A2 - E2 - C3 - E2 -
        F2 - C3 - F2 - C3 - F2 - C3 - A2 - C3 -   G2 - D3 - G2 - D3 - G2 - D3 - B2 - D3 -
        C3 - G2 - C3 - G2 - C3 - G2 - E3 - G2 -   A2 - E2 - A2 - E2 - A2 - E2 - C3 - E2 -
        D3 - A2 - D3 - A2 - F2 - C3 - F2 - C3 -   G2 - D3 - G2 - D3 - G2 - B2 - D3 - F3 -`) },
      { wave: 'pulse12', gate: 0.45, level: 0.05, notes: arpeggio([C, Am, F, G, C, Am, Dm, G], [3, 4, 5, 4, 3, 4, 5, 4, 3, 4, 5, 4, 3, 4, 5, 4]) },
      { wave: 'pulse25', gate: 0.8, level: 0.09, notes: notes(`
        E5 - G5 - C6 - G5 - E5 - G5 - A5 G5 E5 -   C5 - E5 - A5 - E5 - C5 - E5 - G5 E5 C5 -
        A4 - C5 - F5 - C5 - A4 - C5 - D5 C5 A4 -   B4 - D5 - G5 - = - F5 - E5 - D5 - B4 -
        E5 - G5 - C6 - G5 - E5 - G5 - A5 G5 E5 -   C5 - E5 - A5 - E5 - C5 - E5 - G5 E5 C5 -
        D5 - F5 - A5 - F5 - C5 - F5 - A5 - C6 -   B5 = = - G5 = = - D5 - G5 - B5 - D6 -`) },
    ],
  },
  // Tuplaus: a bright, catchy minor chiptune with one clear lead and a driving bass, 16 bars long.
  double: {
    bpm: 150, level: 1.3, hatLevel: 0.045,
    kick: steps('x.......x....... '.repeat(16)), snare: steps('....x.......x... '.repeat(16)), hat: steps('..x...x...x...x. '.repeat(16)),
    voices: [
      { wave: 'triangle', gate: 0.5, level: 0.3, notes: notes(`
        A2 - A3 - A2 - A3 - A2 - A3 - A2 - A3 -   F2 - F3 - F2 - F3 - F2 - F3 - F2 - F3 -
        C3 - C4 - C3 - C4 - C3 - C4 - C3 - C4 -   G2 - G3 - G2 - G3 - G2 - G3 - G2 - G3 -
        A2 - A3 - A2 - A3 - A2 - A3 - A2 - A3 -   F2 - F3 - F2 - F3 - F2 - F3 - F2 - F3 -
        D3 - D4 - D3 - D4 - D3 - D4 - D3 - D4 -   E2 - E3 - E2 - E3 - E2 - E3 - G#2 - B2 -
        A2 - A3 - A2 - A3 - A2 - A3 - A2 - A3 -   F2 - F3 - F2 - F3 - F2 - F3 - F2 - F3 -
        C3 - C4 - C3 - C4 - C3 - C4 - C3 - C4 -   G2 - G3 - G2 - G3 - G2 - G3 - G2 - G3 -
        F2 - F3 - F2 - F3 - G2 - G3 - G2 - G3 -   A2 - A3 - A2 - A3 - E2 - E3 - E2 - E3 -
        F2 - F3 - F2 - F3 - G2 - G3 - G2 - G3 -   A2 = = = A2 - A3 - E2 - E3 - G#2 - B2 -`) },
      { wave: 'pulse12', gate: 0.35, level: 0.03, notes: arpeggio([Am, F, C, G, Am, F, Dm, E, Am, F, C, G, F, Am, F, Am], [3, -1, 4, -1, 5, -1, 4, -1, 3, -1, 4, -1, 5, -1, 4, -1]) },
      { wave: 'pulse25', gate: 0.9, level: 0.17, notes: notes(`
        A4 = C5 = E5 = A5 = G5 = E5 = C5 = D5 =   C5 = A4 = F4 = A4 = C5 = = = - - - -
        E5 = G5 = C6 = = = B5 = A5 = G5 = E5 =    D5 = = = B4 = = = G4 = = = - - - -
        A4 = C5 = E5 = A5 = G5 = E5 = C5 = D5 =   C5 = A4 = F4 = A4 = C5 = D5 = E5 = F5 =
        F5 = = = E5 = D5 = C5 = D5 = = = A4 =     B4 = = = = = = = G#4 = = = B4 = = =
        E5 - E5 = A5 = = = G5 - E5 = C5 = D5 =   C5 = = = A4 = = = F4 = A4 = C5 = - -
        G5 - G5 = C6 = = = B5 - G5 = D5 = = =   D5 = = = B4 = = = G4 = B4 = D5 = - -
        A5 = = = G5 = = = F5 = E5 = D5 = C5 =   B4 = = = C5 = D5 = E5 = = = G#4 = = =
        A5 = = = G5 = = = F5 = E5 = D5 = B4 =   A4 = = = = = = = = = = = - - - -`) },
    ],
  },
  // Taistelu: heroic minor raid anthem with marching bass & soaring chiptune brass lead.
  battle: {
    bpm: 132, level: 0.72, hatLevel: 0.05,
    kick: steps('x...x...x..x.... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..o...o...o...o. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.65, level: 0.34, notes: notes(`
        D3 - D3 - A2 - D3 - D3 - F3 - E3 - C3 -   A#2 - A#2 - F2 - A#2 - A#2 - D3 - C3 - A#2 -
        C3 - C3 - G2 - C3 - C3 - E3 - D3 - C3 -   A2 - A2 - E2 - A2 - A2 - C#3 - E3 - A2 -
        D3 - D3 - A2 - D3 - D3 - F3 - E3 - C3 -   A#2 - A#2 - F2 - A#2 - A#2 - D3 - C3 - A#2 -
        G2 - G2 - D3 - G2 - A#2 - D3 - C3 - A#2 - A2 - A2 - E2 - A2 - C#3 - E3 - A2 - - -`) },
      { wave: 'pulse12', gate: 0.45, level: 0.045, notes: arpeggio([Dm, Bb, C, A, Dm, Bb, Gm, A], [0, 1, 2, 1, 0, 2, 3, 2, 0, 1, 2, 1, 3, 2, 1, 0]) },
      { wave: 'pulse25', gate: 0.85, level: 0.11, notes: notes(`
        D5 = = - F5 = A5 = = - G5 = F5 = E5 =     F5 = = - D5 = A#4 = = - C5 = D5 = = -
        E5 = = - G5 = C5 = = - D5 = E5 = G5 =     E5 = = = C#5 = = = A4 = = - - - - -
        D5 = = - F5 = A5 = = - A#5 = A5 = G5 =    F5 = = - D5 = F5 = = - D5 = C5 = A#4 =
        G4 = = - A#4 = D5 = = - C5 = A#4 = G4 =   A4 = = = C#5 = E5 = A5 = = - - - - -`) },
    ],
  },
  // Kätkö: cozy nocturnal campfire RPG loop with warm gentle arpeggios.
  hideout: {
    bpm: 96, level: 0.68, hatLevel: 0.035,
    kick: steps('x.......o....... '.repeat(8)), snare: steps('........o....... '.repeat(8)), hat: steps('....o.......o... '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.9, level: 0.30, notes: notes(`
        E2 = = - B2 = = - E3 = = - B2 = - -       C3 = = - G2 = = - C3 = = - G2 = - -
        G2 = = - D3 = = - G2 = = - B2 = - -       D2 = = - A2 = = - D3 = = - A2 = - -
        E2 = = - B2 = = - E3 = = - B2 = - -       C3 = = - G2 = = - C3 = = - E3 = - -
        A2 = = - E3 = = - A2 = = - C3 = - -       B2 = = - F#2 = = - B2 = = - D3 = - -`) },
      { wave: 'pulse12', gate: 0.55, level: 0.05, notes: arpeggio([Em, C, G, D, Em, C, Am, E], [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 2, -1, 0, -1]) },
      { wave: 'pulse25', gate: 0.88, level: 0.085, notes: notes(`
        B4 = = - G4 = A4 = B4 = = - E5 = = -      E5 = = - D5 = C5 = B4 = = - G4 = - -
        D5 = = - B4 = G4 = A4 = = - B4 = = -      A4 = = - F#4 = D4 = A4 = = - - - - -
        B4 = = - G4 = A4 = B4 = = - E5 = F#5 =    G5 = = - E5 = C5 = E5 = = - D5 = C5 =
        A4 = = - C5 = E5 = D5 = = - C5 = B4 =     B4 = = = = = = = - - - - - - - -`) },
    ],
  },
  // Korttipaja: rhythmic forge & tinkering chiptune with crisp anvil percussion.
  workshop: {
    bpm: 114, level: 0.72, hatLevel: 0.06,
    kick: steps('x...o...x...o... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..x...x...x..xx. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.65, level: 0.32, notes: notes(`
        A2 - E2 - A2 - E2 - A2 - C3 - B2 - G2 -   C3 - G2 - C3 - G2 - C3 - E3 - D3 - C3 -
        G2 - D3 - G2 - D3 - G2 - B2 - A2 - G2 -   D3 - A2 - D3 - A2 - D3 - F3 - E3 - D3 -
        A2 - E2 - A2 - E2 - A2 - C3 - E3 - C3 -   F2 - C3 - F2 - C3 - F2 - A2 - C3 - A2 -
        G2 - D3 - G2 - D3 - G2 - B2 - D3 - B2 -   E2 - B2 - E2 - B2 - E2 - G#2 - B2 - E3 -`) },
      { wave: 'pulse12', gate: 0.4, level: 0.045, notes: arpeggio([Am, C, G, Dm, Am, F, G, E], [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 2, 1, 0]) },
      { wave: 'pulse25', gate: 0.75, level: 0.10, notes: notes(`
        A4 - C5 - E5 - C5 - A4 - B4 - C5 - D5 -   E5 = - - G5 - E5 - C5 - D5 - E5 - - -
        D5 - B4 - G4 - B4 - D5 - C5 - B4 - A4 -   D5 = - - F5 - E5 - D5 - C5 - A4 - - -
        E5 - C5 - A4 - C5 - E5 - G5 - E5 - C5 -   F5 = - - E5 - C5 - A4 - C5 - F5 - - -
        G5 - D5 - B4 - D5 - G5 - F5 - D5 - B4 -   E5 = = = B4 = = = G#4 = - - B4 = - -`) },
    ],
  },
  // Varasto: calm sparkling treasure-vault crystal arpeggio theme.
  inventory: {
    bpm: 94, level: 0.66, hatLevel: 0.03,
    kick: steps('x............... '.repeat(8)), snare: steps('........o....... '.repeat(8)), hat: steps('....o.......o... '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.92, level: 0.30, notes: notes(`
        F2 = = = C3 = = = F2 = = = A2 = = =       C3 = = = G2 = = = C3 = = = E3 = = =
        D3 = = = A2 = = = D3 = = = F3 = = =       A2 = = = E2 = = = A2 = = = C3 = = =
        A#2 = = = F2 = = = A#2 = = = D3 = = =     F2 = = = C3 = = = F2 = = = A2 = = =
        G2 = = = D3 = = = G2 = = = B2 = = =       C3 = = = G2 = = = C3 = = = - - - -`) },
      { wave: 'pulse12', gate: 0.6, level: 0.055, notes: arpeggio([F, C, Dm, Am, Bb, F, G, C], [0, 1, 2, 3, 2, 1, 0, -1, 1, 2, 3, 4, 3, 2, 1, -1]) },
      { wave: 'pulse25', gate: 0.85, level: 0.08, notes: notes(`
        A5 = = - F5 = C5 = A5 = = - G5 = F5 =     G5 = = - E5 = C5 = G5 = = - - - - -
        F5 = = - D5 = A4 = F5 = = - E5 = D5 =     E5 = = - C5 = A4 = E5 = = - - - - -
        D5 = = - F5 = A#5 = A5 = = - F5 = D5 =    C5 = = - F5 = A5 = G5 = = - F5 = - -
        D5 = = - G5 = B5 = A5 = = - G5 = F5 =     E5 = = = G5 = = = C5 = = = - - - -`) },
    ],
  },
  // Huutokauppa: brisk baroque auction-house chiptune in G minor.
  market: {
    bpm: 122, level: 0.72, hatLevel: 0.055,
    kick: steps('x.......x...o... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..x...x...x...x. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.6, level: 0.32, notes: notes(`
        G2 - D3 - G2 - D3 - G2 - A#2 - D3 - A#2 - D3 - A2 - D3 - A2 - D3 - F3 - A2 - D3 -
        A#2 - F2 - A#2 - F2 - A#2 - D3 - F3 - D3 - F2 - C3 - F2 - C3 - F2 - A2 - C3 - A2 -
        G2 - D3 - G2 - D3 - G2 - A#2 - D3 - A#2 - C3 - G2 - C3 - G2 - C3 - E3 - G2 - C3 -
        D3 - A2 - D3 - A2 - D3 - F3 - A2 - D3 -   D2 - A2 - D3 - A2 - F#2 - A2 - D3 - - -`) },
      { wave: 'pulse12', gate: 0.38, level: 0.045, notes: arpeggio([Gm, Dm, Bb, F, Gm, C, Dm, D], [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 1, 3, 2, 1, 0]) },
      { wave: 'pulse25', gate: 0.72, level: 0.10, notes: notes(`
        G5 - D5 - A#4 - D5 - G5 - F5 - D5 - C5 -  D5 - A4 - F4 - A4 - D5 = - - C5 - A4 -
        A#4 - D5 - F5 - D5 - A#5 - A5 - F5 - D5 - C5 - A4 - F4 - A4 - C5 = - - D5 - C5 -
        A#4 - G4 - D5 - A#4 - G5 - F5 - D5 - A#4 - C5 - E5 - G5 - E5 - C5 = - - E5 - G5 -
        F5 - D5 - A4 - D5 - F5 - E5 - D5 - C5 -   D5 = = - A4 = = - F#4 = - - A4 = - -`) },
    ],
  },
  // Kauppa: cheerful quirky RPG merchant shop melody in C major.
  shop: {
    bpm: 116, level: 0.72, hatLevel: 0.05,
    kick: steps('x.......x....... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..o...o...o...o. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.65, level: 0.33, notes: notes(`
        C3 - G2 - E2 - G2 - C3 - G2 - E3 - G2 -   G2 - D3 - B2 - D3 - G2 - D3 - B2 - G2 -
        A2 - E2 - C3 - E2 - A2 - E2 - C3 - A2 -   F2 - C3 - A2 - C3 - F2 - C3 - A2 - F2 -
        D3 - A2 - F2 - A2 - D3 - A2 - F3 - A2 -   G2 - D3 - B2 - D3 - G2 - B2 - D3 - F3 -
        E3 - C3 - G2 - C3 - A2 - E2 - C3 - E2 -   G2 - D3 - B2 - G2 - C3 = = - G2 = - -`) },
      { wave: 'pulse12', gate: 0.45, level: 0.048, notes: arpeggio([C, G, Am, F, Dm, G, C, G], [0, -1, 2, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 2, -1]) },
      { wave: 'pulse25', gate: 0.78, level: 0.10, notes: notes(`
        G5 - E5 - C5 - E5 - G5 = - - A5 - G5 -    D5 - B4 - G4 - B4 - D5 = - - E5 - D5 -
        C5 - E5 - A5 - E5 - C5 = - - D5 - C5 -    A4 - C5 - F5 - C5 - A4 = - - C5 - A4 -
        D5 - F5 - A5 - F5 - D5 - E5 - F5 - A5 -   G5 = - - D5 = - - B4 - D5 - G5 - F5 -
        E5 - G5 - C6 - G5 - E5 - C5 - A4 - C5 -   D5 = - - B4 = - - C5 = = - - - - -`) },
    ],
  },
  // Peliwiki: delicate curious ancient-library scholar chiptune.
  wiki: {
    bpm: 92, level: 0.64, hatLevel: 0.025,
    kick: steps('x............... '.repeat(8)), snare: steps('........o....... '.repeat(8)), hat: steps('....o.......o... '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.92, level: 0.28, notes: notes(`
        A2 = = = E3 = = = A2 = = = C3 = = =       E2 = = = B2 = = = E3 = = = G2 = = =
        F2 = = = C3 = = = F2 = = = A2 = = =       C3 = = = G2 = = = C3 = = = E3 = = =
        D3 = = = A2 = = = D3 = = = F3 = = =       A2 = = = E2 = = = A2 = = = C3 = = =
        E2 = = = B2 = = = G#2 = = = B2 = = =      A2 = = = E3 = = = A2 = = = - - - -`) },
      { wave: 'pulse12', gate: 0.6, level: 0.05, notes: arpeggio([Am, Em, F, C, Dm, Am, E, Am], [0, -1, 2, -1, 1, -1, 3, -1, 2, -1, 0, -1, 1, -1, 2, -1]) },
      { wave: 'pulse25', gate: 0.88, level: 0.075, notes: notes(`
        E5 = = - C5 = A4 = B4 = = - C5 = D5 =     B4 = = - G4 = E4 = B4 = = - - - - -
        A4 = = - C5 = F5 = E5 = = - C5 = A4 =     G4 = = - C5 = E5 = G5 = = - - - - -
        F5 = = - D5 = A4 = D5 = = - E5 = F5 =     E5 = = - C5 = A4 = C5 = = - A4 = - -
        B4 = = - E5 = G#4 = B4 = = - E5 = D5 =    C5 = = - A4 = = = A4 = = = - - - -`) },
    ],
  },
  // Kaksintaistelu: tense high-tempo RPG duel theme in E minor with galloping bass.
  duels: {
    bpm: 142, level: 0.78, hatLevel: 0.055,
    kick: steps('x..x..x.x..x.... '.repeat(8)), snare: steps('....x.......x... '.repeat(8)), hat: steps('..x...x...x...x. '.repeat(8)),
    voices: [
      { wave: 'triangle', gate: 0.55, level: 0.34, notes: notes(`
        E2 - E3 - E2 - E2 - E3 - E2 - G2 - F#2 -  G2 - G3 - G2 - G2 - G3 - G2 - B2 - G2 -
        D2 - D3 - D2 - D2 - D3 - D2 - F#2 - A2 -  E2 - E3 - E2 - E2 - B2 - A2 - G2 - F#2 -
        C3 - C4 - C3 - C3 - C4 - C3 - G2 - C3 -   D3 - D4 - D3 - D3 - D4 - D3 - A2 - D3 -
        E2 - E3 - E2 - E2 - B2 - A2 - G2 - F#2 -  E2 - E3 - E2 - G2 - B2 - D3 - E3 - - -`) },
      { wave: 'pulse12', gate: 0.35, level: 0.04, notes: arpeggio([Em, G, D, Em, C, D, Em, Em], [3, -1, 4, -1, 5, -1, 4, -1, 3, 4, 5, 4, 3, -1, 5, -1]) },
      { wave: 'pulse25', gate: 0.8, level: 0.12, notes: notes(`
        E5 - E5 - G5 - F#5 - E5 = - - B4 - D5 -   G5 - G5 - B5 - A5 - G5 = - - D5 - G5 -
        F#5 - D5 - A4 - D5 - F#5 - A5 - G5 - F#5 - E5 = = - B4 = = - G4 = - - B4 = - -
        C5 - E5 - G5 - E5 - C6 = - - B5 - G5 -    A5 - F#5 - D5 - F#5 - A5 = - - F#5 - D5 -
        E5 - G5 - B5 - G5 - E5 - D5 - B4 - G4 -   E5 = = = B4 = = = E5 = - - - - - -`) },
    ],
  },
}

const music = { track: undefined as Track | undefined, step: 0, next: 0, timer: undefined as number | undefined, gain: undefined as GainNode | undefined }

function drum(kind: 'kick' | 'snare' | 'hat', at: number, level: number, out: AudioNode) {
  if (kind === 'kick') tone('sine', 150, 42, at, 0.14, 0.55 * level, out)
  else if (kind === 'snare') {
    burst(at, 0.1, 1800, 0.7, 0.32 * level, out)
    tone('triangle', 220, 120, at, 0.06, 0.12 * level, out)
  } else burst(at, 0.03, 9000, 1.5, level, out)
}

/** Schedules the playing song a little ahead of the audio clock, one 16th note at a time. */
function scheduleMusic() {
  const a = audio()
  const track = music.track
  if (!a || !track || !music.gain) return
  const song = SONGS[track]
  const step = 60 / song.bpm / 4
  const horizon = a.ctx.currentTime + 0.15
  if (music.next < a.ctx.currentTime) music.next = a.ctx.currentTime + 0.03
  while (music.next < horizon) {
    const at = music.next
    for (const voice of song.voices) {
      const index = music.step % voice.notes.length
      const note = voice.notes[index]
      if (note === null || note < 0) continue
      let hold = 1
      while (voice.notes[(index + hold) % voice.notes.length] === -1 && hold < 16) hold++
      const f = freq(note + (voice.octave ?? 0))
      tone(voice.wave, f, f, at, step * (hold - 1 + voice.gate), voice.level, music.gain)
    }
    const beat = music.step % song.kick.length
    if (song.kick[beat]) drum('kick', at, song.kick[beat], music.gain)
    if (song.snare[beat]) drum('snare', at, song.snare[beat], music.gain)
    if (song.hat[beat]) drum('hat', at, song.hatLevel * song.hat[beat] * 4, music.gain)
    music.step++
    music.next += step
  }
}

export function stopCasinoOnlyMusic() {
  if (music.track === 'hall' || music.track === 'machine' || music.track === 'double') {
    setCasinoMusic(undefined)
  }
}

/**
 * Background 8-bit chiptune music for Kasino ('hall' | 'machine' | 'double') and all PlayerHub rooms
 * ('battle' | 'hideout' | 'workshop' | 'inventory' | 'market' | 'shop' | 'wiki' | 'duels'); undefined stops it.
 */
export function setCasinoMusic(track: Track | undefined) {
  if (track === music.track) return
  const a = audio()
  if (!a) return
  const { ctx } = a
  // Fade the old song out on its own gain, then start the new one from its first bar.
  if (music.gain) {
    const old = music.gain
    old.gain.cancelScheduledValues(ctx.currentTime)
    old.gain.setValueAtTime(old.gain.value, ctx.currentTime)
    old.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25)
    window.setTimeout(() => old.disconnect(), 600)
    music.gain = undefined
  }
  music.track = track
  if (!track) {
    if (music.timer !== undefined) window.clearInterval(music.timer)
    music.timer = undefined
    return
  }
  const gain = ctx.createGain()
  const level = SONGS[track].level
  gain.gain.setValueAtTime(0, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(level, ctx.currentTime + (track === 'double' ? 0.05 : 0.8))
  gain.connect(a.music)
  music.gain = gain
  music.step = 0
  music.next = ctx.currentTime + 0.05
  if (music.timer === undefined) music.timer = window.setInterval(scheduleMusic, 40)
  scheduleMusic()
}

/** Tuplaus running: the racing gamble music, with the fast two-tone blink beep over it. */
let doubleTimer: number | undefined

export function setDoubleRunning(running: boolean) {
  if (running && doubleTimer === undefined) {
    let high = false
    const beep = () => {
      const t = now()
      high = !high
      tone('pulse12', high ? 1046.5 : 784, high ? 1046.5 : 784, t, 0.04, 0.03)
    }
    beep()
    doubleTimer = window.setInterval(beep, 200)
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
    run.forEach((f, i) => {
      tone('pulse25', f, f, t + i * 0.04, 0.07, 0.16)
      tone('triangle', f / 2, f / 2, t + i * 0.04, 0.07, 0.15)
    })
    tone('pulse25', 2093, 2093, t + run.length * 0.04, 0.45, 0.13)
    tone('pulse25', 1568, 1568, t + run.length * 0.04, 0.45, 0.1)
    burst(t + run.length * 0.04, 0.15, 9000, 1, 0.3)
  } else {
    tone('sawtooth', 330, 60, t, 0.7, 0.18)
    tone('pulse25', 165, 50, t + 0.02, 0.7, 0.12)
    burst(t, 0.25, 400, 0.8, 0.3)
  }
}

/* --------------------------------------------------------------- roulette */

let roulette: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; timer: number } | undefined

/**
 * The roulette spin: the wheel's whoosh and the ball rattling round the track. When the spin stops the
 * ball skips over a few frets, slower and slower, and drops into its pocket.
 */
export function setRouletteRolling(rolling: boolean) {
  const a = audio()
  if (!a || !noise) return
  const { ctx, out } = a
  if (rolling && !roulette) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 900
    filter.Q.value = 0.9
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.3)
    source.connect(filter).connect(gain).connect(out)
    source.start()
    // The launch: a flick and a rising whirr.
    burst(ctx.currentTime, 0.05, 3000, 2, 0.8)
    tone('pulse12', 300, 900, ctx.currentTime, 0.3, 0.06)
    let phase = 0
    const timer = window.setInterval(() => {
      const t = now()
      phase++
      // The ball's rolling rumble wobbles as it circles; it clicks lightly on the deflectors.
      filter.frequency.setTargetAtTime(800 + 260 * Math.sin(phase * 0.9), t, 0.05)
      if (phase % 3 === 0) burst(t, 0.015, 5200, 6, 0.18)
    }, 70)
    roulette = { source, filter, gain, timer }
  } else if (!rolling && roulette) {
    const { source, gain, timer } = roulette
    window.clearInterval(timer)
    const t = ctx.currentTime
    gain.gain.cancelScheduledValues(t)
    gain.gain.setValueAtTime(gain.gain.value, t)
    gain.gain.linearRampToValueAtTime(0, t + 0.9)
    source.stop(t + 1)
    roulette = undefined
    // Ball skipping across frets, slowing down, then the clack into the pocket.
    let at = t + 0.05
    for (let i = 0; i < 7; i++) {
      burst(at, 0.025, 3800 - i * 200, 5, 0.55 - i * 0.04)
      tone('triangle', 1400 - i * 90, 900 - i * 60, at, 0.03, 0.08)
      at += 0.09 + i * 0.035
    }
    burst(at, 0.05, 2200, 3, 0.9)
    tone('sine', 700, 380, at, 0.12, 0.25)
  }
}

/** One coin landing on a stack. */
export function playCoin(pitch = 0) {
  const t = now()
  const f = 2300 + pitch * 140
  tone('sine', f, f * 0.97, t, 0.09, 0.09)
  tone('sine', f * 1.5, f * 1.45, t, 0.06, 0.04)
  burst(t, 0.02, 7000, 3, 0.2)
}
