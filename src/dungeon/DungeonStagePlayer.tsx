import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BossCard25D, BossHpPlaque } from '../overlay/RaidOverlayHud'
import { paintBottomHudPlate } from '../overlay/raidGaugePaint'
import { biomeId, biomes, coins, eventAt, simulate, splitChest } from './simulation.mjs'
import { createPainter } from './draw'
import { PartyLayer, type PartyBridge } from './PartyLayer'
import type { Draft } from '../cards/equipment.mjs'
import './dungeon.css'

export type LiveDungeonMember = {
  profileId: string
  name: string
  heroId: string
  heroName: string
  tier: number
  draft: Draft
  stats: {
    name: string
    hp: number
    power: number
    armor?: number
    tier: number
    windup: number
    period: number
    color: string
  }
}

export type LiveDungeonStage = {
  tier: 1 | 2 | 3
  biome: keyof typeof biomes
  seed: number
  startOffset: number
  duration: number
  won: boolean
  chestShares: number[]
}

export type LiveDungeonReward = {
  profileId: string
  name: string
  coinsCents: number
  packId: string | null
  packLabel: string | null
}

export type LiveDungeonState = {
  id: string
  phase: 'recruiting' | 'running' | 'finished'
  leaderId: string
  leaderName: string
  biome: keyof typeof biomes
  biomeName: string
  route: number
  maxTier: 1 | 2 | 3
  entryCostCents: number
  maxPlayers: number
  createdAt: number
  expiresAt: number
  startedAt: number
  endsAt: number
  elapsedMs: number
  members: LiveDungeonMember[]
  run: {
    seed: number
    route: number
    biome: keyof typeof biomes
    maxTier: 1 | 2 | 3
    clearedTiers: number
    won: boolean
    totalDuration: number
    chestShares: number[]
    stages: LiveDungeonStage[]
    roster: LiveDungeonMember['stats'][]
  } | null
  rewards: LiveDungeonReward[] | null
}

function Health({ hp, max }: { hp: number; max: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => paintBottomHudPlate(ref.current!, hp, max, 0, {}), [hp, max])
  return <canvas ref={ref} width={148} height={44} aria-label={`${hp}/${max} HP`} />
}

export function DungeonStagePlayer({
  dungeon,
  compact = false,
}: {
  dungeon: LiveDungeonState
  compact?: boolean
}) {
  const liveRun = dungeon.run!
  const roster = liveRun.roster
  const members = useMemo(
    () => dungeon.members.map(m => ({ name: m.name, draft: { ...m.draft, player: '' }, example: false })),
    [dungeon.members],
  )
  const [clockMs, setClockMs] = useState(() => Math.max(0, Date.now() - dungeon.startedAt))

  // Determine which stage (Tier 1 -> 2 -> 3) is currently active for elapsed clockMs.
  const activeStageIndex = useMemo(() => {
    const stages = liveRun.stages
    for (let i = stages.length - 1; i >= 0; i--) {
      if (clockMs >= stages[i].startOffset) return i
    }
    return 0
  }, [clockMs, liveRun.stages])

  const stage = liveRun.stages[activeStageIndex] ?? liveRun.stages[0]
  const stageBiome = biomeId(stage.biome) as keyof typeof biomes
  const region = biomes[stageBiome]
  const bossId = region.boss.id as 'spider' | 'minotaur' | 'sandworm'

  const simRun = useMemo(
    () => simulate(stage.seed, liveRun.route, stageBiome, { tier: stage.tier, roster }),
    [stage.seed, liveRun.route, stageBiome, stage.tier, roster],
  )

  const canvas = useRef<HTMLCanvasElement>(null)
  const foreground = useRef<HTMLCanvasElement>(null)
  const bridge = useRef<PartyBridge>({ frame: [], lamps: [], tags: [] })
  const draw = useRef<ReturnType<typeof createPainter> | null>(null)
  const [ready, setReady] = useState(false)
  const [beat, setBeat] = useState(() => simRun.events[0])
  const currentBeat = useRef(beat)

  const stageMs = Math.max(0, Math.min(simRun.duration - 1, clockMs - stage.startOffset))

  const onReady = useCallback(() => {
    setReady(true)
    const ev = eventAt(simRun, stageMs)
    currentBeat.current = ev
    setBeat(ev)
    draw.current?.(ev, stageMs)
  }, [simRun, stageMs])

  useEffect(() => {
    setReady(false)
    draw.current = createPainter(canvas.current!, foreground.current!, simRun, bridge.current)
    const ev = eventAt(simRun, stageMs)
    currentBeat.current = ev
    setBeat(ev)
    draw.current?.(ev, stageMs)
    return () => { draw.current = null }
  }, [simRun])

  useEffect(() => {
    let raf = 0
    let last = 0
    const tick = (nowPerf: number) => {
      if (nowPerf - last >= 1000 / 60 - 1) {
        last = nowPerf
        const total = Math.max(0, Math.min(liveRun.totalDuration - 1, Date.now() - dungeon.startedAt))
        setClockMs(total)
        const localMs = Math.max(0, Math.min(simRun.duration - 1, total - stage.startOffset))
        const next = eventAt(simRun, localMs)
        if (currentBeat.current !== next) {
          currentBeat.current = next
          setBeat(next)
        }
        if (ready) draw.current?.(next, localMs)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [dungeon.startedAt, liveRun.totalDuration, ready, simRun, stage.startOffset])

  const living = beat.units.filter(Boolean).length
  const result = beat.kind === 'win' || beat.kind === 'loss'
  const distribution = result ? beat.shares : beat.kind === 'loot' ? splitChest(roster.length, Math.max(0, beat.chests - 1)) : null
  const boss = beat.room === simRun.boss && beat.maxHp > 0
  const title = beat.kind === 'win' ? 'Voitto!' : beat.kind === 'loss' ? 'Ryhmä kaatui' : beat.kind === 'clear' ? 'Huone tyhjä' :
    beat.foe || (['open', 'loot'].includes(beat.kind) ? 'Aarrearkku' : beat.kind === 'heal' ? 'Parantava lähde' : region.name)

  return (
    <section
      className={`dr ${compact ? 'dr-mini-stream' : 'dr-embed'}`}
      aria-label={`${region.name} Tier ${stage.tier}`}
      data-biome={stageBiome}
      data-seed={stage.seed}
      data-event={beat.kind}
      data-ready={ready}
      data-alive={living}
    >
      <div className="dr-stage">
        <div className="dr-view">
          <canvas ref={canvas} className="dr-world" width={520} height={312} role="img" aria-label={`${region.name} · ${beat.text}`} />
          <PartyLayer key={`${stage.tier}-${stageBiome}`} biome={stageBiome} members={members} bridge={bridge} ready={onReady} />
          <canvas ref={foreground} width={1200} height={720} aria-hidden="true" />
          {members.map(({ name }, i) => (
            <div className="dr-foot" key={i} ref={tag => { bridge.current.tags[i] = tag }}>
              <div className={`actor-nameplate${beat.actor === i ? ' active' : ''}`} title={name}>{name}</div>
              <Health hp={beat.hp[i] ?? 0} max={roster[i]?.hp ?? 100} />
            </div>
          ))}
        </div>
      </div>
      <div className="raid-overlay-hud">
        <div className="round-banner">
          Tier {stage.tier}/{liveRun.maxTier} · {region.name} · {beat.depth}/{simRun.path.length - 1}
          {' '}<span>{coins(beat.cents)} 🪙</span>
        </div>
        <div className="dr-status" role="status">
          {beat.maxHp > 0 && beat.enemyHp > 0 && beat.kind !== 'loss' ? (
            <BossHpPlaque
              bossId={bossId}
              bossName={boss ? title : `${title} × ${living}`}
              bossHp={beat.enemyHp}
              bossMaxHp={beat.maxHp}
              bossResistances={[]}
              bossWeaknesses={[]}
              chestMode={false}
            />
          ) : (
            <>
              <div className="actor-nameplate">{beat.text}</div>
              {distribution && !compact && (
                <div className="dr-split">
                  {roster.map((m, i) => (
                    <span key={m.name + i}><b>{m.name}</b>+{coins(distribution[i] ?? 0)}</span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        {boss && !compact && (
          <div className="dr-boss">
            <BossCard25D
              bossId={bossId}
              bossName={region.boss.name}
              bossHp={beat.enemyHp}
              bossMaxHp={beat.maxHp}
              bossResistances={[]}
              bossWeaknesses={[]}
              chestMode={false}
            />
          </div>
        )}
      </div>
    </section>
  )
}
