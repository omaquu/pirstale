// K.I.T.T. Miami Vice Raid Arena & Boss Controller for Pirstale RaidScene
// - Splits table & boss into Pirstale ArenaArtLayer passes (full DevRenderPanel support!)
// - Invisible shadow-caster proxy meshes for K.I.T.T. & Cyber-Drone + Varjolukki oval shadow receiver
// - Synced combat animations: void-emergence Intro + smoking Turbo Boost, 2-target Drift Ram Charge,
//   Cyber-Drone Smoke Bomb, EMP Neon Pulse, Rain puddle splashes, and permanent burning Death wreckage!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Quaternion,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { kittCombat } from '../../cards/kittCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { getKittDioramaCloud, insideKittOval, KITT_BASE_Z, KITT_GROUPS, TABLE_RX, TABLE_RZ } from './kittSceneData'
import { createKittCloudObjects } from './kittSplatMaterial'
import { clamp, seeded } from './kittSurface'

export type KittMove = 'intro' | 'ram_charge' | 'drone_smoke' | 'turbo_boost' | 'emp_pulse' | 'donut_sweep'
export type KittTrial = {
  move: KittMove
  at: number
  targetIndices?: number[]
}
export type KittSlotPos = {
  position: readonly [number, number, number]
  fallen?: boolean
}

const WHEEL_RADIUS = 0.188
const FRONT_AXLE_Z = 0.74
const REAR_AXLE_Z = -0.56
const DRONE_PATROL = new Vector3(-0.28, 1.88, -2.08)

const smoothstep = (t: number) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
const easeInOutCubic = (t: number) => {
  const u = clamp(t, 0, 1)
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
}

function makeRadialTexture(stops: [number, string][]) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
  for (const [pos, col] of stops) g.addColorStop(pos, col)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

export default function KittArena({
  slots = [],
  trial,
  hitAt = -Infinity,
  defeatedAt,
  rain = true,
  reducedMotion = false,
}: {
  slots?: readonly KittSlotPos[]
  trial?: KittTrial
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => createKittCloudObjects(getKittDioramaCloud()), [])
  useEffect(() => () => cloud.dispose(), [cloud])

  // Shadow-receiving oval ground plane (exact Varjolukki SpiderCavern pattern!)
  const receiverGeo = useMemo(() => {
    const g = new CircleGeometry(1, 72)
    g.scale(TABLE_RX - 0.05, TABLE_RZ - 0.05, 1)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  useEffect(() => () => receiverGeo.dispose(), [receiverGeo])

  // Build all procedural live FX objects once & dispose cleanly on unmount
  const fx = useMemo(() => {
    const flareTex = makeRadialTexture([
      [0.0, 'rgba(255, 225, 210, 1.0)'],
      [0.24, 'rgba(255, 26, 44, 0.95)'],
      [0.55, 'rgba(220, 12, 32, 0.35)'],
      [1.0, 'rgba(180, 0, 20, 0.0)'],
    ])
    const smokeTex = makeRadialTexture([
      [0.0, 'rgba(255, 255, 255, 0.95)'],
      [0.42, 'rgba(225, 220, 245, 0.78)'],
      [0.74, 'rgba(175, 165, 215, 0.32)'],
      [1.0, 'rgba(120, 110, 160, 0.0)'],
    ])
    const fireTex = makeRadialTexture([
      [0.0, 'rgba(255, 255, 230, 1.0)'],
      [0.25, 'rgba(255, 195, 65, 0.96)'],
      [0.58, 'rgba(255, 72, 18, 0.65)'],
      [0.85, 'rgba(155, 18, 8, 0.22)'],
      [1.0, 'rgba(80, 5, 5, 0.0)'],
    ])
    const mistTex = makeRadialTexture([
      [0.0, 'rgba(255, 255, 255, 0.85)'],
      [0.38, 'rgba(242, 248, 255, 0.56)'],
      [0.72, 'rgba(220, 234, 255, 0.22)'],
      [1.0, 'rgba(200, 222, 255, 0.0)'],
    ])
    const sparkTex = makeRadialTexture([
      [0.0, 'rgba(255, 252, 220, 1.0)'],
      [0.35, 'rgba(255, 160, 60, 0.9)'],
      [0.7, 'rgba(255, 50, 120, 0.35)'],
      [1.0, 'rgba(255, 30, 80, 0.0)'],
    ])

    const root = new Group()

    // Invisible Pirstale shadow-caster proxy material
    const shadowProxyMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })

    // K.I.T.T. attached group (scanner, headlights, flames, rear tire smoke, invisible shadow proxy)
    const kittAttach = new Group()
    root.add(kittAttach)

    const kittShadowProxy = new Group()
    const chassisP = new Mesh(new BoxGeometry(1.06, 0.28, 2.26), shadowProxyMat)
    chassisP.position.set(0, 0.28, 0.12)
    chassisP.castShadow = true
    const cabinP = new Mesh(new BoxGeometry(0.84, 0.26, 1.15), shadowProxyMat)
    cabinP.position.set(0, 0.54, -0.18)
    cabinP.castShadow = true
    const noseP = new Mesh(new BoxGeometry(0.86, 0.17, 0.42), shadowProxyMat)
    noseP.position.set(0, 0.22, 1.16)
    noseP.castShadow = true
    kittShadowProxy.add(chassisP, cabinP, noseP)
    kittAttach.add(kittShadowProxy)

    const droneShadowProxy = new Mesh(new BoxGeometry(0.56, 0.12, 0.52), shadowProxyMat)
    droneShadowProxy.castShadow = true
    root.add(droneShadowProxy)

    // 9-segment Knight Rider Cylon red scanner bar
    const ledGeo = new BoxGeometry(0.052, 0.026, 0.024)
    const scannerLeds = Array.from({ length: 9 }, (_, i) => {
      const mat = new MeshBasicMaterial({ color: new Color(0xff1426), transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false })
      const mesh = new Mesh(ledGeo, mat)
      mesh.renderOrder = 10
      const u = (i / 8) * 2 - 1
      mesh.position.set(u * 0.225, 0.254, 1.335)
      kittAttach.add(mesh)
      return { mesh, mat, u }
    })
    const scannerFlare = new Sprite(new SpriteMaterial({ map: flareTex, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.92 }))
    scannerFlare.scale.set(0.36, 0.16, 1)
    scannerFlare.position.set(0, 0.254, 1.358)
    scannerFlare.renderOrder = 10
    kittAttach.add(scannerFlare)

    // Headlight beams
    const headGeo = new ConeGeometry(0.34, 1.85, 14, 1, true)
    headGeo.rotateX(-Math.PI / 2)
    headGeo.translate(0, 0, 0.92)
    const headMat = new MeshBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0.08, side: DoubleSide, blending: AdditiveBlending, depthWrite: false })
    const headL = new Mesh(headGeo, headMat)
    headL.position.set(-0.295, 0.18, 1.33)
    headL.renderOrder = 9
    const headR = new Mesh(headGeo, headMat)
    headR.position.set(0.295, 0.18, 1.33)
    headR.renderOrder = 9
    kittAttach.add(headL, headR)

    // Scanner lock cone
    const lockGeo = new ConeGeometry(0.74, 2.55, 20, 1, true)
    lockGeo.rotateX(-Math.PI / 2)
    lockGeo.translate(0, 0, 1.26)
    const lockMat = new MeshBasicMaterial({ color: 0xff1e38, transparent: true, opacity: 0, side: DoubleSide, blending: AdditiveBlending, depthWrite: false })
    const lockCone = new Mesh(lockGeo, lockMat)
    lockCone.position.set(0, 0.255, 1.34)
    lockCone.renderOrder = 9
    kittAttach.add(lockCone)

    // Twin Turbo Boost flames
    const flameGeo = new ConeGeometry(0.092, 0.85, 10)
    flameGeo.rotateX(-Math.PI / 2)
    flameGeo.translate(0, 0, -0.42)
    const flameMatOuter = new MeshBasicMaterial({ color: 0xff4590, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
    const flameMatCore = new MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
    const turboFlames: Mesh[] = []
    for (const side of [-1, 1]) {
      const outer = new Mesh(flameGeo, flameMatOuter)
      outer.position.set(side * 0.28, 0.145, -1.07)
      outer.renderOrder = 10
      const core = new Mesh(flameGeo, flameMatCore)
      core.scale.set(0.55, 0.55, 0.72)
      core.position.set(side * 0.28, 0.145, -1.06)
      core.renderOrder = 10
      kittAttach.add(outer, core)
      turboFlames.push(outer, core)
    }

    // Rear tire burnout smoke (rendered AFTER ArenaArtLayer so thick white plumes are clearly visible from high raid camera!)
    const tireSmokeGroup = new Group()
    tireSmokeGroup.visible = false
    kittAttach.add(tireSmokeGroup)
    const tireRand = seeded(5512)
    const tireSmokePuffs = Array.from({ length: 34 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1
      const isWarm = i % 5 === 0
      const mat = new SpriteMaterial({
        map: smokeTex,
        color: isWarm ? 0xffb878 : i % 3 === 0 ? 0xdce6ff : 0xf4f7ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: isWarm ? AdditiveBlending : NormalBlending,
      })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 11
      tireSmokeGroup.add(sprite)
      return {
        sprite,
        mat,
        side,
        isWarm,
        phase: tireRand(),
        spreadX: 0.42 + tireRand() * 0.96,
        spreadZ: 0.68 + tireRand() * 1.12,
        riseY: 0.58 + tireRand() * 0.98,
        baseScale: 0.62 + tireRand() * 0.58,
      }
    })

    // White drifting mist/fog along the back of the road (under DATA SLIP arch & rear avenue)
    const rearMistGroup = new Group()
    root.add(rearMistGroup)
    const mistRand = seeded(6109)
    const rearMistPuffs = Array.from({ length: 22 }, (_, i) => {
      const mat = new SpriteMaterial({
        map: mistTex,
        color: i % 3 === 0 ? 0xe8f4ff : 0xf8fbff,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: NormalBlending,
      })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 8
      rearMistGroup.add(sprite)
      return {
        sprite,
        mat,
        baseX: (mistRand() - 0.5) * 3.4,
        baseY: 0.22 + mistRand() * 0.92,
        baseZ: -4.15 + mistRand() * 1.95,
        driftX: (mistRand() - 0.5) * 0.65,
        driftZ: 0.14 + mistRand() * 0.28,
        scaleX: 1.25 + mistRand() * 1.35,
        scaleY: 0.68 + mistRand() * 0.58,
        speed: 0.18 + mistRand() * 0.22,
        phase: mistRand() * Math.PI * 2,
        baseOpacity: 0.18 + mistRand() * 0.18,
      }
    })

    // Void emergence cyan rift ring (no black curtain — Miami sunset shines behind!)
    const voidShimmerMat = new MeshBasicMaterial({ color: 0x3ef8ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
    const voidShimmer = new Mesh(new RingGeometry(0.95, 1.32, 32), voidShimmerMat)
    voidShimmer.position.set(0, 0.55, -3.38)
    voidShimmer.renderOrder = 10
    root.add(voidShimmer)

    // EMP Neon Pulse ring
    const empRingMat = new MeshBasicMaterial({ color: 0x3ef8ff, transparent: true, opacity: 0, side: DoubleSide, blending: AdditiveBlending, depthWrite: false })
    const empRing = new Mesh(new RingGeometry(0.92, 1.08, 48).rotateX(-Math.PI / 2), empRingMat)
    empRing.position.set(0, 0.04, KITT_BASE_Z + 0.1)
    empRing.renderOrder = 9
    root.add(empRing)

    // Dual impact spark bursts
    const makeBurst = (seedNum: number) => {
      const group = new Group()
      group.visible = false
      root.add(group)
      const r = seeded(seedNum)
      const sparks = Array.from({ length: 20 }, () => {
        const mat = new SpriteMaterial({ map: sparkTex, color: r() > 0.4 ? 0xffa838 : 0xff3058, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })
        const sprite = new Sprite(mat)
        sprite.renderOrder = 11
        group.add(sprite)
        const ang = r() * Math.PI * 2
        const spd = 0.8 + r() * 2.2
        return { sprite, mat, vx: Math.cos(ang) * spd, vy: 0.9 + r() * 2.1, vz: Math.sin(ang) * spd, size: 0.11 + r() * 0.14 }
      })
      return { group, sparks }
    }
    const impactA = makeBurst(4040)
    const impactB = makeBurst(4099)

    // Drone Smoke Bomb canister + volumetric neon Gaussian smoke cloud
    const smokeCanister = new Group()
    smokeCanister.visible = false
    const c1 = new Mesh(new CylinderGeometry(0.055, 0.055, 0.18, 10), new MeshBasicMaterial({ color: 0x3b4460 }))
    const c2 = new Mesh(new CylinderGeometry(0.06, 0.06, 0.045, 10), new MeshBasicMaterial({ color: 0x3cf8ff }))
    const c3 = new Mesh(new CylinderGeometry(0.045, 0.055, 0.03, 10), new MeshBasicMaterial({ color: 0xff3b52 }))
    c3.position.y = 0.095
    smokeCanister.add(c1, c2, c3)
    root.add(smokeCanister)

    const smokeCloudGroup = new Group()
    smokeCloudGroup.visible = false
    root.add(smokeCloudGroup)
    const smRand = seeded(8822)
    const smokePuffs = Array.from({ length: 38 }, (_, i) => {
      const isNeon = i % 3 === 0
      const mat = new SpriteMaterial({
        map: smokeTex,
        color: isNeon ? (i % 6 === 0 ? 0x45e8ff : 0xd948a8) : (i % 2 === 0 ? 0x342954 : 0x52467a),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: isNeon ? AdditiveBlending : NormalBlending,
      })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 10
      smokeCloudGroup.add(sprite)
      const ang = smRand() * Math.PI * 2
      const rad = 0.15 + Math.pow(smRand(), 0.7) * 1.5
      return { sprite, mat, isNeon, dirX: Math.cos(ang) * rad, dirZ: Math.sin(ang) * rad, rise: 0.35 + smRand() * 1.15, baseScale: 0.54 + smRand() * 0.72, delay: smRand() * 0.35, swirl: (smRand() - 0.5) * 1.6 }
    })

    // Car Explosion Fireball + Permanent Burning Flames, Dark Smoke & Embers!
    const deathFxGroup = new Group()
    deathFxGroup.visible = false
    deathFxGroup.position.set(0, 0, KITT_BASE_Z)
    root.add(deathFxGroup)

    const expRand = seeded(9111)
    const explosionPuffs = Array.from({ length: 22 }, (_, i) => {
      const mat = new SpriteMaterial({ map: fireTex, color: i < 6 ? 0xfff5cc : i < 14 ? 0xff8c24 : 0xff2c1a, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 11
      deathFxGroup.add(sprite)
      const a = expRand() * Math.PI * 2
      const rad = expRand() * 1.15
      return { sprite, mat, dx: Math.cos(a) * rad, dy: 0.25 + expRand() * 1.15, dz: (expRand() - 0.5) * 1.85, maxScale: 0.95 + expRand() * 1.35, delay: expRand() * 0.16 }
    })

    const fireAnchors: [number, number, number][] = [
      [0, 0.34, 0.72], [-0.24, 0.32, 0.58], [0.26, 0.32, 0.62],
      [0, 0.44, 0.05], [-0.26, 0.4, -0.18], [0.24, 0.4, -0.22], [0, 0.36, -0.72],
    ]
    const fRand = seeded(7711)
    const persistentFlames = Array.from({ length: 24 }, (_, i) => {
      const anchor = fireAnchors[i % fireAnchors.length]
      const isCore = i % 3 === 0
      const mat = new SpriteMaterial({ map: fireTex, color: isCore ? 0xffe48a : 0xff621a, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 10
      deathFxGroup.add(sprite)
      return { sprite, mat, ax: anchor[0] + (fRand() - 0.5) * 0.24, ay: anchor[1], az: anchor[2] + (fRand() - 0.5) * 0.26, phase: fRand(), speed: 1.55 + fRand() * 1.1, rise: 0.42 + fRand() * 0.58, baseScale: isCore ? 0.34 + fRand() * 0.22 : 0.48 + fRand() * 0.36, sway: (fRand() - 0.5) * 0.22 }
    })
    const wreckSmoke = Array.from({ length: 20 }, (_, i) => {
      const anchor = fireAnchors[i % fireAnchors.length]
      const mat = new SpriteMaterial({ map: smokeTex, color: i % 4 === 0 ? 0x3b2628 : 0x16141e, transparent: true, opacity: 0, depthWrite: false })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 9
      deathFxGroup.add(sprite)
      return { sprite, mat, ax: anchor[0] + (fRand() - 0.5) * 0.35, ay: anchor[1] + 0.35, az: anchor[2] + (fRand() - 0.5) * 0.4, phase: fRand(), speed: 0.36 + fRand() * 0.22, rise: 1.65 + fRand() * 1.25, driftX: -0.35 + (fRand() - 0.5) * 0.55, driftZ: -0.25 + (fRand() - 0.5) * 0.45, baseScale: 0.52 + fRand() * 0.65 }
    })
    const embers = Array.from({ length: 20 }, () => {
      const mat = new SpriteMaterial({ map: sparkTex, color: 0xffaa38, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })
      const sprite = new Sprite(mat)
      sprite.renderOrder = 11
      deathFxGroup.add(sprite)
      return { sprite, mat, ax: (fRand() - 0.5) * 0.9, az: (fRand() - 0.5) * 1.85, phase: fRand(), speed: 0.62 + fRand() * 0.55, rise: 1.45 + fRand() * 1.35, wobble: 0.16 + fRand() * 0.24, size: 0.065 + fRand() * 0.055 }
    })

    // Rain ground splashes & ripple rings inside the Varjolukki oval!
    const splashGroup = new Group()
    root.add(splashGroup)
    const spRand = seeded(8484)
    const SPLASH_COUNT = 44
    const splashRingGeo = new RingGeometry(0.76, 1.0, 14).rotateX(-Math.PI / 2)
    const splashCrownPos = new Float32Array(SPLASH_COUNT * 18)
    const splashCrownGeo = new BufferGeometry()
    splashCrownGeo.setAttribute('position', new BufferAttribute(splashCrownPos, 3))
    const splashCrownLines = new LineSegments(
      splashCrownGeo,
      new LineBasicMaterial({ color: 0xc2f2ff, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
    )
    splashCrownLines.frustumCulled = false
    splashCrownLines.renderOrder = 9
    splashGroup.add(splashCrownLines)

    const rainSplashes = Array.from({ length: SPLASH_COUNT }, () => {
      let sx = 0
      let sz = 0
      for (let tries = 0; tries < 25; tries++) {
        const tx = (spRand() - 0.5) * 6.9
        const tz = (spRand() - 0.5) * 8.6
        if (insideKittOval(tx, tz, 0.92)) {
          sx = tx
          sz = tz
          break
        }
      }
      const sy = Math.abs(sx) < 1.62 ? -0.038 : 0.012
      const mat = new MeshBasicMaterial({ color: sx < -0.25 ? 0x62f6ff : sx > 0.25 ? 0xff78c8 : 0xffe2a8, transparent: true, opacity: 0, side: DoubleSide, blending: AdditiveBlending, depthWrite: false })
      const mesh = new Mesh(splashRingGeo, mat)
      mesh.position.set(sx, sy, sz)
      mesh.renderOrder = 7
      splashGroup.add(mesh)
      return { mesh, mat, x: sx, y: sy, z: sz, phase: spRand(), speed: 1.05 + spRand() * 0.85, maxR: 0.14 + spRand() * 0.12 }
    })

    function dispose() {
      for (const tex of [flareTex, smokeTex, fireTex, mistTex, sparkTex]) tex.dispose()
      root.traverse((obj) => {
        if ('geometry' in obj && obj.geometry instanceof BufferGeometry) obj.geometry.dispose()
        if ('material' in obj && obj.material && typeof obj.material === 'object' && 'dispose' in obj.material) {
          (obj.material as { dispose: () => void }).dispose()
        }
      })
    }

    return {
      root, kittAttach, kittShadowProxy, droneShadowProxy, scannerLeds, scannerFlare,
      headMat, lockCone, lockMat, turboFlames, flameMatOuter, flameMatCore,
      tireSmokeGroup, tireSmokePuffs, rearMistGroup, rearMistPuffs, voidShimmer, voidShimmerMat, empRing, empRingMat,
      impactA, impactB, smokeCanister, smokeCloudGroup, smokePuffs,
      deathFxGroup, explosionPuffs, persistentFlames, wreckSmoke, embers,
      splashGroup, rainSplashes, splashCrownGeo, splashCrownPos, dispose,
    }
  }, [])
  useEffect(() => () => fx.dispose(), [fx])

  // Base streetlamp/neon local light colors so Dev "Katuvalot" slider scales them cleanly!
  const baseLocalColors = useMemo(() => [
    new Color('#25f2ff').multiplyScalar(1.38),
    new Color('#ff36a3').multiplyScalar(1.42),
    new Color('#ffba59').multiplyScalar(1.18),
    new Color('#7a63ff').multiplyScalar(1.15),
  ], [])

  // Scratch math objects & wheel spin state
  const scratch = useRef({
    quat: new Quaternion(),
    wheelQuat: new Quaternion(),
    euler: new Euler(),
    pos: new Vector3(),
    wheelPos: new Vector3(),
    scale: new Vector3(1, 1, 1),
    scanWorld: new Vector3(),
    carBaseMat: new Matrix4(),
    pivotTo: new Matrix4(),
    pivotBack: new Matrix4(),
    spinMat: new Matrix4(),
    prevCarX: 0,
    prevCarZ: KITT_BASE_Z,
    frontWheelAngle: 0,
    rearWheelAngle: 0,
  })

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta)
    const elapsed = clock.elapsedTime
    const now = performance.now()
    const dev = getDevRenderSettings()
    const sc = scratch.current

    // Sync DevRenderPanel lighting, streetlamp brightness & splat shape settings to both table & boss meshes!
    // (ArenaArtLayer handles brightness, saturation & dither on the resolved buffer so we keep shader values at neutral.)
    const az = (dev.lightAzimuth * Math.PI) / 180
    const el = (dev.lightElevation * Math.PI) / 180
    const lx = Math.cos(el) * Math.sin(az)
    const ly = Math.sin(el)
    const lz = Math.cos(el) * Math.cos(az)
    const shapeIdx = SHAPE_INDEX[dev.splatShape] ?? 0
    const lampGain = dev.streetLights
    for (const part of [cloud.table, cloud.boss]) {
      const u = part.mat.uniforms
      u.uShapeMode.value = shapeIdx
      u.uKeyDir.value.set(lx, ly, lz).normalize()
      u.uLightLevels.value.set(dev.keyIntensity, dev.ambientFill, dev.rimIntensity)
      u.uBrightness.value = 1.0
      u.uSaturation.value = 1.0
      u.uDither.value = 0.0
      u.uStreetLights.value = lampGain
      for (let i = 0; i < 4; i++) {
        (u.uLocalColor.value as Color[])[i].copy(baseLocalColors[i]).multiplyScalar(lampGain)
      }
      u.uTime.value = elapsed
    }
    cloud.soft.mat.uniforms.uTime.value = elapsed
    cloud.soft.mat.uniforms.uStreetLights.value = lampGain

    // Drifting white mist/fog along the back of the road
    for (const m of fx.rearMistPuffs) {
      const tDrift = reducedMotion ? 0 : elapsed * m.speed + m.phase
      const swayX = Math.sin(tDrift) * 0.42 + m.driftX * Math.cos(tDrift * 0.55)
      const swayZ = Math.sin(tDrift * 0.7) * m.driftZ
      const breath = 0.85 + 0.15 * Math.sin(tDrift * 1.3)
      m.sprite.position.set(m.baseX + swayX, m.baseY + Math.sin(tDrift * 0.9) * 0.1, m.baseZ + swayZ)
      m.sprite.scale.set(m.scaleX * breath, m.scaleY * (0.94 + 0.08 * Math.cos(tDrift)), 1)
      m.mat.opacity = m.baseOpacity * (0.78 + 0.22 * Math.sin(tDrift * 0.85))
    }

    // Defaults
    let carX = 0
    let carY = reducedMotion ? 0 : Math.sin(elapsed * 4.2) * 0.0045
    let carZ = KITT_BASE_Z
    let carYaw = 0
    let carPitch = 0
    let carRoll = reducedMotion ? 0 : Math.sin(elapsed * 1.6) * 0.004
    let scanU = reducedMotion ? 0 : Math.sin(elapsed * 2.55)
    let scanIntensity = 1.0
    let carDead = false

    let droneX = DRONE_PATROL.x + (reducedMotion ? 0 : Math.sin(elapsed * 0.92) * 0.16)
    let droneY = DRONE_PATROL.y + (reducedMotion ? 0 : Math.sin(elapsed * 2.15) * 0.085)
    let droneZ = DRONE_PATROL.z
    let dronePitch = reducedMotion ? 0 : Math.sin(elapsed * 1.3) * 0.05
    let droneYaw = reducedMotion ? 0 : Math.sin(elapsed * 0.7) * 0.18
    let droneRoll = reducedMotion ? 0 : -Math.cos(elapsed * 0.92) * 0.06

    let tireSmokeLevel = 0
    let voidClipZ = -100
    let carShatter = 0
    let carChar = 0

    // Brief recoil shudder when players hit K.I.T.T.
    const hitAge = (now - hitAt) / 1000
    if (hitAge >= 0 && hitAge < 0.35 && defeatedAt === undefined) {
      const env = Math.sin((hitAge / 0.35) * Math.PI)
      carRoll += Math.sin(hitAge * 45) * 0.03 * env
      carZ -= 0.05 * env
    }

    fx.headMat.opacity = 0.08
    fx.lockMat.opacity = 0
    fx.flameMatOuter.opacity = 0
    fx.flameMatCore.opacity = 0
    fx.empRingMat.opacity = 0
    fx.voidShimmerMat.opacity = 0
    fx.impactA.group.visible = false
    fx.impactB.group.visible = false
    fx.smokeCanister.visible = false
    fx.smokeCloudGroup.visible = false
    fx.deathFxGroup.visible = false
    cloud.table.mat.uniforms.uPulsePower.value = 0
    cloud.boss.mat.uniforms.uPulsePower.value = 0

    const setPulse = (x: number, y: number, z: number, radius: number, power: number, hex: number) => {
      for (const m of [cloud.table.mat, cloud.boss.mat]) {
        m.uniforms.uPulseCenter.value.set(x, y, z)
        m.uniforms.uPulseRadius.value = radius
        m.uniforms.uPulsePower.value = power
        m.uniforms.uPulseColor.value.setHex(hex)
      }
    }

    const updateBurst = (b: typeof fx.impactA, pos: readonly [number, number, number], u: number) => {
      b.group.visible = true
      b.group.position.set(pos[0], pos[1], pos[2])
      for (const sp of b.sparks) {
        sp.sprite.position.set(sp.vx * u * 0.78, sp.vy * u * 0.68 - 2.3 * u * u * 0.42, sp.vz * u * 0.78)
        sp.sprite.scale.setScalar(sp.size * (1.28 - u * 0.78))
        sp.mat.opacity = Math.pow(1 - u, 1.15) * 0.96
      }
    }

    // Helper to resolve target positions from real Pirstale formation slots
    const targetPositions = (): [readonly [number, number, number], readonly [number, number, number]] => {
      const indices = trial?.targetIndices?.filter((i) => i >= 0 && i < slots.length) ?? []
      if (indices.length >= 2) return [slots[indices[0]].position, slots[indices[1]].position]
      if (indices.length === 1) {
        const i0 = indices[0]
        const i1 = i0 + 1 < slots.length ? i0 + 1 : Math.max(0, i0 - 1)
        return [slots[i0].position, slots[i1].position]
      }
      if (slots.length >= 2) {
        const mid = Math.floor(slots.length / 2)
        return [slots[Math.max(0, mid - 1)].position, slots[mid].position]
      }
      if (slots.length === 1) return [slots[0].position, slots[0].position]
      return [[-0.45, 0.03, 1.25], [0.45, 0.03, 1.25]]
    }

    // --- 1. PERMANENT BURNING DEATH WRECKAGE (defeatedAt !== undefined) ---
    if (defeatedAt !== undefined) {
      const t = Math.max(0, (now - defeatedAt) / 1000)
      if (t < 1.15) {
        const u = t / 1.15
        carX = Math.sin(t * 72) * 0.045 * u
        carY = Math.cos(t * 64) * 0.028 * u
        carRoll = Math.sin(t * 58) * 0.045 * u
        scanU = Math.sin(t * 28)
        scanIntensity = 1.6 + 1.2 * Math.sin(t * 42)
        fx.headMat.opacity = Math.sin(t * 36) > 0 ? 0.32 : 0.02
        updateBurst(fx.impactA, [0, 0.46, KITT_BASE_Z + 0.62], (t * 2.4) % 1.0)
      } else {
        carDead = true
        const eAge = t - 1.15
        const blastU = clamp(eAge / 1.05, 0, 1)
        carShatter = easeOutCubic(Math.min(1, eAge / 0.85))
        carChar = smoothstep(eAge / 0.45)
        carY = -0.045 + Math.sin(Math.min(1, eAge / 0.35) * Math.PI) * 0.14
        carPitch = 0.055 * carChar
        carRoll = -0.095 * carChar
        fx.headMat.opacity = 0
        scanIntensity = 0

        if (eAge < 1.15) {
          updateBurst(fx.impactA, [0, 0.55, KITT_BASE_Z + 0.35], blastU)
          updateBurst(fx.impactB, [0, 0.55, KITT_BASE_Z - 0.35], blastU)
          setPulse(0, 0.12, KITT_BASE_Z, 0.45 + blastU * 4.4, Math.pow(1 - blastU, 1.3) * 2.4, blastU < 0.3 ? 0xffe488 : 0xff4b18)
        }

        fx.deathFxGroup.visible = true
        for (const ep of fx.explosionPuffs) {
          const lu = clamp((eAge - ep.delay) / 1.15, 0, 1)
          if (lu <= 0 || lu >= 1) ep.mat.opacity = 0
          else {
            const ex = easeOutCubic(lu)
            ep.sprite.position.set(ep.dx * ex, ep.dy * ex + 0.18, ep.dz * ex)
            ep.sprite.scale.setScalar(ep.maxScale * (0.35 + 1.15 * ex))
            ep.mat.opacity = Math.pow(1 - lu, 1.35) * 0.96
          }
        }
        const fireRamp = smoothstep((eAge - 0.12) / 0.55)
        for (const fl of fx.persistentFlames) {
          const cyc = (elapsed * fl.speed + fl.phase) % 1.0
          const fade = Math.sin(cyc * Math.PI)
          fl.sprite.position.set(fl.ax + Math.sin(elapsed * 6.5 + fl.phase * 12) * fl.sway * cyc, fl.ay + fl.rise * cyc, fl.az + Math.cos(elapsed * 5.2 + fl.phase * 9) * 0.08 * cyc)
          const s = fl.baseScale * (0.75 + 0.55 * fade) * (1 - 0.35 * cyc)
          fl.sprite.scale.set(s * 0.88, s * 1.25, 1)
          fl.mat.opacity = fade * fireRamp * 0.92
        }
        for (const sm of fx.wreckSmoke) {
          const cyc = (elapsed * sm.speed + sm.phase) % 1.0
          sm.sprite.position.set(sm.ax + sm.driftX * cyc, sm.ay + sm.rise * Math.pow(cyc, 0.85), sm.az + sm.driftZ * cyc)
          const s = sm.baseScale * (0.48 + 1.45 * cyc)
          sm.sprite.scale.set(s * 1.15, s * 0.95, 1)
          sm.mat.opacity = smoothstep(cyc / 0.16) * (1 - smoothstep((cyc - 0.55) / 0.45)) * fireRamp * 0.72
        }
        for (const em of fx.embers) {
          const cyc = (elapsed * em.speed + em.phase) % 1.0
          em.sprite.position.set(em.ax + Math.sin(elapsed * 4.2 + em.phase * 18) * em.wobble, 0.32 + em.rise * cyc, em.az + Math.cos(elapsed * 3.7 + em.phase * 14) * em.wobble)
          em.sprite.scale.setScalar(em.size * (1.1 - 0.65 * cyc))
          em.mat.opacity = Math.sin(cyc * Math.PI) * fireRamp * 0.95
        }
      }
    }
    // --- 2. ACTIVE BOSS MOVE CLIPS ---
    else if (trial) {
      const t = (now - trial.at) / 1000
      const dur = (kittCombat[trial.move]?.durationMs ?? 4000) / 1000
      if (t >= 0 && t <= dur) {
        if (trial.move === 'intro') {
          if (t < 2.65) {
            voidClipZ = -3.4
            const u = easeOutCubic(t / 2.65)
            carZ = -5.05 + (KITT_BASE_Z + 5.05) * u
            carY = Math.sin(t * 28) * 0.008 * (1 - u * 0.7)
            carPitch = -0.018 * (1 - u) + (t > 2.1 ? 0.06 * smoothstep((t - 2.1) / 0.55) : 0)
            const emergeVis = smoothstep((carZ + 1.34 - voidClipZ) / 0.55)
            fx.headMat.opacity = 0.34 * emergeVis
            scanU = Math.sin(t * 8)
            scanIntensity = 1.6 * emergeVis
            const crossing = Math.exp(-Math.pow((carZ + 3.4) / 1.15, 2))
            fx.voidShimmerMat.opacity = 0.42 * crossing
            fx.voidShimmer.scale.setScalar(0.85 + 0.35 * crossing)
            fx.voidShimmer.rotation.z = t * 1.4
          } else if (t < 3.25) {
            const b = (t - 2.65) / 0.6
            carPitch = 0.06 * Math.cos(b * Math.PI * 1.4) * (1 - b)
            scanU = Math.sin(t * 9.5) * (1 - b)
            scanIntensity = 1.55
            fx.headMat.opacity = 0.24 * (1 - b * 0.4)
          } else {
            const b = (t - 3.25) / (dur - 3.25)
            const env = Math.sin(b * Math.PI)
            carPitch = -0.092 * env + Math.sin(t * 46) * 0.011 * env
            carY += 0.04 * env
            carRoll = Math.sin(t * 24) * 0.018 * env
            scanU = Math.sin(b * Math.PI * 4) * 0.22
            scanIntensity = 1.85
            fx.headMat.opacity = 0.18 + 0.22 * env
            tireSmokeLevel = env * 1.05
            fx.flameMatOuter.opacity = 0.92 * env
            fx.flameMatCore.opacity = 0.98 * env
            const flick = 0.85 + 0.38 * Math.sin(t * 62)
            fx.turboFlames.forEach((f, idx) => f.scale.set(idx % 2 ? 0.85 : 1.55, idx % 2 ? 0.85 : 1.55, (idx % 2 ? 1.05 : 1.65) * env * flick))
            setPulse(0, 0.04, KITT_BASE_Z, 0.55 + b * 2.8, env * 1.4, 0xff6b38)
          }
        } else if (trial.move === 'ram_charge') {
          const [pA, pB] = targetPositions()
          const midX = (pA[0] + pB[0]) * 0.5
          const midZ = (pA[2] + pB[2]) * 0.5
          const dz = midZ - KITT_BASE_Z
          const dist = Math.hypot(midX, dz) || 1
          const ratio = Math.max(0.25, (dist - 1.18) / dist)
          const hitX = midX * ratio
          const hitZ = KITT_BASE_Z + dz * ratio
          const aimYaw = Math.atan2(midX, dz)
          const driftSwing = midX >= 0 ? -0.68 : 0.68

          if (t < 0.85) {
            const u = t / 0.85
            carYaw = aimYaw * smoothstep(u * 0.7)
            carPitch = -0.055 * Math.sin(u * Math.PI * 0.85)
            scanU = 0
            scanIntensity = 1.9
            fx.lockMat.opacity = 0.42 * Math.sin(u * Math.PI)
            fx.lockCone.rotation.y = aimYaw - carYaw
            fx.headMat.opacity = 0.34
            tireSmokeLevel = 0.55 * u
          } else if (t < 2.0) {
            const u = easeInOutCubic((t - 0.85) / 1.15)
            carX = hitX * u
            carZ = KITT_BASE_Z + (hitZ - KITT_BASE_Z) * u
            const driftEnv = smoothstep((u - 0.45) / 0.55)
            carYaw = aimYaw + driftSwing * driftEnv
            carRoll = -driftSwing * 0.14 * driftEnv
            carPitch = -0.035 * (1 - u) + 0.05 * driftEnv
            fx.headMat.opacity = 0.36
            scanIntensity = 1.95
            tireSmokeLevel = 0.45 + 0.65 * driftEnv
            fx.flameMatOuter.opacity = 0.82 * (1 - u * 0.65)
            fx.flameMatCore.opacity = 0.92 * (1 - u * 0.65)
            fx.turboFlames.forEach((f, idx) => f.scale.set(idx % 2 ? 0.55 : 1.0, idx % 2 ? 0.55 : 1.0, (idx % 2 ? 0.8 : 1.25) * (1 - u * 0.5)))
          } else if (t < 2.75) {
            const u = (t - 2.0) / 0.75
            carX = hitX
            carZ = hitZ
            carYaw = aimYaw + driftSwing * (1 - u * 0.25)
            carRoll = -driftSwing * 0.12 * (1 - u)
            carPitch = 0.055 * Math.cos(u * Math.PI * 1.2) * (1 - u)
            tireSmokeLevel = 0.8 * (1 - u)
            fx.headMat.opacity = 0.32 * (1 - u * 0.4)
            scanIntensity = 1.85
            updateBurst(fx.impactA, [pA[0], 0.45, pA[2]], u)
            updateBurst(fx.impactB, [pB[0], 0.45, pB[2]], u)
            setPulse(midX, 0.06, midZ, 0.35 + u * 2.15, (1 - u) * 1.6, 0xff3a28)
          } else {
            const u = easeInOutCubic((t - 2.75) / (dur - 2.75))
            carX = hitX * (1 - u)
            carZ = KITT_BASE_Z + (hitZ - KITT_BASE_Z) * (1 - u)
            carYaw = (aimYaw + driftSwing * 0.75) * (1 - u)
            fx.headMat.opacity = 0.12
          }
        } else if (trial.move === 'drone_smoke') {
          const [pA, pB] = targetPositions()
          const dropX = ((pA[0] + pB[0]) * 0.5) * 0.78
          const dropZ = (pA[2] + pB[2]) * 0.5 - 0.1
          const dropAlt = 1.92
          if (t < 1.25) {
            const u = easeInOutCubic(t / 1.25)
            droneX = DRONE_PATROL.x + (dropX - DRONE_PATROL.x) * u
            droneY = DRONE_PATROL.y + (dropAlt - DRONE_PATROL.y) * u + Math.sin(u * Math.PI) * 0.25
            droneZ = DRONE_PATROL.z + (dropZ - DRONE_PATROL.z) * u
            dronePitch = 0.34 * Math.sin(u * Math.PI)
          } else if (t < 1.95) {
            const dtFall = (t - 1.25) / 0.7
            droneX = dropX
            droneY = dropAlt + 0.06 * Math.sin(dtFall * Math.PI)
            droneZ = dropZ
            fx.smokeCanister.visible = true
            fx.smokeCanister.position.set(dropX, Math.max(0.06, dropAlt - 0.14 - (dropAlt - 0.2) * dtFall * dtFall), dropZ)
            fx.smokeCanister.rotation.set(dtFall * 7.5, dtFall * 3.2, dtFall * 5.0)
          } else {
            const retU = easeInOutCubic((t - 2.0) / 1.55)
            droneX = dropX + (DRONE_PATROL.x - dropX) * retU
            droneY = dropAlt + (DRONE_PATROL.y - dropAlt) * retU + Math.sin(retU * Math.PI) * 0.35
            droneZ = dropZ + (DRONE_PATROL.z - dropZ) * retU
            const sAge = t - 1.95
            const sDur = dur - 1.95
            const sNorm = clamp(sAge / sDur, 0, 1)
            fx.smokeCanister.visible = sNorm < 0.75
            fx.smokeCanister.position.set(dropX, 0.06 + (sAge < 0.28 ? Math.sin((sAge / 0.28) * Math.PI) * 0.18 : 0), dropZ)
            if (sAge < 0.45) setPulse(dropX, 0.06, dropZ, 0.18 + (sAge / 0.45) * 1.9, (1 - sAge / 0.45) * 1.35, 0x4cfaff)
            fx.smokeCloudGroup.visible = true
            fx.smokeCloudGroup.position.set(dropX, 0.12, dropZ)
            for (const p of fx.smokePuffs) {
              const lu = clamp(Math.max(0, sAge - p.delay) / (sDur - p.delay), 0, 1)
              if (lu <= 0) {
                p.mat.opacity = 0
                continue
              }
              const expand = easeOutCubic(Math.min(1, lu * 2.2))
              const ang = p.swirl * lu
              p.sprite.position.set(p.dirX * expand * Math.cos(ang) - p.dirZ * expand * Math.sin(ang), p.rise * Math.pow(lu, 0.72) + 0.1, p.dirX * expand * Math.sin(ang) + p.dirZ * expand * Math.cos(ang))
              const s = p.baseScale * (0.38 + 1.15 * expand + 0.35 * lu)
              p.sprite.scale.set(s * 1.18, s * 0.92, 1)
              p.mat.opacity = smoothstep(lu / 0.14) * (1 - smoothstep((lu - 0.62) / 0.38)) * (p.isNeon ? 0.34 : 0.78)
            }
          }
        } else if (trial.move === 'turbo_boost') {
          const env = Math.sin((t / dur) * Math.PI)
          carPitch = -0.088 * env + Math.sin(t * 40) * 0.01 * env
          carY += 0.036 * env
          carRoll = Math.sin(t * 24) * 0.016 * env
          scanIntensity = 1.65
          tireSmokeLevel = env * 1.1
          fx.flameMatOuter.opacity = 0.9 * env
          fx.flameMatCore.opacity = 0.98 * env
          const flick = 0.85 + 0.35 * Math.sin(t * 58)
          fx.turboFlames.forEach((f, idx) => f.scale.set(idx % 2 ? 0.82 : 1.5, idx % 2 ? 0.82 : 1.5, (idx % 2 ? 1.0 : 1.6) * env * flick))
          setPulse(0, 0.04, KITT_BASE_Z, 0.55 + (t / dur) * 2.4, env * 1.25, 0xff6b38)
        } else if (trial.move === 'donut_sweep') {
          // Blazing 720-degree Neon Burnout Sweep hitting ALL players around the arena!
          const centerZ = 0.08
          if (t < 0.72) {
            const u = easeInOutCubic(t / 0.72)
            carZ = KITT_BASE_Z + (centerZ - KITT_BASE_Z) * u
            carX = -0.35 * Math.sin(u * Math.PI * 0.5)
            carYaw = -0.45 * u
            carPitch = -0.055 * u
            carRoll = 0.08 * u
            scanIntensity = 1.85
            fx.headMat.opacity = 0.34
            tireSmokeLevel = 0.65 * u
            fx.flameMatOuter.opacity = 0.78 * u
            fx.flameMatCore.opacity = 0.92 * u
            fx.turboFlames.forEach((f, idx) => f.scale.set(idx % 2 ? 0.72 : 1.25, idx % 2 ? 0.72 : 1.25, (idx % 2 ? 0.95 : 1.45) * u))
          } else if (t < 3.25) {
            const sU = (t - 0.72) / 2.53
            const env = Math.sin(sU * Math.PI)
            const spinAngle = -0.45 + sU * Math.PI * 4 // 2 full high-speed burnout donuts!
            const orbitR = 0.76 * (0.45 + 0.55 * env)
            carX = Math.cos(spinAngle + Math.PI * 0.5) * orbitR
            carZ = centerZ + Math.sin(spinAngle + Math.PI * 0.5) * orbitR * 0.78
            carYaw = -spinAngle + 0.52 // dramatic tail-out sideways drift angle
            carPitch = -0.048 * env + Math.sin(t * 42) * 0.012
            carRoll = 0.16 * env
            carY += 0.025 * env
            scanU = Math.sin(t * 16)
            scanIntensity = 2.0
            fx.headMat.opacity = 0.36
            tireSmokeLevel = 1.28 * (0.5 + 0.5 * env)
            fx.flameMatOuter.opacity = 0.92 * env
            fx.flameMatCore.opacity = 0.98 * env
            const flick = 0.85 + 0.36 * Math.sin(t * 60)
            fx.turboFlames.forEach((f, idx) => f.scale.set(idx % 2 ? 0.88 : 1.55, idx % 2 ? 0.88 : 1.55, (idx % 2 ? 1.1 : 1.65) * env * flick))
            // Expanding neon burnout shockwave sweeping the whole player arc!
            const ringU = clamp((t - 1.35) / 1.55, 0, 1)
            if (ringU > 0 && ringU < 1) {
              const radius = 0.55 + ringU * 3.85
              const fade = Math.pow(1 - ringU, 1.2)
              fx.empRing.position.set(0, 0.05, centerZ)
              fx.empRing.scale.setScalar(radius)
              fx.empRingMat.opacity = 0.88 * fade
              fx.empRingMat.color.setHex(ringU < 0.45 ? 0xff4590 : 0x3ef8ff)
              setPulse(0, 0.06, centerZ, radius, fade * 1.65, ringU < 0.45 ? 0xff5528 : 0xff3ca8)
            }
            if (t >= 1.8 && t < 2.65) {
              const bU = (t - 1.8) / 0.85
              updateBurst(fx.impactA, [-1.45, 0.48, 0.95], bU)
              updateBurst(fx.impactB, [1.45, 0.48, 0.95], bU)
            }
          } else {
            const rU = easeInOutCubic((t - 3.25) / (dur - 3.25))
            const endAngle = -0.45 + Math.PI * 4
            const startX = Math.cos(endAngle + Math.PI * 0.5) * 0.34
            const startZ = centerZ + Math.sin(endAngle + Math.PI * 0.5) * 0.26
            carX = startX * (1 - rU)
            carZ = startZ + (KITT_BASE_Z - startZ) * rU
            carYaw = 0.52 * (1 - rU)
            tireSmokeLevel = 0.55 * (1 - rU)
            fx.headMat.opacity = 0.14
            fx.empRing.position.set(0, 0.04, KITT_BASE_Z + 0.1)
          }
        } else if (trial.move === 'emp_pulse') {
          if (t < 0.65) {
            const c = t / 0.65
            carY -= 0.032 * c
            scanU = 0
            scanIntensity = 1.2 + 1.2 * c
          } else {
            const p = (t - 0.65) / (dur - 0.65)
            const radius = 0.45 + p * 4.25
            const fade = Math.pow(1 - p, 1.35)
            carY += 0.02 * fade
            fx.empRing.scale.setScalar(radius)
            fx.empRingMat.opacity = 0.85 * fade
            fx.empRingMat.color.setHex(p < 0.35 ? 0x4dfaff : 0xff45b8)
            setPulse(0, 0.04, KITT_BASE_Z + 0.1, radius, fade * 1.25, p < 0.4 ? 0x3ef8ff : 0xff3ca8)
          }
        }
      }
    }

    // Apply GPU uniforms & rigid group matrices (chassis + spinning front/rear axles + drone!)
    for (const m of [cloud.table.mat, cloud.boss.mat]) {
      m.uniforms.uVoidClipZ.value = voidClipZ
      m.uniforms.uCarShatter.value = carShatter
      m.uniforms.uCarChar.value = carChar
    }

    sc.euler.set(carPitch, carYaw, carRoll, 'YXZ')
    sc.quat.setFromEuler(sc.euler)
    sc.pos.set(carX, carY, carZ)
    cloud.groupMats[KITT_GROUPS.KITT_BODY].compose(sc.pos, sc.quat, sc.scale)

    sc.euler.set(0, carYaw, 0, 'YXZ')
    sc.wheelQuat.setFromEuler(sc.euler)
    sc.wheelPos.set(carX, 0, carZ)
    sc.carBaseMat.compose(sc.wheelPos, sc.wheelQuat, sc.scale)
    cloud.groupMats[KITT_GROUPS.KITT_WHEELS].copy(sc.carBaseMat)

    // Wheel rotation from travel + rear burnout spin!
    const stepDx = carX - sc.prevCarX
    const stepDz = carZ - sc.prevCarZ
    if (Math.hypot(stepDx, stepDz) < 1.2) {
      const fwd = stepDx * Math.sin(carYaw) + stepDz * Math.cos(carYaw)
      sc.frontWheelAngle += fwd / WHEEL_RADIUS
      sc.rearWheelAngle += fwd / WHEEL_RADIUS
    }
    if (tireSmokeLevel > 0.08 && !carDead) sc.rearWheelAngle += dt * 28 * tireSmokeLevel
    sc.prevCarX = carX
    sc.prevCarZ = carZ

    const setAxle = (groupIdx: number, axleZ: number, angle: number) => {
      sc.pivotTo.makeTranslation(0, WHEEL_RADIUS, axleZ)
      sc.spinMat.makeRotationX(angle)
      sc.pivotBack.makeTranslation(0, -WHEEL_RADIUS, -axleZ)
      cloud.groupMats[groupIdx].copy(sc.carBaseMat).multiply(sc.pivotTo).multiply(sc.spinMat).multiply(sc.pivotBack)
    }
    setAxle(KITT_GROUPS.KITT_WHEEL_FRONT, FRONT_AXLE_Z, sc.frontWheelAngle)
    setAxle(KITT_GROUPS.KITT_WHEEL_REAR, REAR_AXLE_Z, sc.rearWheelAngle)

    fx.kittAttach.position.copy(sc.pos)
    fx.kittAttach.quaternion.copy(sc.quat)
    fx.kittShadowProxy.visible = carZ + 0.85 > voidClipZ

    // Rear tire burnout smoke puffs (thick white-pearl plumes billowing high & wide out both rear wheel wells!)
    fx.tireSmokeGroup.visible = tireSmokeLevel > 0.01
    if (fx.tireSmokeGroup.visible) {
      for (const p of fx.tireSmokePuffs) {
        const cyc = (elapsed * 1.45 + p.phase) % 1.0
        p.sprite.position.set(p.side * (0.48 + p.spreadX * Math.pow(cyc, 0.72)), 0.16 + p.riseY * Math.pow(cyc, 0.8), -0.58 - p.spreadZ * cyc)
        const s = p.baseScale * (0.55 + 1.65 * cyc)
        p.sprite.scale.set(s * 1.25, s * 0.98, 1)
        p.mat.opacity = smoothstep(cyc / 0.14) * (1 - smoothstep((cyc - 0.52) / 0.48)) * Math.min(1, tireSmokeLevel) * (p.isWarm ? 0.55 : 0.88)
      }
    }

    // Scanner LEDs & dynamic street light (becomes flickering firelight when wrecked!)
    for (const led of fx.scannerLeds) {
      if (carDead || scanIntensity <= 0.01) {
        led.mat.opacity = 0
        continue
      }
      const d = Math.abs(led.u - scanU)
      const g = Math.exp(-d * d * 16.5)
      const br = 0.14 + 0.86 * g
      led.mat.color.setRGB(Math.min(1, br * 1.15 * scanIntensity), Math.pow(g, 3) * 0.58 * scanIntensity, Math.pow(g, 4) * 0.42 * scanIntensity)
      led.mat.opacity = (0.22 + 0.78 * g) * Math.min(1, scanIntensity)
    }
    const scanLocalX = scanU * 0.225
    fx.scannerFlare.position.set(scanLocalX, 0.254, 1.358)
    fx.scannerFlare.scale.set(0.36 * scanIntensity, 0.16 * scanIntensity, 1)
    fx.scannerFlare.material.opacity = carDead ? 0 : Math.min(0.95, scanIntensity)

    for (const m of [cloud.table.mat, cloud.boss.mat]) {
      if (carDead) {
        const fireFlick = 1.45 + 0.55 * Math.sin(elapsed * 17.5) * Math.cos(elapsed * 9.3)
        m.uniforms.uScannerPos.value.set(Math.sin(elapsed * 7.2) * 0.16, 0.72 + Math.sin(elapsed * 13) * 0.1, KITT_BASE_Z + 0.15)
        m.uniforms.uScannerColor.value.setHex(0xff5b18).multiplyScalar(fireFlick)
        m.uniforms.uScannerRange.value = 3.85
      } else {
        sc.scanWorld.set(scanLocalX, 0.28, 1.42).applyQuaternion(sc.quat).add(sc.pos)
        m.uniforms.uScannerPos.value.copy(sc.scanWorld)
        m.uniforms.uScannerColor.value.setHex(0xff1c2e).multiplyScalar(1.65 * scanIntensity)
        m.uniforms.uScannerRange.value = 2.45
      }
    }

    // Cyber-Drone matrix & shadow proxy
    sc.euler.set(dronePitch, droneYaw, droneRoll, 'YXZ')
    sc.quat.setFromEuler(sc.euler)
    sc.pos.set(droneX, droneY, droneZ)
    cloud.groupMats[KITT_GROUPS.DRONE].compose(sc.pos, sc.quat, sc.scale)
    fx.droneShadowProxy.position.copy(sc.pos)
    fx.droneShadowProxy.quaternion.copy(sc.quat)

    // Neon sign subtle flicker
    const flicker = Math.sin(elapsed * 19.3) * Math.sin(elapsed * 7.1) * Math.sin(elapsed * 3.3) > 0.88 ? 0.58 : 1.0
    cloud.table.mat.uniforms.uFlicker.value = flicker
    cloud.soft.mat.uniforms.uFlicker.value = flicker

    // Ground rain puddle splash ripples & vertical splash crowns
    fx.splashGroup.visible = rain && !reducedMotion
    if (fx.splashGroup.visible) {
      for (let i = 0; i < fx.rainSplashes.length; i++) {
        const sp = fx.rainSplashes[i]
        const cyc = (elapsed * sp.speed + sp.phase) % 1.0
        sp.mesh.scale.setScalar(0.025 + sp.maxR * easeOutCubic(cyc))
        sp.mat.opacity = smoothstep(cyc / 0.12) * Math.pow(1 - cyc, 1.35) * 0.68
        const base = i * 18
        if (cyc < 0.34) {
          const cu = cyc / 0.34
          const h = Math.sin(cu * Math.PI) * 0.095
          const out = 0.02 + cu * 0.055
          for (let k = 0; k < 3; k++) {
            const ang = k * 2.0944 + i
            const idx = base + k * 6
            fx.splashCrownPos[idx] = sp.x
            fx.splashCrownPos[idx + 1] = sp.y
            fx.splashCrownPos[idx + 2] = sp.z
            fx.splashCrownPos[idx + 3] = sp.x + Math.cos(ang) * out
            fx.splashCrownPos[idx + 4] = sp.y + h
            fx.splashCrownPos[idx + 5] = sp.z + Math.sin(ang) * out
          }
        } else {
          for (let k = 0; k < 18; k++) fx.splashCrownPos[base + k] = 0
        }
      }
      fx.splashCrownGeo.attributes.position.needsUpdate = true
    }
  }, -2)

  return (
    <>
      <ArenaArtLayer kind="table" solidSurface renderOrder={1}>
        <primitive object={cloud.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" solidSurface renderOrder={4}>
        <primitive object={cloud.boss.mesh} />
      </ArenaArtLayer>
      <primitive object={cloud.soft.mesh} />
      <primitive object={fx.root} />
      <mesh name="KITT-areenan varjoja vastaanottava taso" geometry={receiverGeo} position-y={-0.032} receiveShadow renderOrder={3}>
        <shadowMaterial transparent opacity={0.56} depthWrite={false} />
      </mesh>
    </>
  )
}
