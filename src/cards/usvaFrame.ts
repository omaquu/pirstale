// Transparent spot ink only. The shared stock owns the hue, foil and tilt response.
export function paintUsvaFrame(ctx: CanvasRenderingContext2D, tint: string, number: number, count: number) {
  ctx.save()
  ctx.strokeStyle = ctx.fillStyle = tint
  ctx.lineWidth = 1.4
  ctx.globalAlpha = .86
  for (const side of [1,-1]) {
    ctx.save()
    if (side < 0) { ctx.translate(512,0); ctx.scale(-1,1) }
    for (const y of [0,720]) {
      ctx.save()
      ctx.translate(0,y)
      if (y) ctx.scale(1,-1)
      ctx.stroke(new Path2D('M15 68 Q11 9 84 16 Q28 20 15 68 M13 103 Q27 31 39 29 Q64 17 118 18 M17 35 Q21 15 46 16'))
      ctx.restore()
    }
    for (const y of [114,422]) {
      ctx.save(); ctx.translate(20,y)
      ctx.fill(new Path2D('M0 -12 L6 0 L0 12 L-6 0 Z'))
      ctx.restore()
    }
    ctx.restore()
  }
  ctx.textAlign='center'
  ctx.font='bold 14px Georgia'
  ctx.fillText(`USVAVALA  ·  ${String(number).padStart(2,'0')} / ${count}`,256,662,164)
  ctx.restore()
}
