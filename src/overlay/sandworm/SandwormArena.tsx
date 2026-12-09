// Hiekkamato (Shai-Hulud Sandworm) Desert Dunes Raid Arena & Articulated Boss Controller
// - Splits table & boss into Pirstale ArenaArtLayer passes (full DevRenderPanel support!)
// - Hierarchical 5-group Dune Sandworm with pulsing concentric radial baleen-tooth maw & solid 360° back
// - Articulated 3-segment Sandworm shadow proxies + 6 sandstone mountain shadow proxies + contoured dune shadow receiver!
// - Multi-phase Cinematic Intro: ground shake & sand swirl -> towering breach with sand pouring from mouth edges
//   -> downward settle & sweeping sand-avalanche waves across the entire arena!
// - 3 Signature Moves:
//     1) burrow_quake  — straightens mouth STRAIGHT UP skyward -> retracts down into hole billowing sand -> 3 AoE quakes!
//     2) sky_dive      — stays anchored in sand, stretches tall & CRASHES under its own weight onto 4 players!
//     3) belly_slam    — rears up & slams armored belly flat down toward players kicking up billowing sand!
// - Fall-back Death Cinematic: falls backward -> slowly slides down into burrow hole billowing sand (NO purple FX!)
// - Confined, swaying, billowing Sandstorm clouds strictly inside the oval desert tabletop!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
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
import { sandwormCombat } from '../../cards/sandwormCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { seaBuoyPositions } from '../ikiTurso/SeaFloatMotion'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  DESERT_ROCKS,
  duneHeight,
  getSandwormDioramaCloud,
  SANDWORM_BASE_Z,
  SANDWORM_GROUPS,
  TABLE_RX,
  TABLE_RZ,
  WORM_PIVOTS,
} from './sandwormSceneData'
import { createSandwormCloudObjects } from './sandwormSplatMaterial'

export type SandwormMove = 'intro' | 'burrow_quake' | 'sky_dive' | 'rock_spit'
export type SandwormTrial = {
  move: SandwormMove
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

function makeSandFallStreakTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(235, 198, 138, 0.0)')
  g.addColorStop(0.25, 'rgba(232, 188, 122, 0.85)')
  g.addColorStop(0.75, 'rgba(198, 138, 72, 0.65)')
  g.addColorStop(1, 'rgba(168, 102, 46, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(18, 0, 28, 128)
  ctx.fillStyle = 'rgba(255, 232, 186, 0.72)'
  for (let i = 0; i < 18; i++) {
    const x = 14 + ((i * 19) % 36)
    const y = (i * 23) % 108
    ctx.fillRect(x, y, 2.5, 14 + (i % 8))
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

/**
 * Builds an oval radial mesh conforming 1:1 to `duneHeight(x, z) + 0.032`
 * so directional shadows from the Sandworm, 6 desert mountains, braziers, and heroes
 * fall naturally across both the flat front sand AND the elevated rear dunes!
 */
function buildContouredDuneShadowGeometry() {
  const rings = 22
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []

  // Center vertex
  positions.push(0, duneHeight(0, 0) + 0.032, 0)

  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, duneHeight(x, z) + 0.032, z)
    }
  }

  // Center fan
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs
    indices.push(0, 1 + next, 1 + s)
  }
  // Outer rings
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

export default function SandwormArena({
  slots,
  trial,
  hitAt = -Infinity,
  defeatedAt,
  sandstorm = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: SandwormTrial
  hitAt?: number
  defeatedAt?: number
  sandstorm?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getSandwormDioramaCloud(), [])
  const objs = useMemo(() => createSandwormCloudObjects(cloud), [cloud])

  // Articulated 3-segment Sandworm shadow proxy refs (synced directly to mLower, mMid, mHead!)
  const wormLowerProxyRef = useRef<Group>(null)
  const wormMidProxyRef = useRef<Group>(null)
  const wormHeadProxyRef = useRef<Group>(null)

  // Textures & shadow proxy geometries
  const sandPlumeTex = useMemo(
    () => makeSoftCircleTexture('rgba(232, 168, 96, 0.90)', 'rgba(188, 114, 54, 0.44)', 'rgba(130, 70, 32, 0.0)'),
    [],
  )
  const sandFallTex = useMemo(() => makeSandFallStreakTexture(), [])
  const duneShadowGeo = useMemo(() => buildContouredDuneShadowGeometry(), [])
  const shadowCasterMat = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  const wormTrunkGeo = useMemo(() => new CylinderGeometry(0.84, 0.88, 1.35, 10), [])
  const wormMidGeo = useMemo(() => new CylinderGeometry(0.92, 0.84, 1.25, 10), [])
  const wormHeadGeo = useMemo(() => new SphereGeometry(1.06, 12, 10), [])
  const rockProxyGeo = useMemo(() => new CylinderGeometry(0.38, 1.0, 1.0, 8), [])
  const brazierProxyGeo = useMemo(() => new CylinderGeometry(0.22, 0.28, 0.68, 8), [])

  // Flying jagged sandstone boulders + pebble shrapnel spat from the worm's circular mouth during rock_spit!
  const spitRockGeo = useMemo(() => new DodecahedronGeometry(0.18, 0), [])
  const spitRockMat = useMemo(
    () => new MeshStandardMaterial({ color: '#a86b3a', roughness: 0.88, metalness: 0.05, flatShading: true }),
    [],
  )
  const spitPebbleMat = useMemo(
    () => new MeshStandardMaterial({ color: '#c98e54', roughness: 0.92, metalness: 0.02, flatShading: true }),
    [],
  )
  const spitRocksData = useMemo(() => {
    const r = seeded(9511)
    // 3 main boulders (waves 0, 1, 2) + 9 companion smaller pebbles (3 per boulder)
    const list: { wave: number; isMain: boolean; launchAt: number; impactAt: number; spreadX: number; spreadY: number; arcH: number; scale: number; spinX: number; spinZ: number }[] = []
    const impacts = [1.08, 1.34, 1.60]
    for (let w = 0; w < 3; w++) {
      const imp = impacts[w]
      const launch = imp - 0.42
      list.push({
        wave: w,
        isMain: true,
        launchAt: launch,
        impactAt: imp,
        spreadX: (w - 1) * 0.14,
        spreadY: 0.72,
        arcH: 0.65 + (w === 1 ? 0.16 : 0),
        scale: 1.05 + r() * 0.25,
        spinX: 7 + r() * 5,
        spinZ: 6 + r() * 5,
      })
      for (let p = 0; p < 3; p++) {
        list.push({
          wave: w,
          isMain: false,
          launchAt: launch + 0.02 + p * 0.025,
          impactAt: imp + 0.03 + p * 0.04,
          spreadX: (r() - 0.5) * 0.72,
          spreadY: 0.42 + r() * 0.55,
          arcH: 0.50 + r() * 0.52,
          scale: 0.34 + r() * 0.24,
          spinX: 10 + r() * 9,
          spinZ: 9 + r() * 8,
        })
      }
    }
    return list
  }, [])
  const spitRockRefs = useRef<(Mesh | null)[]>([])

  // Base crater plumes
  const basePlumeCount = 14
  const basePlumeData = useMemo(() => {
    const r = seeded(8801)
    return Array.from({ length: basePlumeCount }, (_, i) => ({
      angle: (i / basePlumeCount) * Math.PI * 2 + r() * 0.35,
      dist: 0.72 + r() * 0.62,
      phase: r() * Math.PI * 2,
      speed: 0.38 + r() * 0.45,
      size: 1.45 + r() * 0.95,
    }))
  }, [])
  const basePlumeRefs = useRef<(Sprite | null)[]>([])
  const basePlumeMats = useMemo(
    () =>
      basePlumeData.map(
        () =>
          new SpriteMaterial({
            map: sandPlumeTex,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
            blending: NormalBlending,
            color: '#e5a45c',
          }),
      ),
    [basePlumeData, sandPlumeTex],
  )

  // Cascading sand waterfalls pouring down from the circular mouth edges during high breach
  const mouthFallCount = 16
  const mouthFallData = useMemo(() => {
    const r = seeded(9104)
    return Array.from({ length: mouthFallCount }, (_, i) => ({
      angle: (i / mouthFallCount) * Math.PI * 2 + (r() - 0.5) * 0.2,
      speed: 1.4 + r() * 0.9,
      phase: r(),
      width: 0.24 + r() * 0.20,
      height: 0.75 + r() * 0.55,
    }))
  }, [])
  const mouthFallRefs = useRef<(Sprite | null)[]>([])
  const mouthFallMats = useMemo(
    () =>
      mouthFallData.map(
        () =>
          new SpriteMaterial({
            map: sandFallTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: NormalBlending,
            color: '#f2c88c',
          }),
      ),
    [mouthFallData, sandFallTex],
  )

  // Sand bursts: hole eruption (burrow_quake & death), intro avalanche, sky_dive crash, belly_slam puff, quake geysers
  const burstCount = 26
  const burstData = useMemo(() => {
    const r = seeded(9317)
    return Array.from({ length: burstCount }, (_, i) => ({
      angle: (i / burstCount) * Math.PI * 2 + (r() - 0.5) * 0.3,
      dist: 0.6 + r() * 2.8,
      rise: 0.4 + r() * 1.35,
      size: 1.2 + r() * 1.4,
      phase: r() * Math.PI * 2,
    }))
  }, [])
  const burstRefs = useRef<(Sprite | null)[]>([])
  const burstMats = useMemo(
    () =>
      burstData.map(
        () =>
          new SpriteMaterial({
            map: sandPlumeTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: NormalBlending,
            color: '#eab26e',
          }),
      ),
    [burstData, sandPlumeTex],
  )

  // Environment Sandstorm billowing clouds strictly confined INSIDE the oval desert tabletop!
  const stormCount = 28
  const stormData = useMemo(() => {
    const r = seeded(9773)
    return Array.from({ length: stormCount }, () => {
      const zBase = (r() * 2 - 1) * (TABLE_RZ * 0.68)
      return {
        y: 0.32 + r() * 1.75,
        zBase,
        phase: r(),
        speed: 0.24 + r() * 0.26,
        swayFreq: 1.35 + r() * 1.15,
        bobFreq: 1.7 + r() * 1.25,
        swayAmp: 0.22 + r() * 0.28,
        size: 1.15 + r() * 1.15,
        tint: r() > 0.45 ? '#e6ad65' : '#cf8c46',
      }
    })
  }, [])
  const stormRefs = useRef<(Sprite | null)[]>([])
  const stormMats = useMemo(
    () =>
      stormData.map(
        (d) =>
          new SpriteMaterial({
            map: sandPlumeTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: NormalBlending,
            color: d.tint,
          }),
      ),
    [stormData, sandPlumeTex],
  )

  // 3 Concentric Seismic Earthquake Rings
  const quakeRingGeo = useMemo(() => new RingGeometry(0.66, 1.0, 48), [])
  const quakeRingRefs = useRef<(Mesh | null)[]>([])
  const quakeRingMats = useMemo(
    () =>
      [0, 1, 2].map(
        (idx) =>
          new MeshBasicMaterial({
            color: idx === 1 ? '#ffd88a' : '#e89642',
            transparent: true,
            opacity: 0,
            side: DoubleSide,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [],
  )

  // Reusable math scratchpad
  const scratch = useMemo(
    () => ({
      mWorld: new Matrix4(),
      mLower: new Matrix4(),
      mMid: new Matrix4(),
      mHead: new Matrix4(),
      mMawOuter: new Matrix4(),
      mMawInner: new Matrix4(),
      mPivot: new Matrix4(),
      mInvPivot: new Matrix4(),
      mRot: new Matrix4(),
      mScale: new Matrix4(),
      mTrans: new Matrix4(),
      q: new Quaternion(),
      e: new Euler(),
      vScale: new Vector3(1, 1, 1),
      vMawWorld: new Vector3(),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      sandPlumeTex.dispose()
      sandFallTex.dispose()
      duneShadowGeo.dispose()
      shadowCasterMat.dispose()
      wormTrunkGeo.dispose()
      wormMidGeo.dispose()
      wormHeadGeo.dispose()
      rockProxyGeo.dispose()
      brazierProxyGeo.dispose()
      spitRockGeo.dispose()
      spitRockMat.dispose()
      spitPebbleMat.dispose()
      quakeRingGeo.dispose()
      basePlumeMats.forEach((m) => m.dispose())
      mouthFallMats.forEach((m) => m.dispose())
      burstMats.forEach((m) => m.dispose())
      stormMats.forEach((m) => m.dispose())
      quakeRingMats.forEach((m) => m.dispose())
    }
  }, [
    objs,
    sandPlumeTex,
    sandFallTex,
    duneShadowGeo,
    shadowCasterMat,
    wormTrunkGeo,
    wormMidGeo,
    wormHeadGeo,
    rockProxyGeo,
    brazierProxyGeo,
    spitRockGeo,
    spitRockMat,
    spitPebbleMat,
    quakeRingGeo,
    basePlumeMats,
    mouthFallMats,
    burstMats,
    stormMats,
    quakeRingMats,
  ])

  const buildPivotTransform = (
    parent: Matrix4,
    pivot: readonly [number, number, number],
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
    out: Matrix4,
  ) => {
    const { mPivot, mInvPivot, mRot, mScale, e, q, vScale } = scratch
    mPivot.makeTranslation(pivot[0], pivot[1], pivot[2])
    mInvPivot.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
    e.set(rx, ry, rz, 'YXZ')
    q.setFromEuler(e)
    mRot.makeRotationFromQuaternion(q)
    vScale.set(sx, sy, sz)
    mScale.makeScale(vScale.x, vScale.y, vScale.z)
    out.copy(parent).multiply(mPivot).multiply(mRot).multiply(mScale).multiply(mInvPivot)
  }

  useFrame(({ clock }) => {
    const cfg = getDevRenderSettings()
    const now = performance.now()
    const t = reducedMotion ? 0 : clock.elapsedTime
    const shapeMode = SHAPE_INDEX[cfg.splatShape] ?? 0
    const isDead = defeatedAt !== undefined
    const deathAge = isDead ? Math.max(0, (now - defeatedAt) / 1000) : -1

    // Resolve target cluster center from live player slots
    let targetX = 0
    let targetZ = 1.05
    if (trial?.targetIndices?.length && slots.length) {
      let sx = 0
      let sz = 0
      let n = 0
      for (const idx of trial.targetIndices) {
        const s = slots[idx]
        if (s) {
          sx += s.position[0]
          sz += s.position[2]
          n++
        }
      }
      if (n > 0) {
        targetX = sx / n
        targetZ = sz / n
      }
    }

    // Default idle Dune Shai-Hulud looming pose
    let wormX = 0
    let wormY = reducedMotion ? 0 : Math.sin(t * 1.15) * 0.06
    let wormZ = SANDWORM_BASE_Z
    let wormYaw = reducedMotion ? 0 : Math.sin(t * 0.65) * 0.08
    let wormPitch = 0
    let wormScaleY = 1.0
    let midPitch = reducedMotion ? 0 : Math.sin(t * 1.45) * 0.04
    let midYaw = reducedMotion ? 0 : Math.cos(t * 0.9) * 0.06
    let headPitch = reducedMotion ? 0 : Math.sin(t * 1.7 + 0.5) * 0.05
    let headYaw = 0
    let mawDilate = reducedMotion ? 1.0 : 1.0 + 0.055 * Math.sin(t * 2.1)
    let mawSpin = reducedMotion ? 0 : Math.sin(t * 0.85) * 0.08
    let sandClipY = -0.32
    let quakeAmt = 0
    let collapseAmt = 0

    // VFX intensities
    let basePlumeBoost = 1.0
    let mouthFallAmt = 0
    let burstAmt = 0
    let burstCenterX = 0
    let burstCenterZ = SANDWORM_BASE_Z
    let burstSpread = 1.0
    let burstMode: 'avalanche' | 'dive' | 'quake' | 'hole' = 'avalanche'
    let burstProgress = 0
    const ringStates: { active: boolean; x: number; z: number; progress: number; maxRadius: number; opacity: number }[] = [
      { active: false, x: 0, z: SANDWORM_BASE_Z, progress: 0, maxRadius: 3.4, opacity: 0 },
      { active: false, x: 0, z: SANDWORM_BASE_Z, progress: 0, maxRadius: 3.4, opacity: 0 },
      { active: false, x: 0, z: SANDWORM_BASE_Z, progress: 0, maxRadius: 3.4, opacity: 0 },
    ]

    if (isDead) {
      // 3-PHASE DEATH CINEMATIC (NO PURPLE FX — ONLY BILLOWING HOLE SAND!):
      // Phase 1 (0.0 -> 1.45s): Mato kaatuu taaksepäin (falls backward heavily!)
      // Phase 2 (1.20 -> 2.95s): Valuu hitaasti takaisin hiekkareikään (slowly slides down into burrow hole!)
      // Phase 3 (2.75 -> 4.55s): Sand billows around hole as the treasure chest rises slowly out of the sand!
      const fallBack = SMOOTH(0.05, 1.45, deathAge)
      const slowDrain = SMOOTH(1.18, 2.95, deathAge)
      collapseAmt = slowDrain
      wormPitch = -fallBack * 0.92 - slowDrain * 0.16
      midPitch = -fallBack * 0.40
      headPitch = -fallBack * 0.28
      wormZ = SANDWORM_BASE_Z - fallBack * 0.36
      wormY = -slowDrain * 4.95
      mawDilate = 1.0 + 0.28 * Math.sin(clamp(deathAge / 1.35, 0, 1) * Math.PI)
      mawSpin = fallBack * 0.55
      sandClipY = -0.08
      quakeAmt = Math.max(
        0,
        (1 - SMOOTH(1.4, 2.85, deathAge)) * 0.85 + SMOOTH(2.70, 3.10, deathAge) * (1 - SMOOTH(3.9, 4.5, deathAge)) * 0.55,
      )
      basePlumeBoost = 1.0 + 3.0 * SMOOTH(0.0, 0.45, deathAge) * (1 - SMOOTH(2.9, 4.6, deathAge))

      // Continuous billowing sand puffing UP out of the burrow hole while worm drains in & chest rises!
      if (deathAge < 4.55) {
        const holeCycle = (deathAge * 0.72) % 1
        burstAmt = SMOOTH(0.05, 0.35, deathAge) * (1 - SMOOTH(3.65, 4.55, deathAge)) * 1.15
        burstCenterX = 0
        burstCenterZ = SANDWORM_BASE_Z + (deathAge > 2.65 ? 0.42 : 0)
        burstSpread = 1.05
        burstProgress = holeCycle
        burstMode = 'hole'
      }
      if (deathAge >= 1.15 && deathAge < 3.0) {
        const u = clamp((deathAge - 1.15) / 1.85, 0, 1)
        ringStates[0] = { active: true, x: 0, z: SANDWORM_BASE_Z, progress: 1 - u, maxRadius: 2.5, opacity: Math.sin(u * Math.PI) * 0.58 }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000
      const dur = (sandwormCombat[trial.move]?.durationMs ?? 4500) / 1000
      if (age >= 0 && age < dur) {
        if (trial.move === 'intro') {
          // 4-PHASE DUNE CINEMATIC INTRO (6.8s):
          sandClipY = -0.14
          const rumble = SMOOTH(0.05, 0.45, age) * (1 - SMOOTH(1.85, 2.45, age))
          const breachUp = SMOOTH(1.78, 2.95, age)
          const settleDown = SMOOTH(3.35, 4.75, age)
          const peakExtra = breachUp * (1 - settleDown) * 1.32

          wormY = -4.25 * (1 - breachUp) + peakExtra
          wormPitch = -0.26 * (1 - settleDown) * breachUp
          midPitch = -0.18 * (1 - settleDown) * breachUp
          headPitch = -0.22 * (1 - settleDown) * breachUp + 0.14 * settleDown * (1 - SMOOTH(5.1, 6.5, age))
          mawDilate = 1.0 + 0.24 * breachUp * (1 - SMOOTH(4.6, 6.2, age))
          mawSpin = breachUp * 0.45 * (1 - settleDown)

          quakeAmt = rumble * 0.9 + SMOOTH(1.75, 2.15, age) * (1 - SMOOTH(2.55, 3.3, age)) * 0.95
          basePlumeBoost = 1.0 + 2.8 * (rumble + breachUp * (1 - SMOOTH(4.8, 6.5, age)))
          mouthFallAmt = SMOOTH(2.05, 2.55, age) * (1 - SMOOTH(3.95, 4.85, age))

          if (age >= 0.25 && age < 1.85) {
            const p0 = ((age - 0.25) % 0.85) / 0.85
            ringStates[0] = { active: true, x: 0, z: SANDWORM_BASE_Z, progress: p0, maxRadius: 2.85, opacity: (1 - p0) * 0.52 }
          }
          if (age >= 3.30 && age < 6.45) {
            const avU = clamp((age - 3.30) / 2.85, 0, 1)
            burstAmt = SMOOTH(0.0, 0.18, avU) * (1 - SMOOTH(0.62, 1.0, avU))
            burstCenterX = 0
            burstCenterZ = SANDWORM_BASE_Z + 0.4
            burstSpread = 2.65
            burstProgress = avU
            burstMode = 'avalanche'
            ringStates[1] = { active: true, x: 0, z: SANDWORM_BASE_Z + 0.3, progress: avU, maxRadius: 4.5, opacity: (1 - avU) * 0.45 }
          }
        } else if (trial.move === 'burrow_quake') {
          // MOVE 1 (MAANJÄRISTYS):
          // 1) 0.0 -> 0.55s: Straightens its circular mouth STRAIGHT UP toward the sky!
          // 2) 0.48 -> 1.26s: Retracts straight down into its sand hole while sand billows UP out of the hole!
          // 3) 1.35s, 2.15s, 2.95s: 3 Earthquake shockwaves & sand geysers across all players!
          // 4) 3.45 -> 4.55s: Re-emerges straight out of its sand hole!
          sandClipY = -0.14
          const straightenUp = SMOOTH(0.04, 0.52, age) * (1 - SMOOTH(3.55, 4.45, age))
          const sinkDown = SMOOTH(0.46, 1.24, age)
          const riseBack = SMOOTH(3.45, 4.52, age)
          const underground = sinkDown * (1 - riseBack)

          // Pitch back so the forward-tilted circular maw aims STRAIGHT UP at the sky as it goes down!
          wormPitch = -0.34 * straightenUp
          midPitch = -0.28 * straightenUp
          headPitch = -0.46 * straightenUp
          wormY = -4.65 * underground
          mawDilate = 1.0 + 0.18 * straightenUp
          basePlumeBoost = 1.0 + 3.2 * (SMOOTH(0.35, 0.75, age) * (1 - SMOOTH(1.30, 1.65, age)) + riseBack * (1 - SMOOTH(4.2, 4.65, age)))

          // Sand billowing straight UP out of the burrow hole as worm slides underground (0.45s -> 1.35s)!
          if (age >= 0.42 && age < 1.38) {
            const u = clamp((age - 0.42) / 0.96, 0, 1)
            burstAmt = Math.sin(u * Math.PI) * 1.2
            burstCenterX = 0
            burstCenterZ = SANDWORM_BASE_Z
            burstSpread = 0.95
            burstProgress = u
            burstMode = 'hole'
          }

          // 3 distinct Earthquake shockwaves across the arena (1.35s, 2.15s, 2.95s)!
          const pulseTimes = sandwormCombat.burrow_quake.impactTimesMs.map((ms: number) => ms / 1000)
          let maxPulseEnv = 0
          pulseTimes.forEach((pt: number, idx: number) => {
            const pAge = age - pt
            if (pAge >= 0 && pAge < 0.95) {
              const u = pAge / 0.95
              ringStates[idx] = {
                active: true,
                x: (idx - 1) * 0.45,
                z: 0.65,
                progress: u,
                maxRadius: 3.9,
                opacity: (1 - u) * 0.82,
              }
              maxPulseEnv = Math.max(maxPulseEnv, 1 - u)
            }
          })
          quakeAmt = maxPulseEnv * 1.25
          if (age >= 1.32 && age < 3.65) {
            const cycle = ((age - 1.32) % 0.80) / 0.80
            burstAmt = Math.sin(cycle * Math.PI) * 0.95
            burstCenterX = 0
            burstCenterZ = 0.85
            burstSpread = 2.15
            burstProgress = cycle
            burstMode = 'quake'
          }
        } else if (trial.move === 'sky_dive') {
          // MOVE 2 (ILMASYÖKSY · 4 KOHDETTA):
          // Stays ANCHORED in its sand hole (NO jumping out of the ground!),
          // EXTENDS/STRETCHES tall into the sky, then CRASHES forward under its own massive weight onto 4 players!
          const aimYaw = clamp(Math.atan2(targetX, Math.max(0.8, targetZ - SANDWORM_BASE_Z)), -0.78, 0.78)
          const stretchTall = SMOOTH(0.08, 1.05, age) * (1 - SMOOTH(2.65, 4.10, age))
          const leanBack = SMOOTH(0.10, 0.95, age) * (1 - SMOOTH(1.05, 1.50, age))
          const crashDown = SMOOTH(1.12, 1.84, age) * (1 - SMOOTH(2.55, 3.95, age))
          const recover = SMOOTH(2.60, 4.20, age)

          // Base stays firmly rooted in the sand hole!
          wormX = 0
          wormZ = SANDWORM_BASE_Z
          wormY = 0.18 * stretchTall - 0.16 * crashDown
          wormScaleY = 1.0 + 0.58 * stretchTall // Stretches dramatically longer so its body reaches right onto the heroes!
          wormYaw = aimYaw * SMOOTH(0.08, 0.65, age) * (1 - recover)
          // Rears tall & slightly back, then flops/crashes forward flat (+1.28 rad) under its own colossal weight!
          wormPitch = -0.22 * leanBack + 1.26 * crashDown
          midPitch = -0.14 * leanBack + 0.24 * crashDown
          headPitch = -0.10 * leanBack + 0.18 * crashDown
          mawDilate = 1.0 + 0.28 * stretchTall
          mouthFallAmt = leanBack * 0.72
          sandClipY = -0.22

          // Massive sand crash wave right across the 4-hero cluster at impact (1.82s -> 3.15s)!
          const impAge = age - 1.82
          if (impAge >= 0 && impAge < 1.35) {
            const u = impAge / 1.35
            burstAmt = SMOOTH(0.0, 0.12, u) * (1 - SMOOTH(0.50, 1.0, u)) * 1.2
            burstCenterX = targetX
            burstCenterZ = targetZ - 0.12
            burstSpread = 2.05
            burstProgress = u
            burstMode = 'dive'
            quakeAmt = (1 - u) * 1.25
            ringStates[0] = { active: true, x: targetX, z: targetZ - 0.12, progress: u, maxRadius: 3.15, opacity: (1 - u) * 0.9 }
            if (impAge > 0.16) {
              const u2 = clamp((impAge - 0.16) / 1.15, 0, 1)
              ringStates[1] = { active: true, x: targetX, z: targetZ - 0.12, progress: u2, maxRadius: 3.85, opacity: (1 - u2) * 0.55 }
            }
          }
          basePlumeBoost = 1.0 + 2.2 * (stretchTall + crashDown)
        } else if (trial.move === 'rock_spit') {
          // MOVE 3 (KIVISYLKY · 3 KIVEÄ):
          // Worm turns toward 1 hero, inhales back briefly, then heaves forward 3 rapid times
          // spitting jagged sandstone boulders & flying pebble chunks straight out of its circular maw!
          const aimYaw = clamp(Math.atan2(targetX, Math.max(0.9, targetZ - SANDWORM_BASE_Z)), -0.78, 0.78)
          const aimEnv = SMOOTH(0.06, 0.45, age) * (1 - SMOOTH(2.25, 3.35, age))
          const inhale = SMOOTH(0.08, 0.58, age) * (1 - SMOOTH(0.60, 0.85, age))
          // 3 distinct recoil heaves right as each rock launches (0.66s, 0.92s, 1.18s)!
          const h0 = Math.exp(-Math.pow((age - 0.68) / 0.11, 2))
          const h1 = Math.exp(-Math.pow((age - 0.94) / 0.11, 2))
          const h2 = Math.exp(-Math.pow((age - 1.20) / 0.11, 2))
          const heave = h0 + h1 + h2

          wormYaw = aimYaw * aimEnv
          wormPitch = -0.26 * inhale + 0.24 * heave
          midPitch = -0.18 * inhale + 0.22 * heave
          headPitch = -0.14 * inhale + 0.20 * heave
          wormZ = SANDWORM_BASE_Z + 0.24 * heave
          mawDilate = 1.0 + 0.34 * Math.max(inhale, heave)
          mawSpin = heave * 0.55
          mouthFallAmt = Math.max(inhale, heave) * 0.55

          // Sand-shatter bursts right on the target hero on each of the 3 rock impacts (1.08s, 1.34s, 1.60s)!
          const rockImpacts = sandwormCombat.rock_spit.impactTimesMs.map((ms: number) => ms / 1000)
          let maxImpEnv = 0
          let latestImpU = 0
          rockImpacts.forEach((pt: number, idx: number) => {
            const pAge = age - pt
            if (pAge >= 0 && pAge < 0.72) {
              const u = pAge / 0.72
              ringStates[idx] = { active: true, x: targetX, z: targetZ, progress: u, maxRadius: 1.45, opacity: (1 - u) * 0.72 }
              if (1 - u > maxImpEnv) {
                maxImpEnv = 1 - u
                latestImpU = u
              }
            }
          })
          if (maxImpEnv > 0.02) {
            burstAmt = maxImpEnv * 0.95
            burstCenterX = targetX
            burstCenterZ = targetZ
            burstSpread = 0.85
            burstProgress = latestImpU
            burstMode = 'dive'
            quakeAmt = maxImpEnv * 0.55
          }
          basePlumeBoost = 1.0 + 1.15 * aimEnv
        }
      }
    }

    // Recoil flinch when player hits the Sandworm!
    const hitAge = (now - hitAt) / 1000
    let hitRecoil = 0
    if (hitAge >= 0 && hitAge < 0.42 && !reducedMotion && !isDead) {
      hitRecoil = Math.sin((hitAge / 0.42) * Math.PI)
      wormPitch -= hitRecoil * 0.15
      mawDilate += hitRecoil * 0.16
    }

    // Build hierarchical GPU matrices for the 5 Sandworm body & circular-maw groups!
    const { mWorld, mLower, mMid, mHead, mMawOuter, mMawInner, mTrans, mRot, mScale, e, q, vMawWorld } = scratch
    mTrans.makeTranslation(wormX, wormY, wormZ)
    e.set(wormPitch, wormYaw, 0, 'YXZ')
    q.setFromEuler(e)
    mRot.makeRotationFromQuaternion(q)
    mScale.makeScale(1, wormScaleY, 1)
    mWorld.copy(mTrans).multiply(mRot).multiply(mScale)
    mLower.copy(mWorld)

    buildPivotTransform(mLower, WORM_PIVOTS.MID, midPitch, midYaw, 0, 1, 1, 1, mMid)
    buildPivotTransform(mMid, WORM_PIVOTS.HEAD, headPitch, headYaw, 0, 1, 1, 1, mHead)
    buildPivotTransform(mHead, WORM_PIVOTS.MAW, 0, 0, mawSpin, mawDilate, mawDilate, 1.0, mMawOuter)
    buildPivotTransform(mHead, WORM_PIVOTS.MAW, 0, 0, -mawSpin * 1.4, 1 + (mawDilate - 1) * 1.25, 1 + (mawDilate - 1) * 1.25, 1.0, mMawInner)

    // Sync GPU matrices
    objs.groupMats[SANDWORM_GROUPS.WORM_LOWER].copy(mLower)
    objs.groupMats[SANDWORM_GROUPS.WORM_MID].copy(mMid)
    objs.groupMats[SANDWORM_GROUPS.WORM_HEAD].copy(mHead)
    objs.groupMats[SANDWORM_GROUPS.WORM_MAW_OUTER].copy(mMawOuter)
    objs.groupMats[SANDWORM_GROUPS.WORM_MAW_INNER].copy(mMawInner)

    // Keep BRAZIER_FLAME matrix strictly identity so Sivuvalot slider NEVER moves the lamps!
    objs.groupMats[SANDWORM_GROUPS.BRAZIER_FLAME].identity()

    // Sync articulated 3-segment Sandworm shadow proxies directly to GPU matrices!
    const showWormShadow = wormY > -3.1 && collapseAmt < 0.85
    if (wormLowerProxyRef.current) {
      wormLowerProxyRef.current.matrix.copy(mLower)
      wormLowerProxyRef.current.matrixWorldNeedsUpdate = true
      wormLowerProxyRef.current.visible = showWormShadow
    }
    if (wormMidProxyRef.current) {
      wormMidProxyRef.current.matrix.copy(mMid)
      wormMidProxyRef.current.matrixWorldNeedsUpdate = true
      wormMidProxyRef.current.visible = showWormShadow
    }
    if (wormHeadProxyRef.current) {
      wormHeadProxyRef.current.matrix.copy(mHead)
      wormHeadProxyRef.current.matrixWorldNeedsUpdate = true
      wormHeadProxyRef.current.visible = showWormShadow
    }

    // Active seismic ring pulse & Sivuvalot light intensity (PURE brightness — zero position shift!)
    const sideLight = cfg.streetLights
    const activeRing = ringStates.find((r) => r.active)
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const keyX = Math.cos(el) * Math.sin(az)
    const keyY = Math.sin(el)
    const keyZ = Math.cos(el) * Math.cos(az)

    for (const mat of [objs.table.mat, objs.boss.mat]) {
      const u = mat.uniforms
      u.uTime.value = t
      u.uShapeMode.value = shapeMode
      u.uKeyDir.value.set(keyX, keyY, keyZ).normalize()
      u.uLightLevels.value.set(cfg.keyIntensity, cfg.ambientFill, cfg.rimIntensity)
      u.uLocalColor.value[0].set('#ffae42').multiplyScalar(1.35 * sideLight)
      u.uLocalColor.value[1].set('#ff9a34').multiplyScalar(1.35 * sideLight)
      u.uSideLight.value = sideLight
      u.uSandClipY.value = sandClipY
      u.uWormCollapse.value = collapseAmt
      u.uPulseCenter.value.set(activeRing?.x ?? 0, 0.05, activeRing?.z ?? SANDWORM_BASE_Z)
      u.uPulseRadius.value = activeRing ? 0.55 + activeRing.progress * activeRing.maxRadius : 0
      u.uPulsePower.value = quakeAmt
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight

    // 1) Billowing base crater sand plumes
    for (let i = 0; i < basePlumeCount; i++) {
      const sp = basePlumeRefs.current[i]
      if (!sp) continue
      const d = basePlumeData[i]
      const drift = (t * d.speed + d.phase) % 1
      const r = d.dist + drift * 0.55 * Math.min(2.2, basePlumeBoost)
      sp.position.set(
        Math.cos(d.angle + t * 0.08) * r * 1.15,
        0.16 + drift * 0.92 * Math.min(1.8, basePlumeBoost),
        SANDWORM_BASE_Z + Math.sin(d.angle + t * 0.08) * r * 0.88 + 0.15,
      )
      const sc = d.size * (0.72 + drift * 0.65) * Math.min(1.65, 0.85 + basePlumeBoost * 0.28)
      sp.scale.set(sc, sc * 0.85, 1)
      basePlumeMats[i].opacity = Math.sin(drift * Math.PI) * clamp(0.28 * basePlumeBoost, 0.08, 0.68)
    }

    // 2) Sand waterfalls pouring straight off the circular mouth edges during high breach
    vMawWorld.set(WORM_PIVOTS.MAW[0], WORM_PIVOTS.MAW[1], WORM_PIVOTS.MAW[2]).applyMatrix4(mHead)

    // 2b) Flying jagged sandstone boulders & pebbles spat from circular maw during rock_spit!
    const rockSpitAge = !isDead && trial?.move === 'rock_spit' && !reducedMotion ? (now - trial.at) / 1000 : -1
    for (let i = 0; i < spitRocksData.length; i++) {
      const rockMesh = spitRockRefs.current[i]
      if (!rockMesh) continue
      const rd = spitRocksData[i]
      if (rockSpitAge >= rd.launchAt && rockSpitAge <= rd.impactAt + 0.22) {
        rockMesh.visible = true
        if (rockSpitAge <= rd.impactAt) {
          const u = clamp((rockSpitAge - rd.launchAt) / Math.max(0.05, rd.impactAt - rd.launchAt), 0, 1)
          const tx = targetX + rd.spreadX
          const tz = targetZ + (rd.isMain ? 0 : rd.spreadX * 0.45)
          const px = vMawWorld.x + (tx - vMawWorld.x) * u
          const pz = vMawWorld.z + (tz - vMawWorld.z) * u
          const py = vMawWorld.y + (rd.spreadY - vMawWorld.y) * u + 4 * u * (1 - u) * rd.arcH
          rockMesh.position.set(px, py, pz)
          rockMesh.rotation.set(rockSpitAge * rd.spinX, rockSpitAge * 4.5, rockSpitAge * rd.spinZ)
          rockMesh.scale.setScalar(rd.scale * (0.55 + 0.45 * SMOOTH(0, 0.2, u)))
        } else {
          // Shatter rebound chunks scattering quickly on impact!
          const post = (rockSpitAge - rd.impactAt) / 0.22
          const dirX = Math.cos(i * 2.1) * (rd.isMain ? 0.55 : 0.72)
          const dirZ = Math.sin(i * 2.1) * (rd.isMain ? 0.45 : 0.65)
          rockMesh.position.set(
            targetX + rd.spreadX + dirX * post,
            Math.max(0.08, rd.spreadY * (1 - post * 0.65) + Math.sin(post * Math.PI) * 0.35),
            targetZ + dirZ * post,
          )
          rockMesh.rotation.set(rockSpitAge * rd.spinX * 1.4, rockSpitAge * 6, rockSpitAge * rd.spinZ * 1.4)
          rockMesh.scale.setScalar(Math.max(0.01, rd.scale * (1 - post) * 0.65))
        }
      } else {
        rockMesh.visible = false
      }
    }
    for (let i = 0; i < mouthFallCount; i++) {
      const sp = mouthFallRefs.current[i]
      if (!sp) continue
      if (mouthFallAmt > 0.02) {
        const d = mouthFallData[i]
        const fallU = (t * d.speed + d.phase) % 1
        const rimR = 0.96
        const rx = Math.sin(d.angle) * rimR
        const ry = Math.cos(d.angle) * rimR * 0.78
        const dropY = fallU * (1.85 + Math.max(0, vMawWorld.y * 0.35))
        sp.visible = true
        sp.position.set(
          vMawWorld.x + rx * (1 + fallU * 0.32),
          Math.max(0.05, vMawWorld.y + ry - dropY),
          vMawWorld.z + 0.14 + fallU * 0.35,
        )
        sp.scale.set(d.width * (1 + fallU * 0.85), d.height * (0.65 + fallU * 0.85), 1)
        mouthFallMats[i].opacity = Math.sin(fallU * Math.PI) * mouthFallAmt * 0.82
      } else {
        sp.visible = false
        mouthFallMats[i].opacity = 0
      }
    }

    // 3) Hole sand billows / Arena avalanches / Belly slam puff / Sky dive crash / Quake geysers
    for (let i = 0; i < burstCount; i++) {
      const sp = burstRefs.current[i]
      if (!sp) continue
      if (burstAmt > 0.02) {
        const d = burstData[i]
        sp.visible = true
        if (burstMode === 'hole') {
          // Billowing sand churning straight UP and outward out of the burrow hole!
          const u = (burstProgress + (i / burstCount)) % 1
          const rad = 0.25 + u * (0.95 + d.dist * 0.32) * burstSpread
          const h = 0.14 + u * (1.35 + d.rise * 0.75)
          sp.position.set(
            burstCenterX + Math.cos(d.angle + t * 0.5) * rad,
            h,
            burstCenterZ + Math.sin(d.angle + t * 0.5) * rad * 0.85,
          )
          const sc = d.size * (0.75 + u * 1.05)
          sp.scale.set(sc * 1.15, sc * 0.95, 1)
          burstMats[i].opacity = Math.sin(u * Math.PI) * burstAmt * 0.68
        } else if (burstMode === 'avalanche') {
          const rad = 0.65 + burstProgress * d.dist * burstSpread
          const h = 0.18 + Math.sin(burstProgress * Math.PI) * d.rise * 0.72
          sp.position.set(
            burstCenterX + Math.cos(d.angle) * rad,
            h,
            burstCenterZ + Math.sin(d.angle) * rad * 0.92,
          )
          const sc = d.size * (0.8 + burstProgress * 1.1)
          sp.scale.set(sc * 1.25, sc * 0.82, 1)
          burstMats[i].opacity = burstAmt * 0.56
        } else if (burstMode === 'dive') {
          const rad = 0.2 + burstProgress * d.dist * 0.92
          const h = 0.15 + Math.sin(burstProgress * Math.PI) * (0.9 + d.rise * 0.95)
          sp.position.set(
            burstCenterX + Math.cos(d.angle) * rad,
            h,
            burstCenterZ + Math.sin(d.angle) * rad * 0.85,
          )
          const sc = d.size * (0.85 + burstProgress * 1.2)
          sp.scale.set(sc, sc * 0.95, 1)
          burstMats[i].opacity = burstAmt * 0.72
        } else {
          const gx = ((i / (burstCount - 1)) * 2 - 1) * 2.45
          const gz = 0.15 + Math.cos(((i / (burstCount - 1)) * 2 - 1) * 1.3) * 1.65
          sp.position.set(gx, 0.12 + Math.sin(burstProgress * Math.PI) * (0.65 + d.rise * 0.55), gz)
          const sc = d.size * (0.55 + burstProgress * 0.85)
          sp.scale.set(sc * 0.9, sc * 1.15, 1)
          burstMats[i].opacity = burstAmt * 0.62
        }
      } else {
        sp.visible = false
        burstMats[i].opacity = 0
      }
    }

    // 4) Environment Sandstorm billowing clouds swaying strictly INSIDE the oval desert tabletop!
    for (let i = 0; i < stormCount; i++) {
      const sp = stormRefs.current[i]
      if (!sp) continue
      if (sandstorm && !reducedMotion) {
        const d = stormData[i]
        const u = (t * d.speed + d.phase) % 1
        const sway = Math.sin(t * d.swayFreq + d.phase * Math.PI * 2)
        const bob = Math.cos(t * d.bobFreq + d.phase * Math.PI * 2)
        const z = clamp(d.zBase + sway * d.swayAmp, -TABLE_RZ * 0.74, TABLE_RZ * 0.74)
        const zNorm = z / (TABLE_RZ * 0.80)
        const halfX = TABLE_RX * 0.76 * Math.sqrt(Math.max(0.04, 1 - zNorm * zNorm))
        const x = (u * 2 - 1) * halfX
        const y = d.y + bob * 0.20 + Math.sin(u * Math.PI) * 0.16
        const nr = Math.hypot(x / (TABLE_RX * 0.84), z / (TABLE_RZ * 0.84))
        const edgeMask = 1 - SMOOTH(0.60, 0.88, nr)
        const lifeMask = Math.sin(u * Math.PI)
        const billow = 0.86 + 0.24 * Math.sin(t * 2.1 + d.phase * 10)
        sp.visible = edgeMask > 0.01
        sp.position.set(x, y, z)
        sp.scale.set(d.size * 1.42 * billow, d.size * 0.90 * billow, 1)
        stormMats[i].rotation = sway * 0.38
        stormMats[i].opacity = lifeMask * edgeMask * 0.58
      } else {
        sp.visible = false
        stormMats[i].opacity = 0
      }
    }

    // 5) 3 Seismic Earthquake Shockwave Rings
    for (let idx = 0; idx < 3; idx++) {
      const mesh = quakeRingRefs.current[idx]
      const st = ringStates[idx]
      if (!mesh) continue
      if (st.active) {
        mesh.visible = true
        mesh.position.set(st.x, 0.08 + idx * 0.004, st.z)
        const rad = 0.55 + st.progress * st.maxRadius
        mesh.scale.set(rad, rad, 1)
        quakeRingMats[idx].opacity = st.opacity
      } else {
        mesh.visible = false
        quakeRingMats[idx].opacity = 0
      }
    }
  })

  return (
    <group name="Hiekkamato-Dyynit-Areena">
      {/* Desert Dunes, Sandstone Cliffs, Fossils, Braziers & Sun inside 'table' ArenaArtLayer */}
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>

      {/* Colossal Articulated Dune Sandworm inside 'boss' ArenaArtLayer */}
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>

      {/* Atmospheric desert sun halo & warm brazier/crater glows */}
      <primitive object={objs.soft.mesh} />

      {/* Articulated 3-segment invisible Sandworm shadow-casting proxies */}
      <group ref={wormLowerProxyRef} matrixAutoUpdate={false}>
        <mesh position={[0, 0.15, -0.18]} geometry={wormTrunkGeo} material={shadowCasterMat} castShadow />
      </group>
      <group ref={wormMidProxyRef} matrixAutoUpdate={false}>
        <mesh position={[0, 1.25, 0.12]} geometry={wormMidGeo} material={shadowCasterMat} castShadow />
      </group>
      <group ref={wormHeadProxyRef} matrixAutoUpdate={false}>
        <mesh position={[0, 2.04, 0.38]} geometry={wormHeadGeo} material={shadowCasterMat} castShadow />
      </group>

      {/* Invisible shadow-casting proxies for all 6 sandstone desert mountains/spires! */}
      {DESERT_ROCKS.map((rk, i) => {
        const baseY = duneHeight(rk.x, rk.z) - 0.10
        return (
          <mesh
            key={`rock-shadow-${i}`}
            position={[rk.x + rk.tiltX * 0.5, baseY + rk.h * 0.5, rk.z - 0.06]}
            rotation={[0.06, 0, -rk.tiltX * 0.45]}
            scale={[rk.r, rk.h, rk.r]}
            geometry={rockProxyGeo}
            material={shadowCasterMat}
            castShadow
          />
        )
      })}

      {/* Invisible shadow-casting proxies for both flanking desert fire-braziers */}
      {seaBuoyPositions.map(([bx, bz], i) => (
        <mesh
          key={`brazier-shadow-${i}`}
          position={[bx, duneHeight(bx, bz) + 0.34, bz]}
          geometry={brazierProxyGeo}
          material={shadowCasterMat}
          castShadow
        />
      ))}

      {/* Contoured oval dune shadow receiver matching exact duneHeight(x, z) across the entire tabletop! */}
      <mesh geometry={duneShadowGeo} receiveShadow renderOrder={2}>
        <shadowMaterial transparent opacity={0.46} depthWrite={false} />
      </mesh>

      {/* Billowing crater sand plumes */}
      {basePlumeData.map((_, i) => (
        <sprite
          key={`sw-base-${i}`}
          ref={(el) => { basePlumeRefs.current[i] = el }}
          material={basePlumeMats[i]}
          renderOrder={8}
        />
      ))}

      {/* Cascading sand waterfalls pouring off the circular mouth edges during breach */}
      {mouthFallData.map((_, i) => (
        <sprite
          key={`sw-fall-${i}`}
          ref={(el) => { mouthFallRefs.current[i] = el }}
          material={mouthFallMats[i]}
          renderOrder={10}
        />
      ))}

      {/* Hole sand billows / Sand avalanche waves / Belly slam sand blast / Sky dive impact / Quake geysers */}
      {burstData.map((_, i) => (
        <sprite
          key={`sw-burst-${i}`}
          ref={(el) => { burstRefs.current[i] = el }}
          material={burstMats[i]}
          renderOrder={10}
        />
      ))}

      {/* Active Environment Sandstorm billowing clouds confined strictly inside the oval tabletop */}
      {stormData.map((_, i) => (
        <sprite
          key={`sw-storm-${i}`}
          ref={(el) => { stormRefs.current[i] = el }}
          material={stormMats[i]}
          renderOrder={11}
        />
      ))}

      {/* Flying jagged sandstone boulders & pebbles spat from circular maw during rock_spit */}
      {spitRocksData.map((rd, i) => (
        <mesh
          key={`sw-rock-${i}`}
          ref={(el) => { spitRockRefs.current[i] = el }}
          geometry={spitRockGeo}
          material={rd.isMain ? spitRockMat : spitPebbleMat}
          castShadow
          visible={false}
          renderOrder={9}
        />
      ))}

      {/* 3 Seismic Earthquake Shockwave Rings */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={`sw-ring-${idx}`}
          ref={(el) => { quakeRingRefs.current[idx] = el }}
          geometry={quakeRingGeo}
          material={quakeRingMats[idx]}
          position={[0, 0.08, SANDWORM_BASE_Z]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={9}
          visible={false}
        />
      ))}
    </group>
  )
}
