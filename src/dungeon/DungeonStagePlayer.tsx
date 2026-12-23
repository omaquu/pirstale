import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BossCard25D, BossHpPlaque } from '../overlay/RaidOverlayHud'
import { paintBottomHudPlate } from '../overlay/raidGaugePaint'
import { biomeId, biomes, coins, DUNGEON_TIER_RULES, eventAt, simulate, splitChest } from './simulation.mjs'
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

function stageIndexFor(stages: LiveDungeonStage[], ms: number) {
  for (let i = stages.length - 1; i >= 0; i--) {
    if (ms >= stages[i].startOffset) return i
  }
  return 0
}

export function DungeonStagePlayer({
  dungeon,
  compact = false,
  clockOffsetMs = 0,
}: {
  dungeon: LiveDungeonState
  compact?: boolean
  clockOffsetMs?: number
}) {
  const liveRun = dungeon.run!
  const roster = liveRun.roster
  const membersKey = dungeon.members.map(m => `${m.profileId}:${m.heroId}`).join('|')
  const members = useMemo(
    () => dungeon.members.map(m => ({ name: m.name, draft: { ...m.draft, player: '' }, example: false })),
    // Only recreate Three.js Gaussian actors when the party identity actually changes.
    [membersKey],
  )

  const [activeStageIndex, setActiveStageIndex] = useState(() =>
    stageIndexFor(liveRun.stages, Math.max(0, Date.now() + clockOffsetMs - dungeon.startedAt)),
  )
  const stageIdxRef = useRef(activeStageIndex)
  stageIdxRef.current = activeStageIndex

  const stage = liveRun.stages[activeStageIndex] ?? liveRun.stages[0]
  const stageBiome = biomeId(stage.biome) as keyof typeof biomes
  const region = biomes[stageBiome]
  const bossId = region.boss.id as 'spider' | 'minotaur' | 'sandworm'

  const simRun = useMemo(
    () => simulate(stage.seed, liveRun.route, stageBiome, { tier: stage.tier, roster }),
    [stage.seed, liveRun.route, stageBiome, stage.tier, membersKey],
  )

  const canvas = useRef<HTMLCanvasElement>(null)
  const foreground = useRef<HTMLCanvasElement>(null)
  const bridge = useRef<PartyBridge>({ frame: [], lamps: [], tags: [] })
  const draw = useRef<ReturnType<typeof createPainter> | null>(null)
  const readyRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [beat, setBeat] = useState(() => simRun.events[0])
  const currentBeat = useRef(beat)

  const sampleNow = useCallback(() => {
    const total = Math.max(0, Math.min(liveRun.totalDuration - 1, Date.now() + clockOffsetMs - dungeon.startedAt))
    const localMs = Math.max(0, Math.min(simRun.duration - 1, total - stage.startOffset))
    return { total, localMs }
  }, [clockOffsetMs, dungeon.startedAt, liveRun.totalDuration, simRun.duration, stage.startOffset])

  const onReady = useCallback(() => {
    readyRef.current = true
    setReady(true)
    const { localMs } = sampleNow()
    const ev = eventAt(simRun, localMs)
    currentBeat.current = ev
    setBeat(ev)
    draw.current?.(ev, localMs)
  }, [sampleNow, simRun])

  useEffect(() => {
    readyRef.current = false
    setReady(false)
    draw.current = createPainter(canvas.current!, foreground.current!, simRun, bridge.current, compact)
    const { localMs } = sampleNow()
    const ev = eventAt(simRun, localMs)
    currentBeat.current = ev
    setBeat(ev)
    draw.current?.(ev, localMs)
    return () => { draw.current = null }
  }, [simRun, compact])

  useEffect(() => {
    let raf = 0
    let last = 0
    const frameMs = compact ? 1000 / 30 - 1 : 1000 / 60 - 1
    const tick = (nowPerf: number) => {
      if (nowPerf - last >= frameMs) {
        last = nowPerf
        const total = Math.max(0, Math.min(liveRun.totalDuration - 1, Date.now() + clockOffsetMs - dungeon.startedAt))
        const nextStageIdx = stageIndexFor(liveRun.stages, total)
        if (nextStageIdx !== stageIdxRef.current) {
          stageIdxRef.current = nextStageIdx
          setActiveStageIndex(nextStageIdx)
        } else {
          const localMs = Math.max(0, Math.min(simRun.duration - 1, total - stage.startOffset))
          const next = eventAt(simRun, localMs)
          if (currentBeat.current !== next) {
            currentBeat.current = next
            setBeat(next)
          }
          if (readyRef.current) draw.current?.(next, localMs)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [clockOffsetMs, compact, dungeon.startedAt, liveRun.stages, liveRun.totalDuration, simRun, stage.startOffset])

  const living = beat.units.filter(Boolean).length
  const result = beat.kind === 'win' || beat.kind === 'loss'
  const finalVictory = beat.kind === 'win' && stage.tier === liveRun.maxTier
  const tierRule = DUNGEON_TIER_RULES[liveRun.maxTier] ?? DUNGEON_TIER_RULES[1]
  const distribution = finalVictory
    ? roster.map((_, i) => dungeon.rewards?.[i]?.coinsCents ?? (tierRule.rewardCoinsCents + (liveRun.chestShares?.[i] ?? beat.shares[i] ?? 0)))
    : result
      ? beat.shares
      : beat.kind === 'loot'
        ? splitChest(roster.length, Math.max(0, beat.chests - 1))
        : null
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
          <PartyLayer key={`${stage.tier}-${stageBiome}-${membersKey}`} biome={stageBiome} members={members} bridge={bridge} ready={onReady} />
          <canvas ref={foreground} width={compact ? 640 : 1200} height={compact ? 384 : 720} aria-hidden="true" />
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
