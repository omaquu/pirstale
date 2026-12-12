// Iki-Turso V2 Reward Chest — RISES UP OUT OF THE CHURNING WHIRLPOOL ON A ROCKY SHOAL / DRIFTWOOD RAFT!
// After Iki-Turso thrashes and sinks down into a churning whirlpool of white sea foam (0 -> 2.40s),
// a weathered granite shoal & timber raft rises smoothly out of the foaming vortex (2.45s -> 3.95s)
// carrying the official Varjolukki `IkiTreasureChest` resting 100% FLUSH on top
// (exact -1.132 * chestScale grounding offset — ZERO floating!), casts a crisp shadow,
// and opens its lid (4.10s -> 4.42s) right before loot & gold fly out!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  MathUtils,
  NormalBlending,
  SpriteMaterial,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Sprite,
} from 'three'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { IKI_V2_BASE_Z, seaSurfaceHeight } from './ikiV2SceneData'

export const ikiV2ChestTiming = {
  launch: 2.45,
  land: 3.95,
  openStart: 4.10,
  openEnd: 4.42,
} as const

const chestScale = 0.87
const chestZ = IKI_V2_BASE_Z + 0.35
export const ikiV2ChestPos: [number, number, number] = [0, seaSurfaceHeight(0, chestZ) + 0.06, chestZ]
export const ikiV2LootOrigin: [number, number, number] = [0, ikiV2ChestPos[1] + 0.30, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeSeaFoamSprayTex() {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 44)
  g.addColorStop(0, 'rgba(238, 252, 255, 0.96)')
  g.addColorStop(0.50, 'rgba(130, 224, 245, 0.65)')
  g.addColorStop(1, 'rgba(28, 92, 128, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

const FOAM_SPLASH = Array.from({ length: 10 }, (_, i) => ({
  angle: (i / 10) * Math.PI * 2 + (i % 2) * 0.22,
  dist: 0.50 + (i % 3) * 0.22,
  rise: 0.44 + (i % 3) * 0.16,
  scale: 0.38 + (i % 3) * 0.16,
}))

export function IkiTursoV2TreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const whirlpool = useRef<Mesh>(null)
  const whirlpoolMat = useRef<MeshBasicMaterial>(null)
  const ring = useRef<Mesh>(null)
  const ringMat = useRef<MeshBasicMaterial>(null)
  const sprayRefs = useRef<(Sprite | null)[]>([])
  const lidAngle = useRef(0)

  const sprayTex = useMemo(() => makeSeaFoamSprayTex(), [])
  const sprayMats = useMemo(
    () =>
      FOAM_SPLASH.map(
        () =>
          new SpriteMaterial({
            map: sprayTex,
            color: '#dff8ff',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [sprayTex],
  )

  useEffect(() => {
    return () => {
      sprayTex.dispose()
      for (const m of sprayMats) m.dispose()
    }
  }, [sprayTex, sprayMats])

  useFrame((state) => {
    if (!chest.current) return
    const t = state.clock.getElapsedTime()
    const age = (performance.now() - startedAt) / 1000

    // Swirling white sea-foam whirlpool settles as Iki-Turso plunges below (0.7s onward!)
    if (whirlpool.current && whirlpoolMat.current) {
      const poolIn = smoothstep(0.65, 2.20, age)
      const poolCalm = 1 - smoothstep(4.2, 6.2, age) * 0.45
      whirlpool.current.visible = poolIn > 0.01
      const s = 0.72 + poolIn * 0.92
      whirlpool.current.scale.set(s, s, 1)
      whirlpool.current.rotation.z = reducedMotion ? 0 : -t * 1.85
      whirlpoolMat.current.opacity = poolIn * poolCalm * 0.68
    }

    const visible = age >= ikiV2ChestTiming.launch
    chest.current.visible = visible
    if (!visible) {
      if (ring.current) ring.current.visible = false
      for (let i = 0; i < FOAM_SPLASH.length; i++) {
        if (sprayRefs.current[i]) sprayRefs.current[i]!.visible = false
        sprayMats[i].opacity = 0
      }
      return
    }

    const riseU = smoothstep(ikiV2ChestTiming.launch, ikiV2ChestTiming.land, age)
    if (reducedMotion) {
      chest.current.position.set(ikiV2ChestPos[0], ikiV2ChestPos[1], ikiV2ChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      // Rises smoothly up from the foaming whirlpool onto the rocky shoal/raft, then gently rocks with the Nordic swell
      const tremor = (1 - riseU) * Math.sin(age * 16) * 0.016
      const settleBob = riseU * Math.sin(t * 2.1) * 0.014
      const y = MathUtils.lerp(ikiV2ChestPos[1] - 0.96, ikiV2ChestPos[1], riseU) + settleBob
      chest.current.position.set(ikiV2ChestPos[0] + tremor, y, ikiV2ChestPos[2])
      chest.current.rotation.set(
        (1 - riseU) * 0.09 + riseU * Math.sin(t * 1.7) * 0.025,
        0,
        tremor * 1.2 + riseU * Math.cos(t * 1.45) * 0.028,
      )
      lidAngle.current = smoothstep(ikiV2ChestTiming.openStart, ikiV2ChestTiming.openEnd, age) * 1.72
    }

    const ringAge = age - ikiV2ChestTiming.launch
    const showSplash = !reducedMotion && ringAge >= 0 && ringAge < 1.95
    if (ring.current && ringMat.current) {
      ring.current.visible = showSplash
      if (showSplash) {
        const u = MathUtils.clamp(ringAge / 1.95, 0, 1)
        ring.current.scale.set(0.55 + u * 1.75, 0.55 + u * 1.75, 1)
        ringMat.current.opacity = Math.sin(u * Math.PI) * 0.78
      }
    }
    for (let i = 0; i < FOAM_SPLASH.length; i++) {
      const sp = sprayRefs.current[i]
      if (!sp) continue
      sp.visible = showSplash
      if (!showSplash) {
        sprayMats[i].opacity = 0
        continue
      }
      const p = FOAM_SPLASH[i]
      const u = MathUtils.clamp(ringAge / 1.75, 0, 1)
      const r = 0.38 + u * p.dist
      sp.position.set(
        ikiV2ChestPos[0] + Math.cos(p.angle) * r,
        ikiV2ChestPos[1] + 0.12 + Math.sin(u * Math.PI) * p.rise,
        ikiV2ChestPos[2] + Math.sin(p.angle) * r * 0.85,
      )
      sp.scale.set(p.scale, p.scale, 1)
      sprayMats[i].opacity = Math.sin(u * Math.PI) * 0.82
    }

    if (shine.current) {
      shine.current.opacity =
        (reducedMotion ? 1 : smoothstep(ikiV2ChestTiming.land - 0.15, ikiV2ChestTiming.openStart + 0.15, age)) * 0.66
    }
  })

  return (
    <group>
      {/* Swirling white sea-foam whirlpool vortex */}
      <mesh
        ref={whirlpool}
        visible={false}
        position={[ikiV2ChestPos[0], seaSurfaceHeight(0, chestZ) + 0.045, ikiV2ChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={7}
      >
        <ringGeometry args={[0.38, 1.02, 36]} />
        <meshBasicMaterial ref={whirlpoolMat} color="#ccefff" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* Rocky shoal / driftwood timber raft carrying the official IkiTreasureChest flush! */}
      <group ref={chest} name="Iki-Turso V2 aarrearkku" position={ikiV2ChestPos} visible={false} renderOrder={9}>
        <IkiTreasureChest
          position={[0, -1.132 * chestScale, -0.18 * chestScale]}
          scale={chestScale}
          lidAngle={() => lidAngle.current}
        />
        {/* Submerged granite shoal base */}
        <mesh position={[0, -0.055, 0]} castShadow>
          <cylinderGeometry args={[0.76, 0.94, 0.18, 9]} />
          <meshStandardMaterial color="#2a363e" roughness={0.95} />
        </mesh>
        {/* Weathered driftwood raft deck planks directly supporting the chest */}
        <mesh position-y={0.056} castShadow>
          <boxGeometry args={[1.22, 0.052, 0.76]} />
          <meshStandardMaterial color="#4a382b" roughness={0.92} />
        </mesh>
        {/* Crisp shadow-only proxy volume for the treasure chest */}
        <mesh position-y={0.29} castShadow>
          <boxGeometry args={[1.1, 0.53, 0.59]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        {/* Golden-cyan sea-treasure gleam ring around the chest base */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.088}>
          <ringGeometry args={[0.62, 0.655, 32]} />
          <meshBasicMaterial ref={shine} color="#6ef6ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Expanding white-turquoise sea-foam emergence shock ring */}
      <mesh
        ref={ring}
        visible={false}
        position={[ikiV2ChestPos[0], seaSurfaceHeight(0, chestZ) + 0.055, ikiV2ChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={8}
      >
        <ringGeometry args={[0.48, 0.92, 36]} />
        <meshBasicMaterial ref={ringMat} color="#9ef4ff" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* Rising sea-foam spray bursts around the surfacing raft */}
      {sprayMats.map((mat, idx) => (
        <sprite
          key={`ikiv2-chest-foam-${idx}`}
          ref={(el) => {
            sprayRefs.current[idx] = el
          }}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}
    </group>
  )
}
