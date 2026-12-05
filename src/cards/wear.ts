/**
 * Realistic TCG wear progression:
 * - Intact > 75% (including ANY brand-new card: 5/5 Common, 8/8 Uncommon, 16/16 Epic, etc.): 0 scratches, 0 curl!
 * - Intact <= 75% (durability or HP drops to 75% or below): scratches & edge scuffs appear smoothly.
 * - Uses <= 4 AND intact <= 55% (or HP <= 35%): physical 3D corner curling begins.
 * - Unique (infinite): never wears from durability, only light scratches when HP <= 75%.
 */
export function cardWearLevels(condition: {
  hp: number
  maximum: number
  uses: number
  maxUses?: number
  infinite?: boolean
}): { scratchWear: number; curlWear: number; isBroken: boolean } {
  const isBroken = condition.hp === 0 || (!condition.infinite && condition.uses === 0)
  const hpRatio = Math.max(0, Math.min(1, condition.hp / Math.max(1, condition.maximum)))
  if (condition.infinite) {
    const scratchWear = hpRatio > 0.75 ? 0 : Math.min(1, ((0.75 - hpRatio) / 0.75) * 0.75 + 0.12)
    return { scratchWear, curlWear: 0, isBroken }
  }
  const uses = Math.max(0, Number.isFinite(condition.uses) ? condition.uses : 0)
  const maxU = Math.max(1, Number.isFinite(condition.maxUses ?? 8) ? (condition.maxUses ?? 8) : 8)
  const durRatio = Math.max(0, Math.min(1, uses / maxU))
  const intactRatio = Math.min(hpRatio, durRatio)
  if (intactRatio > 0.75) {
    return { scratchWear: 0, curlWear: 0, isBroken: false }
  }
  // Ramp scratches smoothly from 0.16 at 75% intact up to 1.0 at 0%
  const scratchWear = Math.max(0, Math.min(1, 0.16 + ((0.75 - intactRatio) / 0.75) * 0.84))
  // Physical 3D corner curl only starts once uses <= 4 AND card is <= 55% intact (or critically wounded HP <= 35%)
  let curlWear = 0
  if (uses <= 4 && durRatio <= 0.55) {
    curlWear = Math.max(curlWear, Math.min(1, (5 - uses) / 5))
  }
  if (hpRatio <= 0.35) {
    curlWear = Math.max(curlWear, Math.min(1, (0.35 - hpRatio) / 0.35))
  }
  return { scratchWear, curlWear, isBroken }
}

export function cardWearSeed(id: string) {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
  return (hash >>> 0) % 65521
}

export function seededWearRandom(seed: number) {
  let s = Math.floor(Math.abs(seed) * 9973 + 17) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Character portrait exclusion box on 512x720 card face (unions imageWindow + portraitWindow)
const PORTRAIT_EXCLUSION = { x: 20, y: 68, width: 472, height: 360 }

/**
 * Generates deterministic normalized percentage polygon vertices [x%, y%]
 * tracing progressive broken/chipped trading-card edges as durability decreases
 * (shared between Korttipaja HeroCard and 3D tabletop HologramCard).
 */
export function raggedCardPolygon(wear: number, seed = 1): [number, number][] | null {
  if (wear <= 0.04) return null
  const w = Math.max(0, Math.min(1, wear))
  const rand = seededWearRandom(seed * 29.3 + 7)
  const pts: [number, number][] = []

  // Crisp rounded trading-card corners matching 25px on 512x720 (~4.88% x 3.47%)
  const rx = 4.7
  const ry = 3.35
  // Localized edge break positions matching tabletop shader edgeNotch
  const topDentX = 33 + rand() * 8
  const rightNickY = 47 + rand() * 10
  const leftNickY = 26 + rand() * 14
  const bottomChipX = 60 + rand() * 14

  function edgeBite(side: number, u: number): number {
    // Subtle paper-fiber micro-roughness growing progressively with lost uses
    let bite = (0.06 + rand() * 0.22) * (0.35 + w * 1.05)
    // Top-edge chipped dent (appears immediately from 7/8 durability and deepens!)
    if (side === 0 && w >= 0.08) {
      const xPct = rx + u * (100 - 2 * rx)
      const dist = Math.abs(xPct - topDentX)
      if (dist < 4.6) {
        const k = Math.max(0, 1 - dist / 4.6)
        bite = Math.max(bite, k * k * (0.65 + w * 2.15))
      }
    }
    // Right-edge broken split nick (appears from 6/8 durability!)
    if (side === 1 && w >= 0.18) {
      const yPct = ry + u * (100 - 2 * ry)
      const dist = Math.abs(yPct - rightNickY)
      if (dist < 3.4) {
        const k = Math.max(0, 1 - dist / 3.4)
        bite = Math.max(bite, k * (0.55 + w * 1.85))
      }
    }
    // Bottom-edge chip at medium wear (from 5/8 durability)
    if (side === 2 && w >= 0.30) {
      const xPct = (100 - rx) - u * (100 - 2 * rx)
      const dist = Math.abs(xPct - bottomChipX)
      if (dist < 3.6) {
        const k = Math.max(0, 1 - dist / 3.6)
        bite = Math.max(bite, k * k * (0.50 + w * 1.75))
      }
    }
    // Left-edge tear nick at heavier wear (from 4/8 durability)
    if (side === 3 && w >= 0.38) {
      const yPct = (100 - ry) - u * (100 - 2 * ry)
      const dist = Math.abs(yPct - leftNickY)
      if (dist < 3.2) {
        const k = Math.max(0, 1 - dist / 3.2)
        bite = Math.max(bite, k * (0.45 + w * 1.55))
      }
    }
    return Math.min(2.9, bite)
  }

  function addCorner(cx: number, cy: number, a0: number, a1: number, scuffed: boolean) {
    const steps = 4
    // Progressive corner blunting & broken corner fraying as durability drops
    const cornerSoft = scuffed ? 0.22 + w * 1.15 : 0.12 + w * 0.65
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const ang = a0 + (a1 - a0) * t
      const midWeight = Math.sin(t * Math.PI)
      const nibble = midWeight * cornerSoft * (0.72 + rand() * 0.48)
      const x = cx + Math.cos(ang) * Math.max(1.1, rx - nibble)
      const y = cy + Math.sin(ang) * Math.max(0.85, ry - nibble * 0.85)
      pts.push([x, y])
    }
  }

  // Top-left corner
  addCorner(rx, ry, Math.PI, Math.PI * 1.5, true)
  const hSegs = 24
  for (let i = 1; i < hSegs; i++) {
    const u = i / hSegs
    pts.push([rx + u * (100 - 2 * rx), edgeBite(0, u)])
  }
  // Top-right corner
  addCorner(100 - rx, ry, Math.PI * 1.5, Math.PI * 2, true)
  const vSegs = 30
  for (let i = 1; i < vSegs; i++) {
    const u = i / vSegs
    pts.push([100 - edgeBite(1, u), ry + u * (100 - 2 * ry)])
  }
  // Bottom-right corner
  addCorner(100 - rx, 100 - ry, 0, Math.PI * 0.5, false)
  for (let i = 1; i < hSegs; i++) {
    const u = i / hSegs
    pts.push([100 - rx - u * (100 - 2 * rx), 100 - edgeBite(2, u)])
  }
  // Bottom-left corner
  addCorner(rx, 100 - ry, Math.PI * 0.5, Math.PI, true)
  for (let i = 1; i < vSegs; i++) {
    const u = i / vSegs
    pts.push([edgeBite(3, u), 100 - ry - u * (100 - 2 * ry)])
  }

  return pts
}

export function raggedCardClipPath(wear: number, seed = 1): string | undefined {
  const pts = raggedCardPolygon(wear, seed)
  if (!pts) return undefined
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(', ')})`
}

/**
 * Paints progressive TCG edge-whitening, exposed paperboard fiber & chipped corners
 * right along the broken card perimeter (matching the 3D tabletop shader rim).
 */
export function paintRaggedEdgeRim(ctx: CanvasRenderingContext2D, wear: number, seed = 1) {
  const pts = raggedCardPolygon(wear, seed)
  if (!pts || pts.length < 3) return
  const w = Math.max(0, Math.min(1, wear))
  const rand = seededWearRandom(seed * 41.9 + 11)

  ctx.save()
  ctx.beginPath()
  ctx.moveTo((pts[0][0] / 100) * 512, (pts[0][1] / 100) * 720)
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo((pts[i][0] / 100) * 512, (pts[i][1] / 100) * 720)
  }
  ctx.closePath()
  ctx.clip()

  // Dark inner bevel shadow just inside torn cardboard edge
  ctx.strokeStyle = `rgba(12, 8, 20, ${(0.22 + w * 0.34).toFixed(3)})`
  ctx.lineWidth = 3.2 + w * 2.8
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Exposed raw ivory-white cardboard edge-whitening along broken perimeter
  ctx.strokeStyle = `rgba(246, 241, 232, ${(0.24 + w * 0.46).toFixed(3)})`
  ctx.lineWidth = 1.4 + w * 2.1
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Irregular white edge-chipping & frayed fiber flakes concentrated on corners & chipped dents
  for (let i = 0; i < pts.length; i++) {
    const [pxPct, pyPct] = pts[i]
    const x = (pxPct / 100) * 512
    const y = (pyPct / 100) * 720
    const nearCorner = (pxPct < 10 || pxPct > 90) && (pyPct < 10 || pyPct > 90)
    const indented =
      (pyPct > 0.45 && pyPct < 6) ||
      (pxPct < 99.55 && pxPct > 94) ||
      (pxPct > 0.45 && pxPct < 6) ||
      (pyPct < 99.55 && pyPct > 94)
    const prob = nearCorner ? 0.52 + w * 0.34 : indented ? 0.58 + w * 0.32 : 0.14 + w * 0.24
    if (rand() > prob) continue
    const nx = (256 - x) / 360
    const ny = (360 - y) / 360
    const chipW = (nearCorner ? 3.2 : indented ? 4.0 : 1.6) + rand() * (2.6 + w * 5.2)
    const chipH = 1.5 + rand() * (2.6 + w * 3.8)
    ctx.save()
    ctx.translate(x + nx * chipW * 0.44, y + ny * chipW * 0.44)
    ctx.rotate(rand() * Math.PI)
    ctx.fillStyle = `rgba(246, 243, 236, ${(0.24 + rand() * 0.48 * w).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(0, 0, chipW * 0.5, chipH * 0.36, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

/**
 * Paints small, delicate, light-angle-reflective micro-scratches and border scuffs.
 * When maskPortrait is true (front face), scratches are strictly clipped OUT of the
 * character portrait window so the hero artwork stays 100% scratch-free!
 * Changing lightAngle shifts anisotropic specular glints across individual micro-scratches.
 */
export function paintWearOverlay(
  ctx: CanvasRenderingContext2D,
  wear: number,
  seed = 1,
  clear = true,
  lightAngle = 0.35,
  maskPortrait = true,
  deep = false,
) {
  if (clear) ctx.clearRect(0, 0, 512, 720)
  // Mint / intact cards stay completely spotless — zero scratches!
  if (wear <= 0.04) return
  const w = Math.max(0, Math.min(1, wear))
  const rand = seededWearRandom(seed * 19.7 + 3)

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(2, 2, 508, 716, 25)
  if (maskPortrait) {
    // Even-odd hole punch around character portrait so ZERO scratches ever touch the character!
    ctx.rect(
      PORTRAIT_EXCLUSION.x,
      PORTRAIT_EXCLUSION.y,
      PORTRAIT_EXCLUSION.width,
      PORTRAIT_EXCLUSION.height,
    )
    ctx.clip('evenodd')
  } else {
    ctx.clip()
  }

  // Anisotropic light-reactive micro-scratch: glints bright silvery-champagne when angled to catch the light,
  // and settles into a subtle recessed dark hairline when tilted away!
  function microScratch(x0: number, y0: number, theta: number, len: number, width: number, baseVis: number) {
    const dx = Math.cos(theta) * len
    const dy = Math.sin(theta) * len
    const midX = x0 + dx * 0.5 + (rand() - 0.5) * 2.4
    const midY = y0 + dy * 0.5 + (rand() - 0.5) * 2.4
    // Anisotropic specular response to current card tilt / light angle
    const align = Math.abs(Math.sin(theta - lightAngle * 1.35))
    const spec = Math.pow(align, 3.0)
    const nx = -Math.sin(theta)
    const ny = Math.cos(theta)

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // Crisp dark etched micro-groove
    ctx.strokeStyle = `rgba(8, 5, 16, ${Math.min(0.82, baseVis * (0.48 + (1 - spec) * 0.36)).toFixed(3)})`
    ctx.lineWidth = width * 1.15
    ctx.beginPath()
    ctx.moveTo(x0 + nx * 0.9, y0 + ny * 0.9)
    ctx.quadraticCurveTo(midX + nx * 0.9, midY + ny * 0.9, x0 + dx + nx * 0.9, y0 + dy + ny * 0.9)
    ctx.stroke()

    // Specular light-catching micro-glint along the scratch ridge (clearly readable on tabletop & Korttipaja!)
    const glintAlpha = Math.min(0.95, baseVis * ((deep ? 0.60 : 0.38) + spec * 0.78))
    const grad = ctx.createLinearGradient(x0, y0, x0 + dx, y0 + dy)
    grad.addColorStop(0, `rgba(255, 250, 238, ${(glintAlpha * 0.32).toFixed(3)})`)
    grad.addColorStop(0.5, `rgba(255, 253, 246, ${glintAlpha.toFixed(3)})`)
    grad.addColorStop(1, `rgba(232, 242, 255, ${(glintAlpha * 0.30).toFixed(3)})`)
    ctx.strokeStyle = grad
    ctx.lineWidth = width * (1.05 + spec * 0.45)
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(midX, midY, x0 + dx, y0 + dy)
    ctx.stroke()
    ctx.restore()
  }

  // Pick a random point strictly outside the portrait zone (top header, side rims, or lower stats/lore area)
  function pickFramePoint(): [number, number] {
    const zone = rand()
    if (!maskPortrait) {
      return [18 + rand() * 476, 18 + rand() * 684]
    }
    if (zone < 0.24) {
      // Top header cardstock strip (above portrait)
      return [16 + rand() * 480, 12 + rand() * 50]
    }
    if (zone < 0.38) {
      // Narrow outer left/right borders
      const isLeft = rand() < 0.5
      return [isLeft ? 6 + rand() * 14 : 492 + rand() * 14, 24 + rand() * 660]
    }
    // Lower card cardstock (stats, lore & bottom border — completely below hero portrait!)
    return [18 + rand() * 476, 434 + rand() * 270]
  }

  // Small delicate reflective micro-scratches (16–52px long, crisp hairlines outside hero portrait!)
  const scratchCount = Math.round(8 + w * 22)
  for (let i = 0; i < scratchCount; i++) {
    const [sx, sy] = pickFramePoint()
    const theta = rand() * Math.PI
    const len = (deep ? 28 : 16) + rand() * (22 + w * (deep ? 30 : 18))
    const width = (deep ? 2.25 : 1.15) + rand() * (deep ? 1.3 : 0.72)
    const vis = 0.56 + w * 0.40
    microScratch(sx, sy, theta, len, width, vis)
  }

  if (deep) {
    // A longer gouge on each torn half remains readable on inventory-size cards.
    microScratch(72 + rand() * 55, 489 + rand() * 100, -.55 - rand() * .33, 82 + rand() * 31, 3.2, 1)
    microScratch(333 + rand() * 80, 591 + rand() * 63, -.82 - rand() * .72, 76 + rand() * 29, 2.9, 1)
  }

  // Small corner stress hairlines near worn corners only (never crossing the portrait!)
  if (w >= 0.20) {
    const cornerScratches: [number, number, number, number][] = [
      [14, 54, -0.78, 28 + w * 18],
      [496, 56, 2.38, 24 + w * 16],
      [16, 668, 0.72, 28 + w * 22],
      [494, 666, -2.35, 30 + w * 22],
    ]
    for (const [cx, cy, ang, len] of cornerScratches) {
      if (rand() < 0.45 + w * 0.55) {
        microScratch(cx, cy, ang + (rand() - 0.5) * 0.25, len, 0.85, 0.42 + w * 0.38)
      }
    }
  }

  // Subtle frayed white cardboard micro-scuffs right along the outer broken edges
  const scuffs = Math.round(6 + w * 26)
  for (let i = 0; i < scuffs; i++) {
    const side = i % 4
    const pos = rand()
    const len = 4 + rand() * (8 + w * 14)
    const thick = 1.0 + rand() * (1.2 + w * 2.2)
    ctx.fillStyle = `rgba(246, 243, 236, ${(0.18 + rand() * 0.34 * w).toFixed(3)})`
    if (side === 0) ctx.fillRect(pos * 485, 2, len, thick)
    else if (side === 1) ctx.fillRect(pos * 485, 718 - thick, len, thick)
    else if (side === 2) ctx.fillRect(2, pos * 695, thick, len)
    else ctx.fillRect(510 - thick, pos * 695, thick, len)
  }

  ctx.restore()
}
