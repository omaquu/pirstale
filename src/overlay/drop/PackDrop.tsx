import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { tableUrl } from '../../cards/practice'
import type { OverlayRules } from '../../admin/rules'
import { LootChestVisual, type ActiveDiceVisual } from './LootChestVisual'
import { DICE_STEP_MS, firstCue, frame } from './timing.mjs'
import './PackDrop.css'

type DiceEntry = { name: string; roll: number }
type DropReward = {
  kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'
  totalCents?: number
  shareCents?: number
  winners?: number
  packId?: string
  label?: string
  winningRoll?: number
  totalRollers?: number
  rolls?: DiceEntry[]
  feed?: DiceEntry[]
}
type Drop = {
  id: string; phase: 'reserved' | 'open' | 'won' | 'expired'; name: string
  endsAt: number; changedAt: number; entries: number; provider: 'twitch' | 'kick' | 'both'
  packKind?: 'usvavala' | 'weapons' | 'equipment'
  packLabel?: string
  topRolls?: DiceEntry[]
  latestRoll?: { name: string; roll: number; rolledAt: number } | null
  reward?: DropReward | null
}
type ChestLootItem = { kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'; cents?: number; packId?: string; label: string }
type ChestAlert = {
  id: string
  kind: 'found' | 'opened'
  name: string
  provider?: 'twitch' | 'kick' | 'both'
  chests?: number
  maxChests?: number
  count?: number
  items?: ChestLootItem[]
  changedAt: number
  endsAt: number
}
type Snapshot = { now: number; drop: Drop | null; chestAlert?: ChestAlert | null; overlay?: OverlayRules }
const query = new URLSearchParams(location.search)
const demo = query.get('preview') === '1' && query.get('mode') === 'drop'
const demoRewardParam = query.get('reward')
const live = query.get('obs') === '1' || (query.get('mode') === 'drop' && !demo)
const source = (() => {
  const u = new URL(tableUrl, location.href)
  u.searchParams.set('drops', '1')
  return u
})()
const volume = Number(query.get('volume') ?? 0.6)
const muted = query.get('mute') === '1' || query.get('sound') === '0' || !(volume > 0)
const formatCoins = (value: number) => new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

const DEMO_ROLLS_PACK: DiceEntry[] = [
  { name: 'Revontuli', roll: 94 },
  { name: 'Myrsky', roll: 87 },
  { name: 'Kuura', roll: 73 },
]
const DEMO_FEED_PACK: DiceEntry[] = [
  { name: 'Sumu', roll: 34 },
  { name: 'Vaski', roll: 58 },
  { name: 'Sointu', roll: 66 },
  { name: 'Kuura', roll: 73 },
  { name: 'Myrsky', roll: 87 },
  { name: 'Revontuli', roll: 94 },
]
const DEMO_ROLLS_USVAVALA: DiceEntry[] = [
  { name: 'Kuunvarjo', roll: 98 },
  { name: 'Halla', roll: 91 },
  { name: 'Otava', roll: 79 },
]
const DEMO_FEED_USVAVALA: DiceEntry[] = [
  { name: 'Kajo', roll: 29 },
  { name: 'Sara', roll: 52 },
  { name: 'Luoto', roll: 71 },
  { name: 'Otava', roll: 79 },
  { name: 'Halla', roll: 91 },
  { name: 'Kuunvarjo', roll: 98 },
]

function preview(ms: number): Drop {
  const period = 24000
  const openDuration = 8500
  const start = Math.floor(ms / period) * period
  const cycle = demoRewardParam === 'usvavala' ? 0
    : demoRewardParam === 'weapons' || demoRewardParam === 'arsenal' ? 1
    : demoRewardParam === 'equipment' ? 2
    : Math.floor(ms / period) % 3
  const packKind = cycle === 0 ? 'usvavala' : cycle === 1 ? 'weapons' : 'equipment'
  const packLabel = cycle === 0 ? 'Usvavala-hahmopakka' : cycle === 1 ? 'Arsenal-korttipakka' : 'Equipment-korttipakka'
  const feed = cycle === 0 ? DEMO_FEED_USVAVALA : DEMO_FEED_PACK
  const rolls = cycle === 0 ? DEMO_ROLLS_USVAVALA : DEMO_ROLLS_PACK
  const t = ms - start
  const base = { id: `preview-${start}`, provider: 'both' as const, packKind: packKind as 'usvavala' | 'weapons' | 'equipment', packLabel }
  if (t < openDuration) {
    const shownCount = Math.min(feed.length, Math.floor(t / 1300) + 1)
    const soFar = feed.slice(0, shownCount)
    const latest = soFar[soFar.length - 1]
    const topRolls = [...soFar].sort((a, b) => b.roll - a.roll).slice(0, 3)
    return {
      ...base,
      phase: 'open',
      name: '',
      entries: shownCount,
      changedAt: start,
      endsAt: start + openDuration,
      topRolls,
      latestRoll: latest ? { name: latest.name, roll: latest.roll, rolledAt: start + (shownCount - 1) * 1300 } : null,
      reward: null,
    }
  }
  const winner = rolls[0]
  return {
    ...base,
    phase: 'won',
    name: winner.name,
    entries: 18,
    changedAt: start + openDuration,
    endsAt: start + period,
    reward: { kind: packKind, packId: packKind, label: packLabel, winners: 1, winningRoll: winner.roll, totalRollers: 18, rolls, feed },
  }
}

/** Play heroic brassy fanfare for hero card pack (Usvavala). */
function playHeroFanfare(audio: AudioContext, start: number, gainBase: number) {
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(2400, start)
  filter.frequency.exponentialRampToValueAtTime(1600, start + 2.4)
  filter.connect(audio.destination)

  // Heroic RPG trumpet motif: G4 -> C5 -> E5 -> G5 (pickup) + grand triumphant C5-E5-G5-C6 chord
  const motif: Array<[number, number, number, number]> = [
    [392.00, 0.00, 0.14, 0.72],
    [523.25, 0.13, 0.14, 0.80],
    [659.25, 0.26, 0.14, 0.88],
    [783.99, 0.40, 0.24, 0.95],
    [659.25, 0.62, 0.14, 0.78],
    [783.99, 0.75, 0.14, 0.90],
  ]
  for (const [hz, offset, dur, amp] of motif) {
    const at = start + offset
    const brass = audio.createOscillator(), body = audio.createOscillator(), env = audio.createGain()
    brass.type = 'sawtooth'
    body.type = 'triangle'
    brass.frequency.value = hz
    body.frequency.value = hz * 0.5
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(gainBase * 0.72 * amp, at + 0.02)
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.18)
    brass.connect(env)
    body.connect(env)
    env.connect(filter)
    brass.start(at); brass.stop(at + dur + 0.22)
    body.start(at); body.stop(at + dur + 0.22)
  }

  const chordAt = start + 0.90
  const chord = [523.25, 659.25, 783.99, 1046.50]
  chord.forEach((hz, idx) => {
    const brass = audio.createOscillator(), shimmer = audio.createOscillator(), env = audio.createGain()
    brass.type = 'sawtooth'
    shimmer.type = 'sine'
    brass.frequency.value = hz
    shimmer.frequency.value = hz * 2
    const level = gainBase * (idx === 3 ? 0.52 : 0.42)
    env.gain.setValueAtTime(0.0001, chordAt)
    env.gain.linearRampToValueAtTime(level, chordAt + 0.04)
    env.gain.setValueAtTime(level * 0.85, chordAt + 0.55)
    env.gain.exponentialRampToValueAtTime(0.0001, chordAt + 1.85)
    brass.connect(env)
    shimmer.connect(env)
    env.connect(filter)
    brass.start(chordAt); brass.stop(chordAt + 1.9)
    shimmer.start(chordAt); shimmer.stop(chordAt + 1.9)
  })
  return 3100
}

/** Play crisp crystalline/forged pack chime for Equipment & Arsenal card packs. */
function playBoosterPackChime(audio: AudioContext, start: number, gainBase: number) {
  const sparkle: Array<[number, number, number]> = [
    [587.33, 0.00, 0.78],  // D5
    [739.99, 0.085, 0.84], // F#5
    [880.00, 0.17, 0.92],  // A5
    [1174.66, 0.26, 1.0],  // D6
    [1479.98, 0.36, 0.78], // F#6
    [1760.00, 0.46, 0.62], // A6
  ]
  for (const [hz, offset, amp] of sparkle) {
    const at = start + offset
    const main = audio.createOscillator(), overtone = audio.createOscillator(), env = audio.createGain()
    main.type = 'triangle'
    overtone.type = 'sine'
    main.frequency.value = hz
    overtone.frequency.value = hz * 1.5
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(gainBase * 0.92 * amp, at + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 1.15)
    main.connect(env)
    overtone.connect(env)
    env.connect(audio.destination)
    main.start(at); main.stop(at + 1.2)
    overtone.start(at); overtone.stop(at + 1.2)
  }
  return 2100
}

function playItemChime(kind: 'coin' | 'usvavala' | 'weapons' | 'equipment' | 'found') {
  if (muted || document.hidden) return
  try {
    const audio = new AudioContext()
    const start = audio.currentTime
    const gainBase = 0.085 * Math.min(1, volume) ** 2
    let closeAfterMs = 2400
    if (kind === 'usvavala') {
      closeAfterMs = playHeroFanfare(audio, start, gainBase)
    } else if (kind === 'equipment' || kind === 'weapons') {
      closeAfterMs = playBoosterPackChime(audio, start, gainBase)
    } else {
      const notes = kind === 'found' ? [587.33, 659.25, 880] : [392, 493.88, 587.33, 783.99]
      notes.forEach((hz, i) => {
        const at = start + i * 0.135
        const bell = audio.createOscillator(), envelope = audio.createGain()
        bell.frequency.value = hz
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(gainBase, at + 0.025)
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.55)
        bell.connect(envelope).connect(audio.destination)
        bell.start(at); bell.stop(at + 1.6)
      })
    }
    const close = () => { void audio.close().catch(() => {}) }
    const timer = window.setTimeout(close, closeAfterMs)
    return () => { clearTimeout(timer); if (audio.state !== 'closed') close() }
  } catch { /* Audio unavailable */ }
}

function chime(drop: Drop, now: number) {
  if (muted || document.hidden) return
  try {
    if (!firstCue(drop, now, demo ? sessionStorage : localStorage)) return
    const audio = new AudioContext()
    const start = audio.currentTime
    const gainBase = 0.085 * Math.min(1, volume) ** 2
    let closeAfterMs = 2400

    if (drop.phase === 'won' && drop.reward?.kind === 'usvavala') {
      closeAfterMs = playHeroFanfare(audio, start, gainBase)
    } else if (drop.phase === 'won' && (drop.reward?.kind === 'equipment' || drop.reward?.kind === 'weapons')) {
      closeAfterMs = playBoosterPackChime(audio, start, gainBase)
    } else {
      // Coin win (keep current chime) & open/reserved cues
      const notes = drop.phase === 'won' ? [392, 493.88, 587.33, 783.99] : drop.phase === 'open' ? [587.33, 659.25] : [293.66, 440, 659.25]
      notes.forEach((hz, i) => {
        const at = start + i * 0.145
        const bell = audio.createOscillator(), envelope = audio.createGain()
        bell.frequency.value = hz
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(gainBase, at + 0.025)
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.65)
        bell.connect(envelope).connect(audio.destination)
        bell.start(at); bell.stop(at + 1.7)
      })
    }

    const close = () => { void audio.close().catch(() => {}) }
    const timer = window.setTimeout(close, closeAfterMs)
    return () => { clearTimeout(timer); if (audio.state !== 'closed') close() }
  } catch { /* Storage or audio unavailable: leave the announcement visual only. */ }
}

function useDrop() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ now: 0, drop: null })
  useEffect(() => {
    const start = performance.now()
    if (demo) {
      let overlayCfg: OverlayRules | undefined
      void fetch(source, { method: 'GET', credentials: 'omit', cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then((data: Snapshot | null) => { if (data?.overlay) overlayCfg = data.overlay })
        .catch(() => {})
      const tick = () => {
        const now = performance.now() - start
        setSnapshot({ now, drop: preview(now), overlay: overlayCfg })
      }
      tick()
      const timer = setInterval(tick, 60)
      return () => clearInterval(timer)
    }
    if (!live) return
    let request: AbortController | undefined
    let tick: number | undefined
    let lastWake = -Infinity
    async function poll(wake = false) {
      // Slow responses may outlive one poll interval. Only a source wake supersedes them.
      if (request && !wake) return
      request?.abort()
      const controller = request = new AbortController()
      const deadline = window.setTimeout(() => controller.abort(), 6000)
      const sent = performance.now()
      try {
        const response = await fetch(source, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal })
        if (!response.ok) return
        const { now, drop, chestAlert, overlay }: Snapshot = await response.json()
        if (controller.signal.aborted || !Number.isFinite(now)) return
        if (drop && (typeof drop.id !== 'string' || typeof drop.name !== 'string' || !['reserved', 'open', 'won', 'expired'].includes(drop.phase)
          || !Number.isFinite(drop.endsAt) || !Number.isFinite(drop.changedAt) || !Number.isInteger(drop.entries))) return
        clearInterval(tick)
        const synced = (sent + performance.now()) / 2
        const validChest = chestAlert && typeof chestAlert.id === 'string' && Number.isFinite(chestAlert.endsAt) && Number.isFinite(chestAlert.changedAt) ? chestAlert : null
        const update = () => {
          const time = now + (performance.now() - synced)
          const activeChest = validChest && validChest.endsAt > time ? validChest : null
          if (!frame(drop, time) && !activeChest) clearInterval(tick)
          setSnapshot((prev) => {
            if (!drop && !activeChest && !prev.drop && !prev.chestAlert) return prev
            return { drop, chestAlert: activeChest, now: time, overlay }
          })
        }
        if (drop || validChest) tick = window.setInterval(update, 60)
        update()
      } catch { /* An interrupted poll must not pause the deadline. */ }
      finally {
        clearTimeout(deadline)
        if (request === controller) request = undefined
      }
    }
    const wake = (event: Event) => {
      if (event.type === 'pageshow' && !(event as PageTransitionEvent).persisted) return
      if (event.type.startsWith('obsSource')) {
        const detail = (event as CustomEvent).detail
        if (detail?.active === false || detail?.visible === false) return
      } else if (document.hidden) return
      const now = performance.now()
      if (now - lastWake < 350) return
      lastWake = now
      void poll(true)
    }
    const events = ['online', 'pageshow', 'obsSourceVisibleChanged', 'obsSourceActiveChanged']
    events.forEach(name => window.addEventListener(name, wake))
    document.addEventListener('visibilitychange', wake)
    void poll()
    const interval = window.setInterval(() => void poll(), 2000)
    return () => {
      events.forEach(name => window.removeEventListener(name, wake))
      document.removeEventListener('visibilitychange', wake)
      request?.abort(); clearInterval(interval); clearInterval(tick)
    }
  }, [])
  return snapshot
}

function Relic({
  open,
  reward,
  activeDice = null,
  packOnly = false,
  packKind,
  idleDice = false,
}: {
  open: boolean
  reward?: DropReward | null
  activeDice?: ActiveDiceVisual
  packOnly?: boolean
  packKind?: 'usvavala' | 'weapons' | 'equipment'
  idleDice?: boolean
}) {
  return <div className="pd-relic" aria-hidden="true">
    <div className="pd-orbit" />
    <LootChestVisual open={open} reward={reward} activeDice={activeDice} packOnly={packOnly} packKind={packKind} idleDice={idleDice} />
    {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 43) % 98}%`, top: `${(i * 19) % 93}%`, animationDelay: `${-i * .27}s` }} />)}
  </div>
}

function Title({ text }: { text: string }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.style.fontSize = ''
    if (node.scrollWidth > node.clientWidth) {
      node.style.fontSize = `${6.2 * node.clientWidth / node.scrollWidth}cqw`
    }
  }, [text])
  return <bdi className="pd-name" ref={ref}>{text}</bdi>
}

function DiceRaceBar({ reward, elapsedMs }: { reward: DropReward; elapsedMs: number }) {
  const feed = reward.feed?.length ? reward.feed : (reward.rolls ?? []).slice().reverse()
  if (!feed.length) return null
  const totalRollMs = feed.length * DICE_STEP_MS
  const settled = elapsedMs >= totalRollMs
  const stepIndex = Math.min(feed.length - 1, Math.floor(elapsedMs / DICE_STEP_MS))
  const stepProgress = settled ? 1 : (elapsedMs % DICE_STEP_MS) / DICE_STEP_MS
  // Lock each player's number beside their name right as the 3D die finishes gliding toward them.
  const lockedCount = settled
    ? feed.length
    : Math.min(feed.length, stepIndex + (stepProgress >= 0.72 ? 1 : 0))
  const visibleRolls = feed.slice(0, lockedCount)
  const leaderboard = [...visibleRolls].sort((a, b) => b.roll - a.roll).slice(0, 3)
  const latest = visibleRolls[visibleRolls.length - 1]
  const rollingEntry = !settled ? feed[stepIndex] : null
  const total = reward.totalRollers ?? Math.max(feed.length, leaderboard.length)
  const others = Math.max(0, total - leaderboard.length)

  return (
    <div className="pd-dice-race" data-settled={settled || undefined}>
      {rollingEntry && stepProgress < 0.72 && (
        <span className="pd-dice-chip pd-dice-rolling" data-fresh="true">
          <b>🎲 {stepProgress >= 0.42 ? rollingEntry.roll : '…'}</b>
          <bdi>{rollingEntry.name}</bdi>
        </span>
      )}
      {leaderboard.map((entry, idx) => (
        <span
          key={`${entry.name}-${entry.roll}`}
          className="pd-dice-chip"
          data-rank={idx + 1}
          data-fresh={(!settled && entry === latest) || undefined}
        >
          <b>{idx === 0 && settled ? '👑' : '🎲'} {entry.roll}</b>
          <bdi>{entry.name}</bdi>
        </span>
      ))}
      {settled && others > 0 && <span className="pd-dice-more">+{others}</span>}
    </div>
  )
}

function clampDropOffsets(anchor: string, rawX: number, rawY: number): [number, number] {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  const x = anchor.includes('right') ? clamp(rawX, -64, 2)
    : anchor.includes('left') ? clamp(rawX, -2, 64)
    : clamp(rawX, -33, 33)
  const y = anchor.startsWith('bottom') ? clamp(rawY, -72, 3) : clamp(rawY, -3, 72)
  return [x, y]
}

function dropPositionStyle(overlay?: OverlayRules): CSSProperties | undefined {
  if (!overlay) return undefined
  const anchor = overlay.dropAnchor ?? 'top-right'
  const [x, y] = clampDropOffsets(anchor, overlay.dropOffsetX ?? 0, overlay.dropOffsetY ?? 0)
  const scale = overlay.dropScale ?? 1
  const baseTranslate = anchor === 'top-center' || anchor === 'bottom-center' ? 'translateX(-50%) ' : ''
  const originX = anchor.includes('left') ? 'left' : anchor.includes('right') ? 'right' : 'center'
  const originY = anchor.startsWith('bottom') ? 'bottom' : 'top'
  return {
    transform: `${baseTranslate}translate(${x}vw, ${y}vh) scale(${scale})`,
    transformOrigin: `${originX} ${originY}`,
  }
}

export default function PackDrop() {
  const { drop, chestAlert, now, overlay } = useDrop()
  const state = frame(drop, now)
  const visible = Boolean(state)
  const dropBusy = Boolean(visible && drop?.phase !== 'expired')
  const activeChest = !dropBusy && chestAlert && chestAlert.endsAt > now ? chestAlert : null
  const openedItems = activeChest?.kind === 'opened' ? (activeChest.items ?? []) : []
  const openedAge = activeChest?.kind === 'opened' ? Math.max(0, now - activeChest.changedAt) : 0
  const itemIdx = openedItems.length > 0 ? Math.min(openedItems.length - 1, Math.floor(openedAge / 3000)) : 0
  const currentLoot = openedItems[itemIdx] ?? null

  useEffect(() => {
    if (drop && visible) return chime(drop, now)
  }, [drop?.id, drop?.phase, visible])

  const lastPlayedChestCue = useRef('')
  // Chests and rolls share one persistent OBS source. Register every hook
  // before the chest branch so switching alerts cannot unmount the poller.
  const lastLiveRollKey = useRef('')
  const liveRollAnimRef = useRef<{ name: string; roll: number; startedAt: number; seq: number } | null>(null)
  useEffect(() => {
    if (!activeChest) return
    const cueKey = activeChest.kind === 'found' ? `${activeChest.id}:found` : `${activeChest.id}:item:${itemIdx}`
    if (lastPlayedChestCue.current === cueKey) return
    lastPlayedChestCue.current = cueKey
    return playItemChime(activeChest.kind === 'found' ? 'found' : (currentLoot?.kind ?? 'coin'))
  }, [activeChest?.id, activeChest?.kind, itemIdx])

  if (activeChest) {
    const anchor = overlay?.dropAnchor ?? 'top-right'
    const isFound = activeChest.kind === 'found'
    const secsLeft = Math.max(0, Math.ceil((activeChest.endsAt - now) / 1000))
    const leaving = activeChest.endsAt - now <= 500
    const providerLabel = activeChest.provider === 'kick' ? 'Kick' : activeChest.provider === 'both' ? 'Twitch & Kick' : 'Twitch'
    const rewardForVisual: DropReward | null = !isFound && currentLoot
      ? {
          kind: currentLoot.kind,
          totalCents: currentLoot.cents ?? 100,
          shareCents: currentLoot.cents ?? 100,
          winners: 1,
          packId: currentLoot.packId,
          label: currentLoot.label,
        }
      : null
    const headerLabel = isFound ? 'Katsoja-arkku' : (openedItems.length > 1 ? `Aarrearkku ${itemIdx + 1}/${openedItems.length}` : 'Aarrearkku')
    const messageText = isFound
      ? `LÖYSI ARKUN! (${activeChest.chests ?? 1}/${activeChest.maxChests ?? 3})`
      : (openedItems.length > 1
          ? `AVASI ${openedItems.length} ARKKUA · ${currentLoot?.label ?? ''}`
          : `AVASI LAATIKON · ${currentLoot?.label ?? ''}`)
    return <aside key={`${activeChest.id}-${isFound ? 'f' : itemIdx}`} className="pack-drop" data-phase={isFound ? 'open' : 'won'} data-leaving={leaving} data-anchor={anchor} style={dropPositionStyle(overlay)}>
      <div className="pd-body">
        <div className="pd-plate" />
        <Relic open={!isFound} reward={rewardForVisual} />
        <div className="pd-text" key={`${activeChest.kind}-${itemIdx}`}>
          <div className="pd-label">{headerLabel} <span /> {providerLabel}</div>
          <div role="status">
            <Title text={activeChest.name || 'Seikkailija'} />
            <div className="pd-message">{messageText}</div>
          </div>
          {isFound ? (
            <div className="pd-action">
              <span>Chattiin <strong>!open</strong></span>
              <time data-urgent={secsLeft <= 3}>0:{String(secsLeft).padStart(2, '0')}</time>
            </div>
          ) : openedItems.length > 1 ? (
            <div className="pd-dice-race" data-settled="true">
              {openedItems.map((it, i) => (
                <span key={i} className="pd-dice-chip" data-rank={i === itemIdx ? 1 : 2} data-fresh={i === itemIdx || undefined}>
                  <b>#{i + 1}</b>
                  <bdi>{it.label}</bdi>
                </span>
              ))}
            </div>
          ) : <div className="pd-seal" />}
        </div>
      </div>
    </aside>
  }

  const latestRollKey = drop?.phase === 'open' && drop.latestRoll
    ? `${drop.id}:${drop.latestRoll.name}:${drop.latestRoll.roll}:${drop.latestRoll.rolledAt}`
    : ''
  if (latestRollKey && latestRollKey !== lastLiveRollKey.current && drop?.latestRoll) {
    lastLiveRollKey.current = latestRollKey
    liveRollAnimRef.current = {
      name: drop.latestRoll.name,
      roll: drop.latestRoll.roll,
      startedAt: now,
      seq: (liveRollAnimRef.current?.seq ?? 0) + 1,
    }
  } else if (drop?.phase !== 'open') {
    liveRollAnimRef.current = null
  }

  if (!drop || !state) return null
  const { phase, provider, name, entries, reward } = drop
  const open = phase === 'open', won = phase === 'won', expired = phase === 'expired'
  const packKind: 'usvavala' | 'weapons' | 'equipment' = drop.packKind
    ?? (reward?.kind === 'usvavala' || reward?.kind === 'weapons' || reward?.kind === 'equipment' ? reward.kind : 'equipment')
  const packLabel = drop.packLabel
    ?? (packKind === 'usvavala' ? 'Usvavala-hahmopakka' : packKind === 'weapons' ? 'Arsenal-korttipakka' : 'Equipment-korttipakka')
  const wonAge = won ? Math.max(0, now - drop.changedAt) : 0
  const isPackWin = Boolean(reward && (reward.kind === 'usvavala' || reward.kind === 'weapons' || reward.kind === 'equipment'))
  const diceFeed = reward?.feed?.length ? reward.feed : (reward?.rolls ? reward.rolls.slice().reverse() : [])
  const hasDiceRace = Boolean(won && isPackWin && diceFeed.length > 0)
  const totalRollMs = diceFeed.length * DICE_STEP_MS
  const raceSettled = !hasDiceRace || wonAge >= totalRollMs
  const LIVE_ROLL_MS = 2200
  const activeDice: ActiveDiceVisual = (() => {
    if (open && liveRollAnimRef.current) {
      const elapsed = Math.max(0, now - liveRollAnimRef.current.startedAt)
      if (elapsed < LIVE_ROLL_MS) {
        const leader = drop.topRolls?.[0]
        return {
          name: liveRollAnimRef.current.name,
          roll: liveRollAnimRef.current.roll,
          stepIndex: liveRollAnimRef.current.seq,
          stepProgress: elapsed / LIVE_ROLL_MS,
          isWinner: Boolean(leader && leader.name === liveRollAnimRef.current.name && leader.roll === liveRollAnimRef.current.roll),
        }
      }
    }
    if (!hasDiceRace || raceSettled) return null
    const stepIndex = Math.min(diceFeed.length - 1, Math.floor(wonAge / DICE_STEP_MS))
    const entry = diceFeed[stepIndex]
    if (!entry) return null
    return {
      name: entry.name,
      roll: entry.roll,
      stepIndex,
      stepProgress: (wonAge % DICE_STEP_MS) / DICE_STEP_MS,
      isWinner: stepIndex === diceFeed.length - 1,
    }
  })()

  const liveLeader = drop.topRolls?.[0]
  let title = name || packLabel
  let message = 'Kirjoita chattiin !roll'
  if (open) {
    title = packLabel
    message = liveLeader
      ? `👑 Johdossa ${liveLeader.roll} (${liveLeader.name}) · ${entries} ${entries === 1 ? 'heitto' : 'heittoa'}`
      : 'Heitä noppaa (1–100) korttipakasta!'
  } else if (expired) {
    title = 'Aika päättyi'
    message = `${packLabel} jäi lunastamatta`
  } else if (won) {
    if (reward?.kind === 'coin') {
      if ((reward.winners ?? 1) === 1) {
        title = name || 'Voittaja'
        message = 'Voitit 1 kolikon!'
      } else {
        title = '1 kolikko jaettu'
        message = `${reward.winners} pelaajaa · ${formatCoins((reward.shareCents ?? 0) / 100)} / hlö`
      }
    } else if (reward?.kind === 'weapons') {
      title = raceSettled ? (name || 'Voittaja') : 'Nopanheitto…'
      message = 'Arsenal-korttipakka!'
    } else if (reward?.kind === 'equipment') {
      title = raceSettled ? (name || 'Voittaja') : 'Nopanheitto…'
      message = 'Equipment-korttipakka!'
    } else {
      title = raceSettled ? (name || 'Voittaja') : 'Nopanheitto…'
      message = 'Usvavala-hahmopakka!'
    }
  }
  const clock = `${Math.floor(state.seconds / 60)}:${String(state.seconds % 60).padStart(2, '0')}`
  const anchor = overlay?.dropAnchor ?? 'top-right'
  const providerLabel = provider === 'both' ? 'Twitch & Kick' : provider === 'kick' ? 'Kick' : 'Twitch'
  return <aside key={drop.id} className="pack-drop" data-phase={phase} data-leaving={state.leaving} data-anchor={anchor} style={dropPositionStyle(overlay)}>
    <div className="pd-body">
      <div className="pd-plate" />
      <Relic open={won} reward={reward} activeDice={activeDice} packOnly packKind={packKind} idleDice={open && !activeDice} />
      <div className="pd-text" key={phase}>
        <div className="pd-label">🎲 Korttipakkajako <span /> {providerLabel}</div>
        <div role="status">
          <Title text={title} />
          <div className="pd-message">{message}</div>
        </div>
        {state.seconds > 0 ? <div className="pd-action">
          <span>Chattiin <strong>!roll</strong></span>
          <time data-urgent={state.seconds <= 5}>{clock}</time>
        </div> : hasDiceRace && reward ? <DiceRaceBar reward={reward} elapsedMs={wonAge} /> : <div className="pd-seal" />}
      </div>
    </div>
  </aside>
}
