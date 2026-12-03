function seededRng(seed: number) {
  let s = Math.floor(Math.abs(seed) * 9973 + 17) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Generates deterministic normalized percentage polygon vertices [x%, y%]
 * tracing a photorealistic worn trading-card silhouette (matching real TCG cardboard):
 * edges remain 95% straight and rigid, with subtle corner softening and 1–3 localized
 * small edge dents/chips where fold creases reach the border.
 */
export function raggedCardPolygon(wear: number, seed = 1): [number, number][] | null {
  if (wear <= 0.04) return null
  const w = Math.max(0, Math.min(1, wear))
  const rand = seededRng(seed * 29.3 + 7)
  const pts: [number, number][] = []

  // Crisp rounded trading-card corners matching 25px on 512x720 (~4.88% x 3.47%)
  const rx = 4.7
  const ry = 3.35
  // Localized dent positions matching where main fold creases reach the card border
  const topDentX = 33 + rand() * 8
  const rightNickY = 47 + rand() * 10
  const leftNickY = 24 + rand() * 12

  function edgeBite(side: number, u: number): number {
    // Rigid cardboard edges: tiny paper-grain micro-roughness only (0.04..0.22%)
    let bite = (0.04 + rand() * 0.14) * (0.35 + w * 0.85)
    // Authentic small chewed dent near top edge (like real damaged collector card)
    if (side === 0 && w >= 0.14) {
      const xPct = rx + u * (100 - 2 * rx)
      const dist = Math.abs(xPct - topDentX)
      if (dist < 4.2) {
        const k = Math.max(0, 1 - dist / 4.2)
        bite = Math.max(bite, k * k * (0.45 + w * 1.45))
      }
    }
    // Small sharp crease-split nick on right edge
    if (side === 1 && w >= 0.24) {
      const yPct = ry + u * (100 - 2 * ry)
      const dist = Math.abs(yPct - rightNickY)
      if (dist < 2.8) {
        const k = Math.max(0, 1 - dist / 2.8)
        bite = Math.max(bite, k * (0.35 + w * 1.15))
      }
    }
    // Tiny secondary scuff nick on left edge at heavier wear
    if (side === 3 && w >= 0.42) {
      const yPct = (100 - ry) - u * (100 - 2 * ry)
      const dist = Math.abs(yPct - leftNickY)
      if (dist < 2.6) {
        const k = Math.max(0, 1 - dist / 2.6)
        bite = Math.max(bite, k * (0.25 + w * 0.85))
      }
    }
    return Math.min(2.1, bite)
  }

  function addCorner(cx: number, cy: number, a0: number, a1: number, scuffed: boolean) {
    const steps = 4
    // Subtle authentic corner softening/blunting (never huge chopped triangles)
    const cornerSoft = scuffed ? 0.12 + w * 0.62 : 0.06 + w * 0.30
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const ang = a0 + (a1 - a0) * t
      const midWeight = Math.sin(t * Math.PI)
      const nibble = midWeight * cornerSoft * (0.7 + rand() * 0.45)
      const x = cx + Math.cos(ang) * Math.max(1.2, rx - nibble)
      const y = cy + Math.sin(ang) * Math.max(0.9, ry - nibble * 0.8)
      pts.push([x, y])
    }
  }

  // Top-left corner
  addCorner(rx, ry, Math.PI, Math.PI * 1.5, true)
  const hSegs = 22
  for (let i = 1; i < hSegs; i++) {
    const u = i / hSegs
    pts.push([rx + u * (100 - 2 * rx), edgeBite(0, u)])
  }
  // Top-right corner
  addCorner(100 - rx, ry, Math.PI * 1.5, Math.PI * 2, true)
  const vSegs = 28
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
 * Paints authentic TCG edge-whitening, scuffed corners, and chipped white paperboard
 * right along the card's border & localized dents (matching real played TCG cards).
 */
export function paintRaggedEdgeRim(ctx: CanvasRenderingContext2D, wear: number, seed = 1) {
  const pts = raggedCardPolygon(wear, seed)
  if (!pts || pts.length < 3) return
  const w = Math.max(0, Math.min(1, wear))
  const rand = seededRng(seed * 41.9 + 11)

  ctx.save()
  ctx.beginPath()
  ctx.moveTo((pts[0][0] / 100) * 512, (pts[0][1] / 100) * 720)
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo((pts[i][0] / 100) * 512, (pts[i][1] / 100) * 720)
  }
  ctx.closePath()
  ctx.clip()

  // Subtle thin raw white cardboard edge-whitening hairline around the perimeter
  ctx.strokeStyle = `rgba(244, 240, 232, ${(0.28 + w * 0.42).toFixed(3)})`
  ctx.lineWidth = 1.6 + w * 2.2
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Irregular white edge-chipping & ink-rub flakes concentrated on corners and localized dents
  for (let i = 0; i < pts.length; i++) {
    const [pxPct, pyPct] = pts[i]
    const x = (pxPct / 100) * 512
    const y = (pyPct / 100) * 720
    const nearCorner = (pxPct < 9 || pxPct > 91) && (pyPct < 9 || pyPct > 91)
    const indented =
      (pyPct > 0.45 && pyPct < 5) ||
      (pxPct < 99.55 && pxPct > 95) ||
      (pxPct > 0.45 && pxPct < 5) ||
      (pyPct < 99.55 && pyPct > 95)
    const prob = nearCorner ? 0.65 + w * 0.3 : indented ? 0.55 + w * 0.35 : 0.18 + w * 0.28
    if (rand() > prob) continue
    const nx = (256 - x) / 360
    const ny = (360 - y) / 360
    const chipW = (nearCorner ? 3.5 : indented ? 4.5 : 1.6) + rand() * (3.0 + w * 6.5)
    const chipH = 2.0 + rand() * (3.5 + w * 5.0)
    ctx.save()
    ctx.translate(x + nx * chipW * 0.45, y + ny * chipW * 0.45)
    ctx.rotate(rand() * Math.PI)
    ctx.fillStyle = `rgba(246, 243, 236, ${(0.34 + rand() * 0.56 * Math.min(1, w + 0.25)).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(0, 0, chipW * 0.5, chipH * 0.35, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

/**
 * Authentic damaged trading-card fold creases, spiderweb cracks, surface scratches
 * and frayed white cardstock edges — shared between 3D HologramCard and Korttipaja HeroCard!
 */
export function paintWearOverlay(ctx: CanvasRenderingContext2D, wear: number, seed = 1, clear = true) {
  if (clear) ctx.clearRect(0, 0, 512, 720)
  if (wear <= 0.04) return
  const rand = seededRng(seed * 13.7 + 1)

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(2, 2, 508, 716, 25)
  ctx.clip()

  function creasePath(pts: [number, number][], width: number, alpha: number) {
    if (pts.length < 2) return
    ctx.save()
    ctx.lineJoin = 'bevel'
    ctx.lineCap = 'round'
    ctx.strokeStyle = `rgba(244, 240, 232, ${(alpha * 0.24).toFixed(3)})`
    ctx.lineWidth = width * 3.8
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
    ctx.strokeStyle = `rgba(14, 10, 22, ${(alpha * 0.58).toFixed(3)})`
    ctx.lineWidth = width * 1.15
    ctx.beginPath()
    ctx.moveTo(pts[0][0] + 1.5, pts[0][1] + 1.8)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + 1.5, pts[i][1] + 1.8)
    ctx.stroke()
    ctx.strokeStyle = `rgba(248, 245, 238, ${Math.min(0.96, alpha).toFixed(3)})`
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
    ctx.restore()
  }

  function jaggedLine(x0: number, y0: number, x1: number, y1: number, segs: number, jitter: number): [number, number][] {
    const pts: [number, number][] = [[x0, y0]]
    for (let i = 1; i < segs; i++) {
      const u = i / segs
      pts.push([
        x0 + (x1 - x0) * u + (rand() - 0.5) * jitter,
        y0 + (y1 - y0) * u + (rand() - 0.5) * jitter,
      ])
    }
    pts.push([x1, y1])
    return pts
  }

  const mainCreases: { minWear: number; pts: [number, number][]; w: number; a: number }[] = [
    { minWear: 0.08, pts: jaggedLine(0, 145, 165, 0, 5, 10), w: 1.6, a: 0.78 },
    { minWear: 0.14, pts: jaggedLine(370, 720, 512, 560, 5, 11), w: 1.7, a: 0.80 },
    { minWear: 0.24, pts: jaggedLine(0, 410, 512, 340, 8, 16), w: 2.1, a: 0.88 },
    { minWear: 0.34, pts: jaggedLine(88, 0, 430, 720, 9, 18), w: 2.0, a: 0.86 },
    { minWear: 0.44, pts: jaggedLine(512, 165, 120, 610, 8, 18), w: 1.8, a: 0.84 },
    { minWear: 0.52, pts: jaggedLine(235, 25, 95, 510, 7, 15), w: 2.2, a: 0.90 },
    { minWear: 0.58, pts: jaggedLine(265, 12, 495, 255, 6, 14), w: 1.8, a: 0.86 },
    { minWear: 0.64, pts: jaggedLine(0, 260, 345, 490, 7, 16), w: 1.9, a: 0.88 },
    { minWear: 0.70, pts: jaggedLine(18, 635, 340, 415, 6, 14), w: 2.3, a: 0.92 },
    { minWear: 0.78, pts: jaggedLine(310, 0, 210, 720, 9, 22), w: 2.4, a: 0.94 },
    { minWear: 0.84, pts: jaggedLine(0, 545, 512, 455, 8, 18), w: 2.2, a: 0.92 },
    { minWear: 0.90, pts: jaggedLine(480, 40, 24, 340, 7, 18), w: 2.1, a: 0.92 },
  ]

  for (const c of mainCreases) {
    if (wear >= c.minWear) {
      const strength = Math.min(1, 0.55 + (wear - c.minWear) * 1.4)
      creasePath(c.pts, c.w * (0.75 + strength * 0.35), c.a * strength)
    }
  }

  // Frayed white cardstock micro-scuffs & edge chips around outer borders
  const scuffs = Math.round(wear * 48)
  for (let i = 0; i < scuffs; i++) {
    const side = i % 4
    const pos = rand()
    const len = 6 + rand() * (14 + wear * 20)
    const thick = 1.6 + rand() * (2.2 + wear * 3.8)
    ctx.fillStyle = `rgba(246, 243, 236, ${(0.38 + rand() * 0.50 * wear).toFixed(3)})`
    if (side === 0) ctx.fillRect(pos * 485, 2, len, thick)
    else if (side === 1) ctx.fillRect(pos * 485, 718 - thick, len, thick)
    else if (side === 2) ctx.fillRect(2, pos * 695, thick, len)
    else ctx.fillRect(510 - thick, pos * 695, thick, len)
  }

  // Fine diagonal surface scratches across portrait & foil
  const scratches = Math.round(2 + wear * 8)
  for (let i = 0; i < scratches; i++) {
    const sx = 28 + rand() * 454
    const sy = 36 + rand() * 648
    const angle = (rand() - 0.5) * 1.5
    const len = 40 + rand() * 145
    creasePath(
      jaggedLine(sx, sy, sx + Math.cos(angle) * len, sy + Math.sin(angle) * len, 4, 5),
      1.15,
      0.58 + wear * 0.30,
    )
  }

  ctx.restore()
}
