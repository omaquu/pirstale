import { Canvas, useFrame } from '@react-three/fiber'
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { AdditiveBlending, DoubleSide, Matrix4, ShaderMaterial, Vector3, type Group } from 'three'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { packArt } from '../../cards/artUrls'

export type DropRewardVisual = {
  kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'
  packId?: string
  label?: string
} | null | undefined

class ChestErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div className="pd-chest-fallback" aria-hidden="true">📦</div> : this.props.children
  }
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
function ChestInteriorBeam({ lidRef }: { lidRef: { current: number } }) {
  const material = useMemo(() => new ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uStrength: { value: 0 }, uTime: { value: 0 } },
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
      varying vec2 vUv;
      void main() {
        float vertical = pow(1.0 - vUv.y, 1.45) * smoothstep(0.0, 0.16, vUv.y);
        float rays = 0.72 + 0.28 * sin(vUv.x * 37.699 + uTime * 1.4);
        float alpha = vertical * rays * uStrength * 0.42;
        if (alpha < 0.004) discard;
        vec3 col = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.96, 0.78), 1.0 - vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }), [])

  useEffect(() => () => material.dispose(), [material])

  useFrame(({ clock }) => {
    const openRatio = Math.max(0, Math.min(1, (lidRef.current - 0.25) / 1.3))
    material.uniforms.uStrength.value = openRatio
    material.uniforms.uTime.value = clock.getElapsedTime()
  })

  return (
    <mesh position={[0, 0.48, -0.02]} material={material} renderOrder={6}>
      <cylinderGeometry args={[0.34, 0.17, 0.68, 20, 1, true]} />
    </mesh>
  )
}

function AnimatedBossChest({ open, showCoin }: { open: boolean; showCoin: boolean }) {
  const group = useRef<Group>(null)
  const lid = useRef(0)
  const chestScale = 0.66
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = open ? 1.76 : 0
    lid.current += (target - lid.current) * Math.min(1, dt * 7.5)
    if (group.current) {
      const t = clock.getElapsedTime()
      group.current.rotation.y = Math.sin(t * 0.9) * 0.20 - 0.14
      group.current.position.y = (open ? -0.46 : -0.34) + Math.sin(t * 2.2) * (open ? 0.01 : 0.02)
    }
  })
  return (
    <>
      <group ref={group} position={[0, -0.34, 0]}>
        <IkiTreasureChest
          position={[0, -1.132 * chestScale, -0.18 * chestScale]}
          scale={chestScale}
          lidAngle={() => lid.current}
        />
        <ChestInteriorBeam lidRef={lid} />
      </group>
      {showCoin && <GaussianRisingCoin open={open} />}
    </>
  )
}

export function LootChestVisual({ open, reward }: { open: boolean; reward?: DropRewardVisual }) {
  const showCoin = Boolean(open && reward?.kind === 'coin')
  const packId = reward?.kind === 'weapons' || reward?.kind === 'equipment' || reward?.kind === 'usvavala'
    ? reward.kind
    : (!reward ? 'usvavala' : null)
  const showPack = Boolean(open && packId)

  return (
    <div className="pd-chest-wrap" data-open={open || undefined}>
      <ChestErrorBoundary>
        <Canvas
          dpr={[2, 3]}
          resize={{ offsetSize: true }}
          camera={{ position: [0, 0.64, 3.3], fov: 33, near: 0.1, far: 15 }}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => { gl.setClearColor(0x000000, 0) }}
        >
          <ambientLight intensity={1.7} color="#fff7e6" />
          <directionalLight position={[1.5, 3, 2.5]} intensity={2.4} color="#ffe9b8" />
          <Suspense fallback={null}>
            <AnimatedBossChest open={open} showCoin={showCoin} />
          </Suspense>
        </Canvas>
      </ChestErrorBoundary>
      {showPack && packId && (
        <div className="pd-prize-fly" data-kind={packId}>
          <img alt={reward?.label ?? `${packId}-pakka`} src={packArt(packId)} />
        </div>
      )}
    </div>
  )
}
