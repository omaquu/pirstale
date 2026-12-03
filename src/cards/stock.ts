import type { Card } from './card'

const tileSize = 192
const coatings = new Map<string, HTMLCanvasElement>()

function noise(x: number, y: number) {
  let bits = Math.imul(x + 935, 374761393) + Math.imul(y + 51, 668265263)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296
}

// Distinct cardstock base hue tints per rarity tier (Common / Uncommon / Rare / Epic / Legendary / Unique)
const TIER_TINTS: Record<string, { fill: string; fiberA: string; fiberB: string }> = {
  common: { fill: 'rgba(34, 32, 46, 0.22)', fiberA: '#e8d8be28', fiberB: '#0d0b1638' },
  uncommon: { fill: 'rgba(26, 98, 62, 0.42)', fiberA: '#9af5be36', fiberB: '#0a221644' },
  rare: { fill: 'rgba(26, 76, 146, 0.46)', fiberA: '#8fd2ff3c', fiberB: '#09183248' },
  epic: { fill: 'rgba(94, 38, 142, 0.48)', fiberA: '#deb0ff3e', fiberB: '#1c0a2e4a' },
  legendary: { fill: 'rgba(138, 86, 18, 0.46)', fiberA: '#ffe29444', fiberB: '#2a16044a' },
  unique: { fill: 'rgba(18, 92, 98, 0.44)', fiberA: '#8efcf048', fiberB: '#071f264c' },
}

const tintedPapers = new Map<string, HTMLCanvasElement>()

function paperTile(tierId = 'common') {
  const key = tierId in TIER_TINTS ? tierId : 'common'
  const cached = tintedPapers.get(key)
  if (cached) return cached
  const tint = TIER_TINTS[key]
  const tile = document.createElement('canvas')
  tile.width = tile.height = tileSize
  const ctx = tile.getContext('2d')!
  const pixels = ctx.createImageData(tileSize, tileSize)
  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const grain = 18 + 64 * noise(x, y) + 10 * Math.cos(((x + y * 2) * Math.PI) / 24)
      const i = (y * tileSize + x) * 4
      pixels.data.set([grain + 7, grain + 2, grain + 10, 255], i)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  // Apply tier-specific cardstock hue wash
  ctx.fillStyle = tint.fill
  ctx.fillRect(0, 0, tileSize, tileSize)
  for (let i = 0; i < 430; i++) {
    const x = noise(i, 1) * tileSize
    const y = noise(i, 2) * tileSize
    ctx.strokeStyle = i % 2 ? tint.fiberA : tint.fiberB
    ctx.lineWidth = 0.55 + noise(i, 3) * 0.65
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 3, y - 1, x + 3 + noise(i, 4) * 8, y + noise(i, 5) * 4 - 2)
    ctx.stroke()
  }
  tintedPapers.set(key, tile)
  return tile
}

export function stockTile(grade: Card['grade'], angle = 0, tierId?: string) {
  const resolvedTier = tierId ?? (grade === 'unique' ? 'unique' : grade === 'legendary' ? 'legendary' : 'common')
  const basePaper = paperTile(resolvedTier)
  const step = Math.round(Math.max(-1, Math.min(1, angle)) * 12)

  // Common / Uncommon / Rare: distinct hue-tinted textured cardstock (no heavy holo)
  if (grade === 'regular' && resolvedTier !== 'epic') return basePaper

  const key = `${grade}:${resolvedTier}:${step}`
  const cached = coatings.get(key)
  if (cached) return cached

  const tile = document.createElement('canvas')
  tile.width = tile.height = tileSize
  const ctx = tile.getContext('2d')!
  ctx.drawImage(basePaper, 0, 0)

  if (grade === 'regular' && resolvedTier === 'epic') {
    // Subtle amethyst satin diagonal lustre for Epic cards
    const shift = step * 7
    const grad = ctx.createLinearGradient(shift, 0, tileSize + shift, tileSize)
    grad.addColorStop(0, 'rgba(182, 118, 255, 0.04)')
    grad.addColorStop(0.45, 'rgba(226, 178, 255, 0.22)')
    grad.addColorStop(0.55, 'rgba(255, 224, 255, 0.14)')
    grad.addColorStop(1, 'rgba(148, 86, 230, 0.04)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, tileSize, tileSize)
    coatings.set(key, tile)
    return tile
  }

  if (grade === 'legendary') {
    // Rich 24k LEGENDARY golden metallic sheen ("kultainen kiilto") with warm specular foil sweep + gold star glints!
    ctx.save()
    const shift = step * 10
    const baseGold = ctx.createLinearGradient(0, 0, tileSize, tileSize)
    baseGold.addColorStop(0, 'rgba(255, 205, 72, 0.28)')
    baseGold.addColorStop(0.5, 'rgba(255, 232, 134, 0.36)')
    baseGold.addColorStop(1, 'rgba(218, 138, 28, 0.26)')
    ctx.fillStyle = baseGold
    ctx.fillRect(0, 0, tileSize, tileSize)
    for (let band = -2; band <= 4; band++) {
      const bx = band * 48 + shift
      const g = ctx.createLinearGradient(bx, 0, bx + 46, tileSize)
      g.addColorStop(0, 'rgba(255, 210, 82, 0)')
      g.addColorStop(0.32, 'rgba(255, 224, 118, 0.36)')
      g.addColorStop(0.5, 'rgba(255, 252, 218, 0.68)')
      g.addColorStop(0.68, 'rgba(246, 172, 48, 0.34)')
      g.addColorStop(1, 'rgba(255, 196, 66, 0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, tileSize, tileSize)
    }
    // Fine brushed metallic gold crosshatch + golden star glints
    ctx.strokeStyle = 'rgba(255, 238, 170, 0.24)'
    ctx.lineWidth = 0.85
    for (let i = -tileSize; i < tileSize * 2; i += 7) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i - tileSize * 0.5, tileSize)
      ctx.stroke()
    }
    for (let i = 0; i < 48; i++) {
      const px = noise(i, 11) * tileSize
      const py = noise(i, 19) * tileSize
      const phase = Math.max(0, Math.cos(noise(i, 23) * Math.PI * 2 - step * 0.24)) ** 5
      if (phase > 0.1) {
        ctx.fillStyle = `rgba(255, 248, 206, ${(phase * 0.95).toFixed(2)})`
        ctx.fillRect(px - 3, py - 0.6, 6, 1.2)
        ctx.fillRect(px - 0.6, py - 3, 1.2, 6)
      }
    }
    ctx.restore()
    coatings.set(key, tile)
    return tile
  }

  // UNIQUE: Our fanciest full-spectrum prismatic faceted rainbow holo!
  const pitch = 16
  const period = tileSize / pitch
  function corner(x: number, y: number) {
    const a = (x + period) % period
    const b = (y + period) % period
    return [x * pitch + (noise(a, b) - 0.5) * 12, y * pitch + (noise(b, a + 3) - 0.5) * 12]
  }
  for (let y = -1; y <= period; y++) {
    for (let x = -1; x <= period; x++) {
      const corners = [corner(x, y), corner(x + 1, y), corner(x + 1, y + 1), corner(x, y + 1)]
      for (const [k, indices] of [
        [0, [0, 1, 2]],
        [1, [0, 2, 3]],
      ] as const) {
        const normal = noise(((x + period) % period) + k * 31, (y + period) % period)
        const response = Math.max(0, Math.cos(normal * Math.PI * 2 - step * 0.20))
        const glint = response ** 7
        const hue = (normal * 250 + x * 12 + y * 6 + step * 7 + 135) % 360
        ctx.fillStyle = `hsla(${hue},88%,${38 + glint * 46}%,${0.13 + 0.72 * glint})`
        ctx.beginPath()
        indices.forEach((v, i) => {
          const [px, py] = corners[v]
          if (i) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        })
        ctx.closePath()
        ctx.fill()
      }
    }
  }
  coatings.set(key, tile)
  return tile
}

const stockUrls = new WeakMap<HTMLCanvasElement, string>()
export function stockBackground(grade: Card['grade'], angle = 0, tierId?: string) {
  const tile = stockTile(grade, angle, tierId)
  let url = stockUrls.get(tile)
  if (!url) {
    url = 'url(' + tile.toDataURL() + ')'
    stockUrls.set(tile, url)
  }
  return url
}
