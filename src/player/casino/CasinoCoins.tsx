// The player's gold at the roulette table: a tray on the player's side of the table with the coins
// stacked ten high (one coin per gold), and, after a roulette win, the payout flying from the wheel
// onto the stacks one coin at a time. Drawn sharp in the main scene.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, CylinderGeometry, MeshBasicMaterial, Object3D, SRGBColorSpace, type InstancedMesh, type Mesh } from 'three'
import { playCoin } from './casinoSounds'

const STACK = 10
const COLUMNS = 11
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
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 44px Georgia, serif'
  ctx.fillText(text, 160, 50, 296)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export type RouletteWin = { gold: number; at: number }

export function CasinoCoins({ balance, win }: { balance?: number; win?: RouletteWin }) {
  const stacks = useRef<InstancedMesh>(null)
  const flying = useRef<InstancedMesh>(null)
  const label = useRef<Mesh>(null)
  const geometry = useMemo(() => new CylinderGeometry(COIN_RADIUS, COIN_RADIUS, COIN_HEIGHT, 20), [])
  const materials = useMemo(() => [
    new MeshBasicMaterial({ color: '#b07a22', toneMapped: false }),
    new MeshBasicMaterial({ color: '#ffd45a', toneMapped: false }),
    new MeshBasicMaterial({ color: '#e8b440', toneMapped: false }),
  ], [])
  useEffect(() => () => { geometry.dispose(); materials.forEach(material => material.dispose()) }, [geometry, materials])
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
    const text = `◈ ${goldText(Math.round(display * 100) / 100)}`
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
    <mesh position={[TRAY.x, TRAY.y, TRAY.z]}>
      <boxGeometry args={[TRAY.width, TRAY.height, TRAY.depth]} />
      <meshBasicMaterial color="#3a1219" toneMapped={false} />
    </mesh>
    <mesh position={[TRAY.x, TRAY.y + TRAY.height / 2 + 0.001, TRAY.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[TRAY.width - 0.03, TRAY.depth - 0.03]} />
      <meshBasicMaterial color="#173a2c" toneMapped={false} />
    </mesh>
    <instancedMesh ref={stacks} args={[geometry, materials, MAX_COINS]} frustumCulled={false} />
    <instancedMesh ref={flying} args={[geometry, materials, MAX_FLYING]} frustumCulled={false} />
    <mesh ref={label} position={[TRAY.x + TRAY.width / 2 + 0.19, TRAY.y + 0.05, TRAY.z + 0.02]} rotation={[-0.35, 0, 0]}>
      <planeGeometry args={[0.34, 0.1]} />
      <meshBasicMaterial toneMapped={false} />
    </mesh>
  </group>
}
