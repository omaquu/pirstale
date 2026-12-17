// Interactive Gaussian-splat Kourakone (Claw Machine) and Onnenpyörä (Wheel of Fortune) components.
// Shared by BOTH Kasino (3D hall) and OBS Overlay widgets.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCursor } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MathUtils, Matrix4, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { getDevRenderSettings, SHAPE_INDEX, type SplatShapeMode } from '../../overlay/devRenderSettings'
import { createJackpotCloudObjects } from '../../overlay/jackpot/jackpotSplatMaterial'
import { TAU } from '../../overlay/kitt/kittSurface'
import { WHEEL_SECTORS } from '../arcadeMachines.mjs'
import {
  CLAW_GROUPS, CLAW_PIVOTS, getClawMachineCloud,
  getWheelOfFortuneCloud, WHEEL_GROUPS, WHEEL_PIVOTS,
} from './arcadeSplatData'
import { HALL_LIGHTS } from './casinoHallSceneData'

export type ClawAttemptVisual = {
  id: string
  name?: string
  startedAt: number
  revealAt: number
  endsAt: number
  grabbed: boolean
  reward?: { kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'; packId?: string; label?: string; coins?: number } | null
  targetX: number
  targetZ: number
}

export type WheelSpinVisual = {
  id: string
  name?: string
  startedAt: number
  revealAt: number
  endsAt: number
  sectorIndex: number
  multiplier: number
  label: string
  shortLabel?: string
  jackpot?: boolean
  betCents: number
  payoutCents: number
}

const TMP_A = new Matrix4()
const TMP_B = new Matrix4()
const TMP_LIGHT = new Vector3()

function applyArcadeLook(
  objs: ReturnType<typeof createJackpotCloudObjects>,
  time: number,
  shape: SplatShapeMode,
  opts: { chase?: number; rainbow?: number; win?: number; sad?: number; sign?: number; standalone?: boolean } = {},
) {
  const cfg = getDevRenderSettings()
  const azimuth = cfg.lightAzimuth * Math.PI / 180
  const elevation = cfg.lightElevation * Math.PI / 180
  const spread = Math.cos(elevation)
  TMP_LIGHT.set(spread * Math.sin(azimuth), Math.max(0.3, Math.sin(elevation)), spread * Math.cos(azimuth)).normalize()
  const key = opts.standalone ? 1.25 : cfg.keyIntensity
  const ambient = opts.standalone ? 1.15 : cfg.ambientFill
  const rim = opts.standalone ? 1.15 : cfg.rimIntensity
  for (const part of [objs.table, objs.boss]) {
    const u = part.mat.uniforms
    u.uShapeMode.value = SHAPE_INDEX[shape] ?? 0
    u.uTime.value = time
    u.uSideLight.value = 1
    u.uKeyDir.value.copy(TMP_LIGHT)
    u.uLightLevels.value.set(key, ambient, rim)
    HALL_LIGHTS.forEach((light, i) => {
      u.uLocalPos.value[i].set(...light.position)
      u.uLocalColor.value[i].set(light.color).multiplyScalar(opts.standalone ? 1.05 : 1.15 * cfg.streetLights)
    })
    u.uLocalRange.value = HALL_LIGHTS.map(l => l.range)
    u.uBulbOn.value = 1
    u.uBulbChase.value = opts.chase ?? 6
    u.uBulbRainbow.value = opts.rainbow ?? 0
    u.uSignLevel.value = opts.sign ?? 1.15
    u.uWin.value = opts.win ?? 0
    u.uSad.value = opts.sad ?? 0
    u.uHitFlash.value = 0
    u.uReelGlow.value = 0
    u.uPulsePower.value = 0
  }
  const soft = objs.soft.mat.uniforms
  soft.uTime.value = time
  soft.uSideLight.value = 1
  soft.uBulbOn.value = 1
  soft.uSignLevel.value = opts.sign ?? 1.15
  soft.uSad.value = opts.sad ?? 0
}

/* ================================================================ KOURAKONE */

/** Celebratory 3D sparkle burst around the claw machine when a grab succeeds! */
function WinSparkBurst({ active }: { active: boolean }) {
  const group = useRef<Group>(null)
  const seeds = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    angle: (i / 18) * TAU,
    speed: 0.55 + (i % 5) * 0.16,
    height: 0.45 + (i % 4) * 0.25,
    color: i % 3 === 0 ? '#ffe46b' : i % 3 === 1 ? '#45f2ff' : '#ff6bc8',
  })), [])
  const age = useRef(0)

  useFrame((_, delta) => {
    if (!group.current) return
    if (active) age.current = Math.min(3.5, age.current + Math.min(delta, 0.05))
    else age.current = 0
    group.current.visible = active && age.current > 0
    if (!active) return
    const t = age.current
    group.current.children.forEach((child, i) => {
      const s = seeds[i]
      const loop = (t * 0.9 + i * 0.08) % 1.4
      const r = 0.16 + loop * s.speed * 1.15
      child.position.set(
        Math.cos(s.angle + t * 1.2) * r,
        1.68 + Math.sin(loop * Math.PI) * s.height,
        0.22 + Math.sin(s.angle + t * 1.2) * r * 0.5,
      )
      const sc = Math.max(0.01, Math.sin(Math.min(1, loop / 1.4) * Math.PI) * 1.1)
      child.scale.setScalar(sc)
    })
  })

  return (
    <group ref={group} visible={false}>
      {seeds.map((s, i) => (
        <mesh key={i}>
          <octahedronGeometry args={[0.048, 0]} />
          <meshBasicMaterial color={s.color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function createActionPlaqueTexture(label: string, accent: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 144
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 512, 144)
  grad.addColorStop(0, '#2c0d3d')
  grad.addColorStop(1, '#581548')
  ctx.fillStyle = grad
  ctx.strokeStyle = accent
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.roundRect(8, 8, 496, 128, 28)
  ctx.fill()
  ctx.stroke()
  ctx.font = '900 44px system-ui, sans-serif'
  ctx.fillStyle = '#fff5d4'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = accent
  ctx.shadowBlur = 14
  ctx.fillText(label, 256, 74)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function ArcadeActionButton3D({
  label,
  accent,
  position,
  rotation = [0, 0, 0],
  onPress,
}: {
  label: string
  accent: string
  position: [number, number, number]
  rotation?: [number, number, number]
  onPress?: () => void
}) {
  const [hovered, setHovered] = useState(false)
  useCursor(Boolean(onPress) && hovered)
  const tex = useMemo(() => createActionPlaqueTexture(label, accent), [label, accent])
  useEffect(() => () => tex.dispose(), [tex])
  if (!onPress) return null
  return (
    <mesh
      position={position}
      rotation={rotation}
      scale={hovered ? 1.07 : 1}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true) }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => { e.stopPropagation(); onPress() }}
    >
      <planeGeometry args={[0.92, 0.26]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  )
}

export function SplatClawMachine({
  attempt,
  shape = 'auto',
  standalone = false,
  clockOffsetMs = 0,
  onGrab,
}: {
  attempt?: ClawAttemptVisual | null
  shape?: SplatShapeMode
  standalone?: boolean
  /** Server-vs-local Date.now() offset in ms (nowServer - Date.now()). */
  clockOffsetMs?: number
  onGrab?: () => void
}) {
  const objs = useMemo(() => createJackpotCloudObjects(getClawMachineCloud()), [])
  useEffect(() => () => objs.dispose(), [objs])

  const winBurstRef = useRef(false)
  const smooth = useRef({ x: 0, z: 0, drop: 0 })

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const step = Math.min(delta, 0.05)
    objs.groupMats.forEach(m => m.identity())

    let targetX = Math.sin(t * 0.65) * 0.14
    let targetZ = Math.cos(t * 0.45) * 0.08
    let dropDist = 0
    let pinch = 1.0 // >1 open, <1 closed
    let showPrize = false
    let prizeX = 0
    let prizeY = 0
    let prizeZ = 0
    let win = 0
    let sad = 0
    let rainbow = 0
    let chase = 5

    if (attempt) {
      const now = Date.now() + clockOffsetMs
      const total = Math.max(1000, attempt.endsAt - attempt.startedAt)
      const p = MathUtils.clamp((now - attempt.startedAt) / total, 0, 1)
      chase = 12
      if (p < 0.2) {
        // 1) Move gantry to target spot
        const u = MathUtils.smoothstep(p, 0, 0.2)
        targetX = MathUtils.lerp(0, attempt.targetX, u)
        targetZ = MathUtils.lerp(0, attempt.targetZ, u)
        pinch = 1.18
      } else if (p < 0.4) {
        // 2) Drop claw down into prize pit
        const u = MathUtils.smoothstep(p, 0.2, 0.4)
        targetX = attempt.targetX
        targetZ = attempt.targetZ
        dropDist = u * 0.78
        pinch = 1.22
      } else if (p < 0.48) {
        // 3) Clamp jaws around prize
        const u = MathUtils.smoothstep(p, 0.4, 0.48)
        targetX = attempt.targetX
        targetZ = attempt.targetZ
        dropDist = 0.78
        pinch = MathUtils.lerp(1.22, 0.72, u)
        showPrize = true
        prizeX = targetX
        prizeY = -dropDist
        prizeZ = targetZ
      } else if (p < 0.72) {
        // 4) Lift back up! On miss (60%), prize slips halfway up and drops back!
        const u = MathUtils.smoothstep(p, 0.48, 0.72)
        targetX = attempt.targetX
        targetZ = attempt.targetZ
        dropDist = (1 - u) * 0.78
        pinch = attempt.grabbed ? 0.72 : (u > 0.45 ? MathUtils.lerp(0.72, 1.12, (u - 0.45) / 0.55) : 0.74)
        if (attempt.grabbed) {
          showPrize = true
          prizeX = targetX
          prizeY = -dropDist
          prizeZ = targetZ
          win = MathUtils.smoothstep(u, 0.4, 1)
        } else {
          // Slip out halfway up
          if (u < 0.46) {
            showPrize = true
            prizeX = targetX + Math.sin(u * 42) * 0.025
            prizeY = -dropDist
            prizeZ = targetZ
          } else {
            const fall = MathUtils.smoothstep(u, 0.46, 0.82)
            showPrize = fall < 0.98
            prizeX = targetX
            prizeY = MathUtils.lerp(-0.42, -0.82, fall * fall)
            prizeZ = targetZ
            sad = MathUtils.smoothstep(u, 0.48, 0.85)
          }
        }
      } else {
        // 5) Move to prize chute (front-left) on win, or return home on miss
        const u = MathUtils.smoothstep(p, 0.72, 0.94)
        if (attempt.grabbed) {
          targetX = MathUtils.lerp(attempt.targetX, -0.36, u)
          targetZ = MathUtils.lerp(attempt.targetZ, 0.28, u)
          dropDist = 0
          pinch = u > 0.78 ? 1.2 : 0.74
          showPrize = true
          prizeX = targetX
          prizeY = u > 0.78 ? -((u - 0.78) / 0.22) * 0.75 : 0
          prizeZ = targetZ
          win = 1
          rainbow = 1
          chase = 18
        } else {
          targetX = MathUtils.lerp(attempt.targetX, 0, u)
          targetZ = MathUtils.lerp(attempt.targetZ, 0, u)
          dropDist = 0
          pinch = 1.0
          sad = 1 - u * 0.5
        }
      }
    }

    smooth.current.x = MathUtils.damp(smooth.current.x, targetX, 12, step)
    smooth.current.z = MathUtils.damp(smooth.current.z, targetZ, 12, step)
    smooth.current.drop = MathUtils.damp(smooth.current.drop, dropDist, 14, step)
    const gx = smooth.current.x
    const gz = smooth.current.z
    const gd = smooth.current.drop

    // Gantry moves along X and Z
    objs.groupMats[CLAW_GROUPS.GANTRY].makeTranslation(gx, 0, gz)

    // Cable stretches from gantry down to claw head
    const cableLen = Math.max(0.15, (0.24 + gd) / 0.5)
    TMP_A.makeTranslation(gx, CLAW_PIVOTS.GANTRY_Y - 0.06, gz)
    TMP_B.makeScale(1, cableLen, 1)
    objs.groupMats[CLAW_GROUPS.CABLE].copy(TMP_A).multiply(TMP_B)
    TMP_A.makeTranslation(0, -(CLAW_PIVOTS.GANTRY_Y - 0.06), 0)
    objs.groupMats[CLAW_GROUPS.CABLE].multiply(TMP_A)

    // Claw head translates with (gx, -gd, gz) and pinches around CLAW_HOME_Y
    TMP_A.makeTranslation(gx, CLAW_PIVOTS.CLAW_HOME_Y - gd, gz)
    TMP_B.makeScale(pinch, 1, pinch)
    objs.groupMats[CLAW_GROUPS.CLAW_HEAD].copy(TMP_A).multiply(TMP_B)
    TMP_A.makeTranslation(0, -CLAW_PIVOTS.CLAW_HOME_Y, 0)
    objs.groupMats[CLAW_GROUPS.CLAW_HEAD].multiply(TMP_A)

    // Prize orb
    if (showPrize) {
      objs.groupMats[CLAW_GROUPS.PRIZE].makeTranslation(prizeX, prizeY, prizeZ)
    } else {
      objs.groupMats[CLAW_GROUPS.PRIZE].makeScale(0.0001, 0.0001, 0.0001)
    }

    winBurstRef.current = win > 0.5
    applyArcadeLook(objs, t, shape, { chase, rainbow, win, sad, standalone })
  })

  return (
    <group>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
      <WinSparkBurst active={Boolean(attempt?.grabbed && (Date.now() + clockOffsetMs) >= attempt.revealAt)} />
      {!standalone && onGrab && (
        <ArcadeActionButton3D label="🦾 NOSTA TÄSTÄ!" accent="#45ebff" position={[0.16, 0.72, 0.78]} rotation={[-0.22, 0, 0]} onPress={onGrab} />
      )}
    </group>
  )
}

/* =============================================================== ONNENPYÖRÄ */

function createWheelFaceTexture(): CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.47
  const count = WHEEL_SECTORS.length
  const arc = TAU / count

  ctx.clearRect(0, 0, size, size)
  // Draw high-contrast sector labels & outer accents (semi-transparent body so Gaussian splats shine right through!)
  for (let i = 0; i < count; i++) {
    const sec = WHEEL_SECTORS[i]
    // Canvas angle 0 is 3 o'clock; -PI/2 is 12 o'clock; clockwise = positive angle in Canvas 2D!
    // Wait: Three.js PlaneGeometry +Y is Canvas -Y, and positive Z rotation rotates counterclockwise in Three.js!
    // In arcadeSplatData.ts, sector i is at mathAngle = PI/2 - i * arc (clockwise from 12 o'clock).
    // On Canvas, 12 o'clock is -PI/2, and clockwise is +i * arc!
    const mid = -Math.PI / 2 + i * arc
    const a0 = mid - arc * 0.5
    const a1 = mid + arc * 0.5

    // Subtle colored rim border on each slice
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, r, a0, a1)
    ctx.closePath()
    ctx.fillStyle = sec.jackpot ? `${sec.color}aa` : `${sec.color}55`
    ctx.fill()
    ctx.strokeStyle = sec.jackpot ? '#ffe87c' : '#d8b25a99'
    ctx.lineWidth = sec.jackpot ? 6 : 3
    ctx.stroke()

    // Crisp radial text
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(mid + Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (sec.jackpot) {
      ctx.font = '900 44px "Cinzel", Georgia, serif'
      ctx.fillStyle = '#fff3b8'
      ctx.shadowColor = sec.accent
      ctx.shadowBlur = 18
      ctx.fillText(sec.label, 0, -r * 0.72)
      ctx.font = '800 22px system-ui, sans-serif'
      ctx.fillStyle = sec.accent
      ctx.fillText('★ JÄTTI ★', 0, -r * 0.52)
    } else if (sec.multiplier === 1) {
      ctx.font = '900 42px "Cinzel", Georgia, serif'
      ctx.fillStyle = '#fff0bc'
      ctx.shadowColor = sec.accent
      ctx.shadowBlur = 10
      ctx.fillText('1×', 0, -r * 0.72)
      ctx.font = '800 20px system-ui, sans-serif'
      ctx.fillStyle = sec.accent
      ctx.fillText('OMAT', 0, -r * 0.53)
    } else if (sec.multiplier > 1) {
      ctx.font = '900 46px "Cinzel", Georgia, serif'
      ctx.fillStyle = '#f6fff9'
      ctx.shadowColor = sec.accent
      ctx.shadowBlur = 12
      ctx.fillText(sec.label, 0, -r * 0.68)
    } else {
      ctx.font = '800 32px system-ui, sans-serif'
      ctx.fillStyle = '#d48aa6'
      ctx.shadowColor = '#000000'
      ctx.shadowBlur = 8
      ctx.fillText('0×', 0, -r * 0.70)
    }
    ctx.restore()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function SplatWheelOfFortune({
  spin,
  shape = 'auto',
  standalone = false,
  clockOffsetMs = 0,
  onSpin,
}: {
  spin?: WheelSpinVisual | null
  shape?: SplatShapeMode
  standalone?: boolean
  clockOffsetMs?: number
  onSpin?: () => void
}) {
  const [wheelHover, setWheelHover] = useState(false)
  useCursor(Boolean(onSpin) && wheelHover)
  const objs = useMemo(() => createJackpotCloudObjects(getWheelOfFortuneCloud()), [])
  useEffect(() => () => objs.dispose(), [objs])

  const labelTex = useMemo(() => createWheelFaceTexture(), [])
  useEffect(() => () => labelTex.dispose(), [labelTex])

  const faceMesh = useRef<Mesh>(null)
  const angleRef = useRef(0)
  const lastSpinId = useRef<string | null>(null)
  const startAngleRef = useRef(0)
  const targetAngleRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const step = Math.min(delta, 0.05)
    objs.groupMats.forEach(m => m.identity())

    const sectorArc = TAU / WHEEL_SECTORS.length
    let rotZ = angleRef.current
    let angularSpeed = 0.22
    let win = 0
    let sad = 0
    let rainbow = 0
    let chase = 5

    if (spin) {
      const now = Date.now() + clockOffsetMs
      if (lastSpinId.current !== spin.id) {
        lastSpinId.current = spin.id
        // Normalize starting angle and pick target so sector `spin.sectorIndex` lands at 12 o'clock!
        // Sector i sits at clockwise angle `i * sectorArc` from 12 o'clock; rotating the wheel
        // COUNTERCLOCKWISE (+Z) by `+i * sectorArc` moves sector i right up to 12 o'clock!
        const currentMod = ((angleRef.current % TAU) + TAU) % TAU
        const desiredMod = (spin.sectorIndex * sectorArc) % TAU
        const deltaToTarget = ((desiredMod - currentMod) + TAU) % TAU
        const extraTurns = (5 + (spin.sectorIndex % 3)) * TAU
        startAngleRef.current = angleRef.current
        targetAngleRef.current = angleRef.current + extraTurns + deltaToTarget
      }
      const spinDur = Math.max(1200, spin.revealAt - spin.startedAt)
      const u = MathUtils.clamp((now - spin.startedAt) / spinDur, 0, 1)
      // Smooth quintic ease-out (fast spin -> dramatic suspenseful slowdown!)
      const ease = 1 - Math.pow(1 - u, 4.2)
      const prev = rotZ
      rotZ = MathUtils.lerp(startAngleRef.current, targetAngleRef.current, ease)
      angularSpeed = Math.abs(rotZ - prev) / Math.max(0.008, step)
      chase = u < 1 ? 16 : 9
      if (u >= 0.995) {
        if (spin.multiplier > 0) {
          win = 1
          rainbow = spin.jackpot ? 1 : 0.6
          chase = spin.jackpot ? 24 : 14
        } else {
          sad = 0.85
          chase = 2
        }
      }
    } else {
      // Gentle idle showcase rotation
      rotZ += step * 0.24
    }

    angleRef.current = rotZ
    const [cx, cy, cz] = WHEEL_PIVOTS.CENTER

    // Rotate Gaussian-splat wheel rotor around WHEEL_PIVOTS.CENTER
    TMP_A.makeTranslation(cx, cy, cz)
    TMP_B.makeRotationZ(rotZ)
    objs.groupMats[WHEEL_GROUPS.ROTOR].copy(TMP_A).multiply(TMP_B)
    TMP_A.makeTranslation(-cx, -cy, -cz)
    objs.groupMats[WHEEL_GROUPS.ROTOR].multiply(TMP_A)

    // Keep crisp label overlay mesh in exact sync with the Gaussian-splat rotor
    if (faceMesh.current) {
      faceMesh.current.rotation.z = rotZ
    }

    // Peg-tick pointer deflection at WHEEL_PIVOTS.POINTER
    const pegPhase = (((rotZ + sectorArc * 0.5) % sectorArc) + sectorArc) % sectorArc / sectorArc
    const kick = pegPhase < 0.24 ? Math.sin((pegPhase / 0.24) * Math.PI) * Math.min(0.48, 0.14 + angularSpeed * 0.045) : 0
    const [px, py, pz] = WHEEL_PIVOTS.POINTER
    TMP_A.makeTranslation(px, py, pz)
    TMP_B.makeRotationZ(-kick)
    objs.groupMats[WHEEL_GROUPS.POINTER].copy(TMP_A).multiply(TMP_B)
    TMP_A.makeTranslation(-px, -py, -pz)
    objs.groupMats[WHEEL_GROUPS.POINTER].multiply(TMP_A)

    applyArcadeLook(objs, t, shape, { chase, rainbow, win, sad, standalone })
  })

  const [cx, cy, cz] = WHEEL_PIVOTS.CENTER
  const faceDiameter = WHEEL_PIVOTS.RADIUS * 1.98
  const showBurst = Boolean(spin && spin.multiplier > 0 && (Date.now() + clockOffsetMs) >= spin.revealAt)

  return (
    <group>
      <primitive object={objs.table.mesh} />
      <primitive object={objs.boss.mesh} />
      <primitive object={objs.soft.mesh} />
      <mesh
        ref={faceMesh}
        position={[cx, cy, cz + 0.055]}
        onPointerOver={onSpin ? (e) => { e.stopPropagation(); setWheelHover(true) } : undefined}
        onPointerOut={onSpin ? () => setWheelHover(false) : undefined}
        onClick={onSpin ? (e) => { e.stopPropagation(); onSpin() } : undefined}
      >
        <planeGeometry args={[faceDiameter, faceDiameter]} />
        <meshBasicMaterial map={labelTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <WinSparkBurst active={showBurst} />
      {!standalone && onSpin && (
        <ArcadeActionButton3D label="🎡 PYÖRÄYTÄ TÄSTÄ!" accent="#ffd95e" position={[0, 0.52, 0.42]} rotation={[-0.18, 0, 0]} onPress={onSpin} />
      )}
    </group>
  )
}
