// Godzilla (Kaiju-Kuningas) Reward Chest — exact Varjolukki IkiTreasureChest grounding!
// After Godzilla crashes onto the cracked concrete plaza (0 -> 1.85s), the reward chest drops cleanly in front
// of him (2.35s -> 3.35s) with a concrete dust puff burst + cyan impact ring, rests 100% flush, casts a shadow,
// and opens its lid (3.65s -> 4.35s) right before loot & gold fly out at 4.45s!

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
import { GODZILLA_BASE_Z } from '../../cards/godzillaCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { cityFloorHeight } from './godzillaSceneData'

export const godzillaChestTiming = {
  launch: 2.35,
  land: 3.35,
  openStart: 3.65,
  openEnd: 4.35,
} as const

const chestScale = 0.87
// Positioned squarely in Godzilla's battle spot well behind the AARREARKKU floor plaque!
const chestZ = GODZILLA_BASE_Z + 0.14
export const godzillaChestPos: [number, number, number] = [0, cityFloorHeight(0, chestZ) + 0.02, chestZ]
export const godzillaLootOrigin: [number, number, number] = [0, godzillaChestPos[1] + 0.28, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeDustTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62)
  g.addColorStop(0, 'rgba(210, 224, 236, 0.92)')
  g.addColorStop(0.5, 'rgba(130, 145, 160, 0.48)')
  g.addColorStop(1, 'rgba(72, 82, 92, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

const PUFFS = Array.from({ length: 10 }, (_, i) => ({
  angle: (i / 10) * Math.PI * 2 + (i % 2) * 0.2,
  dist: 0.55 + (i % 3) * 0.26,
  rise: 0.45 + (i % 3) * 0.18,
  scale: 0.58 + (i % 3) * 0.22,
}))

export function GodzillaTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const ring = useRef<Mesh>(null)
  const ringMat = useRef<MeshBasicMaterial>(null)
  const puffRefs = useRef<(Sprite | null)[]>([])
  const lidAngle = useRef(0)

  const dustTex = useMemo(() => makeDustTexture(), [])
  const puffMats = useMemo(
    () => PUFFS.map(() => new SpriteMaterial({ map: dustTex, color: '#b8cad8', transparent: true, opacity: 0, blending: NormalBlending, depthWrite: false })),
    [dustTex],
  )
  useEffect(() => () => { dustTex.dispose(); for (const m of puffMats) m.dispose() }, [dustTex, puffMats])

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = age >= godzillaChestTiming.launch
    chest.current.visible = visible
    if (!visible) {
      if (ring.current) ring.current.visible = false
      for (let i = 0; i < PUFFS.length; i++) {
        if (puffRefs.current[i]) puffRefs.current[i]!.visible = false
        puffMats[i].opacity = 0
      }
      return
    }

    if (reducedMotion) {
      chest.current.position.set(godzillaChestPos[0], godzillaChestPos[1], godzillaChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      const dropU = MathUtils.clamp((age - godzillaChestTiming.launch) / (godzillaChestTiming.land - godzillaChestTiming.launch), 0, 1)
      const settleAge = age - godzillaChestTiming.land
      const bounce = settleAge > 0 && settleAge < 0.55 ? Math.abs(Math.sin(settleAge * 13)) * Math.exp(-settleAge * 7) * 0.14 : 0
      chest.current.position.set(godzillaChestPos[0], MathUtils.lerp(godzillaChestPos[1] + 3.4, godzillaChestPos[1], dropU * dropU) + bounce, godzillaChestPos[2])
      chest.current.rotation.set((1 - dropU) * -0.16, (1 - dropU) * 0.2, 0)
      lidAngle.current = smoothstep(godzillaChestTiming.openStart, godzillaChestTiming.openEnd, age) * 1.72
    }

    const landAge = age - godzillaChestTiming.land
    const show = !reducedMotion && landAge >= 0 && landAge < 1.55
    if (ring.current && ringMat.current) {
      ring.current.visible = show
      if (show) {
        const u = MathUtils.clamp(landAge / 1.55, 0, 1)
        ring.current.scale.set(0.5 + u * 1.85, 0.5 + u * 1.85, 1)
        ringMat.current.opacity = (1 - u) * 0.72
      }
    }
    for (let i = 0; i < PUFFS.length; i++) {
      const sp = puffRefs.current[i]
      if (!sp) continue
      sp.visible = show
      if (!show) { puffMats[i].opacity = 0; continue }
      const p = PUFFS[i]
      const u = MathUtils.clamp(landAge / 1.55, 0, 1)
      const ease = 1 - Math.pow(1 - u, 2.2)
      const r = 0.34 + ease * p.dist
      sp.position.set(godzillaChestPos[0] + Math.cos(p.angle) * r, godzillaChestPos[1] + 0.14 + Math.sin(u * Math.PI * 0.85) * p.rise, godzillaChestPos[2] + Math.sin(p.angle) * r * 0.85)
      const sc = p.scale * (0.45 + ease * 1.15)
      sp.scale.set(sc, sc * 0.82, 1)
      puffMats[i].opacity = Math.sin(u * Math.PI) * 0.72
    }

    if (shine.current) {
      shine.current.opacity = (reducedMotion ? 1 : smoothstep(godzillaChestTiming.land - 0.1, godzillaChestTiming.openStart + 0.15, age)) * 0.62
    }
  })

  return (
    <group>
      <group ref={chest} name="Godzillan aarrearkku" position={godzillaChestPos} visible={false} renderOrder={9}>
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
          <meshBasicMaterial ref={shine} color="#5ce8ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={ring} visible={false} position={[godzillaChestPos[0], godzillaChestPos[1] + 0.03, godzillaChestPos[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8}>
        <ringGeometry args={[0.42, 0.90, 36]} />
        <meshBasicMaterial ref={ringMat} color="#58e6ff" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>
      {puffMats.map((mat, idx) => (
        <sprite key={`godz-puff-${idx}`} ref={(el) => { puffRefs.current[idx] = el }} material={mat} visible={false} renderOrder={10} />
      ))}
    </group>
  )
}
