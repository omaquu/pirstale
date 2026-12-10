// Pay table beside the Onnenpotti machine: three of a kind on the payline and what each pays,
// with the same painted glyphs as the splat reels and the odds from slotMachine.mjs.
import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { REEL_GLYPHS } from '../../overlay/jackpot/jackpotSceneData'
import { goldMatches, holdWinChances, slotChances, spinCostCents, type SlotSymbol } from '../slotMachine.mjs'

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

function paytable() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const ground = ctx.createLinearGradient(0, 0, 0, H)
  ground.addColorStop(0, '#2e1248')
  ground.addColorStop(1, '#140820')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#f2cf82'
  ctx.lineWidth = 12
  ctx.strokeRect(10, 10, W - 20, H - 20)
  ctx.lineWidth = 3
  ctx.strokeRect(28, 28, W - 56, H - 56)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffe9a8'
  ctx.font = 'bold 58px Georgia, serif'
  ctx.fillText('VOITOT', W / 2, 84)
  ctx.font = '26px Georgia, serif'
  ctx.fillStyle = '#e8cfa8'
  ctx.fillText('3 samaa keskirivillä · ' + spinCostCents / 100 + ' kulta / pyöräytys', W / 2, 134)

  const rows: { symbol: SlotSymbol; prize: string; chance: number | string }[] = [
    { symbol: 'hero', prize: 'Hahmopakka', chance: slotChances.hero },
    { symbol: 'equipment', prize: 'Equipment-pakka', chance: slotChances.equipment },
    ...[...goldMatches].reverse().map(match => ({
      symbol: match.symbol, prize: (match.cents / 100).toLocaleString('fi-FI') + ' kultaa', chance: match.chance,
    })),
    { symbol: 'grape', prize: 'Ei voittoa', chance: '–' },
  ]
  const top = 186
  const step = 100
  rows.forEach((row, index) => {
    const y = top + index * step + step / 2
    if (index % 2 === 0) {
      ctx.fillStyle = '#ffffff10'
      ctx.fillRect(40, y - step / 2 + 4, W - 80, step - 8)
    }
    for (let k = 0; k < 3; k++) drawGlyph(ctx, row.symbol, 92 + k * 76, y, 66)
    ctx.textAlign = 'left'
    ctx.fillStyle = row.symbol === 'grape' ? '#a8909a' : '#fff2d5'
    ctx.font = 'bold 34px Georgia, serif'
    ctx.fillText(row.prize, 330, y - 12)
    ctx.font = '24px Georgia, serif'
    ctx.fillStyle = '#d2a14a'
    ctx.fillText(typeof row.chance === 'number' ? row.chance + ' % kierroksista' : 'pelkät rypäleet', 330, y + 22)
  })

  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffd98a'
  ctx.font = 'bold 30px Georgia, serif'
  const hold = top + rows.length * step + 44
  ctx.fillText('LUKITUS', W / 2, hold)
  ctx.font = '23px Georgia, serif'
  ctx.fillStyle = '#e8cfa8'
  ctx.fillText('Hävityn pyöräytyksen jälkeen voit lukita 1–2 kelaa.', W / 2, hold + 36)
  ctx.fillText('Voitto vain lukitulla symbolilla, esim. 2 × kirsikka ' + holdWinChances.cherry[1] + ' %.', W / 2, hold + 66)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** A brass-framed pay table on a stand, about 2.4 m tall in hall units. */
export function PayTableSign({ position, rotation }: { position: [number, number, number]; rotation: [number, number, number] }) {
  const texture = useMemo(paytable, [])
  useEffect(() => () => texture.dispose(), [texture])
  const width = 0.98
  const height = width * H / W
  return <group position={position} rotation={rotation}>
    <mesh position={[0, 1.18 + height / 2, 0.012]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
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
