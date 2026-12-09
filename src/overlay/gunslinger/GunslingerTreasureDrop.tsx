// Billy the Kid (Wild West Standoff) Reward Chest — reuses Varjolukki's exact IkiTreasureChest & grounding!
// After Billy the Kid falls flat onto his back on the dirt road (0 -> 1.65s, staying dead on the arena!),
// the outlaw's reward chest drops cleanly in front of him onto the dusty main street (2.25s -> 3.25s),
// rests 100% FLUSH on the ground (exact -1.132 * chestScale grounding offset — ZERO floating!),
// erupts a billowing 3D sunlit frontier dust puff burst + shockwave ring upon impact,
// casts a real shadow onto the street, and opens its lid (3.45s -> 4.15s) right before loot & gold fly out at 4.25s!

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
import { GUNSLINGER_BASE_Z } from '../../cards/gunslingerCombat.mjs'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { streetHeight } from './gunslingerSceneData'

export const gunslingerChestTiming = {
  launch: 2.25,
  land: 3.25,
  openStart: 3.45,
  openEnd: 4.15,
} as const

const chestScale = 0.87
const chestZ = GUNSLINGER_BASE_Z + 0.78
export const gunslingerChestPos: [number, number, number] = [0, streetHeight(0, chestZ) + 0.02, chestZ]
export const gunslingerLootOrigin: [number, number, number] = [0, gunslingerChestPos[1] + 0.28, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeDustPuffTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62)
  g.addColorStop(0, 'rgba(242, 200, 140, 0.92)')
  g.addColorStop(0.5, 'rgba(202, 144, 82, 0.48)')
  g.addColorStop(1, 'rgba(150, 96, 48, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

const DUST_PUFFS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 + (i % 2) * 0.18
  return {
    angle,
    dist: 0.55 + (i % 3) * 0.28,
    rise: 0.42 + (i % 4) * 0.16,
    scale: 0.62 + (i % 3) * 0.24,
    spin: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.35),
  }
})

export function GunslingerTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const dustRing = useRef<Mesh>(null)
  const dustMat = useRef<MeshBasicMaterial>(null)
  const puffRefs = useRef<(Sprite | null)[]>([])
  const lidAngle = useRef(0)

  const puffTex = useMemo(() => makeDustPuffTexture(), [])
  const puffMats = useMemo(
    () =>
      DUST_PUFFS.map(
        (_, i) =>
          new SpriteMaterial({
            map: puffTex,
            color: i % 2 === 0 ? '#ebd0a2' : '#d9a468',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [puffTex],
  )
  useEffect(() => () => {
    puffTex.dispose()
    for (const m of puffMats) m.dispose()
  }, [puffTex, puffMats])

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = age >= gunslingerChestTiming.launch
    chest.current.visible = visible
    if (!visible) {
      if (dustRing.current) dustRing.current.visible = false
      for (let i = 0; i < DUST_PUFFS.length; i++) {
        const sp = puffRefs.current[i]
        if (sp) sp.visible = false
        puffMats[i].opacity = 0
      }
      return
    }

    if (reducedMotion) {
      chest.current.position.set(gunslingerChestPos[0], gunslingerChestPos[1], gunslingerChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      const dropU = MathUtils.clamp(
        (age - gunslingerChestTiming.launch) / (gunslingerChestTiming.land - gunslingerChestTiming.launch),
        0,
        1,
      )
      const gravityDrop = dropU * dropU
      const settleAge = age - gunslingerChestTiming.land
      const bounce = settleAge > 0 && settleAge < 0.55
        ? Math.abs(Math.sin(settleAge * 13.5)) * Math.exp(-settleAge * 7.2) * 0.14
        : 0

      const y = MathUtils.lerp(gunslingerChestPos[1] + 3.4, gunslingerChestPos[1], gravityDrop) + bounce
      chest.current.position.set(gunslingerChestPos[0], y, gunslingerChestPos[2])
      chest.current.rotation.set(
        (1 - dropU) * -0.18,
        (1 - dropU) * 0.22,
        (1 - dropU) * 0.12,
      )

      const openU = smoothstep(gunslingerChestTiming.openStart, gunslingerChestTiming.openEnd, age)
      lidAngle.current = openU * 1.72
    }

    // Impact ring + billowing 3D frontier dust puff burst when the chest slams onto the dirt street!
    const landAge = age - gunslingerChestTiming.land
    const showImpact = !reducedMotion && landAge >= 0 && landAge < 1.65
    if (dustRing.current && dustMat.current) {
      dustRing.current.visible = showImpact && landAge < 1.35
      if (dustRing.current.visible) {
        const u = MathUtils.clamp(landAge / 1.35, 0, 1)
        const s = 0.52 + u * 1.85
        dustRing.current.scale.set(s, s, 1)
        dustMat.current.opacity = (1 - u) * 0.62
      }
    }
    for (let i = 0; i < DUST_PUFFS.length; i++) {
      const sp = puffRefs.current[i]
      if (!sp) continue
      if (!showImpact) {
        sp.visible = false
        puffMats[i].opacity = 0
        continue
      }
      const p = DUST_PUFFS[i]
      const u = MathUtils.clamp(landAge / 1.65, 0, 1)
      const easeOut = 1 - Math.pow(1 - u, 2.2)
      sp.visible = true
      const r = 0.34 + easeOut * p.dist
      sp.position.set(
        gunslingerChestPos[0] + Math.cos(p.angle) * r,
        gunslingerChestPos[1] + 0.14 + Math.sin(u * Math.PI * 0.85) * p.rise,
        gunslingerChestPos[2] + Math.sin(p.angle) * r * 0.85,
      )
      const sc = p.scale * (0.45 + easeOut * 1.15)
      sp.scale.set(sc, sc * 0.82, 1)
      puffMats[i].opacity = Math.sin(u * Math.PI) * 0.72
      puffMats[i].rotation = u * p.spin
    }

    if (shine.current) {
      const openU = reducedMotion
        ? 1
        : smoothstep(gunslingerChestTiming.land - 0.1, gunslingerChestTiming.openStart + 0.15, age)
      shine.current.opacity = openU * 0.55
    }
  })

  return (
    <group>
      <group ref={chest} name="Billy the Kidin aarrearkku" position={gunslingerChestPos} visible={false} renderOrder={9}>
        <IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
        <mesh position-y={0.076}>
          <boxGeometry args={[1.10, 0.032, 0.62]} />
          <meshStandardMaterial color="#39241a" roughness={0.94} />
        </mesh>
        {/* Invisible shadow-casting proxy for the chest itself */}
        <mesh position-y={0.29} castShadow>
          <boxGeometry args={[1.1, 0.53, 0.59]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        {/* Subtle golden frontier aura ring flush around the grounded chest */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.025}>
          <ringGeometry args={[0.62, 0.648, 32]} />
          <meshBasicMaterial ref={shine} color="#f0bb73" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {/* Sunlit frontier dust impact ring when the chest hits the dirt road */}
      <mesh
        ref={dustRing}
        visible={false}
        position={[gunslingerChestPos[0], gunslingerChestPos[1] + 0.03, gunslingerChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={8}
      >
        <ringGeometry args={[0.42, 0.88, 36]} />
        <meshBasicMaterial ref={dustMat} color="#e5b370" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>
      {/* Billowing 3D dust puff burst kicking up around the chest on impact! */}
      {puffMats.map((mat, idx) => (
        <sprite
          key={`chest-dust-${idx}`}
          ref={(el) => { puffRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}
    </group>
  )
}
