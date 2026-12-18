// WoW Player Meme ("Sotamestari / Ei Elämää") Indoor Gamer Raid Arena & Articulated Boss Controller
// - Indoor house/bedroom walls with baseboards, raid poster, corkboard, and 2 framed windows with articulated curtains
// - Sunlight weather effect (`sunlight?: boolean`): curtains smoothly slide open -> golden sky glow, volumetric
//   diagonal sunbeam godrays, sparkling floating dust motes & warm daylight glare across the room & boss!
// - Strict `useFrame(..., -2)` priority so GPU group matrices & uniforms update BEFORE ArenaArtLayer renders at 0
// - Contoured shadow catcher at `basementFloorHeight + 0.082` (`renderOrder={3}`, `polygonOffset`, `opacity={0.62}`)
//   + complete `castShadow` proxy meshes for rear room walls, desk, monitor, PC tower, pizza stacks, side lamps, chair & gamer body!
// - 4 Signature Moves (ZERO flat colored RingGeometry circles!):
//     1) keyboard_smash — spins to rear desk, grabs RGB keyboard, whips back hoisting it overhead, slams it into floor,
//                         erupting 3D jagged impact cracks, RGB sparks & 18 flying keycaps, then tosses it back onto desk!
//     2) energy_spill   — sweeps 6 neon-green cans -> smooth organic multi-lobed neon puddle (ZERO floor striping) + 3D rising bubbles!
//     3) mic_rage       — leans into headset mic screaming -> jagged organic soundwave shock-arcs + pixel lightning arcs + rage sparks!
//     4) hot_pocket     — hurls 2 unmistakable 3D triangular pepperoni Mikropizza slices with trailing cheesy steam & sizzling embers!
// - Death: monitor flashes bright Blue Screen of Death (BSOD) with electric sparks while swivel gaming chair spins & tips backward!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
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
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { wowPlayerCombat } from '../../cards/wowPlayerCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { clamp, seeded } from '../kitt/kittSurface'
import {
  basementFloorHeight,
  DESK_CENTER,
  DESK_TOP_Y,
  getWowPlayerDioramaCloud,
  insideBasementOval,
  KEYBOARD_POS,
  MONITOR_POS,
  PC_TOWER_POS,
  PIZZA_STACKS,
  REAR_WALL_HEIGHT,
  REAR_WALL_Z,
  SIDE_LIGHT_POSITIONS,
  TABLE_RX,
  TABLE_RZ,
  WINDOW_POSITIONS,
  WOW_PLAYER_BASE_Z,
  WOW_PLAYER_GROUPS,
  WOW_PLAYER_PIVOTS,
} from './wowPlayerSceneData'
import { createWowPlayerCloudObjects } from './wowPlayerSplatMaterial'

export type WowPlayerMove = 'intro' | 'keyboard_smash' | 'energy_spill' | 'mic_rage' | 'hot_pocket'
export type WowPlayerTrial = {
  move: WowPlayerMove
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

// Organic multi-lobed radioactive-green energy drink spill puddle with glowing irregular edges & foam highlights
function makeToxicPuddleTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 512, 512)

  const cx = 256
  const cy = 256
  const traceOrganicBlob = (ox: number, oy: number, baseR: number, seedOffset: number) => {
    ctx.beginPath()
    const steps = 96
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const mod =
        1.0 +
        0.15 * Math.sin(a * 3 + 0.4 + seedOffset) +
        0.10 * Math.cos(a * 5 - 0.8 + seedOffset * 1.7) +
        0.06 * Math.sin(a * 7 + 1.3 - seedOffset) +
        0.03 * Math.cos(a * 11 + seedOffset * 2.3)
      const rad = baseR * mod
      const px = ox + Math.cos(a) * rad
      const py = oy + Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  }

  // Soft outer radioactive glow halo under the main organic puddle
  ctx.save()
  ctx.filter = 'blur(10px)'
  traceOrganicBlob(cx, cy, 182, 0.2)
  ctx.fillStyle = 'rgba(72, 255, 62, 0.48)'
  ctx.fill()
  ctx.restore()

  // Main multi-lobed liquid spill body
  traceOrganicBlob(cx, cy, 172, 0.2)
  const g = ctx.createRadialGradient(cx - 18, cy - 14, 18, cx, cy, 205)
  g.addColorStop(0.0, 'rgba(176, 255, 96, 0.92)')
  g.addColorStop(0.36, 'rgba(66, 242, 62, 0.84)')
  g.addColorStop(0.74, 'rgba(26, 178, 38, 0.74)')
  g.addColorStop(0.95, 'rgba(108, 255, 88, 0.64)')
  g.addColorStop(1.0, 'rgba(20, 120, 28, 0.0)')
  ctx.fillStyle = g
  ctx.fill()

  // Bright irregular neon edge rim around the puddle
  ctx.strokeStyle = 'rgba(190, 255, 130, 0.72)'
  ctx.lineWidth = 4.5
  ctx.stroke()

  // Detached satellite splash blobs around the perimeter for an unmistakable liquid spill look
  const satellites = [
    { x: 96, y: 142, r: 26, s: 1.1 },
    { x: 422, y: 168, r: 22, s: 2.4 },
    { x: 406, y: 368, r: 30, s: 3.7 },
    { x: 118, y: 382, r: 24, s: 4.9 },
    { x: 268, y: 62, r: 19, s: 6.2 },
    { x: 234, y: 448, r: 21, s: 0.7 },
  ]
  for (const sat of satellites) {
    traceOrganicBlob(sat.x, sat.y, sat.r, sat.s)
    const sg = ctx.createRadialGradient(sat.x, sat.y, 2, sat.x, sat.y, sat.r * 1.25)
    sg.addColorStop(0.0, 'rgba(162, 255, 92, 0.88)')
    sg.addColorStop(0.68, 'rgba(42, 214, 48, 0.76)')
    sg.addColorStop(1.0, 'rgba(30, 160, 38, 0.0)')
    ctx.fillStyle = sg
    ctx.fill()
  }

  // Glossy liquid specular crescent highlights & foamy fizz bubbles inside
  const r = seeded(1337)
  for (let i = 0; i < 32; i++) {
    const a = r() * Math.PI * 2
    const d = 16 + r() * 136
    const rad = 4 + r() * 14
    const bx = cx + Math.cos(a) * d
    const by = cy + Math.sin(a) * d
    ctx.strokeStyle = 'rgba(224, 255, 178, 0.76)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(bx, by, rad, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(242, 255, 218, 0.35)'
    ctx.beginPath()
    ctx.arc(bx - rad * 0.28, by - rad * 0.28, rad * 0.32, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

// Jagged star/lightning-shaped floor impact fracture texture (NO circular rings!)
function makeImpactCrackTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)

  const cx = 128
  const cy = 128
  const rand = seeded(4096)

  // Irregular jagged central flash starburst
  const coreG = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52)
  coreG.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
  coreG.addColorStop(0.38, 'rgba(84, 240, 255, 0.72)')
  coreG.addColorStop(1, 'rgba(255, 56, 224, 0.0)')
  ctx.fillStyle = coreG
  ctx.beginPath()
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const rad = i % 2 === 0 ? 48 + rand() * 14 : 18 + rand() * 10
    const px = cx + Math.cos(a) * rad
    const py = cy + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()

  // 11 branching jagged lightning / floor shatter crack arms radiating outward
  const armCount = 11
  for (let i = 0; i < armCount; i++) {
    let ang = (i / armCount) * Math.PI * 2 + (rand() - 0.5) * 0.28
    let px = cx + Math.cos(ang) * 8
    let py = cy + Math.sin(ang) * 8
    const segs = 6
    const armLen = 84 + rand() * 34
    const col = i % 3 === 0 ? 'rgba(255, 64, 224, 0.92)' : i % 3 === 1 ? 'rgba(64, 246, 255, 0.94)' : 'rgba(255, 244, 158, 0.92)'

    ctx.strokeStyle = col
    ctx.lineCap = 'round'
    ctx.lineJoin = 'miter'
    for (let s = 0; s < segs; s++) {
      const frac = (s + 1) / segs
      const stepLen = (armLen / segs) * (0.85 + rand() * 0.35)
      ang += (rand() - 0.5) * 0.52
      const nx = px + Math.cos(ang) * stepLen
      const ny = py + Math.sin(ang) * stepLen

      // Outer glowing fracture
      ctx.lineWidth = (1 - frac * 0.75) * 7.5
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(nx, ny)
      ctx.stroke()

      // Crisp bright white-hot inner lightning core
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.lineWidth = (1 - frac * 0.75) * 2.6
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(nx, ny)
      ctx.stroke()
      ctx.strokeStyle = col

      // Branching micro-crack fork mid-way
      if (s === 2 || s === 3) {
        const bAng = ang + (rand() > 0.5 ? 0.65 : -0.65)
        const bx = nx + Math.cos(bAng) * (18 + rand() * 18)
        const by = ny + Math.sin(bAng) * (18 + rand() * 18)
        ctx.lineWidth = 2.8
        ctx.beginPath()
        ctx.moveTo(nx, ny)
        ctx.lineTo(bx, by)
        ctx.stroke()
      }

      px = nx
      py = ny
    }
  }

  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

// Volumetric cylindrical sunbeam godray texture (crisp striated daylight shafts wrapping 360° around the cone!)
function makeSunbeamTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)

  // Vertical volumetric daylight falloff: blinding bright at the open window (top), streaming softly onto the floor
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256)
  vGrad.addColorStop(0.0, 'rgba(255, 252, 230, 0.96)')
  vGrad.addColorStop(0.14, 'rgba(255, 245, 200, 0.92)')
  vGrad.addColorStop(0.48, 'rgba(255, 232, 152, 0.56)')
  vGrad.addColorStop(0.82, 'rgba(255, 214, 118, 0.22)')
  vGrad.addColorStop(1.0, 'rgba(255, 202, 98, 0.0)')
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 256, 256)

  // Striated godray light sub-shafts (periodic around circumference so cylinder seam is 100% seamless!)
  const stripeCount = 8
  for (let i = 0; i < stripeCount; i++) {
    const cx = ((i + 0.5) / stripeCount) * 256
    const w = 14 + (i % 3) * 8
    const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0)
    g.addColorStop(0.0, 'rgba(255, 252, 224, 0.0)')
    g.addColorStop(0.5, i % 2 === 0 ? 'rgba(255, 254, 238, 0.65)' : 'rgba(255, 238, 175, 0.42)')
    g.addColorStop(1.0, 'rgba(255, 252, 224, 0.0)')
    ctx.fillStyle = g
    ctx.fillRect(cx - w, 0, w * 2, 256)
  }

  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 256, 256)
  ctx.globalCompositeOperation = 'source-over'

  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeSparkStarTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60)
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)')
  g.addColorStop(0.28, 'rgba(120, 240, 255, 0.9)')
  g.addColorStop(1, 'rgba(40, 140, 255, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(64, 8)
  ctx.lineTo(64, 120)
  ctx.moveTo(8, 64)
  ctx.lineTo(120, 64)
  ctx.stroke()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

// 3D jagged floor crack shard wedge geometry for keyboard_smash impact
function buildCrackShardGeo() {
  const shape = new Shape()
  shape.moveTo(-0.045, 0)
  shape.lineTo(0.045, 0)
  shape.lineTo(0.025, 0.24)
  shape.lineTo(0.055, 0.30)
  shape.lineTo(0.0, 0.56)
  shape.lineTo(-0.048, 0.34)
  shape.lineTo(-0.022, 0.22)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: false,
  })
  geo.translate(0, 0, -0.016)
  return geo
}

// Layered jagged open distortion soundwave shock-arc geometry for mic_rage (NO flat smooth circles!)
function buildJaggedSoundwaveArcGeo(seedVal: number) {
  const r = seeded(seedVal)
  const segs = 28
  const positions: number[] = []
  const indices: number[] = []
  const arcSpan = Math.PI * 0.88 // Open forward-curving distortion crescent
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const ang = -arcSpan * 0.5 + u * arcSpan
    const edgeTaper = Math.sin(u * Math.PI)
    // Chaotic audio equalizer jagged spikes along the outer soundwave edge!
    const spike = (i % 2 === 0 ? 1 : -1) * (0.08 + r() * 0.14) * edgeTaper
    const rInner = 0.56 + Math.sin(u * Math.PI * 5) * 0.04
    const rOuter = rInner + (0.08 + 0.16 * edgeTaper) + spike
    const zWave = Math.sin(u * Math.PI * 7 + seedVal) * 0.07 * edgeTaper

    const xIn = Math.sin(ang) * rInner
    const yIn = Math.cos(ang) * rInner * 0.56
    const xOut = Math.sin(ang) * rOuter
    const yOut = Math.cos(ang) * rOuter * 0.56

    positions.push(xIn, yIn, zWave, xOut, yOut, zWave * 1.4)
    if (i < segs) {
      const base = i * 2
      indices.push(base, base + 1, base + 2)
      indices.push(base + 1, base + 3, base + 2)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Jagged pixel lightning arc strip shooting forward from headset boom mic during mic_rage
function buildMicLightningGeo(seedVal: number) {
  const r = seeded(seedVal)
  const segs = 10
  const positions: number[] = []
  const indices: number[] = []
  let cx = 0
  let cy = 0
  let cz = 0
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const w = 0.036 * (1 - u * 0.65)
    positions.push(cx - w, cy + w * 0.4, cz)
    positions.push(cx + w, cy - w * 0.4, cz)
    if (i < segs) {
      const b = i * 2
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
    }
    cx += (r() - 0.5) * 0.24
    cy += (r() - 0.5) * 0.18 - 0.02
    cz += 0.26 + r() * 0.12
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Unmistakable 3D triangular pizza cheese wedge lying flat in XZ plane (pointing +Z, crust at -Z)
function buildPizzaTriWedgeGeo() {
  const shape = new Shape()
  // Shape XY maps to X and -Z after rotateX(-Math.PI/2), so +Y in shape becomes -Z -> let's map +Y to +Z via rotateX(+Math.PI/2)
  shape.moveTo(0, 0.31)
  shape.lineTo(-0.23, -0.20)
  shape.lineTo(0.23, -0.20)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  })
  // Rotate so the extruded triangular face lies flat facing +Y, tip pointing +Z, back crust edge at -Z!
  geo.rotateX(Math.PI / 2)
  geo.translate(0, 0.019, 0)
  return geo
}

function buildContouredBasementShadowGeo() {
  const rings = 20
  const segs = 56
  const positions: number[] = []
  const indices: number[] = []
  positions.push(0, basementFloorHeight(0, 0) + 0.082, 0)
  for (let r = 1; r <= rings; r++) {
    const frac = (r / rings) * 0.985
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      const x = Math.cos(a) * TABLE_RX * frac
      const z = Math.sin(a) * TABLE_RZ * frac
      positions.push(x, basementFloorHeight(x, z) + 0.082, z)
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
const TMP_V2 = new Vector3()
const TMP_HAND_MID = new Vector3()
const TMP_S = new Vector3(1, 1, 1)

function pivotRotationMatrix(pivot: readonly [number, number, number], rx: number, ry: number, rz: number, out: Matrix4) {
  TMP_P1.makeTranslation(pivot[0], pivot[1], pivot[2])
  TMP_E.set(rx, ry, rz, 'YXZ')
  TMP_Q.setFromEuler(TMP_E)
  TMP_MAT.makeRotationFromQuaternion(TMP_Q)
  TMP_P2.makeTranslation(-pivot[0], -pivot[1], -pivot[2])
  out.copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
  return out
}

const KEYCAP_COUNT = 18
const CRACK_SHARD_COUNT = 8
const IMPACT_SPARK_COUNT = 12
const ENERGY_CAN_FLY_COUNT = 6
const SONIC_ARC_COUNT = 6
const MIC_BOLT_COUNT = 6
const BSOD_SPARK_COUNT = 12
const FIZZ_BUBBLE_COUNT = 18
const DUST_MOTE_COUNT = 44
const PIZZA_TRAIL_COUNT = 6
const KEYCAP_RGB_PALETTE = ['#ff2e7a', '#36f4ff', '#4dff64', '#ffda2e', '#b94dff', '#ff642e']

export default function WowPlayerArena({
  slots,
  trial,
  energyPuddleActive = false,
  hitAt = -Infinity,
  defeatedAt,
  rain = false,
  sunlight = false,
  reducedMotion = false,
}: {
  slots: { id: string; position: [number, number, number] }[]
  trial?: WowPlayerTrial
  energyPuddleActive?: boolean
  hitAt?: number
  defeatedAt?: number
  rain?: boolean
  sunlight?: boolean
  reducedMotion?: boolean
}) {
  const cloud = useMemo(() => getWowPlayerDioramaCloud(), [])
  const objs = useMemo(() => createWowPlayerCloudObjects(cloud), [cloud])

  // Smoothly animated curtain & sunlight level (0 = curtains closed, 1 = blinding sunlit room!)
  const sunLevelRef = useRef(sunlight ? 1 : 0)

  // Shadow-only proxy refs
  const bossProxyRef = useRef<Group>(null)
  const bodyProxyRef = useRef<Group>(null)
  const headProxyRef = useRef<Group>(null)
  const shadowOnlyMat = useMemo(() => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])
  const shadowGeo = useMemo(() => buildContouredBasementShadowGeo(), [])

  // Spinning RGB PC tower fans (3 fans on the right desk PC tower)
  const fanRefs = useRef<(Group | null)[]>([])

  // Dynamic point lights (Monitor glow / BSOD flash + 2 RGB side lamps + 2 Sunlight window lights)
  const monitorLightRef = useRef<any>(null)
  const sideLightLRef = useRef<any>(null)
  const sideLightRRef = useRef<any>(null)
  const sunLightLRef = useRef<any>(null)
  const sunLightRRef = useRef<any>(null)

  // Textures
  const toxicPuddleTex = useMemo(() => makeToxicPuddleTexture(), [])
  const impactCrackTex = useMemo(() => makeImpactCrackTexture(), [])
  const sunbeamTex = useMemo(() => makeSunbeamTexture(), [])
  const fireBurstTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 245, 165, 0.98)', 'rgba(255, 118, 22, 0.85)', 'rgba(180, 20, 4, 0.0)'),
    [],
  )
  const steamPuffTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 246, 214, 0.82)', 'rgba(255, 214, 146, 0.45)', 'rgba(255, 180, 96, 0.0)'),
    [],
  )
  const sunPoolTex = useMemo(
    () => makeSoftCircleTexture('rgba(255, 244, 198, 0.62)', 'rgba(255, 218, 130, 0.28)', 'rgba(255, 196, 92, 0.0)'),
    [],
  )
  const sparkTex = useMemo(() => makeSparkStarTexture(), [])

  // True 3D Volumetric Tapered Godray Light Shafts (2 nested cones + 1 dazzling core shaft per window = 6 volumetric shafts!)
  // Oriented strictly along the 3D diagonal vector from each open window down across the desk, gamer & floor!
  const sunbeamSpecs = useMemo(() => {
    const up = new Vector3(0, 1, 0)
    const specs: { pos: [number, number, number]; quat: Quaternion; topR: number; botR: number; len: number; layer: number }[] = []
    WINDOW_POSITIONS.forEach((wp, wIdx) => {
      const inward = wIdx === 0 ? 1 : -1
      const configs = [
        { topR: 0.28, botR: 0.92, dx: inward * 0.35, dz: 3.75, dy: -2.05 }, // dazzling inner core shaft
        { topR: 0.46, botR: 1.48, dx: inward * 0.58, dz: 4.35, dy: -2.12 }, // main wide volumetric godray cone
        { topR: 0.34, botR: 1.18, dx: inward * 0.95, dz: 4.75, dy: -2.08 }, // secondary angled shaft reaching heroes
      ]
      configs.forEach((c, layer) => {
        const start = new Vector3(wp[0], wp[1] - 0.02, wp[2] + 0.14)
        const end = new Vector3(wp[0] + c.dx, wp[1] + c.dy, wp[2] + c.dz)
        const mid = start.clone().add(end).multiplyScalar(0.5)
        const axis = start.clone().sub(end).normalize()
        const quat = new Quaternion().setFromUnitVectors(up, axis)
        specs.push({
          pos: [mid.x, mid.y, mid.z],
          quat,
          topR: c.topR,
          botR: c.botR,
          len: start.distanceTo(end),
          layer,
        })
      })
    })
    return specs
  }, [])
  const sunbeamGeos = useMemo(
    () => sunbeamSpecs.map((sp) => new CylinderGeometry(sp.topR, sp.botR, sp.len, 24, 1, true)),
    [sunbeamSpecs],
  )
  const sunbeamRefs = useRef<(Mesh | null)[]>([])
  const sunbeamMats = useMemo(
    () =>
      sunbeamSpecs.map(
        (sp) =>
          new MeshBasicMaterial({
            map: sunbeamTex,
            color: sp.layer === 0 ? '#fffbe0' : sp.layer === 1 ? '#ffe89c' : '#ffd26b',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [sunbeamTex, sunbeamSpecs],
  )
  const sunPoolGeo = useMemo(() => new PlaneGeometry(2.7, 3.6), [])
  const sunPoolRefs = useRef<(Mesh | null)[]>([])
  const sunPoolMats = useMemo(
    () =>
      Array.from(
        { length: 2 },
        () =>
          new MeshBasicMaterial({
            map: sunPoolTex,
            color: '#ffe8a8',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4,
          }),
      ),
    [sunPoolTex],
  )
  const dustGeo = useMemo(() => new SphereGeometry(0.022, 6, 6), [])
  const dustMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#fff6cc',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const dustInstRef = useRef<InstancedMesh>(null)
  const dustSeeds = useMemo(() => {
    const r = seeded(7077)
    return Array.from({ length: DUST_MOTE_COUNT }, (_, i) => {
      const win = WINDOW_POSITIONS[i % 2]
      const along = r()
      return {
        winIdx: i % 2,
        baseX: win[0] * (1 - along * 0.42) + (r() - 0.5) * 1.15,
        baseY: 2.15 * (1 - along * 0.82) + (r() - 0.5) * 0.65,
        baseZ: win[2] + 0.35 + along * 4.15 + (r() - 0.5) * 0.55,
        phase: r() * Math.PI * 2,
        driftSpeed: 0.45 + r() * 0.75,
        twinkleSpeed: 2.2 + r() * 3.8,
        scale: 0.65 + r() * 0.95,
      }
    })
  }, [])

  // Attack 1 (`keyboard_smash`): 18 tumbling glowing RGB keycaps + jagged floor impact cracks + 8 raised 3D crack shards
  const keycapGeo = useMemo(() => new BoxGeometry(0.11, 0.075, 0.11), [])
  const keycapMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38ecff',
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.35,
      }),
    [],
  )
  const keycapInstRef = useRef<InstancedMesh>(null)
  const keycapSeeds = useMemo(() => {
    const r = seeded(9001)
    return Array.from({ length: KEYCAP_COUNT }, (_, i) => ({
      targetSlotMod: i % 3,
      delay: (i % 6) * 0.042,
      arcH: 1.15 + r() * 1.15,
      spreadX: (r() - 0.5) * 0.52,
      spreadZ: (r() - 0.5) * 0.42,
      spinX: (r() - 0.5) * 18,
      spinY: (r() - 0.5) * 18,
      spinZ: (r() - 0.5) * 16,
      color: new Color(KEYCAP_RGB_PALETTE[i % KEYCAP_RGB_PALETTE.length]),
    }))
  }, [])

  useEffect(() => {
    const inst = keycapInstRef.current
    if (!inst) return
    for (let i = 0; i < KEYCAP_COUNT; i++) {
      inst.setColorAt(i, keycapSeeds[i].color)
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  }, [keycapSeeds])

  // Jagged floor impact fracture decal (replaces flat colored RingGeometry!)
  const impactCrackGeo = useMemo(() => new PlaneGeometry(2.6, 2.6), [])
  const impactCrackRef = useRef<Mesh>(null)
  const impactCrackMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: impactCrackTex,
        color: '#52f6ff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [impactCrackTex],
  )

  // 8 raised 3D jagged floor crack shard wedges erupting around the keyboard impact!
  const crackShardGeo = useMemo(() => buildCrackShardGeo(), [])
  const crackShardRefs = useRef<(Mesh | null)[]>([])
  const crackShardMats = useMemo(
    () =>
      Array.from(
        { length: CRACK_SHARD_COUNT },
        (_, i) =>
          new MeshBasicMaterial({
            color: KEYCAP_RGB_PALETTE[i % KEYCAP_RGB_PALETTE.length],
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [],
  )
  const crackShardSeeds = useMemo(() => {
    const r = seeded(3141)
    return Array.from({ length: CRACK_SHARD_COUNT }, (_, i) => ({
      angle: (i / CRACK_SHARD_COUNT) * Math.PI * 2 + (r() - 0.5) * 0.25,
      dist: 0.34 + r() * 0.38,
      tilt: 0.32 + r() * 0.42,
      scale: 0.85 + r() * 0.65,
    }))
  }, [])

  // Directional impact sparks (12 sprites reused cleanly across keyboard_smash, intro, energy_spill, mic_rage)
  const impactSparkRefs = useRef<(Sprite | null)[]>([])
  const impactSparkMats = useMemo(
    () =>
      Array.from(
        { length: IMPACT_SPARK_COUNT },
        (_, i) =>
          new SpriteMaterial({
            map: sparkTex,
            color: KEYCAP_RGB_PALETTE[i % KEYCAP_RGB_PALETTE.length],
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [sparkTex],
  )

  // Attack 2 (`energy_spill`): 6 flying neon-green energy cans + smooth multi-lobed toxic puddle + 18 rising 3D bubbles
  const canGeo = useMemo(() => new CylinderGeometry(0.056, 0.056, 0.22, 10), [])
  const canMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#141a18',
        emissive: '#3cff38',
        emissiveIntensity: 1.15,
        roughness: 0.3,
        metalness: 0.65,
      }),
    [],
  )
  const flyingCanRefs = useRef<(Mesh | null)[]>([])
  const flyingCanSeeds = useMemo(() => {
    const r = seeded(4206)
    return Array.from({ length: ENERGY_CAN_FLY_COUNT }, (_, i) => ({
      destX: -1.85 + (i / (ENERGY_CAN_FLY_COUNT - 1)) * 3.7 + (r() - 0.5) * 0.28,
      destZ: 1.55 + (r() - 0.5) * 0.65,
      arcH: 1.25 + r() * 0.85,
      delay: i * 0.055,
      spinX: 8 + r() * 10,
      spinZ: (r() - 0.5) * 14,
    }))
  }, [])

  // Smooth, non-striped organic multi-lobed spill puddle cleanly above floor splats (`+0.125`, polygonOffset, renderOrder=9)
  const puddleGeo = useMemo(() => new PlaneGeometry(2.35, 2.35), [])
  const toxicPuddleRef = useRef<Mesh>(null)
  const toxicPuddleMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: toxicPuddleTex,
        color: '#88ff58',
        transparent: true,
        opacity: 0,
        blending: NormalBlending,
        side: DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [toxicPuddleTex],
  )

  const fizzGeo = useMemo(() => new SphereGeometry(0.046, 8, 8), [])
  const fizzMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#a2ff58',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const fizzRefs = useRef<(Mesh | null)[]>([])
  const fizzSeeds = useMemo(() => {
    const r = seeded(7711)
    return Array.from({ length: FIZZ_BUBBLE_COUNT }, () => ({
      x: (r() - 0.5) * 3.7,
      z: 1.85 + (r() - 0.5) * 1.25,
      phase: r(),
      speed: 1.05 + r() * 1.15,
      maxY: 0.34 + r() * 0.48,
    }))
  }, [])

  // Attack 3 (`mic_rage`): 6 layered jagged organic soundwave shock-arcs + 6 jagged pixel lightning arcs + mic flare
  const sonicArcGeos = useMemo(
    () => Array.from({ length: SONIC_ARC_COUNT }, (_, i) => buildJaggedSoundwaveArcGeo(8100 + i * 37)),
    [],
  )
  const sonicArcRefs = useRef<(Mesh | null)[]>([])
  const sonicArcMats = useMemo(
    () =>
      Array.from(
        { length: SONIC_ARC_COUNT },
        (_, i) =>
          new MeshBasicMaterial({
            color: i % 2 === 0 ? '#ff2644' : '#28f2ff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [],
  )
  const micBoltGeos = useMemo(
    () => Array.from({ length: MIC_BOLT_COUNT }, (_, i) => buildMicLightningGeo(9500 + i * 71)),
    [],
  )
  const micBoltRefs = useRef<(Mesh | null)[]>([])
  const micBoltMats = useMemo(
    () =>
      Array.from(
        { length: MIC_BOLT_COUNT },
        (_, i) =>
          new MeshBasicMaterial({
            color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ff2e4e' : '#36f4ff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            side: DoubleSide,
            depthWrite: false,
          }),
      ),
    [],
  )
  const micFlareRef = useRef<Sprite>(null)
  const micFlareMat = useMemo(
    () =>
      new SpriteMaterial({
        map: sparkTex,
        color: '#ff3452',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [sparkTex],
  )

  // Attack 4 (`hot_pocket` / Mikropizzat): 2 unmistakable 3D triangular pepperoni pizza slices + trailing steam & embers!
  const pizzaTriGeo = useMemo(() => buildPizzaTriWedgeGeo(), [])
  const pizzaCheeseMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#ffd238',
        emissive: '#ff8a14',
        emissiveIntensity: 0.62,
        roughness: 0.36,
      }),
    [],
  )
  const pizzaSauceMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#c92214',
        emissive: '#8f1208',
        emissiveIntensity: 0.35,
        roughness: 0.55,
      }),
    [],
  )
  const pizzaCrustMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#c97b32',
        emissive: '#6e2c08',
        emissiveIntensity: 0.32,
        roughness: 0.72,
      }),
    [],
  )
  const pepperoniMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#c81814',
        emissive: '#ff3014',
        emissiveIntensity: 0.55,
        roughness: 0.38,
      }),
    [],
  )
  const herbMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#2c9638',
        emissive: '#1e6e24',
        emissiveIntensity: 0.25,
        roughness: 0.6,
      }),
    [],
  )
  const pizzaRefs = useRef<(Group | null)[]>([])
  const pizzaFlameRefs = useRef<(Sprite | null)[]>([])
  const pizzaFlameMats = useMemo(
    () =>
      Array.from(
        { length: 2 },
        () =>
          new SpriteMaterial({
            map: fireBurstTex,
            color: '#ff8422',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [fireBurstTex],
  )
  // Trailing cheesy steam puffs & sizzling orange embers behind each flying pizza slice
  const pizzaTrailRefs = useRef<(Sprite | null)[]>([])
  const pizzaTrailMats = useMemo(
    () =>
      Array.from(
        { length: PIZZA_TRAIL_COUNT },
        (_, i) =>
          new SpriteMaterial({
            map: i % 2 === 0 ? steamPuffTex : fireBurstTex,
            color: i % 2 === 0 ? '#fff0c8' : '#ff7a1e',
            transparent: true,
            opacity: 0,
            blending: i % 2 === 0 ? NormalBlending : AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [steamPuffTex, fireBurstTex],
  )
  const pizzaBurstSpriteRefs = useRef<(Sprite | null)[]>([])
  const pizzaBurstSpriteMats = useMemo(
    () =>
      Array.from(
        { length: 8 },
        (_, i) =>
          new SpriteMaterial({
            map: i % 3 === 0 ? sparkTex : fireBurstTex,
            color: i % 3 === 0 ? '#ffe066' : i % 2 === 0 ? '#ff9424' : '#ff4810',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [fireBurstTex, sparkTex],
  )

  // Death BSOD electric sparks shooting from the monitor & PC tower
  const bsodSparkRefs = useRef<(Sprite | null)[]>([])
  const bsodSparkSeeds = useMemo(() => {
    const r = seeded(4040)
    return Array.from({ length: BSOD_SPARK_COUNT }, (_, i) => ({
      fromPc: i >= 8,
      vx: (r() - 0.5) * 2.2,
      vy: 0.5 + r() * 1.4,
      vz: 0.6 + r() * 1.4,
      phase: r() * 0.75,
      scale: 0.24 + r() * 0.24,
    }))
  }, [])
  const bsodSparkMats = useMemo(
    () =>
      bsodSparkSeeds.map(
        (_, i) =>
          new SpriteMaterial({
            map: sparkTex,
            color: i % 2 === 0 ? '#68d4ff' : '#ffffff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [sparkTex, bsodSparkSeeds],
  )

  // Backward-compatible raindrop splashes (uses soft splash drops & spark sprites, NO flat RingGeometry!)
  const splashDropGeo = useMemo(() => new SphereGeometry(0.024, 6, 6), [])
  const rainDropRefs = useRef<(Mesh | null)[]>([])
  const rainSeeds = useMemo(() => {
    const r = seeded(5519)
    const list: { x: number; z: number; y: number; phase: number; rate: number }[] = []
    let tries = 0
    while (list.length < 24 && tries < 240) {
      tries++
      const x = (r() * 2 - 1) * TABLE_RX * 0.85
      const z = (r() * 2 - 1) * TABLE_RZ * 0.85
      if (!insideBasementOval(x, z, 0.86)) continue
      if (z < -2.15) continue
      list.push({
        x,
        z,
        y: basementFloorHeight(x, z) + 0.048,
        phase: r(),
        rate: 1.25 + r() * 1.1,
      })
    }
    return list
  }, [])
  const rainDropMats = useMemo(
    () => rainSeeds.map(() => new MeshBasicMaterial({ color: '#a8f6ff', transparent: true, opacity: 0, depthWrite: false })),
    [rainSeeds],
  )

  useEffect(() => {
    return () => {
      objs.dispose()
      shadowOnlyMat.dispose()
      shadowGeo.dispose()
      toxicPuddleTex.dispose()
      impactCrackTex.dispose()
      sunbeamTex.dispose()
      fireBurstTex.dispose()
      steamPuffTex.dispose()
      sunPoolTex.dispose()
      sparkTex.dispose()
      for (const g of sunbeamGeos) g.dispose()
      for (const m of sunbeamMats) m.dispose()
      sunPoolGeo.dispose()
      for (const m of sunPoolMats) m.dispose()
      dustGeo.dispose()
      dustMat.dispose()
      keycapGeo.dispose()
      keycapMat.dispose()
      impactCrackGeo.dispose()
      impactCrackMat.dispose()
      crackShardGeo.dispose()
      for (const m of crackShardMats) m.dispose()
      for (const m of impactSparkMats) m.dispose()
      canGeo.dispose()
      canMat.dispose()
      puddleGeo.dispose()
      toxicPuddleMat.dispose()
      fizzGeo.dispose()
      fizzMat.dispose()
      for (const g of sonicArcGeos) g.dispose()
      for (const m of sonicArcMats) m.dispose()
      for (const g of micBoltGeos) g.dispose()
      for (const m of micBoltMats) m.dispose()
      micFlareMat.dispose()
      pizzaTriGeo.dispose()
      pizzaCheeseMat.dispose()
      pizzaSauceMat.dispose()
      pizzaCrustMat.dispose()
      pepperoniMat.dispose()
      herbMat.dispose()
      for (const m of pizzaFlameMats) m.dispose()
      for (const m of pizzaTrailMats) m.dispose()
      for (const m of pizzaBurstSpriteMats) m.dispose()
      for (const m of bsodSparkMats) m.dispose()
      splashDropGeo.dispose()
      for (const m of rainDropMats) m.dispose()
    }
  }, [
    objs, shadowOnlyMat, shadowGeo, toxicPuddleTex, impactCrackTex, sunbeamTex, fireBurstTex, steamPuffTex,
    sunPoolTex, sparkTex, sunbeamGeos, sunbeamMats, sunPoolGeo, sunPoolMats, dustGeo, dustMat, keycapGeo,
    keycapMat, impactCrackGeo, impactCrackMat, crackShardGeo, crackShardMats, impactSparkMats, canGeo,
    canMat, puddleGeo, toxicPuddleMat, fizzGeo, fizzMat, sonicArcGeos, sonicArcMats, micBoltGeos,
    micBoltMats, micFlareMat, pizzaTriGeo, pizzaCheeseMat, pizzaSauceMat, pizzaCrustMat, pepperoniMat,
    herbMat, pizzaFlameMats, pizzaTrailMats, pizzaBurstSpriteMats, bsodSparkMats, splashDropGeo,
    rainDropMats,
  ])

  const mChair = useMemo(() => new Matrix4(), [])
  const mBody = useMemo(() => new Matrix4(), [])
  const mHead = useMemo(() => new Matrix4(), [])
  const mArmL = useMemo(() => new Matrix4(), [])
  const mArmR = useMemo(() => new Matrix4(), [])
  const mTmpLocal = useMemo(() => new Matrix4(), [])
  const mZero = useMemo(() => new Matrix4().makeScale(0, 0, 0), [])

  // Priority -2: strictly updates ALL matrices & shader uniforms BEFORE ArenaArtLayer renders at 0!
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime()
    const dt = Math.min(0.05, delta)
    const now = performance.now()
    const cfg = getDevRenderSettings()

    // Smoothly slide curtains open/closed when `sunlight` toggles!
    const targetSun = sunlight ? 1 : 0
    if (reducedMotion) {
      sunLevelRef.current = targetSun
    } else {
      sunLevelRef.current += (targetSun - sunLevelRef.current) * Math.min(1, dt * 3.6)
      if (Math.abs(targetSun - sunLevelRef.current) < 0.002) sunLevelRef.current = targetSun
    }
    const sunLevel = clamp(sunLevelRef.current, 0, 1)
    const curtainOpen = sunLevel * sunLevel * (3 - 2 * sunLevel)
    const curtainSway = !reducedMotion && sunLevel > 0.02 ? Math.sin(t * 2.1) * 0.012 * sunLevel : 0

    const shapeMode = SHAPE_INDEX[cfg.splatShape] ?? 0
    const sideLight = cfg.streetLights
    const az = (cfg.lightAzimuth * Math.PI) / 180
    const el = (cfg.lightElevation * Math.PI) / 180
    const keyX = Math.cos(el) * Math.sin(az)
    const keyY = Math.sin(el)
    const keyZ = Math.cos(el) * Math.cos(az)

    // Smoothly cycling RGB colors for the 2 side LED tower lamps
    const rgbL = new Color().setHSL((t * 0.14) % 1, 0.92, 0.58)
    const rgbR = new Color().setHSL((t * 0.14 + 0.45) % 1, 0.92, 0.58)

    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uShapeMode.value = shapeMode
      part.mat.uniforms.uTime.value = t
      part.mat.uniforms.uSideLight.value = sideLight
      part.mat.uniforms.uSunlight.value = sunLevel
      part.mat.uniforms.uKeyDir.value.set(keyX, keyY, keyZ).normalize()
      part.mat.uniforms.uLightLevels.value.set(cfg.keyIntensity, cfg.ambientFill, cfg.rimIntensity)
      part.mat.uniforms.uLocalColor.value[0].copy(rgbL).multiplyScalar(1.35 * sideLight)
      part.mat.uniforms.uLocalColor.value[1].copy(rgbR).multiplyScalar(1.35 * sideLight)
    }
    objs.soft.mat.uniforms.uTime.value = t
    objs.soft.mat.uniforms.uSideLight.value = sideLight
    objs.soft.mat.uniforms.uSunlight.value = sunLevel

    objs.groupMats[WOW_PLAYER_GROUPS.STATIC].identity()
    objs.groupMats[WOW_PLAYER_GROUPS.MONITOR].identity()
    objs.groupMats[WOW_PLAYER_GROUPS.SIDE_LIGHTS].identity()
    objs.groupMats[WOW_PLAYER_GROUPS.PC_TOWER].identity()
    objs.groupMats[WOW_PLAYER_GROUPS.KEYBOARD].identity()
    objs.groupMats[WOW_PLAYER_GROUPS.WINDOW_GLOW].identity()
    // Slide both curtains 100% clear of the glass panes when sunlight is active!
    objs.groupMats[WOW_PLAYER_GROUPS.CURTAIN_L].makeTranslation(-0.68 * curtainOpen + curtainSway, 0, 0.025 * curtainOpen)
    objs.groupMats[WOW_PLAYER_GROUPS.CURTAIN_R].makeTranslation(0.68 * curtainOpen - curtainSway, 0, 0.025 * curtainOpen)

    const hitAge = (now - hitAt) / 1000
    const hitFlash = hitAge >= 0 && hitAge < 0.24 ? 1 - hitAge / 0.24 : 0
    objs.boss.mat.uniforms.uHitFlash.value = hitFlash

    // Spin PC tower cooling fans (stops / stutters on BSOD death)
    const deathAge = defeatedAt != null ? (now - defeatedAt) / 1000 : -1
    const fanSpinRate = deathAge >= 0 ? Math.max(0, 1 - deathAge / 1.4) * 9.0 : 9.0
    for (let i = 0; i < 3; i++) {
      const f = fanRefs.current[i]
      if (f && !reducedMotion) {
        f.rotation.z = t * (fanSpinRate + i * 0.6)
      }
    }

    const floorY = basementFloorHeight(0, WOW_PLAYER_BASE_Z)
    let bossX = 0
    let bossY = floorY + 0.02
    let bossZ = WOW_PLAYER_BASE_Z
    let chairYaw = Math.sin(t * 0.72) * 0.07
    let chairPitch = 0
    let chairRoll = 0

    let bodyPitch = 0.04 + Math.sin(t * 2.1) * 0.025
    let bodyYaw = Math.sin(t * 0.9) * 0.05
    let headPitch = 0.04 + Math.sin(t * 1.6) * 0.03
    let headYaw = Math.sin(t * 1.1) * 0.08

    let armLPitch = -0.10 + Math.sin(t * 2.8) * 0.05
    let armRPitch = -0.10 + Math.cos(t * 2.8) * 0.05
    let armLYaw = 0
    let armRYaw = 0
    let armLZ = 0.06
    let armRZ = -0.06

    let introDim = 0
    let glassesFlash = 0
    let bsod = 0
    let pulsePower = 0
    let pulseRadius = 0
    let pulseColorHex = '#36f4ff'
    let keyboardSmashAge = -1

    let toxicOpacity = energyPuddleActive ? 0.84 + 0.08 * Math.sin(t * 3.0) : 0
    let toxicScale = energyPuddleActive ? 2.15 + 0.05 * Math.sin(t * 2.1) : 0.2
    let fizzActive = energyPuddleActive

    // Hide transient attack VFX by default each frame
    if (keycapInstRef.current) keycapInstRef.current.visible = false
    if (impactCrackRef.current) impactCrackRef.current.visible = false
    impactCrackMat.opacity = 0
    for (let i = 0; i < CRACK_SHARD_COUNT; i++) {
      if (crackShardRefs.current[i]) crackShardRefs.current[i]!.visible = false
      crackShardMats[i].opacity = 0
    }
    for (let i = 0; i < IMPACT_SPARK_COUNT; i++) {
      if (impactSparkRefs.current[i]) impactSparkRefs.current[i]!.visible = false
      impactSparkMats[i].opacity = 0
    }
    for (let i = 0; i < flyingCanRefs.current.length; i++) {
      if (flyingCanRefs.current[i]) flyingCanRefs.current[i]!.visible = false
    }
    for (let i = 0; i < SONIC_ARC_COUNT; i++) {
      if (sonicArcRefs.current[i]) sonicArcRefs.current[i]!.visible = false
      sonicArcMats[i].opacity = 0
    }
    for (let i = 0; i < MIC_BOLT_COUNT; i++) {
      if (micBoltRefs.current[i]) micBoltRefs.current[i]!.visible = false
      micBoltMats[i].opacity = 0
    }
    if (micFlareRef.current) micFlareRef.current.visible = false
    micFlareMat.opacity = 0
    for (let i = 0; i < 2; i++) {
      if (pizzaRefs.current[i]) pizzaRefs.current[i]!.visible = false
      if (pizzaFlameRefs.current[i]) pizzaFlameRefs.current[i]!.visible = false
      pizzaFlameMats[i].opacity = 0
    }
    for (let i = 0; i < PIZZA_TRAIL_COUNT; i++) {
      if (pizzaTrailRefs.current[i]) pizzaTrailRefs.current[i]!.visible = false
      pizzaTrailMats[i].opacity = 0
    }
    for (let i = 0; i < pizzaBurstSpriteRefs.current.length; i++) {
      if (pizzaBurstSpriteRefs.current[i]) pizzaBurstSpriteRefs.current[i]!.visible = false
      pizzaBurstSpriteMats[i].opacity = 0
    }
    for (let i = 0; i < bsodSparkRefs.current.length; i++) {
      if (bsodSparkRefs.current[i]) bsodSparkRefs.current[i]!.visible = false
      bsodSparkMats[i].opacity = 0
    }

    const getSlotPos = (idx: number): [number, number, number] => {
      if (!slots.length) return [0, 0.55, 2.2]
      const slot = slots[clamp(idx, 0, slots.length - 1)]
      return [slot.position[0], slot.position[1] + 0.55, slot.position[2]]
    }

    const kbdSlamZ = WOW_PLAYER_BASE_Z + 0.92
    const kbdSlamY = basementFloorHeight(0, kbdSlamZ) + 0.055

    if (deathAge >= 0) {
      // --- DEATH CINEMATIC: Monitor BSOD + electric sparks + swivel chair spins & tips backward dramatically! ---
      bsod = 1.0
      if (reducedMotion) {
        chairYaw = Math.PI * 0.72
        chairPitch = -1.32
        bossZ = WOW_PLAYER_BASE_Z - 0.14
        bossY = floorY + 0.12
      } else {
        const spinU = SMOOTH(0.0, 1.55, deathAge)
        const tipU = SMOOTH(0.55, 1.95, deathAge)
        const bounce = deathAge > 1.85 && deathAge < 2.35
          ? Math.abs(Math.sin((deathAge - 1.85) * 14)) * Math.exp(-(deathAge - 1.85) * 6.5) * 0.14
          : 0
        chairYaw = spinU * (Math.PI * 2.45)
        chairPitch = -1.34 * tipU + bounce
        chairRoll = Math.sin(spinU * Math.PI) * 0.22
        bossZ = WOW_PLAYER_BASE_Z - 0.16 * tipU
        bossY = floorY + 0.02 + 0.16 * tipU
        bodyPitch = -0.25 * tipU
        armLPitch = -0.95 * tipU
        armRPitch = -1.15 * tipU
        armLZ = 0.65 * tipU
        armRZ = -0.65 * tipU
        headPitch = -0.35 * tipU

        if (deathAge < 2.2) {
          const sparkEnv = 1 - SMOOTH(1.65, 2.2, deathAge)
          pulsePower = sparkEnv * 1.15
          pulseRadius = 0.4 + (deathAge / 2.2) * 3.8
          pulseColorHex = '#1e88ff'
          for (let i = 0; i < BSOD_SPARK_COUNT; i++) {
            const sp = bsodSparkRefs.current[i]
            if (!sp) continue
            const seed = bsodSparkSeeds[i]
            const cycle = ((deathAge * 1.45 + seed.phase) % 1.0)
            const ox = seed.fromPc ? PC_TOWER_POS[0] : MONITOR_POS[0]
            const oy = seed.fromPc ? PC_TOWER_POS[1] + 0.1 : MONITOR_POS[1]
            const oz = seed.fromPc ? PC_TOWER_POS[2] + 0.25 : MONITOR_POS[2] + 0.16
            sp.visible = sparkEnv > 0.02
            sp.position.set(
              ox + seed.vx * cycle * 0.85,
              oy + seed.vy * cycle - 1.55 * cycle * cycle,
              oz + seed.vz * cycle * 0.85,
            )
            const sc = seed.scale * (1 - cycle * 0.55)
            sp.scale.set(sc, sc, 1)
            bsodSparkMats[i].opacity = Math.sin(cycle * Math.PI) * sparkEnv * 0.96
            bsodSparkMats[i].rotation = cycle * 6.5
          }
        }
      }
    } else if (trial && !reducedMotion) {
      const age = (now - trial.at) / 1000
      if (trial.move === 'intro' && age >= 0 && age < wowPlayerCombat.intro.durationMs / 1000) {
        // --- INTRO CINEMATIC (5000ms) ---
        const bootFlicker = age < 0.95
          ? 0.86 * (1 - SMOOTH(0.15, 0.92, age)) + (Math.sin(age * 46) > 0.35 ? 0.22 : 0)
          : 0
        introDim = clamp(bootFlicker, 0, 0.92)

        const spinU = SMOOTH(0.90, 2.40, age)
        const overshoot = age > 2.20 && age < 2.85 ? Math.sin((age - 2.20) * 11.0) * Math.exp(-(age - 2.20) * 4.5) * 0.14 : 0
        chairYaw = Math.PI * (1 - spinU) + overshoot

        const typingAmt = 1 - SMOOTH(0.85, 1.25, age)
        const slamWind = SMOOTH(2.20, 2.42, age) * (1 - SMOOTH(2.46, 2.65, age))
        const slamHit = SMOOTH(2.42, 2.52, age) * (1 - SMOOTH(2.58, 2.95, age))
        const crackU = SMOOTH(2.85, 3.15, age) * (1 - SMOOTH(3.75, 4.35, age))

        armLPitch = -0.35 * typingAmt + Math.sin(age * 28) * 0.14 * typingAmt - 0.95 * slamWind + 0.32 * slamHit - 0.52 * crackU
        armRPitch = -0.35 * typingAmt + Math.cos(age * 30) * 0.14 * typingAmt - 0.95 * slamWind + 0.32 * slamHit - 0.52 * crackU
        armLYaw = -0.48 * crackU
        armRYaw = 0.48 * crackU
        armLZ = 0.22 * crackU + Math.sin(age * 22) * 0.08 * crackU
        armRZ = -0.22 * crackU - Math.sin(age * 22) * 0.08 * crackU

        bodyPitch = 0.16 * typingAmt + 0.16 * slamHit + 0.08 * crackU
        headPitch = 0.10 * typingAmt - 0.08 * crackU
        glassesFlash = SMOOTH(2.30, 2.60, age) * (1 - SMOOTH(3.65, 4.55, age)) * 1.45

        // Jagged fracture flash & spark plume on fist slam at 2.45s (NO flat ring!)
        const slamAge = age - 2.45
        if (slamAge >= 0 && slamAge < 0.95 && impactCrackRef.current) {
          const u = slamAge / 0.95
          impactCrackRef.current.visible = true
          impactCrackRef.current.position.set(0, floorY + 0.12, WOW_PLAYER_BASE_Z + 0.45)
          const sc = 0.55 + u * 1.25
          impactCrackRef.current.scale.set(sc, sc, 1)
          impactCrackMat.color.set('#36f4ff')
          impactCrackMat.opacity = (1 - u) * 0.82
          pulsePower = (1 - u) * 1.05
          pulseRadius = 0.6 + u * 3.8
        }

        const crackAge = age - 3.05
        if (crackAge >= 0 && crackAge < 0.65) {
          const cu = crackAge / 0.65
          for (let i = 0; i < 4; i++) {
            const sp = impactSparkRefs.current[i]
            if (!sp) continue
            const ang = (i / 4) * Math.PI * 2 + 0.4
            sp.visible = true
            sp.position.set(
              Math.cos(ang) * (0.12 + cu * 0.42),
              floorY + 1.05 + Math.sin(ang) * (0.10 + cu * 0.32),
              WOW_PLAYER_BASE_Z + 0.62,
            )
            const sc = 0.24 * (1 - cu * 0.5)
            sp.scale.set(sc, sc, 1)
            impactSparkMats[i].color.set('#58f4ff')
            impactSparkMats[i].opacity = Math.sin(cu * Math.PI) * 0.95
          }
        }
      } else if (trial.move === 'keyboard_smash' && age >= 0 && age < wowPlayerCombat.keyboard_smash.durationMs / 1000) {
        // --- OVERHAULED ATTACK 1: NÄPPÄIMISTÖMURSKA (3 targets + Stun) ---
        // 0.00 -> 0.44s: Spin ~180° to face rear computer desk
        // 0.44 -> 0.64s: Reach onto desk & grab glowing RGB KEYBOARD
        // 0.64 -> 1.05s: Whip back around to face players while hoisting KEYBOARD high overhead in BOTH hands!
        // 1.05 -> 1.24s (impactMs = 1220): SLAM keyboard straight down into the floor in front of him!
        // 1.24 -> 2.35s: Keyboard vibrates on floor while jagged 3D cracks, sparks & 18 RGB keycaps erupt!
        // 2.35 -> 3.15s: Scoops & tosses keyboard back onto desk, settles into combat stance!
        keyboardSmashAge = age

        const turnToDesk = SMOOTH(0.0, 0.44, age)
        const whipBack = SMOOTH(0.64, 1.02, age)
        const grabReach = SMOOTH(0.40, 0.54, age) * (1 - SMOOTH(0.62, 0.76, age))
        const hoistOverhead = SMOOTH(0.60, 1.00, age) * (1 - SMOOTH(1.05, 1.22, age))
        const slamHold = SMOOTH(1.05, 1.22, age) * (1 - SMOOTH(1.95, 2.35, age))
        const scoopDown = SMOOTH(2.32, 2.54, age) * (1 - SMOOTH(2.60, 2.84, age))
        const tossFlick = SMOOTH(2.56, 2.74, age) * (1 - SMOOTH(2.85, 3.18, age))
        const glanceBack = SMOOTH(2.58, 2.76, age) * (1 - SMOOTH(2.90, 3.18, age))

        chairYaw = Math.PI * turnToDesk * (1 - whipBack) + glanceBack * 0.58
        chairPitch = -0.16 * hoistOverhead + 0.16 * slamHold + 0.10 * scoopDown - 0.08 * tossFlick
        bodyPitch = 0.28 * grabReach - 0.22 * hoistOverhead + 0.44 * slamHold + 0.42 * scoopDown - 0.16 * tossFlick
        headPitch = 0.14 * grabReach - 0.22 * hoistOverhead + 0.26 * slamHold + 0.22 * scoopDown - 0.14 * tossFlick

        // Both arms reach forward to grab, hoist straight high overhead (-1.92), slam violently down (+0.56), scoop & toss!
        const armP =
          -0.28 * grabReach -
          1.92 * hoistOverhead +
          0.56 * slamHold +
          0.54 * scoopDown -
          1.15 * tossFlick
        armLPitch = armP
        armRPitch = armP
        // Pull hands inward to grip left/right edges of the RGB keyboard!
        const gripIn = clamp(grabReach + hoistOverhead + slamHold * 0.6 + scoopDown, 0, 1)
        armLYaw = -0.22 * gripIn
        armRYaw = 0.22 * gripIn
        armLZ = 0.16 * hoistOverhead + 0.10 * tossFlick
        armRZ = -0.16 * hoistOverhead - 0.10 * tossFlick
        glassesFlash = clamp(hoistOverhead * 0.85 + slamHold * 1.45, 0, 1.5)

        const smashAge = age - 1.22
        if (smashAge >= 0 && smashAge < 1.85) {
          const crackEnv = 1 - SMOOTH(0.95, 1.45, smashAge)
          const popU = SMOOTH(0.0, 0.12, smashAge)

          // Jagged star/lightning floor impact cracks (NO flat ring!)
          if (impactCrackRef.current && crackEnv > 0.01) {
            impactCrackRef.current.visible = true
            impactCrackRef.current.position.set(0, basementFloorHeight(0, kbdSlamZ) + 0.122, kbdSlamZ)
            const sc = 0.55 + popU * 1.15 + smashAge * 0.16
            impactCrackRef.current.scale.set(sc, sc, 1)
            impactCrackMat.color.setHSL((t * 1.4) % 1, 0.95, 0.65)
            impactCrackMat.opacity = crackEnv * 0.94
          }

          // 8 raised 3D jagged floor crack shard wedges erupting around the smashed keyboard!
          for (let i = 0; i < CRACK_SHARD_COUNT; i++) {
            const sh = crackShardRefs.current[i]
            if (!sh || crackEnv <= 0.01) continue
            const sd = crackShardSeeds[i]
            const rDist = sd.dist * (0.45 + popU * 0.95 + smashAge * 0.15)
            sh.visible = true
            sh.position.set(
              Math.cos(sd.angle) * rDist,
              basementFloorHeight(0, kbdSlamZ) + 0.09,
              kbdSlamZ + Math.sin(sd.angle) * rDist,
            )
            sh.rotation.set(sd.tilt * popU, -sd.angle + Math.PI * 0.5, 0)
            const scY = sd.scale * popU * (0.5 + crackEnv * 0.7)
            sh.scale.set(sd.scale, scY, sd.scale)
            crackShardMats[i].opacity = crackEnv * 0.92
          }

          const ringU = clamp(smashAge / 1.35, 0, 1)
          pulsePower = (1 - ringU) * 1.5
          pulseRadius = 0.45 + ringU * 5.0
          pulseColorHex = '#ff36e4'

          // Rising directional RGB spark plumes erupting right from the smashed keyboard (0..0.75s)!
          if (smashAge < 0.78) {
            const su = smashAge / 0.78
            for (let i = 0; i < 6; i++) {
              const sp = impactSparkRefs.current[i]
              if (!sp) continue
              const ang = (i / 6) * Math.PI * 2 + 0.35
              sp.visible = true
              sp.position.set(
                Math.cos(ang) * (0.18 + su * 1.05),
                kbdSlamY + 0.08 + Math.sin(su * Math.PI) * (0.85 + (i % 3) * 0.25),
                kbdSlamZ + Math.sin(ang) * (0.18 + su * 0.95),
              )
              const sc = 0.42 * (1 - su * 0.48)
              sp.scale.set(sc, sc, 1)
              impactSparkMats[i].color.set(KEYCAP_RGB_PALETTE[i % KEYCAP_RGB_PALETTE.length])
              impactSparkMats[i].opacity = (1 - su) * 0.96
            }
          }

          const targets = trial.targetIndices?.length
            ? trial.targetIndices
            : slots.length >= 3
              ? [0, Math.floor(slots.length / 2), slots.length - 1]
              : [0]

          // 18 tumbling 3D glowing RGB keycaps blasting from the slammed keyboard into the 3 target players!
          const inst = keycapInstRef.current
          if (inst) {
            inst.visible = true
            for (let i = 0; i < KEYCAP_COUNT; i++) {
              const seed = keycapSeeds[i]
              const flight = clamp((smashAge - seed.delay) / 0.72, 0, 1.35)
              if (flight <= 0 || flight >= 1.32) {
                inst.setMatrixAt(i, mZero)
                continue
              }
              const targetIdx = targets[seed.targetSlotMod % targets.length] ?? 0
              const dst = getSlotPos(targetIdx)
              const startX = (i - KEYCAP_COUNT * 0.5) * 0.036
              const startY = kbdSlamY + 0.12
              const startZ = kbdSlamZ
              if (flight <= 1.0) {
                const u = flight
                const px = startX + (dst[0] + seed.spreadX - startX) * u
                const py = startY + (dst[1] - startY) * u + Math.sin(u * Math.PI) * seed.arcH
                const pz = startZ + (dst[2] + seed.spreadZ - startZ) * u
                TMP_E.set(u * seed.spinX, u * seed.spinY, u * seed.spinZ)
                TMP_Q.setFromEuler(TMP_E)
                TMP_S.set(1.18, 1.18, 1.18)
                TMP_MAT.compose(TMP_V.set(px, py, pz), TMP_Q, TMP_S)
                inst.setMatrixAt(i, TMP_MAT)
              } else {
                const b = (flight - 1.0) / 0.32
                const px = dst[0] + seed.spreadX * (1 + b * 1.4)
                const py = Math.max(floorY + 0.06, dst[1] * (1 - b) + Math.sin(b * Math.PI) * 0.35)
                const pz = dst[2] + seed.spreadZ * (1 + b * 1.4)
                TMP_E.set(b * 9, b * 11, b * 7)
                TMP_Q.setFromEuler(TMP_E)
                const sc = (1 - b) * 1.05
                TMP_S.set(sc, sc, sc)
                TMP_MAT.compose(TMP_V.set(px, py, pz), TMP_Q, TMP_S)
                inst.setMatrixAt(i, TMP_MAT)
              }
            }
            inst.instanceMatrix.needsUpdate = true
          }

          // RGB impact sparks bursting on the 3 targeted players as keycaps land!
          const hitBurstAge = smashAge - 0.62
          if (hitBurstAge >= 0 && hitBurstAge < 0.72) {
            const bu = hitBurstAge / 0.72
            for (let i = 0; i < 6; i++) {
              const sp = impactSparkRefs.current[6 + i]
              if (!sp) continue
              const tPos = getSlotPos(targets[i % targets.length] ?? 0)
              const ang = (i * 2.1) + bu * 4.5
              sp.visible = true
              sp.position.set(
                tPos[0] + Math.cos(ang) * (0.14 + bu * 0.48),
                tPos[1] + 0.15 + Math.sin(bu * Math.PI) * 0.42,
                tPos[2] + Math.sin(ang) * (0.12 + bu * 0.35),
              )
              const sc = 0.36 * (1 - bu * 0.4)
              sp.scale.set(sc, sc, 1)
              impactSparkMats[6 + i].color.set(KEYCAP_RGB_PALETTE[i % KEYCAP_RGB_PALETTE.length])
              impactSparkMats[6 + i].opacity = Math.sin(bu * Math.PI) * 0.96
            }
          }
        }
      } else if (trial.move === 'energy_spill' && age >= 0 && age < wowPlayerCombat.energy_spill.durationMs / 1000) {
        // --- ATTACK 2: ENERGIAJUOMATULVA (AoE · -20% dmg debuff · 2k) ---
        const windU = SMOOTH(0.10, 0.72, age) * (1 - SMOOTH(0.76, 1.08, age))
        const sweepU = SMOOTH(0.72, 1.08, age) * (1 - SMOOTH(1.38, 2.05, age))
        chairYaw = -0.45 * windU + 0.52 * sweepU
        bodyYaw = -0.35 * windU + 0.42 * sweepU
        bodyPitch = 0.18 * sweepU
        armRPitch = -0.68 * windU - 0.42 * sweepU
        armRYaw = -0.85 * windU + 1.15 * sweepU
        armRZ = -0.45 * windU + 0.35 * sweepU
        armLPitch = -0.32 * sweepU
        glassesFlash = sweepU * 0.85

        // 6 neon-green energy drink cans swept across the arena!
        const canAge = age - 0.78
        if (canAge >= 0 && canAge < 1.35) {
          for (let i = 0; i < ENERGY_CAN_FLY_COUNT; i++) {
            const cm = flyingCanRefs.current[i]
            if (!cm) continue
            const seed = flyingCanSeeds[i]
            const u = clamp((canAge - seed.delay) / 0.62, 0, 1.2)
            if (u <= 0 || u >= 1.18) continue
            const fu = Math.min(1, u)
            const sx = -0.55 + (i % 3) * 0.22
            const sy = floorY + 0.95
            const sz = WOW_PLAYER_BASE_Z + 0.35
            cm.visible = true
            cm.position.set(
              sx + (seed.destX - sx) * fu,
              sy + (floorY + 0.16 - sy) * fu + Math.sin(fu * Math.PI) * seed.arcH,
              sz + (seed.destZ - sz) * fu,
            )
            cm.rotation.set(u * seed.spinX, u * 4.5, u * seed.spinZ)
            const fade = u > 1 ? Math.max(0.01, 1 - (u - 1) / 0.18) : 1
            cm.scale.set(fade, fade, fade)
          }
        }

        // Smooth organic radioactive-green puddle splashing across the player line + neon splash droplets (NO flat ring!)
        const splashAge = age - 1.20
        if (splashAge >= 0 && splashAge < 2.35) {
          const su = clamp(splashAge / 2.35, 0, 1)
          const env = SMOOTH(0.0, 0.20, su) * (energyPuddleActive ? 1.0 : (1 - SMOOTH(0.76, 1.0, su)))
          toxicOpacity = Math.max(toxicOpacity, env * 0.90)
          toxicScale = Math.max(toxicScale, 0.45 + SMOOTH(0.0, 0.36, su) * 1.85)
          fizzActive = true
          pulsePower = Math.sin(su * Math.PI) * 1.15
          pulseRadius = 0.8 + su * 4.4
          pulseColorHex = '#48ff38'

          // Neon-green liquid splash plumes kicking up where cans burst
          if (splashAge < 0.85) {
            const bu = splashAge / 0.85
            for (let i = 0; i < 8; i++) {
              const sp = impactSparkRefs.current[i]
              if (!sp) continue
              const ang = (i / 8) * Math.PI * 2 + 0.4
              sp.visible = true
              sp.position.set(
                Math.cos(ang) * (0.45 + bu * 1.55),
                basementFloorHeight(0, 1.85) + 0.16 + Math.sin(bu * Math.PI) * (0.55 + (i % 3) * 0.18),
                1.85 + Math.sin(ang) * (0.28 + bu * 0.82),
              )
              const sc = 0.40 * (1 - bu * 0.35)
              sp.scale.set(sc, sc, 1)
              impactSparkMats[i].color.set(i % 2 === 0 ? '#7cff48' : '#d2ff88')
              impactSparkMats[i].opacity = Math.sin(bu * Math.PI) * 0.92
            }
          }
        }
      } else if (trial.move === 'mic_rage' && age >= 0 && age < wowPlayerCombat.mic_rage.durationMs / 1000) {
        // --- ATTACK 3: MIKKIRAIVO (Kauhu & Huti · AoE) — Jagged organic soundwaves + pixel lightning arcs! ---
        const leanU = SMOOTH(0.12, 0.82, age) * (1 - SMOOTH(2.95, 3.78, age))
        const screamU = SMOOTH(0.80, 1.05, age) * (1 - SMOOTH(2.90, 3.45, age))
        const rageShake = screamU * Math.sin(age * 52) * 0.095

        bodyPitch = 0.34 * leanU
        headPitch = 0.16 * leanU + rageShake * 0.6
        headYaw = rageShake
        armLPitch = -1.22 * leanU
        armLYaw = -0.58 * leanU
        armLZ = 0.35 * leanU
        armRPitch = -0.82 * leanU + Math.sin(age * 26) * 0.24 * screamU
        armRZ = -0.25 * leanU
        glassesFlash = 0.4 + screamU * 1.15

        const micX = WOW_PLAYER_PIVOTS.MIC_LOCAL[0]
        const micY = floorY + WOW_PLAYER_PIVOTS.MIC_LOCAL[1] - 0.04
        const micZ = WOW_PLAYER_BASE_Z + WOW_PLAYER_PIVOTS.MIC_LOCAL[2] + 0.22

        if (micFlareRef.current && screamU > 0.02) {
          micFlareRef.current.visible = true
          micFlareRef.current.position.set(micX, micY, micZ)
          const fsc = 0.42 + Math.sin(age * 38) * 0.14
          micFlareRef.current.scale.set(fsc, fsc, 1)
          micFlareMat.opacity = screamU * 0.95
        }

        const waveAge = age - 0.82
        if (waveAge >= 0 && waveAge < 2.65) {
          pulsePower = screamU * 1.25
          pulseRadius = 0.6 + ((waveAge * 2.2) % 4.6)
          pulseColorHex = Math.floor(waveAge * 4) % 2 === 0 ? '#ff2a44' : '#28f2ff'

          // 6 layered organic jagged distortion soundwave shock-arcs surging outward (NO smooth circles!)
          for (let i = 0; i < SONIC_ARC_COUNT; i++) {
            const am = sonicArcRefs.current[i]
            if (!am) continue
            const rAge = waveAge - i * 0.28
            if (rAge < 0 || rAge > 1.22) continue
            const u = rAge / 1.22
            am.visible = true
            am.position.set(
              Math.sin(age * 24 + i * 1.9) * 0.06,
              micY - u * 0.62,
              micZ + 0.15 + u * 4.35,
            )
            // Fan them slightly across horizontal & vertical angles like roaring audio shockwaves
            am.rotation.set(
              -0.38 + (i % 3 - 1) * 0.22,
              Math.sin(age * 16 + i) * 0.12,
              (i % 2 === 0 ? 1 : -1) * (0.28 + u * 0.35),
            )
            const sc = 0.38 + u * 3.35
            am.scale.set(sc * 1.25, sc * 0.82, 1.0 + u * 0.8)
            sonicArcMats[i].opacity = Math.sin(u * Math.PI) * 0.94
          }

          // 6 jagged pixel lightning arcs crackling out of the headset boom mic!
          for (let i = 0; i < MIC_BOLT_COUNT; i++) {
            const bm = micBoltRefs.current[i]
            if (!bm || screamU < 0.08) continue
            const flicker = Math.sin(age * 46 + i * 2.7)
            if (flicker < -0.25) continue
            bm.visible = true
            bm.position.set(micX, micY, micZ)
            const fanYaw = ((i / (MIC_BOLT_COUNT - 1)) - 0.5) * 1.45 + Math.sin(age * 32 + i) * 0.18
            const fanPitch = 0.12 + (i % 2 === 0 ? 0.14 : -0.10) + Math.cos(age * 28 + i) * 0.08
            bm.rotation.set(fanPitch, fanYaw, Math.sin(age * 40 + i) * 0.65)
            const bLen = (0.72 + Math.abs(flicker) * 0.95) * screamU
            bm.scale.set(1.15, 1.15, bLen)
            micBoltMats[i].opacity = screamU * (0.65 + 0.35 * Math.abs(flicker))
          }

          // Pulsing red/cyan rage spark bursts spraying from the mic
          for (let i = 0; i < 8; i++) {
            const sp = impactSparkRefs.current[i]
            if (!sp || screamU < 0.05) continue
            const cycle = (waveAge * 2.4 + i * 0.14) % 1.0
            const spreadA = ((i / 7) - 0.5) * 1.6
            sp.visible = true
            sp.position.set(
              micX + Math.sin(spreadA) * cycle * 2.4,
              micY + (Math.cos(i * 1.7) * 0.35 - 0.35 * cycle) * cycle,
              micZ + Math.cos(spreadA) * cycle * 2.9,
            )
            const sc = 0.30 * (1 - cycle * 0.55)
            sp.scale.set(sc, sc, 1)
            impactSparkMats[i].color.set(i % 2 === 0 ? '#ff2a44' : '#36f4ff')
            impactSparkMats[i].opacity = Math.sin(cycle * Math.PI) * screamU * 0.95
          }
        }
      } else if (trial.move === 'hot_pocket' && age >= 0 && age < wowPlayerCombat.hot_pocket.durationMs / 1000) {
        // --- ATTACK 4: MIKROPIZZAHEITTO (2 unmistakable 3D triangular pepperoni pizza slices!) ---
        const targets = trial.targetIndices?.length
          ? trial.targetIndices
          : slots.length >= 2
            ? [0, slots.length - 1]
            : [0]

        const throw1Wind = SMOOTH(0.10, 0.52, age) * (1 - SMOOTH(0.55, 0.78, age))
        const throw1Rel = SMOOTH(0.54, 0.74, age) * (1 - SMOOTH(0.86, 1.25, age))
        const throw2Wind = SMOOTH(0.45, 0.85, age) * (1 - SMOOTH(0.88, 1.10, age))
        const throw2Rel = SMOOTH(0.86, 1.06, age) * (1 - SMOOTH(1.18, 1.65, age))

        bodyYaw = -0.35 * throw1Wind + 0.32 * throw1Rel + 0.35 * throw2Wind - 0.32 * throw2Rel
        armRPitch = -1.35 * throw1Wind + 0.55 * throw1Rel
        armLPitch = -1.35 * throw2Wind + 0.55 * throw2Rel
        glassesFlash = Math.max(throw1Rel, throw2Rel) * 0.95

        const launchTimes = [0.62, 0.92]
        const impactTimes = [1.32, 1.62]
        for (let k = 0; k < 2; k++) {
          const targetIdx = targets[k % targets.length] ?? 0
          const dst = getSlotPos(targetIdx)
          const startX = k === 0 ? -0.45 : 0.45
          const startY = floorY + 1.24
          const startZ = WOW_PLAYER_BASE_Z + 0.52
          const flightDur = impactTimes[k] - launchTimes[k]
          const fAge = age - launchTimes[k]

          const pGroup = pizzaRefs.current[k]
          const pFlame = pizzaFlameRefs.current[k]
          if (pGroup && fAge >= 0 && fAge <= flightDur) {
            const u = fAge / flightDur
            const px = startX + (dst[0] - startX) * u
            const py = startY + (dst[1] - startY) * u + Math.sin(u * Math.PI) * 1.48
            const pz = startZ + (dst[2] - startZ) * u
            pGroup.visible = true
            pGroup.position.set(px, py, pz)
            // Tilted readable Frisbee spin so the golden triangular cheese, rounded crust & 5 pepperonis show clearly!
            pGroup.rotation.set(0.52 + Math.sin(u * 9.0) * 0.22, u * 13.5 * (k === 0 ? 1 : -1), Math.cos(u * 7.5) * 0.25)
            pGroup.scale.set(1.28, 1.28, 1.28)
            if (pFlame) {
              pFlame.visible = true
              pFlame.position.set(px, py - 0.04, pz - 0.14)
              const fsc = 0.56 + Math.sin(age * 28 + k) * 0.10
              pFlame.scale.set(fsc, fsc, 1)
              pizzaFlameMats[k].opacity = 0.85
            }

            // 3 trailing cheesy steam puffs & sizzling orange embers following each flying pizza slice!
            for (let tr = 0; tr < 3; tr++) {
              const trIdx = k * 3 + tr
              const trSp = pizzaTrailRefs.current[trIdx]
              if (!trSp) continue
              const tu = clamp(u - (tr + 1) * 0.085, 0, 1)
              if (u < (tr + 1) * 0.085) continue
              const tx = startX + (dst[0] - startX) * tu + Math.sin(age * 14 + trIdx) * 0.06
              const ty = startY + (dst[1] - startY) * tu + Math.sin(tu * Math.PI) * 1.48 + (tr + 1) * 0.07
              const tz = startZ + (dst[2] - startZ) * tu
              trSp.visible = true
              trSp.position.set(tx, ty, tz)
              const tsc = 0.34 + tr * 0.13
              trSp.scale.set(tsc, tsc, 1)
              pizzaTrailMats[trIdx].opacity = (1 - tr * 0.25) * 0.82
            }
          }

          // Sizzling fiery orange grease-burst sprites & embers on target hit (NO flat RingGeometry!)
          const bAge = age - impactTimes[k]
          if (bAge >= 0 && bAge < 0.85) {
            const bu = bAge / 0.85
            for (let sIdx = 0; sIdx < 4; sIdx++) {
              const sp = pizzaBurstSpriteRefs.current[k * 4 + sIdx]
              if (!sp) continue
              const ang = (sIdx / 4) * Math.PI * 2 + k * 0.7 + bu * 2.8
              sp.visible = true
              sp.position.set(
                dst[0] + Math.cos(ang) * (0.14 + bu * 0.62),
                dst[1] + 0.12 + Math.sin(bu * Math.PI) * (0.58 + (sIdx % 3) * 0.18),
                dst[2] + Math.sin(ang) * (0.14 + bu * 0.50),
              )
              const sc = (sIdx === 0 ? 0.52 : 0.44) + bu * 0.38
              sp.scale.set(sc, sc, 1)
              pizzaBurstSpriteMats[k * 4 + sIdx].opacity = Math.sin(bu * Math.PI) * 0.96
            }
            pulsePower = Math.max(pulsePower, (1 - bu) * 0.95)
            pulseRadius = 0.5 + bu * 2.6
            pulseColorHex = '#ff6a18'
          }
        }
      }
    }

    // Compose hierarchical GPU matrices: CHAIR -> BODY -> (HEAD, ARM_L, ARM_R)
    const WOW_BOSS_SCALE = 1.24
    TMP_E.set(chairPitch, chairYaw, chairRoll, 'YXZ')
    TMP_Q.setFromEuler(TMP_E)
    TMP_S.set(WOW_BOSS_SCALE, WOW_BOSS_SCALE, WOW_BOSS_SCALE)
    mChair.compose(TMP_V.set(bossX, bossY, bossZ), TMP_Q, TMP_S)

    pivotRotationMatrix(WOW_PLAYER_PIVOTS.BODY, bodyPitch, bodyYaw, 0, mTmpLocal)
    mBody.copy(mChair).multiply(mTmpLocal)
    pivotRotationMatrix(WOW_PLAYER_PIVOTS.HEAD, headPitch, headYaw, 0, mTmpLocal)
    mHead.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(WOW_PLAYER_PIVOTS.ARM_L, armLPitch, armLYaw, armLZ, mTmpLocal)
    mArmL.copy(mBody).multiply(mTmpLocal)
    pivotRotationMatrix(WOW_PLAYER_PIVOTS.ARM_R, armRPitch, armRYaw, armRZ, mTmpLocal)
    mArmR.copy(mBody).multiply(mTmpLocal)

    objs.groupMats[WOW_PLAYER_GROUPS.CHAIR].copy(mChair)
    objs.groupMats[WOW_PLAYER_GROUPS.BODY].copy(mBody)
    objs.groupMats[WOW_PLAYER_GROUPS.HEAD].copy(mHead)
    objs.groupMats[WOW_PLAYER_GROUPS.ARM_L].copy(mArmL)
    objs.groupMats[WOW_PLAYER_GROUPS.ARM_R].copy(mArmR)

    // Transform the RGB KEYBOARD group directly into his sculpted hands, slam onto floor, and toss back onto desk!
    if (keyboardSmashAge >= 0.46 && keyboardSmashAge < 3.24) {
      const a = keyboardSmashAge
      // World midpoint right between his sculpted palms
      TMP_V.set(0.41, 0.87, 0.58).applyMatrix4(mArmL)
      TMP_V2.set(-0.41, 0.87, 0.58).applyMatrix4(mArmR)
      TMP_HAND_MID.copy(TMP_V).add(TMP_V2).multiplyScalar(0.5)

      let kx = KEYBOARD_POS[0]
      let ky = KEYBOARD_POS[1]
      let kz = KEYBOARD_POS[2]
      let krx = 0
      let kry = 0
      let krz = 0

      if (a < 0.64) {
        // 0.46 -> 0.64s: Hands lift the glowing RGB keyboard smoothly off the desk
        const u = SMOOTH(0.48, 0.64, a)
        kx = KEYBOARD_POS[0] + (TMP_HAND_MID.x - KEYBOARD_POS[0]) * u
        ky = KEYBOARD_POS[1] + (TMP_HAND_MID.y - KEYBOARD_POS[1]) * u
        kz = KEYBOARD_POS[2] + (TMP_HAND_MID.z - KEYBOARD_POS[2]) * u
        krx = -0.18 * u
        kry = 0
      } else if (a < 1.18) {
        // 0.64 -> 1.18s: Locked right between his hands as chair whips around & hoists keyboard high overhead!
        kx = TMP_HAND_MID.x
        ky = TMP_HAND_MID.y
        kz = TMP_HAND_MID.z
        krx = clamp(armLPitch * 0.36, -0.78, 0.55)
        kry = chairYaw + bodyYaw
      } else if (a < 1.24) {
        // 1.18 -> 1.24s: Final violent downward snap onto the floor in front of him!
        const u = SMOOTH(1.18, 1.22, a)
        kx = TMP_HAND_MID.x * (1 - u)
        ky = TMP_HAND_MID.y + (kbdSlamY - TMP_HAND_MID.y) * u
        kz = TMP_HAND_MID.z + (kbdSlamZ - TMP_HAND_MID.z) * u
        krx = 0.06 * u
        kry = 0.14 * u
        krz = -0.04 * u
      } else if (a < 2.46) {
        // 1.24 -> 2.46s: Bounces & vibrates violently on the floor while cracks & keycaps erupt!
        const bAge = a - 1.22
        const decay = Math.exp(-bAge * 4.8)
        const bounce = Math.abs(Math.sin(bAge * 22.0)) * decay * 0.18
        const vib = Math.sin(bAge * 58.0) * decay
        kx = vib * 0.045
        ky = kbdSlamY + bounce
        kz = kbdSlamZ + vib * 0.025
        krx = 0.05 + vib * 0.22
        kry = 0.14 + Math.cos(bAge * 28.0) * decay * 0.18
        krz = -0.04 + vib * 0.20
      } else if (a < 2.62) {
        // 2.46 -> 2.62s: Scoops the keyboard off the floor into his hands
        const u = SMOOTH(2.46, 2.62, a)
        kx = TMP_HAND_MID.x * u
        ky = kbdSlamY + (TMP_HAND_MID.y - kbdSlamY) * u
        kz = kbdSlamZ + (TMP_HAND_MID.z - kbdSlamZ) * u
        krx = 0.05 * (1 - u) - 0.35 * u
        kry = 0.14 * (1 - u) + (chairYaw + bodyYaw) * u
        krz = -0.04 * (1 - u)
      } else if (a < 3.04) {
        // 2.62 -> 3.04s: Parabolic flick-toss soaring cleanly back onto the rear computer desk!
        const u = clamp((a - 2.62) / 0.42, 0, 1)
        const sx = 0.0
        const sy = floorY + 0.92
        const sz = WOW_PLAYER_BASE_Z + 0.42
        kx = sx + (KEYBOARD_POS[0] - sx) * u
        ky = sy + (KEYBOARD_POS[1] - sy) * u + Math.sin(u * Math.PI) * 1.18
        kz = sz + (KEYBOARD_POS[2] - sz) * u
        krx = -u * Math.PI * 2.0
        kry = 0.28 * (1 - u)
      } else {
        // 3.04 -> 3.24s: Crisp desk settle bounce right back on KEYBOARD_POS!
        const sAge = a - 3.04
        const bounce = Math.abs(Math.sin(sAge * 28.0)) * Math.exp(-sAge * 14.0) * 0.045
        kx = KEYBOARD_POS[0]
        ky = KEYBOARD_POS[1] + bounce
        kz = KEYBOARD_POS[2]
      }

      TMP_P1.makeTranslation(kx, ky, kz)
      TMP_E.set(krx, kry, krz, 'YXZ')
      TMP_Q.setFromEuler(TMP_E)
      TMP_MAT.makeRotationFromQuaternion(TMP_Q)
      TMP_P2.makeTranslation(-KEYBOARD_POS[0], -KEYBOARD_POS[1], -KEYBOARD_POS[2])
      objs.groupMats[WOW_PLAYER_GROUPS.KEYBOARD].copy(TMP_P1).multiply(TMP_MAT).multiply(TMP_P2)
    }

    // Sync articulated shadow-casting proxy group!
    if (bossProxyRef.current) {
      bossProxyRef.current.position.set(bossX, bossY, bossZ)
      bossProxyRef.current.rotation.set(chairPitch, chairYaw, chairRoll, 'YXZ')
      bossProxyRef.current.scale.setScalar(WOW_BOSS_SCALE)
    }
    if (bodyProxyRef.current) {
      bodyProxyRef.current.rotation.set(bodyPitch, bodyYaw, 0, 'YXZ')
    }
    if (headProxyRef.current) {
      headProxyRef.current.rotation.set(headPitch, headYaw, 0, 'YXZ')
    }

    // Update shader uniforms
    for (const part of [objs.table, objs.boss]) {
      part.mat.uniforms.uIntroDim.value = introDim
      part.mat.uniforms.uGlassesFlash.value = glassesFlash
      part.mat.uniforms.uBsod.value = bsod
      part.mat.uniforms.uPulseCenter.value.set(bossX, 0.1, bossZ)
      part.mat.uniforms.uPulseRadius.value = pulseRadius
      part.mat.uniforms.uPulsePower.value = pulsePower
      part.mat.uniforms.uPulseColor.value.set(pulseColorHex)
    }
    objs.soft.mat.uniforms.uIntroDim.value = introDim
    objs.soft.mat.uniforms.uBsod.value = bsod

    // Update dynamic point lights (monitor blue/BSOD + 2 RGB side lamps + 2 Sunlight window floods)
    const power = clamp(1 - introDim, 0.1, 1)
    if (monitorLightRef.current) {
      monitorLightRef.current.color.set(bsod > 0.5 ? '#1874ff' : '#32d8ff')
      monitorLightRef.current.intensity = (bsod > 0.5 ? 2.15 : 1.35) * power
    }
    if (sideLightLRef.current) {
      sideLightLRef.current.color.copy(rgbL)
      sideLightLRef.current.intensity = 0.78 * sideLight * power
    }
    if (sideLightRRef.current) {
      sideLightRRef.current.color.copy(rgbR)
      sideLightRRef.current.intensity = 0.78 * sideLight * power
    }
    if (sunLightLRef.current) {
      sunLightLRef.current.intensity = sunLevel * 3.2
    }
    if (sunLightRRef.current) {
      sunLightRRef.current.intensity = sunLevel * 3.2
    }

    // Update true 3D volumetric diagonal sunbeam godrays, sunlit floor pools & sparkling floating dust motes!
    const showSunVfx = sunLevel > 0.015
    for (let i = 0; i < sunbeamSpecs.length; i++) {
      const bm = sunbeamRefs.current[i]
      if (!bm) continue
      bm.visible = showSunVfx
      const layer = sunbeamSpecs[i].layer
      const shimmer = reducedMotion ? 1.0 : 0.88 + 0.12 * Math.sin(t * (1.3 + layer * 0.45) + i * 1.4)
      sunbeamMats[i].opacity = sunLevel * (layer === 0 ? 0.62 : layer === 1 ? 0.44 : 0.34) * shimmer
    }
    for (let i = 0; i < 2; i++) {
      const sp = sunPoolRefs.current[i]
      if (!sp) continue
      sp.visible = showSunVfx
      sunPoolMats[i].opacity = sunLevel * 0.56
    }
    const dustInst = dustInstRef.current
    if (dustInst) {
      dustInst.visible = showSunVfx
      dustMat.opacity = sunLevel * 0.92
      if (showSunVfx) {
        for (let i = 0; i < DUST_MOTE_COUNT; i++) {
          const ds = dustSeeds[i]
          const drift = reducedMotion ? 0 : t * ds.driftSpeed
          const dx = ds.baseX + Math.sin(drift + ds.phase) * 0.18
          const dy = ds.baseY + Math.cos(drift * 0.75 + ds.phase * 1.3) * 0.14
          const dz = ds.baseZ + Math.sin(drift * 0.6 + ds.phase * 0.8) * 0.16
          const twinkle = reducedMotion ? 0.85 : 0.45 + 0.55 * Math.max(0, Math.sin(t * ds.twinkleSpeed + ds.phase))
          const sc = ds.scale * twinkle * sunLevel
          TMP_Q.identity()
          TMP_S.set(sc, sc, sc)
          TMP_MAT.compose(TMP_V.set(dx, dy, dz), TMP_Q, TMP_S)
          dustInst.setMatrixAt(i, TMP_MAT)
        }
        dustInst.instanceMatrix.needsUpdate = true
      }
    }

    // Update smooth, non-striped radioactive-green toxic energy drink puddle & 18 bubbling fizz droplets
    if (toxicPuddleRef.current) {
      toxicPuddleRef.current.visible = toxicOpacity > 0.01
      toxicPuddleRef.current.scale.set(toxicScale, toxicScale * 0.56, 1)
      toxicPuddleMat.opacity = toxicOpacity
    }
    fizzMat.opacity = fizzActive && !reducedMotion ? 0.88 : 0
    for (let i = 0; i < FIZZ_BUBBLE_COUNT; i++) {
      const fm = fizzRefs.current[i]
      if (!fm) continue
      if (!fizzActive || reducedMotion) {
        fm.visible = false
        continue
      }
      const fs = fizzSeeds[i]
      const u = (fs.phase + t * fs.speed) % 1.0
      fm.visible = true
      fm.position.set(fs.x, basementFloorHeight(0, 1.85) + 0.145 + u * fs.maxY, fs.z)
      const sc = Math.sin(u * Math.PI) * 1.18
      fm.scale.set(sc, sc, sc)
    }

    // Backward-compatible raindrop splashes when rain is active
    for (let i = 0; i < rainSeeds.length; i++) {
      const drop = rainDropRefs.current[i]
      if (!drop) continue
      if (!rain || reducedMotion) {
        drop.visible = false
        continue
      }
      const seed = rainSeeds[i]
      const u = (seed.phase + t * seed.rate) % 1.0
      const hopU = clamp(u / 0.58, 0, 1)
      drop.visible = hopU < 0.98
      drop.position.set(seed.x, seed.y + Math.sin(hopU * Math.PI) * 0.14, seed.z)
      rainDropMats[i].opacity = (1 - hopU) * 0.78
    }
  }, -2)

  const floorY = basementFloorHeight(0, WOW_PLAYER_BASE_Z)
  const wallFloorY = basementFloorHeight(0, REAR_WALL_Z)
  const pcYaw = -0.22
  const cosP = Math.cos(pcYaw)
  const sinP = Math.sin(pcYaw)

  // Angled side wall wing shadow proxy transforms
  const wingLen = Math.hypot(2.90 - 2.33, -2.14 - REAR_WALL_Z)
  const wingMidX = (2.33 + 2.90) * 0.5
  const wingMidZ = (REAR_WALL_Z - 2.14) * 0.5
  const wingAngle = Math.atan2(-2.14 - REAR_WALL_Z, 2.90 - 2.33)

  return (
    <group name="Sotamestari Pelikellari Areena">
      <ArenaArtLayer kind="table" renderOrder={1}>
        <primitive object={objs.table.mesh} />
      </ArenaArtLayer>
      <ArenaArtLayer kind="boss" renderOrder={4}>
        <primitive object={objs.boss.mesh} />
      </ArenaArtLayer>
      <primitive object={objs.soft.mesh} />

      {/* Contoured Basement Floor Shadow Receiver — catches crisp shadows from Walls, Boss, props & ALL standing player heroes! */}
      <mesh geometry={shadowGeo} receiveShadow renderOrder={3}>
        <shadowMaterial transparent opacity={0.62} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>

      {/* Indoor House/Bedroom Rear Walls + Angled Wings `castShadow` Proxies (split around windows for authentic indoor shadows!) */}
      <mesh position={[0, wallFloorY + REAR_WALL_HEIGHT * 0.5, REAR_WALL_Z]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[2.14, REAR_WALL_HEIGHT, 0.18]} />
      </mesh>
      <mesh position={[-2.20, wallFloorY + REAR_WALL_HEIGHT * 0.5, REAR_WALL_Z]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.34, REAR_WALL_HEIGHT, 0.18]} />
      </mesh>
      <mesh position={[2.20, wallFloorY + REAR_WALL_HEIGHT * 0.5, REAR_WALL_Z]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.34, REAR_WALL_HEIGHT, 0.18]} />
      </mesh>
      {/* Window lower wall aprons & top lintels */}
      {WINDOW_POSITIONS.map((wp, idx) => (
        <group key={`win-wall-sh-${idx}`}>
          <mesh position={[wp[0], wallFloorY + 0.72, REAR_WALL_Z]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.00, 1.44, 0.18]} />
          </mesh>
          <mesh position={[wp[0], wallFloorY + 2.88, REAR_WALL_Z]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[1.00, 0.64, 0.18]} />
          </mesh>
        </group>
      ))}
      {/* Left & Right angled side wall wing shadow proxies */}
      <mesh position={[-wingMidX, wallFloorY + REAR_WALL_HEIGHT * 0.5, wingMidZ]} rotation={[0, wingAngle, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[wingLen, REAR_WALL_HEIGHT, 0.18]} />
      </mesh>
      <mesh position={[wingMidX, wallFloorY + REAR_WALL_HEIGHT * 0.5, wingMidZ]} rotation={[0, -wingAngle, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[wingLen, REAR_WALL_HEIGHT, 0.18]} />
      </mesh>

      {/* Complete castShadow Proxy Meshes: Rear Desk, CRT/Gaming Monitor, PC Tower, Pizza Stacks & 2 RGB Side Lamps */}
      <mesh position={[DESK_CENTER[0], DESK_TOP_Y - 0.035, DESK_CENTER[2]]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[2.94, 0.08, 0.94]} />
      </mesh>
      <mesh position={[-1.34, DESK_TOP_Y * 0.5, DESK_CENTER[2]]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.12, DESK_TOP_Y, 0.78]} />
      </mesh>
      <mesh position={[1.34, DESK_TOP_Y * 0.5, DESK_CENTER[2]]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.12, DESK_TOP_Y, 0.78]} />
      </mesh>
      <mesh position={[MONITOR_POS[0], MONITOR_POS[1], MONITOR_POS[2] - 0.14]} rotation={[0, 0.10, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[1.18, 0.96, 0.52]} />
      </mesh>
      <mesh position={PC_TOWER_POS} rotation={[0, pcYaw, 0]} castShadow material={shadowOnlyMat}>
        <boxGeometry args={[0.42, 0.90, 0.62]} />
      </mesh>
      {PIZZA_STACKS.map((st, idx) => {
        const h = st.count * 0.09
        return (
          <mesh key={`pizza-sh-${idx}`} position={[st.pos[0], floorY + h * 0.5, st.pos[2]]} rotation={[0, st.yaw, 0]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[0.52, h, 0.52]} />
          </mesh>
        )
      })}
      {SIDE_LIGHT_POSITIONS.map((pos, idx) => (
        <mesh key={`lamp-sh-${idx}`} position={[pos[0], floorY + 0.68, pos[2]]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.24, 1.34, 0.24]} />
        </mesh>
      ))}

      {/* Articulated Swivel Gaming Chair + WoW Player Boss castShadow proxy */}
      <group ref={bossProxyRef} position={[0, floorY + 0.02, WOW_PLAYER_BASE_Z]}>
        <mesh position={[0, 0.30, 0]} castShadow material={shadowOnlyMat}>
          <cylinderGeometry args={[0.36, 0.44, 0.52, 8]} />
        </mesh>
        <mesh position={[0, 1.16, -0.32]} castShadow material={shadowOnlyMat}>
          <boxGeometry args={[0.82, 1.18, 0.20]} />
        </mesh>
        <group ref={bodyProxyRef} position={WOW_PLAYER_PIVOTS.BODY}>
          <mesh position={[0, 0.42, 0.12]} castShadow material={shadowOnlyMat}>
            <sphereGeometry args={[0.42, 8, 7]} />
          </mesh>
          <mesh position={[0, 0.04, 0.36]} castShadow material={shadowOnlyMat}>
            <boxGeometry args={[0.58, 0.28, 0.55]} />
          </mesh>
          <group ref={headProxyRef} position={[0, WOW_PLAYER_PIVOTS.HEAD[1] - WOW_PLAYER_PIVOTS.BODY[1], WOW_PLAYER_PIVOTS.HEAD[2] - WOW_PLAYER_PIVOTS.BODY[2]]}>
            <mesh position={[0, 0.18, 0.02]} castShadow material={shadowOnlyMat}>
              <sphereGeometry args={[0.23, 8, 6]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* 3 Spinning RGB Fan Blades mounted on the front face of the PC Tower! */}
      {[-0.24, 0.04, 0.30].map((fy, idx) => (
        <group
          key={`pc-fan-${idx}`}
          ref={(el) => { fanRefs.current[idx] = el }}
          position={[
            PC_TOWER_POS[0] + 0.32 * sinP,
            PC_TOWER_POS[1] + fy,
            PC_TOWER_POS[2] + 0.32 * cosP,
          ]}
          rotation={[0, pcYaw, 0]}
          renderOrder={5}
        >
          <mesh>
            <boxGeometry args={[0.17, 0.024, 0.012]} />
            <meshBasicMaterial color={idx === 1 ? '#ff36e4' : '#36f4ff'} transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI * 0.5]}>
            <boxGeometry args={[0.17, 0.024, 0.012]} />
            <meshBasicMaterial color={idx === 1 ? '#36f4ff' : '#4dff64'} transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Dynamic Monitor, RGB Side Lamp & Open-Window Sunlight Point Lights */}
      <pointLight ref={monitorLightRef} position={[MONITOR_POS[0], MONITOR_POS[1] + 0.1, MONITOR_POS[2] + 0.65]} color="#32d8ff" intensity={1.35} distance={6.5} decay={2} />
      <pointLight ref={sideLightLRef} position={SIDE_LIGHT_POSITIONS[0]} color="#28ecff" intensity={0.78} distance={4.4} decay={2} />
      <pointLight ref={sideLightRRef} position={SIDE_LIGHT_POSITIONS[1]} color="#ff32dc" intensity={0.78} distance={4.4} decay={2} />
      <pointLight ref={sunLightLRef} position={[WINDOW_POSITIONS[0][0], WINDOW_POSITIONS[0][1] + 0.15, WINDOW_POSITIONS[0][2] + 0.75]} color="#ffe6a0" intensity={0} distance={9.5} decay={1.6} />
      <pointLight ref={sunLightRRef} position={[WINDOW_POSITIONS[1][0], WINDOW_POSITIONS[1][1] + 0.15, WINDOW_POSITIONS[1][2] + 0.75]} color="#ffe6a0" intensity={0} distance={9.5} decay={1.6} />

      {/* Sunlight Weather Effect: True 3D Volumetric Diagonal Godray Light Shafts + Sunlit Floor Pools + Sparkling Dust Motes! */}
      {sunbeamSpecs.map((sp, beamIdx) => (
        <mesh
          key={`sunbeam-${beamIdx}`}
          ref={(el) => { sunbeamRefs.current[beamIdx] = el }}
          geometry={sunbeamGeos[beamIdx]}
          material={sunbeamMats[beamIdx]}
          position={sp.pos}
          quaternion={sp.quat}
          visible={false}
          renderOrder={12}
        />
      ))}
      {WINDOW_POSITIONS.map((wp, wIdx) => (
        <mesh
          key={`sunpool-${wIdx}`}
          ref={(el) => { sunPoolRefs.current[wIdx] = el }}
          geometry={sunPoolGeo}
          material={sunPoolMats[wIdx]}
          position={[wp[0] * 0.62, basementFloorHeight(0, 0) + 0.115, -0.35]}
          rotation={[-Math.PI / 2, 0, wIdx === 0 ? -0.18 : 0.18]}
          visible={false}
          renderOrder={8}
        />
      ))}
      <instancedMesh
        ref={dustInstRef}
        args={[dustGeo, dustMat, DUST_MOTE_COUNT]}
        visible={false}
        frustumCulled={false}
        renderOrder={13}
      />

      {/* Attack 1 (`keyboard_smash`): 18 Tumbling 3D RGB Keycaps + Jagged Floor Impact Cracks + 8 Raised 3D Crack Shards + Sparks */}
      <instancedMesh
        ref={keycapInstRef}
        args={[keycapGeo, keycapMat, KEYCAP_COUNT]}
        visible={false}
        frustumCulled={false}
        renderOrder={10}
      />
      <mesh
        ref={impactCrackRef}
        geometry={impactCrackGeo}
        material={impactCrackMat}
        position={[0, floorY + 0.122, WOW_PLAYER_BASE_Z + 0.92]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={9}
      />
      {crackShardMats.map((mat, idx) => (
        <mesh
          key={`cshard-${idx}`}
          ref={(el) => { crackShardRefs.current[idx] = el }}
          geometry={crackShardGeo}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}
      {impactSparkMats.map((mat, idx) => (
        <sprite key={`kspark-${idx}`} ref={(el) => { impactSparkRefs.current[idx] = el }} material={mat} visible={false} renderOrder={11} />
      ))}

      {/* Attack 2 (`energy_spill`): 6 Swept Energy Cans + Smooth Multi-Lobed Radioactive Puddle (ZERO Stripes) + 18 Rising 3D Bubbles */}
      {flyingCanSeeds.map((_, idx) => (
        <mesh key={`fcan-${idx}`} ref={(el) => { flyingCanRefs.current[idx] = el }} geometry={canGeo} material={canMat} visible={false} renderOrder={10} />
      ))}
      <mesh
        ref={toxicPuddleRef}
        geometry={puddleGeo}
        material={toxicPuddleMat}
        position={[0, basementFloorHeight(0, 1.85) + 0.125, 1.85]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={9}
      />
      {fizzSeeds.map((_, idx) => (
        <mesh key={`fizz-${idx}`} ref={(el) => { fizzRefs.current[idx] = el }} geometry={fizzGeo} material={fizzMat} visible={false} renderOrder={10} />
      ))}

      {/* Attack 3 (`mic_rage`): 6 Layered Organic Jagged Soundwave Shock-Arcs + 6 Pixel Lightning Arcs + Mic Rage Flare */}
      {sonicArcMats.map((mat, idx) => (
        <mesh key={`sonic-arc-${idx}`} ref={(el) => { sonicArcRefs.current[idx] = el }} geometry={sonicArcGeos[idx]} material={mat} visible={false} renderOrder={10} />
      ))}
      {micBoltMats.map((mat, idx) => (
        <mesh key={`mic-bolt-${idx}`} ref={(el) => { micBoltRefs.current[idx] = el }} geometry={micBoltGeos[idx]} material={mat} visible={false} renderOrder={11} />
      ))}
      <sprite ref={micFlareRef} material={micFlareMat} visible={false} renderOrder={11} />

      {/* Attack 4 (`hot_pocket` / Mikropizzat): 2 Unmistakable 3D Triangular Pepperoni Pizza Slices + Steam Trails & Sizzling Embers */}
      {[0, 1].map((idx) => (
        <group key={`pizza-proj-${idx}`}>
          <group ref={(el) => { pizzaRefs.current[idx] = el }} visible={false} renderOrder={10}>
            {/* Melted yellow-gold triangular cheese wedge */}
            <mesh geometry={pizzaTriGeo} material={pizzaCheeseMat} />
            {/* Thin crimson marinara sauce under-layer peeking subtly along edges */}
            <mesh geometry={pizzaTriGeo} material={pizzaSauceMat} position={[0, -0.014, 0]} scale={[1.03, 0.65, 1.03]} />
            {/* Thick golden-brown rounded pizza crust along the back edge */}
            <mesh position={[0, 0.012, -0.215]} rotation={[0, 0, Math.PI / 2]} material={pizzaCrustMat}>
              <cylinderGeometry args={[0.048, 0.048, 0.46, 10]} />
            </mesh>
            <mesh position={[-0.23, 0.012, -0.215]} material={pizzaCrustMat}>
              <sphereGeometry args={[0.048, 8, 8]} />
            </mesh>
            <mesh position={[0.23, 0.012, -0.215]} material={pizzaCrustMat}>
              <sphereGeometry args={[0.048, 8, 8]} />
            </mesh>
            {/* 5 bright crimson circular pepperoni slices sitting flush on top of the melted cheese! */}
            <mesh position={[0.0, 0.036, 0.15]} material={pepperoniMat}>
              <cylinderGeometry args={[0.042, 0.042, 0.016, 12]} />
            </mesh>
            <mesh position={[-0.075, 0.036, 0.02]} material={pepperoniMat}>
              <cylinderGeometry args={[0.044, 0.044, 0.016, 12]} />
            </mesh>
            <mesh position={[0.072, 0.036, 0.00]} material={pepperoniMat}>
              <cylinderGeometry args={[0.042, 0.042, 0.016, 12]} />
            </mesh>
            <mesh position={[-0.095, 0.036, -0.105]} material={pepperoniMat}>
              <cylinderGeometry args={[0.045, 0.045, 0.016, 12]} />
            </mesh>
            <mesh position={[0.088, 0.036, -0.112]} material={pepperoniMat}>
              <cylinderGeometry args={[0.044, 0.044, 0.016, 12]} />
            </mesh>
            {/* Tiny green herb/oregano flecks on the cheese */}
            <mesh position={[0.015, 0.038, 0.065]} material={herbMat}>
              <boxGeometry args={[0.022, 0.008, 0.022]} />
            </mesh>
            <mesh position={[-0.012, 0.038, -0.078]} material={herbMat}>
              <boxGeometry args={[0.024, 0.008, 0.020]} />
            </mesh>
          </group>
          <sprite ref={(el) => { pizzaFlameRefs.current[idx] = el }} material={pizzaFlameMats[idx]} visible={false} renderOrder={11} />
        </group>
      ))}
      {pizzaTrailMats.map((mat, idx) => (
        <sprite key={`ptrail-${idx}`} ref={(el) => { pizzaTrailRefs.current[idx] = el }} material={mat} visible={false} renderOrder={11} />
      ))}
      {pizzaBurstSpriteMats.map((mat, idx) => (
        <sprite key={`pfire-${idx}`} ref={(el) => { pizzaBurstSpriteRefs.current[idx] = el }} material={mat} visible={false} renderOrder={11} />
      ))}

      {/* Death BSOD Electric Spark Bursts */}
      {bsodSparkMats.map((mat, idx) => (
        <sprite key={`bsod-sp-${idx}`} ref={(el) => { bsodSparkRefs.current[idx] = el }} material={mat} visible={false} renderOrder={11} />
      ))}

      {/* Ground raindrop splashes (backward compatibility when rain=true) */}
      {rainSeeds.map((seed, idx) => (
        <mesh
          key={`wrain-${idx}`}
          ref={(el) => { rainDropRefs.current[idx] = el }}
          geometry={splashDropGeo}
          material={rainDropMats[idx]}
          position={[seed.x, seed.y, seed.z]}
          visible={false}
          renderOrder={8}
        />
      ))}
    </group>
  )
}
