// Muumipappa's Reward "Chest" IS Muumipappa's Iconic Glossy Black Top Hat (Taikurin hattu)!
// - At deathAge = 0.35s, MuumipappaArena hides Muumipappa's splat HAT and this 3D top hat launches
//   seamlessly off his head ([0, meadowFloorHeight(0, -1.68) + 1.55, -1.68]) in a dramatic tumbling flip arc!
// - At 2.15s, it flips UPSIDE-DOWN (hollow brim opening facing UP toward the sky) and bounces cleanly onto
//   the open meadow path at (0, -1.16) — well behind the AARREARKKU floor gauge at z = -0.34 — kicking up
//   a cozy dust puff & wildflowers while casting a crisp top-hat shadow!
// - From 2.45s -> 3.65s, the upside-down hat swells like a magical Taikurin hattu, lighting up with a deep
//   velvety dark-violet/gold inner portal, a radiant golden magical light column, swirling golden stardust,
//   and sparkling wildflowers erupting straight UP out of the hollow rim right as loot & coins fly out at 3.85s!

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  DoubleSide,
  LatheGeometry,
  MathUtils,
  NormalBlending,
  SpriteMaterial,
  Vector2,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type PointLight,
  type Sprite,
} from 'three'
import { meadowFloorHeight, MUUMIPAPPA_BASE_Z } from './muumipappaSceneData'

export const muumipappaChestTiming = {
  launch: 0.35,
  land: 2.15,
  openStart: 2.45,
  openEnd: 3.65,
} as const

const chestX = 0.0
const chestZ = -1.16
export const muumipappaChestPos: [number, number, number] = [chestX, meadowFloorHeight(chestX, chestZ) + 0.02, chestZ]
export const muumipappaLootOrigin: [number, number, number] = [chestX, muumipappaChestPos[1] + 0.58, chestZ]

const HAT_LAUNCH_POS: [number, number, number] = [0, meadowFloorHeight(0, MUUMIPAPPA_BASE_Z) + 1.55, MUUMIPAPPA_BASE_Z]
const HAT_BASE_OFFSET = 0.302 // Local Y of the flat crown top cap (bottom surface once flipped upside-down!)
const HAT_START_SCALE = 0.94
const HAT_LANDED_SCALE = 1.06

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeMeadowDustTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62)
  g.addColorStop(0, 'rgba(244, 236, 214, 0.90)')
  g.addColorStop(0.5, 'rgba(198, 186, 152, 0.48)')
  g.addColorStop(1, 'rgba(145, 138, 110, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeWildflowerTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  ctx.save()
  ctx.translate(32, 32)
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5)
    ctx.fillStyle = '#f2c8ff'
    ctx.beginPath()
    ctx.ellipse(0, -14, 7, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffe066'
  ctx.beginPath()
  ctx.arc(0, 0, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeHatPortalTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0.0, 'rgba(255, 248, 200, 1.0)')
  g.addColorStop(0.32, 'rgba(255, 198, 72, 0.96)')
  g.addColorStop(0.62, 'rgba(138, 62, 182, 0.92)')
  g.addColorStop(0.86, 'rgba(42, 16, 72, 0.98)')
  g.addColorStop(1.0, 'rgba(16, 8, 28, 1.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeLightBeamTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 256, 0, 0)
  g.addColorStop(0.0, 'rgba(255, 244, 186, 0.0)')
  g.addColorStop(0.08, 'rgba(255, 232, 148, 0.92)')
  g.addColorStop(0.36, 'rgba(255, 196, 84, 0.56)')
  g.addColorStop(0.72, 'rgba(248, 178, 96, 0.18)')
  g.addColorStop(1.0, 'rgba(255, 224, 140, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 256)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function makeStardustTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  ctx.save()
  ctx.translate(32, 32)
  // Soft warm sparkle halo
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 28)
  halo.addColorStop(0, 'rgba(255, 252, 228, 1.0)')
  halo.addColorStop(0.35, 'rgba(255, 214, 102, 0.85)')
  halo.addColorStop(1, 'rgba(255, 168, 42, 0.0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, 28, 0, Math.PI * 2)
  ctx.fill()
  // Crisp 4-point star glint
  ctx.fillStyle = 'rgba(255, 255, 244, 0.98)'
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.beginPath()
    ctx.ellipse(0, 0, 3.2, 22, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildCurvedHatBrimGeo() {
  // Smooth curved Moominpappa top-hat brim profile (local upright space, y ≈ -0.27)
  const pts = [
    new Vector2(0.278, -0.286),
    new Vector2(0.355, -0.288),
    new Vector2(0.435, -0.279),
    new Vector2(0.492, -0.262),
    new Vector2(0.502, -0.249),
    new Vector2(0.488, -0.238),
    new Vector2(0.425, -0.254),
    new Vector2(0.348, -0.261),
    new Vector2(0.280, -0.261),
    new Vector2(0.278, -0.286),
  ]
  return new LatheGeometry(pts, 40)
}

const DUST_PUFFS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 + (i % 2) * 0.2
  return {
    angle,
    dist: 0.44 + (i % 3) * 0.22,
    rise: 0.34 + (i % 4) * 0.13,
    scale: 0.52 + (i % 3) * 0.18,
    spin: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.3),
  }
})

const GROUND_FLOWERS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 + 0.31
  return {
    angle,
    dist: 0.48 + (i % 4) * 0.20,
    rise: 0.54 + (i % 3) * 0.20,
    scale: 0.17 + (i % 3) * 0.05,
    spin: (i % 2 === 0 ? 1 : -1) * (3.0 + (i % 3) * 1.0),
  }
})

const STARDUST_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  angle0: (i / 18) * Math.PI * 2,
  phase: (i * 0.173) % 1.0,
  speed: 0.55 + (i % 4) * 0.14,
  swirlRate: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 0.8),
  radStart: 0.05 + (i % 3) * 0.06,
  radSpread: 0.24 + (i % 4) * 0.08,
  height: 1.35 + (i % 3) * 0.32,
  scale: 0.14 + (i % 4) * 0.045,
}))

const MAGIC_HAT_FLOWERS = Array.from({ length: 12 }, (_, i) => ({
  angle: (i / 12) * Math.PI * 2 + (i % 3) * 0.22,
  delay: (i % 6) * 0.13,
  spread: 0.34 + (i % 4) * 0.16,
  peakH: 1.05 + (i % 3) * 0.36,
  scale: 0.18 + (i % 3) * 0.055,
  spin: (i % 2 === 0 ? 1 : -1) * (3.6 + (i % 3) * 1.2),
}))

export function MuumipappaTreasureDrop({ startedAt, reducedMotion }: { startedAt: number; reducedMotion: boolean }) {
  const hatGroup = useRef<Group>(null)
  const portalMat = useRef<MeshStandardMaterial>(null)
  const rimGlowMat = useRef<MeshBasicMaterial>(null)
  const beamOuter = useRef<Mesh>(null)
  const beamOuterMat = useRef<MeshBasicMaterial>(null)
  const beamCore = useRef<Mesh>(null)
  const beamCoreMat = useRef<MeshBasicMaterial>(null)
  const hatLight = useRef<PointLight>(null)
  const shine = useRef<MeshBasicMaterial>(null)
  const dustRing = useRef<Mesh>(null)
  const dustMat = useRef<MeshBasicMaterial>(null)
  const puffRefs = useRef<(Sprite | null)[]>([])
  const groundFlowerRefs = useRef<(Sprite | null)[]>([])
  const stardustRefs = useRef<(Sprite | null)[]>([])
  const magicFlowerRefs = useRef<(Sprite | null)[]>([])

  const brimGeo = useMemo(() => buildCurvedHatBrimGeo(), [])
  const puffTex = useMemo(() => makeMeadowDustTexture(), [])
  const flowerTex = useMemo(() => makeWildflowerTexture(), [])
  const portalTex = useMemo(() => makeHatPortalTexture(), [])
  const beamTex = useMemo(() => makeLightBeamTexture(), [])
  const stardustTex = useMemo(() => makeStardustTexture(), [])

  const puffMats = useMemo(
    () =>
      DUST_PUFFS.map(
        (_, i) =>
          new SpriteMaterial({
            map: puffTex,
            color: i % 2 === 0 ? '#ebe4ce' : '#d2cab2',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [puffTex],
  )
  const groundFlowerMats = useMemo(
    () =>
      GROUND_FLOWERS.map(
        (_, i) =>
          new SpriteMaterial({
            map: flowerTex,
            color: i % 2 === 0 ? '#d8a6ff' : '#ffb8d6',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [flowerTex],
  )
  const stardustMats = useMemo(
    () =>
      STARDUST_SEEDS.map(
        (_, i) =>
          new SpriteMaterial({
            map: stardustTex,
            color: i % 3 === 0 ? '#fff6cc' : i % 3 === 1 ? '#ffd866' : '#f2c2ff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [stardustTex],
  )
  const magicFlowerMats = useMemo(
    () =>
      MAGIC_HAT_FLOWERS.map(
        (_, i) =>
          new SpriteMaterial({
            map: flowerTex,
            color: i % 3 === 0 ? '#e4b8ff' : i % 3 === 1 ? '#ffbedd' : '#ffe688',
            transparent: true,
            opacity: 0,
            blending: NormalBlending,
            depthWrite: false,
          }),
      ),
    [flowerTex],
  )

  useEffect(() => () => {
    brimGeo.dispose()
    puffTex.dispose()
    flowerTex.dispose()
    portalTex.dispose()
    beamTex.dispose()
    stardustTex.dispose()
    for (const m of puffMats) m.dispose()
    for (const m of groundFlowerMats) m.dispose()
    for (const m of stardustMats) m.dispose()
    for (const m of magicFlowerMats) m.dispose()
  }, [brimGeo, puffTex, flowerTex, portalTex, beamTex, stardustTex, puffMats, groundFlowerMats, stardustMats, magicFlowerMats])

  useFrame(() => {
    if (!hatGroup.current) return
    const age = (performance.now() - startedAt) / 1000
    const visible = reducedMotion || age >= muumipappaChestTiming.launch
    hatGroup.current.visible = visible
    if (!visible) {
      if (beamOuter.current) beamOuter.current.visible = false
      if (beamCore.current) beamCore.current.visible = false
      if (hatLight.current) hatLight.current.intensity = 0
      if (dustRing.current) dustRing.current.visible = false
      for (let i = 0; i < DUST_PUFFS.length; i++) {
        const sp = puffRefs.current[i]
        if (sp) sp.visible = false
        puffMats[i].opacity = 0
      }
      for (let i = 0; i < GROUND_FLOWERS.length; i++) {
        const fl = groundFlowerRefs.current[i]
        if (fl) fl.visible = false
        groundFlowerMats[i].opacity = 0
      }
      for (let i = 0; i < STARDUST_SEEDS.length; i++) {
        const st = stardustRefs.current[i]
        if (st) st.visible = false
        stardustMats[i].opacity = 0
      }
      for (let i = 0; i < MAGIC_HAT_FLOWERS.length; i++) {
        const mf = magicFlowerRefs.current[i]
        if (mf) mf.visible = false
        magicFlowerMats[i].opacity = 0
      }
      return
    }

    let openU = 0
    if (reducedMotion) {
      const s = HAT_LANDED_SCALE * 1.07
      hatGroup.current.position.set(muumipappaChestPos[0], muumipappaChestPos[1] + HAT_BASE_OFFSET * s, muumipappaChestPos[2])
      hatGroup.current.rotation.set(Math.PI, 0, 0)
      hatGroup.current.scale.set(s, s, s)
      openU = 1
    } else if (age < muumipappaChestTiming.land) {
      // Dramatic tumbling flip arc soaring off Muumipappa's head -> flipping UPSIDE-DOWN onto the meadow path!
      const u = MathUtils.clamp(
        (age - muumipappaChestTiming.launch) / (muumipappaChestTiming.land - muumipappaChestTiming.launch),
        0,
        1,
      )
      const easeHoriz = u * u * (3 - 2 * u)
      const curScale = MathUtils.lerp(HAT_START_SCALE, HAT_LANDED_SCALE, easeHoriz)
      const landedCenterY = muumipappaChestPos[1] + HAT_BASE_OFFSET * curScale

      const arcY = Math.sin(u * Math.PI) * 1.92
      const x = MathUtils.lerp(HAT_LAUNCH_POS[0], muumipappaChestPos[0], easeHoriz) + Math.sin(u * Math.PI) * 0.14
      const z = MathUtils.lerp(HAT_LAUNCH_POS[2], muumipappaChestPos[2], easeHoriz)
      const y = MathUtils.lerp(HAT_LAUNCH_POS[1], landedCenterY, u * 0.65 + easeHoriz * 0.35) + arcY

      // 1.5 forward flips (3*PI ≡ PI mod 2*PI) -> lands cleanly UPSIDE-DOWN with hollow opening facing sky!
      const flipProgress = 1 - Math.pow(1 - u, 1.35)
      const rx = flipProgress * Math.PI * 3
      const ry = easeHoriz * Math.PI * 2
      const rz = Math.sin(u * Math.PI) * 0.30

      hatGroup.current.position.set(x, y, z)
      hatGroup.current.rotation.set(rx, ry, rz)
      hatGroup.current.scale.set(curScale, curScale, curScale)
    } else {
      // Landed upside-down on the meadow path: elastic bounce, then swells magically like Taikurin hattu!
      const settleAge = age - muumipappaChestTiming.land
      const bounce =
        settleAge > 0 && settleAge < 0.60
          ? Math.abs(Math.sin(settleAge * 13.5)) * Math.exp(-settleAge * 6.8) * 0.16
          : 0
      const wobbleZ =
        settleAge > 0 && settleAge < 0.75
          ? Math.sin(settleAge * 16.5) * Math.exp(-settleAge * 6.2) * 0.11
          : 0

      openU = smoothstep(muumipappaChestTiming.openStart, muumipappaChestTiming.openEnd, age)
      const magicPulse = openU > 0.01 ? Math.sin((age - muumipappaChestTiming.openStart) * 5.2) * 0.032 * openU : 0
      const scaleXZ = HAT_LANDED_SCALE * (1 + openU * 0.09 + magicPulse)
      const scaleY = HAT_LANDED_SCALE * (1 + openU * 0.06 - magicPulse * 0.45)

      const groundedCenterY = muumipappaChestPos[1] + HAT_BASE_OFFSET * scaleY
      hatGroup.current.position.set(muumipappaChestPos[0], groundedCenterY + bounce, muumipappaChestPos[2])
      hatGroup.current.rotation.set(Math.PI, 0, wobbleZ)
      hatGroup.current.scale.set(scaleXZ, scaleY, scaleXZ)
    }

    // Velvety dark-violet -> radiant gold inner portal awakening inside the upturned hat!
    if (portalMat.current) {
      portalMat.current.emissiveIntensity = 0.25 + openU * 1.95
    }
    if (rimGlowMat.current) {
      rimGlowMat.current.opacity = 0.12 + openU * 0.78
    }

    // Radiant golden magical light column shooting straight UP out of the hollow upturned hat rim!
    const showBeam = openU > 0.02
    if (beamOuter.current && beamOuterMat.current) {
      beamOuter.current.visible = showBeam
      if (showBeam) {
        const pulse = reducedMotion ? 1 : 0.92 + Math.sin(age * 6.4) * 0.08
        const hScale = 0.35 + openU * 0.95
        beamOuter.current.scale.set(0.75 + openU * 0.35, hScale, 0.75 + openU * 0.35)
        beamOuter.current.rotation.y = reducedMotion ? 0 : age * 0.65
        beamOuterMat.current.opacity = openU * 0.44 * pulse
      }
    }
    if (beamCore.current && beamCoreMat.current) {
      beamCore.current.visible = showBeam
      if (showBeam) {
        const pulse = reducedMotion ? 1 : 0.90 + Math.sin(age * 8.5 + 1.1) * 0.10
        const hScale = 0.30 + openU * 1.05
        beamCore.current.scale.set(0.65 + openU * 0.35, hScale, 0.65 + openU * 0.35)
        beamCore.current.rotation.y = reducedMotion ? 0 : -age * 1.1
        beamCoreMat.current.opacity = openU * 0.52 * pulse
      }
    }
    if (hatLight.current) {
      hatLight.current.intensity = openU * (reducedMotion ? 1.8 : 2.1 + Math.sin(age * 7.2) * 0.35)
    }

    // Swirling golden stardust particles rising steadily out of the upturned hat mouth!
    const rimY = muumipappaChestPos[1] + 0.56
    for (let i = 0; i < STARDUST_SEEDS.length; i++) {
      const st = stardustRefs.current[i]
      if (!st) continue
      if (reducedMotion || openU <= 0.03) {
        st.visible = false
        stardustMats[i].opacity = 0
        continue
      }
      const sd = STARDUST_SEEDS[i]
      const cycle = ((age - muumipappaChestTiming.openStart) * sd.speed + sd.phase) % 1.0
      const u = cycle < 0 ? cycle + 1 : cycle
      st.visible = true
      const a = sd.angle0 + age * sd.swirlRate
      const r = sd.radStart + Math.pow(u, 0.85) * sd.radSpread
      st.position.set(
        muumipappaChestPos[0] + Math.cos(a) * r,
        rimY + u * sd.height,
        muumipappaChestPos[2] + Math.sin(a) * r,
      )
      const sc = sd.scale * (0.65 + Math.sin(u * Math.PI) * 0.85)
      st.scale.set(sc, sc, 1)
      stardustMats[i].opacity = Math.sin(u * Math.PI) * openU * 0.94
      stardustMats[i].rotation = age * 2.4 + i
    }

    // Sparkling wildflowers erupting straight UP out of the hollow hat rim as magic peaks (2.45s -> 5.0s)!
    const magicAge = age - muumipappaChestTiming.openStart
    for (let i = 0; i < MAGIC_HAT_FLOWERS.length; i++) {
      const mf = magicFlowerRefs.current[i]
      if (!mf) continue
      const f = MAGIC_HAT_FLOWERS[i]
      const fu = (magicAge - f.delay) / 1.85
      if (reducedMotion || fu <= 0 || fu >= 1) {
        mf.visible = false
        magicFlowerMats[i].opacity = 0
        continue
      }
      mf.visible = true
      const easeOut = 1 - Math.pow(1 - fu, 2.0)
      const r = 0.06 + easeOut * f.spread
      mf.position.set(
        muumipappaChestPos[0] + Math.cos(f.angle) * r + Math.sin(fu * 6.0 + i) * 0.06,
        rimY + Math.sin(fu * Math.PI * 0.88) * f.peakH,
        muumipappaChestPos[2] + Math.sin(f.angle) * r,
      )
      const sc = f.scale * (0.6 + Math.sin(fu * Math.PI) * 0.75)
      mf.scale.set(sc, sc, 1)
      magicFlowerMats[i].opacity = Math.sin(fu * Math.PI) * 0.95
      magicFlowerMats[i].rotation = fu * f.spin
    }

    // Landing impact ring + cozy dust puffs + wildflowers kicking up when the upside-down hat hits the meadow!
    const landAge = age - muumipappaChestTiming.land
    const showImpact = !reducedMotion && landAge >= 0 && landAge < 1.85
    if (dustRing.current && dustMat.current) {
      dustRing.current.visible = showImpact && landAge < 1.35
      if (dustRing.current.visible) {
        const u = MathUtils.clamp(landAge / 1.35, 0, 1)
        const s = 0.46 + u * 1.65
        dustRing.current.scale.set(s, s, 1)
        dustMat.current.opacity = (1 - u) * 0.56
      }
    }
    for (let i = 0; i < DUST_PUFFS.length; i++) {
      const sp = puffRefs.current[i]
      if (!sp) continue
      if (!showImpact || landAge >= 1.55) {
        sp.visible = false
        puffMats[i].opacity = 0
        continue
      }
      const p = DUST_PUFFS[i]
      const u = MathUtils.clamp(landAge / 1.55, 0, 1)
      const easeOut = 1 - Math.pow(1 - u, 2.2)
      sp.visible = true
      const r = 0.26 + easeOut * p.dist
      sp.position.set(
        muumipappaChestPos[0] + Math.cos(p.angle) * r,
        muumipappaChestPos[1] + 0.11 + Math.sin(u * Math.PI * 0.85) * p.rise,
        muumipappaChestPos[2] + Math.sin(p.angle) * r * 0.85,
      )
      const sc = p.scale * (0.45 + easeOut * 1.05)
      sp.scale.set(sc, sc * 0.82, 1)
      puffMats[i].opacity = Math.sin(u * Math.PI) * 0.62
      puffMats[i].rotation = u * p.spin
    }
    for (let i = 0; i < GROUND_FLOWERS.length; i++) {
      const fl = groundFlowerRefs.current[i]
      if (!fl) continue
      if (!showImpact) {
        fl.visible = false
        groundFlowerMats[i].opacity = 0
        continue
      }
      const f = GROUND_FLOWERS[i]
      const u = MathUtils.clamp(landAge / 1.85, 0, 1)
      const easeOut = 1 - Math.pow(1 - u, 1.9)
      fl.visible = true
      const r = 0.22 + easeOut * f.dist
      fl.position.set(
        muumipappaChestPos[0] + Math.cos(f.angle) * r + Math.sin(u * 5.0 + i) * 0.08,
        muumipappaChestPos[1] + 0.15 + Math.sin(u * Math.PI) * f.rise,
        muumipappaChestPos[2] + Math.sin(f.angle) * r * 0.85,
      )
      const sc = f.scale * (0.7 + Math.sin(u * Math.PI) * 0.6)
      fl.scale.set(sc, sc, 1)
      groundFlowerMats[i].opacity = Math.sin(u * Math.PI) * 0.90
      groundFlowerMats[i].rotation = u * f.spin
    }

    if (shine.current) {
      const auraU = reducedMotion
        ? 1
        : smoothstep(muumipappaChestTiming.land - 0.05, muumipappaChestTiming.openStart + 0.35, age)
      shine.current.opacity = auraU * (0.48 + openU * 0.28)
    }
  })

  return (
    <group>
      {/* Muumipappa's Iconic Glossy Black Top Hat with Crimson Satin Band (built upright in local space, flips upside-down on landing!) */}
      <group
        ref={hatGroup}
        name="Muumipapan silinterihattu"
        position={HAT_LAUNCH_POS}
        visible={false}
        renderOrder={9}
      >
        {/* Tall slightly-flared matte-satin black cylinder crown (open-ended so the inside is genuinely hollow!) */}
        <mesh position-y={0.01}>
          <cylinderGeometry args={[0.335, 0.285, 0.56, 36, 1, true]} />
          <meshStandardMaterial color="#14151e" roughness={0.28} metalness={0.24} />
        </mesh>

        {/* Flat crown top cap (becomes the flush resting base when flipped upside-down!) + sleek rim bevel */}
        <mesh position-y={0.29} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.335, 36]} />
          <meshStandardMaterial color="#11121a" roughness={0.34} metalness={0.20} side={DoubleSide} />
        </mesh>
        <mesh position-y={0.288} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.333, 0.014, 12, 36]} />
          <meshStandardMaterial color="#1a1c28" roughness={0.25} metalness={0.28} />
        </mesh>

        {/* Wide sculpted curved black brim */}
        <mesh geometry={brimGeo}>
          <meshStandardMaterial color="#13141d" roughness={0.28} metalness={0.24} side={DoubleSide} />
        </mesh>

        {/* Vivid crimson satin ribbon band around the base of the crown + subtle front bow fold */}
        <mesh position-y={-0.202}>
          <cylinderGeometry args={[0.304, 0.292, 0.126, 36, 1, true]} />
          <meshStandardMaterial
            color="#b81622"
            emissive="#4a070d"
            emissiveIntensity={0.42}
            roughness={0.24}
            metalness={0.18}
          />
        </mesh>
        <mesh position={[0, -0.202, 0.299]} rotation-z={0.08}>
          <boxGeometry args={[0.105, 0.118, 0.022]} />
          <meshStandardMaterial
            color="#cc1b28"
            emissive="#580810"
            emissiveIntensity={0.45}
            roughness={0.22}
            metalness={0.20}
          />
        </mesh>

        {/* Deep velvety dark-violet hollow interior liner */}
        <mesh position-y={0.01}>
          <cylinderGeometry args={[0.326, 0.278, 0.55, 32, 1, true]} />
          <meshStandardMaterial
            color="#1b0c30"
            emissive="#3b1668"
            emissiveIntensity={0.55}
            roughness={0.86}
            side={BackSide}
          />
        </mesh>

        {/* Glowing velvety dark-violet & gold magical inner opening (faces -Y upright -> straight UP +Y when upside-down!) */}
        <mesh position-y={-0.16} rotation-x={Math.PI / 2}>
          <circleGeometry args={[0.282, 32]} />
          <meshStandardMaterial
            ref={portalMat}
            map={portalTex}
            color="#fff2d0"
            emissive="#ffbb42"
            emissiveMap={portalTex}
            emissiveIntensity={0.25}
            roughness={0.35}
          />
        </mesh>
        {/* Subtle shimmering golden inner rim lip right at the hollow upturned mouth */}
        <mesh position-y={-0.262} rotation-x={Math.PI / 2}>
          <ringGeometry args={[0.245, 0.290, 36]} />
          <meshBasicMaterial
            ref={rimGlowMat}
            color="#ffd978"
            transparent
            opacity={0.12}
            blending={AdditiveBlending}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Invisible shadow-casting proxy (crown cylinder + wide brim disc) so the hat casts a crisp shadow on the meadow! */}
        <mesh position-y={0.01} castShadow>
          <cylinderGeometry args={[0.335, 0.285, 0.56, 12]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh position-y={-0.265} castShadow>
          <cylinderGeometry args={[0.495, 0.495, 0.048, 14]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>

      {/* Radiant golden magical light column erupting straight UP out of the hollow upturned hat rim! */}
      <mesh
        ref={beamOuter}
        visible={false}
        position={[muumipappaChestPos[0], muumipappaChestPos[1] + 1.48, muumipappaChestPos[2]]}
        renderOrder={10}
      >
        <cylinderGeometry args={[0.56, 0.27, 2.05, 24, 1, true]} />
        <meshBasicMaterial
          ref={beamOuterMat}
          map={beamTex}
          color="#ffd468"
          transparent
          opacity={0}
          blending={AdditiveBlending}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={beamCore}
        visible={false}
        position={[muumipappaChestPos[0], muumipappaChestPos[1] + 1.38, muumipappaChestPos[2]]}
        renderOrder={10}
      >
        <cylinderGeometry args={[0.30, 0.16, 1.85, 20, 1, true]} />
        <meshBasicMaterial
          ref={beamCoreMat}
          map={beamTex}
          color="#fff4c4"
          transparent
          opacity={0}
          blending={AdditiveBlending}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={hatLight}
        position={[muumipappaChestPos[0], muumipappaChestPos[1] + 0.85, muumipappaChestPos[2]]}
        color="#ffcf5c"
        intensity={0}
        distance={3.6}
        decay={2}
      />

      {/* Warm golden meadow aura ring flush on the path around the upside-down top hat */}
      <mesh
        position={[muumipappaChestPos[0], muumipappaChestPos[1] + 0.025, muumipappaChestPos[2]]}
        rotation-x={-Math.PI / 2}
        renderOrder={8}
      >
        <ringGeometry args={[0.48, 0.525, 36]} />
        <meshBasicMaterial ref={shine} color="#f5d27a" transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Meadow garden dust impact ring when the upside-down hat lands on the path */}
      <mesh
        ref={dustRing}
        visible={false}
        position={[muumipappaChestPos[0], muumipappaChestPos[1] + 0.03, muumipappaChestPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={8}
      >
        <ringGeometry args={[0.36, 0.78, 36]} />
        <meshBasicMaterial ref={dustMat} color="#ded4b4" transparent opacity={0} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* Cozy garden dust puffs & fluttering wildflowers bursting on landing */}
      {puffMats.map((mat, idx) => (
        <sprite
          key={`muumi-hat-dust-${idx}`}
          ref={(el) => { puffRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={10}
        />
      ))}
      {groundFlowerMats.map((mat, idx) => (
        <sprite
          key={`muumi-hat-gflower-${idx}`}
          ref={(el) => { groundFlowerRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={11}
        />
      ))}

      {/* Swirling golden stardust & sparkling wildflowers erupting straight UP out of the hollow hat rim! */}
      {stardustMats.map((mat, idx) => (
        <sprite
          key={`muumi-hat-stardust-${idx}`}
          ref={(el) => { stardustRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={12}
        />
      ))}
      {magicFlowerMats.map((mat, idx) => (
        <sprite
          key={`muumi-hat-mflower-${idx}`}
          ref={(el) => { magicFlowerRefs.current[idx] = el }}
          material={mat}
          visible={false}
          renderOrder={12}
        />
      ))}
    </group>
  )
}
