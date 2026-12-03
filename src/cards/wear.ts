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
 * Authentic damaged trading-card fold creases, spiderweb cracks, surface scratches
 * and frayed white cardstock edges — shared between 3D HologramCard and Korttipaja HeroCard!
 */
export function paintWearOverlay(ctx: CanvasRenderingContext2D, wear: number, seed = 1) {
  ctx.clearRect(0, 0, 512, 720)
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
