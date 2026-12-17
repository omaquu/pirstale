import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { packArt } from '../../cards/artUrls'
import { tableUrl } from '../../cards/practice'
import { firstCue, frame } from './timing.mjs'
import './PackDrop.css'

type Drop = {
  id: string; phase: 'reserved' | 'open' | 'won' | 'expired'; name: string
  endsAt: number; changedAt: number; entries: number; provider: 'twitch' | 'kick'
}
type Snapshot = { now: number; drop: Drop | null }
const query = new URLSearchParams(location.search)
const demo = query.get('preview') === '1' && query.get('mode') === 'drop'
const live = query.get('obs') === '1'
const source = new URL('/api/drops', new URL(tableUrl, location.href))
const volume = Number(query.get('volume') ?? 0.6)
const muted = query.get('mute') === '1' || query.get('sound') === '0' || !(volume > 0)

function preview(ms: number): Drop {
  const start = Math.floor(ms / 32000) * 32000
  const t = ms - start
  const base = { id: `preview-${start}`, provider: 'twitch' as const, entries: 0 }
  if (t < 10000) return { ...base, phase: 'reserved', name: 'Kuunvarjo', changedAt: start, endsAt: start + 10000 }
  if (t < 22000) return { ...base, phase: 'open', name: '', entries: Math.floor((t - 10000) / 650), changedAt: start + 10000, endsAt: start + 22000 }
  return { ...base, phase: 'won', name: 'Revontuli', entries: 18, changedAt: start + 22000, endsAt: start + 22000 }
}

function chime(drop: Drop, now: number) {
  if (muted || document.hidden) return
  try {
    if (!firstCue(drop, now, demo ? sessionStorage : localStorage)) return
    const audio = new AudioContext()
    const notes = drop.phase === 'won' ? [392, 493.88, 587.33, 783.99] : drop.phase === 'open' ? [587.33, 659.25] : [293.66, 440, 659.25]
    const start = audio.currentTime
    notes.forEach((hz, i) => {
      const at = start + i * 0.145
      const bell = audio.createOscillator(), envelope = audio.createGain()
      bell.frequency.value = hz
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(0.085 * Math.min(1, volume) ** 2, at + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.65)
      bell.connect(envelope).connect(audio.destination)
      bell.start(at); bell.stop(at + 1.7)
    })
    // Never queue a locked browser's old cues for the next interaction.
    const close = () => { void audio.close().catch(() => {}) }
    const timer = window.setTimeout(close, 2400)
    return () => { clearTimeout(timer); if (audio.state !== 'closed') close() }
  } catch { /* Storage or audio unavailable: leave the announcement visual only. */ }
}

function useDrop() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ now: 0, drop: null })
  useEffect(() => {
    const start = performance.now()
    if (demo) {
      const tick = () => {
        const now = performance.now() - start
        setSnapshot({ now, drop: preview(now) })
      }
      tick()
      const timer = setInterval(tick, 200)
      return () => clearInterval(timer)
    }
    if (!live) return
    let request: AbortController | undefined
    let tick: number | undefined
    async function poll() {
      request?.abort()
      const controller = request = new AbortController()
      const sent = performance.now()
      try {
        const response = await fetch(source, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal })
        if (!response.ok) return
        const { now, drop }: Snapshot = await response.json()
        if (controller.signal.aborted || !Number.isFinite(now)) return
        if (drop && (typeof drop.id !== 'string' || typeof drop.name !== 'string' || !['reserved', 'open', 'won', 'expired'].includes(drop.phase)
          || !Number.isFinite(drop.endsAt) || !Number.isFinite(drop.changedAt) || !Number.isInteger(drop.entries))) return
        clearInterval(tick)
        const synced = (sent + performance.now()) / 2
        const update = () => {
          const time = now + (performance.now() - synced)
          if (!frame(drop, time)) clearInterval(tick)
          setSnapshot({ drop, now: time })
        }
        if (drop) tick = window.setInterval(update, 200)
        update()
      } catch { /* An interrupted poll must not pause the deadline. */ }
    }
    void poll()
    const interval = setInterval(poll, 4000)
    return () => { request?.abort(); clearInterval(interval); clearInterval(tick) }
  }, [])
  return snapshot
}

function Relic() {
  return <div className="pd-relic" aria-hidden="true">
    <div className="pd-orbit" />
    <div className="pd-foil"><img alt="" src={packArt('usvavala')} /></div>
    {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 43) % 98}%`, top: `${(i * 19) % 93}%`, animationDelay: `${-i * .27}s` }} />)}
  </div>
}

function Title({ text }: { text: string }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.style.fontSize = ''
    if (node.scrollWidth > node.clientWidth) {
      node.style.fontSize = `${6.5 * node.clientWidth / node.scrollWidth}cqw`
    }
  }, [text])
  return <bdi className="pd-name" ref={ref}>{text}</bdi>
}

export default function PackDrop() {
  const { drop, now } = useDrop()
  const state = frame(drop, now)
  const visible = Boolean(state)
  useEffect(() => {
    if (drop && visible) return chime(drop, now)
  }, [drop?.id, drop?.phase, visible])
  if (!drop || !state) return null
  const { phase, provider, name, entries } = drop
  const open = phase === 'open', won = phase === 'won', expired = phase === 'expired'
  const title = open ? 'Avoin arvonta' : expired ? 'Aika päättyi' : name
  const message = open ? `Mukana ${entries} ${entries === 1 ? 'katsoja' : 'katsojaa'}` : won ? 'Voitit Usvavala-pakan!' : expired ? 'Pakka jäi lunastamatta' : 'Löysit Usvavala-pakan!'
  const clock = `${Math.floor(state.seconds / 60)}:${String(state.seconds % 60).padStart(2, '0')}`
  return <aside key={drop.id} className="pack-drop" data-phase={phase} data-leaving={state.leaving}>
    <div className="pd-body">
      <div className="pd-plate" />
      <Relic />
      <div className="pd-text" key={phase}>
        <div className="pd-label">Usvavala <span /> {provider === 'kick' ? 'Kick' : 'Twitch'}</div>
        <div role="status">
          <Title text={title} />
          <div className="pd-message">{message}</div>
        </div>
        {state.seconds > 0 ? <div className="pd-action">
          <span>Chattiin <strong>!claim</strong></span>
          <time data-urgent={state.seconds <= 5}>{clock}</time>
        </div> : <div className="pd-seal" />}
      </div>
    </div>
  </aside>
}
