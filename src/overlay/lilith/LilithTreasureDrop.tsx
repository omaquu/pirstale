// Lilith (Diablo 4 Crimson Cathedral) Reward Chest — RISES UP OUT OF THE BLOOD POOL!
// After Lilith melts downward into a bubbling crimson blood pool (0 -> 2.30s), the Varjolukki treasure chest
// rises slowly straight UP out of the blood puddle (2.40s -> 3.90s) resting 100% FLUSH on the marble floor
// (exact -1.132 * chestScale grounding offset — ZERO floating!), with glowing crimson blood ripple rings,
// casts a shadow, and opens its lid (4.05s -> 4.30s) right before loot & gold fly out at 4.35s!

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
import { LILITH_BASE_Z } from '../../cards/lilithCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { cathedralFloorHeight } from './lilithSceneData'

export const lilithChestTiming = {
  launch: 2.35,
  land: 3.85,
  openStart: 4.00,
  openEnd: 4.32,
} as const

const chestScale = 0.87
const chestZ = LILITH_BASE_Z + 0.42
export const lilithChestPos: [number, number, number] = [0, cathedralFloorHeight(0, chestZ) + 0.02, chestZ]
export const lilithLootOrigin: [number, number, number] = [0, lilithChestPos[1] + 0.28, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeBloodDropletTex() {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 44)
  g.addColorStop(0, 'rgba(220, 22, 26, 0.95)')
  g.addColorStop(0.55, 'rgba(130, 8, 12, 0.65)')
  g.addColorStop(1, 'rgba(50, 0, 4, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

const BLOOD_SPLASH = Array.from({ length: 10 }, (_, i) => ({
  angle: (i / 10) * Math.PI * 2 + (i % 2) * 0.2,
  dist: 0.48 + (i % 3) * 0.22,
  rise: 0.42 + (i % 3) * 0.16,
  scale: 0.36 + (i % 3) * 0.16,
}))

export function LilithTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const bloodPool = useRef<Mesh>(null)
  const bloodPoolMat = useRef<MeshBasicMaterial>(null)
  const ring = useRef<Mesh>(null)
  const ringMat = useRef<MeshBasicMaterial>(null)
  const dropRefs = useRef<(Sprite | null)[]>([])
  const lidAngle = useRef(0)

  const dropTex = useMemo(() => makeBloodDropletTex(), [])
  const dropMats = useMemo(
    () => BLOOD_SPLASH.map(() => new SpriteMaterial({ map: dropTex, color: '#cc1418', transparent: true, opacity: 0, blending: NormalBlending, depthWrite: false })),
    [dropTex],
  )
  useEffect(() => () => { dropTex.dispose(); for (const m of dropMats) m.dispose() }, [dropTex, dropMats])

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000

    // Bubbling crimson blood pool appears as Lilith melts into blood (1.2s onward!)
    if (bloodPool.current && bloodPoolMat.current) {
      const poolU = smoothstep(1.15, 2.35, age)
      bloodPool.current.visible = poolU > 0.01
      const s = 0.65 + poolU * 0.95
      bloodPool.current.scale.set(s, s, 1)
      bloodPoolMat.current.opacity = poolU * 0.82
    }

    const visible = age >= lilithChestTiming.launch
    chest.current.visible = visible
    if (!visible) {
      if (ring.current) ring.current.visible = false
      for (let i = 0; i < BLOOD_SPLASH.length; i++) {
        if (dropRefs.current[i]) dropRefs.current[i]!.visible = false
        dropMats[i].opacity = 0
      }
      return
    }

    const riseU = smoothstep(lilithChestTiming.launch, lilithChestTiming.land, age)
    if (reducedMotion) {
      chest.current.position.set(lilithChestPos[0], lilithChestPos[1], lilithChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      // Rises slowly straight UP out of the blood pool to rest 100% FLUSH on the marble cathedral floor!
      const tremor = (1 - riseU) * Math.sin(age * 18) * 0.018
      const y = MathUtils.lerp(lilithChestPos[1] - 0.92, lilithChestPos[1], riseU)
      chest.current.position.set(lilithChestPos[0] + tremor, y, lilithChestPos[2])
      chest.current.rotation.set((1 - riseU) * 0.08, 0, tremor * 1.3)
      lidAngle.current = smoothstep(lilithChestTiming.openStart, lilithChestTiming.openEnd, age) * 1.72
    }

    const ringAge = age - lilithChestTiming.launch
    const showSplash = !reducedMotion && ringAge >= 0 && ringAge < 1.9
    if (ring.current && ringMat.current) {
      ring.current.visible = showSplash
      if (showSplash) {
        const u = MathUtils.clamp(ringAge / 1.9, 0, 1)
        ring.current.scale.set(0.5 + u * 1.65, 0.5 + u * 1.65, 1)
        ringMat.current.opacity = Math.sin(u * Math.PI) * 0.72
      }
    }
    for (let i = 0; i < BLOOD_SPLASH.length; i++) {
      const sp = dropRefs.current[i]
      if (!sp) continue
      sp.visible = showSplash
      if (!showSplash) { dropMats[i].opacity = 0; continue }
      const p = BLOOD_SPLASH[i]
      const u = MathUtils.clamp(ringAge / 1.7, 0, 1)
      const r = 0.36 + u * p.dist
      sp.position.set(lilithChestPos[0] + Math.cos(p.angle) * r, lilithChestPos[1] + 0.10 + Math.sin(u * Math.PI) * p.rise, lilithChestPos[2] + Math.sin(p.angle) * r * 0.85)
      sp.scale.set(p.scale, p.scale, 1)
      dropMats[i].opacity = Math.sin(u * Math.PI) * 0.78
    }

    if (shine.current) {
      shine.current.opacity = (reducedMotion ? 1 : smoothstep(lilithChestTiming.land - 0.15, lilithChestTiming.openStart + 0.15, age)) * 0.62
    }
  })

  return (
    <group>
      {/* Crimson blood pool from which the chest rises! */}
      <mesh ref={bloodPool} visible={false} position={[lilithChestPos[0], lilithChestPos[1] + 0.015, lilithChestPos[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={7}>
        <circleGeometry args={[0.92, 36]} />
        <meshBasicMaterial ref={bloodPoolMat} color="#78070c" transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={chest} name="Lilithin aarrearkku" position={lilithChestPos} visible={false} renderOrder={9}>
        <IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
        <mesh position-y={0.076}>
          <boxGeometry args={[1.10, 0.032, 0.62]} />
          <meshStandardMaterial color="#39241a" roughness={0.94} />
        </mesh>
        <mesh position-y={0.29} castShadow>
          <boxGeometry args={[1.1, 0.53, 0.59]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.025}>
          <ringGeometry args={[0.62, 0.648, 32]} />
          <meshBasicMaterial ref={shine} color="#ff4228" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={ring} visible={false} position={[lilithChestPos[0], lilithChestPos[1] + 0.03, lilithChestPos[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8}>
        <ringGeometry args={[0.45, 0.88, 36]} />
        <meshBasicMaterial ref={ringMat} color="#d9181e" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>
      {dropMats.map((mat, idx) => (
        <sprite key={`lilith-blood-${idx}`} ref={(el) => { dropRefs.current[idx] = el }} material={mat} visible={false} renderOrder={10} />
      ))}
    </group>
  )
}
