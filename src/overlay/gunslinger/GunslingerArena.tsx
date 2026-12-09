// Billy the Kid (Wild West Standoff Gunslinger) Raid Arena & Articulated Boss Controller
// - Splits table & boss into Pirstale ArenaArtLayer passes (full DevRenderPanel support!)
// - Hierarchical 7-group articulated 360° Wild West Gunslinger (body, cape, head+hat, 2 revolver arms, 2 walking legs)
// - Standoff Intro: animated walking legs striding out of rear desert haze + rolling tumbleweed
// - 4 Signature Moves:
//     1) quick_draw    — snaps revolver from hip holster & fires 3 rapid shots + rising barrel gunsmoke!
//     2) twin_stun     — fires BOTH revolvers simultaneously at 2 heroes (DMG + 2-round STUN) + dual barrel gunsmoke!
//     3) stare_down    — lowers hat brim, blazing crimson-amber eyes & dread shockwave (Pelko -30% DMG for 5 rounds!)
//     4) dual_barrage  — draws BOTH revolvers & sweeps rapid alternating fire across all players + dual barrel gunsmoke!
// - Western Duel Death: falls flat onto his back & STAYS lying dead on the arena floor in frontier dust (ZERO purple FX!)
// - Dual-option weather: confined swaying Sandstorm clouds OR animated ground raindrop splashes on the dirt road!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { gunslingerCombat } from '../../cards/gunslingerCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  getGunslingerDioramaCloud,
  GUNSLINGER_BASE_Z,
  GUNSLINGER_GROUPS,
  GUNSLINGER_PIVOTS,
  insideWesternOval,
  PORCH_LANTERN_POSITIONS,
  streetHeight,
  TABLE_RX,
  TABLE_RZ,
  WESTERN_BUILDINGS,
} from './gunslingerSceneData'
import { createGunslingerCloudObjects } from './gunslingerSplatMaterial'

export type GunslingerMove = 'intro' | 'quick_draw' | 'twin_stun' | 'stare_down' | 'dual_barrage'
export type GunslingerTrial = {
  move: GunslingerMove
  at: number
  targetIndices?: number[]
}

const BASE_SCALE = 0.84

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

function buildContouredStreetShadowGeometry() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []

  positions.push(0, streetHeight(0, 0) + 0.03, 0)

  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, streetHeight(x, z) + 0.03, z)
    }
  }

  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs
    indices.push(0, 1 + next, 1 + s)
  }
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

// Reusable math temporaries
const TMP_MAT = new Matrix4()
const TMP_P1 = new Matrix4()
const TMP_P2 = new Matrix4()
const TMP_Q = new Quaternion()
const TMP_E = new Euler()
const TMP_V = new Vector3()
const TMP_S = new Vector3(1, 1, 1)
const TMP_ORIGIN = new Vector3()
const TMP_TARGET = new Vector3()
const TMP_DIR = new Vector3()
const TMP_MUZZLE_R = new Vector3()
const TMP_MUZZLE_L = new Vector3()
const UP_VEC = new Vector3(0, 1, 0)

function pivotRotationMatrix(pivot: readonly [number, number, number], rx: number, ry: number, rz: number, out: Matrix4) {
  TMP_P1.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_E.set(rx, ry, rz, 'YXZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

const DUAL_SHOT_TIMES = [0.85, 1.05, 1.25, 1.45, 1.65, 1.85, 2.05, 2.25]

export default function GunslingerArena({
  slots,
  trial,
  hitAt = -Infinity,
  defeatedAt,
  sandstorm = false,
  rain = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: GunslingerTrial
  hitAt?: number
  defeatedAt?: number
  sandstorm?: boolean
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getGunslingerDioramaCloud(), [])
  const objs = useMemo(() => createGunslingerCloudObjects(cloud), [cloud])

  // Shadow proxy ref for Billy the Kid's silhouette
  const bossProxyRef = useRef<Group>(null)

  // Soft particle textures
  const dustTex = useMemo(
    () => makeSoftCircleTexture('rgba(230, 186, 128, 0.88)', 'rgba(186, 126, 70, 0.42)', 'rgba(132, 82, 42, 0.0)'),
    [],
  )
  const muzzleTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 250, 220, 1.0)', 'rgba(255, 178, 56, 0.82)', 'rgba(255, 92, 16, 0.0)'),
    [],
  )
  const dreadTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 96, 36, 0.72)', 'rgba(165, 34, 18, 0.34)', 'rgba(42, 12, 10, 0.0)'),
    [],
  )
  const gunSmokeTex = useMemo(
    () => makeSoftCircleTexture('rgba(225, 230, 236, 0.72)', 'rgba(170, 178, 188, 0.36)', 'rgba(120, 128, 138, 0.0)'),
    [],
  )

  const shadowGeo = useMemo(() => buildContouredStreetShadowGeometry(), [])
  const tracerGeo = useMemo(() => new CylinderGeometry(0.015, 0.022, 1.0, 6, 1, true), [])
  const ringGeo = useMemo(() => new RingGeometry(0.76, 1.0, 48), [])
  const splashRingGeo = useMemo(() => new RingGeometry(0.55, 1.0, 18), [])
  const splashDropGeo = useMemo(() => new SphereGeometry(0.024, 6, 6), [])

  // Muzzle flashes (right & left revolvers)
  const muzzleRRef = useRef<Sprite>(null)
  const muzzleLRef = useRef<Sprite>(null)

  // 4 reusable glowing bullet tracer beams
  const tracerRefs = useRef<(Mesh | null)[]>([])
  const tracerMats = useMemo(
    () =>
      Array.from(
        { length: 4 },
        () =>
          new MeshBasicMaterial({
            color: '#ffe89a',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
            side: DoubleSide,
          }),
      ),
    [],
  )

  // Expanding dread ring for Stare Down
  const dreadRingRef = useRef<Mesh>(null)
  const dreadRingMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ff5222',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )

  // Trailing curling barrel gunsmoke sprites (6 right barrel + 6 left barrel = 12)
  const smokeRefs = useRef<(Sprite | null)[]>([])
  const smokeMats = useMemo(
    () =>
      Array.from(
        { length: 12 },
        () =>
          new SpriteMaterial({
            map: gunSmokeTex,
            color: '#dfe5ec',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [gunSmokeTex],
  )

  // Burst dust / smoke / dread / stun spark puffs (16 sprites)
  const burstRefs = useRef<(Sprite | null)[]>([])
  const burstSeeds = useMemo(() => {
    const r = seeded(1884)
    return Array.from({ length: 16 }, () => ({
      angle: r() * Math.PI * 2,
      radius: 0.25 + r() * 0.95,
      speed: 0.65 + r() * 1.05,
      scale: 0.45 + r() * 0.75,
      phase: r() * Math.PI * 2,
    }))
  }, [])
  const burstMats = useMemo(
    () =>
      Array.from(
        { length: 16 },
        () =>
          new SpriteMaterial({
            map: dustTex,
            color: '#e5b880',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [dustTex],
  )

  // Confined swaying Sandstorm clouds strictly inside the oval tabletop!
  const stormRefs = useRef<(Sprite | null)[]>([])
  const stormSeeds = useMemo(() => {
    const r = seeded(7741)
    return Array.from({ length: 28 }, (_, i) => ({
      zNorm: (r() - 0.5) * 1.56,
      phase: r(),
      speed: 0.14 + r() * 0.18,
      baseY: 0.28 + r() * 1.15,
      scaleX: 1.15 + r() * 1.25,
      scaleY: 0.56 + r() * 0.52,
      swayAmp: 0.18 + r() * 0.22,
      swayFreq: 1.2 + r() * 1.3,
      rotSpeed: (r() - 0.5) * 0.45,
      shade: i % 3 === 0 ? '#e8b674' : i % 3 === 1 ? '#d49a58' : '#c08245',
    }))
  }, [])
  const stormMats = useMemo(
    () =>
      stormSeeds.map(
        (seed) =>
          new SpriteMaterial({
            map: dustTex,
            color: seed.shade,
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [dustTex, stormSeeds],
  )

  // Animated raindrop ground splashes (ripple rings + tiny bouncing beads strictly inside the oval tabletop!)
  const rainSplashRingRefs = useRef<(Mesh | null)[]>([])
  const rainSplashDropRefs = useRef<(Mesh | null)[]>([])
  const rainSplashSeeds = useMemo(() => {
    const r = seeded(4419)
    const list: { x: number; z: number; y: number; phase: number; rate: number; maxRad: number }[] = []
    let tries = 0
    while (list.length < 28 && tries < 300) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.88
      const z = (r() * 2 - 1) * TABLE_RZ * 0.88
      if (!insideWesternOval(x, z, 0.90)) continue
      // Skip directly under the solid building footprints
      if (Math.abs(x) > 2.22 && z < 0.65 && z > -2.95) continue
      list.push({
        x,
        z,
        y: streetHeight(x, z) + 0.036,
        phase: r(),
        rate: 1.35 + r() * 1.15,
        maxRad: 0.10 + r() * 0.09,
      })
    }
    return list
  }, [])
  const rainSplashRingMats = useMemo(
    () =>
      rainSplashSeeds.map(
        () =>
          new MeshBasicMaterial({
            color: '#c8e4ff',
            transparent: true,
            opacity: 0,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [rainSplashSeeds],
  )
  const rainSplashDropMats = useMemo(
    () =>
      rainSplashSeeds.map(
        () =>
          new MeshBasicMaterial({
            color: '#dff0ff',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
      ),
    [rainSplashSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      dustTex.dispose()
      muzzleTex.dispose()
      dreadTex.dispose()
      gunSmokeTex.dispose()
      shadowGeo.dispose()
      tracerGeo.dispose()
      ringGeo.dispose()
      splashRingGeo.dispose()
      splashDropGeo.dispose()
      for (const m of tracerMats) m.dispose()
      dreadRingMat.dispose()
      for (const m of smokeMats) m.dispose()
      for (const m of burstMats) m.dispose()
      for (const m of stormMats) m.dispose()
      for (const m of rainSplashRingMats) m.dispose()
      for (const m of rainSplashDropMats) m.dispose()
    }
  }, [
    objs, dustTex, muzzleTex, dreadTex, gunSmokeTex,
    shadowGeo, tracerGeo, ringGeo, splashRingGeo, splashDropGeo,
    tracerMats, dreadRingMat, smokeMats, burstMats, stormMats,
    rainSplashRingMats, rainSplashDropMats,
  ])

  // Matrices allocated once for hierarchical pose composition
  const mBody = useMemo(() => new Matrix4(), [])
  const mCape = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mArmR = useMemo(() => new Matrix4(), [])
  const mArmL = useMemo(() => new Matrix4(), [])
  const mLegR = useMemo(() => new Matrix4(), [])
  const mLegL = useMemo(() => new Matrix4(), [])
  const mTumble = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])

  const muzzleRMat = useMemo(
    () => new SpriteMaterial({ map: muzzleTex, color: '#ffe596', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
    [muzzleTex],
  )
  const muzzleLMat = useMemo(
    () => new SpriteMaterial({ map: muzzleTex, color: '#ffe596', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
    [muzzleTex],
  )
  useEffect(() => () => { muzzleRMat.dispose(); muzzleLMat.dispose() }, [muzzleRMat, muzzleLMat])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const now = performance.now()
    const cfg = getDevRenderSettings()

    // 1. Sync DevRenderPanel uniforms cleanly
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
      part.mat.uniforms.uLocalColor.value[0].set('#ffac45').multiplyScalar(1.2 * sideLight)
      part.mat.uniforms.uLocalColor.value[1].set('#ffa238').multiplyScalar(1.2 * sideLight)
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight

    // Porch oil lanterns stay pinned in place (ZERO position movement when sliding Sivuvalot!)
    objs.groupMats[GUNSLINGER_GROUPS.STATIC].identity()
    objs.groupMats[GUNSLINGER_GROUPS.LANTERN_GLOW].identity()

    // Hit flash on boss damage
    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Default heroic standoff pose (slightly scaled down to fit the Wild West street proportions!)
    const baseY = streetHeight(0, GUNSLINGER_BASE_Z)
    let bossX = 0
    let bossY = baseY
    let bossZ = GUNSLINGER_BASE_Z
    let bodyPitch = 0
    let bodyYaw = Math.sin(t * 0.55) * 0.04
    let bodyRoll = 0
    const bodyScale = BASE_SCALE

    let headPitch = 0.06 + Math.sin(t * 1.1) * 0.02
    let headYaw = Math.sin(t * 0.72) * 0.08
    let capeSwayX = Math.sin(t * 1.8) * 0.055 + (sandstorm ? 0.16 + Math.sin(t * 5.2) * 0.08 : 0)
    let capeSwayZ = Math.cos(t * 1.4) * 0.04

    // Articulated legs (0 = planted wide standoff stance)
    let legRPitch = 0
    let legLPitch = 0
    let legRRoll = 0
    let legLRoll = 0

    // Arms: +1.34 pitch drops arm straight down beside hip holster; 0.0 pitch aims revolver straight forward at +Z!
    let armRPitch = 1.34 + Math.sin(t * 1.6) * 0.03
    let armRYaw = -0.10
    let armLPitch = 1.36 + Math.sin(t * 1.5 + 1.1) * 0.03
    let armLYaw = 0.10

    let eyeGlow = 0.12 + 0.06 * Math.sin(t * 2.5)
    let pulsePower = 0
    let pulseRadius = 0
    let pulseColorHex = '#ff6b2b'

    let muzzleROpacity = 0
    let muzzleLOpacity = 0
    let dreadRingOpacity = 0
    let dreadRingScale = 1.0

    // Trailing barrel gunsmoke intensities (0..1) after shooting finishes
    let smokeRightAge = -1
    let smokeLeftAge = -1

    // Helper: pick target hero position
    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.55, 2.2]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.55, slot.position[2]]
    }

    // Reset tracer visibility
    for (let i = 0; i < tracerRefs.current.length; i++) {
      const m = tracerRefs.current[i]
      if (m) m.visible = false
      tracerMats[i].opacity = 0
    }
    // Reset burst sprites
    for (let i = 0; i < burstRefs.current.length; i++) {
      const sp = burstRefs.current[i]
      if (sp) sp.visible = false
      burstMats[i].opacity = 0
    }

    // Tumbleweed rolling cycle (plays during intro AND leisurely every 15s in idle!)
    const introAge = trial?.move === 'intro' ? (now - trial.at) / 1000 : -1
    const inIntro = introAge >= 0 && introAge < gunslingerCombat.intro.durationMs / 1000
    let tumbleVisible = false
    let tumbleU = 0
    if (inIntro && introAge < 3.6) {
      tumbleVisible = true
      tumbleU = clamp(introAge / 3.4, 0, 1)
    } else if (!defeatedAt && !reducedMotion) {
      const cycle = t % 15.0
      if (cycle < 4.5) {
        tumbleVisible = true
        tumbleU = cycle / 4.5
      }
    }
    if (tumbleVisible && !reducedMotion) {
      const tx = -2.35 + tumbleU * 4.70
      const tz = 0.28 + Math.sin(tumbleU * Math.PI * 2.2) * 0.34
      const hop = Math.abs(Math.sin(tumbleU * Math.PI * 5.5)) * 0.14
      const ty = streetHeight(tx, tz) + 0.25 + hop
      const fadeScale = Math.sin(tumbleU * Math.PI)
      const sScale = clamp(fadeScale * 2.8, 0.001, 1)
      TMP_E.set(tumbleU * 14.0, tumbleU * 3.5, -tumbleU * 18.0)
      TMP_Q.setFromEuler(TMP_E)
      TMP_S.set(sScale, sScale, sScale)
      mTumble.compose(TMP_V.set(tx, ty, tz), TMP_Q, TMP_S)
    } else {
      mTumble.makeScale(0.0001, 0.0001, 0.0001)
    }
    objs.groupMats[GUNSLINGER_GROUPS.TUMBLEWEED].copy(mTumble)

    // 2. Active Move or Death Animation
    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    if (deathAge >= 0) {
      // Western Duel Collapse Death Cinematic — falls flat onto his back & STAYS lying dead on the arena!
      if (reducedMotion) {
        bossZ = GUNSLINGER_BASE_Z - 0.58
        bossY = streetHeight(0, bossZ) + 0.14
        bodyPitch = -Math.PI / 2
        bodyYaw = -0.18
        armRPitch = 0.25
        armRYaw = -0.88
        armLPitch = 0.25
        armLYaw = 0.88
        eyeGlow = 0
      } else {
        const staggerU = SMOOTH(0.0, 0.52, deathAge)
        const fallU = SMOOTH(0.50, 1.65, deathAge)
        const bounceU = deathAge > 1.60 && deathAge < 2.15
          ? Math.sin((deathAge - 1.60) * 11) * Math.exp(-(deathAge - 1.60) * 7) * 0.06
          : 0

        bossZ = GUNSLINGER_BASE_Z - staggerU * 0.22 - fallU * 0.40
        bossY = streetHeight(0, bossZ) + 0.15 * fallU + bounceU
        // Falls straight backward flat onto his back (-Math.PI / 2) and STAYS lying dead on the arena!
        bodyPitch = -staggerU * 0.22 - fallU * (Math.PI / 2 - 0.22)
        bodyYaw = staggerU * 0.14 - fallU * 0.30
        bodyRoll = fallU * 0.06
        headPitch = -0.25 * staggerU - 0.15 * fallU
        armRPitch = 1.25 - staggerU * 0.72 - fallU * 0.28
        armRYaw = -0.10 - staggerU * 0.35 - fallU * 0.52
        armLPitch = 1.25 - staggerU * 0.65 - fallU * 0.32
        armLYaw = 0.10 + staggerU * 0.35 + fallU * 0.52
        legRPitch = -0.06 * fallU
        legLPitch = 0.08 * fallU
        legRRoll = -0.10 * fallU
        legLRoll = 0.12 * fallU
        capeSwayX = 0.15 * staggerU - 0.18 * fallU
        eyeGlow = Math.max(0, 0.75 * (1 - SMOOTH(0.25, 1.1, deathAge)))

        // Billowing sunlit frontier dust clouds kicking up when Billy the Kid hits the dirt!
        if (deathAge > 1.25 && deathAge < 3.15) {
          const dustU = clamp((deathAge - 1.25) / 1.9, 0, 1)
          for (let i = 0; i < 12; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const seed = burstSeeds[i]
            const life = clamp(dustU * 1.35 - (i % 4) * 0.10, 0, 1)
            sp.visible = life > 0.01 && life < 0.99
            const r = 0.25 + life * seed.radius * 1.45
            sp.position.set(
              Math.cos(seed.angle) * r,
              baseY + 0.14 + life * 0.78,
              GUNSLINGER_BASE_Z - 1.05 + Math.sin(seed.angle) * r * 0.85,
            )
            const sc = (0.45 + life * 1.05) * seed.scale
            sp.scale.set(sc, sc * 0.78, 1)
            burstMats[i].map = dustTex
            burstMats[i].color.set('#dfb176')
            burstMats[i].opacity = Math.sin(life * Math.PI) * 0.56
          }
        }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000
      if (trial.move === 'intro' && age >= 0 && age < gunslingerCombat.intro.durationMs / 1000) {
        // Standoff Intro: walks forward with animated striding legs while firing alternating warning shots into the sky!
        const walkU = SMOOTH(0.12, 2.38, age)
        const walkAmp = SMOOTH(0.08, 0.35, age) * (1 - SMOOTH(2.05, 2.48, age))
        const stride = Math.sin(age * 7.2)
        bossZ = GUNSLINGER_BASE_Z - 1.45 * (1 - walkU)
        bossY = streetHeight(0, bossZ) + Math.abs(stride) * 0.048 * walkAmp
        bodyRoll = stride * 0.045 * walkAmp
        bodyYaw = stride * 0.055 * walkAmp
        // Opposite leg swings around hip pivots!
        legRPitch = stride * 0.44 * walkAmp
        legLPitch = -stride * 0.44 * walkAmp

        // Raise BOTH revolvers high skyward (-1.32 rad pitch = straight UP!) during walk (0.35..2.35s) and fire alternating air shots!
        const airRaise = SMOOTH(0.30, 0.58, age) * (1 - SMOOTH(2.12, 2.52, age))
        const airShots: [number, boolean][] = [
          [0.68, true],
          [1.08, false],
          [1.48, true],
          [1.88, false],
        ]
        let airRecoilR = 0
        let airRecoilL = 0
        for (let sIdx = 0; sIdx < airShots.length; sIdx++) {
          const [shotT, isRight] = airShots[sIdx]
          const dt = age - shotT
          if (dt >= 0 && dt < 0.22) {
            const kick = Math.sin((dt / 0.22) * Math.PI)
            if (isRight) airRecoilR = Math.max(airRecoilR, kick)
            else airRecoilL = Math.max(airRecoilL, kick)
            if (dt < 0.095) {
              if (isRight) muzzleROpacity = Math.max(muzzleROpacity, 1 - dt / 0.095)
              else muzzleLOpacity = Math.max(muzzleLOpacity, 1 - dt / 0.095)
            }
          }
          // Upward glowing bullet tracer streaking into the desert sky!
          if (dt >= 0 && dt < 0.24) {
            const trMesh = tracerRefs.current[sIdx]
            if (trMesh) {
              const frac = clamp(dt / 0.14, 0, 1)
              const startX = bossX + (isRight ? -0.34 : 0.34)
              const startY = bossY + 2.05
              const startZ = bossZ + 0.10
              TMP_ORIGIN.set(startX, startY, startZ)
              TMP_TARGET.set(startX + (isRight ? -0.22 : 0.22), startY + 3.4, startZ + 0.15)
              TMP_DIR.subVectors(TMP_TARGET, TMP_ORIGIN)
              const dist = TMP_DIR.length()
              const headF = Math.min(1, frac * 1.2)
              const tailF = Math.max(0, headF - 0.38)
              const segLen = Math.max(0.15, (headF - tailF) * dist)
              trMesh.position.lerpVectors(TMP_ORIGIN, TMP_TARGET, (headF + tailF) * 0.5)
              TMP_DIR.normalize()
              trMesh.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR)
              trMesh.scale.set(1.15, segLen, 1.15)
              trMesh.visible = true
              tracerMats[sIdx].opacity = (1 - dt / 0.24) * 0.92
            }
          }
        }
        // Curling barrel gunsmoke rises from both revolvers right after the air shots!
        if (age >= 1.95 && age <= 3.75) {
          smokeRightAge = age - 1.95
          smokeLeftAge = age - 1.95
        }
        armRPitch = 1.32 * (1 - airRaise) + (-1.34 - airRecoilR * 0.18) * airRaise
        armRYaw = -0.16 * airRaise
        armLPitch = 1.34 * (1 - airRaise) + (-1.34 - airRecoilL * 0.18) * airRaise
        armLYaw = 0.16 * airRaise

        // Tips cowboy hat brim down once planted in standoff position
        const tipU = SMOOTH(2.55, 3.45, age) * (1 - SMOOTH(4.45, 5.2, age) * 0.55)
        headPitch = 0.05 - 0.18 * airRaise + tipU * 0.20
        capeSwayX = 0.16 * walkAmp + 0.08 + Math.sin(age * 3.0) * 0.08
        eyeGlow = 0.15 + tipU * 0.65
      } else if (trial.move === 'quick_draw' && age >= 0 && age < gunslingerCombat.quick_draw.durationMs / 1000) {
        // Quick Draw (Pikaveto — 3 rapid fanned shots at 0.88s, 1.14s, 1.40s + curling barrel smoke after!)
        const shotTimes = gunslingerCombat.quick_draw.impactTimesMs.map((ms) => ms / 1000)
        const crouchU = SMOOTH(0.0, 0.55, age) * (1 - SMOOTH(2.45, 3.15, age))
        const drawU = SMOOTH(0.56, 0.80, age) * (1 - SMOOTH(2.55, 3.25, age))

        bossY = baseY - crouchU * 0.08
        bodyPitch = crouchU * 0.11
        bodyYaw = 0.18 * drawU
        capeSwayX = 0.22 * drawU + Math.sin(age * 10) * 0.06 * drawU

        const targets =
          trial.targetIndices && trial.targetIndices.length > 0
            ? trial.targetIndices
            : slots.length >= 3
              ? [0, Math.floor(slots.length / 2), slots.length - 1]
              : [0]

        let aimIdx = targets[0] ?? 0
        if (age >= shotTimes[2] - 0.12) aimIdx = targets[Math.min(2, targets.length - 1)] ?? aimIdx
        else if (age >= shotTimes[1] - 0.12) aimIdx = targets[Math.min(1, targets.length - 1)] ?? aimIdx

        const aimPos = getSlotPos(aimIdx)
        const targetYaw = clamp(Math.atan2(aimPos[0] - (bossX - 0.32), aimPos[2] - bossZ), -0.88, 0.88)

        let recoil = 0
        for (let sIdx = 0; sIdx < shotTimes.length; sIdx++) {
          const dt = age - shotTimes[sIdx]
          if (dt >= 0 && dt < 0.22) {
            const kick = Math.sin((dt / 0.22) * Math.PI)
            recoil = Math.max(recoil, kick)
            if (dt < 0.095) muzzleROpacity = Math.max(muzzleROpacity, 1 - dt / 0.095)
          }
          if (dt >= 0 && dt < 0.26) {
            const trMesh = tracerRefs.current[sIdx]
            const tPos = getSlotPos(targets[Math.min(sIdx, targets.length - 1)] ?? 0)
            if (trMesh) {
              const frac = clamp(dt / 0.11, 0, 1)
              const startX = bossX - 0.32 + Math.sin(targetYaw) * 0.72
              const startY = bossY + 1.38
              const startZ = bossZ + 0.72
              TMP_ORIGIN.set(startX, startY, startZ)
              TMP_TARGET.set(tPos[0], tPos[1], tPos[2])
              TMP_DIR.subVectors(TMP_TARGET, TMP_ORIGIN)
              const dist = TMP_DIR.length()
              if (dist > 0.1) {
                const headF = Math.min(1, frac * 1.15)
                const tailF = Math.max(0, headF - 0.42)
                const segLen = Math.max(0.15, (headF - tailF) * dist)
                trMesh.position.lerpVectors(TMP_ORIGIN, TMP_TARGET, (headF + tailF) * 0.5)
                TMP_DIR.normalize()
                trMesh.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR)
                trMesh.scale.set(1.1, segLen, 1.1)
                trMesh.visible = true
                tracerMats[sIdx].opacity = (1 - dt / 0.26) * 0.95
              }
            }
            const puff = burstRefs.current[sIdx]
            if (puff && dt > 0.05) {
              const pU = clamp((dt - 0.05) / 0.21, 0, 1)
              puff.visible = true
              puff.position.set(tPos[0], tPos[1] + pU * 0.22, tPos[2])
              const sc = 0.42 + pU * 0.72
              puff.scale.set(sc, sc, 1)
              burstMats[sIdx].map = muzzleTex
              burstMats[sIdx].color.set('#ffcf75')
              burstMats[sIdx].opacity = (1 - pU) * 0.85
            }
          }
        }

        // Right barrel smokes gently after final shot (1.44s -> 3.35s)!
        if (age >= 1.44 && age <= 3.35) {
          smokeRightAge = age - 1.44
        }

        const holsterSnap = SMOOTH(0.0, 0.45, age) * (1 - SMOOTH(0.55, 0.76, age))
        armRPitch = 1.34 * (1 - drawU) + holsterSnap * 0.14 - recoil * 0.26
        armRYaw = targetYaw * drawU - bodyYaw * drawU
        armLPitch = 1.36 + crouchU * 0.06
        headPitch = 0.10 * drawU
        headYaw = targetYaw * 0.45 * drawU
        eyeGlow = 0.25 + drawU * 0.55
      } else if (trial.move === 'twin_stun' && age >= 0 && age < gunslingerCombat.twin_stun.durationMs / 1000) {
        // Twin Stun (Tuplalaukaus — fires BOTH revolvers at the EXACT SAME TIME at 2 targets -> DMG + 2-round STUN!)
        const drawU = SMOOTH(0.32, 0.72, age) * (1 - SMOOTH(2.45, 3.20, age))
        const crouchU = SMOOTH(0.0, 0.50, age) * (1 - SMOOTH(2.50, 3.20, age))
        const dt = age - gunslingerCombat.twin_stun.impactMs / 1000

        bossY = baseY - crouchU * 0.09
        bossZ = GUNSLINGER_BASE_Z + drawU * 0.18
        bodyPitch = crouchU * 0.08
        capeSwayX = 0.28 * drawU + Math.sin(age * 8) * 0.05 * drawU

        const targets =
          trial.targetIndices && trial.targetIndices.length > 0
            ? trial.targetIndices
            : slots.length >= 2
              ? [0, slots.length - 1]
              : [0]
        const posR = getSlotPos(targets[0] ?? 0)
        const posL = getSlotPos(targets[Math.min(1, targets.length - 1)] ?? 0)
        const yawR = clamp(Math.atan2(posR[0] - (bossX - 0.32), posR[2] - bossZ), -0.88, 0.88)
        const yawL = clamp(Math.atan2(posL[0] - (bossX + 0.32), posL[2] - bossZ), -0.88, 0.88)

        let recoil = 0
        if (dt >= 0 && dt < 0.26) {
          recoil = Math.sin((dt / 0.26) * Math.PI)
          if (dt < 0.11) {
            const mOp = 1 - dt / 0.11
            muzzleROpacity = mOp
            muzzleLOpacity = mOp
          }
          // Dual simultaneous tracers!
          const pairs: [number, [number, number, number], number][] = [
            [0, posR, -0.32],
            [1, posL, 0.32],
          ]
          for (const [trIdx, tPos, xOff] of pairs) {
            const trMesh = tracerRefs.current[trIdx]
            if (trMesh) {
              const frac = clamp(dt / 0.11, 0, 1)
              TMP_ORIGIN.set(bossX + xOff, bossY + 1.38, bossZ + 0.72)
              TMP_TARGET.set(tPos[0], tPos[1], tPos[2])
              TMP_DIR.subVectors(TMP_TARGET, TMP_ORIGIN)
              const dist = TMP_DIR.length()
              if (dist > 0.1) {
                const headF = Math.min(1, frac * 1.18)
                const tailF = Math.max(0, headF - 0.45)
                const segLen = Math.max(0.15, (headF - tailF) * dist)
                trMesh.position.lerpVectors(TMP_ORIGIN, TMP_TARGET, (headF + tailF) * 0.5)
                TMP_DIR.normalize()
                trMesh.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR)
                trMesh.scale.set(1.35, segLen, 1.35)
                trMesh.visible = true
                tracerMats[trIdx].opacity = (1 - dt / 0.26) * 0.98
              }
            }
            const puff = burstRefs.current[trIdx]
            if (puff && dt > 0.04) {
              const pU = clamp((dt - 0.04) / 0.22, 0, 1)
              puff.visible = true
              puff.position.set(tPos[0], tPos[1] + 0.15 + pU * 0.28, tPos[2])
              const sc = 0.55 + pU * 0.85
              puff.scale.set(sc, sc, 1)
              burstMats[trIdx].map = muzzleTex
              burstMats[trIdx].color.set('#ffe46e')
              burstMats[trIdx].opacity = (1 - pU) * 0.92
            }
          }
        }

        // BOTH barrels smoke gracefully after the synchronized double shot!
        if (dt >= 0.10 && age <= 3.25) {
          smokeRightAge = dt - 0.10
          smokeLeftAge = dt - 0.10
        }

        armRPitch = 1.34 * (1 - drawU) - recoil * 0.30
        armRYaw = yawR * drawU
        armLPitch = 1.34 * (1 - drawU) - recoil * 0.30
        armLYaw = yawL * drawU
        headPitch = 0.12 * drawU
        eyeGlow = 0.30 + drawU * 0.72
      } else if (trial.move === 'stare_down' && age >= 0 && age < gunslingerCombat.stare_down.durationMs / 1000) {
        // Stare Down (Tuijotus — Fear debuff -30% DMG for next 5 full rounds!)
        const buildU = SMOOTH(0.0, 1.15, age) * (1 - SMOOTH(2.35, 3.10, age))
        const burstAge = age - 1.38
        bossZ = GUNSLINGER_BASE_Z + buildU * 0.28
        bossY = streetHeight(0, bossZ) - buildU * 0.04
        bodyPitch = buildU * 0.12
        headPitch = 0.06 + buildU * 0.22
        headYaw = Math.sin(age * 2.4) * 0.04
        armRPitch = 1.34 + buildU * 0.06
        armRYaw = -0.14 * buildU
        armLPitch = 1.36 + buildU * 0.06
        armLYaw = 0.14 * buildU
        capeSwayX = 0.18 * buildU + Math.sin(age * 6.5) * 0.08 * buildU
        eyeGlow = 0.2 + buildU * 1.15

        if (burstAge >= 0 && burstAge < 1.55) {
          const u = clamp(burstAge / 1.55, 0, 1)
          pulsePower = Math.sin(u * Math.PI) * 1.15
          pulseRadius = 0.45 + u * 5.2
          pulseColorHex = '#ff441a'
          dreadRingOpacity = (1 - u) * 0.72
          dreadRingScale = 0.55 + u * 4.8

          for (let i = 0; i < 10; i++) {
            const sp = burstRefs.current[i]
            if (!sp) continue
            const seed = burstSeeds[i]
            const a = -1.15 + (i / 9) * 2.3
            const r = 0.8 + u * 3.9
            sp.visible = true
            sp.position.set(Math.sin(a) * r * 0.85, 0.32 + Math.sin(u * Math.PI) * 0.45, GUNSLINGER_BASE_Z + Math.cos(a) * r)
            const sc = (0.75 + u * 0.95) * seed.scale
            sp.scale.set(sc, sc * 0.72, 1)
            burstMats[i].map = dreadTex
            burstMats[i].color.set('#ff5c28')
            burstMats[i].opacity = Math.sin(u * Math.PI) * 0.46
          }
        }
      } else if (trial.move === 'dual_barrage' && age >= 0 && age < gunslingerCombat.dual_barrage.durationMs / 1000) {
        // Dual Barrage (Tuplarevolverit — Ultimate AoE firing BOTH revolvers across all living players + smoking barrels!)
        const drawU = SMOOTH(0.45, 0.78, age) * (1 - SMOOTH(3.25, 3.95, age))
        const crouchU = SMOOTH(0.0, 0.55, age) * (1 - SMOOTH(3.30, 3.95, age))
        bossY = baseY - crouchU * 0.10
        bossZ = GUNSLINGER_BASE_Z + drawU * 0.24
        bodyPitch = crouchU * 0.09
        capeSwayX = 0.34 * drawU + Math.sin(age * 12) * 0.08 * drawU

        const sweepPhase = clamp((age - 0.78) / 1.75, 0, 1)
        const baseRYaw = -0.68 + sweepPhase * 1.25
        const baseLYaw = 0.68 - sweepPhase * 1.25

        let recoilR = 0
        let recoilL = 0
        let activeTracer = 0

        for (let sIdx = 0; sIdx < DUAL_SHOT_TIMES.length; sIdx++) {
          const dt = age - DUAL_SHOT_TIMES[sIdx]
          const isRight = sIdx % 2 === 0
          if (dt >= 0 && dt < 0.20) {
            const kick = Math.sin((dt / 0.20) * Math.PI)
            if (isRight) recoilR = Math.max(recoilR, kick)
            else recoilL = Math.max(recoilL, kick)
            if (dt < 0.09) {
              if (isRight) muzzleROpacity = Math.max(muzzleROpacity, 1 - dt / 0.09)
              else muzzleLOpacity = Math.max(muzzleLOpacity, 1 - dt / 0.09)
            }
          }

          if (dt >= 0 && dt < 0.24 && activeTracer < 4) {
            const trMesh = tracerRefs.current[activeTracer]
            const slotIdx = slots.length ? Math.floor((sIdx / DUAL_SHOT_TIMES.length) * slots.length) : 0
            const tPos = getSlotPos(slotIdx)
            if (trMesh) {
              const frac = clamp(dt / 0.11, 0, 1)
              const startX = bossX + (isRight ? -0.32 : 0.32)
              const startY = bossY + 1.38
              const startZ = bossZ + 0.74
              TMP_ORIGIN.set(startX, startY, startZ)
              TMP_TARGET.set(tPos[0], tPos[1], tPos[2])
              TMP_DIR.subVectors(TMP_TARGET, TMP_ORIGIN)
              const dist = TMP_DIR.length()
              if (dist > 0.1) {
                const headF = Math.min(1, frac * 1.2)
                const tailF = Math.max(0, headF - 0.44)
                const segLen = Math.max(0.15, (headF - tailF) * dist)
                trMesh.position.lerpVectors(TMP_ORIGIN, TMP_TARGET, (headF + tailF) * 0.5)
                TMP_DIR.normalize()
                trMesh.quaternion.setFromUnitVectors(UP_VEC, TMP_DIR)
                trMesh.scale.set(1.2, segLen, 1.2)
                trMesh.visible = true
                tracerMats[activeTracer].opacity = (1 - dt / 0.24) * 0.96
              }
            }
            const puff = burstRefs.current[sIdx % 12]
            if (puff && dt > 0.04) {
              const pU = clamp((dt - 0.04) / 0.20, 0, 1)
              puff.visible = true
              puff.position.set(tPos[0], tPos[1] + pU * 0.28, tPos[2])
              const sc = 0.48 + pU * 0.85
              puff.scale.set(sc, sc, 1)
              burstMats[sIdx % 12].map = muzzleTex
              burstMats[sIdx % 12].color.set('#ffbb52')
              burstMats[sIdx % 12].opacity = (1 - pU) * 0.88
            }
            activeTracer++
          }
        }

        // BOTH barrels smoke after the barrage finishes (2.28s -> 4.05s)!
        if (age >= 2.28 && age <= 4.05) {
          smokeRightAge = age - 2.28
          smokeLeftAge = age - 2.28
        }

        armRPitch = 1.34 * (1 - drawU) - recoilR * 0.24
        armRYaw = baseRYaw * drawU
        armLPitch = 1.34 * (1 - drawU) - recoilL * 0.24
        armLYaw = baseLYaw * drawU
        headPitch = 0.14 * drawU
        bodyYaw = Math.sin(age * 9.0) * 0.07 * drawU
        eyeGlow = 0.35 + drawU * 0.90

        if (age > 0.85 && age < 2.65) {
          pulsePower = 0.55 * (1 - Math.abs(sweepPhase - 0.5) * 1.4)
          pulseRadius = 1.1 + sweepPhase * 3.8
          pulseColorHex = '#ffaa38'
        }
      }
    }

    // 3. Compose hierarchical Billy the Kid group matrices!
    TMP_E.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
    TMP_Q.setFromEuler(TMP_E)
    TMP_S.set(bodyScale, bodyScale, bodyScale)
    mBody.compose(TMP_V.set(bossX, bossY, bossZ), TMP_Q, TMP_S)

    // Cape follows body with billow around shoulder cape pivot
    pivotRotationMatrix(GUNSLINGER_PIVOTS.CAPE, capeSwayX, 0, capeSwayZ, mTmpLocal)
    mCape.copy(mBody).multiply(mTmpLocal)

    // Head + Cowboy Hat follows body around neck pivot
    pivotRotationMatrix(GUNSLINGER_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
    mHead.copy(mBody).multiply(mTmpLocal)

    // Right & Left Arms + Revolvers
    pivotRotationMatrix(GUNSLINGER_PIVOTS.ARM_R, armRPitch, armRYaw, 0, mTmpLocal)
    mArmR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GUNSLINGER_PIVOTS.ARM_L, armLPitch, armLYaw, 0, mTmpLocal)
    mArmL.copy(mBody).multiply(mTmpLocal)

    // Right & Left Articulated Walking Legs around hip pivots!
    pivotRotationMatrix(GUNSLINGER_PIVOTS.LEG_R, legRPitch, 0, legRRoll, mTmpLocal)
    mLegR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(GUNSLINGER_PIVOTS.LEG_L, legLPitch, 0, legLRoll, mTmpLocal)
    mLegL.copy(mBody).multiply(mTmpLocal)

    objs.groupMats[GUNSLINGER_GROUPS.BODY].copy(mBody)
    objs.groupMats[GUNSLINGER_GROUPS.CAPE].copy(mCape)
    objs.groupMats[GUNSLINGER_GROUPS.HEAD_HAT].copy(mHead)
    objs.groupMats[GUNSLINGER_GROUPS.ARM_R_GUN].copy(mArmR)
    objs.groupMats[GUNSLINGER_GROUPS.ARM_L_GUN].copy(mArmL)
    objs.groupMats[GUNSLINGER_GROUPS.LEG_R].copy(mLegR)
    objs.groupMats[GUNSLINGER_GROUPS.LEG_L].copy(mLegL)

    // Sync shadow proxy cleanly to Billy the Kid's body transform (even while lying dead!)
    if (bossProxyRef.current) {
      bossProxyRef.current.visible = true
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
      bossProxyRef.current.scale.setScalar(bodyScale)
    }

    // Compute exact world tips of both revolver barrels!
    TMP_MUZZLE_R.set(
      GUNSLINGER_PIVOTS.ARM_R[0] + GUNSLINGER_PIVOTS.MUZZLE_R_LOCAL[0],
      GUNSLINGER_PIVOTS.ARM_R[1] + GUNSLINGER_PIVOTS.MUZZLE_R_LOCAL[1],
      GUNSLINGER_PIVOTS.ARM_R[2] + GUNSLINGER_PIVOTS.MUZZLE_R_LOCAL[2],
    ).applyMatrix4(mArmR)

    TMP_MUZZLE_L.set(
      GUNSLINGER_PIVOTS.ARM_L[0] + GUNSLINGER_PIVOTS.MUZZLE_L_LOCAL[0],
      GUNSLINGER_PIVOTS.ARM_L[1] + GUNSLINGER_PIVOTS.MUZZLE_L_LOCAL[1],
      GUNSLINGER_PIVOTS.ARM_L[2] + GUNSLINGER_PIVOTS.MUZZLE_L_LOCAL[2],
    ).applyMatrix4(mArmL)

    // Muzzle flash sprites
    if (muzzleRRef.current) {
      muzzleRRef.current.visible = muzzleROpacity > 0.02
      if (muzzleRRef.current.visible) {
        muzzleRRef.current.position.copy(TMP_MUZZLE_R)
        const s = 0.48 + muzzleROpacity * 0.40
        muzzleRRef.current.scale.set(s, s, 1)
        muzzleRMat.opacity = muzzleROpacity
      }
    }
    if (muzzleLRef.current) {
      muzzleLRef.current.visible = muzzleLOpacity > 0.02
      if (muzzleLRef.current.visible) {
        muzzleLRef.current.position.copy(TMP_MUZZLE_L)
        const s = 0.48 + muzzleLOpacity * 0.40
        muzzleLRef.current.scale.set(s, s, 1)
        muzzleLMat.opacity = muzzleLOpacity
      }
    }

    // 4. Rising curling barrel gunsmoke after shooting finishes! (6 puffs per barrel)
    const updateBarrelSmoke = (offsetIdx: number, smokeAge: number, origin: Vector3) => {
      const smokeDur = 1.85
      for (let i = 0; i < 6; i++) {
        const idx = offsetIdx + i
        const sp = smokeRefs.current[idx]
        if (!sp) continue
        if (smokeAge < 0 || smokeAge > smokeDur || reducedMotion) {
          sp.visible = false
          smokeMats[idx].opacity = 0
          continue
        }
        const localU = clamp((smokeAge - i * 0.16) / 0.95, 0, 1)
        const envFade = 1 - SMOOTH(smokeDur - 0.55, smokeDur, smokeAge)
        const active = localU > 0.01 && localU < 0.99 && envFade > 0.01
        sp.visible = active
        if (!active) {
          smokeMats[idx].opacity = 0
          continue
        }
        const curlX = Math.sin(localU * 5.2 + i * 1.4) * 0.12 * localU + 0.08 * localU
        const curlZ = Math.cos(localU * 4.4 + i * 1.1) * 0.07 * localU
        sp.position.set(origin.x + curlX, origin.y + 0.05 + localU * 0.72, origin.z + curlZ)
        const sc = 0.14 + localU * 0.42
        sp.scale.set(sc, sc * 1.15, 1)
        smokeMats[idx].opacity = Math.sin(localU * Math.PI) * 0.52 * envFade
        smokeMats[idx].rotation = localU * 1.8 + i
      }
    }
    updateBarrelSmoke(0, smokeRightAge, TMP_MUZZLE_R)
    updateBarrelSmoke(6, smokeLeftAge, TMP_MUZZLE_L)

    // Update Stare Down Dread Ring & shader pulse uniforms
    if (dreadRingRef.current) {
      dreadRingRef.current.visible = dreadRingOpacity > 0.01
      dreadRingRef.current.scale.set(dreadRingScale, dreadRingScale, 1)
      dreadRingMat.opacity = dreadRingOpacity
    }
    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uEyeGlow.value = eyeGlow
      part.mat.uniforms.uPulseCenter.value.set(bossX, 0.1, bossZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
      part.mat.uniforms.uPulseColor.value.set(pulseColorHex)
    }

    // 5. Confined Swaying Billowing Sandstorm Clouds (STRICTLY inside the oval tabletop!)
    for (let i = 0; i < stormSeeds.length; i++) {
      const sp = stormRefs.current[i]
      if (!sp) continue
      if (!sandstorm || reducedMotion) {
        sp.visible = false
        continue
      }
      const seed = stormSeeds[i]
      const u = (seed.phase + t * seed.speed) % 1.0
      const z = seed.zNorm * TABLE_RZ
      const zFrac = clamp(Math.abs(z) / (TABLE_RZ * 0.80), 0, 0.96)
      const halfX = TABLE_RX * 0.76 * Math.sqrt(Math.max(0.04, 1 - zFrac * zFrac))
      const x = -halfX + u * halfX * 2
      const swayZ = Math.sin(t * seed.swayFreq + seed.phase * 12) * seed.swayAmp
      const swayY = Math.cos(t * (seed.swayFreq * 0.85) + seed.phase * 9) * 0.12
      const nr = Math.hypot(x / TABLE_RX, (z + swayZ) / TABLE_RZ)
      const edgeFade = 1 - SMOOTH(0.62, 0.88, nr)
      const cycleFade = Math.sin(u * Math.PI)
      const alpha = edgeFade * cycleFade * 0.34
      sp.visible = alpha > 0.01
      sp.position.set(x, streetHeight(x, z) + seed.baseY + swayY, z + swayZ)
      sp.scale.set(seed.scaleX, seed.scaleY, 1)
      stormMats[i].opacity = alpha
      stormMats[i].rotation = t * seed.rotSpeed + seed.phase * 6.28
    }

    // 6. Ground Raindrop Splashes (ripples & bouncing droplets across the dirt street when rain is active!)
    for (let i = 0; i < rainSplashSeeds.length; i++) {
      const ring = rainSplashRingRefs.current[i]
      const drop = rainSplashDropRefs.current[i]
      if (!ring || !drop) continue
      if (!rain || reducedMotion) {
        ring.visible = false
        drop.visible = false
        continue
      }
      const seed = rainSplashSeeds[i]
      const u = (seed.phase + t * seed.rate) % 1.0
      // Expanding wet impact ripple ring
      ring.visible = true
      const rad = 0.02 + u * seed.maxRad
      ring.scale.set(rad, rad, 1)
      rainSplashRingMats[i].opacity = Math.sin(u * Math.PI) * 0.62

      // Tiny bouncing water droplet popping upward right at impact!
      const hopU = clamp(u / 0.52, 0, 1)
      drop.visible = hopU < 0.98
      const hopY = Math.sin(hopU * Math.PI) * 0.13
      drop.position.set(seed.x, seed.y + hopY, seed.z)
      rainSplashDropMats[i].opacity = (1 - hopU) * 0.78
    }
  })

  return (
    <group name="Billy the Kid Villi Länsi Areena">
      {/* Table + Wild West buildings + porch lanterns rendered through Pirstale ArenaArtLayer */}
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>

      {/* Articulated 360° Billy the Kid Boss + Tumbleweed rendered through ArenaArtLayer */}
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>

      {/* Soft additive glows (porch oil lantern halos + blazing high-noon desert sun) */}
      <primitive object={objs.soft.mesh} />

      {/* Contoured oval dirt-street shadow receiver */}
      <mesh geometry={shadowGeo} receiveShadow renderOrder={2}>
        <shadowMaterial transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {/* Shadow-casting proxies for all 4 flanking Wild West timber buildings & oak barrels */}
      {WESTERN_BUILDINGS.map((b, idx) => (
        <mesh key={idx} position={b.pos} rotation={[0, b.yaw, 0]} castShadow>
          <boxGeometry args={b.size} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[2.04, 0.25, 0.14]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.54, 10]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh position={[-2.06, 0.25, -0.18]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.54, 10]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>

      {/* Articulated shadow-casting proxy for Billy the Kid */}
      <group ref={bossProxyRef} position={[0, streetHeight(0, GUNSLINGER_BASE_Z), GUNSLINGER_BASE_Z]} scale={BASE_SCALE}>
        <mesh position={[0, 1.02, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.44, 1.72, 12]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, 2.08, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.44, 0.24, 14]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>

      {/* Warm porch oil lantern subtle point lights */}
      <pointLight position={PORCH_LANTERN_POSITIONS[0]} color="#ffae48" intensity={0.45} distance={3.5} decay={2} />
      <pointLight position={PORCH_LANTERN_POSITIONS[1]} color="#ffae48" intensity={0.45} distance={3.5} decay={2} />

      {/* Muzzle flash sprites for right & left revolvers */}
      <sprite ref={muzzleRRef} material={muzzleRMat} visible={false} renderOrder={11} />
      <sprite ref={muzzleLRef} material={muzzleLMat} visible={false} renderOrder={11} />

      {/* Trailing curling barrel gunsmoke puffs */}
      {smokeMats.map((mat, idx) => (
        <sprite
          key={`smoke-${idx}`}
          ref={(el) => { smokeRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={11}
        />
      ))}

      {/* 4 glowing bullet tracer streaks */}
      {tracerMats.map((mat, idx) => (
        <mesh
          key={`tr-${idx}`}
          ref={(el) => { tracerRefs.current[idx] = el }}
          geometry={tracerGeo}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}

      {/* Stare Down expanding crimson-amber dread shockwave ring */}
      <mesh
        ref={dreadRingRef}
        geometry={ringGeo}
        material={dreadRingMat}
        position={[0, 0.04, GUNSLINGER_BASE_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={8}
      />

      {/* Dust, muzzle impact, stun spark, and dread burst sprites */}
      {burstMats.map((mat, idx) => (
        <sprite
          key={`burst-${idx}`}
          ref={(el) => { burstRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={9}
        />
      ))}

      {/* Confined swaying Sandstorm clouds (strictly inside oval tabletop!) */}
      {stormMats.map((mat, idx) => (
        <sprite
          key={`storm-${idx}`}
          ref={(el) => { stormRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}

      {/* Animated ground raindrop splashes & droplets across the street during Rain! */}
      {rainSplashSeeds.map((seed, idx) => (
        <group key={`splash-${idx}`}>
          <mesh
            ref={(el) => { rainSplashRingRefs.current[idx] = el }}
            geometry={splashRingGeo}
            material={rainSplashRingMats[idx]}
            position={[seed.x, seed.y, seed.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
            renderOrder={7}
          />
          <mesh
            ref={(el) => { rainSplashDropRefs.current[idx] = el }}
            geometry={splashDropGeo}
            material={rainSplashDropMats[idx]}
            position={[seed.x, seed.y, seed.z]}
            visible={false}
            renderOrder={8}
          />
        </group>
      ))}
    </group>
  )
}
