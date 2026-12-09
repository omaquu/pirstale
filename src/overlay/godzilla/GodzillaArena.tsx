// Godzilla (Kaiju-Kuningas) Dense Coastal Metropolis Raid Arena & Articulated Boss Controller
// - Splits dense 8-skyscraper metropolis table & MonsterVerse Godzilla kaiju into Pirstale ArenaArtLayer passes
// - Hierarchical 11-group articulated Godzilla (BODY, HEAD, JAW, LEG_R, LEG_L, ARM_R, ARM_L, TAIL, DORSAL_SPINES + COLLAPSE_L/R towers!)
// - Intro: heavy earth-shaking stomping walk -> flanking skyscrapers crack, tilt & COLLAPSE downward in concrete dust clouds -> skyward roar!
// - 4 Signature Moves:
//     1) atomic_breath  — sequential electric cyan dorsal spine charge -> colossal 3D Atomic Laser Beam sweeping 4 players!
//     2) kaiju_stomp    — raises massive right leg high & SLAMS onto street -> shattering shockwave + concrete dust + Stun!
//     3) building_throw — grabs flanking skyscraper, RIPS off a 3D concrete building chunk (with windows!) & HURLS it spinning at 2 players!
//     4) titan_roar     — opens hinged jaw wide -> 3 concentric earth-shaking sonic roar rings -> Less Damage (-30% · 3k)!
// - Death: turns around 180° and RUNS AWAY with pumping legs back into the misty harbor while the treasure chest drops from the sky!
// - Ground raindrop splashes across wet cracked asphalt when rain is active!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { godzillaCombat } from '../../cards/godzillaCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  CITY_BUILDINGS,
  CITY_LIGHT_POSITIONS,
  cityFloorHeight,
  getGodzillaDioramaCloud,
  GODZILLA_BASE_Z,
  GODZILLA_GROUPS,
  GODZILLA_PIVOTS,
  insideCityOval,
  TABLE_RX,
  TABLE_RZ,
} from './godzillaSceneData'
import { createGodzillaCloudObjects } from './godzillaSplatMaterial'

export type GodzillaMove = 'intro' | 'atomic_breath' | 'kaiju_stomp' | 'building_throw' | 'titan_roar'
export type GodzillaTrial = {
  move: GodzillaMove
  at: number
  targetIndices?: number[]
}

const SMOOTH = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeSoftCircleTexture(innerColor: string, midColor: string, edgeColor: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, innerColor)
  g.addColorStop(0.45, midColor)
  g.addColorStop(1, edgeColor)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeSkyscraperChunkTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#4e5864'
  ctx.fillRect(0, 0, 128, 128)
  // Concrete vertical mullions
  ctx.fillStyle = '#7c8794'
  for (let x = 0; x < 128; x += 32) {
    ctx.fillRect(x, 0, 6, 128)
  }
  // Shattered & glowing skyscraper office windows
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const lit = (row + col) % 3 !== 0
      ctx.fillStyle = lit ? ((row + col) % 2 === 0 ? '#78e6ff' : '#ffd26a') : '#151c26'
      ctx.fillRect(col * 32 + 9, row * 32 + 6, 18, 20)
    }
  }
  // Jagged dark concrete fracture cracks
  ctx.strokeStyle = '#181c22'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 44)
  ctx.lineTo(42, 62)
  ctx.lineTo(86, 38)
  ctx.lineTo(128, 72)
  ctx.stroke()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildContouredCityShadowGeo() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []
  positions.push(0, cityFloorHeight(0, 0) + 0.03, 0)
  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, cityFloorHeight(x, z) + 0.03, z)
    }
  }
  for (let s = 0; s < segs; s++) indices.push(0, 1 + ((s + 1) % segs), 1 + s)
  for (let r = 1; r < rings; r++) {
    const rowA = 1 + (r - 1) * segs
    const rowB = 1 + r * segs
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs
      indices.push(rowA + s, rowA + next, rowB + next)
      indices.push(rowA + s, rowB + next, rowB + s)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const TMP_MAT = new Matrix4()
const TMP_P1 = new Matrix4()
const TMP_P2 = new Matrix4()
const TMP_Q = new Quaternion()
const TMP_E = new Euler()
const TMP_V = new Vector3()
const TMP_S = new Vector3(1, 1, 1)
const TMP_MOUTH = new Vector3()
const TMP_TARGET = new Vector3()
const TMP_DIR = new Vector3()
const TMP_POS = new Vector3()
const UP_VEC = new Vector3(0, 1, 0)
const ASPHALT_WAVE_COUNT = 32

function pivotRotationMatrix(pivot: readonly [number, number, number], rx: number, ry: number, rz: number, out: Matrix4) {
  TMP_P1.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_E.set(rx, ry, rz, 'YXZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

export default function GodzillaArena({
  slots,
  trial,
  hitAt = -Infinity,
  defeatedAt,
  rain = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: GodzillaTrial
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getGodzillaDioramaCloud(), [])
  const objs = useMemo(() => createGodzillaCloudObjects(cloud), [cloud])
  const bossProxyRef = useRef<Group>(null)
  const towersCollapsedRef = useRef(false)

  const cyanTex = useMemo(
    () => makeSoftCircleTexture('rgba(235, 252, 255, 1.0)', 'rgba(62, 224, 255, 0.85)', 'rgba(18, 92, 220, 0.0)'),
    [],
  )
  const dustTex = useMemo(
    () => makeSoftCircleTexture('rgba(195, 202, 210, 0.90)', 'rgba(128, 136, 146, 0.50)', 'rgba(72, 78, 86, 0.0)'),
    [],
  )
  const chunkTex = useMemo(() => makeSkyscraperChunkTexture(), [])

  const shadowGeo = useMemo(() => buildContouredCityShadowGeo(), [])
  const laserCoreGeo = useMemo(() => new CylinderGeometry(0.11, 0.16, 1.0, 12, 1, true), [])
  const laserHaloGeo = useMemo(() => new CylinderGeometry(0.26, 0.38, 1.0, 12, 1, true), [])
  const buildingChunkGeo = useMemo(() => new BoxGeometry(0.76, 0.68, 0.72), [])
  const ringGeo = useMemo(() => new RingGeometry(0.76, 1.0, 48), [])
  const splashRingGeo = useMemo(() => new RingGeometry(0.55, 1.0, 18), [])
  const splashDropGeo = useMemo(() => new SphereGeometry(0.024, 6, 6), [])

  // Hurled 3D skyscraper chunk mesh for `building_throw`
  const chunkRef = useRef<Mesh>(null)
  const chunkMat = useMemo(
    () => new MeshStandardMaterial({ map: chunkTex, roughness: 0.85, metalness: 0.15 }),
    [chunkTex],
  )
  // Rippling 3D cracked-asphalt wave chunks (`asfalttiaalto`) for `kaiju_stomp`!
  const asphaltGeo = useMemo(() => new BoxGeometry(0.42, 0.14, 0.34), [])
  const asphaltMat = useMemo(
    () => new MeshStandardMaterial({ color: '#2b313a', roughness: 0.92, metalness: 0.08 }),
    [],
  )
  const asphaltInstRef = useRef<InstancedMesh>(null)
  const asphaltSeeds = useMemo(() => {
    const r = seeded(7719)
    return Array.from({ length: ASPHALT_WAVE_COUNT }, (_, i) => ({
      angle: (i / ASPHALT_WAVE_COUNT) * Math.PI * 2 + (r() - 0.5) * 0.16,
      radialOff: (r() - 0.5) * 0.35,
      tiltScale: 0.75 + r() * 0.55,
      size: 0.75 + r() * 0.55,
    }))
  }, [])

  // Colossal 2-layer Atomic Breath laser beam + mouth plasma flare + ground impact flash
  const laserCoreRef = useRef<Mesh>(null)
  const laserHaloRef = useRef<Mesh>(null)
  const mouthFlareRef = useRef<Sprite>(null)
  const impactFlareRef = useRef<Sprite>(null)

  const laserCoreMat = useMemo(
    () => new MeshBasicMaterial({ color: '#e8fcff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    [],
  )
  const laserHaloMat = useMemo(
    () => new MeshBasicMaterial({ color: '#28d2ff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    [],
  )
  const mouthFlareMat = useMemo(
    () => new SpriteMaterial({ map: cyanTex, color: '#78f2ff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
    [cyanTex],
  )
  const impactFlareMat = useMemo(
    () => new SpriteMaterial({ map: cyanTex, color: '#5ce8ff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
    [cyanTex],
  )

  // 3 concentric sonic shockwave / stomp rings
  const ringRefs = useRef<(Mesh | null)[]>([])
  const ringMats = useMemo(
    () => Array.from({ length: 3 }, () => new MeshBasicMaterial({ color: '#5ae6ff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })),
    [],
  )

  // Concrete dust & collapsing skyscraper rubble plumes (18)
  const burstRefs = useRef<(Sprite | null)[]>([])
  const burstSeeds = useMemo(() => {
    const r = seeded(1954)
    return Array.from({ length: 18 }, () => ({
      angle: r() * Math.PI * 2,
      radius: 0.35 + r() * 1.45,
      scale: 0.56 + r() * 0.86,
      phase: r() * Math.PI * 2,
    }))
  }, [])
  const burstMats = useMemo(
    () => burstSeeds.map(() => new SpriteMaterial({ map: dustTex, color: '#b8c0ca', transparent: true, opacity: 0, blending: NormalBlending, depthWrite: false })),
    [dustTex, burstSeeds],
  )

  // Ground raindrop splashes across wet cracked asphalt
  const rainRingRefs = useRef<(Mesh | null)[]>([])
  const rainDropRefs = useRef<(Mesh | null)[]>([])
  const rainSeeds = useMemo(() => {
    const r = seeded(5519)
    const list: { x: number; z: number; y: number; phase: number; rate: number; maxRad: number }[] = []
    let tries = 0
    while (list.length < 28 && tries < 280) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.88
      const z = (r() * 2 - 1) * TABLE_RZ * 0.88
      if (!insideCityOval(x, z, 0.90)) continue
      if (Math.abs(x) > 1.95 && z < 0.95 && z > -3.15) continue
      list.push({ x, z, y: cityFloorHeight(x, z) + 0.036, phase: r(), rate: 1.35 + r() * 1.15, maxRad: 0.10 + r() * 0.09 })
    }
    return list
  }, [])
  const rainRingMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#a8e2ff', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false })),
    [rainSeeds],
  )
  const rainDropMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#d6f4ff', transparent: true, opacity: 0, depthWrite: false })),
    [rainSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      cyanTex.dispose()
      dustTex.dispose()
      chunkTex.dispose()
      shadowGeo.dispose()
      laserCoreGeo.dispose()
      laserHaloGeo.dispose()
      buildingChunkGeo.dispose()
      asphaltGeo.dispose()
      asphaltMat.dispose()
      ringGeo.dispose()
      splashRingGeo.dispose()
      splashDropGeo.dispose()
      chunkMat.dispose()
      laserCoreMat.dispose()
      laserHaloMat.dispose()
      mouthFlareMat.dispose()
      impactFlareMat.dispose()
      for (const m of ringMats) m.dispose()
      for (const m of burstMats) m.dispose()
      for (const m of rainRingMats) m.dispose()
      for (const m of rainDropMats) m.dispose()
    }
  }, [
    objs, cyanTex, dustTex, chunkTex, shadowGeo, laserCoreGeo, laserHaloGeo, buildingChunkGeo, asphaltGeo, asphaltMat, ringGeo, splashRingGeo,
    splashDropGeo, chunkMat, laserCoreMat, laserHaloMat, mouthFlareMat, impactFlareMat, ringMats, burstMats,
    rainRingMats, rainDropMats,
  ])

  const mBody = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mJaw = useMemo(() => new Matrix4(), [])
  const mLegR = useMemo(() => new Matrix4(), [])
  const mLegL = useMemo(() => new Matrix4(), [])
  const mArmR = useMemo(() => new Matrix4(), [])
  const mArmL = useMemo(() => new Matrix4(), [])
  const mTail = useMemo(() => new Matrix4(), [])
  const mCollapseL = useMemo(() => new Matrix4(), [])
  const mCollapseR = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const now = performance.now()
    const cfg = getDevRenderSettings()

    const shapeMode = SHAPE_INDEX[cfg.splatShape] ?? 0
    const sideLight = cfg.streetLights
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const keyX = Math.cos(el) * Math.sin(az)
    const keyY = Math.sin(el)
    const keyZ = Math.cos(el) * Math.cos(az)

    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uShapeMode.value = shapeMode
      part.mat.uniforms.uTime.value = t
      part.mat.uniforms.uSideLight.value = sideLight
      part.mat.uniforms.uKeyDir.value.set(keyX, keyY, keyZ).normalize()
      part.mat.uniforms.uLightLevels.value.set(cfg.keyIntensity, cfg.ambientFill, cfg.rimIntensity)
      part.mat.uniforms.uLocalColor.value[0].set('#ff6a28').multiplyScalar(1.35 * sideLight)
      part.mat.uniforms.uLocalColor.value[1].set('#ff6a28').multiplyScalar(1.35 * sideLight)
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight

    objs.groupMats[GODZILLA_GROUPS.STATIC].identity()
    objs.groupMats[GODZILLA_GROUPS.CITY_LIGHTS].identity()

    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Default colossal MonsterVerse kaiju stance
    const floorY = cityFloorHeight(0, GODZILLA_BASE_Z)
    let bossX = 0
    let bossY = floorY
    let bossZ = GODZILLA_BASE_Z
    let bodyPitch = 0.03 * Math.sin(t * 1.2)
    let bodyYaw = Math.sin(t * 0.45) * 0.05
    let bodyRoll = 0
    let bodyScale = 0.94

    let headPitch = 0.04 * Math.sin(t * 1.4)
    let headYaw = Math.sin(t * 0.65) * 0.08
    let jawOpen = 0.05 + 0.04 * Math.sin(t * 1.6)
    let legRPitch = 0
    let legLPitch = 0
    let armRPitch = 0.06 * Math.sin(t * 1.3)
    let armLPitch = -0.06 * Math.sin(t * 1.3)
    let armRZ = 0
    let armLZ = 0
    let tailYaw = Math.sin(t * 1.35) * 0.26

    // Keep inner flanking skyscrapers collapsed permanently once Godzilla's intro crumbles them (reset only on fresh table reset or new intro start!)
    if (!trial && defeatedAt == null) towersCollapsedRef.current = false
    const stayedCollapsed = towersCollapsedRef.current
    let collapseLDrop = stayedCollapsed ? 0.66 : 0
    let collapseLTilt = stayedCollapsed ? 0.24 : 0
    let collapseLShake = 0
    let collapseRDrop = stayedCollapsed ? 0.68 : 0
    let collapseRTilt = stayedCollapsed ? -0.26 : 0
    let collapseRShake = 0

    let atomicCharge = 0.12 + 0.05 * Math.sin(t * 2.2)
    let submergeY = -10.0
    let pulsePower = 0
    let pulseRadius = 0
    let pulseCenterZ = GODZILLA_BASE_Z
    let pulseColorHex = '#4ef2ff'

    let laserOpacity = 0
    let laserSkyward = false
    let laserTargetPos: [number, number, number] = [0, 0.35, 1.8]
    let mouthFlareOpacity = 0
    let asphaltWaveU = -1
    let asphaltCenterZ = GODZILLA_BASE_Z + 0.4

    // Reset rings, dust bursts & thrown skyscraper chunk
    for (let i = 0; i < 3; i++) {
      if (ringRefs.current[i]) ringRefs.current[i]!.visible = false
      ringMats[i].opacity = 0
    }
    for (let i = 0; i < burstRefs.current.length; i++) {
      if (burstRefs.current[i]) burstRefs.current[i]!.visible = false
      burstMats[i].opacity = 0
      burstMats[i].color.set('#b8c0ca')
    }
    if (chunkRef.current) chunkRef.current.visible = false

    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.45, 2.1]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.45, slot.position[2]]
    }

    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    if (deathAge >= 0) {
      // Defeat: Godzilla turns 180°, runs to the rear harbor water, DIVES/PLUNGES into the water with a foamy water splash & wave, and vanishes beneath!
      if (reducedMotion) {
        bodyScale = 0.0001
        atomicCharge = 0
      } else {
        const turnU = SMOOTH(0.0, 0.85, deathAge)
        const runU = SMOOTH(0.75, 2.15, deathAge)
        const diveU = SMOOTH(1.92, 3.45, deathAge)
        const runStride = Math.sin(deathAge * 9.2)
        const runAmp = SMOOTH(0.70, 1.15, deathAge) * (1 - SMOOTH(2.05, 2.55, deathAge))
        bodyYaw = turnU * Math.PI
        bossZ = GODZILLA_BASE_Z - runU * 1.78 - diveU * 0.42
        bossX = Math.sin(deathAge * 4.2) * 0.10 * runAmp
        const waterY = cityFloorHeight(0, Math.max(-4.3, bossZ))
        // Arc slightly forward into the water, then plunge cleanly underneath the harbor surface!
        const plungeHop = Math.sin(SMOOTH(1.80, 2.45, deathAge) * Math.PI) * 0.22
        bossY = waterY + Math.abs(runStride) * 0.12 * runAmp + plungeHop - diveU * diveU * 3.15
        bodyPitch = 0.18 * runAmp + diveU * 0.88
        bodyRoll = runStride * 0.08 * runAmp
        legRPitch = runStride * 0.68 * runAmp - diveU * 0.35
        legLPitch = -runStride * 0.68 * runAmp - diveU * 0.35
        armRPitch = -runStride * 0.45 * runAmp - diveU * 0.65
        armLPitch = runStride * 0.45 * runAmp - diveU * 0.65
        tailYaw = Math.sin(deathAge * 8.2) * 0.44 * (1 - diveU * 0.5)
        atomicCharge = Math.max(0, 0.45 * (1 - turnU) * (0.5 + 0.5 * Math.sin(deathAge * 26)))
        // Clip Godzilla cleanly at the harbor water line as he plunges underneath!
        if (deathAge > 1.85) submergeY = -0.10
        if (deathAge > 3.50) bodyScale = 0.0001

        // Water plunge splash crown & expanding concentric water wave (`vesiaalto`) at the harbor water!
        const splashAge = deathAge - 1.98
        if (splashAge >= 0 && splashAge < 1.95) {
          const u = clamp(splashAge / 1.95, 0, 1)
          pulseCenterZ = -3.72
          pulsePower = Math.sin(u * Math.PI) * 1.35
          pulseRadius = 0.28 + u * 2.45
          pulseColorHex = '#7cf4ff'
          // 2 concentric foamy water ripple waves (`vesiaalto`) spreading across the harbor
          for (let w = 0; w < 2; w++) {
            const wU = clamp((splashAge - w * 0.28) / 1.55, 0, 1)
            const rMesh = ringRefs.current[w]
            if (rMesh && wU > 0.01 && wU < 0.99) {
              rMesh.visible = true
              rMesh.position.set(0, -0.075 + w * 0.006, -3.72)
              const rad = 0.38 + wU * (1.85 + w * 0.55)
              rMesh.scale.set(rad, rad * 0.72, 1)
              ringMats[w].color.set(w === 0 ? '#d8faff' : '#5ae6ff')
              ringMats[w].opacity = Math.sin(wU * Math.PI) * 0.88
            }
          }
          // 16 foamy cyan-white water splash plumes bursting upward where Godzilla plunges in!
          for (let i = 0; i < 16; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const s = burstSeeds[i]
            const pU = clamp(u * 1.25 - (i % 4) * 0.06, 0, 1)
            sp.visible = pU > 0.01 && pU < 0.99
            const r = 0.22 + pU * (0.65 + s.radius * 0.52)
            sp.position.set(
              Math.cos(s.angle) * r,
              -0.06 + Math.sin(pU * Math.PI) * (0.95 + (i % 3) * 0.32),
              -3.72 + Math.sin(s.angle) * r * 0.58,
            )
            const sc = (0.38 + pU * 0.78) * s.scale
            sp.scale.set(sc, sc * 0.95, 1)
            burstMats[i].color.set(i % 2 === 0 ? '#daf8ff' : '#7ae8ff')
            burstMats[i].opacity = Math.sin(pU * Math.PI) * 0.84
          }
        }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000
      if (trial.move === 'intro' && age >= 0 && age < godzillaCombat.intro.durationMs / 1000) {
        // Heavy earth-shaking walk + FLANKING SKYSCRAPERS CRACK, TILT & COLLAPSE IN DUST CLOUDS -> arrival roar!
        const walkU = SMOOTH(0.10, 2.45, age)
        const walkAmp = SMOOTH(0.05, 0.30, age) * (1 - SMOOTH(2.15, 2.55, age))
        const stride = Math.sin(age * 5.2)
        bossZ = GODZILLA_BASE_Z - 1.45 * (1 - walkU)
        bossY = cityFloorHeight(0, bossZ) + Math.abs(stride) * 0.08 * walkAmp
        bodyRoll = stride * 0.08 * walkAmp
        legRPitch = stride * 0.52 * walkAmp
        legLPitch = -stride * 0.52 * walkAmp
        armRPitch = -stride * 0.25 * walkAmp
        armLPitch = stride * 0.25 * walkAmp
        tailYaw = Math.sin(age * 4.5) * 0.38

        // Left & right inner skyscrapers visibly shake, crack, tilt & STAY COLLAPSED permanently after the intro!
        if (age < 0.35) towersCollapsedRef.current = false
        if (age >= 2.75) towersCollapsedRef.current = true
        const actL = SMOOTH(0.55, 2.35, age)
        const actR = SMOOTH(0.95, 2.75, age)
        collapseLShake = (age > 0.35 && age < 2.55 ? Math.sin(age * 44) * 0.07 : 0)
        collapseRShake = (age > 0.70 && age < 2.95 ? Math.cos(age * 42) * 0.07 : 0)
        // Crumple/pancake skyscrapers downward on top of the street (NEVER poking underneath the oval table, NEVER rising back up!)
        collapseLDrop = actL * 0.66
        collapseLTilt = actL * 0.24
        collapseRDrop = actR * 0.68
        collapseRTilt = -actR * 0.26

        // Billowing concrete dust clouds rising around both collapsing skyscrapers!
        if (age > 0.55 && age < 3.65) {
          const dustU = clamp((age - 0.55) / 3.1, 0, 1)
          for (let i = 0; i < 16; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const s = burstSeeds[i]
            const isLeft = i % 2 === 0
            const cx = isLeft ? GODZILLA_PIVOTS.COLLAPSE_L[0] : GODZILLA_PIVOTS.COLLAPSE_R[0]
            const cz = isLeft ? GODZILLA_PIVOTS.COLLAPSE_L[2] : GODZILLA_PIVOTS.COLLAPSE_R[2]
            const life = clamp(dustU * 1.25 - (i % 4) * 0.08, 0, 1)
            sp.visible = life > 0.01 && life < 0.99
            const r = 0.25 + life * 1.15
            sp.position.set(cx + Math.cos(s.angle) * r, floorY + 0.35 + life * 1.35, cz + Math.sin(s.angle) * r * 0.85)
            const sc = (0.65 + life * 1.35) * s.scale
            sp.scale.set(sc, sc * 0.86, 1)
            burstMats[i].opacity = Math.sin(life * Math.PI) * 0.78
          }
        }

        const roarU = SMOOTH(2.55, 3.25, age) * (1 - SMOOTH(4.65, 5.65, age))
        const skyLaserU = SMOOTH(2.75, 3.05, age) * (1 - SMOOTH(4.45, 4.95, age))
        headPitch = -0.82 * roarU
        jawOpen = 0.06 + 0.72 * roarU
        armRZ = -0.35 * roarU
        armLZ = 0.35 * roarU
        atomicCharge = 0.15 + 1.45 * SMOOTH(2.15, 2.95, age) * (1 - SMOOTH(4.65, 5.65, age))
        // Iconic skyward Atomic Breath pillar shooting STRAIGHT UP INTO THE SKY during arrival roar!
        if (skyLaserU > 0.02) {
          mouthFlareOpacity = skyLaserU
          laserOpacity = skyLaserU
          laserSkyward = true
        }
        if (age > 2.80 && age < 4.50) {
          const u = clamp((age - 2.80) / 1.7, 0, 1)
          const rMesh = ringRefs.current[0]
          if (rMesh) {
            rMesh.visible = true
            rMesh.scale.set(0.6 + u * 4.6, 0.6 + u * 4.6, 1)
            ringMats[0].color.set('#5ce8ff')
            ringMats[0].opacity = Math.sin(u * Math.PI) * 0.72
          }
        }
      } else if (trial.move === 'atomic_breath' && age >= 0 && age < godzillaCombat.atomic_breath.durationMs / 1000) {
        // Iconic Atomic Breath Laser: dorsal spines charge blazing cyan -> jaw opens -> sweeping cyan-white laser beam!
        const chargeU = SMOOTH(0.10, 1.35, age) * (1 - SMOOTH(3.15, 4.05, age))
        const fireU = SMOOTH(1.38, 1.56, age) * (1 - SMOOTH(3.05, 3.35, age))
        const sweepU = clamp((age - 1.48) / 1.55, 0, 1)

        atomicCharge = 0.2 + 1.38 * chargeU
        bodyPitch = 0.14 * chargeU
        jawOpen = 0.06 + 0.68 * SMOOTH(1.05, 1.42, age) * (1 - SMOOTH(3.15, 3.65, age))
        armRZ = -0.25 * chargeU
        armLZ = 0.25 * chargeU

        const targets = trial.targetIndices?.length ? trial.targetIndices : slots.length ? [0, slots.length - 1] : [0]
        const startPos = getSlotPos(targets[0] ?? 0)
        const endPos = getSlotPos(targets[targets.length - 1] ?? 0)
        const aimX = startPos[0] + (endPos[0] - startPos[0]) * sweepU
        const aimZ = startPos[2] + (endPos[2] - startPos[2]) * sweepU
        laserTargetPos = [aimX, 0.36, aimZ]

        const aimYaw = clamp(Math.atan2(aimX, aimZ - bossZ), -0.68, 0.68)
        headYaw = aimYaw * fireU
        headPitch = 0.24 * fireU
        bodyYaw = aimYaw * 0.35 * fireU
        mouthFlareOpacity = clamp(SMOOTH(0.95, 1.45, age) * (1 - SMOOTH(3.15, 3.55, age)), 0, 1)
        laserOpacity = fireU

        if (fireU > 0.05) {
          pulsePower = fireU * 0.95
          pulseRadius = 1.4 + sweepU * 2.8
          pulseColorHex = '#48ecff'
        }
      } else if (trial.move === 'kaiju_stomp' && age >= 0 && age < godzillaCombat.kaiju_stomp.durationMs / 1000) {
        // Colossal Kaiju Stomp: raises giant right leg high -> SLAMS down at 1.38s -> shattering shockwave + concrete dust!
        const liftU = SMOOTH(0.15, 1.05, age) * (1 - SMOOTH(1.15, 1.38, age))
        const slamAge = age - godzillaCombat.kaiju_stomp.impactMs / 1000
        const settleU = 1 - SMOOTH(2.35, 3.30, age)

        bossZ = GODZILLA_BASE_Z + SMOOTH(0.15, 1.35, age) * 0.55 * settleU
        bossY = cityFloorHeight(0, bossZ) + liftU * 0.14
        bodyPitch = -0.18 * liftU + (slamAge >= 0 && slamAge < 0.45 ? 0.16 * (1 - slamAge / 0.45) : 0)
        bodyRoll = 0.16 * liftU
        legRPitch = -0.95 * liftU
        armRPitch = -0.45 * liftU
        armLPitch = -0.35 * liftU
        jawOpen = 0.08 + 0.42 * liftU

        if (slamAge >= 0 && slamAge < 1.65) {
          const u = clamp(slamAge / 1.65, 0, 1)
          asphaltWaveU = u
          asphaltCenterZ = bossZ + 0.45
          pulsePower = (1 - u) * 1.45
          pulseRadius = 0.45 + u * 4.9
          pulseColorHex = '#ffaa44'
          const rMesh = ringRefs.current[0]
          if (rMesh) {
            rMesh.visible = true
            rMesh.scale.set(0.55 + u * 4.6, 0.55 + u * 4.6, 1)
            ringMats[0].color.set('#ffbb55')
            ringMats[0].opacity = (1 - u) * 0.85
          }
          for (let i = 0; i < 14; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const s = burstSeeds[i]
            const r = 0.35 + u * s.radius * 1.65
            sp.visible = true
            sp.position.set(-0.46 + Math.cos(s.angle) * r, floorY + 0.16 + Math.sin(u * Math.PI) * 0.92, bossZ + 0.4 + Math.sin(s.angle) * r)
            const sc = (0.48 + u * 1.15) * s.scale
            sp.scale.set(sc, sc * 0.8, 1)
            burstMats[i].opacity = Math.sin(u * Math.PI) * 0.72
          }
        }
      } else if (trial.move === 'building_throw' && age >= 0 && age < godzillaCombat.building_throw.durationMs / 1000) {
        // Kerrostalon Heitto: Turns to flanking right skyscraper, RIPS off a 3D concrete chunk (with windows!) & HURLS it spinning at players!
        const targets = trial.targetIndices?.length ? trial.targetIndices : [Math.floor(slots.length / 2)]
        const targetA = getSlotPos(targets[0] ?? 0)
        const targetB = targets.length > 1 ? getSlotPos(targets[1]) : targetA
        const hitX = (targetA[0] + targetB[0]) * 0.5
        const hitZ = (targetA[2] + targetB[2]) * 0.5

        const grabU = SMOOTH(0.10, 0.72, age) * (1 - SMOOTH(1.05, 1.48, age))
        const hoistU = SMOOTH(0.75, 1.32, age) * (1 - SMOOTH(1.42, 1.68, age))
        const throwU = SMOOTH(1.32, 1.56, age) * (1 - SMOOTH(2.15, 3.15, age))
        const settleU = 1 - SMOOTH(2.55, 3.60, age)

        bossX = 0.75 * grabU + 0.25 * hoistU * settleU
        bossZ = GODZILLA_BASE_Z + 0.55 * grabU + 0.35 * throwU
        bodyYaw = 0.85 * grabU - 0.18 * throwU
        bodyPitch = -0.18 * hoistU + 0.28 * throwU
        armLPitch = -1.15 * grabU - 1.65 * hoistU + 0.85 * throwU
        armRPitch = -1.15 * grabU - 1.65 * hoistU + 0.85 * throwU
        armRZ = 0.32 * (grabU + hoistU)
        armLZ = -0.32 * (grabU + hoistU)
        jawOpen = 0.10 + 0.52 * (hoistU + throwU)

        // Rip concrete dust puff right off the right-side skyscraper when tearing chunk loose!
        if (age > 0.65 && age < 1.45) {
          const u = clamp((age - 0.65) / 0.80, 0, 1)
          for (let i = 0; i < 6; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const s = burstSeeds[i]
            sp.visible = true
            sp.position.set(2.25 + Math.cos(s.angle) * u * 0.85, 1.95 + Math.sin(u * Math.PI) * 0.55, -0.78 + Math.sin(s.angle) * u * 0.85)
            const sc = (0.45 + u * 0.85) * s.scale
            sp.scale.set(sc, sc * 0.85, 1)
            burstMats[i].opacity = Math.sin(u * Math.PI) * 0.76
          }
        }

        // 3D Concrete Skyscraper Chunk: held & hoisted (0.72s..1.42s), then HURLED spinning on parabolic arc (1.42s..1.92s)!
        if (chunkRef.current && age > 0.70 && age < 2.02) {
          chunkRef.current.visible = true
          if (age < 1.42) {
            const hFrac = clamp((age - 0.70) / 0.72, 0, 1)
            chunkRef.current.position.set(
              2.15 * (1 - hFrac) + (bossX + 0.15) * hFrac,
              1.75 + Math.sin(hFrac * Math.PI * 0.5) * 1.15,
              -0.85 * (1 - hFrac) + (bossZ + 0.35) * hFrac,
            )
            chunkRef.current.rotation.set(hFrac * 0.6, hFrac * 1.2, hFrac * 0.35)
            chunkRef.current.scale.setScalar(0.95)
          } else {
            const fFrac = clamp((age - 1.42) / 0.50, 0, 1)
            const startX = bossX + 0.15
            const startY = 2.90
            const startZ = bossZ + 0.35
            chunkRef.current.position.set(
              startX + (hitX - startX) * fFrac,
              startY * (1 - fFrac) + 0.38 * fFrac + Math.sin(fFrac * Math.PI) * 0.85,
              startZ + (hitZ - startZ) * fFrac,
            )
            chunkRef.current.rotation.set(fFrac * 7.5, fFrac * 5.2, fFrac * 4.1)
            chunkRef.current.scale.setScalar(0.95 * (1 - Math.max(0, fFrac - 0.85) * 4.0))
          }
        }

        // Massive concrete explosion & dust cloud on target impact at 1.92s!
        const impAge = age - godzillaCombat.building_throw.impactMs / 1000
        if (impAge >= 0 && impAge < 1.45) {
          const u = clamp(impAge / 1.45, 0, 1)
          pulsePower = (1 - u) * 1.45
          pulseRadius = 0.45 + u * 4.2
          pulseColorHex = '#ffaa44'
          const rMesh = ringRefs.current[0]
          if (rMesh) {
            rMesh.visible = true
            rMesh.position.set(hitX, 0.05, hitZ)
            rMesh.scale.set(0.45 + u * 2.8, 0.45 + u * 2.8, 1)
            ringMats[0].color.set('#ffc466')
            ringMats[0].opacity = (1 - u) * 0.88
          }
          for (let i = 0; i < 14; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const s = burstSeeds[i]
            const r = 0.25 + u * s.radius * 1.45
            sp.visible = true
            sp.position.set(hitX + Math.cos(s.angle) * r, floorY + 0.25 + Math.sin(u * Math.PI) * 1.15, hitZ + Math.sin(s.angle) * r)
            const sc = (0.55 + u * 1.25) * s.scale
            sp.scale.set(sc, sc * 0.82, 1)
            burstMats[i].opacity = Math.sin(u * Math.PI) * 0.82
          }
        }
      } else if (trial.move === 'titan_roar' && age >= 0 && age < godzillaCombat.titan_roar.durationMs / 1000) {
        // Earth-shaking Titan Roar: head thrown skyward, jaw wide open -> FIRES ATOMIC LASER STRAIGHT UP INTO THE SKY + 3 sonic rings!
        const roarU = SMOOTH(0.25, 1.00, age) * (1 - SMOOTH(2.65, 3.55, age))
        const skyLaserU = SMOOTH(0.95, 1.22, age) * (1 - SMOOTH(2.55, 2.95, age))
        bodyPitch = -0.22 * roarU
        headPitch = -0.82 * roarU
        jawOpen = 0.08 + 0.76 * roarU
        armRZ = -0.42 * roarU
        armLZ = 0.42 * roarU
        atomicCharge = 0.18 + 1.45 * roarU
        tailYaw = Math.sin(age * 9.0) * 0.42 * roarU
        if (skyLaserU > 0.02) {
          mouthFlareOpacity = skyLaserU
          laserOpacity = skyLaserU
          laserSkyward = true
        }

        for (let w = 0; w < 3; w++) {
          const wAge = age - (1.02 + w * 0.42)
          if (wAge >= 0 && wAge < 1.35) {
            const u = clamp(wAge / 1.35, 0, 1)
            const rMesh = ringRefs.current[w]
            if (rMesh) {
              rMesh.visible = true
              rMesh.position.set(0, 0.05 + w * 0.005, GODZILLA_BASE_Z + 0.2)
              rMesh.scale.set(0.65 + u * 5.2, 0.65 + u * 5.2, 1)
              ringMats[w].color.set(w === 1 ? '#ff7242' : '#58e4ff')
              ringMats[w].opacity = (1 - u) * 0.78
            }
            if (w === 0 || w === 1) {
              pulsePower = Math.max(pulsePower, (1 - u) * 1.25)
              pulseRadius = 0.65 + u * 5.2
              pulseColorHex = '#ff6e3a'
            }
          }
        }
      }
    }

    // Compose hierarchical Godzilla GPU matrices (including articulated ARM_R / ARM_L & collapsing skyscrapers!)
    TMP_E.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
    TMP_Q.setFromEuler(TMP_E)
    TMP_S.set(bodyScale, bodyScale, bodyScale)
    mBody.compose(TMP_V.set(bossX, bossY, bossZ), TMP_Q, TMP_S)

    pivotRotationMatrix(GODZILLA_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
    mHead.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.JAW, jawOpen, 0, 0, mTmpLocal)
    mJaw.copy(mHead).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.LEG_R, legRPitch, 0, 0, mTmpLocal)
    mLegR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.LEG_L, legLPitch, 0, 0, mTmpLocal)
    mLegL.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.ARM_R, armRPitch, 0, armRZ, mTmpLocal)
    mArmR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.ARM_L, armLPitch, 0, armLZ, mTmpLocal)
    mArmL.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.TAIL, 0, tailYaw, 0, mTmpLocal)
    mTail.copy(mBody).multiply(mTmpLocal)

    // Collapsible flanking skyscrapers crumple downward ON TOP of the tabletop (scaleY shrinks cleanly from base!)
    pivotRotationMatrix(GODZILLA_PIVOTS.COLLAPSE_L, collapseLTilt * 0.35, 0, collapseLTilt, mCollapseL)
    mTmpLocal.makeScale(1 + collapseLDrop * 0.14, Math.max(0.24, 1 - collapseLDrop), 1 + collapseLDrop * 0.14)
    mCollapseL.multiply(mTmpLocal)
    mTmpLocal.makeTranslation(collapseLShake, 0, 0)
    mCollapseL.premultiply(mTmpLocal)
    pivotRotationMatrix(GODZILLA_PIVOTS.COLLAPSE_R, Math.abs(collapseRTilt) * 0.35, 0, collapseRTilt, mCollapseR)
    mTmpLocal.makeScale(1 + collapseRDrop * 0.14, Math.max(0.24, 1 - collapseRDrop), 1 + collapseRDrop * 0.14)
    mCollapseR.multiply(mTmpLocal)
    mTmpLocal.makeTranslation(collapseRShake, 0, 0)
    mCollapseR.premultiply(mTmpLocal)

    objs.groupMats[GODZILLA_GROUPS.BODY].copy(mBody)
    objs.groupMats[GODZILLA_GROUPS.DORSAL_SPINES].copy(mBody)
    objs.groupMats[GODZILLA_GROUPS.HEAD].copy(mHead)
    objs.groupMats[GODZILLA_GROUPS.JAW].copy(mJaw)
    objs.groupMats[GODZILLA_GROUPS.LEG_R].copy(mLegR)
    objs.groupMats[GODZILLA_GROUPS.LEG_L].copy(mLegL)
    objs.groupMats[GODZILLA_GROUPS.ARM_R].copy(mArmR)
    objs.groupMats[GODZILLA_GROUPS.ARM_L].copy(mArmL)
    objs.groupMats[GODZILLA_GROUPS.TAIL].copy(mTail)
    objs.groupMats[GODZILLA_GROUPS.COLLAPSE_L].copy(mCollapseL)
    objs.groupMats[GODZILLA_GROUPS.COLLAPSE_R].copy(mCollapseR)

    if (bossProxyRef.current) {
      bossProxyRef.current.visible = bodyScale > 0.05 && (deathAge < 0 || deathAge < 2.55)
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
      bossProxyRef.current.scale.setScalar(bodyScale)
    }

    // Rippling 3D Cracked-Asphalt Wave (`asfalttiaalto`) expanding outward from Godzilla's stomping foot!
    const aMesh = asphaltInstRef.current
    if (aMesh) {
      const showWave = asphaltWaveU >= 0 && asphaltWaveU < 0.98
      aMesh.visible = showWave
      if (showWave) {
        const waveRadius = 0.55 + asphaltWaveU * 4.35
        const fadeEnv = Math.sin(asphaltWaveU * Math.PI)
        for (let i = 0; i < ASPHALT_WAVE_COUNT; i++) {
          const s = asphaltSeeds[i]
          const r = waveRadius + s.radialOff
          const wx = -0.36 + Math.cos(s.angle) * r
          const wz = asphaltCenterZ + Math.sin(s.angle) * r
          if (!insideCityOval(wx, wz, 0.96)) {
            TMP_MAT.makeScale(0, 0, 0)
            aMesh.setMatrixAt(i, TMP_MAT)
            continue
          }
          const crestY = cityFloorHeight(wx, wz) + 0.05 + fadeEnv * 0.42 * s.tiltScale
          TMP_E.set(fadeEnv * 0.72 * s.tiltScale, -s.angle + Math.PI * 0.5, Math.sin(s.angle * 3) * 0.25, 'YXZ')
          TMP_Q.setFromEuler(TMP_E)
          const sc = s.size * (0.45 + 0.75 * fadeEnv)
          TMP_S.set(sc, sc * (0.8 + fadeEnv * 0.9), sc)
          TMP_MAT.compose(TMP_POS.set(wx, crestY, wz), TMP_Q, TMP_S)
          aMesh.setMatrixAt(i, TMP_MAT)
        }
        aMesh.instanceMatrix.needsUpdate = true
      }
    }

    // Position 3D Atomic Breath Laser Beam right from Godzilla's open mouth (both sweeping target & skyward mouth-axis roar!)
    TMP_MOUTH.set(...GODZILLA_PIVOTS.MOUTH_LOCAL).applyMatrix4(mHead)
    if (laserSkyward) {
      // Shoot straight along Godzilla's tilted open-jaw axis into the sky!
      TMP_DIR.set(0, 0.16, 1).transformDirection(mHead).normalize()
      laserTargetPos = [
        TMP_MOUTH.x + TMP_DIR.x * 10.5,
        TMP_MOUTH.y + Math.max(0.65, TMP_DIR.y) * 10.5,
        TMP_MOUTH.z + TMP_DIR.z * 10.5,
      ]
    }
    if (mouthFlareRef.current) {
      mouthFlareRef.current.visible = mouthFlareOpacity > 0.02
      if (mouthFlareRef.current.visible) {
        mouthFlareRef.current.position.copy(TMP_MOUTH)
        const s = 0.65 + mouthFlareOpacity * 0.72 + Math.sin(t * 28) * 0.10
        mouthFlareRef.current.scale.set(s, s, 1)
        mouthFlareMat.opacity = mouthFlareOpacity
      }
    }
    const showLaser = laserOpacity > 0.02
    if (laserCoreRef.current && laserHaloRef.current && impactFlareRef.current) {
      laserCoreRef.current.visible = showLaser
      laserHaloRef.current.visible = showLaser
      impactFlareRef.current.visible = showLaser && laserTargetPos[1] < 4.0
      if (showLaser) {
        TMP_TARGET.set(laserTargetPos[0], laserTargetPos[1], laserTargetPos[2])
        TMP_DIR.subVectors(TMP_TARGET, TMP_MOUTH)
        const dist = Math.max(0.2, TMP_DIR.length())
        const pulse = 0.92 + 0.16 * Math.sin(t * 36)
        laserCoreRef.current.position.lerpVectors(TMP_MOUTH, TMP_TARGET, 0.5)
        laserHaloRef.current.position.copy(laserCoreRef.current.position)
        TMP_DIR.normalize()
        laserCoreRef.current.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR)
        laserHaloRef.current.quaternion.copy(laserCoreRef.current.quaternion)
        laserCoreRef.current.scale.set(pulse, dist, pulse)
        laserHaloRef.current.scale.set(pulse * 1.15, dist, pulse * 1.15)
        laserCoreMat.opacity = laserOpacity * 0.96
        laserHaloMat.opacity = laserOpacity * 0.62

        impactFlareRef.current.position.copy(TMP_TARGET)
        const iS = 1.15 + 0.35 * Math.sin(t * 24)
        impactFlareRef.current.scale.set(iS, iS, 1)
        impactFlareMat.opacity = laserOpacity * 0.92
      }
    }

    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uAtomicCharge.value = atomicCharge
      part.mat.uniforms.uSubmergeY.value = submergeY
      part.mat.uniforms.uPulseCenter.value.set(bossX, 0.1, deathAge >= 0 ? pulseCenterZ : bossZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
      part.mat.uniforms.uPulseColor.value.set(pulseColorHex)
    }

    // Ground raindrop splashes across wet cracked asphalt
    for (let i = 0; i < rainSeeds.length; i++) {
      const ring = rainRingRefs.current[i]
      const drop = rainDropRefs.current[i]
      if (!ring || !drop) continue
      if (!rain || reducedMotion) {
        ring.visible = false
        drop.visible = false
        continue
      }
      const seed = rainSeeds[i]
      const u = (seed.phase + t * seed.rate) % 1.0
      ring.visible = true
      const rad = 0.02 + u * seed.maxRad
      ring.scale.set(rad, rad, 1)
      rainRingMats[i].opacity = Math.sin(u * Math.PI) * 0.65
      const hopU = clamp(u / 0.52, 0, 1)
      drop.visible = hopU < 0.98
      drop.position.set(seed.x, seed.y + Math.sin(hopU * Math.PI) * 0.13, seed.z)
      rainDropMats[i].opacity = (1 - hopU) * 0.78
    }
  })

  return (
    <group name="Godzilla Kaiju Areena">
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>
      <primitive object={objs.soft.mesh} />

      <mesh geometry={shadowGeo} receiveShadow renderOrder={2}>
        <shadowMaterial transparent opacity={0.36} depthWrite={false} />
      </mesh>

      {/* Skyscraper & center torch shadow proxies */}
      {CITY_BUILDINGS.map((b, idx) => (
        <mesh key={idx} position={b.pos} rotation={[0, b.yaw, 0]} castShadow>
          <boxGeometry args={b.size} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
      {CITY_LIGHT_POSITIONS.map((pos, idx) => (
        <mesh key={`gtorch-${idx}`} position={[pos[0], pos[1] * 0.5, pos[2]]} castShadow>
          <boxGeometry args={[0.22, pos[1], 0.22]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}

      {/* Multi-part articulated Godzilla kaiju shadow proxy (torso, head, legs, arms, tail) */}
      <group ref={bossProxyRef} position={[0, cityFloorHeight(0, GODZILLA_BASE_Z), GODZILLA_BASE_Z]}>
        <mesh position={[0, 1.45, 0.08]} castShadow>
          <boxGeometry args={[1.04, 1.42, 0.72]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, 2.45, 0.44]} castShadow>
          <boxGeometry args={[0.38, 0.36, 0.62]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[-0.46, 0.54, 0.14]} castShadow>
          <boxGeometry args={[0.42, 1.08, 0.52]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[0.46, 0.54, 0.14]} castShadow>
          <boxGeometry args={[0.42, 1.08, 0.52]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[-0.78, 1.52, 0.34]} castShadow>
          <boxGeometry args={[0.46, 0.56, 0.48]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[0.78, 1.52, 0.34]} castShadow>
          <boxGeometry args={[0.46, 0.56, 0.48]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.58, -1.18]} castShadow>
          <boxGeometry args={[0.46, 0.58, 1.65]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>

      {/* Center torch warm fire point lights */}
      <pointLight position={CITY_LIGHT_POSITIONS[0]} color="#ff6a28" intensity={0.62} distance={4.2} decay={2} />
      <pointLight position={CITY_LIGHT_POSITIONS[1]} color="#ff6a28" intensity={0.62} distance={4.2} decay={2} />

      {/* Hurled 3D skyscraper concrete chunk (with lit/shattered windows!) */}
      <mesh ref={chunkRef} geometry={buildingChunkGeo} material={chunkMat} castShadow visible={false} renderOrder={11} />

      {/* Rippling 3D Cracked-Asphalt Wave (`asfalttiaalto`) on Kaiju Stomp */}
      <instancedMesh ref={asphaltInstRef} args={[asphaltGeo, asphaltMat, ASPHALT_WAVE_COUNT]} visible={false} frustumCulled={false} renderOrder={8} />

      {/* Colossal 2-layer 3D Atomic Breath Laser Beam + Mouth & Impact Flares */}
      <mesh ref={laserCoreRef} geometry={laserCoreGeo} material={laserCoreMat} visible={false} renderOrder={11} />
      <mesh ref={laserHaloRef} geometry={laserHaloGeo} material={laserHaloMat} visible={false} renderOrder={10} />
      <sprite ref={mouthFlareRef} material={mouthFlareMat} visible={false} renderOrder={12} />
      <sprite ref={impactFlareRef} material={impactFlareMat} visible={false} renderOrder={12} />

      {/* 3 concentric sonic roar / kaiju stomp shockwave rings */}
      {ringMats.map((mat, idx) => (
        <mesh
          key={`gring-${idx}`}
          ref={(el) => { ringRefs.current[idx] = el }}
          geometry={ringGeo}
          material={mat}
          position={[0, 0.05 + idx * 0.005, GODZILLA_BASE_Z + 0.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          renderOrder={8}
        />
      ))}

      {/* Concrete rubble & collapsing building dust bursts */}
      {burstMats.map((mat, idx) => (
        <sprite key={`gdust-${idx}`} ref={(el) => { burstRefs.current[idx] = el }} material={mat} visible={false} renderOrder={9} />
      ))}

      {/* Ground raindrop splashes across wet cracked asphalt */}
      {rainSeeds.map((seed, idx) => (
        <group key={`grain-${idx}`}>
          <mesh ref={(el) => { rainRingRefs.current[idx] = el }} geometry={splashRingGeo} material={rainRingMats[idx]} position={[seed.x, seed.y, seed.z]} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={7} />
          <mesh ref={(el) => { rainDropRefs.current[idx] = el }} geometry={splashDropGeo} material={rainDropMats[idx]} position={[seed.x, seed.y, seed.z]} visible={false} renderOrder={8} />
        </group>
      ))}
    </group>
  )
}
