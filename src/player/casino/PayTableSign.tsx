// Pay table beside the Onnenpotti machine: three of a kind on the payline and what each pays,
// with the same painted glyphs as the splat reels and the odds from slotMachine.mjs.
import { useEffect, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { useRenderSetting } from '../../overlay/devRenderSettings'
import { sharpTexture } from './sharpTexture'
import { REEL_GLYPHS } from '../../overlay/jackpot/jackpotSceneData'
import { activeSlotMultiplier, effectiveSlotOdds, goldMatches, spinCostCents, type SlotSymbol } from '../slotMachine.mjs'
import { useCasinoSlotConfig } from './casinoHallSettings'

const W = 640
const H = 960

function drawGlyph(ctx: CanvasRenderingContext2D, symbol: SlotSymbol, cx: number, cy: number, size: number) {
  const paint = REEL_GLYPHS[symbol as keyof typeof REEL_GLYPHS]
  const cells = 30
  const cell = size / cells
  ctx.fillStyle = '#f6ecd4'
  ctx.fillRect(cx - size / 2, cy - size / 2, size, size)
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const u = ((i + 0.5) / cells - 0.5) * 0.15
      const v = (0.5 - (j + 0.5) / cells) * 0.15
      const color = paint?.(u, v)
      if (color === undefined) continue
      ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
      ctx.fillRect(cx - size / 2 + i * cell, cy - size / 2 + j * cell, Math.ceil(cell), Math.ceil(cell))
    }
  }
  ctx.strokeStyle = '#c99a4b'
  ctx.lineWidth = 3
  ctx.strokeRect(cx - size / 2, cy - size / 2, size, size)
}

function formatPct(value: number) {
  return Number.isInteger(value) ? String(value) : value.toLocaleString('fi-FI', { maximumFractionDigits: 1 })
}

function paytable(
  pixelSize: number,
  odds: Record<SlotSymbol, number>,
  boost: { multiplier: number; reason: 'manual' | 'schedule' | 'boss_win' | null; endsAt: number },
) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const ground = ctx.createLinearGradient(0, 0, 0, H)
  ground.addColorStop(0, boost.multiplier > 1 ? '#3b1557' : '#2e1248')
  ground.addColorStop(1, '#140820')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = boost.multiplier > 1 ? '#ffe16b' : '#f2cf82'
  ctx.lineWidth = 12
  ctx.strokeRect(10, 10, W - 20, H - 20)
  ctx.lineWidth = 3
  ctx.strokeRect(28, 28, W - 56, H - 56)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (boost.multiplier > 1) {
    ctx.fillStyle = '#ffe16b'
    ctx.fillRect(42, 38, W - 84, 42)
    ctx.fillStyle = '#1f0b2e'
    ctx.font = 'bold 26px Georgia, serif'
    const reasonText = boost.reason === 'boss_win' ? 'BOSSIVOITTO!' : boost.reason === 'schedule' ? 'ERIKOISAIKA!' : 'BOOST KÄYNNISSÄ!'
    ctx.fillText(`⚡ ${formatPct(boost.multiplier)}× CHANCET · ${reasonText}`, W / 2, 60)
  }
  ctx.fillStyle = '#ffe9a8'
  ctx.font = boost.multiplier > 1 ? 'bold 46px Georgia, serif' : 'bold 58px Georgia, serif'
  ctx.fillText('VOITOT', W / 2, boost.multiplier > 1 ? 112 : 84)
  ctx.font = '25px Georgia, serif'
  ctx.fillStyle = '#e8cfa8'
  ctx.fillText('3 samaa keskirivillä · ' + spinCostCents / 100 + ' kulta / pyöräytys', W / 2, boost.multiplier > 1 ? 152 : 134)

  const rows: { symbol: SlotSymbol; prize: string; chance: number }[] = [
    { symbol: 'hero', prize: 'Hahmopakka', chance: odds.hero },
    { symbol: 'weapons', prize: 'Asepakka', chance: odds.weapons },
    { symbol: 'equipment', prize: 'Varustepakka', chance: odds.equipment },
    ...[...goldMatches].reverse().map(match => ({
      symbol: match.symbol,
      prize: (match.cents / 100).toLocaleString('fi-FI') + ' kultaa',
      chance: odds[match.symbol],
    })),
  ]
  const top = 176
  const step = 84
  rows.forEach((row, index) => {
    const y = top + index * step + step / 2
    if (index % 2 === 0) {
      ctx.fillStyle = '#ffffff10'
      ctx.fillRect(40, y - step / 2 + 4, W - 80, step - 8)
    }
    for (let k = 0; k < 3; k++) drawGlyph(ctx, row.symbol, 90 + k * 72, y, 60)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff2d5'
    ctx.font = 'bold 32px Georgia, serif'
    ctx.fillText(row.prize, 322, y - 11)
    ctx.font = boost.multiplier > 1 ? 'bold 23px Georgia, serif' : '22px Georgia, serif'
    ctx.fillStyle = boost.multiplier > 1 ? '#7effdb' : '#d2a14a'
    ctx.fillText(formatPct(row.chance) + ' % kierroksista', 322, y + 20)
  })

  // Mixed combos (Erikombot) footer strip
  const footY = top + rows.length * step + 12
  ctx.fillStyle = '#ffd9781f'
  ctx.fillRect(40, footY, W - 80, 74)
  ctx.strokeStyle = '#d2a14a88'
  ctx.lineWidth = 2
  ctx.strokeRect(40, footY, W - 80, 74)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffe6a3'
  ctx.font = 'bold 22px Georgia, serif'
  ctx.fillText('ERIKOMBOT (myös Lukitse toimii!)', W / 2, footY + 23)
  ctx.fillStyle = '#f5dcba'
  ctx.font = '21px Georgia, serif'
  ctx.fillText('2×🪙 0,60  ·  2×🔔 0,40  ·  🍒🍋🍇 0,30', W / 2, footY + 53)

  return sharpTexture(canvas, pixelSize, 0.5)
}

/** A brass-framed pay table on a stand, about 2.4 m tall in hall units. */
export function PayTableSign({ position, rotation }: { position: [number, number, number]; rotation: [number, number, number] }) {
  const { invalidate } = useThree()
  const pixelSize = useRenderSetting('feltLabelPixelSize')
  const config = useCasinoSlotConfig()
  const [nowMs, setNowMs] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const boost = activeSlotMultiplier(config.slotBoost, nowMs, config.lastRaidWinAt)
  const odds = effectiveSlotOdds(config.slotOdds, boost.multiplier)
  const oddsKey = JSON.stringify([odds, boost.multiplier, boost.reason])
  const texture = useMemo(() => paytable(pixelSize, odds, boost), [pixelSize, oddsKey])
  useEffect(() => {
    texture.needsUpdate = true
    invalidate()
    return () => texture.dispose()
  }, [texture, invalidate])
  const width = 0.98
  const height = width * H / W
  return <group position={position} rotation={rotation}>
    <mesh position={[0, 1.18 + height / 2, 0.012]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial key={`${pixelSize}|${oddsKey}`} map={texture} toneMapped={false} />
    </mesh>
    <mesh position={[0, 1.18 + height / 2, -0.012]}>
      <boxGeometry args={[width + 0.06, height + 0.06, 0.03]} />
      <meshStandardMaterial color="#c99a4b" metalness={0.6} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.6, -0.03]}>
      <cylinderGeometry args={[0.03, 0.03, 1.2, 12]} />
      <meshStandardMaterial color="#c99a4b" metalness={0.6} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.03, -0.03]}>
      <cylinderGeometry args={[0.24, 0.27, 0.06, 24]} />
      <meshStandardMaterial color="#8a5a12" metalness={0.5} roughness={0.4} />
    </mesh>
  </group>
}
