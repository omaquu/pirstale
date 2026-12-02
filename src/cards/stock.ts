import type { Card } from './card'

const tileSize = 192
const coatings = new Map<string, HTMLCanvasElement>()
function noise(x: number, y: number) {
  let bits = Math.imul(x + 935, 374761393) + Math.imul(y + 51, 668265263)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296
}

function paperTile() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = tileSize
  const ctx = tile.getContext('2d')!
  const pixels = ctx.createImageData(tileSize, tileSize)
  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const grain = 17 + 65 * noise(x, y) + 10 * Math.cos((x + y * 2) * Math.PI / 24)
      const i = (y * tileSize + x) * 4
      pixels.data.set([grain + 8, grain + 1, grain + 11, 255], i)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 430; i++) {
    const x = noise(i, 1) * tileSize, y = noise(i, 2) * tileSize
    ctx.strokeStyle = i % 2 ? '#f5e1be30' : '#100d1836'
    ctx.lineWidth = .55 + noise(i, 3) * .65
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 3, y - 1, x + 3 + noise(i, 4) * 8, y + noise(i, 5) * 4 - 2)
    ctx.stroke()
  }
  return tile
}

let paper: HTMLCanvasElement | undefined
export function stockTile(grade: Card['grade'], angle = 0) {
  paper ??= paperTile()
  if (grade === 'regular') return paper
  const step = Math.round(Math.max(-1, Math.min(1, angle)) * 12)
  const key = grade + step
  const cached = coatings.get(key)
  if (cached) return cached
  const tile = document.createElement('canvas')
  tile.width = tile.height = tileSize
  const ctx = tile.getContext('2d')!
  ctx.drawImage(paper, 0, 0)
  // Irregular facets stay registered to the stock. Tilt changes the reflection of each facet.
  const pitch = 16, period = tileSize / pitch
  function corner(x: number, y: number) {
    const a = (x + period) % period, b = (y + period) % period
    return [x * pitch + (noise(a,b)-.5)*12, y * pitch + (noise(b,a+3)-.5)*12]
  }
  for (let y = -1; y <= period; y++) for (let x = -1; x <= period; x++) {
    const corners = [corner(x,y), corner(x+1,y), corner(x+1,y+1), corner(x,y+1)]
    for (const [k, indices] of [[0,[0,1,2]], [1,[0,2,3]]] as const) {
      const normal = noise((x+period)%period + k*31,(y+period)%period)
      const response = Math.max(0, Math.cos(normal * Math.PI*2 - step*.18))
      const glint = response ** 9
      const hue = grade === 'unique' ? (normal*210 + x*8 + step*5 + 135) % 360 : 42
      ctx.fillStyle = 'hsla(' + hue + ',78%,' + (35 + glint*42) + '%,' + (.09 + .65*glint) + ')'
      ctx.beginPath()
      indices.forEach((v,i) => { const [px,py] = corners[v]; if (i) ctx.lineTo(px,py); else ctx.moveTo(px,py) })
      ctx.closePath()
      ctx.fill()
    }
  }
  coatings.set(key,tile)
  return tile
}

const stockUrls = new WeakMap<HTMLCanvasElement, string>()
export function stockBackground(grade: Card['grade'], angle = 0) {
  const tile = stockTile(grade,angle)
  let url = stockUrls.get(tile)
  if (!url) { url = 'url(' + tile.toDataURL() + ')'; stockUrls.set(tile,url) }
  return url
}
