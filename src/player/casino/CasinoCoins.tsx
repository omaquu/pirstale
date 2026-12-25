// The player's gold at the roulette table: a tray on the player's side of the table with the coins
// stacked ten high (one coin per gold), and, after a roulette win, the payout flying from the wheel
// onto the stacks one coin at a time. Drawn sharp in the main scene.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, CylinderGeometry, MeshBasicMaterial, Object3D, SRGBColorSpace, type InstancedMesh, type Mesh } from 'three'
import { playCoin } from './casinoSounds'

const STACK = 10
const COLUMNS = 8
const ROWS = 2
const MAX_COINS = STACK * COLUMNS * ROWS
const MAX_FLYING = 40
const COIN_RADIUS = 0.038
const COIN_HEIGHT = 0.013
const TRAY = { x: -1.0, y: 1.1, z: 1.06, width: 1.04, depth: 0.24, height: 0.035 }
const FROM: [number, number, number] = [1.2, 1.32, -0.1]
/** The ball settles about this long after the result arrives; the payout waits for it. */
const PAYOUT_DELAY = 0.9
const FLIGHT = 0.75
const GAP = 0.07

function stackSpot(index: number): [number, number, number] {
  const stack = Math.floor(index / STACK)
  const column = stack % COLUMNS
  const row = Math.floor(stack / COLUMNS) % ROWS
  const level = index % STACK
  return [
    TRAY.x - TRAY.width / 2 + 0.06 + column * 0.092,
    TRAY.y + TRAY.height / 2 + COIN_HEIGHT * (level + 0.5),
    TRAY.z - 0.05 + row * 0.095,
  ]
}

const goldText = (value: number) => value.toLocaleString('fi-FI', { maximumFractionDigits: 2 })

/**
 * The coin face, drawn from maths: a gold disc with a light from the upper left, a milled rim, a ring
 * of dots and the Pirstale money sign, a bold P with a vertical bar through it like the $ sign,
 * stamped in relief (a dark lower-right edge and a bright upper-left one).
 */
function coinFace() {
  const size = 256, c = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5 - c) / c, dy = (y + 0.5 - c) / c
    const r = Math.hypot(dx, dy)
    const angle = Math.atan2(dy, dx)
    // Brushed gold: a soft highlight toward the light, fine concentric turning marks.
    let light = 0.78 + 0.22 * (-dx * 0.6 - dy * 0.8) * 0.5 + 0.03 * Math.sin(r * 160)
    // Milled rim: a raised band with ridges, and a bevel at its inner edge.
    if (r > 0.86) light = 0.72 + 0.28 * Math.max(0, Math.cos(angle * 60)) - (r - 0.86) * 0.8
    else if (r > 0.82) light = 0.62 + 0.4 * (r - 0.82) / 0.04
    // A ring of small dots inside the rim.
    const dotAngle = Math.round(angle / (Math.PI * 2 / 40)) * (Math.PI * 2 / 40)
    if (Math.hypot(dx - Math.cos(dotAngle) * 0.74, dy - Math.sin(dotAngle) * 0.74) < 0.025) light += 0.18
    const i = (y * size + x) * 4
    image.data[i] = Math.min(255, 255 * light)
    image.data[i + 1] = Math.min(255, 196 * light)
    image.data[i + 2] = Math.min(255, 72 * light)
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  // The money sign, stamped: shadow below right, highlight above left, gold face on top.
  const sign = (color: string, ox: number, oy: number) => {
    ctx.save()
    ctx.translate(c + ox, c + oy)
    ctx.fillStyle = color
    ctx.strokeStyle = color
    ctx.font = 'bold 132px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('P', 6, 6)
    ctx.lineWidth = 11
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-8, -78)
    ctx.lineTo(-8, 78)
    ctx.stroke()
    ctx.restore()
  }
  sign('#6e4210', 4, 4)
  sign('#fff2b8', -2, -2)
  sign('#e9b23c', 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** The coin's edge: fine vertical milling. */
function coinEdge() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 8
  const ctx = canvas.getContext('2d')!
  for (let x = 0; x < 256; x++) {
    const light = 0.6 + 0.4 * Math.max(0, Math.sin(x * Math.PI * 2 / 4))
    ctx.fillStyle = `rgb(${Math.round(225 * light)},${Math.round(165 * light)},${Math.round(55 * light)})`
    ctx.fillRect(x, 0, 1, 8)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function labelTexture(text: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1e0c14'
  ctx.strokeStyle = '#d2a14a'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(4, 4, 312, 88, 18)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#ffd98a'
  ctx.strokeStyle = '#ffd98a'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 44px Georgia, serif'
  // The amount, then the money sign drawn by hand (a P with a bar through it), centred together.
  const amount = ctx.measureText(text).width
  const left = 160 - (amount + 40) / 2
  ctx.textAlign = 'left'
  ctx.fillText(text, left, 50, 240)
  const sx = left + Math.min(240, amount) + 12
  ctx.fillText('P', sx, 50)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(sx + 7, 22)
  ctx.lineTo(sx + 7, 78)
  ctx.stroke()
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const passThrough = () => {}

export type RouletteWin = { gold: number; at: number }

export function CasinoCoins({ balance, win }: { balance?: number; win?: RouletteWin }) {
  const stacks = useRef<InstancedMesh>(null)
  const flying = useRef<InstancedMesh>(null)
  const label = useRef<Mesh>(null)
  const geometry = useMemo(() => new CylinderGeometry(COIN_RADIUS, COIN_RADIUS, COIN_HEIGHT, 20), [])
  const materials = useMemo(() => {
    const face = coinFace()
    return [
      new MeshBasicMaterial({ map: coinEdge(), toneMapped: false }),
      new MeshBasicMaterial({ map: face, toneMapped: false }),
      new MeshBasicMaterial({ map: face, color: '#c89838', toneMapped: false }),
    ]
  }, [])
  useEffect(() => () => {
    geometry.dispose()
    materials.forEach(material => { material.map?.dispose(); material.dispose() })
  }, [geometry, materials])
  const shown = useRef({ text: '', texture: undefined as CanvasTexture | undefined, coins: -1, landed: 0, winAt: undefined as number | undefined })
  useEffect(() => () => shown.current.texture?.dispose(), [])
  const dummy = useMemo(() => new Object3D(), [])

  useFrame(({ invalidate }) => {
    const total = balance ?? 0
    const state = shown.current
    const now = performance.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    // The payout: how many of the flying coins have landed so far.
    let count = 0
    let fraction = 1
    let animating = false
    if (win && win.gold > 0 && !still) {
      count = Math.min(MAX_FLYING, Math.max(3, Math.round(win.gold)))
      const age = (now - win.at) / 1000 - PAYOUT_DELAY
      const landed = Math.max(0, Math.min(count, Math.floor((age - FLIGHT) / GAP) + 1))
      fraction = age < 0 ? 0 : landed / count
      if (state.winAt !== win.at) {
        state.winAt = win.at
        state.landed = 0
      }
      if (landed > state.landed) {
        playCoin(landed % 5)
        state.landed = landed
      }
      animating = fraction < 1
      const mesh = flying.current
      if (mesh) {
        let visible = 0
        for (let i = 0; i < count; i++) {
          const t = (age - i * GAP) / FLIGHT
          if (t <= 0 || t >= 1) continue
          const base = Math.floor(Math.max(0, total - win.gold))
          const [tx, ty, tz] = stackSpot(Math.min(MAX_COINS - 1, base + Math.round((i + 1) / count * win.gold) - 1))
          const ease = t * t * (3 - 2 * t)
          dummy.position.set(FROM[0] + (tx - FROM[0]) * ease, FROM[1] + (ty - FROM[1]) * ease + Math.sin(Math.PI * t) * 0.42, FROM[2] + (tz - FROM[2]) * ease)
          dummy.rotation.set(t * 14 + i, 0, t * 9)
          dummy.scale.setScalar(1)
          dummy.updateMatrix()
          mesh.setMatrixAt(visible++, dummy.matrix)
        }
        mesh.count = visible
        mesh.instanceMatrix.needsUpdate = true
      }
    } else if (flying.current) {
      flying.current.count = 0
    }
    const pending = win && !still ? win.gold * (1 - fraction) : 0
    const display = Math.max(0, total - pending)
    const coins = Math.min(MAX_COINS, Math.floor(display))
    const mesh = stacks.current
    if (mesh && coins !== state.coins) {
      state.coins = coins
      for (let i = 0; i < coins; i++) {
        const [x, y, z] = stackSpot(i)
        // A slight wobble so the stacks look hand-placed.
        dummy.position.set(x + Math.sin(i * 12.9898) * 0.0025, y, z + Math.cos(i * 78.233) * 0.0025)
        dummy.rotation.set(0, i * 0.7, 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.count = coins
      mesh.instanceMatrix.needsUpdate = true
    }
    const text = goldText(Math.round(display * 100) / 100)
    if (label.current && text !== state.text) {
      state.texture?.dispose()
      state.texture = labelTexture(text)
      state.text = text
      ;(label.current.material as MeshBasicMaterial).map = state.texture
      ;(label.current.material as MeshBasicMaterial).needsUpdate = true
    }
    if (animating) invalidate()
  })

  return <group>
    <mesh position={[TRAY.x, TRAY.y, TRAY.z]} raycast={passThrough}>
      <boxGeometry args={[TRAY.width, TRAY.height, TRAY.depth]} />
      <meshBasicMaterial color="#3a1219" toneMapped={false} />
    </mesh>
    <mesh position={[TRAY.x, TRAY.y + TRAY.height / 2 + 0.001, TRAY.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={passThrough}>
      <planeGeometry args={[TRAY.width - 0.03, TRAY.depth - 0.03]} />
      <meshBasicMaterial color="#173a2c" toneMapped={false} />
    </mesh>
    <instancedMesh ref={stacks} args={[geometry, materials, MAX_COINS]} frustumCulled={false} raycast={passThrough} />
    <instancedMesh ref={flying} args={[geometry, materials, MAX_FLYING]} frustumCulled={false} raycast={passThrough} />
    {/* The total lies flat on the tray beside the stacks. */}
    <mesh ref={label} position={[TRAY.x + TRAY.width / 2 - 0.15, TRAY.y + TRAY.height / 2 + 0.002, TRAY.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={passThrough}>
      <planeGeometry args={[0.27, 0.081]} />
      <meshBasicMaterial toneMapped={false} />
    </mesh>
  </group>
}
