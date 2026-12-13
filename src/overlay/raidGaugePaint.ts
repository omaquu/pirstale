import type { BossKind } from '../cards/card'

export const raidDebuffPlateSize = { width: 296, height: 56 }
export const raidHealthPlateSize = { width: 256, height: 96 }
export const raidBossPlateSize = { width: 768, height: 176 }

const DEBUFF_SOCKETS = [
  { key: 'burning', icon: '🔥', glow: '#ff6a22', bg: '#3b1508' },
  { key: 'frozen', icon: '❄', glow: '#66e6ff', bg: '#0c2a3a' },
  { key: 'stunned', icon: '★', glow: '#ffe158', bg: '#382d08' },
  { key: 'webbed', icon: '🕸', glow: '#c88cff', bg: '#26143d' },
  { key: 'poisoned', icon: '☠', glow: '#72f042', bg: '#15300c' },
  { key: 'feared', icon: '👁', glow: '#ff5228', bg: '#3d100a' },
] as const

const BUFF_SOCKETS = [
  { key: 'shield', icon: '🛡', glow: '#54ccff', bg: '#0d2a42' },
  { key: 'atk', icon: '⚔', glow: '#ff9d42', bg: '#3b1f0b' },
  { key: 'crit', icon: '🎯', glow: '#ffd95e', bg: '#3a2d0a' },
  { key: 'doubleAtk', icon: '⚡', glow: '#d482ff', bg: '#2c1444' },
  { key: 'loot', icon: '🍀', glow: '#5ee88d', bg: '#0f321c' },
] as const

export function paintTopDebuffPlate(canvas: HTMLCanvasElement, active: Record<string, boolean>) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const sockets: { key: string; icon: string; glow: string; bg: string }[] = [...DEBUFF_SOCKETS]
  if (active.weatherSandstorm) {
    sockets.push({ key: 'weatherSandstorm', icon: '🌪', glow: '#f0a848', bg: '#3a240a' })
  } else if (active.weatherSunlight) {
    sockets.push({ key: 'weatherSunlight', icon: '☀️', glow: '#ffe45c', bg: '#3d3008' })
  }
  const slotW = 38
  const gap = 3
  const totalW = sockets.length * slotW + (sockets.length - 1) * gap
  const startX = (canvas.width - totalW) / 2
  const cy = canvas.height / 2

  sockets.forEach((sock, i) => {
    const on = Boolean(active[sock.key])
    const cx = startX + i * (slotW + gap) + slotW / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 16.5, 0, Math.PI * 2)
    if (on) {
      ctx.shadowColor = sock.glow
      ctx.shadowBlur = 14
      ctx.fillStyle = sock.bg
      ctx.fill()
      ctx.lineWidth = 2.6
      ctx.strokeStyle = sock.glow
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.52)'
      ctx.fill()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = 'rgba(130, 118, 158, 0.28)'
      ctx.stroke()
      ctx.globalAlpha = 0.24
    }
    ctx.font = 'bold 19px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = on ? '#ffffff' : '#9688b4'
    ctx.fillText(sock.icon, cx, cy + 1)
    ctx.restore()
  })
}

export function paintBottomHudPlate(
  canvas: HTMLCanvasElement,
  hp: number,
  maxHp: number,
  shieldHp: number,
  activeBuffs: Record<string, boolean>,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Flush tabletop HP bar + blue absorb shield segment
  const barX = 12
  const barY = 8
  const barW = canvas.width - 24
  const barH = 30
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(barX, barY, barW, barH, 15)
  ctx.fillStyle = 'rgba(12, 8, 22, 0.88)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = shieldHp > 0 ? '#5cd4ff' : 'rgba(155, 130, 194, 0.72)'
  ctx.stroke()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(barX + 2, barY + 2, barW - 4, barH - 4, 13)
  ctx.clip()

  const denom = Math.max(1, maxHp, hp + shieldHp)
  const hpW = Math.max(0, Math.min(barW - 4, ((barW - 4) * hp) / denom))
  const shW = Math.max(0, Math.min(barW - 4 - hpW, ((barW - 4) * shieldHp) / denom))
  const ratio = hp / Math.max(1, maxHp)
  const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0)
  if (ratio <= 0.3) {
    hpGrad.addColorStop(0, '#c7263b')
    hpGrad.addColorStop(1, '#ff6464')
  } else if (ratio <= 0.6) {
    hpGrad.addColorStop(0, '#d89a24')
    hpGrad.addColorStop(1, '#ffd45e')
  } else {
    hpGrad.addColorStop(0, '#2bb86d')
    hpGrad.addColorStop(1, '#6ef0a4')
  }
  if (hpW > 0) {
    ctx.fillStyle = hpGrad
    ctx.fillRect(barX + 2, barY + 2, hpW, barH - 4)
  }
  if (shW > 0) {
    const shGrad = ctx.createLinearGradient(barX + hpW, 0, barX + hpW + shW, 0)
    shGrad.addColorStop(0, '#26b0ff')
    shGrad.addColorStop(1, '#8cf0ff')
    ctx.fillStyle = shGrad
    ctx.fillRect(barX + 2 + hpW, barY + 2, shW, barH - 4)
  }
  ctx.restore()

  const label = `${hp}${shieldHp > 0 ? `+${shieldHp}` : ''}/${maxHp}`
  ctx.font = '800 18px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(6, 3, 12, 0.92)'
  ctx.strokeText(label, canvas.width / 2, barY + barH / 2 + 1)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(label, canvas.width / 2, barY + barH / 2 + 1)
  ctx.restore()

  // Engraved tabletop Buff sockets directly under the HP bar (dim when inactive, lit up when active!)
  const slotW = 44
  const gap = 5
  const totalW = BUFF_SOCKETS.length * slotW + (BUFF_SOCKETS.length - 1) * gap
  const startX = (canvas.width - totalW) / 2
  const cy = 67

  BUFF_SOCKETS.forEach((sock, i) => {
    const on = Boolean(activeBuffs[sock.key])
    const cx = startX + i * (slotW + gap) + slotW / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 18, 0, Math.PI * 2)
    if (on) {
      ctx.shadowColor = sock.glow
      ctx.shadowBlur = 13
      ctx.fillStyle = sock.bg
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = sock.glow
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.52)'
      ctx.fill()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = 'rgba(130, 118, 158, 0.28)'
      ctx.stroke()
      ctx.globalAlpha = 0.24
    }
    ctx.font = 'bold 19px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = on ? '#ffffff' : '#9688b4'
    ctx.fillText(sock.icon, cx, cy + 1)
    ctx.restore()
  })
}

const ELEMENT_META: Record<string, { icon: string; label: string }> = {
  fire: { icon: '🔥', label: 'Tuli' },
  ice: { icon: '❄', label: 'Jää' },
  water: { icon: '💧', label: 'Vesi' },
  lightning: { icon: '⚡', label: 'Salama' },
  shadow: { icon: '🌑', label: 'Varjo' },
  gold: { icon: '✨', label: 'Pyhä' },
}

const BOSS_BAR_COLORS: Record<BossKind, [string, string, string]> = {
  kela: ['#1a4f86', '#acebff', '#ffd17c'],
  warden: ['#28c9a8', '#68ffe0', '#48f7c8'],
  spider: ['#c92c7a', '#ff6eb8', '#ff5ea6'],
  ember: ['#d93c14', '#ff9d3b', '#ff8228'],
  angler: ['#1098cc', '#5cf2ff', '#3aeaff'],
  kalma: ['#45584c', '#d2ded0', '#9dc99e'],
  'iki-turso': ['#177084', '#a2f5fc', '#4adbe8'],
  wasp: ['#d4a010', '#ffe45c', '#ffd438'],
  kitt: ['#d91c3e', '#ff64b8', '#42f5ff'],
  sandworm: ['#c96d24', '#f2b858', '#e88b3a'],
  gunslinger: ['#b8521c', '#f2b84b', '#e68c32'],
  lilith: ['#8f0c18', '#ff4c2e', '#d9281e'],
  godzilla: ['#0e5c8c', '#54f0ff', '#38d8ff'],
  muumipappa: ['#2a5d94', '#9cd8ff', '#5cb4f2'],
  'wow-player': ['#2b9e22', '#7dff4a', '#4df038'],
  jackpot: ['#b8860b', '#ffe066', '#ff4fa3'],
  mimic: ['#7a0f3a', '#ffd23a', '#ff2a5a'],
  minotaur: ['#a95b2e', '#e7bf83', '#dc984b'],
}

export function paintBossFloorGauge(
  canvas: HTMLCanvasElement,
  bossId: BossKind,
  bossName: string,
  hp: number,
  maxHp: number,
  resistances: string[],
  weaknesses: string[],
  chestMode: boolean,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = canvas.width
  const H = canvas.height
  ctx.clearRect(0, 0, W, H)

  const [barA, barB, borderCol] = BOSS_BAR_COLORS[bossId] ?? BOSS_BAR_COLORS.warden

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(14, 12, W - 28, H - 24, 24)
  const bg = ctx.createLinearGradient(0, 12, 0, H - 12)
  bg.addColorStop(0, chestMode ? 'rgba(42, 28, 12, 0.88)' : 'rgba(13, 9, 24, 0.84)')
  bg.addColorStop(1, chestMode ? 'rgba(24, 15, 6, 0.90)' : 'rgba(8, 6, 16, 0.88)')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = chestMode ? '#f5cc66' : borderCol
  ctx.stroke()

  // Corner ornamental rivets inlaid on tabletop plaque
  ctx.fillStyle = chestMode ? '#ffe89e' : borderCol
  for (const [rx, ry] of [[32, 30], [W - 32, 30], [32, H - 30], [W - 32, H - 30]]) {
    ctx.beginPath()
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  if (chestMode) {
    ctx.font = 'bold 40px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffe79e'
    ctx.fillText('🎁 AARREARKKU', W / 2, H * 0.39)
    ctx.font = '600 24px system-ui, sans-serif'
    ctx.fillStyle = '#f2d9b8'
    ctx.fillText(`${bossName} kukistui · Luutti jaossa!`, W / 2, H * 0.72)
    ctx.restore()
    return
  }

  // Boss Name (left) & HP numbers (right)
  ctx.font = 'bold 34px Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff3e2'
  ctx.fillText(bossName, 44, 58)

  ctx.font = '700 28px system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillStyle = '#f6e1c4'
  ctx.fillText(`${hp} / ${maxHp} HP`, W - 44, 57)

  // Glowing carved HP channel inlaid directly in the tabletop
  const bx = 42
  const by = 74
  const bw = W - 84
  const bh = 32
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 16)
  ctx.fillStyle = 'rgba(5, 3, 12, 0.92)'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)'
  ctx.stroke()

  const frac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)))
  if (frac > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 13)
    ctx.clip()
    const fill = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    fill.addColorStop(0, barA)
    fill.addColorStop(1, barB)
    ctx.fillStyle = fill
    ctx.fillRect(bx + 3, by + 3, (bw - 6) * frac, bh - 6)
    // Specular highlight strip along top of bar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.fillRect(bx + 3, by + 3, (bw - 6) * frac, 7)
    ctx.restore()
  }

  // Etched Elemental Resistance (-40%) & Weakness (+30%) pills inlaid along bottom of plaque
  const pills: { text: string; bg: string; stroke: string; col: string }[] = []
  for (const r of resistances) {
    const m = ELEMENT_META[r]
    if (m) pills.push({ text: `🛡 ${m.icon} ${m.label} -40%`, bg: '#142642', stroke: '#66b8ff', col: '#d6eeff' })
  }
  for (const w of weaknesses) {
    const m = ELEMENT_META[w]
    if (m) pills.push({ text: `⚡ ${m.icon} ${m.label} +30%`, bg: '#3e1c14', stroke: '#ff9b52', col: '#ffe2c4' })
  }

  ctx.font = '700 20px system-ui, sans-serif'
  const pillWidths = pills.map((p) => ctx.measureText(p.text).width + 26)
  const totalW = pillWidths.reduce((a, b) => a + b, 0) + Math.max(0, pills.length - 1) * 12
  let px = (W - totalW) / 2
  const py = 122
  const ph = 34
  pills.forEach((p, i) => {
    const pw = pillWidths[i]
    ctx.beginPath()
    ctx.roundRect(px, py, pw, ph, 17)
    ctx.fillStyle = p.bg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = p.stroke
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.col
    ctx.fillText(p.text, px + pw / 2, py + ph / 2 + 1)
    px += pw + 12
  })

  ctx.restore()
}
