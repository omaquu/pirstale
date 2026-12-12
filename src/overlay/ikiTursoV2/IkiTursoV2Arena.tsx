// Iki-Turso V2 (Nordic Stormy Sea & Lighthouse) Raid Arena & Articulated Sea-Dragon Boss Controller
// - Splits stormy Nordic sea, smooth round-splat stone seawall, back-left Lighthouse & sculpted Sea-Dragon Iki-Turso
//   into modern razor-sharp ArenaArtLayer passes (kind="table" renderOrder={1}, kind="boss" renderOrder={4})
// - Runs at useFrame(..., -2) priority BEFORE ArenaArtLayer (0) for zero-lag articulated pose & shader updates!
// - Rotating volumetric amber Lighthouse beacon beam + 2 bobbing outer-edge lantern buoys (cfg.beacon / cfg.buoyLights / cfg.streetLights)
// - Complete castShadow proxy meshes (Iki-Turso body/neck/head/tail, lighthouse, skerry rock & bobbing buoys)
//   + contoured shadow receiver at seaSurfaceHeight + 0.082 (renderOrder={3}, polygonOffset, opacity={0.62})
// - Reuses Iki-Turso's 5 official moves (`IkiTrial`: intro, attack, bite, sweep, dive) + churning whirlpool death + rain splashes!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PointLight,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { ikiTursoCombat } from '../../cards/ikiTursoCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { type IkiTrial } from '../ikiTurso/rig'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  BUOY_BASE_POSITIONS,
  BUOY_LIGHT_POSITIONS,
  getIkiV2DioramaCloud,
  IKI_V2_BASE_Z,
  IKI_V2_GROUPS,
  IKI_V2_PIVOTS,
  insideSeaOval,
  LIGHTHOUSE_LANTERN_POS,
  LIGHTHOUSE_POS,
  seaSurfaceHeight,
  SKERRY_ROCK_POS,
  TABLE_RX,
  TABLE_RZ,
} from './ikiV2SceneData'
import { createIkiV2CloudObjects } from './ikiV2SplatMaterial'

export { IKI_V2_BASE_Z } from './ikiV2SceneData'
export {
  ikiV2ChestPos,
  ikiV2ChestTiming,
  ikiV2LootOrigin,
  IkiTursoV2TreasureDrop,
} from './IkiTursoV2TreasureDrop'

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

function makeBeaconConeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 256)
  // Top of cylinder/cone = lantern origin (bright warm amber) -> fades softly to outer tip
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0.0, 'rgba(255, 226, 130, 0.85)')
  g.addColorStop(0.22, 'rgba(255, 186, 72, 0.48)')
  g.addColorStop(0.65, 'rgba(255, 148, 42, 0.16)')
  g.addColorStop(1.0, 'rgba(255, 120, 24, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 256)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeWhirlpoolTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)
  ctx.save()
  ctx.translate(128, 128)
  for (let arm = 0; arm < 5; arm++) {
    ctx.save()
    ctx.rotate((arm / 5) * Math.PI * 2)
    ctx.beginPath()
    for (let i = 0; i <= 48; i++) {
      const u = i / 48
      const ang = u * Math.PI * 2.1
      const rad = 14 + u * 106
      const px = Math.cos(ang) * rad
      const py = Math.sin(ang) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.78)'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildContouredSeaShadowGeo() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []
  positions.push(0, seaSurfaceHeight(0, 0) + 0.082, 0)
  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, seaSurfaceHeight(x, z) + 0.082, z)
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
const TMP_MID = new Vector3()
const TMP_DIR = new Vector3()
const UP_VEC = new Vector3(0, 1, 0)

function pivotRotationMatrix(
  pivot: readonly [number, number, number],
  rx: number,
  ry: number,
  rz: number,
  out: Matrix4,
) {
  TMP_P1.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_E.set(rx, ry, rz, 'YXZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

function pivotBobMatrix(
  pivot: readonly [number, number, number],
  dy: number,
  rx: number,
  rz: number,
  out: Matrix4,
) {
  TMP_P1.makeTranslation(pivot[0], pivot[1] + dy, pivot[2])
  TMP_E.set(rx, 0, rz, 'XYZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

export default function IkiTursoV2Arena({
  slots,
  trial,
  hitAt = -Infinity,
  defeatedAt,
  rain = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: IkiTrial
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getIkiV2DioramaCloud(), [])
  const objs = useMemo(() => createIkiV2CloudObjects(cloud), [cloud])

  const shadowOnlyMat = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  const shadowGeo = useMemo(() => buildContouredSeaShadowGeo(), [])

  // Articulated shadow proxy refs (Iki-Turso + bobbing buoys)
  const bossProxyRef = useRef<Group>(null)
  const neckProxyRef = useRef<Group>(null)
  const headProxyRef = useRef<Group>(null)
  const tailProxyRef = useRef<Group>(null)
  const buoyLProxyRef = useRef<Group>(null)
  const buoyRProxyRef = useRef<Group>(null)

  // Lighthouse volumetric rotating beacon refs & lights
  const beaconGroupRef = useRef<Group>(null)
  const beaconLightRef = useRef<PointLight>(null)
  const buoyLightLRef = useRef<PointLight>(null)
  const buoyLightRRef = useRef<PointLight>(null)

  const beaconTex = useMemo(() => makeBeaconConeTexture(), [])
  const foamTex = useMemo(
    () => makeSoftCircleTexture('rgba(242, 252, 255, 0.96)', 'rgba(130, 224, 248, 0.68)', 'rgba(20, 88, 120, 0.0)'),
    [],
  )
  const cyanGlowTex = useMemo(
    () => makeSoftCircleTexture('rgba(235, 255, 255, 0.98)', 'rgba(72, 232, 255, 0.72)', 'rgba(16, 120, 180, 0.0)'),
    [],
  )
  const whirlpoolTex = useMemo(() => makeWhirlpoolTexture(), [])

  const beaconConeGeo = useMemo(() => {
    const g = new ConeGeometry(0.95, 5.8, 22, 1, true)
    // Shift tip to origin (0,0,0) and extend along +Z
    g.translate(0, -2.9, 0)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const beaconInnerGeo = useMemo(() => {
    const g = new ConeGeometry(0.42, 5.2, 16, 1, true)
    g.translate(0, -2.6, 0)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const beaconOuterMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: beaconTex,
        color: '#ffb442',
        transparent: true,
        opacity: 0.24,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [beaconTex],
  )
  const beaconInnerMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: beaconTex,
        color: '#ffe28a',
        transparent: true,
        opacity: 0.34,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [beaconTex],
  )

  // High-pressure 3D Water-Jet Beam (`attack` move)
  const jetCoreGeo = useMemo(() => new CylinderGeometry(0.085, 0.145, 1.0, 14, 1, true), [])
  const jetHaloGeo = useMemo(() => new CylinderGeometry(0.18, 0.34, 1.0, 16, 1, true), [])
  const jetCoreRef = useRef<Mesh>(null)
  const jetHaloRef = useRef<Mesh>(null)
  const jetCoreMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#e8feff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )
  const jetHaloMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#3ce6ff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )
  const mouthFlareRef = useRef<Sprite>(null)
  const impactFlareRef = useRef<Sprite>(null)
  const mouthFlareMat = useMemo(
    () =>
      new SpriteMaterial({
        map: cyanGlowTex,
        color: '#8ef8ff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [cyanGlowTex],
  )
  const impactFlareMat = useMemo(
    () =>
      new SpriteMaterial({
        map: foamTex,
        color: '#c8fbff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [foamTex],
  )

  // 3 Concentric expanding tidal / foam shockwave rings (intro boil, dive tsunami, bite/jet splash!)
  const ringGeo = useMemo(() => new RingGeometry(0.72, 1.0, 48), [])
  const ringRefs = useRef<(Mesh | null)[]>([])
  const ringMats = useMemo(
    () =>
      Array.from(
        { length: 3 },
        (_, i) =>
          new MeshBasicMaterial({
            color: i === 0 ? '#e6fcff' : '#64ebff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
            side: DoubleSide,
          }),
      ),
    [],
  )

  // Spinning white sea-foam whirlpool vortex for defeated sink / submerged dive churn
  const whirlpoolGeo = useMemo(() => new RingGeometry(0.18, 1.0, 40), [])
  const whirlpoolRef = useRef<Mesh>(null)
  const whirlpoolMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: whirlpoolTex,
        color: '#d8f8ff',
        transparent: true,
        opacity: 0,
        blending: NormalBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [whirlpoolTex],
  )

  // 20 Sea-Spray & Foam Plume sprites (reused for intro eruption, tail sweep wall, dive breach geyser, bite wake & water-jet splash!)
  const sprayRefs = useRef<(Sprite | null)[]>([])
  const spraySeeds = useMemo(() => {
    const r = seeded(1779)
    return Array.from({ length: 20 }, (_, i) => ({
      frac: i / 19,
      angle: r() * Math.PI * 2,
      radius: 0.42 + r() * 1.15,
      scale: 0.46 + r() * 0.56,
      rise: 0.65 + r() * 0.95,
      phase: r() * Math.PI * 2,
    }))
  }, [])
  const sprayMats = useMemo(
    () =>
      spraySeeds.map(
        (_, i) =>
          new SpriteMaterial({
            map: foamTex,
            color: i % 3 === 0 ? '#b6f4ff' : '#eefcff',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [foamTex, spraySeeds],
  )

  // Rain puddle splash rings & hopping droplets across the stormy Nordic sea surface (`rain === true`)
  const splashRingGeo = useMemo(() => new RingGeometry(0.55, 1.0, 18), [])
  const splashDropGeo = useMemo(() => new SphereGeometry(0.024, 6, 6), [])
  const rainRingRefs = useRef<(Mesh | null)[]>([])
  const rainDropRefs = useRef<(Mesh | null)[]>([])
  const rainSeeds = useMemo(() => {
    const r = seeded(7712)
    const list: { x: number; z: number; y: number; phase: number; rate: number; maxRad: number }[] = []
    let tries = 0
    while (list.length < 28 && tries < 280) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.88
      const z = (r() * 2 - 1) * TABLE_RZ * 0.88
      if (!insideSeaOval(x, z, 0.90)) continue
      if (Math.hypot(x - LIGHTHOUSE_POS[0], z - LIGHTHOUSE_POS[2]) < 1.15) continue
      if (Math.hypot(x - SKERRY_ROCK_POS[0], z - SKERRY_ROCK_POS[2]) < 0.92) continue
      list.push({
        x,
        z,
        y: seaSurfaceHeight(x, z) + 0.048,
        phase: r(),
        rate: 1.35 + r() * 1.15,
        maxRad: 0.11 + r() * 0.10,
      })
    }
    return list
  }, [])
  const rainRingMats = useMemo(
    () =>
      rainSeeds.map(
        () => new MeshBasicMaterial({ color: '#b4ecff', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }),
      ),
    [rainSeeds],
  )
  const rainDropMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#e6faff', transparent: true, opacity: 0, depthWrite: false })),
    [rainSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      shadowOnlyMat.dispose()
      shadowGeo.dispose()
      beaconTex.dispose()
      foamTex.dispose()
      cyanGlowTex.dispose()
      whirlpoolTex.dispose()
      beaconConeGeo.dispose()
      beaconInnerGeo.dispose()
      beaconOuterMat.dispose()
      beaconInnerMat.dispose()
      jetCoreGeo.dispose()
      jetHaloGeo.dispose()
      jetCoreMat.dispose()
      jetHaloMat.dispose()
      mouthFlareMat.dispose()
      impactFlareMat.dispose()
      ringGeo.dispose()
      for (const m of ringMats) m.dispose()
      whirlpoolGeo.dispose()
      whirlpoolMat.dispose()
      for (const m of sprayMats) m.dispose()
      splashRingGeo.dispose()
      splashDropGeo.dispose()
      for (const m of rainRingMats) m.dispose()
      for (const m of rainDropMats) m.dispose()
    }
  }, [
    objs, shadowOnlyMat, shadowGeo, beaconTex, foamTex, cyanGlowTex, whirlpoolTex, beaconConeGeo, beaconInnerGeo,
    beaconOuterMat, beaconInnerMat, jetCoreGeo, jetHaloGeo, jetCoreMat, jetHaloMat, mouthFlareMat, impactFlareMat,
    ringGeo, ringMats, whirlpoolGeo, whirlpoolMat, sprayMats, splashRingGeo, splashDropGeo, rainRingMats, rainDropMats,
  ])

  const mBody = useMemo(() => new Matrix4(), [])
  const mNeck = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mJaw = useMemo(() => new Matrix4(), [])
  const mTail = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])

  // Priority -2: updates articulated GPU matrices, waves, beacon & VFX strictly BEFORE ArenaArtLayer (0)!
  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const now = performance.now()
    const cfg = getDevRenderSettings()

    const shapeMode = SHAPE_INDEX[cfg.splatShape] ?? 0
    const beaconLevel = clamp(cfg.beacon, 0, 2)
    const buoyLevel = clamp(cfg.buoyLights * cfg.streetLights, 0, 2)
    const beaconBearing = reducedMotion ? 0.72 : 0.72 + t * 0.44

    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const keyX = Math.cos(el) * Math.sin(az)
    const keyY = Math.sin(el)
    const keyZ = Math.cos(el) * Math.cos(az)

    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uShapeMode.value = shapeMode
      part.mat.uniforms.uTime.value = reducedMotion ? 0 : t
      part.mat.uniforms.uBeacon.value = beaconLevel
      part.mat.uniforms.uBuoyLight.value = buoyLevel
      part.mat.uniforms.uBeaconBearing.value = beaconBearing
      part.mat.uniforms.uKeyDir.value.set(keyX, keyY, keyZ).normalize()
      part.mat.uniforms.uLightLevels.value.set(cfg.keyIntensity, cfg.ambientFill, cfg.rimIntensity)
      part.mat.uniforms.uLocalColor.value[0].set('#ff922c').multiplyScalar(1.35 * buoyLevel)
      part.mat.uniforms.uLocalColor.value[1].set('#ff922c').multiplyScalar(1.35 * buoyLevel)
      part.mat.uniforms.uLocalColor.value[2].set('#ffb44c').multiplyScalar(1.65 * beaconLevel)
    }
    objs.soft.mat.uniforms.uTime.value = reducedMotion ? 0 : t
    objs.soft.mat.uniforms.uBeacon.value = beaconLevel
    objs.soft.mat.uniforms.uBuoyLight.value = buoyLevel

    objs.groupMats[IKI_V2_GROUPS.STATIC].identity()
    objs.groupMats[IKI_V2_GROUPS.SEA_SURFACE].identity()
    objs.groupMats[IKI_V2_GROUPS.LIGHTHOUSE_LANTERN].identity()
    objs.groupMats[IKI_V2_GROUPS.SHORE_ROCKS].identity()

    // Rotate volumetric amber Lighthouse beacon cones & sync point lights
    if (beaconGroupRef.current) {
      beaconGroupRef.current.visible = beaconLevel > 0.01
      beaconGroupRef.current.rotation.y = -beaconBearing + Math.PI * 0.5
    }
    const beaconPulse = reducedMotion ? 1.0 : 0.92 + 0.08 * Math.sin(t * 5.2)
    beaconOuterMat.opacity = 0.24 * beaconLevel * beaconPulse
    beaconInnerMat.opacity = 0.34 * beaconLevel * beaconPulse
    if (beaconLightRef.current) beaconLightRef.current.intensity = 1.45 * beaconLevel * (0.4 + 0.6 * cfg.streetLights)
    if (buoyLightLRef.current) buoyLightLRef.current.intensity = 0.78 * buoyLevel
    if (buoyLightRRef.current) buoyLightRRef.current.intensity = 0.78 * buoyLevel

    // Gentle ocean bobbing & rocking for both outer-edge floating lantern buoys (and their shadow proxies!)
    const bLBob = reducedMotion ? 0 : Math.sin(t * 1.9 + 0.3) * 0.032
    const bLRx = reducedMotion ? 0 : Math.sin(t * 1.5 + 0.6) * 0.095
    const bLRz = reducedMotion ? 0 : Math.cos(t * 1.3 + 0.2) * 0.085
    pivotBobMatrix(BUOY_BASE_POSITIONS[0], bLBob, bLRx, bLRz, objs.groupMats[IKI_V2_GROUPS.BUOY_L])
    if (buoyLProxyRef.current) {
      buoyLProxyRef.current.position.set(BUOY_BASE_POSITIONS[0][0], bLBob, BUOY_BASE_POSITIONS[0][2])
      buoyLProxyRef.current.rotation.set(bLRx, 0, bLRz, 'XYZ')
    }

    const bRBob = reducedMotion ? 0 : Math.sin(t * 1.9 + 2.4) * 0.032
    const bRRx = reducedMotion ? 0 : Math.sin(t * 1.5 + 2.1) * 0.095
    const bRRz = reducedMotion ? 0 : Math.cos(t * 1.3 + 1.8) * 0.085
    pivotBobMatrix(BUOY_BASE_POSITIONS[1], bRBob, bRRx, bRRz, objs.groupMats[IKI_V2_GROUPS.BUOY_R])
    if (buoyRProxyRef.current) {
      buoyRProxyRef.current.position.set(BUOY_BASE_POSITIONS[1][0], bRBob, BUOY_BASE_POSITIONS[1][2])
      buoyRProxyRef.current.rotation.set(bRRx, 0, bRRz, 'XYZ')
    }

    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Default menacing Nordic sea-dragon coiled stance in stormy ocean
    const seaY = seaSurfaceHeight(0, IKI_V2_BASE_Z)
    let bossX = 0
    let bossY = seaY + (reducedMotion ? 0 : Math.sin(t * 1.65) * 0.055)
    let bossZ = IKI_V2_BASE_Z
    let bodyPitch = reducedMotion ? 0 : Math.sin(t * 1.25) * 0.04
    let bodyYaw = reducedMotion ? 0 : Math.sin(t * 0.72) * 0.08
    let bodyRoll = reducedMotion ? 0 : Math.cos(t * 0.92) * 0.04
    let bodyScale = 1.0

    let neckPitch = reducedMotion ? 0 : Math.sin(t * 1.45 - 0.6) * 0.06
    let neckYaw = reducedMotion ? 0 : Math.sin(t * 0.88 - 0.5) * 0.11
    let neckRoll = reducedMotion ? 0 : Math.cos(t * 1.05) * 0.05

    let headPitch = reducedMotion ? 0.04 : 0.04 + Math.sin(t * 1.55 - 1.1) * 0.05
    let headYaw = reducedMotion ? 0 : Math.sin(t * 0.95 - 0.9) * 0.10
    let jawOpen = reducedMotion ? 0.08 : 0.08 + 0.05 * Math.sin(t * 1.9)

    let tailPitch = reducedMotion ? 0 : Math.sin(t * 1.35) * 0.05
    let tailYaw = reducedMotion ? 0 : Math.sin(t * 1.25) * 0.24
    let tailRoll = 0

    let waterCharge = reducedMotion ? 0.12 : 0.14 + 0.06 * Math.sin(t * 2.4)
    let submergeY = seaY - 0.14 // clips submerged lower base cleanly below ocean surface

    let pulseCenterX = 0
    let pulseCenterZ = IKI_V2_BASE_Z
    let pulseRadius = 0
    let pulsePower = 0

    let waveCenterX = 0
    let waveCenterZ = IKI_V2_BASE_Z
    let waveRadius = 0
    let waveAmp = 0

    let whirlpoolOpacity = 0
    let whirlpoolScale = 1.0
    let whirlpoolX = 0
    let whirlpoolZ = IKI_V2_BASE_Z

    let jetOpacity = 0
    let jetImpactPos: [number, number, number] | null = null
    let mouthFlareOpacity = 0
    let impactFlareOpacity = 0

    // Spray mode selector: 'none' | 'erupt' | 'sweep' | 'splash' | 'whirlpool'
    let sprayMode: 'none' | 'erupt' | 'sweep' | 'splash' | 'whirlpool' = 'none'
    let sprayStrength = 0
    let sprayProgress = 0
    let sprayOriginX = 0
    let sprayOriginZ = IKI_V2_BASE_Z

    // Ring VFX defaults
    for (let i = 0; i < ringMats.length; i++) {
      if (ringRefs.current[i]) ringRefs.current[i]!.visible = false
      ringMats[i].opacity = 0
    }

    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.56, 2.2]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.56, slot.position[2]]
    }

    const setRing = (idx: number, x: number, z: number, radius: number, opacity: number) => {
      const m = ringRefs.current[idx]
      if (!m) return
      m.visible = opacity > 0.01
      if (!m.visible) return
      m.position.set(x, seaSurfaceHeight(x, z) + 0.056 + idx * 0.006, z)
      m.scale.set(radius, radius, 1)
      ringMats[idx].opacity = opacity
    }

    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    if (deathAge >= 0) {
      if (reducedMotion) {
        bossY = seaY - 3.0
        bodyScale = 0.0001
        whirlpoolOpacity = 0.62
        whirlpoolScale = 1.65
      } else {
        // Thrash dramatically side-to-side, then sink down into a churning whirlpool of white sea foam!
        const thrashU = SMOOTH(0.0, 0.45, deathAge) * (1 - SMOOTH(1.45, 2.35, deathAge))
        const sinkU = SMOOTH(0.65, 2.55, deathAge)
        bossY = seaY + 0.14 * thrashU - sinkU * 2.95
        bodyYaw = Math.sin(deathAge * 9.5) * 0.52 * thrashU + sinkU * 1.45
        bodyPitch = -0.18 * thrashU + sinkU * 0.36
        bodyRoll = Math.cos(deathAge * 8.2) * 0.28 * thrashU
        neckYaw = Math.sin(deathAge * 11.5) * 0.65 * thrashU
        neckPitch = -0.25 * thrashU + sinkU * 0.35
        headPitch = -0.32 * thrashU
        jawOpen = 0.55 * thrashU + 0.12
        tailYaw = Math.cos(deathAge * 10.5) * 0.95 * thrashU
        waterCharge = (1 - sinkU) * (0.45 + 0.35 * Math.abs(Math.sin(deathAge * 16.0)))
        submergeY = seaY + 0.01
        if (sinkU >= 0.995) bodyScale = 0.0001

        whirlpoolOpacity = SMOOTH(0.15, 0.95, deathAge) * (1 - SMOOTH(3.2, 5.4, deathAge) * 0.55) * 0.88
        whirlpoolScale = 0.75 + SMOOTH(0.15, 2.4, deathAge) * 1.35
        waveAmp = Math.sin(clamp(deathAge / 2.9, 0, 1) * Math.PI) * 0.95
        waveRadius = 0.55 + clamp(deathAge / 2.9, 0, 1) * 3.8
        pulsePower = waveAmp * 0.85
        pulseRadius = waveRadius

        if (deathAge < 2.85) {
          sprayMode = 'whirlpool'
          sprayStrength = Math.sin(clamp(deathAge / 2.85, 0, 1) * Math.PI) * 0.95
          sprayProgress = deathAge
          setRing(0, 0, IKI_V2_BASE_Z, 0.6 + deathAge * 0.95, sprayStrength * 0.72)
          setRing(1, 0, IKI_V2_BASE_Z, 0.35 + ((deathAge * 0.85) % 1.4) * 1.15, sprayStrength * 0.58)
        }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000

      if (trial.move === 'intro' && age >= 0 && age < 6.2) {
        // Sea boils with foam rings -> Iki-Turso erupts up coil-by-coil -> roars toward the heroes!
        const boilU = SMOOTH(0.0, 0.65, age) * (1 - SMOOTH(3.8, 5.6, age))
        const riseU = SMOOTH(0.55, 2.85, age)
        const coilU = SMOOTH(1.20, 3.20, age)
        const roarU = SMOOTH(2.85, 3.45, age) * (1 - SMOOTH(4.35, 5.45, age))

        bossY = seaY - 2.65 * (1 - riseU) + 0.16 * roarU + Math.sin(age * 2.6) * 0.04 * riseU
        bodyYaw = -0.85 * (1 - coilU) + Math.sin(age * 3.5) * 0.08 * roarU
        bodyPitch = 0.24 * (1 - riseU) - 0.14 * roarU
        neckPitch = 0.42 * (1 - coilU) - 0.26 * roarU
        neckYaw = 0.45 * (1 - coilU)
        headPitch = 0.28 * (1 - coilU) - 0.34 * roarU
        jawOpen = 0.08 + 0.68 * roarU
        tailYaw = -1.15 * (1 - coilU) + Math.sin(age * 4.2) * 0.28 * riseU
        waterCharge = 0.18 + 1.25 * roarU
        submergeY = seaY + 0.02

        whirlpoolOpacity = boilU * 0.74
        whirlpoolScale = 0.65 + SMOOTH(0.0, 2.2, age) * 1.15

        const ringU = clamp(age / 3.4, 0, 1)
        setRing(0, 0, IKI_V2_BASE_Z, 0.55 + ringU * 2.85, Math.sin(ringU * Math.PI) * 0.85)
        if (age > 2.85) {
          const roarWaveU = clamp((age - 2.85) / 2.2, 0, 1)
          setRing(1, 0, IKI_V2_BASE_Z, 0.65 + roarWaveU * 3.85, (1 - roarWaveU) * 0.88)
          waveAmp = (1 - roarWaveU) * 0.95
          waveRadius = 0.55 + roarWaveU * 4.4
          pulsePower = (1 - roarWaveU) * 1.1
          pulseRadius = waveRadius
        } else {
          waveAmp = boilU * 0.55
          waveRadius = 0.6 + ringU * 2.2
        }

        if (age < 4.1) {
          sprayMode = 'erupt'
          sprayStrength = SMOOTH(0.25, 0.9, age) * (1 - SMOOTH(2.9, 4.1, age))
          sprayProgress = age
        }
        mouthFlareOpacity = roarU * 0.72
      } else if (trial.move === 'attack' && age >= 0 && age < ikiTursoCombat.attack.duration / 1000) {
        // Water Jet (`Vesihyökkäys`): impact at 1.48s! Head rears back glowing cyan-white & fires 3D pressurized water jet!
        const targetPos = getSlotPos(trial.targetIndex ?? Math.floor(slots.length / 2))
        const aimYaw = clamp(Math.atan2(targetPos[0], targetPos[2] - IKI_V2_BASE_Z), -0.82, 0.82)

        const chargeU = SMOOTH(0.05, 0.92, age) * (1 - SMOOTH(2.35, 3.25, age))
        const rearBack = SMOOTH(0.08, 0.85, age) * (1 - SMOOTH(0.98, 1.32, age))
        const fireU = SMOOTH(1.02, 1.24, age) * (1 - SMOOTH(2.22, 2.68, age))

        bodyYaw = aimYaw * 0.42 * chargeU
        neckYaw = aimYaw * 0.48 * chargeU
        headYaw = aimYaw * 0.18 * chargeU
        bodyPitch = -0.14 * rearBack + 0.10 * fireU
        neckPitch = -0.32 * rearBack + 0.16 * fireU
        headPitch = -0.22 * rearBack + 0.18 * fireU
        jawOpen = 0.10 + 0.62 * Math.max(rearBack * 0.75, fireU)
        tailYaw = Math.sin(age * 5.2) * 0.34 * chargeU

        waterCharge = 0.20 + 1.35 * Math.max(chargeU, fireU)
        jetOpacity = fireU
        jetImpactPos = targetPos
        mouthFlareOpacity = Math.max(chargeU * 0.62, fireU * 0.98)
        impactFlareOpacity = SMOOTH(1.22, 1.48, age) * (1 - SMOOTH(2.15, 2.65, age))

        if (impactFlareOpacity > 0.02) {
          const splU = clamp((age - 1.22) / 1.35, 0, 1)
          setRing(0, targetPos[0], targetPos[2], 0.35 + splU * 1.45, impactFlareOpacity * 0.90)
          sprayMode = 'splash'
          sprayStrength = impactFlareOpacity
          sprayProgress = age - 1.22
          sprayOriginX = targetPos[0]
          sprayOriginZ = targetPos[2]
          pulseCenterX = targetPos[0]
          pulseCenterZ = targetPos[2]
          pulsePower = impactFlareOpacity * 1.15
          pulseRadius = 0.35 + splU * 1.65
        }
      } else if (trial.move === 'bite' && age >= 0 && age < ikiTursoCombat.bite.duration / 1000) {
        // Bite (`Puremaisku`): contact snap right at 1.22s! Lunges swiftly across waves & snaps jaw!
        const targetPos = getSlotPos(trial.targetIndex ?? Math.floor(slots.length / 2))
        const aimYaw = clamp(Math.atan2(targetPos[0], targetPos[2] - IKI_V2_BASE_Z), -0.88, 0.88)

        const coilU = SMOOTH(0.0, 0.58, age) * (1 - SMOOTH(0.60, 0.92, age))
        const lungeU = SMOOTH(0.58, 1.18, age) * (1 - SMOOTH(1.62, 2.85, age))
        const snapOpen = SMOOTH(0.45, 1.02, age) * (1 - SMOOTH(1.08, 1.22, age))
        const crunchShake = SMOOTH(1.20, 1.32, age) * (1 - SMOOTH(1.48, 1.72, age))

        const targetZStop = targetPos[2] - 1.42
        bossX = targetPos[0] * 0.64 * lungeU
        bossZ = IKI_V2_BASE_Z + (targetZStop - IKI_V2_BASE_Z) * lungeU - 0.32 * coilU
        bossY = seaY - 0.08 * coilU + 0.14 * lungeU
        bodyYaw = aimYaw * 0.58 * Math.max(coilU, lungeU) + Math.sin(age * 34.0) * 0.16 * crunchShake
        bodyPitch = -0.18 * coilU + 0.24 * lungeU
        neckYaw = aimYaw * 0.35 * Math.max(coilU, lungeU)
        neckPitch = -0.34 * coilU + 0.42 * lungeU
        headPitch = -0.18 * coilU + 0.24 * lungeU
        jawOpen = 0.06 + 0.78 * snapOpen + 0.04 * crunchShake
        tailYaw = -0.55 * coilU + Math.sin(age * 9.0) * 0.42 * lungeU
        waterCharge = 0.18 + 0.85 * Math.max(snapOpen, crunchShake)

        const biteImpactAge = age - 1.16
        if (biteImpactAge >= 0 && biteImpactAge < 0.95) {
          const u = biteImpactAge / 0.95
          const env = Math.sin(u * Math.PI)
          setRing(0, targetPos[0], targetPos[2], 0.35 + u * 1.55, env * 0.92)
          waveCenterX = targetPos[0]
          waveCenterZ = targetPos[2]
          waveRadius = 0.30 + u * 2.2
          waveAmp = env * 0.85
          pulseCenterX = targetPos[0]
          pulseCenterZ = targetPos[2]
          pulseRadius = waveRadius
          pulsePower = env * 1.05
          sprayMode = 'splash'
          sprayStrength = env
          sprayProgress = biteImpactAge
          sprayOriginX = targetPos[0]
          sprayOriginZ = targetPos[2]
          impactFlareOpacity = env * 0.88
          jetImpactPos = targetPos
        }
      } else if (trial.move === 'sweep' && age >= 0 && age < ikiTursoCombat.sweep.duration / 1000) {
        // Tail Sweep (`Pääpyyhkäisy`): impacts 2.90s -> 4.21s! Coiled tail whips across entire formation kicking up white sea spray wall!
        const advanceU = SMOOTH(0.25, 2.25, age) * (1 - SMOOTH(4.45, 6.65, age))
        const windupU = SMOOTH(0.30, 2.45, age) * (1 - SMOOTH(2.55, 3.05, age))
        const sweepU = SMOOTH(2.58, 4.32, age)
        const recoverU = SMOOTH(4.55, 6.85, age)

        bossZ = IKI_V2_BASE_Z + 1.38 * advanceU
        bossY = seaY + 0.12 * advanceU
        // Twist torso around so massive coiled tail faces & whips cleanly from left (-X) to right (+X) across all heroes!
        const sweepAngle = -1.65 * windupU + (-1.65 + sweepU * 3.35) * (1 - windupU) * (1 - recoverU)
        bodyYaw = (-0.65 * windupU + (-0.55 + sweepU * 1.35) * (1 - windupU)) * (1 - recoverU)
        bodyRoll = (0.14 * windupU - 0.18 * Math.sin(sweepU * Math.PI)) * (1 - recoverU)
        neckYaw = -bodyYaw * 0.55
        neckPitch = -0.14 * advanceU
        headYaw = -bodyYaw * 0.32
        jawOpen = 0.12 + 0.48 * Math.sin(sweepU * Math.PI) * (1 - recoverU)
        tailYaw = sweepAngle
        tailPitch = 0.12 * Math.sin(sweepU * Math.PI) * (1 - recoverU)
        waterCharge = 0.20 + 0.95 * Math.sin(sweepU * Math.PI) * (1 - recoverU)

        // Arcing wall of white sea spray sweeping left-to-right across the entire player formation!
        if (age >= 2.65 && age < 4.95) {
          const arcU = clamp((age - 2.65) / 1.85, 0, 1)
          const env = SMOOTH(2.65, 2.95, age) * (1 - SMOOTH(4.15, 4.95, age))
          sprayMode = 'sweep'
          sprayStrength = env
          sprayProgress = arcU
          const frontX = -3.0 + arcU * 6.0
          const frontZ = 1.65 + Math.cos((arcU - 0.5) * 2.2) * 0.72
          waveCenterX = frontX
          waveCenterZ = frontZ
          waveRadius = 0.55 + env * 0.95
          waveAmp = env * 1.05
          pulseCenterX = frontX
          pulseCenterZ = frontZ
          pulseRadius = 0.75 + env * 1.25
          pulsePower = env * 1.15
          setRing(0, frontX, frontZ, 0.55 + env * 1.15, env * 0.75)
        }
      } else if (trial.move === 'dive' && age >= 0 && age < ikiTursoCombat.dive.duration / 1000) {
        // Dive (`Sukellus ja paluu`): dives headfirst -> colossal concentric tidal wave shockwave (6.28s..7.92s) -> breaches back up!
        submergeY = seaY + 0.02
        if (age < 3.4) {
          // Phase 1: Rear high & dive headfirst cleanly beneath the waves!
          const rearU = SMOOTH(0.0, 1.15, age) * (1 - SMOOTH(1.25, 2.10, age))
          const plungeU = SMOOTH(1.15, 3.10, age)
          bossY = seaY + 0.58 * rearU - 3.35 * plungeU
          bossZ = IKI_V2_BASE_Z + 0.75 * plungeU
          bodyPitch = -0.28 * rearU + 1.18 * plungeU
          neckPitch = -0.35 * rearU + 0.65 * plungeU
          headPitch = -0.18 * rearU + 0.42 * plungeU
          tailPitch = -0.22 * plungeU
          tailYaw = Math.sin(age * 4.5) * 0.35
          jawOpen = 0.42 * rearU
          waterCharge = 0.25 + 0.85 * rearU

          if (age > 1.85) {
            const pU = clamp((age - 1.85) / 1.55, 0, 1)
            const env = Math.sin(pU * Math.PI)
            setRing(0, 0, IKI_V2_BASE_Z + 0.65, 0.45 + pU * 2.35, env * 0.85)
            waveCenterZ = IKI_V2_BASE_Z + 0.65
            waveRadius = 0.35 + pU * 2.4
            waveAmp = env * 0.90
            sprayMode = 'erupt'
            sprayStrength = env * 0.88
            sprayProgress = age - 1.85
            sprayOriginZ = IKI_V2_BASE_Z + 0.65
          }
        } else if (age < 5.75) {
          // Phase 2: Submerged predator circling below — churning foam whirlpool builds toward center!
          bossY = seaY - 3.4
          bodyScale = 0.0001
          const stalkU = clamp((age - 3.4) / 2.35, 0, 1)
          whirlpoolX = Math.sin(stalkU * Math.PI * 2.0) * 0.75 * (1 - stalkU * 0.6)
          whirlpoolZ = IKI_V2_BASE_Z + 0.8 + stalkU * 1.15
          whirlpoolOpacity = 0.72 * Math.sin(stalkU * Math.PI) + 0.25
          whirlpoolScale = 0.85 + stalkU * 0.85
          setRing(0, whirlpoolX, whirlpoolZ, 0.45 + ((age * 1.1) % 1.0) * 1.25, 0.55)
        } else if (age < 10.6) {
          // Phase 3: EXPLOSIVE BREACH + COLOSSAL CONCENTRIC TIDAL WAVE SHOCKWAVE across the entire tabletop!
          const shockU = clamp((age - 5.75) / 3.15, 0, 1)
          const shockEnv = SMOOTH(5.75, 6.15, age) * (1 - SMOOTH(8.15, 9.25, age))
          const breachRise = SMOOTH(5.95, 7.35, age)
          const settleBack = SMOOTH(8.35, 10.55, age)

          const breachZ = IKI_V2_BASE_Z + 1.55 * (1 - settleBack)
          bossZ = breachZ
          bossY = seaY - 3.2 * (1 - breachRise) + 0.52 * Math.sin(breachRise * Math.PI) * (1 - settleBack)
          bodyPitch = -0.34 * Math.sin(breachRise * Math.PI) * (1 - settleBack)
          neckPitch = -0.32 * Math.sin(breachRise * Math.PI) * (1 - settleBack)
          headPitch = -0.36 * Math.sin(breachRise * Math.PI) * (1 - settleBack)
          jawOpen = 0.72 * Math.sin(breachRise * Math.PI) * (1 - settleBack)
          tailYaw = Math.sin(age * 6.5) * 0.58 * (1 - settleBack)
          waterCharge = 0.30 + 1.25 * shockEnv

          const originZ = IKI_V2_BASE_Z + 1.55
          waveCenterX = 0
          waveCenterZ = originZ
          waveRadius = 0.45 + shockU * 5.25
          waveAmp = shockEnv * 1.45

          pulseCenterX = 0
          pulseCenterZ = originZ
          pulseRadius = waveRadius
          pulsePower = shockEnv * 1.45

          // 3 tiered expanding concentric tidal wave shockwave rings sweeping over every player hero!
          setRing(0, 0, originZ, 0.45 + shockU * 5.1, shockEnv * 0.95)
          const u2 = clamp(shockU - 0.12, 0, 1)
          setRing(1, 0, originZ, 0.35 + u2 * 4.6, shockEnv * (u2 > 0 ? 0.75 : 0))
          const u3 = clamp(shockU - 0.25, 0, 1)
          setRing(2, 0, originZ, 0.30 + u3 * 4.0, shockEnv * (u3 > 0 ? 0.55 : 0))

          sprayMode = 'erupt'
          sprayStrength = shockEnv
          sprayProgress = age - 5.75
          sprayOriginZ = originZ
        } else {
          // Phase 4: Proud triumphant crest & water-shake back into idle coil
          const calmU = SMOOTH(10.6, 13.6, age)
          const shake = Math.sin(age * 16.0) * (1 - calmU) * 0.14
          neckYaw = shake
          headYaw = shake * 1.35
          bodyRoll = shake * 0.35
          tailYaw = Math.sin(age * 2.4) * 0.32
        }
      }
    }

    // Compose hierarchical GPU matrices for articulated Iki-Turso (`BODY` -> `NECK` -> `HEAD` -> `JAW`, and `BODY` -> `TAIL`)
    TMP_E.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
    TMP_Q.setFromEuler(TMP_E)
    TMP_S.set(bodyScale, bodyScale, bodyScale)
    mBody.compose(TMP_V.set(bossX, bossY, bossZ), TMP_Q, TMP_S)

    pivotRotationMatrix(IKI_V2_PIVOTS.NECK, neckPitch, neckYaw, neckRoll, mTmpLocal)
    mNeck.copy(mBody).multiply(mTmpLocal)

    pivotRotationMatrix(IKI_V2_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
    mHead.copy(mNeck).multiply(mTmpLocal)

    pivotRotationMatrix(IKI_V2_PIVOTS.JAW, jawOpen, 0, 0, mTmpLocal)
    mJaw.copy(mHead).multiply(mTmpLocal)

    pivotRotationMatrix(IKI_V2_PIVOTS.TAIL, tailPitch, tailYaw, tailRoll, mTmpLocal)
    mTail.copy(mBody).multiply(mTmpLocal)

    objs.groupMats[IKI_V2_GROUPS.BODY].copy(mBody)
    objs.groupMats[IKI_V2_GROUPS.NECK].copy(mNeck)
    objs.groupMats[IKI_V2_GROUPS.HEAD].copy(mHead)
    objs.groupMats[IKI_V2_GROUPS.JAW].copy(mJaw)
    objs.groupMats[IKI_V2_GROUPS.TAIL].copy(mTail)

    // Sync articulated castShadow proxy meshes with Iki-Turso's exact live pose!
    if (bossProxyRef.current) {
      bossProxyRef.current.visible = bodyScale > 0.05 && bossY > seaY - 2.3
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
      bossProxyRef.current.scale.set(bodyScale, bodyScale, bodyScale)
    }
    if (neckProxyRef.current) {
      neckProxyRef.current.rotation.set(neckPitch, neckYaw, neckRoll, 'YXZ')
    }
    if (headProxyRef.current) {
      headProxyRef.current.rotation.set(headPitch, headYaw, 0, 'YXZ')
    }
    if (tailProxyRef.current) {
      tailProxyRef.current.rotation.set(tailPitch, tailYaw, tailRoll, 'YXZ')
    }

    // Push dynamic wave, charge, pulse & submerge clip uniforms to both solid splat layers
    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uWaterCharge.value = waterCharge
      part.mat.uniforms.uSubmergeY.value = submergeY
      part.mat.uniforms.uPulseCenter.value.set(pulseCenterX, 0.06, pulseCenterZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
      part.mat.uniforms.uWaveCenter.value.set(waveCenterX, 0.0, waveCenterZ)
      part.mat.uniforms.uWaveRadius.value = waveRadius
      part.mat.uniforms.uWaveAmp.value = waveAmp
    }

    // Update spinning white sea-foam whirlpool vortex
    if (whirlpoolRef.current) {
      whirlpoolRef.current.visible = whirlpoolOpacity > 0.01
      if (whirlpoolRef.current.visible) {
        whirlpoolRef.current.position.set(whirlpoolX, seaSurfaceHeight(whirlpoolX, whirlpoolZ) + 0.052, whirlpoolZ)
        whirlpoolRef.current.scale.set(whirlpoolScale, whirlpoolScale, 1)
        whirlpoolRef.current.rotation.z = reducedMotion ? 0 : -t * 2.4
        whirlpoolMat.opacity = whirlpoolOpacity
      }
    }

    // Update 3D High-Pressure Water-Jet Beam & Mouth/Impact Flares
    TMP_MOUTH.set(IKI_V2_PIVOTS.MOUTH_LOCAL[0], IKI_V2_PIVOTS.MOUTH_LOCAL[1], IKI_V2_PIVOTS.MOUTH_LOCAL[2]).applyMatrix4(mHead)
    if (mouthFlareRef.current) {
      mouthFlareRef.current.visible = mouthFlareOpacity > 0.02
      if (mouthFlareRef.current.visible) {
        mouthFlareRef.current.position.copy(TMP_MOUTH)
        const s = 0.65 + mouthFlareOpacity * 0.65 + Math.sin(t * 24) * 0.08
        mouthFlareRef.current.scale.set(s, s, 1)
        mouthFlareMat.opacity = mouthFlareOpacity
      }
    }

    const showJet = jetOpacity > 0.02 && jetImpactPos !== null
    if (jetCoreRef.current && jetHaloRef.current) {
      jetCoreRef.current.visible = showJet
      jetHaloRef.current.visible = showJet
      if (showJet && jetImpactPos) {
        TMP_TARGET.set(jetImpactPos[0], jetImpactPos[1], jetImpactPos[2])
        TMP_DIR.subVectors(TMP_TARGET, TMP_MOUTH)
        const dist = Math.max(0.2, TMP_DIR.length())
        TMP_MID.addVectors(TMP_MOUTH, TMP_TARGET).multiplyScalar(0.5)
        TMP_DIR.normalize()
        TMP_Q.setFromUnitVectors(UP_VEC, TMP_DIR)

        const pulse = 0.88 + 0.16 * Math.sin(t * 36.0)
        jetCoreRef.current.position.copy(TMP_MID)
        jetCoreRef.current.quaternion.copy(TMP_Q)
        jetCoreRef.current.scale.set(pulse * jetOpacity, dist, pulse * jetOpacity)
        jetCoreMat.opacity = jetOpacity * 0.96

        jetHaloRef.current.position.copy(TMP_MID)
        jetHaloRef.current.quaternion.copy(TMP_Q)
        jetHaloRef.current.scale.set((0.95 + 0.20 * Math.cos(t * 28.0)) * jetOpacity, dist, (0.95 + 0.20 * Math.cos(t * 28.0)) * jetOpacity)
        jetHaloMat.opacity = jetOpacity * 0.68
      }
    }

    if (impactFlareRef.current) {
      impactFlareRef.current.visible = impactFlareOpacity > 0.02 && jetImpactPos !== null
      if (impactFlareRef.current.visible && jetImpactPos) {
        impactFlareRef.current.position.set(jetImpactPos[0], jetImpactPos[1] + 0.06, jetImpactPos[2])
        const s = 1.05 + impactFlareOpacity * 0.85 + Math.sin(t * 26) * 0.12
        impactFlareRef.current.scale.set(s, s, 1)
        impactFlareMat.opacity = impactFlareOpacity * 0.94
      }
    }

    // Update 20 Sea-Spray & Foam Plume sprites for active move
    for (let i = 0; i < spraySeeds.length; i++) {
      const sp = sprayRefs.current[i]
      if (!sp) continue
      if (sprayMode === 'none' || sprayStrength <= 0.02 || reducedMotion) {
        sp.visible = false
        sprayMats[i].opacity = 0
        continue
      }
      const p = spraySeeds[i]
      sp.visible = true

      if (sprayMode === 'sweep') {
        // Arcing wall of white sea spray sweeping left-to-right across the entire player formation!
        const arcSpread = (p.frac - 0.5) * 1.15
        const uArc = clamp(sprayProgress - (1 - p.frac) * 0.16, 0, 1)
        const sweepX = -3.2 + uArc * 6.4 + arcSpread * 0.55
        const sweepZ = 1.45 + Math.cos((uArc - 0.5) * 2.15) * 0.85 + Math.sin(p.phase) * 0.26
        const localCycle = (t * 2.6 + p.phase) % 1.0
        const py = seaY + 0.12 + Math.sin(localCycle * Math.PI) * (0.75 + p.rise * 0.55)
        sp.position.set(sweepX, py, sweepZ)
        const sc = p.scale * (0.95 + localCycle * 0.65)
        sp.scale.set(sc, sc * 1.15, 1)
        sprayMats[i].opacity = Math.sin(localCycle * Math.PI) * sprayStrength * 0.88
      } else if (sprayMode === 'whirlpool') {
        const ang = p.angle - t * (3.2 + (i % 3) * 0.6)
        const rad = 0.35 + ((p.frac + t * 0.45) % 1.0) * 1.35
        const py = seaY + 0.10 + (1 - rad / 1.75) * 0.65
        sp.position.set(Math.cos(ang) * rad, py, IKI_V2_BASE_Z + Math.sin(ang) * rad * 0.85)
        const sc = p.scale * 0.92
        sp.scale.set(sc, sc, 1)
        sprayMats[i].opacity = sprayStrength * 0.78
      } else if (sprayMode === 'splash') {
        const cycle = (sprayProgress * 1.55 + p.frac) % 1.0
        const rad = 0.20 + cycle * (0.55 + p.radius * 0.62)
        const py = seaY + 0.16 + Math.sin(cycle * Math.PI) * (0.52 + p.rise * 0.48)
        sp.position.set(sprayOriginX + Math.cos(p.angle) * rad, py, sprayOriginZ + Math.sin(p.angle) * rad)
        const sc = p.scale * (0.72 + cycle * 0.58)
        sp.scale.set(sc, sc, 1)
        sprayMats[i].opacity = Math.sin(cycle * Math.PI) * sprayStrength * 0.86
      } else {
        // 'erupt': boiling geyser eruption around Iki-Turso's breach point
        const cycle = (sprayProgress * 1.15 + p.frac) % 1.0
        const rad = 0.35 + cycle * p.radius * 1.25
        const py = seaY + 0.12 + Math.sin(cycle * Math.PI) * (0.85 + p.rise * 0.72)
        sp.position.set(sprayOriginX + Math.cos(p.angle) * rad, py, sprayOriginZ + Math.sin(p.angle) * rad * 0.88)
        const sc = p.scale * (0.85 + cycle * 0.72)
        sp.scale.set(sc, sc * 1.1, 1)
        sprayMats[i].opacity = Math.sin(cycle * Math.PI) * sprayStrength * 0.85
      }
    }

    // Rain puddle splash rings across the stormy Nordic sea surface when `rain === true`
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
      const rad = 0.025 + u * seed.maxRad
      ring.scale.set(rad, rad, 1)
      rainRingMats[i].opacity = Math.sin(u * Math.PI) * 0.68
      const hopU = clamp(u / 0.52, 0, 1)
      drop.visible = hopU < 0.98
      drop.position.set(seed.x, seed.y + Math.sin(hopU * Math.PI) * 0.14, seed.z)
      rainDropMats[i].opacity = (1 - hopU) * 0.80
    }
  }, -2)

  return (
    <group name="Iki-Turso V2 Myrskymeri Areena">
      {/* Razor-sharp ArenaArtLayer passes: Table (sea, seawall, lighthouse, crags, buoys) & Boss (Iki-Turso) */}
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>
      <primitive object={objs.soft.mesh} />

      {/* Contoured oval shadow receiver at seaSurfaceY + 0.082 so BOTH Iki-Turso AND standing heroes cast crisp shadows! */}
      <mesh geometry={shadowGeo} receiveShadow renderOrder={3}>
        <shadowMaterial
          transparent
          opacity={0.62}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>

      {/* === COMPLETE castShadow PROXY MESHES === */}
      {/* 1. Lighthouse Crag + Towering Stone Lighthouse shadow proxy */}
      <group position={LIGHTHOUSE_POS}>
        <mesh position={[0, 0.24, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.72, 0.95, 0.56, 9]} />
        </mesh>
        <mesh position={[0, 1.38, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.24, 0.38, 1.84, 10]} />
        </mesh>
        <mesh position={[0, 2.38, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.31, 0.31, 0.38, 10]} />
        </mesh>
        <mesh position={[0, 2.74, 0]} castShadow material={shadowOnlyMat}>
          <coneGeometry args={[0.28, 0.42, 10]} />
        </mesh>
      </group>

      {/* 2. Back-right Skerry Sea-Stack Rock shadow proxy */}
      <group position={SKERRY_ROCK_POS}>
        <mesh position={[0, 0.30, 0]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.92, 0.68, 0.86]} />
        </mesh>
        <mesh position={[-0.24, 0.54, -0.08]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.48, 0.58, 0.46]} />
        </mesh>
      </group>

      {/* 3. Two Bobbing Outer-Edge Lantern Buoy shadow proxies */}
      <group ref={buoyLProxyRef} position={BUOY_BASE_POSITIONS[0]}>
        <mesh position={[0, 0.14, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.18, 0.24, 0.28, 8]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.09, 0.16, 0.44, 6]} />
        </mesh>
      </group>
      <group ref={buoyRProxyRef} position={BUOY_BASE_POSITIONS[1]}>
        <mesh position={[0, 0.14, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.18, 0.24, 0.28, 8]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.09, 0.16, 0.44, 6]} />
        </mesh>
      </group>

      {/* 4. Articulated Iki-Turso Sea-Dragon shadow proxy hierarchy (Body -> Neck -> Head/Horns + Tail) */}
      <group ref={bossProxyRef} position={[0, seaSurfaceHeight(0, IKI_V2_BASE_Z), IKI_V2_BASE_Z]}>
        {/* Coiled torso & flaring pectoral fins */}
        <mesh position={[0, 0.38, 0.04]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.36, 0.46, 1.05, 8]} />
        </mesh>
        <mesh position={[-0.64, 0.62, -0.10]} rotation={[0.1, 0.35, -0.22]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.68, 0.12, 0.44]} />
        </mesh>
        <mesh position={[0.64, 0.62, -0.10]} rotation={[0.1, -0.35, 0.22]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.68, 0.12, 0.44]} />
        </mesh>

        {/* Articulated Neck -> Head & Sweeping Curved Sea-Horns */}
        <group ref={neckProxyRef} position={IKI_V2_PIVOTS.NECK}>
          <mesh position={[0, 0.56, 0.12]} rotation={[0.18, 0, 0]} castShadow material={shadowOnlyMat}>
            <cylinderGeometry args={[0.22, 0.30, 1.18, 8]} />
          </mesh>
          <group
            ref={headProxyRef}
            position={[
              IKI_V2_PIVOTS.HEAD[0] - IKI_V2_PIVOTS.NECK[0],
              IKI_V2_PIVOTS.HEAD[1] - IKI_V2_PIVOTS.NECK[1],
              IKI_V2_PIVOTS.HEAD[2] - IKI_V2_PIVOTS.NECK[2],
            ]}
          >
            {/* Armored cranium & elongated sea-dragon snout */}
            <mesh position={[0, 0.08, 0.22]} castShadow material={shadowOnlyMat}>
              <boxGeometry args={[0.42, 0.34, 0.82]} />
            </mesh>
            {/* Sweeping twin curved sea-horns */}
            <mesh position={[-0.30, 0.42, -0.26]} rotation={[-0.55, 0.22, 0.42]} castShadow material={shadowOnlyMat}>
              <cylinderGeometry args={[0.03, 0.075, 0.72, 6]} />
            </mesh>
            <mesh position={[0.30, 0.42, -0.26]} rotation={[-0.55, -0.22, -0.42]} castShadow material={shadowOnlyMat}>
              <cylinderGeometry args={[0.03, 0.075, 0.72, 6]} />
            </mesh>
          </group>
        </group>

        {/* Articulated Massive Coiled Tail & Split Fluke */}
        <group ref={tailProxyRef} position={IKI_V2_PIVOTS.TAIL}>
          <mesh position={[0.72, 0.10, -0.58]} rotation={[0, -0.68, 0]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.55, 0.42, 0.46]} />
          </mesh>
          <mesh position={[1.42, 0.06, -1.18]} rotation={[0, -0.92, 0]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.15, 0.28, 0.34]} />
          </mesh>
        </group>
      </group>

      {/* === ROTATING VOLUMETRIC AMBER LIGHTHOUSE BEACON BEAM (Twin Opposing Cones!) === */}
      <group ref={beaconGroupRef} position={LIGHTHOUSE_LANTERN_POS}>
        {/* Primary forward beam cone (outer halo + bright amber core) */}
        <mesh geometry={beaconConeGeo} material={beaconOuterMat} renderOrder={7} />
        <mesh geometry={beaconInnerGeo} material={beaconInnerMat} renderOrder={7} />
        {/* Opposing counter-beam cone (classic twin-lens Nordic lighthouse!) */}
        <mesh geometry={beaconConeGeo} material={beaconOuterMat} rotation={[0, Math.PI, 0]} renderOrder={7} />
        <mesh geometry={beaconInnerGeo} material={beaconInnerMat} rotation={[0, Math.PI, 0]} renderOrder={7} />
      </group>

      {/* Warm Nordic Lighthouse & Buoy Point Lights */}
      <pointLight
        ref={beaconLightRef}
        position={LIGHTHOUSE_LANTERN_POS}
        color="#ffaa3c"
        intensity={1.45}
        distance={7.5}
        decay={2}
      />
      <pointLight
        ref={buoyLightLRef}
        position={BUOY_LIGHT_POSITIONS[0]}
        color="#ff9428"
        intensity={0.78}
        distance={4.2}
        decay={2}
      />
      <pointLight
        ref={buoyLightRRef}
        position={BUOY_LIGHT_POSITIONS[1]}
        color="#ff9428"
        intensity={0.78}
        distance={4.2}
        decay={2}
      />

      {/* === 3D HIGH-PRESSURE WATER-JET BEAM & MOUTH/SPLASH FLARES (`attack`) === */}
      <mesh ref={jetCoreRef} geometry={jetCoreGeo} material={jetCoreMat} visible={false} renderOrder={11} />
      <mesh ref={jetHaloRef} geometry={jetHaloGeo} material={jetHaloMat} visible={false} renderOrder={10} />
      <sprite ref={mouthFlareRef} material={mouthFlareMat} visible={false} renderOrder={11} />
      <sprite ref={impactFlareRef} material={impactFlareMat} visible={false} renderOrder={11} />

      {/* Spinning white sea-foam whirlpool vortex */}
      <mesh
        ref={whirlpoolRef}
        geometry={whirlpoolGeo}
        material={whirlpoolMat}
        position={[0, seaSurfaceHeight(0, IKI_V2_BASE_Z) + 0.052, IKI_V2_BASE_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={7}
      />

      {/* 3 Expanding concentric tidal wave & foam shockwave rings */}
      {ringMats.map((mat, idx) => (
        <mesh
          key={`ikiv2-ring-${idx}`}
          ref={(el) => {
            ringRefs.current[idx] = el
          }}
          geometry={ringGeo}
          material={mat}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          renderOrder={8}
        />
      ))}

      {/* 20 Sea-Spray & White Foam Plume sprites */}
      {sprayMats.map((mat, idx) => (
        <sprite
          key={`ikiv2-spray-${idx}`}
          ref={(el) => {
            sprayRefs.current[idx] = el
          }}
          material={mat}
          visible={false}
          renderOrder={9}
        />
      ))}

      {/* Rain puddle splash rings & hopping water droplets on the stormy Nordic sea (`rain === true`) */}
      {rainSeeds.map((seed, idx) => (
        <group key={`ikiv2-rain-${idx}`}>
          <mesh
            ref={(el) => {
              rainRingRefs.current[idx] = el
            }}
            geometry={splashRingGeo}
            material={rainRingMats[idx]}
            position={[seed.x, seed.y, seed.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
            renderOrder={7}
          />
          <mesh
            ref={(el) => {
              rainDropRefs.current[idx] = el
            }}
            geometry={splashDropGeo}
            material={rainDropMats[idx]}
            position={[seed.x, seed.y, seed.z]}
            visible={false}
            renderOrder={8}
          />
        </group>
      ))}
    </group>
  )
}
