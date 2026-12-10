// The Onnenpotti's four reels (three fruit reels and the tuplaus reel) as smooth mesh drums in the main
// scene, outside the pixel-art layer, so the fruit and the tuplaus faces stay sharp at any pixel size.
// The machine's splat code drives them: it hands over the same reel matrices it computes for itself.
import { useEffect, useMemo, type RefObject } from 'react'
import { createPortal } from '@react-three/fiber'
import { CanvasTexture, Color, MeshBasicMaterial, type Group } from 'three'
import { useArtHostScene } from '../../overlay/ArenaArtLayer'
import { useRenderSetting } from '../../overlay/devRenderSettings'
import { sharpTexture } from './sharpTexture'
import { CASINO_MACHINE, JACKPOT_PIVOTS, reelStripColor } from '../../overlay/jackpot/jackpotSceneData'

const RADIUS = 0.17
const AROUND = 1024
const ACROSS = 224
const TAU = Math.PI * 2

/**
 * The reel strip, laid out for a CylinderGeometry turned onto the x axis (rotation z = -90°):
 * texture column c is angle theta = c / AROUND turns, which is the splat reel's phi = -theta, and
 * texture row r (top first) is u = +width/2 .. -width/2 across the reel.
 */
function reelTexture(reel: number, pixelSize: number) {
  const width = CASINO_MACHINE.REEL_WIDTH
  const canvas = document.createElement('canvas')
  canvas.width = AROUND
  canvas.height = ACROSS
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(AROUND, ACROSS)
  const color = new Color()
  for (let c = 0; c < AROUND; c++) {
    const theta = ((c + 0.5) / AROUND) * TAU
    const phi = ((-theta % TAU) + TAU) % TAU
    for (let r = 0; r < ACROSS; r++) {
      const u = width / 2 - ((r + 0.5) / ACROSS) * width
      color.setHex(reelStripColor(reel, u, phi, RADIUS))
      const i = (r * AROUND + c) * 4
      image.data[i] = color.r * 255
      image.data[i + 1] = color.g * 255
      image.data[i + 2] = color.b * 255
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return sharpTexture(canvas, pixelSize, 0.5)
}

/** Shade at the top and bottom of the reel window, so the flat-lit drums still read as round. */
function shadeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 128)
  gradient.addColorStop(0, 'rgba(8,2,10,0.8)')
  gradient.addColorStop(0.3, 'rgba(8,2,10,0.18)')
  gradient.addColorStop(0.5, 'rgba(8,2,10,0)')
  gradient.addColorStop(0.7, 'rgba(8,2,10,0.18)')
  gradient.addColorStop(1, 'rgba(8,2,10,0.8)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 4, 128)
  return new CanvasTexture(canvas)
}

export function SharpReels({ root, reels, scale }: {
  /** Follows the machine's frame; the machine copies its world matrix in each frame. */
  root: RefObject<Group | null>
  /** One group per reel; the machine copies its reel matrix into each. */
  reels: RefObject<(Group | null)[]>
  scale: number
}) {
  const host = useArtHostScene()
  const pixelSize = useRenderSetting('feltLabelPixelSize')
  const materials = useMemo(() => {
    const cap = new MeshBasicMaterial({ color: '#7a5420', toneMapped: false })
    const strips = [0, 1, 2, 3].map(reel => new MeshBasicMaterial({ map: reelTexture(reel, pixelSize), color: '#e8e0d4', toneMapped: false }))
    const shade = new MeshBasicMaterial({ map: shadeTexture(), transparent: true, depthWrite: false, toneMapped: false })
    return { cap, strips, shade }
  }, [pixelSize])
  useEffect(() => () => {
    materials.strips.forEach(material => { material.map?.dispose(); material.dispose() })
    materials.shade.map?.dispose()
    materials.shade.dispose()
    materials.cap.dispose()
  }, [materials])
  const { REEL_X, REEL_WIDTH } = CASINO_MACHINE
  const { REEL_Y, REEL_Z } = JACKPOT_PIVOTS
  return createPortal(<group ref={root} matrixAutoUpdate={false}>
    {REEL_X.map((x, reel) => <group key={reel} ref={group => { reels.current[reel] = group }} matrixAutoUpdate={false}>
      <mesh position={[x, REEL_Y, REEL_Z]} rotation={[0, 0, -Math.PI / 2]} material={[materials.strips[reel], materials.cap, materials.cap]}>
        <cylinderGeometry args={[RADIUS, RADIUS, REEL_WIDTH, 64, 1, false]} />
      </mesh>
    </group>)}
    <group scale={scale}>
      <mesh position={[0, REEL_Y, REEL_Z + RADIUS + 0.012]} material={materials.shade} renderOrder={9}>
        <planeGeometry args={[1.02, RADIUS * 2]} />
      </mesh>
    </group>
  </group>, host)
}
