import { useEffect, useRef, useState } from 'react'
import type { Draft, HideoutState } from '../cards/card'
import { freshCondition } from '../cards/equipment.mjs'
import { fixedHero } from '../cards/usvavala.mjs'
import { HIDEOUT_BUILDINGS, heroExpeditionPower, WAVE_CLAIM_COOLDOWN_MS } from './hideout.mjs'

export type BuildingId = 'campfire' | 'mine' | 'forge' | 'patrol' | 'vault'

type HeroEntry = {
  hero: { id: string; name: string; tier: number }
  draft: Draft
  condition: typeof freshCondition
}

type Props = {
  hideout: HideoutState
  heroes: HeroEntry[]
  activeHeroId?: string | null
  selectedBuilding: BuildingId
  onSelectBuilding: (id: BuildingId) => void
  onClaimWave: () => Promise<void> | void
  waveBusy?: boolean
  now: number
}

type IsoPos = { x: number; y: number }

const BUILDING_POS: Record<BuildingId, IsoPos> = {
  campfire: { x: 0, y: 0 },
  mine: { x: -2.35, y: -1.15 },
  forge: { x: 2.25, y: -1.15 },
  patrol: { x: -2.15, y: 1.45 },
  vault: { x: 2.15, y: 1.35 },
}

const TIER_COLORS = ['#9fb2c2', '#52d689', '#5aa7ff', '#c27dff', '#ffbe4f', '#6cf3db']

type Wraith = {
  id: number
  x: number
  y: number
  hp: number
  maxHp: number
  elite: boolean
  hitFlash: number
  phase: number
}

type Projectile = {
  x: number
  y: number
  tx: number
  ty: number
  progress: number
  color: string
}

type FloatingText = {
  x: number
  y: number
  text: string
  color: string
  age: number
}

type ShardOrb = {
  id: number
  x: number
  y: number
  age: number
  collected: boolean
}

type CampWalker = {
  id: string
  name: string
  tier: number
  imgKey: string | null
  onPatrol: boolean
  isDefender: boolean
  x: number
  y: number
  tx: number
  ty: number
  wait: number
  bobPhase: number
}

function isoToScreen(ix: number, iy: number, cx: number, cy: number, scale: number) {
  return {
    sx: cx + (ix - iy) * 62 * scale,
    sy: cy + (ix + iy) * 32 * scale,
  }
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath()
  ctx.moveTo(sx, sy - ry)
  ctx.lineTo(sx + rx, sy)
  ctx.lineTo(sx, sy + ry)
  ctx.lineTo(sx - rx, sy)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  w: number,
  d: number,
  h: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
) {
  // Left face
  ctx.beginPath()
  ctx.moveTo(sx - w, sy)
  ctx.lineTo(sx, sy + d)
  ctx.lineTo(sx, sy + d - h)
  ctx.lineTo(sx - w, sy - h)
  ctx.closePath()
  ctx.fillStyle = leftCol
  ctx.fill()

  // Right face
  ctx.beginPath()
  ctx.moveTo(sx + w, sy)
  ctx.lineTo(sx, sy + d)
  ctx.lineTo(sx, sy + d - h)
  ctx.lineTo(sx + w, sy - h)
  ctx.closePath()
  ctx.fillStyle = rightCol
  ctx.fill()

  // Top face
  ctx.beginPath()
  ctx.moveTo(sx, sy - d - h)
  ctx.lineTo(sx + w, sy - h)
  ctx.lineTo(sx, sy + d - h)
  ctx.lineTo(sx - w, sy - h)
  ctx.closePath()
  ctx.fillStyle = topCol
  ctx.fill()
}

export function HideoutScene25D({
  hideout,
  heroes,
  activeHeroId,
  selectedBuilding,
  onSelectBuilding,
  onClaimWave,
  waveBusy,
  now,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [hovered, setHovered] = useState<BuildingId | null>(null)
  const [waveKills, setWaveKills] = useState(0)
  const [orbBoost, setOrbBoost] = useState(0)

  const propsRef = useRef({ hideout, heroes, activeHeroId, selectedBuilding, hovered })
  propsRef.current = { hideout, heroes, activeHeroId, selectedBuilding, hovered }

  const simRef = useRef({
    wraiths: [] as Wraith[],
    projectiles: [] as Projectile[],
    texts: [] as FloatingText[],
    orbs: [] as ShardOrb[],
    walkers: [] as CampWalker[],
    nextId: 1,
    attackTimer: 0,
    spawnTimer: 1.2,
    shockwaveAge: 99,
    screenBoxes: {} as Record<BuildingId, { sx: number; sy: number; r: number }>,
    lastViewport: { cx: 0, cy: 0, scale: 1 },
  })

  const portraitsRef = useRef<Map<string, HTMLImageElement>>(new Map())

  // Keep camp walkers synced with player's owned heroes
  useEffect(() => {
    const patrolIds = new Set(hideout.patrol?.heroIds ?? [])
    const owned = heroes.slice(0, 6)
    const baseUrl = `${import.meta.env.BASE_URL}cards/usvavala/`

    const list: CampWalker[] = owned.length > 0
      ? owned.map((row, idx) => {
          const fixed = fixedHero(row.hero.name)
          const imgKey = fixed ? `${baseUrl}${fixed.id}.webp` : null
          if (imgKey && !portraitsRef.current.has(imgKey)) {
            const img = new Image()
            img.src = imgKey
            portraitsRef.current.set(imgKey, img)
          }
          const existing = simRef.current.walkers.find((w) => w.id === row.hero.id)
          const angle = (idx / Math.max(1, owned.length)) * Math.PI * 2 + 0.6
          const isDefender = activeHeroId ? row.hero.id === activeHeroId : idx === 0
          return existing
            ? { ...existing, name: row.hero.name, tier: row.hero.tier ?? 0, imgKey, onPatrol: patrolIds.has(row.hero.id), isDefender }
            : {
                id: row.hero.id,
                name: row.hero.name,
                tier: row.hero.tier ?? 0,
                imgKey,
                onPatrol: patrolIds.has(row.hero.id),
                isDefender,
                x: Math.cos(angle) * 0.9,
                y: Math.sin(angle) * 0.7,
                tx: Math.cos(angle + 1.1) * 1.1,
                ty: Math.sin(angle + 1.1) * 0.9,
                wait: 0.5 + idx * 0.4,
                bobPhase: idx * 1.4,
              }
        })
      : [
          simRef.current.walkers.find((w) => w.id === 'usvavartija') ?? {
            id: 'usvavartija',
            name: 'Usvavartija',
            tier: 0,
            imgKey: null,
            onPatrol: false,
            isDefender: true,
            x: 0.45,
            y: 0.55,
            tx: -0.5,
            ty: 0.5,
            wait: 1,
            bobPhase: 0,
          },
        ]
    simRef.current.walkers = list
  }, [heroes, activeHeroId, hideout.patrol])

  // Main 2.5D animation & render loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let lastTime = performance.now()

    const drawBuilding = (id: BuildingId, level: number, sx: number, sy: number, s: number, t: number, active: boolean, isHover: boolean) => {
      // Base isometric foundation pad
      const padRx = 42 * s
      const padRy = 22 * s
      drawIsoDiamond(
        ctx,
        sx,
        sy + 4 * s,
        padRx,
        padRy,
        active ? 'rgba(116, 238, 206, 0.22)' : isHover ? 'rgba(130, 210, 255, 0.16)' : 'rgba(20, 34, 46, 0.72)',
        active ? '#7ef3d5' : isHover ? 'rgba(148, 224, 255, 0.75)' : 'rgba(96, 134, 160, 0.35)',
      )

      if (id === 'campfire') {
        // Warm glow around fire
        const glowR = (58 + level * 14 + Math.sin(t * 5) * 4) * s
        const grad = ctx.createRadialGradient(sx, sy - 8 * s, 4 * s, sx, sy - 8 * s, glowR)
        grad.addColorStop(0, level >= 4 ? 'rgba(120, 245, 216, 0.55)' : 'rgba(255, 176, 82, 0.55)')
        grad.addColorStop(0.55, level >= 4 ? 'rgba(255, 168, 72, 0.22)' : 'rgba(255, 118, 42, 0.22)')
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(sx, sy - 8 * s, glowR, 0, Math.PI * 2)
        ctx.fill()

        // Stone ring / rune altar base
        if (level >= 3) {
          drawIsoBox(ctx, sx, sy + 2 * s, 26 * s, 13 * s, (8 + level * 2) * s, '#465c6e', '#2e3f4e', '#22313e')
          // Corner rune obelisks for high levels
          if (level >= 4) {
            for (const [ox, oy] of [[-24, -4], [24, -4], [0, -16]]) {
              drawIsoBox(ctx, sx + ox * s, sy + oy * s, 4 * s, 2.5 * s, 20 * s, '#6ae9cc', '#385263', '#273a48')
            }
          }
        } else {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2
            ctx.fillStyle = '#536878'
            ctx.beginPath()
            ctx.ellipse(sx + Math.cos(a) * 18 * s, sy + Math.sin(a) * 9 * s, 5 * s, 3.2 * s, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        // Animated layered flame
        const flameH = (18 + level * 4 + Math.sin(t * 9) * 3) * s
        ctx.beginPath()
        ctx.moveTo(sx - 10 * s, sy - 4 * s)
        ctx.quadraticCurveTo(sx - 6 * s, sy - flameH, sx + Math.sin(t * 7) * 3 * s, sy - flameH - 6 * s)
        ctx.quadraticCurveTo(sx + 8 * s, sy - flameH, sx + 10 * s, sy - 4 * s)
        ctx.closePath()
        ctx.fillStyle = '#ff8a2a'
        ctx.fill()

        ctx.beginPath()
        ctx.moveTo(sx - 5 * s, sy - 5 * s)
        ctx.quadraticCurveTo(sx, sy - flameH * 0.8, sx + 5 * s, sy - 5 * s)
        ctx.fillStyle = level >= 4 ? '#9efbe8' : '#ffe38a'
        ctx.fill()

        // Rising embers
        for (let i = 0; i < 4 + level; i++) {
          const p = ((t * 0.7 + i * 0.23) % 1)
          const ex = sx + Math.sin(t * 3 + i * 2.1) * 12 * s
          const ey = sy - 10 * s - p * (36 + level * 6) * s
          ctx.fillStyle = `rgba(255, 214, 128, ${(1 - p) * 0.85})`
          ctx.fillRect(ex, ey, 2.2 * s, 2.2 * s)
        }
      } else if (id === 'mine') {
        // Rocky quarry mound & mine shaft
        drawIsoBox(ctx, sx, sy + 2 * s, 28 * s, 14 * s, (16 + level * 5) * s, '#3b4f5e', '#293946', '#1e2c36')
        // Dark tunnel archway
        ctx.fillStyle = '#0c131a'
        ctx.beginPath()
        ctx.arc(sx - 9 * s, sy - 2 * s, 9 * s, Math.PI, 0)
        ctx.lineTo(sx, sy + 5 * s)
        ctx.lineTo(sx - 18 * s, sy + 5 * s)
        ctx.closePath()
        ctx.fill()
        // Glowing shard crystals growing with level
        const count = 2 + level
        for (let i = 0; i < count; i++) {
          const cx = sx + (-14 + i * 6.5) * s
          const cy = sy - (16 + level * 4 + (i % 2) * 5) * s
          const ch = (9 + (i % 3) * 4 + level * 1.5) * s
          ctx.beginPath()
          ctx.moveTo(cx, cy - ch)
          ctx.lineTo(cx + 4 * s, cy)
          ctx.lineTo(cx - 4 * s, cy)
          ctx.closePath()
          ctx.fillStyle = i % 2 === 0 ? '#6ef7dc' : '#9c86ff'
          ctx.fill()
        }
      } else if (id === 'forge') {
        const h = (16 + level * 4.5) * s
        drawIsoBox(ctx, sx, sy + 2 * s, 26 * s, 13 * s, h, '#4f4852', '#39333c', '#29252c')
        // Roof pitch
        ctx.beginPath()
        ctx.moveTo(sx, sy - h - 18 * s)
        ctx.lineTo(sx + 30 * s, sy - h + 2 * s)
        ctx.lineTo(sx, sy - h + 14 * s)
        ctx.lineTo(sx - 30 * s, sy - h + 2 * s)
        ctx.closePath()
        ctx.fillStyle = level >= 4 ? '#7c3f2e' : '#5b3932'
        ctx.fill()
        // Glowing furnace doorway
        const pulse = 0.75 + Math.sin(t * 7) * 0.25
        ctx.fillStyle = `rgba(255, 132, 48, ${pulse})`
        ctx.fillRect(sx + 5 * s, sy - 11 * s, 10 * s, 11 * s)
        // Chimney smoke
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.45 + i * 0.33) % 1
          ctx.fillStyle = `rgba(175, 194, 210, ${(1 - p) * 0.35})`
          ctx.beginPath()
          ctx.arc(sx + 10 * s + p * 8 * s, sy - h - 18 * s - p * 26 * s, (4 + p * 6) * s, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (id === 'patrol') {
        const towerH = (16 + level * 8) * s
        drawIsoBox(ctx, sx, sy + 2 * s, 20 * s, 10 * s, towerH, '#5b4c3d', '#44382c', '#312820')
        // Watchtower platform / banner
        if (level >= 3) {
          drawIsoBox(ctx, sx, sy - towerH + 4 * s, 24 * s, 12 * s, 6 * s, '#6d5c48', '#524436', '#3d3328')
        }
        // Beacon lantern on top
        const beaconY = sy - towerH - 8 * s
        const glow = ctx.createRadialGradient(sx, beaconY, 1, sx, beaconY, 18 * s)
        glow.addColorStop(0, 'rgba(128, 244, 218, 0.9)')
        glow.addColorStop(1, 'rgba(128, 244, 218, 0)')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(sx, beaconY, 18 * s, 0, Math.PI * 2)
        ctx.fill()
        // Active patrol progress ring
        const patrol = propsRef.current.hideout.patrol
        if (patrol) {
          const total = Math.max(1, patrol.endsAt - patrol.startedAt)
          const prog = Math.max(0, Math.min(1, (Date.now() - patrol.startedAt) / total))
          ctx.strokeStyle = prog >= 1 ? '#ffd86b' : '#7ef3d5'
          ctx.lineWidth = 3 * s
          ctx.beginPath()
          ctx.arc(sx, beaconY, 10 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog)
          ctx.stroke()
        }
      } else if (id === 'vault') {
        const h = (14 + level * 5) * s
        drawIsoBox(ctx, sx, sy + 2 * s, 25 * s, 13 * s, h, '#5b566a', '#433e50', '#312d3c')
        // Gold trim band & vault door
        ctx.fillStyle = '#e5b84f'
        ctx.fillRect(sx - 12 * s, sy - h * 0.45, 24 * s, 3 * s)
        ctx.beginPath()
        ctx.arc(sx - 8 * s, sy - 4 * s, 6 * s, 0, Math.PI * 2)
        ctx.fillStyle = '#f3cc6c'
        ctx.fill()
        if (level >= 4) {
          // Gleaming dome cap
          ctx.beginPath()
          ctx.arc(sx, sy - h - 2 * s, 14 * s, Math.PI, 0)
          ctx.fillStyle = '#d9ae4b'
          ctx.fill()
        }
      }

      // Crisp floating building label + level badge
      const def = HIDEOUT_BUILDINGS[id]
      const labelY = sy + 26 * s
      const tag = `${def.icon} ${def.name} Lv.${level}`
      ctx.font = `600 ${Math.max(10, Math.round(11 * s))}px system-ui, sans-serif`
      const tw = ctx.measureText(tag).width + 12 * s
      ctx.fillStyle = active ? 'rgba(20, 56, 58, 0.92)' : 'rgba(10, 18, 26, 0.82)'
      ctx.strokeStyle = active ? '#7ef3d5' : 'rgba(140, 175, 198, 0.35)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(sx - tw / 2, labelY - 9 * s, tw, 18 * s, 6 * s)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = active ? '#dffef5' : '#d5e4ef'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(tag, sx, labelY)
    }

    const tick = (frameNow: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (frameNow - lastTime) / 1000))
      lastTime = frameNow
      const t = frameNow / 1000

      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(320, Math.round(rect.width))
      const h = Math.max(260, Math.round(rect.height))
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const scale = Math.min(w / 620, h / 370)
      const cx = w * 0.5
      const cy = h * 0.54
      simRef.current.lastViewport = { cx, cy, scale }

      // 1. Twilight Nordic sky + Aurora Borealis ribbons
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#07111a')
      sky.addColorStop(0.42, '#0e202e')
      sky.addColorStop(1, '#0c1820')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)

      // Shimmering aurora bands
      for (let b = 0; b < 2; b++) {
        ctx.save()
        ctx.globalAlpha = 0.16 + b * 0.05
        const ag = ctx.createLinearGradient(0, 12, w, 90)
        ag.addColorStop(0, 'rgba(72, 232, 196, 0)')
        ag.addColorStop(0.35, b === 0 ? 'rgba(92, 245, 206, 0.85)' : 'rgba(130, 126, 255, 0.7)')
        ag.addColorStop(0.7, 'rgba(84, 212, 255, 0.6)')
        ag.addColorStop(1, 'rgba(72, 232, 196, 0)')
        ctx.strokeStyle = ag
        ctx.lineWidth = (28 + b * 14) * scale
        ctx.beginPath()
        for (let x = 0; x <= w; x += 28) {
          const y = (34 + b * 24) * scale + Math.sin(x * 0.012 + t * (0.45 + b * 0.2) + b) * 16 * scale
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
        ctx.restore()
      }

      // Subtle stars
      ctx.fillStyle = 'rgba(218, 242, 255, 0.5)'
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 137.5) % w)
        const sy = ((i * 53.7) % (h * 0.34))
        const tw = 1 + Math.sin(t * 2.5 + i) * 0.6
        ctx.fillRect(sx, sy, tw, tw)
      }

      // 2. Isometric clearing ground slab (2.5D thickness!)
      const groundRx = 285 * scale
      const groundRy = 148 * scale
      // Earth edge thickness under clearing
      ctx.beginPath()
      ctx.moveTo(cx - groundRx, cy)
      ctx.lineTo(cx, cy + groundRy)
      ctx.lineTo(cx + groundRx, cy)
      ctx.lineTo(cx + groundRx, cy + 16 * scale)
      ctx.lineTo(cx, cy + groundRy + 16 * scale)
      ctx.lineTo(cx - groundRx, cy + 16 * scale)
      ctx.closePath()
      ctx.fillStyle = '#0a141c'
      ctx.fill()

      drawIsoDiamond(ctx, cx, cy, groundRx, groundRy, '#14262e', 'rgba(118, 224, 200, 0.25)')

      // Soft mossy inner clearing + rune paths from Campfire to all 4 outer buildings
      drawIsoDiamond(ctx, cx, cy, groundRx * 0.88, groundRy * 0.88, 'rgba(26, 48, 56, 0.65)')
      ctx.strokeStyle = 'rgba(130, 170, 184, 0.24)'
      ctx.lineWidth = 7 * scale
      ctx.lineCap = 'round'
      for (const id of ['mine', 'forge', 'patrol', 'vault'] as BuildingId[]) {
        const p = isoToScreen(BUILDING_POS[id].x, BUILDING_POS[id].y, cx, cy, scale)
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(p.sx, p.sy)
        ctx.stroke()
      }

      // Decorative pine silhouettes along top edges
      for (const [px, py] of [[-3.4, -0.4], [-3.0, -2.0], [-1.1, -2.5], [0.4, -2.6], [2.4, -2.4], [3.4, -0.7], [-3.2, 1.3], [3.3, 1.2]]) {
        const p = isoToScreen(px, py, cx, cy, scale)
        ctx.fillStyle = '#0e2228'
        ctx.beginPath()
        ctx.moveTo(p.sx, p.sy - 32 * scale)
        ctx.lineTo(p.sx + 13 * scale, p.sy + 2 * scale)
        ctx.lineTo(p.sx - 13 * scale, p.sy + 2 * scale)
        ctx.closePath()
        ctx.fill()
      }

      // 3. Update & simulate Mist Wave Defense + Camp Walkers
      const sim = simRef.current
      const { hideout: hState, heroes: heroList, selectedBuilding: selB, hovered: hovB } = propsRef.current
      const heroPower = heroList.length > 0 ? heroExpeditionPower(heroList[0]) : 14

      // Spawn creeping mist wraiths at clearing perimeter
      sim.spawnTimer -= dt
      if (sim.spawnTimer <= 0 && sim.wraiths.length < 4) {
        const angle = Math.random() * Math.PI * 2
        const elite = Math.random() < 0.22
        const maxHp = Math.round((26 + hState.buildings.campfire * 8) * (elite ? 1.85 : 1))
        sim.wraiths.push({
          id: sim.nextId++,
          x: Math.cos(angle) * 3.1,
          y: Math.sin(angle) * 2.5,
          hp: maxHp,
          maxHp,
          elite,
          hitFlash: 0,
          phase: Math.random() * Math.PI * 2,
        })
        sim.spawnTimer = 2.4 + Math.random() * 1.4
      }

      // Move wraiths slowly toward campfire (stop orbiting at distance 0.75)
      for (const wr of sim.wraiths) {
        const dist = Math.hypot(wr.x, wr.y)
        if (dist > 0.72) {
          const spd = wr.elite ? 0.24 : 0.34
          wr.x -= (wr.x / dist) * spd * dt
          wr.y -= (wr.y / dist) * spd * dt
        }
        if (wr.hitFlash > 0) wr.hitFlash = Math.max(0, wr.hitFlash - dt * 4)
      }

      // Walkers stroll around camp; defender aims at nearest wraith
      for (const wk of sim.walkers) {
        wk.bobPhase += dt * 5.2
        if (wk.wait > 0) {
          wk.wait -= dt
        } else {
          const dx = wk.tx - wk.x
          const dy = wk.ty - wk.y
          const d = Math.hypot(dx, dy)
          if (d < 0.08) {
            wk.wait = 1.2 + Math.random() * 2.2
            const targetPool = wk.onPatrol
              ? [BUILDING_POS.patrol, { x: -2.6, y: 1.9 }, { x: -1.6, y: 1.9 }]
              : [
                  { x: 0.7, y: 0.5 },
                  { x: -0.8, y: 0.4 },
                  { x: 1.2, y: -0.5 },
                  { x: -1.2, y: -0.6 },
                  { x: 0.3, y: -0.9 },
                  { x: -0.4, y: 1.0 },
                ]
            const pick = targetPool[Math.floor(Math.random() * targetPool.length)]
            wk.tx = pick.x + (Math.random() - 0.5) * 0.45
            wk.ty = pick.y + (Math.random() - 0.5) * 0.45
          } else {
            const step = 0.55 * dt
            wk.x += (dx / d) * step
            wk.y += (dy / d) * step
          }
        }
      }

      // Auto-attack nearest wraith
      sim.attackTimer -= dt
      if (sim.attackTimer <= 0 && sim.wraiths.length > 0) {
        const defender = sim.walkers.find((wk) => wk.isDefender) ?? sim.walkers[0]
        let nearest = sim.wraiths[0]
        let bestD = Infinity
        for (const wr of sim.wraiths) {
          const d = Math.hypot(wr.x - (defender?.x ?? 0), wr.y - (defender?.y ?? 0))
          if (d < bestD) { bestD = d; nearest = wr }
        }
        const dmg = Math.max(8, Math.round(heroPower * 0.65 + hState.buildings.forge * 4 + Math.random() * 6))
        const crit = Math.random() < 0.22
        const finalDmg = crit ? Math.round(dmg * 1.6) : dmg
        nearest.hp -= finalDmg
        nearest.hitFlash = 1
        sim.projectiles.push({
          x: defender?.x ?? 0,
          y: defender?.y ?? 0,
          tx: nearest.x,
          ty: nearest.y,
          progress: 0,
          color: crit ? '#ffd76b' : '#7ef3d5',
        })
        sim.texts.push({
          x: nearest.x,
          y: nearest.y - 0.25,
          text: crit ? `CRIT -${finalDmg}` : `-${finalDmg}`,
          color: crit ? '#ffe07a' : '#b7fff0',
          age: 0,
        })
        if (nearest.hp <= 0) {
          sim.orbs.push({ id: sim.nextId++, x: nearest.x, y: nearest.y, age: 0, collected: false })
          sim.wraiths = sim.wraiths.filter((w) => w.id !== nearest.id)
          setWaveKills((k) => k + 1)
        }
        sim.attackTimer = 0.95
      }

      // Update projectiles, orbs, texts, shockwave
      for (const p of sim.projectiles) p.progress += dt * 4.2
      sim.projectiles = sim.projectiles.filter((p) => p.progress < 1)

      for (const tx of sim.texts) tx.age += dt
      sim.texts = sim.texts.filter((tx) => tx.age < 0.95)

      for (const orb of sim.orbs) orb.age += dt
      sim.orbs = sim.orbs.filter((orb) => !orb.collected && orb.age < 12)

      if (sim.shockwaveAge < 1.2) sim.shockwaveAge += dt * 1.8

      // 4. Depth-sorted draw list (buildings + walkers + wraiths by isometric depth x+y)
      const drawables: { depth: number; draw: () => void }[] = []

      for (const id of ['mine', 'forge', 'campfire', 'patrol', 'vault'] as BuildingId[]) {
        const pos = BUILDING_POS[id]
        const scr = isoToScreen(pos.x, pos.y, cx, cy, scale)
        sim.screenBoxes[id] = { sx: scr.sx, sy: scr.sy, r: 42 * scale }
        drawables.push({
          depth: pos.x + pos.y,
          draw: () => drawBuilding(id, hState.buildings[id] ?? 1, scr.sx, scr.sy, scale, t, selB === id, hovB === id),
        })
      }

      for (const wk of sim.walkers) {
        const scr = isoToScreen(wk.x, wk.y, cx, cy, scale)
        const bob = Math.abs(Math.sin(wk.bobPhase)) * 3.5 * scale
        drawables.push({
          depth: wk.x + wk.y + 0.05,
          draw: () => {
            // Contact shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
            ctx.beginPath()
            ctx.ellipse(scr.sx, scr.sy + 2 * scale, 11 * scale, 5 * scale, 0, 0, Math.PI * 2)
            ctx.fill()

            const r = 14 * scale
            const py = scr.sy - 16 * scale - bob
            const ringColor = TIER_COLORS[wk.tier] ?? '#83ebcf'

            ctx.save()
            ctx.beginPath()
            ctx.arc(scr.sx, py, r, 0, Math.PI * 2)
            ctx.closePath()
            ctx.clip()
            const img = wk.imgKey ? portraitsRef.current.get(wk.imgKey) : null
            if (img && img.complete && img.naturalWidth > 0) {
              ctx.drawImage(img, scr.sx - r, py - r, r * 2, r * 2)
            } else {
              ctx.fillStyle = '#203b4a'
              ctx.fillRect(scr.sx - r, py - r, r * 2, r * 2)
              ctx.fillStyle = '#8ef5dc'
              ctx.font = `700 ${Math.round(13 * scale)}px system-ui, sans-serif`
              ctx.textAlign = 'center'
              ctx.textBaseline = 'middle'
              ctx.fillText('⚔', scr.sx, py)
            }
            ctx.restore()

            ctx.strokeStyle = ringColor
            ctx.lineWidth = 2.2 * scale
            ctx.beginPath()
            ctx.arc(scr.sx, py, r, 0, Math.PI * 2)
            ctx.stroke()

            // Hero name pill
            ctx.font = `600 ${Math.max(9, Math.round(10 * scale))}px system-ui, sans-serif`
            ctx.fillStyle = 'rgba(8, 16, 24, 0.78)'
            const nm = wk.onPatrol ? `🧭 ${wk.name}` : wk.name
            const nw = ctx.measureText(nm).width + 8 * scale
            ctx.beginPath()
            ctx.roundRect(scr.sx - nw / 2, py - r - 14 * scale, nw, 12 * scale, 4 * scale)
            ctx.fill()
            ctx.fillStyle = '#e7f5ff'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(nm, scr.sx, py - r - 8 * scale)
          },
        })
      }

      for (const wr of sim.wraiths) {
        const scr = isoToScreen(wr.x, wr.y, cx, cy, scale)
        const hoverY = Math.sin(t * 4.5 + wr.phase) * 4 * scale
        const r = (wr.elite ? 15 : 11) * scale
        drawables.push({
          depth: wr.x + wr.y + 0.04,
          draw: () => {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
            ctx.beginPath()
            ctx.ellipse(scr.sx, scr.sy + 3 * scale, r * 0.9, r * 0.4, 0, 0, Math.PI * 2)
            ctx.fill()

            const wy = scr.sy - 14 * scale + hoverY
            const wg = ctx.createRadialGradient(scr.sx, wy, 2, scr.sx, wy, r * 1.4)
            wg.addColorStop(0, wr.hitFlash > 0.2 ? '#ffffff' : wr.elite ? '#b46cff' : '#5897ff')
            wg.addColorStop(0.65, wr.elite ? 'rgba(116, 46, 178, 0.85)' : 'rgba(34, 62, 118, 0.85)')
            wg.addColorStop(1, 'rgba(10, 16, 30, 0)')
            ctx.fillStyle = wg
            ctx.beginPath()
            ctx.arc(scr.sx, wy, r * 1.35, 0, Math.PI * 2)
            ctx.fill()

            // Glowing eyes
            ctx.fillStyle = wr.elite ? '#ffe078' : '#8efbe4'
            ctx.fillRect(scr.sx - 4 * scale, wy - 2 * scale, 2.6 * scale, 2.6 * scale)
            ctx.fillRect(scr.sx + 1.5 * scale, wy - 2 * scale, 2.6 * scale, 2.6 * scale)

            // Mini HP bar
            const bw = 24 * scale
            const hpPct = Math.max(0, wr.hp / wr.maxHp)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
            ctx.fillRect(scr.sx - bw / 2, wy - r - 7 * scale, bw, 3.5 * scale)
            ctx.fillStyle = wr.elite ? '#df8dff' : '#ff6b7c'
            ctx.fillRect(scr.sx - bw / 2, wy - r - 7 * scale, bw * hpPct, 3.5 * scale)
          },
        })
      }

      drawables.sort((a, b) => a.depth - b.depth)
      for (const item of drawables) item.draw()

      // 5. Collectible glowing shard orbs
      for (const orb of sim.orbs) {
        const scr = isoToScreen(orb.x, orb.y, cx, cy, scale)
        const oy = scr.sy - 8 * scale + Math.sin(t * 6 + orb.id) * 3 * scale
        const og = ctx.createRadialGradient(scr.sx, oy, 1, scr.sx, oy, 13 * scale)
        og.addColorStop(0, '#e0fff9')
        og.addColorStop(0.5, 'rgba(94, 245, 212, 0.78)')
        og.addColorStop(1, 'rgba(94, 245, 212, 0)')
        ctx.fillStyle = og
        ctx.beginPath()
        ctx.arc(scr.sx, oy, 13 * scale, 0, Math.PI * 2)
        ctx.fill()
      }

      // 6. Projectiles
      for (const pr of sim.projectiles) {
        const x = pr.x + (pr.tx - pr.x) * pr.progress
        const y = pr.y + (pr.ty - pr.y) * pr.progress
        const scr = isoToScreen(x, y, cx, cy, scale)
        ctx.fillStyle = pr.color
        ctx.beginPath()
        ctx.arc(scr.sx, scr.sy - 14 * scale, 4 * scale, 0, Math.PI * 2)
        ctx.fill()
      }

      // 7. Shockwave ring when skill burst is fired
      if (sim.shockwaveAge < 1.2) {
        const r = sim.shockwaveAge * 240 * scale
        ctx.strokeStyle = `rgba(126, 245, 216, ${Math.max(0, 1 - sim.shockwaveAge / 1.2)})`
        ctx.lineWidth = 4 * scale
        ctx.beginPath()
        ctx.ellipse(cx, cy, r, r * 0.52, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // 8. Floating damage & loot numbers
      for (const tx of sim.texts) {
        const scr = isoToScreen(tx.x, tx.y, cx, cy, scale)
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - tx.age / 0.95)
        ctx.font = `700 ${Math.max(11, Math.round(12 * scale))}px system-ui, sans-serif`
        ctx.fillStyle = tx.color
        ctx.textAlign = 'center'
        ctx.fillText(tx.text, scr.sx, scr.sy - 26 * scale - tx.age * 28 * scale)
        ctx.restore()
      }

      // Subtle drifting foreground mist
      ctx.save()
      ctx.globalAlpha = 0.08
      ctx.fillStyle = '#9fe9dc'
      for (let m = 0; m < 3; m++) {
        const mx = ((t * (14 + m * 6) + m * 210) % (w + 220)) - 110
        const my = h - (22 + m * 16) * scale
        ctx.beginPath()
        ctx.ellipse(mx, my, 110 * scale, 18 * scale, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  function locatePointer(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return { px: e.clientX - rect.left, py: e.clientY - rect.top }
  }

  function hitBuilding(px: number, py: number): BuildingId | null {
    let best: BuildingId | null = null
    let bestD = Infinity
    for (const [id, box] of Object.entries(simRef.current.screenBoxes) as [BuildingId, { sx: number; sy: number; r: number }][]) {
      const d = Math.hypot(px - box.sx, py - box.sy)
      if (d <= box.r && d < bestD) {
        best = id
        bestD = d
      }
    }
    return best
  }

  function handleCanvasMove(e: React.MouseEvent<HTMLCanvasElement>) {
    const { px, py } = locatePointer(e)
    const hit = hitBuilding(px, py)
    if (hit !== hovered) setHovered(hit)
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const { px, py } = locatePointer(e)
    const sim = simRef.current
    const { cx, cy, scale } = sim.lastViewport

    // 1. Check clickable shard orbs first
    for (const orb of sim.orbs) {
      const scr = isoToScreen(orb.x, orb.y, cx, cy, scale)
      if (Math.hypot(px - scr.sx, py - (scr.sy - 8 * scale)) <= 24 * scale) {
        orb.collected = true
        sim.texts.push({ x: orb.x, y: orb.y - 0.1, text: '+Sirpale!', color: '#7ef3d5', age: 0 })
        setOrbBoost((b) => b + 1)
        return
      }
    }

    // 2. Check clickable mist wraiths for manual bonus tap damage
    for (const wr of sim.wraiths) {
      const scr = isoToScreen(wr.x, wr.y, cx, cy, scale)
      if (Math.hypot(px - scr.sx, py - (scr.sy - 14 * scale)) <= 26 * scale) {
        wr.hp -= 18
        wr.hitFlash = 1
        sim.texts.push({ x: wr.x, y: wr.y - 0.2, text: '⚡ -18', color: '#ffe385', age: 0 })
        if (wr.hp <= 0) {
          sim.orbs.push({ id: sim.nextId++, x: wr.x, y: wr.y, age: 0, collected: false })
          sim.wraiths = sim.wraiths.filter((w) => w.id !== wr.id)
          setWaveKills((k) => k + 1)
        }
        return
      }
    }

    // 3. Otherwise select clicked building
    const hit = hitBuilding(px, py)
    if (hit) onSelectBuilding(hit)
  }

  const waveCooldownLeftMs = Math.max(0, WAVE_CLAIM_COOLDOWN_MS - (now - (hideout.lastWaveClaimAt || 0)))
  const waveReady = waveCooldownLeftMs <= 0 && !waveBusy

  async function triggerShockwave() {
    if (!waveReady) return
    const sim = simRef.current
    sim.shockwaveAge = 0
    for (const wr of sim.wraiths) {
      sim.texts.push({ x: wr.x, y: wr.y - 0.2, text: '✦ PURKAUS!', color: '#8efbe4', age: 0 })
      sim.orbs.push({ id: sim.nextId++, x: wr.x, y: wr.y, age: 0, collected: false })
    }
    sim.wraiths = []
    await onClaimWave()
  }

  return (
    <div className="hideout-stage-wrap">
      <canvas
        ref={canvasRef}
        className="hideout-canvas"
        style={{ cursor: hovered ? 'pointer' : 'crosshair' }}
        onMouseMove={handleCanvasMove}
        onMouseLeave={() => setHovered(null)}
        onClick={handleCanvasClick}
        aria-label="Usvakätkön 2.5D-leirinäkymä"
      />
      <div className="hideout-stage-hud-top">
        <span className="hideout-chip">🛡️ Aaltovartio · Torjutut henget: {waveKills}</span>
        {orbBoost > 0 && <span className="hideout-chip">✨ Poimitut pallot: {orbBoost}</span>}
        <span className="hideout-chip hideout-chip-hint">Klikkaa rakennusta, henkiä tai sirpalepalloja</span>
      </div>
      <div className="hideout-stage-hud-bottom">
        <button
          type="button"
          className={`hideout-burst-btn ${waveReady ? 'is-ready' : ''}`}
          disabled={!waveReady}
          onClick={() => void triggerShockwave()}
        >
          {waveBusy
            ? '⚡ Lunastetaan aaltoa…'
            : waveReady
              ? '⚡ Käytä Usvapurkaus & kerää saalis'
              : `⏳ Usvapurkaus valmis ${Math.ceil(waveCooldownLeftMs / 1000)} s`}
        </button>
      </div>
    </div>
  )
}
