// Lilith (Diablo 4 Crimson Cathedral) Raid Arena & Articulated Boss Controller
// - Splits cathedral/stained-glass/pews/2-pillar/2-center-torch table & razor-sculpted Lilith into ArenaArtLayer passes
// - Volumetric golden-crimson GODRAYS streaming down from the Gothic stained-glass rose window!
// - Complete castShadow proxy meshes for pillars, pews, torches, stained-glass arch & Lilith!
// - Intro: rises straight UP out of a crimson blood pool with dripping blood drops, wings FOLDED CLOSED first,
//   then UNFURLS both massive demon wings wide once risen!
// - 5 Signature Moves:
//     1) blood_petals   — 32 fluttering crimson petals/leaves RAINING DOWN from high above across ALL players (AoE)!
//     2) crimson_chains — real 3D interlocking metal-crimson CHAIN (kettinki) linking Player A <===> Player B +
//                         spinning chains orbiting BOTH linked characters AND marching around BOTH linked playing cards!
//     3) blood_tornado  — Lilith flaps wings & levitates higher while 3 swirling 3D crimson blood tornadoes rise from the floor!
//     4) blood_blight   — wide glowing crimson blood puddle under the player party (Crit chance -50% · 2k)!
//     5) claw_slash     — glides in and slashes 1 player first with LEFT hand (780ms), then immediately RIGHT hand (1240ms)!
// - Death: melts downward into liquid crimson blood pooling on the cathedral floor (ZERO purple plasma!) while chest rises!

import { useFrame, useLoader } from '@react-three/fiber'
import { Suspense, use, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  FileLoader,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import { lilithCombat } from '../../cards/lilithCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { requestGarment } from '../fittedWardrobe'
import { cardTransform } from '../formation'
import { GaussianActor } from '../GaussianActor'
import { clamp, seeded } from '../kitt/kittSurface'
import { fitPerusasu, readHairBuffer, readPlayerScan } from '../perusasuFit'
import { hasPlayerBase, visiblePlayerFace } from '../playerBaseAvailable'
import { makePlayerPose, playerJointCount } from '../playerMotion.js'
import { raidSplatUrl } from '../playerWeaponParts'
import {
  CANDELABRA_POSITIONS,
  cathedralFloorHeight,
  CATHEDRAL_PEWS,
  CATHEDRAL_PILLARS,
  getLilithDioramaCloud,
  insideCathedralOval,
  LILITH_BASE_Z,
  LILITH_GROUPS,
  LILITH_PIVOTS,
  TABLE_RX,
  TABLE_RZ,
} from './lilithSceneData'
import { createLilithCloudObjects } from './lilithSplatMaterial'

export type LilithMove = 'intro' | 'blood_petals' | 'crimson_chains' | 'blood_tornado' | 'blood_blight' | 'claw_slash'
export type LilithTrial = {
  move: LilithMove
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

function makeGodrayTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 256)
  // Soft vertical beam falloff from stained-glass top -> soft floor dissipation
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256)
  vGrad.addColorStop(0.0, 'rgba(255, 195, 95, 0.0)')
  vGrad.addColorStop(0.14, 'rgba(255, 178, 72, 0.72)')
  vGrad.addColorStop(0.45, 'rgba(255, 92, 34, 0.44)')
  vGrad.addColorStop(0.82, 'rgba(205, 32, 18, 0.16)')
  vGrad.addColorStop(1.0, 'rgba(140, 10, 10, 0.0)')
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 128, 256)
  // Horizontal soft-edge feathering so each godray shaft has zero hard quad edges!
  ctx.globalCompositeOperation = 'destination-in'
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0)
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)')
  hGrad.addColorStop(0.28, 'rgba(255,255,255,0.85)')
  hGrad.addColorStop(0.50, 'rgba(255,255,255,1.0)')
  hGrad.addColorStop(0.72, 'rgba(255,255,255,0.85)')
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)')
  ctx.fillStyle = hGrad
  ctx.fillRect(0, 0, 128, 256)
  ctx.globalCompositeOperation = 'source-over'
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeBloodPetalLeafTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  ctx.save()
  ctx.translate(64, 64)
  ctx.rotate(-0.32)
  const grad = ctx.createLinearGradient(0, -48, 0, 48)
  grad.addColorStop(0, '#ff4830')
  grad.addColorStop(0.45, '#c40f18')
  grad.addColorStop(1, '#58040a')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(0, -52)
  ctx.bezierCurveTo(38, -28, 34, 24, 0, 50)
  ctx.bezierCurveTo(-34, 24, -38, -28, 0, -52)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 160, 120, 0.72)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(0, -42)
  ctx.lineTo(0, 42)
  ctx.stroke()
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeBloodTornadoTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)
  for (let i = 0; i < 14; i++) {
    const y0 = (i / 14) * 256
    const grad = ctx.createLinearGradient(0, y0, 256, y0 + 52)
    grad.addColorStop(0, 'rgba(95, 4, 8, 0.0)')
    grad.addColorStop(0.32, 'rgba(220, 18, 22, 0.78)')
    grad.addColorStop(0.55, 'rgba(255, 84, 48, 0.92)')
    grad.addColorStop(0.80, 'rgba(175, 12, 16, 0.65)')
    grad.addColorStop(1, 'rgba(70, 2, 6, 0.0)')
    ctx.strokeStyle = grad
    ctx.lineWidth = 10 + (i % 3) * 4
    ctx.beginPath()
    ctx.moveTo(0, y0)
    ctx.bezierCurveTo(85, y0 + 26, 170, y0 + 10, 256, y0 + 44)
    ctx.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function makeClawSlashTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  for (const off of [-20, 0, 20]) {
    const g = ctx.createLinearGradient(12, 16 + off, 116, 112 + off)
    g.addColorStop(0, 'rgba(255, 50, 30, 0)')
    g.addColorStop(0.35, 'rgba(255, 42, 24, 0.92)')
    g.addColorStop(0.55, 'rgba(255, 185, 140, 1.0)')
    g.addColorStop(0.75, 'rgba(220, 14, 18, 0.85)')
    g.addColorStop(1, 'rgba(120, 0, 8, 0)')
    ctx.strokeStyle = g
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(14, 18 + off)
    ctx.quadraticCurveTo(64, 52 + off, 114, 108 + off)
    ctx.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildContouredCathedralShadowGeo() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []
  positions.push(0, cathedralFloorHeight(0, 0) + 0.082, 0)
  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, cathedralFloorHeight(x, z) + 0.082, z)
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
const TMP_Q2 = new Quaternion()
const TMP_E = new Euler()
const TMP_V = new Vector3()
const TMP_S = new Vector3(1, 1, 1)
const TMP_DIR = new Vector3()
const TMP_POS = new Vector3()
const UP_VEC = new Vector3(0, 1, 0)

// Total instanced 3D chain links (`kettinki`):
// 0..23: Player A <===> Player B Soul-Link chain (24 links)
// 24..47: Orbiting helical chains spinning around Player A & Player B characters (12 each)
// 48..79: Spinning perimeter chains wrapping around Player A & Player B's PLAYING CARDS (16 each)
// 80..103: Whip chains from Lilith's hands to Player A & B during cast (12 each)
const CHAIN_LINK_COUNT = 104

function pivotRotationMatrix(pivot: readonly [number, number, number], rx: number, ry: number, rz: number, out: Matrix4) {
  TMP_P1.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_E.set(rx, ry, rz, 'YXZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

// Compute point along a rounded rectangle perimeter (for chain marching around a playing card!)
function cardPerimeterPoint(uNorm: number, halfW: number, halfH: number): [number, number, number] {
  const u = ((uNorm % 1) + 1) % 1
  const p = u * 4
  if (p < 1) return [-halfW + p * 2 * halfW, halfH, 0]
  if (p < 2) return [halfW, halfH - (p - 1) * 2 * halfH, Math.PI * 0.5]
  if (p < 3) return [halfW - (p - 2) * 2 * halfW, -halfH, Math.PI]
  return [-halfW, -halfH + (p - 3) * 2 * halfH, Math.PI * 1.5]
}

// Lowered volumetric stained-glass GODRAYS streaming right through the lower/mid cathedral window across Lilith & the floor!
const GODRAY_SHAFTS = [
  { pos: [-1.02, 1.24, -1.68] as [number, number, number], rot: [-0.74, 0.24, -0.18] as [number, number, number], size: [0.95, 4.1] as [number, number], phase: 0.0 },
  { pos: [-0.42, 1.38, -1.48] as [number, number, number], rot: [-0.78, 0.12, -0.08] as [number, number, number], size: [1.15, 4.5] as [number, number], phase: 1.1 },
  { pos: [0.0, 1.46, -1.38] as [number, number, number], rot: [-0.80, 0.0, 0.0] as [number, number, number], size: [1.35, 4.8] as [number, number], phase: 2.2 },
  { pos: [0.46, 1.36, -1.48] as [number, number, number], rot: [-0.78, -0.12, 0.08] as [number, number, number], size: [1.15, 4.5] as [number, number], phase: 3.3 },
  { pos: [1.05, 1.22, -1.68] as [number, number, number], rot: [-0.74, -0.24, 0.18] as [number, number, number], size: [0.95, 4.1] as [number, number], phase: 4.4 },
]

// Real 3D Player Hero (`Perusasu`) dressed in the game's `goth-f` gothic outfit, long wavy copper-crimson hair & porcelain skin!
type LilithHeroAnimState = {
  armL: number
  armR: number
  castLift: number
  headPitch: number
  headYaw: number
}

function LilithPlayerBody({
  animRef,
  reducedMotion,
}: {
  animRef: React.MutableRefObject<LilithHeroAnimState>
  reducedMotion: boolean
}) {
  const face = visiblePlayerFace({ body: 'f', face: 'face-2' }, false)
  const base = use(readPlayerScan('original'))
  const head = use(readPlayerScan(face))
  const packed = useLoader(FileLoader, raidSplatUrl, (loader) => loader.setResponseType('arraybuffer')) as ArrayBuffer
  const hair = use(readHairBuffer())
  const garmentReq = requestGarment('goth', false)
  const fitted = garmentReq ? use(garmentReq) : undefined

  const model = useMemo(
    () =>
      fitPerusasu(
        base,
        head,
        face,
        false,
        'black',
        { clothing: 'goth', wings: null, glasses: null, ears: null, tail: null },
        packed,
        2,
        hair,
        fitted,
        undefined,
        { chest: 74, waist: 38, hips: 66 },
        'porcelain',
      ),
    [base, head, face, packed, hair, fitted],
  )

  const rig = useMemo(() => makePlayerPose({ Euler, Matrix4, Vector3 }), [])
  const headFit = useMemo(() => {
    const m = new Matrix4().makeRotationX((-11 * Math.PI) / 180)
    const neck = new Vector3(0.003, 1.516, -0.041)
    m.setPosition(neck.clone().add(new Vector3(0, -0.0135, 0.032)).sub(neck.clone().applyMatrix4(m)))
    return m
  }, [])
  const mRot = useMemo(() => new Matrix4(), [])
  const mP1 = useMemo(() => new Matrix4(), [])
  const mP2 = useMemo(() => new Matrix4(), [])
  const mE = useMemo(() => new Euler(0, 0, 0, 'YXZ'), [])
  const mBone = useMemo(() => new Matrix4(), [])

  const applyJointPivot = (pose: Float32Array, jointIndices: number[], pivot: [number, number, number], rx: number, ry: number, rz: number) => {
    mE.set(rx, ry, rz, 'YXZ')
    mP1.makeTranslation(pivot[0], pivot[1], pivot[2])
    mRot.makeRotationFromEuler(mE)
    mP2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
    mP1.multiply(mRot).multiply(mP2)
    for (const j of jointIndices) {
      if (j >= playerJointCount) continue
      mBone.fromArray(pose, j * 16)
      mBone.premultiply(mP1)
      mBone.toArray(pose, j * 16)
    }
  }

  return (
    <GaussianActor
      name="Lilith Pelaajahahmo"
      data={model}
      position={[0, 0, 0]}
      yaw={0}
      scale={1.24}
      artLayer="boss"
      renderOrder={4}
      sample={(pose, time) => {
        rig('idle', reducedMotion ? 0 : time, headFit, pose)
        if (!reducedMotion) {
          const st = animRef.current
          // Raise arms gracefully during spells or swipe left/right during claw_slash!
          const lPitch = st.armL + st.castLift * -0.95
          const rPitch = st.armR + st.castLift * -0.95
          if (Math.abs(lPitch) > 0.02 || st.castLift > 0.02) {
            applyJointPivot(pose, [4, 5, 6, 7], [0.161, 1.357, -0.057], lPitch, 0, st.castLift * 0.45)
          }
          if (Math.abs(rPitch) > 0.02 || st.castLift > 0.02) {
            applyJointPivot(pose, [8, 9, 10, 11], [-0.161, 1.357, -0.060], rPitch, 0, -st.castLift * 0.45)
          }
          if (Math.abs(st.headPitch) > 0.01 || Math.abs(st.headYaw) > 0.01) {
            applyJointPivot(pose, [3], [0, 1.516, -0.041], st.headPitch, st.headYaw, 0)
          }
        }
      }}
    />
  )
}

export default function LilithArena({
  slots,
  trial,
  linkedIndices,
  bloodPuddleActive = false,
  hitAt = -Infinity,
  defeatedAt,
  rain = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: LilithTrial
  linkedIndices?: number[]
  bloodPuddleActive?: boolean
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getLilithDioramaCloud(), [])
  const objs = useMemo(() => createLilithCloudObjects(cloud), [cloud])
  const bossProxyRef = useRef<Group>(null)
  const headProxyRef = useRef<Group>(null)
  const wingRProxyRef = useRef<Group>(null)
  const wingLProxyRef = useRef<Group>(null)
  const shadowOnlyMat = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  const heroGroupRef = useRef<Group>(null)
  const heroAnimRef = useRef<LilithHeroAnimState>({ armL: 0, armR: 0, castLift: 0, headPitch: 0, headYaw: 0 })

  const bloodTex = useMemo(
    () => makeSoftCircleTexture('rgba(235, 36, 26, 0.94)', 'rgba(155, 8, 12, 0.66)', 'rgba(48, 2, 6, 0.0)'),
    [],
  )
  const godrayTex = useMemo(() => makeGodrayTexture(), [])
  const petalLeafTex = useMemo(() => makeBloodPetalLeafTexture(), [])
  const tornadoTex = useMemo(() => makeBloodTornadoTexture(), [])
  const clawSlashTex = useMemo(() => makeClawSlashTexture(), [])

  const shadowGeo = useMemo(() => buildContouredCathedralShadowGeo(), [])
  const godrayGeo = useMemo(() => new PlaneGeometry(1.0, 1.0), [])
  // Real 3D elongated iron-crimson chain link torus (`kettinki`)
  const chainLinkGeo = useMemo(() => {
    const g = new TorusGeometry(0.056, 0.017, 6, 12)
    g.scale(1.38, 0.82, 1.0)
    return g
  }, [])
  const chainLinkMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#3c1416',
        emissive: '#ff2b14',
        emissiveIntensity: 1.35,
        roughness: 0.35,
        metalness: 0.82,
      }),
    [],
  )
  const chainInstRef = useRef<InstancedMesh>(null)

  // Volumetric cathedral stained-glass GODRAYS materials
  const godrayMats = useMemo(
    () =>
      GODRAY_SHAFTS.map(
        (_, i) =>
          new MeshBasicMaterial({
            map: godrayTex,
            color: i === 2 ? '#ffb852' : '#ff6c2c',
            transparent: true,
            opacity: 0.28,
            blending: AdditiveBlending,
            depthWrite: false,
            side: DoubleSide,
          }),
      ),
    [godrayTex],
  )

  // 3 swirling 3D crimson blood-tornado funnels for `blood_tornado`
  const tornadoGeo = useMemo(() => new CylinderGeometry(0.46, 0.09, 2.35, 16, 1, true), [])
  const bloodPoolGeo = useMemo(() => new CircleGeometry(1.0, 36), [])
  const ringGeo = useMemo(() => new RingGeometry(0.76, 1.0, 48), [])
  const bloodDropGeo = useMemo(() => new SphereGeometry(0.032, 7, 7), [])
  const splashRingGeo = useMemo(() => new RingGeometry(0.55, 1.0, 18), [])
  const splashDropGeo = useMemo(() => new SphereGeometry(0.024, 6, 6), [])

  const tornadoRefs = useRef<(Mesh | null)[]>([])
  const tornadoMats = useMemo(
    () =>
      Array.from(
        { length: 3 },
        () =>
          new MeshBasicMaterial({
            map: tornadoTex,
            color: '#ff3422',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
            side: DoubleSide,
          }),
      ),
    [tornadoTex],
  )

  // Intro & Death bubbling crimson blood pool under Lilith + Blight puddle under players
  const bossPoolRef = useRef<Mesh>(null)
  const bossPoolMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#6b060d',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )
  const blightPoolRef = useRef<Mesh>(null)
  const blightPoolMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#7a0610',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )

  const sigilRingRef = useRef<Mesh>(null)
  const sigilRingMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ff2e18',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [],
  )

  // 14 dripping crimson blood droplets falling off Lilith during her blood-pool rise intro!
  const dripRefs = useRef<(Mesh | null)[]>([])
  const dripSeeds = useMemo(() => {
    const r = seeded(6661)
    return Array.from({ length: 14 }, () => ({
      x: (r() - 0.5) * 1.15,
      z: (r() - 0.5) * 0.55,
      topY: 0.95 + r() * 1.25,
      phase: r(),
      speed: 1.15 + r() * 0.95,
    }))
  }, [])
  const dripMat = useMemo(
    () => new MeshBasicMaterial({ color: '#c40b14', transparent: true, opacity: 0, depthWrite: false }),
    [],
  )

  // 32 fluttering crimson blood-petal leaves raining down from high above across ALL players (AoE)!
  const petalRefs = useRef<(Sprite | null)[]>([])
  const petalSeeds = useMemo(() => {
    const r = seeded(6619)
    return Array.from({ length: 32 }, (_, i) => ({
      xSpread: (r() - 0.5) * 5.2,
      zSpread: -0.8 + r() * 3.8,
      yOffset: r(),
      speed: 0.44 + r() * 0.48,
      swayAmp: 0.24 + r() * 0.34,
      swayFreq: 2.2 + r() * 2.4,
      scale: 0.24 + r() * 0.24,
      phase: r() * Math.PI * 2,
      ambient: i < 10,
    }))
  }, [])
  const petalMats = useMemo(
    () =>
      petalSeeds.map(
        (_, i) =>
          new SpriteMaterial({
            map: petalLeafTex,
            color: i % 3 === 0 ? '#ff5238' : '#d8121a',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [petalLeafTex, petalSeeds],
  )

  // Ground-impact crimson shatter burst rings when falling blood petals hit the floor & disintegrate!
  const petalBurstRefs = useRef<(Mesh | null)[]>([])
  const petalBurstMats = useMemo(
    () =>
      petalSeeds.map(
        () =>
          new MeshBasicMaterial({
            color: '#ff2e1c',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [petalSeeds],
  )

  // Twin Left -> Right melee claw-slash sprites for `claw_slash`
  const slashLRef = useRef<Sprite>(null)
  const slashRRef = useRef<Sprite>(null)
  const slashLMat = useMemo(
    () =>
      new SpriteMaterial({
        map: clawSlashTex,
        color: '#ff3420',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [clawSlashTex],
  )
  const slashRMat = useMemo(
    () =>
      new SpriteMaterial({
        map: clawSlashTex,
        color: '#ff5230',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        rotation: Math.PI * 0.5,
      }),
    [clawSlashTex],
  )

  // Rain splashes on the blood-slick cathedral marble floor
  const rainRingRefs = useRef<(Mesh | null)[]>([])
  const rainDropRefs = useRef<(Mesh | null)[]>([])
  const rainSeeds = useMemo(() => {
    const r = seeded(8842)
    const list: { x: number; z: number; y: number; phase: number; rate: number; maxRad: number }[] = []
    let tries = 0
    while (list.length < 26 && tries < 260) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.86
      const z = (r() * 2 - 1) * TABLE_RZ * 0.86
      if (!insideCathedralOval(x, z, 0.88)) continue
      if (z < -3.25) continue
      list.push({
        x,
        z,
        y: cathedralFloorHeight(x, z) + 0.036,
        phase: r(),
        rate: 1.3 + r() * 1.15,
        maxRad: 0.10 + r() * 0.09,
      })
    }
    return list
  }, [])
  const rainRingMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#ff8a7a', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false })),
    [rainSeeds],
  )
  const rainDropMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#ffb8a8', transparent: true, opacity: 0, depthWrite: false })),
    [rainSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      bloodTex.dispose()
      godrayTex.dispose()
      petalLeafTex.dispose()
      tornadoTex.dispose()
      clawSlashTex.dispose()
      shadowGeo.dispose()
      godrayGeo.dispose()
      chainLinkGeo.dispose()
      chainLinkMat.dispose()
      for (const m of godrayMats) m.dispose()
      tornadoGeo.dispose()
      bloodPoolGeo.dispose()
      ringGeo.dispose()
      bloodDropGeo.dispose()
      splashRingGeo.dispose()
      splashDropGeo.dispose()
      for (const m of tornadoMats) m.dispose()
      bossPoolMat.dispose()
      blightPoolMat.dispose()
      sigilRingMat.dispose()
      dripMat.dispose()
      for (const m of petalMats) m.dispose()
      for (const m of petalBurstMats) m.dispose()
      slashLMat.dispose()
      slashRMat.dispose()
      for (const m of rainRingMats) m.dispose()
      for (const m of rainDropMats) m.dispose()
      shadowOnlyMat.dispose()
    }
  }, [
    objs, bloodTex, godrayTex, petalLeafTex, tornadoTex, clawSlashTex, shadowGeo, godrayGeo, chainLinkGeo,
    chainLinkMat, godrayMats, tornadoGeo, bloodPoolGeo, ringGeo, bloodDropGeo, splashRingGeo, splashDropGeo,
    tornadoMats, bossPoolMat, blightPoolMat, sigilRingMat, dripMat, petalMats, petalBurstMats, slashLMat, slashRMat,
    rainRingMats, rainDropMats, shadowOnlyMat,
  ])

  const mBody = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mWingR = useMemo(() => new Matrix4(), [])
  const mWingL = useMemo(() => new Matrix4(), [])
  const mArmR = useMemo(() => new Matrix4(), [])
  const mArmL = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])
  const mZero = useMemo(() => new Matrix4().makeScale(0, 0, 0), [])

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
      part.mat.uniforms.uLocalColor.value[0].set('#ff5822').multiplyScalar(1.35 * sideLight)
      part.mat.uniforms.uLocalColor.value[1].set('#ff4818').multiplyScalar(1.35 * sideLight)
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight

    objs.groupMats[LILITH_GROUPS.STATIC].identity()
    objs.groupMats[LILITH_GROUPS.CANDLE_GLOW].identity()

    // Soft volumetric stained-glass GODRAYS pulsing gently from the cathedral window!
    for (let i = 0; i < GODRAY_SHAFTS.length; i++) {
      const sh = GODRAY_SHAFTS[i]
      const pulse = 0.22 + 0.08 * Math.sin(t * 1.15 + sh.phase)
      godrayMats[i].opacity = pulse * clamp(cfg.keyIntensity, 0.4, 1.5)
    }

    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Default hovering Diablo 4 cathedral stance
    const floorY = cathedralFloorHeight(0, LILITH_BASE_Z)
    let bossX = 0
    let bossY = floorY + 0.14 + Math.sin(t * 1.8) * 0.055
    let bossZ = LILITH_BASE_Z
    let bodyPitch = 0.03 * Math.sin(t * 1.4)
    let bodyYaw = Math.sin(t * 0.65) * 0.06
    let bodyScale = 0.96

    let headPitch = -0.04 + Math.sin(t * 1.2) * 0.03
    let headYaw = Math.sin(t * 0.85) * 0.08
    let wingRYaw = -0.14 + Math.sin(t * 1.7) * 0.14
    let wingLYaw = 0.14 - Math.sin(t * 1.7) * 0.14
    let wingRZ = Math.sin(t * 1.7) * 0.08
    let wingLZ = -Math.sin(t * 1.7) * 0.08

    let armRPitch = -0.18 + Math.sin(t * 1.5) * 0.06
    let armLPitch = -0.18 + Math.cos(t * 1.5) * 0.06
    let armRYaw = 0
    let armLYaw = 0
    let armRZ = -0.22
    let armLZ = 0.22

    let bloodGlow = 0.18 + 0.10 * Math.sin(t * 2.4)
    let dissolve = 0
    let pulsePower = 0
    let pulseRadius = 0
    let sigilOpacity = 0
    let sigilScale = 1.0
    let bossPoolOpacity = 0.14
    let bossPoolScale = 0.85
    let blightPoolOpacity = 0
    let blightPoolScale = 1.0
    let dripActive = false
    let petalStormAmt = 0
    let petalStormAge = 0
    let tornadoSwirlAmt = 0
    let tornadoSwirlAge = 0

    // Persistent Blood Blight puddle stays visibly glowing while debuff is active (both in live raids & preview!)
    if (bloodPuddleActive) {
      blightPoolOpacity = 0.72 + 0.12 * Math.sin(t * 2.8)
      blightPoolScale = 2.15 + 0.06 * Math.sin(t * 2.0)
    }

    // Persistent Soul-Link 3D chains stay visibly spinning around BOTH linked heroes & playing cards while linked!
    let chainsActive = Boolean(linkedIndices && linkedIndices.length >= 2)
    let chainAge = chainsActive ? 2.5 : 0
    let chainTargets: number[] = linkedIndices && linkedIndices.length >= 2 ? linkedIndices : []
    let chainCasting = false

    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.55, 2.2]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.55, slot.position[2]]
    }

    for (let i = 0; i < tornadoRefs.current.length; i++) {
      if (tornadoRefs.current[i]) tornadoRefs.current[i]!.visible = false
      tornadoMats[i].opacity = 0
    }
    if (slashLRef.current) slashLRef.current.visible = false
    if (slashRRef.current) slashRRef.current.visible = false
    slashLMat.opacity = 0
    slashRMat.opacity = 0

    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    if (deathAge >= 0) {
      if (reducedMotion) {
        dissolve = 1
        bodyScale = 0.0001
        bossPoolOpacity = 0.85
        bossPoolScale = 1.65
      } else {
        const reelU = SMOOTH(0.0, 0.65, deathAge)
        const meltU = SMOOTH(0.55, 2.25, deathAge)
        bossY = floorY + 0.16 + reelU * 0.12 - meltU * 0.65
        bodyPitch = 0.12 * reelU + 0.25 * meltU
        wingRYaw = -0.14 + reelU * 0.85
        wingLYaw = 0.14 - reelU * 0.85
        armRPitch = -0.55 * reelU
        armLPitch = -0.55 * reelU
        bloodGlow = 1.25 * (1 - meltU * 0.65)
        dissolve = meltU
        if (meltU >= 0.995) bodyScale = 0.0001
        bossPoolOpacity = 0.25 + SMOOTH(0.35, 1.85, deathAge) * 0.70
        bossPoolScale = 0.95 + SMOOTH(0.35, 2.35, deathAge) * 0.85
        sigilOpacity = Math.sin(clamp(deathAge / 2.6, 0, 1) * Math.PI) * 0.72
        sigilScale = 0.8 + clamp(deathAge / 2.6, 0, 1) * 1.6
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000
      if (trial.move === 'intro' && age >= 0 && age < lilithCombat.intro.durationMs / 1000) {
        const poolU = SMOOTH(0.0, 0.55, age) * (1 - SMOOTH(4.3, 5.6, age) * 0.72)
        const riseU = SMOOTH(0.28, 2.35, age)
        const unfurlU = SMOOTH(2.38, 3.85, age)
        bossPoolOpacity = 0.15 + 0.80 * poolU
        bossPoolScale = 0.55 + 0.95 * SMOOTH(0.0, 1.4, age)
        bossY = floorY - 1.92 * (1 - riseU) + 0.16 + Math.sin(age * 2.2) * 0.04
        wingRYaw = 1.38 * (1 - unfurlU) - 0.22 * unfurlU
        wingLYaw = -1.38 * (1 - unfurlU) + 0.22 * unfurlU
        wingRZ = -0.28 * (1 - unfurlU) + 0.12 * unfurlU
        wingLZ = 0.28 * (1 - unfurlU) - 0.12 * unfurlU
        armRPitch = 0.22 * (1 - unfurlU) - 0.85 * unfurlU * (1 - SMOOTH(4.4, 5.5, age) * 0.65)
        armLPitch = 0.22 * (1 - unfurlU) - 0.85 * unfurlU * (1 - SMOOTH(4.4, 5.5, age) * 0.65)
        armRZ = -0.18 - 0.52 * unfurlU
        armLZ = 0.18 + 0.52 * unfurlU
        headPitch = 0.18 * (1 - unfurlU) - 0.08 * unfurlU
        bloodGlow = 0.45 + 1.15 * unfurlU * (1 - SMOOTH(4.5, 5.6, age) * 0.55)
        sigilOpacity = Math.sin(clamp(age / 3.9, 0, 1) * Math.PI) * 0.82
        sigilScale = 0.72 + clamp(age / 3.9, 0, 1) * 1.45
        dripActive = age > 0.65 && age < 4.35
      } else if (trial.move === 'blood_petals' && age >= 0 && age < lilithCombat.blood_petals.durationMs / 1000) {
        const castU = SMOOTH(0.15, 0.75, age) * (1 - SMOOTH(2.55, 3.35, age))
        bossY = floorY + 0.30 * castU + 0.14
        wingRYaw = -0.38 * castU - 0.12
        wingLYaw = 0.38 * castU + 0.12
        armRPitch = -1.42 * castU
        armLPitch = -1.42 * castU
        armRZ = -0.52 * castU
        armLZ = 0.52 * castU
        headPitch = -0.18 * castU
        bloodGlow = 0.35 + 1.05 * castU
        petalStormAmt = SMOOTH(0.22, 0.65, age) * (1 - SMOOTH(2.65, 3.40, age))
        petalStormAge = age
      } else if (trial.move === 'crimson_chains' && age >= 0 && age < 4.8) {
        const castU = SMOOTH(0.14, 0.75, age) * (1 - SMOOTH(2.55, 3.35, age))
        bossY = floorY + 0.24 * castU + 0.14
        armRPitch = -1.35 * castU
        armLPitch = -1.35 * castU
        armRZ = -0.35 * castU
        armLZ = 0.35 * castU
        wingRYaw = -0.34 * castU
        wingLYaw = 0.34 * castU
        bloodGlow = 0.35 + 1.15 * castU
        chainTargets = trial.targetIndices?.length ? trial.targetIndices : slots.length >= 2 ? [0, slots.length - 1] : [0]
        if (age > 0.45) {
          chainsActive = true
          chainCasting = true
          chainAge = age
        }
      } else if (trial.move === 'blood_tornado' && age >= 0 && age < lilithCombat.blood_tornado.durationMs / 1000) {
        const liftU = SMOOTH(0.15, 0.95, age) * (1 - SMOOTH(3.15, 4.00, age))
        const flap = Math.sin(age * 16.5)
        bossY = floorY + 0.92 * liftU + 0.18 + Math.sin(age * 8.2) * 0.08 * liftU
        wingRYaw = (-0.28 + flap * 0.58) * liftU - 0.10 * (1 - liftU)
        wingLYaw = (0.28 - flap * 0.58) * liftU + 0.10 * (1 - liftU)
        wingRZ = (0.20 + flap * 0.28) * liftU
        wingLZ = (-0.20 - flap * 0.28) * liftU
        armRPitch = -1.48 * liftU
        armLPitch = -1.48 * liftU
        armRZ = -0.72 * liftU
        armLZ = 0.72 * liftU
        headPitch = -0.20 * liftU
        bloodGlow = 0.50 + 1.55 * liftU

        const tAge = age - 0.85
        if (tAge >= 0 && tAge < 2.75) {
          const u = clamp(tAge / 2.75, 0, 1)
          const env = Math.sin(u * Math.PI)
          tornadoSwirlAmt = env
          tornadoSwirlAge = tAge
          tornadoTex.offset.x = (t * 2.4) % 1
          tornadoTex.offset.y = -(t * 1.4) % 1
          pulsePower = env * 1.25
          pulseRadius = 0.9 + u * 4.4
          const laneXs = [-1.45, 0.0, 1.45]
          for (let i = 0; i < 3; i++) {
            const tm = tornadoRefs.current[i]
            if (!tm) continue
            const swirlAng = age * (3.4 + i * 0.7) + i * 2.1
            const tx = laneXs[i] + Math.cos(swirlAng) * 0.45
            const tz = 0.55 + u * 1.45 + Math.sin(swirlAng) * 0.35
            const hScale = 0.22 + env * 1.08
            tm.visible = env > 0.02
            tm.position.set(tx, floorY + 1.18 * hScale, tz)
            tm.rotation.y = age * (7.5 + i * 1.4)
            tm.scale.set(0.75 + 0.45 * env, hScale, 0.75 + 0.45 * env)
            tornadoMats[i].opacity = env * 0.88
          }
        }
      } else if (trial.move === 'blood_blight' && age >= 0 && age < lilithCombat.blood_blight.durationMs / 1000) {
        const buildU = SMOOTH(0.15, 1.15, age) * (1 - SMOOTH(2.55, 3.25, age))
        bossY = floorY + 0.32 * buildU + 0.14
        wingRYaw = -0.40 * buildU
        wingLYaw = 0.40 * buildU
        armRPitch = -1.35 * buildU
        armLPitch = -1.35 * buildU
        armRZ = -0.60 * buildU
        armLZ = 0.60 * buildU
        bloodGlow = 0.38 + 1.35 * buildU
        const poolAge = age - 0.95
        if (poolAge >= 0 && poolAge < 2.25) {
          const u = clamp(poolAge / 2.25, 0, 1)
          const env = SMOOTH(0.0, 0.25, u) * (bloodPuddleActive ? 1.0 : (1 - SMOOTH(0.75, 1.0, u)))
          blightPoolOpacity = Math.max(blightPoolOpacity, env * 0.84)
          blightPoolScale = Math.max(blightPoolScale, 0.55 + SMOOTH(0.0, 0.45, u) * 1.65)
          pulsePower = Math.sin(u * Math.PI) * 1.15
          pulseRadius = 0.8 + u * 4.4
          sigilOpacity = (1 - u) * 0.72
          sigilScale = 0.7 + u * 3.8
        }
      } else if (trial.move === 'claw_slash' && age >= 0 && age < lilithCombat.claw_slash.durationMs / 1000) {
        const targets = trial.targetIndices?.length ? trial.targetIndices : [Math.floor(slots.length / 2)]
        const tPos = getSlotPos(targets[0] ?? 0)
        const dashIn = SMOOTH(0.05, 0.55, age) * (1 - SMOOTH(1.65, 2.55, age))
        bossX = tPos[0] * 0.72 * dashIn
        bossZ = LILITH_BASE_Z + (tPos[2] - 0.92 - LILITH_BASE_Z) * dashIn
        bossY = floorY + 0.18 + 0.16 * dashIn
        bodyPitch = 0.20 * dashIn
        wingRYaw = -0.45 * dashIn
        wingLYaw = 0.45 * dashIn

        const leftWind = SMOOTH(0.42, 0.66, age) * (1 - SMOOTH(0.68, 0.92, age))
        const leftStrike = SMOOTH(0.66, 0.78, age) * (1 - SMOOTH(0.84, 1.08, age))
        const rightWind = SMOOTH(0.92, 1.12, age) * (1 - SMOOTH(1.14, 1.38, age))
        const rightStrike = SMOOTH(1.12, 1.24, age) * (1 - SMOOTH(1.32, 1.62, age))

        bodyYaw = -0.42 * leftStrike + 0.42 * rightStrike
        armLPitch = -0.25 - 1.45 * leftWind - 0.95 * leftStrike
        armLYaw = -0.65 * leftWind + 0.85 * leftStrike
        armLZ = 0.45 * leftWind - 0.35 * leftStrike
        armRPitch = -0.25 - 1.45 * rightWind - 0.95 * rightStrike
        armRYaw = 0.65 * rightWind - 0.85 * rightStrike
        armRZ = -0.45 * rightWind + 0.35 * rightStrike
        bloodGlow = 0.45 + 1.15 * Math.max(leftStrike, rightStrike)

        const lAge = age - 0.72
        if (slashLRef.current && lAge >= 0 && lAge < 0.36) {
          const u = lAge / 0.36
          slashLRef.current.visible = true
          slashLRef.current.position.set(tPos[0], tPos[1] + 0.15, tPos[2] - 0.18)
          const sc = 0.85 + u * 0.55
          slashLRef.current.scale.set(sc, sc, 1)
          slashLMat.opacity = Math.sin(u * Math.PI) * 0.98
        }
        const rAge = age - 1.18
        if (slashRRef.current && rAge >= 0 && rAge < 0.38) {
          const u = rAge / 0.38
          slashRRef.current.visible = true
          slashRRef.current.position.set(tPos[0], tPos[1] + 0.18, tPos[2] - 0.18)
          const sc = 0.90 + u * 0.58
          slashRRef.current.scale.set(sc, sc, 1)
          slashRMat.opacity = Math.sin(u * Math.PI) * 0.98
        }
      }
    }

    // Update 104 instanced 3D interlocking CHAIN links (`kettinki`) for `crimson_chains` (stays persistent while Soul-Link debuff is active!)
    const chainMesh = chainInstRef.current
    if (chainMesh) {
      const keepPersistent = Boolean(linkedIndices && linkedIndices.length >= 2) && deathAge < 0
      const showChains = (chainsActive || keepPersistent) && deathAge < 0
      chainMesh.visible = showChains
      if (showChains) {
        const env = keepPersistent
          ? (chainCasting ? SMOOTH(0.45, 0.82, chainAge) : 1.0)
          : SMOOTH(0.45, 0.82, chainAge) * (1 - SMOOTH(4.15, 4.75, chainAge))
        const linkScale = 0.95 * env
        const activeTargets = chainCasting && chainTargets.length ? chainTargets : (linkedIndices?.length ? linkedIndices : chainTargets)
        const idxA = activeTargets[0] ?? 0
        const idxB = activeTargets.length >= 2 ? activeTargets[1] : idxA
        const posA = getSlotPos(idxA)
        const posB = getSlotPos(idxB)
        const cardCount = Math.max(1, slots.length)
        const cardA = cardTransform(clamp(idxA, 0, cardCount - 1), cardCount)
        const cardB = cardTransform(clamp(idxB, 0, cardCount - 1), cardCount)

        const setLink = (idx: number, px: number, py: number, pz: number, dirX: number, dirY: number, dirZ: number, twist: number, sc: number) => {
          TMP_DIR.set(dirX, dirY, dirZ).normalize()
          TMP_Q.setFromUnitVectors(UP_VEC, TMP_DIR)
          TMP_Q2.setFromAxisAngle(UP_VEC, twist)
          TMP_Q.multiply(TMP_Q2)
          TMP_S.set(sc, sc, sc)
          TMP_MAT.compose(TMP_POS.set(px, py, pz), TMP_Q, TMP_S)
          chainMesh.setMatrixAt(idx, TMP_MAT)
        }

        // 0..23: Interlocking Soul-Link chain bridging Player A <===> Player B!
        const bridgeReady = chainCasting ? SMOOTH(0.75, 1.15, chainAge) : 1.0
        for (let i = 0; i < 24; i++) {
          if (idxA === idxB || bridgeReady < 0.02) {
            chainMesh.setMatrixAt(i, mZero)
            continue
          }
          const frac = (i / 23) * bridgeReady
          const sag = Math.sin(frac * Math.PI) * 0.16
          const px = posA[0] + (posB[0] - posA[0]) * frac
          const py = posA[1] + 0.12 + (posB[1] - posA[1]) * frac - sag
          const pz = posA[2] + (posB[2] - posA[2]) * frac
          setLink(i, px, py, pz, posB[0] - posA[0], posB[1] - posA[1] + 0.001, posB[2] - posA[2], (i % 2) * (Math.PI * 0.5) + t * 2.5, linkScale * 1.05)
        }

        // 24..47: Spinning helical chains orbiting around BOTH linked player characters!
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const base = 24 + pIdx * 12
          const center = pIdx === 0 ? posA : posB
          const show = pIdx === 0 || idxA !== idxB
          for (let k = 0; k < 12; k++) {
            if (!show) {
              chainMesh.setMatrixAt(base + k, mZero)
              continue
            }
            const ang = (k / 12) * Math.PI * 2 + t * (pIdx === 0 ? 3.8 : -3.8)
            const r = 0.42
            const hx = center[0] + Math.cos(ang) * r
            const hy = center[1] - 0.18 + ((k / 12) * 0.85 + Math.sin(t * 3 + k) * 0.06)
            const hz = center[2] + Math.sin(ang) * r
            setLink(base + k, hx, hy, hz, -Math.sin(ang), 0.18, Math.cos(ang), (k % 2) * (Math.PI * 0.5), linkScale * 0.92)
          }
        }

        // 48..79: Spinning perimeter chains wrapping tightly around BOTH linked PLAYING CARDS on the table!
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const base = 48 + pIdx * 16
          const cTf = pIdx === 0 ? cardA : cardB
          const show = pIdx === 0 || idxA !== idxB
          const cardYaw = cTf.rotation[2]
          const cosY = Math.cos(cardYaw)
          const sinY = Math.sin(cardYaw)
          for (let k = 0; k < 16; k++) {
            if (!show) {
              chainMesh.setMatrixAt(base + k, mZero)
              continue
            }
            const u = k / 16 + t * (pIdx === 0 ? 0.48 : -0.48)
            const [lx, lzLocal, segAng] = cardPerimeterPoint(u, 0.34, 0.48)
            const wx = cTf.position[0] + lx * cosY - lzLocal * sinY
            const wz = cTf.position[2] + lx * sinY + lzLocal * cosY
            const wy = cTf.position[1] + 0.055 + Math.sin(t * 5 + k) * 0.015
            const tx = Math.cos(segAng + cardYaw)
            const tz = Math.sin(segAng + cardYaw)
            setLink(base + k, wx, wy, wz, tx, 0.01, tz, (k % 2) * (Math.PI * 0.5), linkScale * 0.78)
          }
        }

        // 80..103: Whip chains shooting from Lilith's hands toward the 2 targets during cast (0.50s..2.35s)
        const whipEnv = chainCasting ? SMOOTH(0.48, 0.85, chainAge) * (1 - SMOOTH(1.85, 2.45, chainAge)) : 0
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const base = 80 + pIdx * 12
          const handX = pIdx === 0 ? -0.42 : 0.42
          const handY = bossY + 1.38
          const handZ = bossZ + 0.30
          const target = pIdx === 0 ? posA : posB
          const show = whipEnv > 0.02 && (pIdx === 0 || idxA !== idxB)
          for (let k = 0; k < 12; k++) {
            if (!show) {
              chainMesh.setMatrixAt(base + k, mZero)
              continue
            }
            const frac = (k + 0.5) / 12
            const px = handX + (target[0] - handX) * frac
            const py = handY + (target[1] - handY) * frac + Math.sin(frac * Math.PI) * 0.22
            const pz = handZ + (target[2] - handZ) * frac
            setLink(base + k, px, py, pz, target[0] - handX, target[1] - handY, target[2] - handZ, (k % 2) * (Math.PI * 0.5) + t * 4, whipEnv * 0.92)
          }
        }

        chainMesh.instanceMatrix.needsUpdate = true
      }
    }

    // Compose hierarchical Lilith GPU matrices
    TMP_E.set(bodyPitch, bodyYaw, 0, 'YXZ')
    TMP_Q.setFromEuler(TMP_E)
    TMP_S.set(bodyScale, bodyScale, bodyScale)
    mBody.compose(TMP_V.set(bossX, bossY, bossZ), TMP_Q, TMP_S)

    pivotRotationMatrix(LILITH_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
    mHead.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(LILITH_PIVOTS.WING_R, 0, wingRYaw, wingRZ, mTmpLocal)
    mWingR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(LILITH_PIVOTS.WING_L, 0, wingLYaw, wingLZ, mTmpLocal)
    mWingL.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(LILITH_PIVOTS.ARM_R, armRPitch, armRYaw, armRZ, mTmpLocal)
    mArmR.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(LILITH_PIVOTS.ARM_L, armLPitch, armLYaw, armLZ, mTmpLocal)
    mArmL.copy(mBody).multiply(mTmpLocal)

    objs.groupMats[LILITH_GROUPS.BODY].copy(mBody)
    objs.groupMats[LILITH_GROUPS.HEAD].copy(mHead)
    objs.groupMats[LILITH_GROUPS.WING_R].copy(mWingR)
    objs.groupMats[LILITH_GROUPS.WING_L].copy(mWingL)
    objs.groupMats[LILITH_GROUPS.ARM_R].copy(mArmR)
    objs.groupMats[LILITH_GROUPS.ARM_L].copy(mArmL)

    // Sync real Player Hero (`Perusasu` + `goth-f`) transform & skeletal animation with Lilith's wings & horns!
    if (heroGroupRef.current) {
      const meltScaleY = Math.max(0.0001, 1 - dissolve * 0.99)
      const visible = bodyScale > 0.05 && dissolve < 0.96
      heroGroupRef.current.visible = visible
      heroGroupRef.current.position.set(bossX, bossY, bossZ)
      heroGroupRef.current.rotation.set(bodyPitch, bodyYaw, 0, 'YXZ')
      heroGroupRef.current.scale.set(bodyScale * (1 + dissolve * 0.25), bodyScale * meltScaleY, bodyScale * (1 + dissolve * 0.25))
    }
    heroAnimRef.current.armL = armLPitch + 0.18
    heroAnimRef.current.armR = armRPitch + 0.18
    heroAnimRef.current.castLift = clamp((-armLPitch - 0.35) / 1.1, 0, 1)
    heroAnimRef.current.headPitch = headPitch
    heroAnimRef.current.headYaw = headYaw

    if (bossProxyRef.current) {
      const meltScaleY = Math.max(0.05, 1 - dissolve * 0.95)
      bossProxyRef.current.visible = bodyScale > 0.05 && dissolve < 0.85
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(bodyPitch, bodyYaw, 0, 'YXZ')
      bossProxyRef.current.scale.set(bodyScale, bodyScale * meltScaleY, bodyScale)
    }
    if (headProxyRef.current) {
      headProxyRef.current.rotation.set(headPitch, headYaw, 0, 'YXZ')
    }
    if (wingRProxyRef.current) {
      wingRProxyRef.current.rotation.set(0, wingRYaw, wingRZ, 'YXZ')
    }
    if (wingLProxyRef.current) {
      wingLProxyRef.current.rotation.set(0, wingLYaw, wingLZ, 'YXZ')
    }

    if (bossPoolRef.current) {
      bossPoolRef.current.visible = bossPoolOpacity > 0.01
      bossPoolRef.current.scale.set(bossPoolScale, bossPoolScale, 1)
      bossPoolMat.opacity = bossPoolOpacity
    }
    if (blightPoolRef.current) {
      blightPoolRef.current.visible = blightPoolOpacity > 0.01
      blightPoolRef.current.scale.set(blightPoolScale, blightPoolScale * 0.72, 1)
      blightPoolMat.opacity = blightPoolOpacity
    }

    if (sigilRingRef.current) {
      sigilRingRef.current.visible = sigilOpacity > 0.01
      sigilRingRef.current.scale.set(sigilScale, sigilScale, 1)
      sigilRingMat.opacity = sigilOpacity
    }

    dripMat.opacity = dripActive ? 0.92 : 0
    for (let i = 0; i < dripSeeds.length; i++) {
      const dm = dripRefs.current[i]
      if (!dm) continue
      if (!dripActive) {
        dm.visible = false
        continue
      }
      const d = dripSeeds[i]
      const u = (d.phase + t * d.speed) % 1.0
      const curY = floorY + Math.max(0.02, d.topY * (1 - u * u))
      dm.visible = curY <= bossY + 2.05
      dm.position.set(bossX + d.x, curY, bossZ + d.z)
      dm.scale.set(0.85, 1.55 + u * 0.75, 0.85)
    }

    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uBloodGlow.value = bloodGlow
      part.mat.uniforms.uDissolve.value = dissolve
      part.mat.uniforms.uPulseCenter.value.set(bossX, 0.1, bossZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
    }

    // Crimson Blood Petals:
    // - During `blood_tornado`: ALL 32 blood leaves WHIRL upward around the 3 crimson blood tornadoes!
    // - During `blood_petals`: ALL 32 blood leaves RAIN DOWN from above and SHATTER/POP into crimson ground bursts when landing!
    const tornadoLaneXs = [-1.45, 0.0, 1.45]
    for (let i = 0; i < petalSeeds.length; i++) {
      const sp = petalRefs.current[i]
      const burst = petalBurstRefs.current[i]
      if (!sp) continue
      if (burst) burst.visible = false
      if (reducedMotion) {
        sp.visible = false
        continue
      }
      const p = petalSeeds[i]
      if (tornadoSwirlAmt > 0.02) {
        const tIdx = i % 3
        const u = clamp(tornadoSwirlAge / 2.75, 0, 1)
        const swirlAng = tornadoSwirlAge * (3.4 + tIdx * 0.7) + tIdx * 2.1
        const cx = tornadoLaneXs[tIdx] + Math.cos(swirlAng) * 0.45
        const cz = 0.55 + u * 1.45 + Math.sin(swirlAng) * 0.35
        const heightFrac = (p.yOffset + t * (0.75 + p.speed * 0.55)) % 1.0
        const orbitR = 0.20 + heightFrac * 0.58
        const leafAng = t * (8.5 + (i % 4) * 1.4) + p.phase
        sp.visible = true
        sp.position.set(cx + Math.cos(leafAng) * orbitR, floorY + 0.14 + heightFrac * 2.35, cz + Math.sin(leafAng) * orbitR)
        const sc = p.scale * (0.95 + 0.35 * heightFrac)
        sp.scale.set(sc, sc * 1.15, 1)
        petalMats[i].opacity = Math.sin(heightFrac * Math.PI) * 0.95 * tornadoSwirlAmt
        petalMats[i].rotation = t * 5.2 + p.phase
      } else if (petalStormAmt > 0.02) {
        const fallU = (p.yOffset + petalStormAge * (0.72 + p.speed * 0.45)) % 1.0
        const px = p.xSpread + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp
        const pz = p.zSpread + Math.cos(t * (p.swayFreq * 0.8) + p.phase) * 0.22
        const groundY = cathedralFloorHeight(px, pz) + 0.04
        if (fallU < 0.82) {
          const f = fallU / 0.82
          const py = 4.05 * (1 - f) + groundY + 0.06
          sp.visible = true
          sp.position.set(px, py, pz)
          const sc = p.scale * (1.15 + 0.22 * Math.sin(t * 5 + p.phase))
          sp.scale.set(sc, sc * 1.15, 1)
          petalMats[i].opacity = Math.min(1, f * 4.5) * 0.96 * petalStormAmt
          petalMats[i].rotation = t * 2.8 + p.phase
        } else {
          const popU = (fallU - 0.82) / 0.18
          sp.visible = popU < 0.45
          if (sp.visible) {
            sp.position.set(px, groundY + 0.04, pz)
            const popSc = p.scale * (1.1 + popU * 1.65)
            sp.scale.set(popSc, popSc * 0.65, 1)
            petalMats[i].opacity = (1 - popU / 0.45) * 0.9 * petalStormAmt
          }
          if (burst && insideCathedralOval(px, pz, 0.94)) {
            burst.visible = true
            burst.position.set(px, groundY, pz)
            const br = 0.08 + popU * 0.34
            burst.scale.set(br, br, 1)
            petalBurstMats[i].opacity = (1 - popU) * 0.92 * petalStormAmt
          }
        }
      } else if (p.ambient) {
        const fallU = (p.yOffset + t * 0.11 * p.speed) % 1.0
        const py = 3.1 * (1 - fallU) + 0.12
        const px = p.xSpread * 0.72 + Math.sin(t * 1.1 + p.phase) * 0.28
        const pz = LILITH_BASE_Z + 0.75 + Math.cos(t * 0.9 + p.phase) * 1.35
        sp.visible = true
        sp.position.set(px, py, pz)
        sp.scale.set(p.scale * 0.72, p.scale * 0.84, 1)
        petalMats[i].opacity = Math.sin(fallU * Math.PI) * 0.36
        petalMats[i].rotation = t * 1.2 + p.phase
      } else {
        sp.visible = false
      }
    }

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
      rainRingMats[i].opacity = Math.sin(u * Math.PI) * 0.64
      const hopU = clamp(u / 0.52, 0, 1)
      drop.visible = hopU < 0.98
      drop.position.set(seed.x, seed.y + Math.sin(hopU * Math.PI) * 0.13, seed.z)
      rainDropMats[i].opacity = (1 - hopU) * 0.78
    }
  })

  return (
    <group name="Lilith Verikatedraali Areena">
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>
      {/* Real Pirstale Player Hero (`Perusasu` + `goth-f` gothic outfit) seamlessly synced with Lilith's horns & bat wings! */}
      {hasPlayerBase && (
        <group ref={heroGroupRef} position={[0, cathedralFloorHeight(0, LILITH_BASE_Z) + 0.14, LILITH_BASE_Z]}>
          <Suspense fallback={null}>
            <LilithPlayerBody animRef={heroAnimRef} reducedMotion={reducedMotion} />
          </Suspense>
        </group>
      )}
      <primitive object={objs.soft.mesh} />

      <mesh geometry={shadowGeo} receiveShadow renderOrder={3}>
        <shadowMaterial transparent opacity={0.68} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>

      {/* Complete castShadow Proxy Meshes: 4 pillars, 6 church pews, 2 outer torches & half-height nave side walls */}
      {CATHEDRAL_PILLARS.map((p, idx) => (
        <mesh key={`pil-${idx}`} position={[p.pos[0], p.height * 0.5, p.pos[2]]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[p.radius, p.radius * 1.15, p.height, 10]} />
        </mesh>
      ))}
      {CATHEDRAL_PEWS.map((pew, idx) => (
        <mesh key={`pew-${idx}`} position={pew.pos} castShadow material={shadowOnlyMat}>
          <boxGeometry args={pew.size} />
        </mesh>
      ))}
      {CANDELABRA_POSITIONS.map((pos, idx) => (
        <mesh key={`torch-${idx}`} position={[pos[0], pos[1] * 0.5, pos[2]]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.20, pos[1], 0.20]} />
        </mesh>
      ))}
      {/* Half-height gothic cathedral side wall shadow proxies */}
      <mesh position={[-3.32, 0.78, -1.65]} rotation={[0, 0.22, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.26, 1.56, 3.35]} />
      </mesh>
      <mesh position={[3.32, 0.78, -1.65]} rotation={[0, -0.22, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.26, 1.56, 3.35]} />
      </mesh>

      {/* Articulated Lilith Humanoid + Sweeping Horns + Folding Demon Wings castShadow proxy */}
      <group ref={bossProxyRef} position={[0, cathedralFloorHeight(0, LILITH_BASE_Z) + 0.14, LILITH_BASE_Z]}>
        {/* Gothic gown & legs silhouette */}
        <mesh position={[0, 0.56, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.22, 0.42, 1.12, 8]} />
        </mesh>
        {/* Waist & torso */}
        <mesh position={[0, 1.38, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.24, 0.17, 0.58, 8]} />
        </mesh>
        {/* Shoulders & arms */}
        <mesh position={[-0.31, 1.30, 0.02]} rotation={[0, 0, 0.18]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.075, 0.06, 0.72, 6]} />
        </mesh>
        <mesh position={[0.31, 1.30, 0.02]} rotation={[0, 0, -0.18]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.075, 0.06, 0.72, 6]} />
        </mesh>
        {/* Head + sweeping Diablo 4 horns */}
        <group ref={headProxyRef} position={LILITH_PIVOTS.HEAD}>
          <mesh position={[0, 0.06, 0]} castShadow material={shadowOnlyMat}>
            <sphereGeometry args={[0.17, 8, 6]} />
          </mesh>
          <mesh position={[-0.30, 0.28, -0.06]} rotation={[0.12, 0.22, 0.52]} castShadow material={shadowOnlyMat}>
            <cylinderGeometry args={[0.03, 0.08, 0.62, 6]} />
          </mesh>
          <mesh position={[0.30, 0.28, -0.06]} rotation={[0.12, -0.22, -0.52]} castShadow material={shadowOnlyMat}>
            <cylinderGeometry args={[0.03, 0.08, 0.62, 6]} />
          </mesh>
        </group>
        {/* Articulated Right Demon Bat Wing */}
        <group ref={wingRProxyRef} position={LILITH_PIVOTS.WING_R}>
          <mesh position={[-0.58, 0.28, -0.12]} rotation={[0.08, 0.12, 0.24]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.25, 0.92, 0.10]} />
          </mesh>
          <mesh position={[-1.42, 0.42, -0.24]} rotation={[0.10, 0.22, -0.18]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[0.92, 1.18, 0.09]} />
          </mesh>
        </group>
        {/* Articulated Left Demon Bat Wing */}
        <group ref={wingLProxyRef} position={LILITH_PIVOTS.WING_L}>
          <mesh position={[0.58, 0.28, -0.12]} rotation={[0.08, -0.12, -0.24]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.25, 0.92, 0.10]} />
          </mesh>
          <mesh position={[1.42, 0.42, -0.24]} rotation={[0.10, -0.22, 0.18]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[0.92, 1.18, 0.09]} />
          </mesh>
        </group>
      </group>

      {/* Volumetric Gothic Stained-Glass GODRAYS streaming forward & down from the cathedral rose window! */}
      {GODRAY_SHAFTS.map((sh, idx) => (
        <mesh
          key={`godray-${idx}`}
          geometry={godrayGeo}
          material={godrayMats[idx]}
          position={sh.pos}
          rotation={sh.rot}
          scale={[sh.size[0], sh.size[1], 1]}
          renderOrder={7}
        />
      ))}

      {/* Warm crimson stained-glass & center-torch point lights */}
      <pointLight position={[0, 2.2, -3.1]} color="#ff5a22" intensity={1.25} distance={7.0} decay={2} />
      <pointLight position={CANDELABRA_POSITIONS[0]} color="#ff6a28" intensity={0.62} distance={4.0} decay={2} />
      <pointLight position={CANDELABRA_POSITIONS[1]} color="#ff6a28" intensity={0.62} distance={4.0} decay={2} />

      {/* Bubbling crimson blood pool under Lilith + Blood Blight puddle under players */}
      <mesh
        ref={bossPoolRef}
        geometry={bloodPoolGeo}
        material={bossPoolMat}
        position={[0, cathedralFloorHeight(0, LILITH_BASE_Z) + 0.036, LILITH_BASE_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={6}
      />
      <mesh
        ref={blightPoolRef}
        geometry={bloodPoolGeo}
        material={blightPoolMat}
        position={[0, cathedralFloorHeight(0, 1.85) + 0.036, 1.85]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={6}
      />

      {/* Dripping blood droplets during intro emergence */}
      {dripSeeds.map((_, idx) => (
        <mesh key={`drip-${idx}`} ref={(el) => { dripRefs.current[idx] = el }} geometry={bloodDropGeo} material={dripMat} visible={false} renderOrder={9} />
      ))}

      {/* Real 3D Interlocking Metal-Crimson CHAIN (`kettinki`) — linking players, spinning around heroes & wrapping cards! */}
      <instancedMesh
        ref={chainInstRef}
        args={[chainLinkGeo, chainLinkMat, CHAIN_LINK_COUNT]}
        visible={false}
        frustumCulled={false}
        renderOrder={11}
      />

      {/* 3 Swirling 3D crimson blood-tornado funnels */}
      {tornadoMats.map((mat, idx) => (
        <mesh key={`tor-${idx}`} ref={(el) => { tornadoRefs.current[idx] = el }} geometry={tornadoGeo} material={mat} visible={false} renderOrder={10} />
      ))}

      <mesh
        ref={sigilRingRef}
        geometry={ringGeo}
        material={sigilRingMat}
        position={[0, 0.05, LILITH_BASE_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={8}
      />

      {/* Raining, swirling & floor-shattering crimson blood-petal leaves */}
      {petalMats.map((mat, idx) => (
        <sprite key={`petal-${idx}`} ref={(el) => { petalRefs.current[idx] = el }} material={mat} visible={false} renderOrder={9} />
      ))}
      {petalBurstMats.map((mat, idx) => (
        <mesh key={`pburst-${idx}`} ref={(el) => { petalBurstRefs.current[idx] = el }} geometry={splashRingGeo} material={mat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={9} />
      ))}

      {/* Left -> Right melee claw-slash VFX */}
      <sprite ref={slashLRef} material={slashLMat} visible={false} renderOrder={11} />
      <sprite ref={slashRRef} material={slashRMat} visible={false} renderOrder={11} />

      {/* Ground raindrop splashes */}
      {rainSeeds.map((seed, idx) => (
        <group key={`lrain-${idx}`}>
          <mesh ref={(el) => { rainRingRefs.current[idx] = el }} geometry={splashRingGeo} material={rainRingMats[idx]} position={[seed.x, seed.y, seed.z]} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={7} />
          <mesh ref={(el) => { rainDropRefs.current[idx] = el }} geometry={splashDropGeo} material={rainDropMats[idx]} position={[seed.x, seed.y, seed.z]} visible={false} renderOrder={8} />
        </group>
      ))}
    </group>
  )
}
