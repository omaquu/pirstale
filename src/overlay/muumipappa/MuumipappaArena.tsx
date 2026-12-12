// Muumipappa (Haulikko & Muumitalo + Mörkö AoE Freeze) Raid Arena & Articulated Boss Controller
// - Splits Moominvalley/Muumitalo/pines/lanterns table & sculpted Muumipappa + Mörkö into ArenaArtLayer passes
// - Runs useFrame(..., -2) strictly BEFORE ArenaArtLayer (0) so all uniforms & articulated bone matrices stay 100% synced!
// - Complete castShadow proxy meshes for Muumitalo, pine trees, birch tree, lanterns, Muumipappa & Mörkö + contoured shadow receiver (+0.082, renderOrder=3)
// - Intro (5.2s): Muumitalo's hinged wooden front door swings open -> Muumipappa marches briskly down the porch steps
//   with walking legs & bobbing top hat -> puffs a smoke ring from his pipe -> raises & cocks his flared blunderbuss shotgun!
// - 4 Signature Attacks:
//     1) shotgun_blast — Fiery orange muzzle flash + billowing gunsmoke + glowing buckshot pellets slamming 3 players with recoil!
//     2) groke_freeze  — SHOWSTOPPER! Arena smoothly darkens into eerie freezing midnight-blue gloom (uDarkness -> 0.85),
//                        cold blue mist & swirling snowflakes roll in, Mörkö glides across the middle of the pelipöytä (x: -3.6 -> +3.6, z ≈ -0.15)
//                        leaving a glowing icy frost path & 3D crystal freeze bursts under ALL players, then sunlight returns!
//     3) pipe_smoke    — Puffs furiously on his pipe, sending expanding 3D lavender-grey smoke rings across 3 players (Blind/Miss)!
//     4) double_barrel — Two rapid heavy blasts (880ms & 1420ms) kicking Muumipappa back & stunning 2 players!
// - Death: Muumipappa staggers back, drops his shotgun, and his black top hat launches seamlessly into
//   MuumipappaTreasureDrop (upside-down magical reward hat!) as he slumps defeated on the porch steps!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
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
  PlaneGeometry,
  PointLight,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import { muumipappaCombat } from '../../cards/muumipappaCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  GARDEN_BIRCH_POS,
  GARDEN_LANTERN_POSITIONS,
  getMuumipappaDioramaCloud,
  HOUSE_Z,
  insideMoominOval,
  meadowFloorHeight,
  MUUMIPAPPA_BASE_Z,
  MUUMIPAPPA_GROUPS,
  MUUMIPAPPA_PIVOTS,
  PINE_TREES,
  TABLE_RX,
  TABLE_RZ,
} from './muumipappaSceneData'
import { createMuumipappaCloudObjects } from './muumipappaSplatMaterial'

export type MuumipappaMove = 'intro' | 'shotgun_blast' | 'groke_freeze' | 'pipe_smoke' | 'double_barrel'
export type MuumipappaTrial = {
  move: MuumipappaMove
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

function makeMuzzleFlashTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  ctx.save()
  ctx.translate(64, 64)
  // Starburst fiery shotgun muzzle spikes
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10)
    const g = ctx.createLinearGradient(0, 0, 0, -58)
    g.addColorStop(0, 'rgba(255, 250, 220, 1.0)')
    g.addColorStop(0.35, 'rgba(255, 168, 42, 0.92)')
    g.addColorStop(0.72, 'rgba(235, 62, 16, 0.55)')
    g.addColorStop(1, 'rgba(180, 20, 0, 0.0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-7, 0)
    ctx.lineTo(0, -56 - (i % 2) * 8)
    ctx.lineTo(7, 0)
    ctx.closePath()
    ctx.fill()
  }
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 34)
  core.addColorStop(0, 'rgba(255, 255, 240, 1.0)')
  core.addColorStop(0.55, 'rgba(255, 175, 55, 0.85)')
  core.addColorStop(1, 'rgba(255, 80, 15, 0.0)')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(0, 0, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeSnowflakeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  ctx.save()
  ctx.translate(32, 32)
  ctx.strokeStyle = 'rgba(235, 248, 255, 0.95)'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -24)
    ctx.moveTo(0, -14)
    ctx.lineTo(-6, -19)
    ctx.moveTo(0, -14)
    ctx.lineTo(6, -19)
    ctx.stroke()
  }
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26)
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
  glow.addColorStop(0.55, 'rgba(155, 222, 255, 0.45)')
  glow.addColorStop(1, 'rgba(110, 190, 255, 0.0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, 26, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeFrostTrailTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 128)
  const g = ctx.createRadialGradient(128, 64, 12, 128, 64, 118)
  g.addColorStop(0, 'rgba(195, 242, 255, 0.85)')
  g.addColorStop(0.5, 'rgba(98, 190, 245, 0.45)')
  g.addColorStop(1, 'rgba(42, 110, 195, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 128)
  // Crystalline frost veins
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.55)'
  ctx.lineWidth = 2
  for (let i = 0; i < 12; i++) {
    const x0 = 28 + i * 18
    ctx.beginPath()
    ctx.moveTo(x0, 64)
    ctx.lineTo(x0 + 10, 32 + (i % 3) * 10)
    ctx.moveTo(x0, 64)
    ctx.lineTo(x0 - 8, 96 - (i % 3) * 10)
    ctx.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildContouredMeadowShadowGeo() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []
  positions.push(0, meadowFloorHeight(0, 0) + 0.082, 0)
  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, meadowFloorHeight(x, z) + 0.082, z)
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
const TMP_POS = new Vector3()
const TMP_SCL = new Vector3(1, 1, 1)
const TMP_MUZZLE = new Vector3()
const TMP_PIPE = new Vector3()
const TMP_TARGET = new Vector3()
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

const PELLET_COUNT = 15
const ICE_CRYSTAL_COUNT = 48 // Up to 12 player slots x 4 faceted ice spikes each!
const SMOKE_RING_COUNT = 9
const SNOW_COUNT = 28
const MIST_COUNT = 14
const BLAST_SMOKE_COUNT = 12

export default function MuumipappaArena({
  slots,
  trial,
  hitAt = -Infinity,
  defeatedAt,
  rain = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number]; frozen?: boolean }[]
  trial?: MuumipappaTrial
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getMuumipappaDioramaCloud(), [])
  const objs = useMemo(() => createMuumipappaCloudObjects(cloud), [cloud])

  const bossProxyRef = useRef<Group>(null)
  const bossHatProxyRef = useRef<Mesh>(null)
  const grokeProxyRef = useRef<Group>(null)
  const grokeLightRef = useRef<PointLight>(null)
  const lanternLight0Ref = useRef<PointLight>(null)
  const lanternLight1Ref = useRef<PointLight>(null)
  const shadowOnlyMat = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])

  const shadowGeo = useMemo(() => buildContouredMeadowShadowGeo(), [])
  const muzzleTex = useMemo(() => makeMuzzleFlashTexture(), [])
  const smokeTex = useMemo(
    () => makeSoftCircleTexture('rgba(232, 232, 240, 0.90)', 'rgba(175, 178, 195, 0.52)', 'rgba(120, 124, 145, 0.0)'),
    [],
  )
  const mistTex = useMemo(
    () => makeSoftCircleTexture('rgba(162, 224, 255, 0.72)', 'rgba(72, 142, 225, 0.36)', 'rgba(18, 42, 96, 0.0)'),
    [],
  )
  const snowTex = useMemo(() => makeSnowflakeTexture(), [])
  const frostTrailTex = useMemo(() => makeFrostTrailTexture(), [])
  const flareTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 248, 210, 0.98)', 'rgba(255, 148, 42, 0.62)', 'rgba(220, 48, 12, 0.0)'),
    [],
  )

  // Shotgun VFX: Muzzle flash, buckshot pellets, blast smoke, impact flares & shockwave ring
  const muzzleFlashRef = useRef<Sprite>(null)
  const muzzleFlashMat = useMemo(
    () =>
      new SpriteMaterial({
        map: muzzleTex,
        color: '#ffb444',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [muzzleTex],
  )
  const pelletGeo = useMemo(() => new SphereGeometry(0.036, 7, 7), [])
  const pelletMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ffdd72',
        transparent: true,
        opacity: 0.96,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const pelletInstRef = useRef<InstancedMesh>(null)
  const pelletSeeds = useMemo(() => {
    const r = seeded(4510)
    return Array.from({ length: PELLET_COUNT }, (_, i) => ({
      targetIdx: i % 3,
      spreadX: (r() - 0.5) * 0.34,
      spreadY: (r() - 0.5) * 0.28,
      delay: (i % 5) * 0.018,
      speed: 0.85 + r() * 0.3,
    }))
  }, [])

  const blastSmokeRefs = useRef<(Sprite | null)[]>([])
  const blastSmokeSeeds = useMemo(() => {
    const r = seeded(4522)
    return Array.from({ length: BLAST_SMOKE_COUNT }, () => ({
      vx: (r() - 0.5) * 0.72,
      vy: 0.25 + r() * 0.55,
      vz: 0.45 + r() * 0.95,
      scale: 0.34 + r() * 0.32,
      spin: (r() - 0.5) * 2.4,
    }))
  }, [])
  const blastSmokeMats = useMemo(
    () =>
      blastSmokeSeeds.map(
        (_, i) =>
          new SpriteMaterial({
            map: smokeTex,
            color: i % 2 === 0 ? '#e4e6ee' : '#bfc4d2',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [smokeTex, blastSmokeSeeds],
  )

  const hitFlareRefs = useRef<(Sprite | null)[]>([])
  const hitFlareMats = useMemo(
    () =>
      Array.from(
        { length: 3 },
        () =>
          new SpriteMaterial({
            map: flareTex,
            color: '#ff9632',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [flareTex],
  )

  const impactRingGeo = useMemo(() => new RingGeometry(0.68, 1.0, 42), [])
  const impactRingRef = useRef<Mesh>(null)
  const impactRingMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ffb84a',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  // Pipe Smoke VFX: 9 expanding 3D lavender-grey smoke rings + gentle idle pipe wisp!
  const smokeRingGeo = useMemo(() => new TorusGeometry(0.14, 0.036, 8, 22), [])
  const smokeRingRefs = useRef<(Mesh | null)[]>([])
  const smokeRingMats = useMemo(
    () =>
      Array.from(
        { length: SMOKE_RING_COUNT },
        (_, i) =>
          new MeshBasicMaterial({
            color: i % 2 === 0 ? '#d8d4e8' : '#b8b2cf',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
      ),
    [],
  )
  const idleWispRefs = useRef<(Sprite | null)[]>([])
  const idleWispMats = useMemo(
    () =>
      Array.from(
        { length: 4 },
        () =>
          new SpriteMaterial({
            map: smokeTex,
            color: '#dedbf0',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [smokeTex],
  )

  // Mörön tulo (`groke_freeze`) SHOWSTOPPER VFX:
  // - Glowing icy frost path strip across the middle of the pelipöytä
  // - Cold blue mist billowing around Mörkö's cloak hem
  // - 28 swirling 3D snowflakes across the darkened arena
  // - 3D crystalline ice-spike freeze bursts erupting around ALL players!
  const frostPathGeo = useMemo(() => new PlaneGeometry(7.2, 2.3), [])
  const frostPathRef = useRef<Mesh>(null)
  const frostPathMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: frostTrailTex,
        color: '#88dcff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [frostTrailTex],
  )

  const mistRefs = useRef<(Sprite | null)[]>([])
  const mistSeeds = useMemo(() => {
    const r = seeded(4590)
    return Array.from({ length: MIST_COUNT }, (_, i) => ({
      offsetX: (r() - 0.5) * 1.9,
      offsetZ: (r() - 0.5) * 1.4,
      yBase: 0.14 + r() * 0.42,
      scale: 0.85 + r() * 0.85,
      phase: r() * Math.PI * 2,
      trailSlot: i / MIST_COUNT,
    }))
  }, [])
  const mistMats = useMemo(
    () =>
      mistSeeds.map(
        (_, i) =>
          new SpriteMaterial({
            map: mistTex,
            color: i % 2 === 0 ? '#88d6ff' : '#4a8ce8',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [mistTex, mistSeeds],
  )

  const snowRefs = useRef<(Sprite | null)[]>([])
  const snowSeeds = useMemo(() => {
    const r = seeded(4611)
    return Array.from({ length: SNOW_COUNT }, () => ({
      x0: (r() - 0.5) * 6.8,
      z0: -2.6 + r() * 6.2,
      yOffset: r(),
      speed: 0.42 + r() * 0.48,
      drift: 0.8 + r() * 1.1,
      scale: 0.14 + r() * 0.16,
      phase: r() * Math.PI * 2,
    }))
  }, [])
  const snowMats = useMemo(
    () =>
      snowSeeds.map(
        () =>
          new SpriteMaterial({
            map: snowTex,
            color: '#e4f6ff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [snowTex, snowSeeds],
  )

  const iceGeo = useMemo(() => new ConeGeometry(0.11, 0.58, 5), [])
  const iceMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#a8e8ff',
        emissive: '#38a6ff',
        emissiveIntensity: 1.15,
        roughness: 0.16,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88,
      }),
    [],
  )
  const iceInstRef = useRef<InstancedMesh>(null)

  // Raindrop splashes across the meadow when `rain` weather is active
  const splashRingGeo = useMemo(() => new RingGeometry(0.55, 1.0, 16), [])
  const splashDropGeo = useMemo(() => new SphereGeometry(0.022, 6, 6), [])
  const rainRingRefs = useRef<(Mesh | null)[]>([])
  const rainDropRefs = useRef<(Mesh | null)[]>([])
  const rainSeeds = useMemo(() => {
    const r = seeded(4720)
    const list: { x: number; z: number; y: number; phase: number; rate: number; maxRad: number }[] = []
    let tries = 0
    while (list.length < 24 && tries < 240) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.86
      const z = (r() * 2 - 1) * TABLE_RZ * 0.86
      if (!insideMoominOval(x, z, 0.88)) continue
      if (z < -1.62 && Math.abs(x) < 1.55) continue // Skip under Muumitalo & enlarged porch roof
      list.push({
        x,
        z,
        y: meadowFloorHeight(x, z) + 0.036,
        phase: r(),
        rate: 1.3 + r() * 1.15,
        maxRad: 0.095 + r() * 0.085,
      })
    }
    return list
  }, [])
  const rainRingMats = useMemo(
    () =>
      rainSeeds.map(
        () => new MeshBasicMaterial({ color: '#cbe8ff', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }),
      ),
    [rainSeeds],
  )
  const rainDropMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#e6f5ff', transparent: true, opacity: 0, depthWrite: false })),
    [rainSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      shadowOnlyMat.dispose()
      shadowGeo.dispose()
      muzzleTex.dispose()
      smokeTex.dispose()
      mistTex.dispose()
      snowTex.dispose()
      frostTrailTex.dispose()
      flareTex.dispose()
      muzzleFlashMat.dispose()
      pelletGeo.dispose()
      pelletMat.dispose()
      for (const m of blastSmokeMats) m.dispose()
      for (const m of hitFlareMats) m.dispose()
      impactRingGeo.dispose()
      impactRingMat.dispose()
      smokeRingGeo.dispose()
      for (const m of smokeRingMats) m.dispose()
      for (const m of idleWispMats) m.dispose()
      frostPathGeo.dispose()
      frostPathMat.dispose()
      for (const m of mistMats) m.dispose()
      for (const m of snowMats) m.dispose()
      iceGeo.dispose()
      iceMat.dispose()
      splashRingGeo.dispose()
      splashDropGeo.dispose()
      for (const m of rainRingMats) m.dispose()
      for (const m of rainDropMats) m.dispose()
    }
  }, [
    objs, shadowOnlyMat, shadowGeo, muzzleTex, smokeTex, mistTex, snowTex, frostTrailTex, flareTex,
    muzzleFlashMat, pelletGeo, pelletMat, blastSmokeMats, hitFlareMats, impactRingGeo, impactRingMat,
    smokeRingGeo, smokeRingMats, idleWispMats, frostPathGeo, frostPathMat, mistMats, snowMats,
    iceGeo, iceMat, splashRingGeo, splashDropGeo, rainRingMats, rainDropMats,
  ])

  // Reusable articulated bone matrices (zero per-frame allocations!)
  const mDoor = useMemo(() => new Matrix4(), [])
  const mBody = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mHat = useMemo(() => new Matrix4(), [])
  const mArmR = useMemo(() => new Matrix4(), [])
  const mArmL = useMemo(() => new Matrix4(), [])
  const mGun = useMemo(() => new Matrix4(), [])
  const mLegL = useMemo(() => new Matrix4(), [])
  const mLegR = useMemo(() => new Matrix4(), [])
  const mGroke = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])
  const mZero = useMemo(() => new Matrix4().makeScale(0, 0, 0), [])

  // Priority -2: runs strictly BEFORE ArenaArtLayer (0) so all matrices & shader uniforms are up-to-date before offscreen passes!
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
      part.mat.uniforms.uLocalColor.value[0].set('#ffbe58').multiplyScalar(1.15 * sideLight)
      part.mat.uniforms.uLocalColor.value[1].set('#ffbe58').multiplyScalar(1.15 * sideLight)
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight
    if (lanternLight0Ref.current) lanternLight0Ref.current.intensity = 0.72 * sideLight
    if (lanternLight1Ref.current) lanternLight1Ref.current.intensity = 0.72 * sideLight

    objs.groupMats[MUUMIPAPPA_GROUPS.STATIC].identity()
    objs.groupMats[MUUMIPAPPA_GROUPS.LANTERN_GLOW].identity()

    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Keep Muumitalo's front door WIDE OPEN after intro (and during death!) so you clearly see inside the cottage!
    let doorAngle = 2.02
    let bossX = 0
    let bossZ = MUUMIPAPPA_BASE_Z
    let bossY = meadowFloorHeight(bossX, bossZ)
    let bodyPitch = 0.02 * Math.sin(t * 1.4)
    let bodyYaw = Math.sin(t * 0.7) * 0.05
    let bodyRoll = Math.sin(t * 1.1) * 0.02
    let bodyScale = 1.0

    let headPitch = 0.02 * Math.sin(t * 1.6)
    let headYaw = Math.sin(t * 0.85) * 0.07
    let hatBobY = Math.sin(t * 2.2) * 0.006
    let hatTiltZ = 0

    let armRPitch = 0.04 * Math.sin(t * 1.5)
    let armLPitch = 0.04 * Math.cos(t * 1.5)
    let armRYaw = 0
    let armLYaw = 0
    let legLPitch = 0
    let legRPitch = 0

    // Classic ready-carry blunderbuss angle (angled slightly inward across chest like Kuva 2!)
    let gunPitch = -0.04 + 0.02 * Math.sin(t * 1.5)
    let gunYaw = 0.22
    let gunRecoilZ = 0

    // Hand-off flag for death cinematic: hides Muumipappa's splat HAT via mZero once MuumipappaTreasureDrop launches it!
    let hatHiddenForTreasure = false

    let gunDetached = false
    let gunWorldX = 0
    let gunWorldY = 0
    let gunWorldZ = 0
    let gunWorldRx = 0
    let gunWorldRy = 0
    let gunWorldRz = 0

    // Mörkö (Groke) state — completely hidden off-stage unless `groke_freeze` is active!
    let grokeActive = false
    let grokeX = -4.2
    let grokeY = 0
    let grokeZ = -0.15
    let grokeYaw = 0.25
    let grokeScale = 0

    // Dynamic shader & VFX controls
    let darkness = 0
    let frostSpread = 0
    let pulsePower = 0
    let pulseRadius = 0
    let pulseCenterX = 0
    let pulseCenterZ = bossZ
    let pulseColorHex = '#ffb444'

    // Active shotgun blast trigger window (shared by `shotgun_blast` & `double_barrel`)
    let activeBlastAge = -1
    let activeBlastTargets: number[] = []
    let blastAimTarget: [number, number, number] | null = null

    // Active pipe smoke window (shared by `pipe_smoke` & intro puff)
    let pipeSmokeAge = -1
    let pipeSmokeMode: 'none' | 'intro' | 'attack' = 'none'
    let pipeTargets: number[] = []

    // Active freeze burst progress during `groke_freeze`
    let iceBurstAge = -1

    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.42, 2.1]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.42, slot.position[2]]
    }

    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    if (deathAge >= 0) {
      // DEATH CINEMATIC: Muumipappa staggers back, drops his shotgun beside the path, and right at deathAge >= 0.35
      // his black top hat launches seamlessly into MuumipappaTreasureDrop (zero duplicate hat!) as he slumps on the steps!
      if (reducedMotion) {
        bossZ = -1.96
        bossY = meadowFloorHeight(0, bossZ) - 0.14
        bodyPitch = -0.52
        hatHiddenForTreasure = true
        gunDetached = true
        gunWorldX = -0.78
        gunWorldY = meadowFloorHeight(-0.78, -1.24) + 0.08
        gunWorldZ = -1.24
        gunWorldRx = 0.08
        gunWorldRy = 0.65
        gunWorldRz = 1.45
      } else {
        const stagU = SMOOTH(0.0, 0.95, deathAge)
        const slumpU = SMOOTH(0.75, 1.65, deathAge)
        const wobble = Math.sin(deathAge * 14.0) * (1 - slumpU) * 0.14

        bossX = Math.sin(stagU * Math.PI) * 0.12
        bossZ = MUUMIPAPPA_BASE_Z - stagU * 0.30
        bossY = meadowFloorHeight(bossX, bossZ) + 0.06 * stagU - slumpU * 0.24
        bodyPitch = -0.18 * stagU - 0.44 * slumpU
        bodyRoll = wobble + slumpU * 0.16
        bodyYaw = -0.18 * slumpU
        headPitch = 0.36 * slumpU - 0.22 * stagU * (1 - slumpU)
        headYaw = 0.25 * slumpU
        armRPitch = -0.55 * stagU * (1 - slumpU) + 0.42 * slumpU
        armLPitch = -0.45 * stagU * (1 - slumpU) + 0.48 * slumpU
        legLPitch = -0.62 * slumpU
        legRPitch = -0.52 * slumpU

        // Seamless hand-off at deathAge >= 0.35: hide Muumipappa's splat HAT so MuumipappaTreasureDrop is the one-and-only hat!
        if (deathAge >= 0.35) {
          hatHiddenForTreasure = true
        } else {
          const popPreU = clamp(deathAge / 0.35, 0, 1)
          hatBobY = popPreU * popPreU * 0.11
          hatTiltZ = Math.sin(popPreU * Math.PI * 1.5) * 0.16
        }

        // Blunderbuss shotgun slips out of his hands and tumbles onto the grass to the left of the reward hat!
        const gunU = clamp((deathAge - 0.24) / 0.85, 0, 1)
        if (gunU > 0) {
          gunDetached = true
          const landX = -0.78
          const landZ = -1.24
          const landY = meadowFloorHeight(landX, landZ) + 0.08
          const startY = bossY + 0.82
          const dropBounce =
            deathAge > 1.09 && deathAge < 1.5
              ? Math.abs(Math.sin((deathAge - 1.09) * 14)) * Math.exp(-(deathAge - 1.09) * 8) * 0.10
              : 0
          gunWorldX = -0.22 + gunU * (landX + 0.22)
          gunWorldZ = MUUMIPAPPA_BASE_Z + 0.22 + gunU * (landZ - (MUUMIPAPPA_BASE_Z + 0.22))
          gunWorldY = startY * (1 - gunU * gunU) + landY * (gunU * gunU) + Math.sin(gunU * Math.PI) * 0.22 + dropBounce
          gunWorldRx = gunU * 0.12
          gunWorldRy = 0.22 + gunU * 0.52
          gunWorldRz = gunU * 1.48
        }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000

      if (trial.move === 'intro' && age >= 0 && age < muumipappaCombat.intro.durationMs / 1000) {
        // === INTRO CINEMATIC (5.2s) ===
        // 0.15 -> 1.3s: Full-sized wooden front door swings wide open into the dark vestibule
        // 0.62 -> 2.75s: Muumipappa walks straight out through the tall open doorway & down the wide porch steps
        // 2.5 -> 3.7s: Puffs a cozy smoke ring from his pipe
        // 3.0 -> 4.6s: Raises & cocks his blunderbuss shotgun decisively
        // Front door swings wide open and STAYS open so you clearly see inside Muumitalo!
        const openU = SMOOTH(0.15, 1.25, age)
        doorAngle = openU * 2.02

        if (age < 0.62) {
          bodyScale = 0.0001
        } else {
          const emergeU = SMOOTH(0.62, 0.98, age)
          bodyScale = emergeU
          const walkU = SMOOTH(0.92, 2.75, age)
          const walkActive = SMOOTH(0.88, 1.15, age) * (1 - SMOOTH(2.60, 2.85, age))
          const stride = Math.sin(age * 11.5)

          bossZ = -2.24 + walkU * (MUUMIPAPPA_BASE_Z - -2.24)
          // Step cleanly down from porch deck height (`porchFloorY`) down the wide steps onto the garden path!
          const porchDeckLift = (1 - SMOOTH(1.25, 2.25, age)) * 0.28
          bossY = meadowFloorHeight(0, bossZ) + porchDeckLift + Math.abs(stride) * 0.055 * walkActive
          // Gentle polite dip of his tall top hat right as he clears the doorway lintel
          const duckU = Math.sin(SMOOTH(0.75, 1.55, age) * Math.PI)
          bodyPitch = 0.07 * duckU
          headPitch = 0.12 * duckU
          bodyRoll = stride * 0.075 * walkActive
          legLPitch = stride * 0.58 * walkActive
          legRPitch = -stride * 0.58 * walkActive
          hatBobY = Math.abs(stride) * 0.045 * walkActive
          hatTiltZ = -stride * 0.05 * walkActive

          // Cozy pipe smoke ring puff at 2.5s -> 3.5s
          if (age >= 2.48 && age <= 3.75) {
            pipeSmokeMode = 'intro'
            pipeSmokeAge = age - 2.48
            headPitch = -0.10 * Math.sin(SMOOTH(2.48, 3.15, age) * Math.PI)
          }

          // Raises & cocks his flared blunderbuss shotgun (`3.0s -> 4.6s`)
          const cockLift = SMOOTH(3.0, 3.55, age) * (1 - SMOOTH(4.35, 4.85, age))
          const cockSnap = Math.sin(SMOOTH(3.55, 3.95, age) * Math.PI)
          gunYaw = 0.22 * (1 - cockLift * 0.75)
          gunPitch = -0.04 - cockLift * 0.28 - cockSnap * 0.16
          armRPitch = -cockLift * 0.32
          armLPitch = -cockLift * 0.36 - cockSnap * 0.24
          headPitch -= cockSnap * 0.12
        }
      } else if (trial.move === 'shotgun_blast' && age >= 0 && age < muumipappaCombat.shotgun_blast.durationMs / 1000) {
        // === 1. SHOTGUN BLAST (Haulikon paukku · 3 kohd.) ===
        const targets = trial.targetIndices?.length ? trial.targetIndices.slice(0, 3) : [0, 1, 2]
        const midTarget = getSlotPos(targets[Math.floor(targets.length / 2)] ?? 0)
        const targetYaw = clamp(Math.atan2(midTarget[0] - bossX, midTarget[2] - bossZ), -0.58, 0.58)
        blastAimTarget = midTarget

        const aimU = SMOOTH(0.0, 0.85, age) * (1 - SMOOTH(2.35, 3.15, age))
        const fireAge = age - 1.02
        const recoil = fireAge >= 0 && fireAge < 0.75 ? Math.sin(clamp(fireAge / 0.16, 0, 1) * Math.PI * 0.5) * Math.exp(-fireAge * 5.2) : 0

        bodyYaw = targetYaw * aimU
        bodyPitch = 0.10 * aimU - recoil * 0.28
        bossZ = MUUMIPAPPA_BASE_Z + 0.18 * aimU - recoil * 0.22
        bossY = meadowFloorHeight(bossX, bossZ)
        gunYaw = 0.22 * (1 - aimU)
        gunPitch = -0.06 * aimU - recoil * 0.42
        gunRecoilZ = -recoil * 0.20
        armRPitch = -0.26 * aimU - recoil * 0.38
        armLPitch = -0.26 * aimU - recoil * 0.38
        headPitch = 0.08 * aimU - recoil * 0.22
        hatBobY = recoil * 0.09
        hatTiltZ = recoil * 0.12

        if (fireAge >= 0 && fireAge < 1.35) {
          activeBlastAge = fireAge
          activeBlastTargets = targets
          pulsePower = Math.max(0, 1 - fireAge / 0.65) * 1.15
          pulseRadius = 0.25 + fireAge * 2.8
          pulseColorHex = '#ff9832'
        }
      } else if (trial.move === 'groke_freeze' && age >= 0 && age < muumipappaCombat.groke_freeze.durationMs / 1000) {
        // === 2. MÖRÖN TULO — SIGNATURE AoE FREEZE SHOWSTOPPER! ===
        // 0.0 -> 1.1s: Sunlit Moominvalley smoothly darkens into eerie freezing midnight-blue gloom (uDarkness -> 0.85!)
        // 0.75 -> 3.95s: Mörkö glides ominously across the exact middle of the pelipöytä (x: -3.65 -> +3.65, z = -0.15)
        // 1.75 -> 3.65s: Icy frost path & crystal freeze bursts freeze ALL players!
        // 3.85 -> 4.90s: Darkness lifts back to cheerful sunny Moominvalley!
        const darkIn = SMOOTH(0.0, 1.05, age)
        const darkOut = 1 - SMOOTH(3.80, 4.82, age)
        darkness = darkIn * darkOut * 0.85

        // Muumipappa steps back warily & watches Mörkö glide across the meadow!
        const waryU = SMOOTH(0.15, 0.95, age) * (1 - SMOOTH(3.95, 4.75, age))
        bossZ = MUUMIPAPPA_BASE_Z - waryU * 0.28
        bossY = meadowFloorHeight(bossX, bossZ)
        const glideU = clamp((age - 0.72) / 3.25, 0, 1)
        const curGrokeX = -3.65 + glideU * 7.30
        const watchYaw = clamp(Math.atan2(curGrokeX - bossX, -0.15 - bossZ) * 0.65, -0.68, 0.68)
        bodyYaw = watchYaw * waryU
        headYaw = watchYaw * 0.45 * waryU
        // Subtle shiver from the freezing cold!
        bodyRoll = Math.sin(age * 34) * 0.018 * darkness
        gunYaw = 0.14
        gunPitch = -0.16 * waryU

        if (age >= 0.68 && age <= 4.05) {
          grokeActive = true
          grokeX = curGrokeX
          grokeZ = -0.15 + Math.sin(glideU * Math.PI * 2) * 0.14
          grokeY = meadowFloorHeight(grokeX, grokeZ) + 0.02 + Math.sin(age * 2.8) * 0.035
          // Gently faces the players (+Z) while gliding left -> right across the board!
          grokeYaw = 0.28 - glideU * 0.56
          grokeScale = SMOOTH(0.68, 1.05, age) * (1 - SMOOTH(3.68, 4.05, age))

          frostSpread = SMOOTH(0.85, 1.45, age) * (1 - SMOOTH(3.75, 4.55, age))
          pulseCenterX = grokeX
          pulseCenterZ = grokeZ
          pulsePower = grokeScale * 0.88
          pulseRadius = 0.95 + Math.sin(age * 4.5) * 0.18
          pulseColorHex = '#5ce2ff'
        }
        if (age >= 1.72 && age <= 4.15) {
          iceBurstAge = age - 1.72
        }
      } else if (trial.move === 'pipe_smoke' && age >= 0 && age < muumipappaCombat.pipe_smoke.durationMs / 1000) {
        // === 3. PIIPPUSAVU (Sokeus · 3 kohd.) ===
        const targets = trial.targetIndices?.length ? trial.targetIndices.slice(0, 3) : [0, 1, 2]
        const puffPhase = SMOOTH(0.15, 0.65, age) * (1 - SMOOTH(2.55, 3.30, age))
        const puffPulse = Math.sin(age * 12.5) * 0.5 + 0.5

        bossZ = MUUMIPAPPA_BASE_Z + 0.16 * puffPhase
        bossY = meadowFloorHeight(bossX, bossZ)
        bodyPitch = 0.14 * puffPhase
        headPitch = -0.06 * puffPhase - puffPulse * 0.12 * puffPhase
        headYaw = Math.sin(age * 3.8) * 0.26 * puffPhase
        hatBobY = puffPulse * 0.03 * puffPhase
        gunYaw = 0.36
        gunPitch = 0.14 * puffPhase // Lowers shotgun slightly while puffing furiously!
        armRPitch = 0.10 * puffPhase
        armLPitch = 0.10 * puffPhase

        if (age >= 0.45 && age <= 3.35) {
          pipeSmokeMode = 'attack'
          pipeSmokeAge = age - 0.45
          pipeTargets = targets
        }
      } else if (trial.move === 'double_barrel' && age >= 0 && age < muumipappaCombat.double_barrel.durationMs / 1000) {
        // === 4. TUPLAPIIPPU (Tainnutus · 2 kohd. — impacts at 880ms & 1420ms!) ===
        const targets = trial.targetIndices?.length ? trial.targetIndices.slice(0, 2) : [0, 1]
        const t0 = getSlotPos(targets[0] ?? 0)
        const t1 = getSlotPos(targets[targets.length - 1] ?? 0)
        const yaw0 = clamp(Math.atan2(t0[0] - bossX, t0[2] - bossZ), -0.62, 0.62)
        const yaw1 = clamp(Math.atan2(t1[0] - bossX, t1[2] - bossZ), -0.62, 0.62)

        const aimIn = SMOOTH(0.0, 0.58, age)
        const swingU = SMOOTH(1.02, 1.32, age)
        const aimOut = 1 - SMOOTH(2.45, 3.25, age)
        const curYaw = (yaw0 * (1 - swingU) + yaw1 * swingU) * aimIn * aimOut
        blastAimTarget = swingU < 0.5 ? t0 : t1

        const shot1Age = age - 0.84
        const shot2Age = age - 1.38
        const r1 = shot1Age >= 0 && shot1Age < 0.48 ? Math.sin(clamp(shot1Age / 0.12, 0, 1) * Math.PI * 0.5) * Math.exp(-shot1Age * 6.5) : 0
        const r2 = shot2Age >= 0 && shot2Age < 0.72 ? Math.sin(clamp(shot2Age / 0.14, 0, 1) * Math.PI * 0.5) * Math.exp(-shot2Age * 4.8) : 0
        const recoil = Math.max(r1, r2 * 1.25)

        bodyYaw = curYaw
        bodyPitch = 0.08 * aimIn * aimOut - recoil * 0.34
        bossZ = MUUMIPAPPA_BASE_Z + 0.14 * aimIn * aimOut - recoil * 0.28
        bossY = meadowFloorHeight(bossX, bossZ)
        gunYaw = 0.22 * (1 - aimIn * aimOut)
        gunPitch = -0.05 * aimIn * aimOut - recoil * 0.48
        gunRecoilZ = -recoil * 0.24
        armRPitch = -0.24 * aimIn * aimOut - recoil * 0.42
        armLPitch = -0.24 * aimIn * aimOut - recoil * 0.42
        headPitch = -recoil * 0.24
        hatBobY = recoil * 0.12
        hatTiltZ = (r2 > r1 ? -1 : 1) * recoil * 0.16

        if (shot2Age >= 0 && shot2Age < 1.15) {
          activeBlastAge = shot2Age
          activeBlastTargets = [targets[targets.length - 1] ?? 0]
          pulsePower = Math.max(0, 1 - shot2Age / 0.62) * 1.35
          pulseRadius = 0.25 + shot2Age * 3.1
          pulseColorHex = '#ffaa38'
        } else if (shot1Age >= 0 && shot1Age < 0.54) {
          activeBlastAge = shot1Age
          activeBlastTargets = [targets[0] ?? 0]
          pulsePower = Math.max(0, 1 - shot1Age / 0.45) * 1.1
          pulseRadius = 0.22 + shot1Age * 2.6
          pulseColorHex = '#ff9630'
        }
      }
    }

    // === COMPOSE ALL 12 ARTICULATED GROUP MATRICES ===
    pivotRotationMatrix(MUUMIPAPPA_PIVOTS.DOOR_HINGE, 0, doorAngle, 0, mDoor)
    objs.groupMats[MUUMIPAPPA_GROUPS.DOOR].copy(mDoor)

    if (bodyScale <= 0.001) {
      objs.groupMats[MUUMIPAPPA_GROUPS.BODY].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.HEAD].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.HAT].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.ARM_R].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.ARM_L].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.GUN].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.LEG_L].copy(mZero)
      objs.groupMats[MUUMIPAPPA_GROUPS.LEG_R].copy(mZero)
    } else {
      TMP_E.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
      TMP_Q.setFromEuler(TMP_E)
      TMP_POS.set(bossX, bossY, bossZ)
      TMP_SCL.set(bodyScale, bodyScale, bodyScale)
      mBody.compose(TMP_POS, TMP_Q, TMP_SCL)
      objs.groupMats[MUUMIPAPPA_GROUPS.BODY].copy(mBody)

      pivotRotationMatrix(MUUMIPAPPA_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
      mHead.copy(mBody).multiply(mTmpLocal)
      objs.groupMats[MUUMIPAPPA_GROUPS.HEAD].copy(mHead)

      if (hatHiddenForTreasure) {
        objs.groupMats[MUUMIPAPPA_GROUPS.HAT].copy(mZero)
      } else {
        pivotRotationMatrix(MUUMIPAPPA_PIVOTS.HAT, 0, 0, hatTiltZ, mTmpLocal)
        TMP_P1.makeTranslation(0, hatBobY, 0)
        mHat.copy(mHead).multiply(TMP_P1).multiply(mTmpLocal)
        objs.groupMats[MUUMIPAPPA_GROUPS.HAT].copy(mHat)
      }

      pivotRotationMatrix(MUUMIPAPPA_PIVOTS.ARM_R, armRPitch, armRYaw, 0, mTmpLocal)
      mArmR.copy(mBody).multiply(mTmpLocal)
      objs.groupMats[MUUMIPAPPA_GROUPS.ARM_R].copy(mArmR)

      pivotRotationMatrix(MUUMIPAPPA_PIVOTS.ARM_L, armLPitch, armLYaw, 0, mTmpLocal)
      mArmL.copy(mBody).multiply(mTmpLocal)
      objs.groupMats[MUUMIPAPPA_GROUPS.ARM_L].copy(mArmL)

      if (gunDetached) {
        TMP_E.set(gunWorldRx, gunWorldRy, gunWorldRz, 'YXZ')
        TMP_Q.setFromEuler(TMP_E)
        TMP_P1.makeTranslation(gunWorldX, gunWorldY, gunWorldZ)
        TMP_MAT.makeRotationFromQuaternion(TMP_Q)
        TMP_P2.makeTranslation(-MUUMIPAPPA_PIVOTS.GUN[0], -MUUMIPAPPA_PIVOTS.GUN[1], -MUUMIPAPPA_PIVOTS.GUN[2])
        mGun.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
      } else {
        pivotRotationMatrix(MUUMIPAPPA_PIVOTS.GUN, gunPitch, gunYaw, 0, mTmpLocal)
        TMP_P1.makeTranslation(0, 0, gunRecoilZ)
        mGun.copy(mBody).multiply(TMP_P1).multiply(mTmpLocal)
      }
      objs.groupMats[MUUMIPAPPA_GROUPS.GUN].copy(mGun)

      pivotRotationMatrix(MUUMIPAPPA_PIVOTS.LEG_L, legLPitch, 0, 0, mTmpLocal)
      mLegL.copy(mBody).multiply(mTmpLocal)
      objs.groupMats[MUUMIPAPPA_GROUPS.LEG_L].copy(mLegL)

      pivotRotationMatrix(MUUMIPAPPA_PIVOTS.LEG_R, legRPitch, 0, 0, mTmpLocal)
      mLegR.copy(mBody).multiply(mTmpLocal)
      objs.groupMats[MUUMIPAPPA_GROUPS.LEG_R].copy(mLegR)
    }

    // Mörkö (The Groke) matrix + shadow proxy sync!
    if (grokeActive && grokeScale > 0.005) {
      TMP_E.set(0, grokeYaw, Math.sin(t * 2.2) * 0.03, 'YXZ')
      TMP_Q.setFromEuler(TMP_E)
      TMP_POS.set(grokeX, grokeY, grokeZ)
      TMP_SCL.set(grokeScale, grokeScale, grokeScale)
      mGroke.compose(TMP_POS, TMP_Q, TMP_SCL)
      objs.groupMats[MUUMIPAPPA_GROUPS.GROKE].copy(mGroke)
      if (grokeProxyRef.current) {
        grokeProxyRef.current.visible = true
        grokeProxyRef.current.position.set(grokeX, grokeY, grokeZ)
        grokeProxyRef.current.rotation.set(0, grokeYaw, 0)
        grokeProxyRef.current.scale.setScalar(grokeScale)
      }
      if (grokeLightRef.current) {
        grokeLightRef.current.position.set(grokeX, grokeY + 1.15, grokeZ + 0.45)
        grokeLightRef.current.intensity = grokeScale * 2.2
      }
    } else {
      objs.groupMats[MUUMIPAPPA_GROUPS.GROKE].copy(mZero)
      if (grokeProxyRef.current) grokeProxyRef.current.visible = false
      if (grokeLightRef.current) grokeLightRef.current.intensity = 0
    }

    // Sync Muumipappa shadow proxy
    if (bossProxyRef.current) {
      bossProxyRef.current.visible = bodyScale > 0.05
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
      bossProxyRef.current.scale.setScalar(Math.max(0.001, bodyScale))
    }
    if (bossHatProxyRef.current) {
      bossHatProxyRef.current.visible = !hatHiddenForTreasure
    }

    // Persistent ground frost & chilling mist for as long as ANY player still has the `frozen` status!
    const anyFrozen = slots.some((s) => s.frozen)
    if (anyFrozen && !grokeActive) {
      frostSpread = Math.max(frostSpread, 0.90)
      grokeX = 4.2
    }

    // Update dynamic shader uniforms on both solid layers + soft layer!
    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uDarkness.value = darkness
      part.mat.uniforms.uFrostSpread.value = frostSpread
      part.mat.uniforms.uGrokeX.value = grokeActive ? grokeX : 6.0
      part.mat.uniforms.uPulseCenter.value.set(pulseCenterX, 0.1, pulseCenterZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
      part.mat.uniforms.uPulseColor.value.set(pulseColorHex)
    }
    objs.soft.mat.uniforms.uDarkness.value = darkness

    // Compute world-space muzzle tip & smoking pipe bowl positions!
    TMP_MUZZLE.set(
      MUUMIPAPPA_PIVOTS.GUN_MUZZLE_LOCAL[0],
      MUUMIPAPPA_PIVOTS.GUN_MUZZLE_LOCAL[1],
      MUUMIPAPPA_PIVOTS.GUN_MUZZLE_LOCAL[2],
    ).applyMatrix4(mGun)
    TMP_PIPE.set(
      MUUMIPAPPA_PIVOTS.PIPE_TIP_LOCAL[0],
      MUUMIPAPPA_PIVOTS.PIPE_TIP_LOCAL[1],
      MUUMIPAPPA_PIVOTS.PIPE_TIP_LOCAL[2],
    ).applyMatrix4(mHead)

    // === 1. SHOTGUN BLAST VFX (Muzzle Flash, Billowing Smoke, Buckshot Pellets, Hit Flares & Shockwave Ring) ===
    const showBlast = activeBlastAge >= 0 && !reducedMotion
    if (muzzleFlashRef.current) {
      const flashVis = showBlast && activeBlastAge < 0.24
      muzzleFlashRef.current.visible = flashVis
      if (flashVis) {
        const u = activeBlastAge / 0.24
        muzzleFlashRef.current.position.copy(TMP_MUZZLE)
        const s = 0.65 + Math.sin(u * Math.PI) * 0.95
        muzzleFlashRef.current.scale.set(s, s, 1)
        muzzleFlashMat.opacity = (1 - u) * 0.98
        muzzleFlashMat.rotation = activeBlastAge * 14
      }
    }
    if (impactRingRef.current) {
      const ringVis = showBlast && activeBlastAge < 0.65
      impactRingRef.current.visible = ringVis
      if (ringVis) {
        const u = activeBlastAge / 0.65
        impactRingRef.current.position.set(bossX, meadowFloorHeight(bossX, bossZ) + 0.05, bossZ + 0.35)
        const rad = 0.35 + u * 2.15
        impactRingRef.current.scale.set(rad, rad, 1)
        impactRingMat.opacity = (1 - u) * 0.72
      }
    }
    for (let i = 0; i < BLAST_SMOKE_COUNT; i++) {
      const sp = blastSmokeRefs.current[i]
      if (!sp) continue
      const vis = showBlast && activeBlastAge < 1.25
      sp.visible = vis
      if (!vis) {
        blastSmokeMats[i].opacity = 0
        continue
      }
      const sd = blastSmokeSeeds[i]
      const u = clamp(activeBlastAge / 1.25, 0, 1)
      const ease = 1 - Math.pow(1 - u, 2.2)
      const dirX = blastAimTarget ? clamp((blastAimTarget[0] - TMP_MUZZLE.x) * 0.35, -0.7, 0.7) : 0
      sp.position.set(
        TMP_MUZZLE.x + (sd.vx + dirX) * ease * 1.15,
        TMP_MUZZLE.y + sd.vy * ease * 0.92,
        TMP_MUZZLE.z + sd.vz * ease * 1.35,
      )
      const sc = sd.scale * (0.45 + ease * 1.75)
      sp.scale.set(sc, sc, 1)
      blastSmokeMats[i].opacity = Math.sin(u * Math.PI) * 0.68
      blastSmokeMats[i].rotation = u * sd.spin
    }
    if (pelletInstRef.current) {
      const pelVis = showBlast && activeBlastAge < 0.52
      pelletInstRef.current.visible = pelVis
      if (pelVis) {
        const targets = activeBlastTargets.length ? activeBlastTargets : [0]
        for (let i = 0; i < PELLET_COUNT; i++) {
          const ps = pelletSeeds[i]
          const u = clamp((activeBlastAge - ps.delay) / (0.28 / ps.speed), 0, 1)
          if (u <= 0.01 || u >= 0.99) {
            pelletInstRef.current.setMatrixAt(i, mZero)
            continue
          }
          const tSlot = targets[ps.targetIdx % targets.length]
          const tp = getSlotPos(tSlot)
          TMP_TARGET.set(tp[0] + ps.spreadX, tp[1] + ps.spreadY, tp[2])
          TMP_POS.lerpVectors(TMP_MUZZLE, TMP_TARGET, u)
          TMP_DIR.subVectors(TMP_TARGET, TMP_MUZZLE).normalize()
          TMP_Q.setFromUnitVectors(UP_VEC, TMP_DIR)
          TMP_SCL.set(0.75, 2.8, 0.75)
          TMP_MAT.compose(TMP_POS, TMP_Q, TMP_SCL)
          pelletInstRef.current.setMatrixAt(i, TMP_MAT)
        }
        pelletInstRef.current.instanceMatrix.needsUpdate = true
      }
    }
    for (let i = 0; i < 3; i++) {
      const fl = hitFlareRefs.current[i]
      if (!fl) continue
      const flareAge = activeBlastAge - 0.16
      const vis = showBlast && i < activeBlastTargets.length && flareAge >= 0 && flareAge < 0.42
      fl.visible = vis
      if (vis) {
        const u = flareAge / 0.42
        const tp = getSlotPos(activeBlastTargets[i])
        fl.position.set(tp[0], tp[1] + 0.18, tp[2])
        const sc = 0.45 + Math.sin(u * Math.PI) * 0.95
        fl.scale.set(sc, sc, 1)
        hitFlareMats[i].opacity = (1 - u) * 0.92
      }
    }

    // === 2. PIPE SMOKE RINGS (`pipe_smoke` & intro puff) + COZY IDLE PIPE WISP ===
    for (let i = 0; i < SMOKE_RING_COUNT; i++) {
      const rm = smokeRingRefs.current[i]
      if (!rm) continue
      if (pipeSmokeMode === 'none' || reducedMotion) {
        rm.visible = false
        smokeRingMats[i].opacity = 0
        continue
      }
      if (pipeSmokeMode === 'intro') {
        if (i >= 2) {
          rm.visible = false
          continue
        }
        const u = clamp((pipeSmokeAge - i * 0.24) / 0.95, 0, 1)
        rm.visible = u > 0.01 && u < 0.99
        if (rm.visible) {
          rm.position.set(
            TMP_PIPE.x - u * 0.15 + Math.sin(u * 4 + i) * 0.06,
            TMP_PIPE.y + 0.05 + u * 0.65,
            TMP_PIPE.z + u * 0.55,
          )
          rm.rotation.set(Math.PI * 0.42, 0, u * 0.4)
          const sc = 0.45 + u * 1.45
          rm.scale.setScalar(sc)
          smokeRingMats[i].opacity = Math.sin(u * Math.PI) * 0.78
        }
      } else {
        // Attack mode: 9 rolling lavender-grey smoke rings flying toward 3 target players!
        const delay = Math.floor(i / 3) * 0.34 + (i % 3) * 0.09
        const u = clamp((pipeSmokeAge - delay) / 1.45, 0, 1)
        rm.visible = u > 0.01 && u < 0.99
        if (rm.visible) {
          const targets = pipeTargets.length ? pipeTargets : [0, 1, 2]
          const tp = getSlotPos(targets[i % targets.length])
          TMP_TARGET.set(tp[0], tp[1] + 0.32, tp[2])
          TMP_POS.lerpVectors(TMP_PIPE, TMP_TARGET, u)
          TMP_POS.y += Math.sin(u * Math.PI) * 0.42
          TMP_POS.x += Math.sin(u * 7.0 + i) * 0.14
          rm.position.copy(TMP_POS)
          rm.rotation.set(0.25 + u * 0.6, Math.atan2(tp[0] - TMP_PIPE.x, tp[2] - TMP_PIPE.z), u * 1.2)
          const sc = 0.55 + u * 2.65
          rm.scale.setScalar(sc)
          smokeRingMats[i].opacity = Math.sin(u * Math.PI) * 0.72
        }
      }
    }
    // Gentle cozy ambient pipe smoke wisp rising from Muumipappa's pipe when alive & standing
    for (let i = 0; i < 4; i++) {
      const sp = idleWispRefs.current[i]
      if (!sp) continue
      if (reducedMotion || deathAge >= 0 || bodyScale < 0.5) {
        sp.visible = false
        continue
      }
      const u = (t * 0.32 + i * 0.25) % 1.0
      sp.visible = true
      sp.position.set(
        TMP_PIPE.x + Math.sin(t * 1.8 + i * 1.7) * 0.08 * u,
        TMP_PIPE.y + 0.04 + u * 0.58,
        TMP_PIPE.z + Math.cos(t * 1.4 + i) * 0.06 * u,
      )
      const sc = 0.08 + u * 0.24
      sp.scale.set(sc, sc, 1)
      idleWispMats[i].opacity = Math.sin(u * Math.PI) * 0.36
    }

    // === 3. MÖRÖN TULO (`groke_freeze`) SHOWSTOPPER VFX: Frost Trail, Cold Mist, Snowflakes & Player Ice Spikes! ===
    if (frostPathRef.current) {
      const vis = frostSpread > 0.02
      frostPathRef.current.visible = vis
      if (vis) {
        const coveredW = anyFrozen && !grokeActive ? 1.0 : clamp((grokeX + 3.8) / 7.6, 0.05, 1.0)
        const centerX = -3.65 + coveredW * 3.65
        frostPathRef.current.position.set(centerX, meadowFloorHeight(0, -0.15) + 0.088, -0.15)
        frostPathRef.current.scale.set(coveredW, 1.0, 1.0)
        frostPathMat.opacity = frostSpread * 0.68
      }
    }
    for (let i = 0; i < MIST_COUNT; i++) {
      const sp = mistRefs.current[i]
      if (!sp) continue
      const vis = (grokeActive || frostSpread > 0.04) && !reducedMotion
      sp.visible = vis
      if (!vis) {
        mistMats[i].opacity = 0
        continue
      }
      const ms = mistSeeds[i]
      const mx = anyFrozen && !grokeActive
        ? -2.8 + (i / MIST_COUNT) * 5.6 + Math.sin(t * 0.9 + ms.phase) * 0.45
        : grokeX - ms.trailSlot * 2.4 + ms.offsetX * 0.45 + Math.sin(t * 1.6 + ms.phase) * 0.22
      const mz = (anyFrozen && !grokeActive ? 1.45 : -0.15) + ms.offsetZ + Math.cos(t * 1.4 + ms.phase) * 0.25
      sp.position.set(mx, meadowFloorHeight(mx, mz) + ms.yBase + Math.sin(t * 2.1 + ms.phase) * 0.08, mz)
      const sc = ms.scale * (0.85 + 0.25 * Math.sin(t * 2.4 + ms.phase))
      sp.scale.set(sc * 1.35, sc * 0.85, 1)
      mistMats[i].opacity = Math.max(grokeScale, frostSpread * 0.72) * 0.48
      mistMats[i].rotation = t * 0.35 + ms.phase
    }
    for (let i = 0; i < SNOW_COUNT; i++) {
      const sp = snowRefs.current[i]
      if (!sp) continue
      const vis = darkness > 0.04 && !reducedMotion
      sp.visible = vis
      if (!vis) {
        snowMats[i].opacity = 0
        continue
      }
      const sn = snowSeeds[i]
      const fallU = (sn.yOffset + t * sn.speed) % 1.0
      const sx = ((sn.x0 + t * sn.drift + 3.6) % 7.2) - 3.6
      const sz = sn.z0 + Math.sin(t * 2.2 + sn.phase) * 0.35
      const sy = 3.65 * (1 - fallU) + 0.08
      sp.position.set(sx, sy, sz)
      sp.scale.set(sn.scale, sn.scale, 1)
      snowMats[i].opacity = Math.sin(fallU * Math.PI) * (darkness / 0.85) * 0.92
      snowMats[i].rotation = t * 2.6 + sn.phase
    }
    if (iceInstRef.current) {
      const burstActive = iceBurstAge >= 0 && iceBurstAge < 2.35
      const showIce = (burstActive || anyFrozen) && slots.length > 0
      iceInstRef.current.visible = showIce
      if (showIce) {
        const riseU = burstActive ? SMOOTH(0.0, 0.32, iceBurstAge) : 1.0
        const meltU = burstActive ? (1 - SMOOTH(1.55, 2.35, iceBurstAge)) : 0.0
        const burstEnv = burstActive ? riseU * meltU : 0.0
        let instIdx = 0
        for (let sIdx = 0; sIdx < Math.min(slots.length, 12); sIdx++) {
          const slotFrozen = Boolean(slots[sIdx].frozen)
          const env = slotFrozen ? Math.max(burstEnv, 0.85 + (reducedMotion ? 0 : Math.sin(t * 3.0 + sIdx) * 0.06)) : burstEnv
          if (env <= 0.02) continue
          const sp = slots[sIdx].position
          const fy = meadowFloorHeight(sp[0], sp[2])
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + sIdx * 0.7
            const rad = 0.24 + (k % 2) * 0.12
            const hScale = (0.75 + (k % 3) * 0.32) * env
            TMP_POS.set(sp[0] + Math.cos(a) * rad, fy + 0.22 * hScale, sp[2] + Math.sin(a) * rad)
            TMP_E.set(Math.sin(a) * 0.32, a, -Math.cos(a) * 0.32, 'YXZ')
            TMP_Q.setFromEuler(TMP_E)
            TMP_SCL.set(0.85 * env, Math.max(0.001, hScale), 0.85 * env)
            TMP_MAT.compose(TMP_POS, TMP_Q, TMP_SCL)
            iceInstRef.current.setMatrixAt(instIdx++, TMP_MAT)
          }
        }
        while (instIdx < ICE_CRYSTAL_COUNT) {
          iceInstRef.current.setMatrixAt(instIdx++, mZero)
        }
        iceInstRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // === 4. GROUND RAINDROP SPLASHES WHEN RAIN WEATHER IS ACTIVE ===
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
      rainRingMats[i].opacity = Math.sin(u * Math.PI) * 0.58
      const hopU = clamp(u / 0.52, 0, 1)
      drop.visible = hopU < 0.98
      drop.position.set(seed.x, seed.y + Math.sin(hopU * Math.PI) * 0.12, seed.z)
      rainDropMats[i].opacity = (1 - hopU) * 0.72
    }
  }, -2)

  const houseBaseY = meadowFloorHeight(0, HOUSE_Z)

  return (
    <group name="Muumipappa Muumilaakso Areena">
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>
      <primitive object={objs.soft.mesh} />

      {/* Contoured oval meadow shadow receiver (+0.082, renderOrder=3, polygonOffset, opacity=0.62) */}
      <mesh geometry={shadowGeo} receiveShadow renderOrder={3}>
        <shadowMaterial transparent opacity={0.62} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>

      {/* === COMPLETE castShadow PROXY MESHES: Muumitalo, Nordic pines, birch tree, lanterns, Muumipappa & Mörkö! === */}
      {/* Muumitalo tower, conical roof, finial spire, front porch & brick chimney */}
      <group position={[0, houseBaseY, HOUSE_Z]}>
        <mesh position={[0, 1.69, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[1.08, 1.16, 3.38, 12]} />
        </mesh>
        <mesh position={[0, 4.35, 0]} castShadow material={shadowOnlyMat}>
          <coneGeometry args={[1.42, 2.08, 12]} />
        </mesh>
        <mesh position={[0, 5.74, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.04, 0.12, 0.78, 8]} />
        </mesh>
        <mesh position={[0.52, 4.91, 0.10]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.28, 1.12, 0.28]} />
        </mesh>
        <mesh position={[0, 1.32, 1.32]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[2.12, 2.56, 0.78]} />
        </mesh>
      </group>

      {/* Flanking Nordic pine trees */}
      {PINE_TREES.map((tree, idx) => {
        const ty = meadowFloorHeight(tree.x, tree.z)
        return (
          <mesh key={`pine-sh-${idx}`} position={[tree.x, ty + tree.height * 0.52, tree.z]} castShadow material={shadowOnlyMat}>
            <coneGeometry args={[tree.radius, tree.height, 8]} />
          </mesh>
        )
      })}

      {/* Garden birch tree beside Muumitalo */}
      <group position={[GARDEN_BIRCH_POS[0], meadowFloorHeight(GARDEN_BIRCH_POS[0], GARDEN_BIRCH_POS[2]), GARDEN_BIRCH_POS[2]]}>
        <mesh position={[0, 0.55, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.07, 0.09, 1.1, 6]} />
        </mesh>
        <mesh position={[0, 1.42, 0]} castShadow material={shadowOnlyMat}>
          <sphereGeometry args={[0.52, 8, 6]} />
        </mesh>
      </group>

      {/* Two outdoor garden lantern posts */}
      {GARDEN_LANTERN_POSITIONS.map((pos, idx) => (
        <mesh key={`lantern-sh-${idx}`} position={[pos[0], pos[1] * 0.52, pos[2]]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.09, 0.11, pos[1] + 0.18, 6]} />
        </mesh>
      ))}

      {/* Articulated Muumipappa castShadow proxy (pear body, big snout head, tall top hat & blunderbuss!) */}
      <group ref={bossProxyRef} position={[0, meadowFloorHeight(0, MUUMIPAPPA_BASE_Z), MUUMIPAPPA_BASE_Z]}>
        <mesh position={[0, 0.64, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.32, 0.44, 0.92, 10]} />
        </mesh>
        <mesh position={[0, 1.24, 0.12]} castShadow material={shadowOnlyMat}>
          <sphereGeometry args={[0.32, 8, 8]} />
        </mesh>
        <mesh ref={bossHatProxyRef} position={[0, 1.72, 0.02]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.29, 0.27, 0.56, 10]} />
        </mesh>
        <mesh position={[-0.16, 0.84, 0.62]} rotation={[Math.PI / 2, 0, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.10, 0.06, 0.92, 8]} />
        </mesh>
      </group>

      {/* Articulated Mörkö castShadow proxy (visible ONLY while Mörkö glides across the arena!) */}
      <group ref={grokeProxyRef} visible={false}>
        <mesh position={[0, 0.98, 0]} castShadow material={shadowOnlyMat}>
          <coneGeometry args={[0.88, 2.02, 10]} />
        </mesh>
      </group>

      {/* Warm outdoor garden lantern point lights + eerie freezing cyan point light following Mörkö */}
      <pointLight ref={lanternLight0Ref} position={GARDEN_LANTERN_POSITIONS[0]} color="#ffbe58" intensity={0.72} distance={4.2} decay={2} />
      <pointLight ref={lanternLight1Ref} position={GARDEN_LANTERN_POSITIONS[1]} color="#ffbe58" intensity={0.72} distance={4.2} decay={2} />
      <pointLight ref={grokeLightRef} position={[-4.0, 1.15, -0.15]} color="#52c8ff" intensity={0} distance={5.6} decay={2} />

      {/* Shotgun Blast VFX: Muzzle flash, buckshot pellets, billowing blast smoke, target hit flares & shockwave ring */}
      <sprite ref={muzzleFlashRef} material={muzzleFlashMat} visible={false} renderOrder={12} />
      <instancedMesh ref={pelletInstRef} args={[pelletGeo, pelletMat, PELLET_COUNT]} visible={false} frustumCulled={false} renderOrder={11} />
      {blastSmokeMats.map((mat, idx) => (
        <sprite key={`bsmoke-${idx}`} ref={(el) => { blastSmokeRefs.current[idx] = el }} material={mat} visible={false} renderOrder={10} />
      ))}
      {hitFlareMats.map((mat, idx) => (
        <sprite key={`hflare-${idx}`} ref={(el) => { hitFlareRefs.current[idx] = el }} material={mat} visible={false} renderOrder={12} />
      ))}
      <mesh ref={impactRingRef} geometry={impactRingGeo} material={impactRingMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={8} />

      {/* Pipe Smoke Rings + gentle idle pipe wisp */}
      {smokeRingMats.map((mat, idx) => (
        <mesh key={`sring-${idx}`} ref={(el) => { smokeRingRefs.current[idx] = el }} geometry={smokeRingGeo} material={mat} visible={false} renderOrder={10} />
      ))}
      {idleWispMats.map((mat, idx) => (
        <sprite key={`iwisp-${idx}`} ref={(el) => { idleWispRefs.current[idx] = el }} material={mat} visible={false} renderOrder={9} />
      ))}

      {/* Mörön tulo (`groke_freeze`) SHOWSTOPPER VFX: Frost Path, Cold Blue Mist, Swirling Snowflakes & Player Ice Spikes! */}
      <mesh ref={frostPathRef} geometry={frostPathGeo} material={frostPathMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={6} />
      {mistMats.map((mat, idx) => (
        <sprite key={`gmist-${idx}`} ref={(el) => { mistRefs.current[idx] = el }} material={mat} visible={false} renderOrder={9} />
      ))}
      {snowMats.map((mat, idx) => (
        <sprite key={`gsnow-${idx}`} ref={(el) => { snowRefs.current[idx] = el }} material={mat} visible={false} renderOrder={11} />
      ))}
      <instancedMesh ref={iceInstRef} args={[iceGeo, iceMat, ICE_CRYSTAL_COUNT]} visible={false} frustumCulled={false} renderOrder={10} />

      {/* Ground raindrop splashes across Moominvalley */}
      {rainSeeds.map((seed, idx) => (
        <group key={`mrain-${idx}`}>
          <mesh ref={(el) => { rainRingRefs.current[idx] = el }} geometry={splashRingGeo} material={rainRingMats[idx]} position={[seed.x, seed.y, seed.z]} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={7} />
          <mesh ref={(el) => { rainDropRefs.current[idx] = el }} geometry={splashDropGeo} material={rainDropMats[idx]} position={[seed.x, seed.y, seed.z]} visible={false} renderOrder={8} />
        </group>
      ))}
    </group>
  )
}
