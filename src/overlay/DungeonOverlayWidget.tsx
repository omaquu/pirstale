import { useEffect, useState } from 'react'
import { tableUrl } from '../cards/practice'
import { tiers } from '../cards/heroes.mjs'
import { starterDraft } from '../cards/equipment.mjs'
import { starterHero } from '../cards/heroes.mjs'
import { dungeonMemberFromDraft, simulateTieredRun } from '../dungeon/simulation.mjs'
import { DungeonStagePlayer, type LiveDungeonState } from '../dungeon/DungeonStagePlayer'
import './DungeonOverlayWidget.css'

const query = new URLSearchParams(location.search)
const previewMode = query.get('preview') === '1' && query.get('mode') === 'dungeon-obs'
const liveObs = query.get('obs') === '1' && query.get('arena') !== '1'

function buildDemoDungeon(ms: number): LiveDungeonState {
  const cycleMs = 36000
  const start = Math.floor(ms / cycleMs) * cycleMs
  const t = ms - start
  const now = Date.now()
  const names = ['Kuunvarjo', 'Halla', 'Revontuli', 'Myrsky', 'Otava', 'Sointu']
  const members = names.map((name, i) => {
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
  if (t < 11000) {
    const shown = Math.min(6, Math.max(1, Math.floor(t / 1800) + 1))
    return {
      id: `demo-dg-${start}`,
      phase: 'recruiting',
      leaderId: 'demo-0',
      leaderName: 'Kuunvarjo',
      biome: 'vault',
      biomeName: 'Seittiholvi',
      route: 1,
      maxTier: 3,
      entryCostCents: 100,
      maxPlayers: 6,
      createdAt: now - t,
      expiresAt: now + (300000 - t),
      startedAt: 0,
      endsAt: 0,
      elapsedMs: 0,
      members: members.slice(0, shown),
      run: null,
      rewards: null,
    }
  }
  const roster = members.map(m => m.stats)
  const sim = simulateTieredRun({ seed: 55, route: 1, biome: 'vault', maxTier: 3, roster })
  return {
    id: `demo-dg-${start}`,
    phase: 'running',
    leaderId: 'demo-0',
    leaderName: 'Kuunvarjo',
    biome: 'vault',
    biomeName: 'Seittiholvi',
    route: 1,
    maxTier: 3,
    entryCostCents: 100,
    maxPlayers: 6,
    createdAt: now - t,
    expiresAt: 0,
    startedAt: now - (t - 11000),
    endsAt: now - (t - 11000) + sim.totalDuration,
    elapsedMs: t - 11000,
    members,
    run: {
      ...sim,
      maxTier: sim.maxTier as 1 | 2 | 3,
      stages: sim.stages.map(st => ({ ...st, tier: st.tier as 1 | 2 | 3, biome: st.biome as 'vault' | 'forest' | 'desert' })),
      roster,
    },
    rewards: null,
  }
}

function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function DungeonOverlayWidget() {
  const [dungeon, setDungeon] = useState<LiveDungeonState | null>(null)
  const [nowMs, setNowMs] = useState(Date.now)

  useEffect(() => {
    if (previewMode) {
      const origin = performance.now()
      const tick = () => {
        setNowMs(Date.now())
        setDungeon(buildDemoDungeon(performance.now() - origin))
      }
      tick()
      const timer = window.setInterval(tick, 400)
      return () => clearInterval(timer)
    }
    if (!liveObs) return
    let active = true
    const endpoint = new URL(tableUrl, location.href)
    endpoint.searchParams.set('dungeon', '1')
    const poll = async () => {
      try {
        const res = await fetch(endpoint.href, { method: 'GET', credentials: 'omit', cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json() as { dungeon?: LiveDungeonState | null }
        if (active) setDungeon(data.dungeon ?? null)
      } catch { /* retry next poll */ }
    }
    void poll()
    const pollTimer = window.setInterval(() => void poll(), 3000)
    const clockTimer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => { active = false; clearInterval(pollTimer); clearInterval(clockTimer) }
  }, [])

  if (!dungeon) return null

  if (dungeon.phase === 'recruiting') {
    const remaining = Math.max(0, dungeon.expiresAt - nowMs)
    return (
      <aside className="dg-obs-recruit" aria-label="Luolastoryhmä haussa">
        <div className="dg-obs-eyebrow">
          <span>⚔ LUOLASTORYHMÄ</span>
          <span>Tier 1–{dungeon.maxTier} · {dungeon.biomeName}</span>
        </div>
        <strong className="dg-obs-title">Etsitään ryhmää luolastoon!</strong>
        <p className="dg-obs-cta">
          Osallistu chattiin <code>!join</code> · <b>Maksaa 1 kolikon</b>
        </p>
        <div className="dg-obs-meta">
          <span className="dg-obs-count">{dungeon.members.length}/{dungeon.maxPlayers} mukana</span>
          <time className="dg-obs-clock">{formatClock(remaining)}</time>
        </div>
        <div className="dg-obs-roster">
          {dungeon.members.map(m => (
            <span key={m.profileId} className="dg-obs-chip">
              {m.profileId === dungeon.leaderId ? '👑 ' : ''}{m.name}
              <small>{tiers[m.tier]?.label?.[0] ?? 'C'}</small>
            </span>
          ))}
        </div>
      </aside>
    )
  }

  if (dungeon.phase === 'running' && dungeon.run) {
    return (
      <aside className="dg-obs-mini-wrap" aria-label="Luolastoretki käynnissä">
        <div className="dg-obs-mini-head">
          <span>⚔ Luolasto · Tier 1–{dungeon.maxTier}</span>
          <span>{dungeon.members.length} pel.</span>
        </div>
        <div className="dg-obs-mini-stage">
          <DungeonStagePlayer dungeon={dungeon} compact />
        </div>
      </aside>
    )
  }

  if (dungeon.phase === 'finished' && dungeon.run) {
    return (
      <aside className="dg-obs-recruit dg-obs-finished" data-won={dungeon.run.won || undefined} aria-label="Luolaston tulos">
        <div className="dg-obs-eyebrow">
          <span>⚔ LUOLASTO PÄÄTTYI</span>
          <span>Tier {dungeon.run.clearedTiers}/{dungeon.maxTier}</span>
        </div>
        <strong className="dg-obs-title">
          {dungeon.run.won ? `🏆 Voitto! Tier ${dungeon.maxTier} läpäisty!` : '💀 Ryhmä kaatui luolastossa'}
        </strong>
        <p className="dg-obs-cta">
          {dungeon.run.won
            ? `Palkinnot jaettu ${dungeon.members.length} pelaajalle!`
            : `Saavutettu taso: Tier ${Math.max(1, dungeon.run.clearedTiers)}/${dungeon.maxTier}`}
        </p>
      </aside>
    )
  }

  return null
}
