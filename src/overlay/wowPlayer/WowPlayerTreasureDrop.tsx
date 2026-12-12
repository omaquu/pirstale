// WoW Player Meme ("Sotamestari / Ei Elämää") Reward Chest — reuses Varjolukki's exact IkiTreasureChest & grounding!
// After the rear monitor hits Blue Screen of Death (0 -> 2.1s) and the gaming chair spins & tips backward,
// the official IkiTreasureChest drops down onto the basement floor cleanly in front of the chair (`chestZ = -0.68`),
// rests 100% FLUSH on the carpet (exact -1.132 * chestScale grounding offset — ZERO floating!),
// erupts RGB pixel sparks & dust puffs upon impact, casts a real shadow, and opens its lid!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  DoubleSide,
  MathUtils,
  MeshBasicMaterial,
  NormalBlending,
  SpriteMaterial,
  type Group,
  type Mesh,
  type Sprite,
} from 'three'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { basementFloorHeight } from './wowPlayerSceneData'

export const wowPlayerChestTiming = {
  launch: 2.15,
  land: 3.10,
  openStart: 3.30,
  openEnd: 4.00,
} as const

const chestScale = 0.87
const chestX = 1.15
const chestZ = -1.12
export const wowPlayerChestPos: [number, number, number] = [chestX, basementFloorHeight(chestX, chestZ) + 0.02, chestZ]
export const wowPlayerLootOrigin: [number, number, number] = [chestX, wowPlayerChestPos[1] + 0.28, chestZ]

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeBasementDustTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62)
  g.addColorStop(0, 'rgba(175, 220, 245, 0.88)')
  g.addColorStop(0.5, 'rgba(95, 130, 175, 0.46)')
  g.addColorStop(1, 'rgba(36, 48, 72, 0.0)')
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
    dist: 0.55 + (i % 3) * 0.26,
    rise: 0.40 + (i % 4) * 0.15,
    scale: 0.58 + (i % 3) * 0.22,
    spin: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.35),
  }
})

const RGB_SPARK_COLORS = ['#36f4ff', '#ff36e4', '#4dff64', '#ffe436', '#9d4dff', '#ff4848']
const RGB_SPARKS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + 0.22
  return {
    angle,
    dist: 0.65 + (i % 3) * 0.38,
    arcH: 0.62 + (i % 4) * 0.24,
    spinX: (i % 2 === 0 ? 1 : -1) * (8 + (i % 3) * 4),
    spinY: (i % 3 === 0 ? 1 : -1) * (9 + (i % 4) * 3),
    color: RGB_SPARK_COLORS[i % RGB_SPARK_COLORS.length],
  }
})

export function WowPlayerTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const impactRing = useRef<Mesh>(null)
  const impactMat = useRef<MeshBasicMaterial>(null)
  const puffRefs = useRef<(Sprite | null)[]>([])
  const sparkRefs = useRef<(Mesh | null)[]>([])
  const lidAngle = useRef(0)

  const puffTex = useMemo(() => makeBasementDustTexture(), [])
  const puffMats = useMemo(
    () =>
      DUST_PUFFS.map(
        (_, i) =>
          new SpriteMaterial({
            map: puffTex,
            color: i % 2 === 0 ? '#78d8ff' : '#a88eff',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [puffTex],
  )
  const sparkGeo = useMemo(() => new BoxGeometry(0.072, 0.072, 0.072), [])
  const sparkMats = useMemo(
    () =>
      RGB_SPARKS.map(
        (sp) =>
          new MeshBasicMaterial({
            color: sp.color,
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [],
  )

  useEffect(() => () => {
    puffTex.dispose()
    for (const m of puffMats) m.dispose()
    sparkGeo.dispose()
    for (const m of sparkMats) m.dispose()
  }, [puffTex, puffMats, sparkGeo, sparkMats])

  useFrame(() => {
    if (!chest.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = age >= wowPlayerChestTiming.launch
    chest.current.visible = visible
    if (!visible) {
      if (impactRing.current) impactRing.current.visible = false
      for (let i = 0; i < DUST_PUFFS.length; i++) {
        const sp = puffRefs.current[i]
        if (sp) sp.visible = false
        puffMats[i].opacity = 0
      }
      for (let i = 0; i < RGB_SPARKS.length; i++) {
        const sk = sparkRefs.current[i]
        if (sk) sk.visible = false
        sparkMats[i].opacity = 0
      }
      return
    }

    if (reducedMotion) {
      chest.current.position.set(wowPlayerChestPos[0], wowPlayerChestPos[1], wowPlayerChestPos[2])
      chest.current.rotation.set(0, 0, 0)
      lidAngle.current = 1.72
    } else {
      const dropU = MathUtils.clamp(
        (age - wowPlayerChestTiming.launch) / (wowPlayerChestTiming.land - wowPlayerChestTiming.launch),
        0,
        1,
      )
      const gravityDrop = dropU * dropU
      const settleAge = age - wowPlayerChestTiming.land
      const bounce = settleAge > 0 && settleAge < 0.55
        ? Math.abs(Math.sin(settleAge * 13.5)) * Math.exp(-settleAge * 7.2) * 0.14
        : 0

      const y = MathUtils.lerp(wowPlayerChestPos[1] + 3.4, wowPlayerChestPos[1], gravityDrop) + bounce
      chest.current.position.set(wowPlayerChestPos[0], y, wowPlayerChestPos[2])
      chest.current.rotation.set(
        (1 - dropU) * -0.18,
        (1 - dropU) * 0.28,
        (1 - dropU) * 0.12,
      )

      const openU = smoothstep(wowPlayerChestTiming.openStart, wowPlayerChestTiming.openEnd, age)
      lidAngle.current = openU * 1.72
    }

    // Impact ring + RGB pixel sparks + billowing dust puff burst when the chest slams onto the basement floor!
    const landAge = age - wowPlayerChestTiming.land
    const showImpact = !reducedMotion && landAge >= 0 && landAge < 1.65
    if (impactRing.current && impactMat.current) {
      impactRing.current.visible = showImpact && landAge < 1.35
      if (impactRing.current.visible) {
        const u = MathUtils.clamp(landAge / 1.35, 0, 1)
        const s = 0.52 + u * 1.95
        impactRing.current.scale.set(s, s, 1)
        impactMat.current.opacity = (1 - u) * 0.72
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
        wowPlayerChestPos[0] + Math.cos(p.angle) * r,
        wowPlayerChestPos[1] + 0.14 + Math.sin(u * Math.PI * 0.85) * p.rise,
        wowPlayerChestPos[2] + Math.sin(p.angle) * r * 0.85,
      )
      const sc = p.scale * (0.45 + easeOut * 1.15)
      sp.scale.set(sc, sc * 0.82, 1)
      puffMats[i].opacity = Math.sin(u * Math.PI) * 0.68
      puffMats[i].rotation = u * p.spin
    }
    for (let i = 0; i < RGB_SPARKS.length; i++) {
      const sk = sparkRefs.current[i]
      if (!sk) continue
      if (!showImpact || landAge > 1.25) {
        sk.visible = false
        sparkMats[i].opacity = 0
        continue
      }
      const sp = RGB_SPARKS[i]
      const u = MathUtils.clamp(landAge / 1.25, 0, 1)
      const easeOut = 1 - Math.pow(1 - u, 2.0)
      sk.visible = true
      const r = 0.28 + easeOut * sp.dist
      sk.position.set(
        wowPlayerChestPos[0] + Math.cos(sp.angle) * r,
        wowPlayerChestPos[1] + 0.16 + Math.sin(u * Math.PI) * sp.arcH,
        wowPlayerChestPos[2] + Math.sin(sp.angle) * r * 0.85,
      )
      sk.rotation.set(u * sp.spinX, u * sp.spinY, u * 5.0)
      const sc = 1.15 * (1 - u * 0.65)
      sk.scale.set(sc, sc, sc)
      sparkMats[i].opacity = (1 - u) * 0.95
    }

    if (shine.current) {
      const openU = reducedMotion
        ? 1
        : smoothstep(wowPlayerChestTiming.land - 0.1, wowPlayerChestTiming.openStart + 0.15, age)
      shine.current.opacity = openU * 0.65
    }
  })

  return (
    <group>
      <group ref={chest} name="Sotamestarin aarrearkku" position={wowPlayerChestPos} visible={false} renderOrder={9}>
        <IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />
        <mesh position-y={0.076}>
          <boxGeometry args={[1.10, 0.032, 0.62]} />
          <meshStandardMaterial color="#1f2534" roughness={0.85} />
        </mesh>
        {/* Invisible shadow-casting proxy for the chest itself */}
        <mesh position-y={0.29} castShadow>
          <boxGeometry args={[1.1, 0.53, 0.59]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        {/* Subtle glowing cyan gamer aura ring flush around the grounded chest */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.025}>
          <ringGeometry args={[0.62, 0.652, 32]} />
          <meshBasicMaterial ref={shine} color="#36f4ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {/* Glowing RGB shockwave impact ring when the chest hits the basement floor */}
      <mesh
        ref={impactRing}
        visible={false}
        position={[wowPlayerChestPos[0], wowPlayerChestPos[1] + 0.03, wowPlayerChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={8}
      >
        <ringGeometry args={[0.42, 0.88, 36]} />
        <meshBasicMaterial ref={impactMat} color="#36f4ff" transparent opacity={0} side={DoubleSide} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Billowing dust puff burst kicking up around the chest on impact */}
      {puffMats.map((mat, idx) => (
        <sprite
          key={`wow-chest-dust-${idx}`}
          ref={(el) => { puffRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}
      {/* RGB pixel spark cubes bursting outward on impact */}
      {sparkMats.map((mat, idx) => (
        <mesh
          key={`wow-chest-spark-${idx}`}
          ref={(el) => { sparkRefs.current[idx] = el }}
          geometry={sparkGeo}
          material={mat}
          visible={false}
          renderOrder={11}
        />
      ))}
    </group>
  )
}
