import { useEffect, useMemo, useState } from 'react'
import { useCursor } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { rouletteFeltCells, rouletteFeltSize, rouletteSpot, rouletteSpotAt, type RouletteSpot, type RouletteWager } from './roulette.mjs'

const feltWidth = 2.64
const feltDepth = 1.54
const { width, height } = rouletteFeltSize
const swatches: Record<string, string> = { red: '#913848', black: '#21222d', green: '#245e4a' }
const passThrough = () => {}

function createBettingMat() {
  const mat = document.createElement('canvas')
  mat.width = width
  mat.height = height
  const ctx = mat.getContext('2d')!
  const ground = ctx.createLinearGradient(0, 0, width, height)
  ground.addColorStop(0, '#154135')
  ground.addColorStop(1, '#285940')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, width, height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const cell of rouletteFeltCells) {
    ctx.fillStyle = swatches[cell.color]
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height)
    ctx.strokeStyle = '#e2c481'
    ctx.lineWidth = 2
    ctx.strokeRect(cell.x, cell.y, cell.width, cell.height)
  }
  for (let i = 0; i < 9200; i++) {
    ctx.fillStyle = i % 2 ? '#0d3a2640' : '#82a98742'
    ctx.fillRect((i * 7879) % width, (i * 5197) % height, 2, 1)
  }
  ctx.fillStyle = '#fff0d4'
  for (const cell of rouletteFeltCells) {
    ctx.font = cell.height >= 65 && cell.width <= 75 ? 'bold 25px Georgia, serif' : 'bold 15px Georgia, serif'
    ctx.fillText(cell.short, cell.x + cell.width / 2, cell.y + cell.height / 2)
  }
  ctx.strokeStyle = '#d4ae62'
  ctx.strokeRect(12, 12, width - 24, height - 24)
  ctx.font = 'bold 16px Georgia, serif'
  ctx.fillText('PIRSTALE', width / 2, 395)
  const texture = new CanvasTexture(mat)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function positionOf(area: RouletteSpot): [number, number] {
  return [((area.x + area.width / 2) / width - .5) * feltWidth, ((area.y + area.height / 2) / height - .5) * feltDepth]
}

function Chips({ wagers }: { wagers: RouletteWager[] }) {
  return wagers.map(({ id, units }) => {
    const area = rouletteSpot(id)
    if (!area) return null
    const [x, z] = positionOf(area)
    const count = Math.min(units, 4)
    return <group key={id} position={[x, .008, z]}>
      {Array.from({ length: count }, (_, n) => <mesh position={[0, n * .012, 0]} key={n} raycast={passThrough}>
        <cylinderGeometry args={[.023, .023, .012, 18]} />
        <meshStandardMaterial color="#efa939" metalness={.5} roughness={.36} />
      </mesh>)}
      <mesh position={[0, count * .012 - .004, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={passThrough}>
        <torusGeometry args={[.014, .0025, 6, 18]} />
        <meshBasicMaterial color="#ffe0a2" />
      </mesh>
    </group>
  })
}

export function RouletteFelt({ wagers, onPlace }: { wagers: RouletteWager[]; onPlace?: (id: string) => void }) {
  const mat = useMemo(createBettingMat, [])
  const [hover, setHover] = useState<RouletteSpot>()
  useCursor(Boolean(onPlace && hover))
  useEffect(() => () => mat.dispose(), [mat])

  function picked(event: ThreeEvent<MouseEvent>) {
    if (!event.uv) return undefined
    return rouletteSpotAt(event.uv.x * width, (1 - event.uv.y) * height)
  }

  const activeHover = onPlace ? hover : undefined
  const hoveredPosition = activeHover ? positionOf(activeHover) : undefined
  return <group position={[-.72, 1.148, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}
      onPointerMove={onPlace ? event => { event.stopPropagation(); setHover(picked(event)) } : undefined}
      onPointerOut={onPlace ? () => setHover(undefined) : undefined}
      onClick={onPlace ? event => {
        event.stopPropagation()
        const area = picked(event)
        if (area) onPlace(area.id)
      } : undefined}>
      <planeGeometry args={[feltWidth, feltDepth]} />
      <meshStandardMaterial map={mat} roughness={.96} />
    </mesh>
    {activeHover && hoveredPosition && <mesh position={[hoveredPosition[0], .002, hoveredPosition[1]]}
      rotation={[-Math.PI / 2, 0, 0]} raycast={passThrough}>
      <planeGeometry args={[activeHover.width / width * feltWidth, activeHover.height / height * feltDepth]} />
      <meshBasicMaterial color="#ffdb7b" transparent opacity={.38} depthWrite={false} />
    </mesh>}
    <Chips wagers={wagers} />
  </group>
}
