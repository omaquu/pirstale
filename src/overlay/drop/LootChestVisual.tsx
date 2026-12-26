import { Canvas, useFrame } from '@react-three/fiber'
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { AdditiveBlending, DoubleSide, Euler, Matrix4, Quaternion, ShaderMaterial, Vector3, type Group } from 'three'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { packArt } from '../../cards/artUrls'

export type DropRewardVisual = {
  kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'
  packId?: string
  label?: string
} | null | undefined

export type ActiveDiceVisual = {
  name: string
  roll: number
  stepIndex: number
  stepProgress: number
  isWinner: boolean
} | null

class ChestErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div className="pd-chest-fallback" aria-hidden="true">📦</div> : this.props.children
  }
}

let cachedDieModel: GaussianModel | undefined
/** Procedural 3D Gaussian-splat RPG die (obsidian-gold beveled cube with glowing pips on all 6 faces). */
function getGaussianDieModel(): GaussianModel {
  if (cachedDieModel) return cachedDieModel
  const pts: number[] = []
  const norms: number[] = []
  const skins: number[] = []
  const shapes: number[] = []

  const push = (
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    r: number, g: number, b: number, a: number,
    nx: number, ny: number, nz: number,
    square = 1,
  ) => {
    pts.push(x, y, z, sx, sy, sz, r, g, b, a)
    norms.push(nx, ny, nz)
    skins.push(0)
    shapes.push(square)
  }

  const half = 0.24
  const pipPatterns: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [[-0.5, -0.5], [0.5, 0.5]],
    3: [[-0.52, -0.52], [0, 0], [0.52, 0.52]],
    4: [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]],
    5: [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]],
    6: [[-0.48, -0.52], [0.48, -0.52], [-0.48, 0], [0.48, 0], [-0.48, 0.52], [0.48, 0.52]],
  }

  const faces: { n: [number, number, number]; u: [number, number, number]; v: [number, number, number]; pips: number }[] = [
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], pips: 6 },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], pips: 1 },
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], pips: 5 },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], pips: 2 },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], pips: 4 },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], pips: 3 },
  ]

  const grid = 6
  for (const face of faces) {
    const [nx, ny, nz] = face.n
    const [ux, uy, uz] = face.u
    const [vx, vy, vz] = face.v
    const pips = pipPatterns[face.pips]

    for (let ix = 0; ix <= grid; ix++) {
      for (let iy = 0; iy <= grid; iy++) {
        const fu = (ix / grid) * 2 - 1
        const fv = (iy / grid) * 2 - 1
        const edgeDist = Math.max(Math.abs(fu), Math.abs(fv))
        // Round off the extreme corners slightly for a beveled RPG die silhouette.
        if (Math.abs(fu) > 0.92 && Math.abs(fv) > 0.92) continue
        const isBorder = edgeDist >= 0.78
        const nearPip = !isBorder && pips.some(([pu, pv]) => Math.hypot(fu - pu, fv - pv) < 0.22)
        const bevel = isBorder ? -0.014 : 0
        const px = nx * (half + bevel) + ux * fu * half * 0.92 + vx * fv * half * 0.92
        const py = ny * (half + bevel) + uy * fu * half * 0.92 + vy * fv * half * 0.92
        const pz = nz * (half + bevel) + uz * fu * half * 0.92 + vz * fv * half * 0.92

        if (isBorder) {
          // Burnished golden frame trim
          push(px, py, pz, 0.044, 0.044, 0.044, 0.98, 0.79, 0.30, 0.98, nx, ny, nz, 1)
        } else if (nearPip) {
          // Bright luminous cyan-gold pip
          push(px + nx * 0.012, py + ny * 0.012, pz + nz * 0.012, 0.040, 0.040, 0.032, 0.56, 1.0, 0.90, 1.0, nx, ny, nz, 0)
        } else {
          // Deep royal obsidian-teal body with soft center sheen
          const sheen = 1.0 - 0.22 * Math.hypot(fu, fv)
          push(px, py, pz, 0.046, 0.046, 0.032, 0.12 * sheen, 0.21 * sheen, 0.32 * sheen, 0.98, nx, ny, nz, 1)
        }
      }
    }
  }

  cachedDieModel = {
    points: new Float32Array(pts),
    normals: new Float32Array(norms),
    skin: new Float32Array(skins),
    shapes: new Uint8Array(shapes),
    jointCount: 1,
  }
  return cachedDieModel
}

function GaussianSpinningDie({ activeDice, idle = false }: { activeDice: ActiveDiceVisual; idle?: boolean }) {
  const model = useMemo(() => getGaussianDieModel(), [])
  const mat = useMemo(() => new Matrix4(), [])
  const euler = useMemo(() => new Euler(), [])
  const quat = useMemo(() => new Quaternion(), [])
  const pos = useMemo(() => new Vector3(), [])
  const scl = useMemo(() => new Vector3(), [])
  const liveRef = useRef<ActiveDiceVisual>(activeDice)
  const idleRef = useRef<boolean>(idle)
  liveRef.current = activeDice
  idleRef.current = idle

  const sample = (pose: Float32Array, time: number) => {
    const cur = liveRef.current
    if (!cur) {
      if (!idleRef.current) {
        mat.makeScale(0.0001, 0.0001, 0.0001).toArray(pose, 0)
        return
      }
      // Gentle floating 3D RPG die beside the card pack while !roll is open!
      euler.set(time * 0.85, time * 1.15, Math.sin(time * 0.9) * 0.25, 'YXZ')
      quat.setFromEuler(euler)
      pos.set(0.56, -0.34 + Math.sin(time * 2.4) * 0.05, 0.55)
      scl.setScalar(0.72)
      mat.compose(pos, quat, scl).toArray(pose, 0)
      return
    }
    const p = Math.max(0, Math.min(1, cur.stepProgress))
    const seed = (cur.stepIndex + 1) * 1.37
    let x = 0
    let y = 0.44
    let z = 0.26
    let rx = 0.14
    let ry = 0
    let rz = 0
    let s = 1.05

    if (p < 0.42) {
      // Spin & bounce vigorously right on top of the chest
      const t = p / 0.42
      const easeOut = 1 - Math.pow(1 - t, 2)
      y = 0.40 + Math.sin(t * Math.PI) * 0.28
      rx = (1 - t) * Math.PI * 4.2 + seed * (1 - t) + 0.14
      ry = (1 - t) * Math.PI * 5.4 + seed * 0.7 * (1 - t)
      rz = Math.sin(t * Math.PI * 2.5) * 0.55 * (1 - t)
      s = 0.42 + easeOut * 0.68
    } else if (p < 0.76) {
      // Land upright & pulse proudly on top of the chest so viewers can read the roll
      const t = (p - 0.42) / 0.34
      const settle = Math.sin(t * Math.PI) * 0.05
      y = 0.44 + settle
      z = 0.30
      rx = 0.14 + Math.sin(t * Math.PI) * 0.05
      ry = Math.sin(t * Math.PI * 1.5) * 0.16
      rz = 0
      s = (cur.isWinner ? 1.2 : 1.1) + Math.sin(t * Math.PI) * 0.08
    } else {
      // Glide smoothly to the right & fade beside the player's name
      const t = (p - 0.76) / 0.24
      const e = t * t * (3 - 2 * t)
      x = e * 1.25
      y = 0.44 - e * 0.16
      z = 0.30 - e * 0.12
      rx = 0.14 + e * 0.4
      ry = e * 1.1
      rz = -e * 0.35
      s = Math.max(0.001, (cur.isWinner ? 1.2 : 1.1) * (1 - e * 0.92))
    }

    euler.set(rx, ry, rz, 'YXZ')
    quat.setFromEuler(euler)
    pos.set(x, y, z)
    scl.setScalar(s)
    mat.compose(pos, quat, scl).toArray(pose, 0)
  }

  return (
    <GaussianActor
      name="Luuttiboksi-noppa"
      data={model}
      position={[0, 0, 0]}
      scale={1}
      solidSurface
      artLayer="boss"
      renderOrder={10}
      sample={sample}
    />
  )
}

let cachedCoinModel: GaussianModel | undefined
/** Procedural 3D Gaussian-splat golden coin matching Pirstale's Gaussian chest aesthetic. */
function getGaussianCoinModel(): GaussianModel {
  if (cachedCoinModel) return cachedCoinModel
  const pts: number[] = []
  const norms: number[] = []
  const skins: number[] = []
  const shapes: number[] = []

  const push = (
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    r: number, g: number, b: number, a: number,
    nx: number, ny: number, nz: number,
    square = 1,
  ) => {
    pts.push(x, y, z, sx, sy, sz, r, g, b, a)
    norms.push(nx, ny, nz)
    skins.push(0)
    shapes.push(square)
  }

  const R = 0.24
  const halfT = 0.036

  for (const side of [-1, 1]) {
    const zFace = side * halfT
    const rings = [
      { rad: 0.0, count: 1, s: 0.042 },
      { rad: 0.055, count: 8, s: 0.038 },
      { rad: 0.115, count: 16, s: 0.038 },
      { rad: 0.175, count: 24, s: 0.036 },
      { rad: 0.222, count: 36, s: 0.030 },
    ]
    for (let ri = 0; ri < rings.length; ri++) {
      const { rad, count, s } = rings[ri]
      const isRim = ri === rings.length - 1
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2
        const x = Math.cos(ang) * rad
        const y = Math.sin(ang) * rad
        const z = zFace + (isRim ? side * 0.011 : 0)
        const onBar = !isRim && Math.abs(x) < 0.034 && y > -0.11 && y < 0.11
        const onHook = !isRim && x < -0.02 && x > -0.075 && y > 0.04 && y < 0.095
        const embossed = onBar || onHook
        const shade = isRim
          ? 0.96 + 0.08 * Math.cos(ang * 12)
          : embossed ? 1.12 : 0.88 + 0.07 * (y / R)
        const r = Math.min(1, 0.98 * shade)
        const g = Math.min(1, 0.74 * shade)
        const b = Math.min(1, 0.19 * shade)
        push(x, y, z + (embossed ? side * 0.012 : 0), s, s, 0.018, r, g, b, 0.98, 0, 0, side, 1)
      }
    }
  }

  const edgeCount = 44
  for (let i = 0; i < edgeCount; i++) {
    const ang = (i / edgeCount) * Math.PI * 2
    const nx = Math.cos(ang), ny = Math.sin(ang)
    const ridge = i % 2 === 0 ? 1.02 : 0.78
    for (const zOff of [-0.022, 0, 0.022]) {
      push(nx * R, ny * R, zOff, 0.026, 0.026, 0.022, 0.92 * ridge, 0.66 * ridge, 0.14 * ridge, 0.98, nx, ny, 0, 1)
    }
  }

  cachedCoinModel = {
    points: new Float32Array(pts),
    normals: new Float32Array(norms),
    skin: new Float32Array(skins),
    shapes: new Uint8Array(shapes),
    jointCount: 1,
  }
  return cachedCoinModel
}

function GaussianRisingCoin({ open }: { open: boolean }) {
  const model = useMemo(() => getGaussianCoinModel(), [])
  const mat = useMemo(() => new Matrix4(), [])
  const scaleVec = useMemo(() => new Vector3(), [])
  const progress = useRef(0)

  const sample = (pose: Float32Array, time: number) => {
    const target = open ? 1 : 0
    progress.current += (target - progress.current) * 0.11
    const p = progress.current
    if (p < 0.02) {
      mat.makeScale(0.0001, 0.0001, 0.0001).toArray(pose, 0)
      return
    }
    const ease = 1 - Math.pow(1 - Math.min(1, p), 3)
    const y = -0.18 + ease * 0.56 + Math.sin(time * 3.1) * 0.022 * ease
    const s = 0.2 + ease * 0.8
    mat.makeRotationY(time * 2.15)
    mat.scale(scaleVec.setScalar(s))
    mat.setPosition(0, y, 0.08)
    mat.toArray(pose, 0)
  }

  return (
    <GaussianActor
      name="Tuntilöytö-kolikko"
      data={model}
      position={[0, 0, 0]}
      scale={1}
      solidSurface
      artLayer="boss"
      renderOrder={8}
      sample={sample}
    />
  )
}

/** Upward light shimmer seated INSIDE the open chest cavity so the chest's front rim naturally occludes its base. */
function ChestInteriorBeam({ lidRef, dramatic = false }: { lidRef: { current: number }; dramatic?: boolean }) {
  const material = useMemo(() => new ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uStrength: { value: 0 }, uTime: { value: 0 }, uBoost: { value: dramatic ? 1.85 : 1.0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uStrength;
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float vertical = pow(1.0 - vUv.y, 1.25) * smoothstep(0.0, 0.14, vUv.y);
        float rays = 0.68 + 0.32 * sin(vUv.x * 37.699 + uTime * 2.1);
        float alpha = clamp(vertical * rays * uStrength * 0.46 * uBoost, 0.0, 0.92);
        if (alpha < 0.004) discard;
        vec3 col = mix(vec3(1.0, 0.84, 0.38), vec3(1.0, 0.98, 0.84), 1.0 - vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }), [dramatic])

  useEffect(() => () => material.dispose(), [material])

  useFrame(({ clock }) => {
    const openRatio = Math.max(0, Math.min(1, (lidRef.current - 0.25) / 1.3))
    material.uniforms.uStrength.value = openRatio
    material.uniforms.uTime.value = clock.getElapsedTime()
  })

  return (
    <mesh position={[0, dramatic ? 0.86 : 0.48, -0.02]} material={material} renderOrder={6}>
      <cylinderGeometry args={dramatic ? [0.64, 0.24, 1.48, 24, 1, true] : [0.34, 0.17, 0.68, 20, 1, true]} />
    </mesh>
  )
}

function AnimatedBossChest({
  open,
  showCoin,
  activeDice,
  packOnly = false,
  idleDice = false,
  chestScale = 0.66,
  onLidOpen,
  dramaticBeam = false,
}: {
  open: boolean
  showCoin: boolean
  activeDice: ActiveDiceVisual
  packOnly?: boolean
  idleDice?: boolean
  chestScale?: number
  onLidOpen?: () => void
  dramaticBeam?: boolean
}) {
  const group = useRef<Group>(null)
  const lid = useRef(0)
  const announced = useRef(false)
  const chestOpen = open && !activeDice
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = chestOpen ? 1.76 : 0
    lid.current += (target - lid.current) * Math.min(1, dt * 7.5)
    if (!chestOpen) announced.current = false
    if (chestOpen && onLidOpen && !announced.current && lid.current >= target * 0.985) {
      lid.current = target
      announced.current = true
      onLidOpen()
    }
    if (group.current) {
      const t = clock.getElapsedTime()
      const tremble = activeDice ? Math.sin(t * 28) * 0.025 : 0
      group.current.rotation.y = Math.sin(t * 0.9) * 0.18 - 0.12 + tremble
      group.current.position.y = (chestOpen ? -0.46 : -0.36) + Math.sin(t * 2.2) * (chestOpen ? 0.01 : 0.018)
    }
  })
  return (
    <>
      {!packOnly && (
        <group ref={group} position={[0, -0.34, 0]}>
          <IkiTreasureChest
            position={[0, -1.132 * chestScale, -0.18 * chestScale]}
            scale={chestScale}
            lidAngle={() => lid.current}
          />
          {dramaticBeam && <ChestInteriorBeam lidRef={lid} dramatic={false} />}
        </group>
      )}
      {!packOnly && showCoin && <GaussianRisingCoin open={chestOpen} />}
      {(activeDice || idleDice) && <GaussianSpinningDie activeDice={activeDice} idle={idleDice} />}
    </>
  )
}

export function LootChestVisual({
  open,
  reward,
  activeDice = null,
  packOnly = false,
  packKind,
  idleDice = false,
  hideInteriorReward = false,
  chestScale = 0.66,
  onLidOpen,
  dramaticBeam = false,
  onReady,
}: {
  open: boolean
  reward?: DropRewardVisual
  activeDice?: ActiveDiceVisual
  packOnly?: boolean
  packKind?: 'usvavala' | 'weapons' | 'equipment'
  idleDice?: boolean
  hideInteriorReward?: boolean
  chestScale?: number
  onLidOpen?: () => void
  dramaticBeam?: boolean
  onReady?: () => void
}) {
  const showCoin = Boolean(!hideInteriorReward && !packOnly && open && !activeDice && reward?.kind === 'coin')
  const resolvedPackId = hideInteriorReward
    ? null
    : packKind
      ?? (reward?.kind === 'weapons' || reward?.kind === 'equipment' || reward?.kind === 'usvavala'
        ? reward.kind
        : (!reward ? 'usvavala' : null))
  const showPack = Boolean(!hideInteriorReward && resolvedPackId && (packOnly || (open && !activeDice)))

  const dieReadout = (() => {
    if (!activeDice) return null
    const p = activeDice.stepProgress
    const spinning = p < 0.42
    const fading = p >= 0.76
    const fadeT = fading ? Math.min(1, (p - 0.76) / 0.24) : 0
    const easeFade = fadeT * fadeT * (3 - 2 * fadeT)
    const displayNum = spinning
      ? ((Math.floor(p * 34) * 19 + (activeDice.stepIndex + 1) * 29) % 100) + 1
      : activeDice.roll
    return (
      <div
        className="pd-die-readout"
        data-spinning={spinning || undefined}
        data-winner={(!spinning && activeDice.isWinner) || undefined}
        style={fading ? {
          opacity: Math.max(0, 1 - easeFade),
          transform: `translate(calc(-50% + ${easeFade * 96}%), calc(-50% + ${easeFade * 22}%)) scale(${1 - easeFade * 0.42})`,
        } : undefined}
      >
        <strong className="pd-die-number">{displayNum}</strong>
        <bdi className="pd-die-roller">{activeDice.name}</bdi>
      </div>
    )
  })()

  return (
    <div className="pd-chest-wrap" data-open={(open && !activeDice) || undefined} data-pack-only={packOnly || undefined}>
      <ChestErrorBoundary>
        <Canvas
          dpr={[1, 1.5]}
          resize={{ offsetSize: true }}
          camera={{ position: [0, chestScale > 1.1 ? 0.56 : 0.64, chestScale > 1.1 ? 2.45 : 3.3], fov: onLidOpen ? 41 : 35, near: 0.1, far: 15 }}
          gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0)
            onReady?.()
          }}
        >
          <ambientLight intensity={1.7} color="#fff7e6" />
          <directionalLight position={[1.5, 3, 2.5]} intensity={2.4} color="#ffe9b8" />
          <Suspense fallback={null}>
            <AnimatedBossChest
              open={open}
              showCoin={showCoin}
              activeDice={activeDice}
              packOnly={packOnly}
              idleDice={idleDice}
              chestScale={chestScale}
              onLidOpen={onLidOpen}
              dramaticBeam={dramaticBeam}
            />
          </Suspense>
        </Canvas>
      </ChestErrorBoundary>
      {showPack && resolvedPackId && (
        <div className={packOnly ? 'pd-pack-showcase' : 'pd-prize-fly'} data-kind={resolvedPackId} data-rolling={Boolean(activeDice) || undefined}>
          <img alt={reward?.label ?? `${resolvedPackId}-pakka`} src={packArt(resolvedPackId)} />
        </div>
      )}
      {dieReadout}
    </div>
  )
}