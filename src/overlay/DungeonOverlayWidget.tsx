import { useEffect, useMemo, useRef, useState } from 'react'
import { tableUrl } from '../cards/practice'
import { starterHero, tiers } from '../cards/heroes.mjs'
import { starterDraft } from '../cards/equipment.mjs'
import { coins, DUNGEON_TIER_RULES, dungeonMemberFromDraft, simulateTieredRun } from '../dungeon/simulation.mjs'
import { DungeonStagePlayer, type LiveDungeonMember, type LiveDungeonState } from '../dungeon/DungeonStagePlayer'
import './drop/PackDrop.css'
import './DungeonOverlayWidget.css'

const query = new URLSearchParams(location.search)
const previewMode = query.get('preview') === '1' && query.get('mode') === 'dungeon-obs'
const liveObs = query.get('obs') === '1' && query.get('arena') !== '1'

function createDemoMembers(): LiveDungeonMember[] {
  const names = ['Kuunvarjo', 'Halla', 'Revontuli', 'Myrsky', 'Otava', 'Sointu']
  return names.map((name, i) => {
    const hero = { ...starterHero, id: `demo-${i}`, name: i < 2 ? 'Pihka' : 'Sointu', tier: i < 4 ? 3 : 2, packId: 'usvavala' }
    const draft = { ...starterDraft, player: name, hero, weapon: 'blade' }
    return {
      profileId: `demo-${i}`,
      name,
      heroId: hero.id,
      heroName: hero.name,
      tier: hero.tier,
      draft,
      stats: dungeonMemberFromDraft(draft, name, i),
    }
  })
}

function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Crisp emblem inside the PackDrop-style rune circle for Dungeon !join recruitment. */
function DungeonRelic({ tier, won }: { tier: number; won?: boolean }) {
  return (
    <div className="pd-relic dg-relic" aria-hidden="true">
      <div className="pd-orbit" />
      <div className="dg-relic-emblem">
        <span className="dg-relic-icon">{won === undefined ? '⚔' : won ? '🏆' : '💀'}</span>
        <span className="dg-relic-tier">TIER {tier}</span>
      </div>
      {Array.from({ length: 18 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 43) % 98}%`, top: `${(i * 19) % 93}%`, animationDelay: `${-i * .27}s` }} />
      ))}
    </div>
  )
}

export default function DungeonOverlayWidget() {
  const [dungeon, setDungeon] = useState<LiveDungeonState | null>(null)
  const [nowMs, setNowMs] = useState(Date.now)
  const clockOffsetRef = useRef(0)
  const demoOrigin = useRef(Date.now())

  // Precompute demo run once so preview NEVER re-simulates or remounts WebGL actors on every tick!
  const demoBundle = useMemo(() => {
    if (!previewMode) return null
    const members = createDemoMembers()
    const roster = members.map(m => m.stats)
    const sim = simulateTieredRun({ seed: 55, route: 1, biome: 'vault', maxTier: 3, roster })
    return {
      members,
      run: {
        ...sim,
        maxTier: sim.maxTier as 1 | 2 | 3,
        stages: sim.stages.map(st => ({ ...st, tier: st.tier as 1 | 2 | 3, biome: st.biome as 'vault' | 'forest' | 'desert' })),
        roster,
      },
    }
  }, [])

  useEffect(() => {
    if (previewMode && demoBundle) {
      const recruitDuration = 10000
      const runDuration = 28000
      const cycle = recruitDuration + runDuration
      let lastKey = ''
      const update = () => {
        const now = Date.now()
        setNowMs(now)
        const elapsed = now - demoOrigin.current
        const cycleIdx = Math.floor(elapsed / cycle)
        const cycleStart = demoOrigin.current + cycleIdx * cycle
        const t = elapsed - cycleIdx * cycle
        if (t < recruitDuration) {
          const shown = Math.min(6, Math.max(1, Math.floor(t / 1600) + 1))
          const key = `r-${cycleIdx}-${shown}`
          if (key === lastKey) return
          lastKey = key
          setDungeon({
            id: `demo-dg-${cycleIdx}`,
            phase: 'recruiting',
            leaderId: 'demo-0',
            leaderName: 'Kuunvarjo',
            biome: 'vault',
            biomeName: 'Seittiholvi',
            route: 1,
            maxTier: 3,
            entryCostCents: 100,
            maxPlayers: 6,
            createdAt: cycleStart,
            expiresAt: cycleStart + 300000,
            startedAt: 0,
            endsAt: 0,
            elapsedMs: 0,
            members: demoBundle.members.slice(0, shown),
            run: null,
            rewards: null,
          })
        } else {
          const key = `run-${cycleIdx}`
          if (key === lastKey) return
          lastKey = key
          const startedAt = cycleStart + recruitDuration
          setDungeon({
            id: `demo-dg-${cycleIdx}`,
            phase: 'running',
            leaderId: 'demo-0',
            leaderName: 'Kuunvarjo',
            biome: 'vault',
            biomeName: 'Seittiholvi',
            route: 1,
            maxTier: 3,
            entryCostCents: 100,
            maxPlayers: 6,
            createdAt: cycleStart,
            expiresAt: 0,
            startedAt,
            endsAt: startedAt + demoBundle.run.totalDuration,
            elapsedMs: 0,
            members: demoBundle.members,
            run: demoBundle.run,
            rewards: null,
          })
        }
      }
      update()
      const timer = window.setInterval(update, 500)
      return () => clearInterval(timer)
    }
    if (!liveObs) return
    let active = true
    let pollTimer = 0
    const endpoint = new URL(tableUrl, location.href)
    endpoint.searchParams.set('dungeon', '1')
    const poll = async () => {
      let hasDungeon = false
      try {
        const res = await fetch(endpoint.href, { method: 'GET', credentials: 'omit', cache: 'no-store' })
        if (res.ok && active) {
          const data = await res.json() as { now?: number; dungeon?: LiveDungeonState | null }
          if (active) {
            if (Number.isFinite(data.now)) clockOffsetRef.current = Number(data.now) - Date.now()
            const next = data.dungeon ?? null
            hasDungeon = Boolean(next)
            setDungeon(prev => {
              if (!prev && !next) return prev
              // Avoid triggering unnecessary re-renders during running phase if same run ID & phase.
              if (prev && next && prev.id === next.id && prev.phase === 'running' && next.phase === 'running') {
                return prev
              }
              return next
            })
          }
        }
      } catch { /* retry next poll */ }
      if (active) {
        pollTimer = window.setTimeout(() => void poll(), hasDungeon ? 2000 : 3500)
      }
    }
    void poll()
    return () => { active = false; clearTimeout(pollTimer) }
  }, [demoBundle])

  useEffect(() => {
    if (previewMode || !dungeon) return
    setNowMs(Date.now())
    const clockTimer = window.setInterval(() => setNowMs(Date.now()), 250)
    return () => clearInterval(clockTimer)
  }, [Boolean(dungeon)])

  if (!dungeon) return null

  const serverNow = previewMode ? nowMs : nowMs + clockOffsetRef.current

  if (dungeon.phase === 'recruiting') {
    if (dungeon.expiresAt > 0 && serverNow >= dungeon.expiresAt + 1200) return null
    const remaining = Math.max(0, dungeon.expiresAt - serverNow)
    const visibleChips = dungeon.members.slice(0, 3)
    const more = Math.max(0, dungeon.members.length - visibleChips.length)
    return (
      <aside key={dungeon.id} className="pack-drop dg-obs-packdrop" data-phase="open" data-anchor="bottom-right" data-leaving={remaining <= 750 ? 'true' : undefined} aria-label="Luolastoryhmä haussa">
        <div className="pd-body">
          <div className="pd-plate" />
          <DungeonRelic tier={dungeon.maxTier} />
          <div className="pd-text">
            <div className="pd-label">Luolasto <span /> Tier 1–{dungeon.maxTier}</div>
            <div role="status">
              <bdi className="pd-name">{dungeon.biomeName}</bdi>
              <div className="pd-message">
                Etsitään ryhmää ({dungeon.members.length}/{dungeon.maxPlayers}) · 1 kolikko
              </div>
            </div>
            <div className="pd-action">
              <span>Chattiin <strong>!join</strong></span>
              <time data-urgent={remaining <= 15000}>{formatClock(remaining)}</time>
            </div>
            <div className="pd-dice-race dg-join-chips">
              {visibleChips.map(m => (
                <span key={m.profileId} className="pd-dice-chip" data-rank={m.profileId === dungeon.leaderId ? 1 : undefined}>
                  <b>{m.profileId === dungeon.leaderId ? '👑' : tiers[m.tier]?.label?.[0] ?? 'C'}</b>
                  <bdi>{m.name}</bdi>
                </span>
              ))}
              {more > 0 && <span className="pd-dice-more">+{more}</span>}
            </div>
          </div>
        </div>
      </aside>
    )
  }

  if (dungeon.phase === 'running' && dungeon.run) {
    if (dungeon.endsAt > 0 && serverNow >= dungeon.endsAt + 1200) return null
    const runLeaving = dungeon.endsAt > 0 && dungeon.endsAt - serverNow <= 750
    return (
      <aside className="dg-obs-mini-transparent" data-leaving={runLeaving ? 'true' : undefined} aria-label="Luolastoretki käynnissä">
        <div className="dg-obs-mini-stage">
          <DungeonStagePlayer dungeon={dungeon} compact clockOffsetMs={previewMode ? 0 : clockOffsetRef.current} />
        </div>
      </aside>
    )
  }

  if (dungeon.phase === 'finished' && dungeon.run) {
    if (dungeon.endsAt > 0 && serverNow >= dungeon.endsAt + 400) return null
    const doneLeaving = dungeon.endsAt > 0 && dungeon.endsAt - serverNow <= 750
    const tierRule = DUNGEON_TIER_RULES[dungeon.run.maxTier] ?? DUNGEON_TIER_RULES[1]
    return (
      <aside key={`${dungeon.id}-done`} className="pack-drop dg-obs-packdrop" data-phase="won" data-anchor="bottom-right" data-leaving={doneLeaving ? 'true' : undefined} aria-label="Luolaston tulos">
        <div className="pd-body">
          <div className="pd-plate" />
          <DungeonRelic tier={dungeon.maxTier} won={dungeon.run.won} />
          <div className="pd-text">
            <div className="pd-label">Luolasto <span /> Tier {dungeon.run.clearedTiers}/{dungeon.maxTier}</div>
            <div role="status">
              <bdi className="pd-name">{dungeon.run.won ? 'Luolasto läpäisty!' : 'Ryhmä kaatui'}</bdi>
              <div className="pd-message">
                {dungeon.run.won
                  ? `Jokaiselle ${coins(tierRule.rewardCoinsCents)}+ 🪙 (${dungeon.members.length} pelaajaa)`
                  : `${dungeon.biomeName} · Tier ${Math.max(1, dungeon.run.clearedTiers)}/${dungeon.maxTier}`}
              </div>
            </div>
            <div className="pd-seal" />
          </div>
        </div>
      </aside>
    )
  }

  return null
}
