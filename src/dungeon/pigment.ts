export type Brush = CanvasRenderingContext2D
export const noise = (x: number, y: number) => Math.abs(Math.sin(x * 13.41 + y * 81.7) * 456.78) % 1

export function poly(c: Brush, color: string, ...points: number[]) {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1])
  c.closePath(); c.fillStyle = color; c.fill()
}
export function oval(c: Brush, color: string, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); c.fill()
}
export function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color); light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light; c.fillRect(x - r, y - r, r*2, r*2)
}

export function slab(c: Brush, y: number, h: number, top: string, left: string, right: string, w = 52) {
  const d = w * 27 / 52
  poly(c, left, -w,y, 0,y+d, 0,y+d+h, -w,y+h)
  poly(c, right, w,y, 0,y+d, 0,y+d+h, w,y+h)
  poly(c, top, 0,y-d, w,y, 0,y+d, -w,y)
  poly(c, '#e1faff30', -w,y, 0,y+d, w,y, 0,y+d-2)
}
