// Onnenpotti surprise raid arena: a casino table with a giant slot machine as
// the "boss". Every hero strikes it once, the lever drops and one spin decides
// the shared prize. All timings come from src/cards/jackpotRaid.mjs.
import { Html, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial,
  Object3D, PointLight, RepeatWrapping, SRGBColorSpace, Texture,
} from 'three'
import { JACKPOT_BASE_Z, JACKPOT_MACHINE_SCALE, jackpotSymbols, jackpotTiming, type JackpotPrize, type JackpotSymbol } from '../../cards/jackpotRaid.mjs'
import { SlotCabinet } from '../../player/CasinoStage'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { getDevRenderSettings } from '../devRenderSettings'
import { seaRadii } from '../ikiTurso/SeaFloatMotion'

export type JackpotShow = {
  /** performance.now() time of the surprise reveal. */
  introAt?: number
  /** performance.now() time the lever drops. */
  spinAt?: number
  symbols?: JackpotSymbol[]
  prize?: JackpotPrize
}

const art = `${import.meta.env.BASE_URL}cards/market/`
const [TABLE_RX, TABLE_RZ] = seaRadii
const MACHINE_SCALE = JACKPOT_MACHINE_SCALE
const symbolKeys = Object.keys(jackpotSymbols) as JackpotSymbol[]
const idleSymbols: JackpotSymbol[] = ['lemon', 'grape', 'cherry']
const VISIBLE_SYMBOLS = 1.45

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const cue = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b)
const easeOutBack = (u: number) => {
  const c = 1.9
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2
}
const easeInOutCubic = (u: number) => (u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Timeline phase helpers shared by every part of the arena. */
function timing(show: JackpotShow, now: number) {
  const introAge = show.introAt === undefined ? Infinity : (now - show.introAt) / 1000
  const spinAge = show.spinAt === undefined ? -Infinity : (now - show.spinAt) / 1000
  const resultAge = show.spinAt === undefined ? -Infinity : spinAge - jackpotTiming.resultAfterSpinMs / 1000
  const won = show.prize !== undefined && show.prize !== 'loss'
  return { introAge, spinAge, resultAge, won, lost: show.prize === 'loss' }
}

function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function useDisposable<T extends { dispose: () => void }>(make: () => T) {
  const value = useMemo(make, [])
  useEffect(() => () => value.dispose(), [value])
  return value
}

/* ------------------------------------------------------------------ table */

function feltTexture() {
  return canvasTexture(1024, 1024, (ctx) => {
    const g = ctx.createRadialGradient(512, 512, 60, 512, 512, 520)
    g.addColorStop(0, '#9a1638')
    g.addColorStop(.62, '#6b0c27')
    g.addColorStop(1, '#3a0516')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1024, 1024)
    ctx.globalAlpha = .09
    ctx.strokeStyle = '#ffd58a'
    ctx.lineWidth = 2
    for (let i = -1024; i < 2048; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 1024, 1024); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(i, 1024); ctx.lineTo(i + 1024, 0); ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#e8b75a'
    for (const [r, w] of [[492, 6], [470, 2], [300, 3]] as const) {
      ctx.lineWidth = w
      ctx.beginPath(); ctx.arc(512, 512, r, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.font = 'bold 34px Georgia, serif'
    ctx.fillStyle = 'rgba(255, 214, 140, .55)'
    ctx.textAlign = 'center'
    const label = '★ ONNENPOTTI ★ PIRSTALE CASINO ★ ONNENPOTTI ★ PIRSTALE CASINO '
    for (let i = 0; i < label.length; i++) {
      const a = Math.PI * .1 + (i / label.length) * Math.PI * .8
      ctx.save()
      ctx.translate(512 - Math.cos(a) * 382, 512 - Math.sin(a) * 382)
      ctx.rotate(a - Math.PI / 2)
      ctx.fillText(label[i], 0, 0)
      ctx.restore()
    }
  })
}

function NeonPillar({ x, z, color }: { x: number; z: number; color: string }) {
  const glow = useRef<MeshBasicMaterial>(null)
  const light = useRef<PointLight>(null)
  useFrame(() => {
    const t = performance.now() / 1000
    const pulse = .78 + Math.sin(t * 3.1 + x) * .22
    if (glow.current) glow.current.color.set(color).multiplyScalar(1.6 * pulse)
    if (light.current) light.current.intensity = 5.5 * pulse * getDevRenderSettings().streetLights
  })
  return <group position={[x, 0, z]}>
    <mesh position={[0, .08, 0]}><cylinderGeometry args={[.2, .24, .16, 20]} /><meshStandardMaterial color="#2b1830" metalness={.4} roughness={.5} /></mesh>
    <mesh position={[0, .95, 0]}><cylinderGeometry args={[.05, .05, 1.7, 12]} />
      <meshBasicMaterial ref={glow} color={color} toneMapped={false} /></mesh>
    <mesh position={[0, 1.85, 0]}><sphereGeometry args={[.11, 16, 12]} />
      <meshBasicMaterial color="#fff2c8" toneMapped={false} /></mesh>
    <pointLight ref={light} position={[0, 1.2, 0]} color={color} distance={4.2} decay={1.4} />
  </group>
}

function ChipStack({ position, colors }: { position: [number, number, number]; colors: string[] }) {
  return <group position={position}>
    {colors.map((color, i) => <mesh key={i} position={[(rand(i + position[0]) - .5) * .02, .018 + i * .034, 0]}>
      <cylinderGeometry args={[.1, .1, .03, 20]} /><meshStandardMaterial color={color} roughness={.45} />
    </mesh>)}
  </group>
}

function CasinoTable() {
  const felt = useDisposable(feltTexture)
  return <>
    <ambientLight intensity={.55} color="#ffd9e8" />
    <directionalLight position={[-3, 6, 5]} intensity={1.6} color="#fff0d8" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[TABLE_RX, TABLE_RZ, 1]} position={[0, .004, 0]} receiveShadow>
      <circleGeometry args={[1, 96]} />
      <meshStandardMaterial map={felt} roughness={.92} />
    </mesh>
    <group scale={[TABLE_RX, 1, TABLE_RZ]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, .012, 0]}>
        <torusGeometry args={[1.005, .012, 8, 128]} />
        <meshStandardMaterial color="#d9a441" metalness={.75} roughness={.28} />
      </mesh>
      <mesh position={[0, -.24, 0]}>
        <cylinderGeometry args={[1.02, .96, .5, 96, 1, true]} />
        <meshStandardMaterial color="#2a0f1d" roughness={.6} side={DoubleSide} />
      </mesh>
    </group>
    <NeonPillar x={-3.05} z={-1.35} color="#ff3fa4" />
    <NeonPillar x={3.05} z={-1.35} color="#38e8ff" />
    <ChipStack position={[-1.9, 0, -2.75]} colors={['#e23b3b', '#e23b3b', '#f4f1e8', '#2b6be0', '#e23b3b', '#111']} />
    <ChipStack position={[-1.62, 0, -2.95]} colors={['#2fae5a', '#2fae5a', '#f4f1e8', '#2fae5a']} />
    <ChipStack position={[1.85, 0, -2.8]} colors={['#111', '#d9a441', '#111', '#d9a441', '#111', '#d9a441', '#111']} />
    <ChipStack position={[2.12, 0, -2.6]} colors={['#7a3cff', '#f4f1e8', '#7a3cff']} />
  </>
}

/* ---------------------------------------------------------------- machine */

function reelStripTexture() {
  const cell = 160
  return canvasTexture(cell, cell * symbolKeys.length, (ctx) => {
    symbolKeys.forEach((key, i) => {
      const y = i * cell
      const g = ctx.createLinearGradient(0, y, 0, y + cell)
      g.addColorStop(0, '#fff6e2')
      g.addColorStop(.5, '#ffffff')
      g.addColorStop(1, '#f3e3c4')
      ctx.fillStyle = g
      ctx.fillRect(0, y, cell, cell)
      ctx.fillStyle = '#d8b46a'
      ctx.fillRect(0, y, cell, 3)
      ctx.font = '92px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(jackpotSymbols[key].icon, cell / 2, y + cell / 2 + 6)
    })
  })
}

function shadeTexture() {
  return canvasTexture(8, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, 'rgba(10,4,20,.92)')
    g.addColorStop(.26, 'rgba(10,4,20,0)')
    g.addColorStop(.74, 'rgba(10,4,20,0)')
    g.addColorStop(1, 'rgba(10,4,20,.92)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 8, 128)
  })
}

/** Continuous reel position in symbol units at the current moment. */
function reelPosition(reel: number, show: JackpotShow, now: number) {
  const start = symbolKeys.indexOf(idleSymbols[reel])
  const { introAge, spinAge } = timing(show, now)
  let p = start
  // A playful attract spin right after the reveal.
  if (introAge > 3.1 && introAge < 4.9) p += 14 * easeInOutCubic(clamp01((introAge - 3.1 - reel * .14) / 1.4))
  if (show.spinAt === undefined || !show.symbols) return p
  const stop = jackpotTiming.reelStopsMs[reel] / 1000
  const target = symbolKeys.indexOf(show.symbols[reel])
  const delta = (((target - start) % symbolKeys.length) + symbolKeys.length) % symbolKeys.length
  const travel = symbolKeys.length * Math.round(stop * 13 / symbolKeys.length) + delta
  if (spinAge < 0) return p
  // Wind-up, long blur, then an elastic snap onto the payline.
  const u = clamp01(spinAge / stop)
  p = start - .25 * Math.sin(Math.min(1, spinAge / .25) * Math.PI) * (spinAge < .25 ? 1 : 0) + travel * easeInOutCubic(u)
  if (spinAge > stop) {
    const after = spinAge - stop
    p += Math.sin(after * 22) * .16 * Math.exp(-after * 9)
  }
  return p
}

function SlotReels({ show }: { show: JackpotShow }) {
  const strip = useDisposable(reelStripTexture)
  const shade = useDisposable(shadeTexture)
  const maps = useMemo(() => [0, 1, 2].map(() => {
    const map = strip.clone()
    map.wrapT = RepeatWrapping
    map.repeat.set(1, VISIBLE_SYMBOLS / symbolKeys.length)
    map.needsUpdate = true
    return map
  }), [strip])
  useEffect(() => () => maps.forEach((map: Texture) => map.dispose()), [maps])
  const payline = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    const now = performance.now()
    maps.forEach((map, reel) => {
      const p = reelPosition(reel, show, now)
      map.offset.y = 1 - (p + .5 + VISIBLE_SYMBOLS / 2) / symbolKeys.length
    })
    const { resultAge, won, lost } = timing(show, now)
    if (payline.current) {
      const flash = won && resultAge > 0 ? .5 + .5 * Math.sin(resultAge * 18) : lost && resultAge > 0 ? .15 : .55
      payline.current.color.set(won && resultAge > 0 ? '#ffe36a' : '#ff4f86').multiplyScalar(1 + flash)
    }
  })
  return <group position={[0, 1.36, .6]}>
    {maps.map((map, reel) => <group key={reel} position={[(reel - 1) * .345, 0, 0]}>
      <mesh><planeGeometry args={[.32, .4]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
      <mesh position={[0, 0, .002]}><planeGeometry args={[.32, .4]} /><meshBasicMaterial map={shade} transparent depthWrite={false} /></mesh>
    </group>)}
    <mesh position={[0, 0, .004]}><planeGeometry args={[1.06, .012]} />
      <meshBasicMaterial ref={payline} color="#ff4f86" toneMapped={false} /></mesh>
  </group>
}

function marqueePoints() {
  const points: [number, number, number][] = []
  for (let i = 0; i < 11; i++) points.push([-.83, .32 + i * .17, .5])
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI
    points.push([Math.cos(a) * .83, 2.22 + Math.sin(a) * .42, .5])
  }
  for (let i = 10; i >= 0; i--) points.push([.83, .32 + i * .17, .5])
  return points
}

function MarqueeBulbs({ show, hitAt }: { show: JackpotShow; hitAt: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const points = useMemo(marqueePoints, [])
  const color = useMemo(() => new Color(), [])
  const dummy = useMemo(() => new Object3D(), [])
  useEffect(() => {
    if (!mesh.current) return
    points.forEach((p, i) => {
      dummy.position.set(...p)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
      mesh.current!.setColorAt(i, color.set('#222'))
    })
    mesh.current.instanceMatrix.needsUpdate = true
  }, [points, dummy, color])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const now = performance.now()
    const t = now / 1000
    const { introAge, spinAge, resultAge, won, lost } = timing(show, now)
    const hitFlash = now - hitAt < 170
    const n = points.length
    for (let i = 0; i < n; i++) {
      const lit = introAge < 2.7 ? 0 : introAge < 3.6 ? Number(i / n < (introAge - 2.7) / .9) : 1
      const chaseSpeed = spinAge > 0 && resultAge < 0 ? 26 : 9
      const on = Math.floor(t * chaseSpeed + i) % 3 === 0
      if (hitFlash) color.set('#ffffff')
      else if (won && resultAge > 0) color.setHSL(show.prize === 'hero' ? (t * 1.6 + i / n) % 1 : .12, 1, Math.sin(t * 20 + i) > 0 ? .62 : .35)
      else if (lost && resultAge > 0) {
        const mid = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2)
        const alive = resultAge < .25 + (1 - mid) * 1.3
        const flicker = !alive && rand(i + Math.floor(t * 6)) > .985
        color.set(alive ? '#ffb347' : flicker ? '#8a7350' : '#1c1a22')
      } else color.set(lit ? on ? '#ffe36a' : i % 2 ? '#ff4fa3' : '#ffa53a' : '#221c26')
      m.setColorAt(i, color)
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, points.length]}>
    <sphereGeometry args={[.038, 10, 8]} />
    <meshBasicMaterial toneMapped={false} />
  </instancedMesh>
}

function signTexture() {
  return canvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = '#1a0a24'
    ctx.beginPath(); ctx.roundRect(8, 8, 1008, 240, 60); ctx.fill()
    ctx.lineWidth = 10
    ctx.strokeStyle = '#ff4fa3'
    ctx.stroke()
    ctx.font = 'bold 132px Georgia, "Times New Roman", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = '#ffcf4a'
    ctx.shadowBlur = 26
    ctx.fillStyle = '#ffe9a8'
    ctx.fillText('ONNENPOTTI', 512, 136)
  })
}

function NeonSign({ show }: { show: JackpotShow }) {
  const map = useDisposable(signTexture)
  const material = useRef<MeshBasicMaterial>(null)
  const group = useRef<Group>(null)
  useFrame(() => {
    const now = performance.now()
    const t = now / 1000
    const { introAge, resultAge, won, lost } = timing(show, now)
    let level = introAge < 2.9 ? 0.08 : introAge < 3.3 ? (rand(Math.floor(t * 30)) > .5 ? 1 : .1) : 1
    if (won && resultAge > 0) level = 1.2 + .5 * Math.sin(t * 16)
    if (lost && resultAge > .4) level = resultAge < 1.6 ? (rand(Math.floor(t * 22)) > .55 ? .7 : .08) : .16
    material.current?.color.setScalar(level * 1.25)
    if (group.current) group.current.rotation.z = lost && resultAge > 1.4 ? -.13 * cue(resultAge, 1.4, 1.9) : 0
  })
  return <group ref={group} position={[0, 2.92, .46]}>
    <mesh><planeGeometry args={[1.62, .405]} />
      <meshBasicMaterial ref={material} map={map} transparent toneMapped={false} /></mesh>
  </group>
}

function Lever({ show }: { show: JackpotShow }) {
  const arm = useRef<Group>(null)
  useFrame(() => {
    if (!arm.current) return
    const { spinAge } = timing(show, performance.now())
    const pull = spinAge > -.42 && spinAge < .9
      ? spinAge < 0 ? cue(spinAge, -.42, -.02) : 1 - easeOutBack(clamp01(spinAge / .9)) * 1
      : 0
    arm.current.rotation.x = pull * 1.05
  })
  return <group position={[.86, 1.12, .08]}>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.07, .07, .12, 16]} />
      <meshStandardMaterial color="#c99a4b" metalness={.7} roughness={.3} /></mesh>
    <group ref={arm} position={[.06, 0, 0]}>
      <mesh position={[0, .3, 0]}><cylinderGeometry args={[.026, .03, .6, 12]} />
        <meshStandardMaterial color="#e0c27a" metalness={.8} roughness={.25} /></mesh>
      <mesh position={[0, .64, 0]}><sphereGeometry args={[.09, 20, 14]} />
        <meshStandardMaterial color="#d61f4f" emissive="#8a0c2a" emissiveIntensity={.6} roughness={.3} /></mesh>
    </group>
  </group>
}

function TearDrop({ show }: { show: JackpotShow }) {
  const drop = useRef<Mesh>(null)
  useFrame(() => {
    if (!drop.current) return
    const { resultAge, lost } = timing(show, performance.now())
    const u = (resultAge - 1.2) / 1.6
    drop.current.visible = lost && u > 0 && u < 1
    drop.current.position.y = 1.16 - u * .62
    drop.current.scale.set(.7 + u * .3, 1 + u * .4, .7)
  })
  return <mesh ref={drop} position={[-.24, 1.16, .63]} visible={false}>
    <sphereGeometry args={[.045, 14, 10]} />
    <meshStandardMaterial color="#7cc8ff" emissive="#2b7fd0" emissiveIntensity={.9} roughness={.1} metalness={.1} transparent opacity={.9} />
  </mesh>
}

function Machine({ show, hitAt, reducedMotion }: { show: JackpotShow; hitAt: number; reducedMotion: boolean }) {
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const mood = useRef<PointLight>(null)
  useFrame(() => {
    const now = performance.now()
    const t = now / 1000
    const { introAge, resultAge, won, lost } = timing(show, now)
    if (root.current) {
      const rise = reducedMotion ? 1 : easeOutBack(clamp01((introAge - .9) / 1.7))
      root.current.position.y = (1 - Math.min(1, rise)) * -3.4 + (rise > 1 ? (rise - 1) * .6 : 0)
      root.current.rotation.y = reducedMotion ? 0 : (1 - cue(introAge, .9, 2.6)) * Math.PI * 2.5
      root.current.visible = introAge > .85
    }
    if (body.current) {
      const hitAge = (now - hitAt) / 1000
      const wobble = hitAge >= 0 && hitAge < .45 && !reducedMotion ? Math.sin(hitAge * 42) * .045 * (1 - hitAge / .45) : 0
      const squash = hitAge >= 0 && hitAge < .3 ? 1 - .05 * Math.sin(hitAge / .3 * Math.PI) : 1
      const slump = lost ? cue(resultAge, .9, 2.2) : 0
      const hop = won && resultAge > 0 && resultAge < 2 && !reducedMotion ? Math.abs(Math.sin(resultAge * 9)) * .08 * (1 - resultAge / 2) : 0
      const idle = reducedMotion ? 0 : Math.sin(t * 1.7) * .006
      body.current.rotation.set(-.12 * slump, 0, wobble + .05 * slump)
      body.current.position.y = hop + idle - .07 * slump
      body.current.scale.set(1 + (1 - squash) * .6, squash - .03 * slump, 1)
    }
    if (mood.current) {
      const target = won && resultAge > 0 ? new Color('#ffcf4a') : lost && resultAge > .6 ? new Color('#4c78c8') : new Color('#ff6fb8')
      mood.current.color.lerp(target, .06)
      mood.current.intensity = (won && resultAge > 0 ? 9 + 3 * Math.sin(t * 14) : lost && resultAge > .6 ? 2.5 : 5) * getDevRenderSettings().streetLights
    }
  })
  return <group position={[0, 0, JACKPOT_BASE_Z]} scale={MACHINE_SCALE}>
    <ambientLight intensity={.75} color="#ffe6f2" />
    <directionalLight position={[2, 4, 6]} intensity={1.5} color="#fff3dd" />
    <pointLight ref={mood} position={[0, 1.6, 1.4]} distance={5} decay={1.2} color="#ff6fb8" />
    <group ref={root}>
      <group ref={body}>
        <Suspense fallback={<RoundedBox args={[1.34, 2.2, .83]} radius={.12} position={[0, 1.15, -.03]}>
          <meshStandardMaterial color="#5a2a78" /></RoundedBox>}>
          <SlotCabinet art={art} />
        </Suspense>
        <SlotReels show={show} />
        <MarqueeBulbs show={show} hitAt={hitAt} />
        <NeonSign show={show} />
        <Lever show={show} />
        <TearDrop show={show} />
        <RoundedBox args={[.7, .1, .26]} radius={.04} position={[0, .38, .62]}>
          <meshStandardMaterial color="#c99a4b" metalness={.75} roughness={.28} />
        </RoundedBox>
      </group>
    </group>
  </group>
}

/* --------------------------------------------------------------- effects */

const TRAY_WORLD: [number, number, number] = [0, .45 * MACHINE_SCALE, JACKPOT_BASE_Z + .66 * MACHINE_SCALE]

function CoinFountain({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const count = 72
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const { resultAge, won } = timing(show, performance.now())
    const amount = show.prize === 'gold' ? count : show.prize === 'hero' ? count : 36
    const active = won && resultAge > 0 && resultAge < 4.6 && !reducedMotion
    m.visible = active
    if (!active) return
    for (let i = 0; i < count; i++) {
      const age = resultAge - i * .028
      if (i >= amount || age < 0 || age > 2.6) {
        dummy.scale.setScalar(0)
      } else {
        const a = rand(i) * Math.PI * 2
        const speed = 1.1 + rand(i + 9) * 1.7
        const vy = 3.2 + rand(i + 4) * 2.4
        let y = TRAY_WORLD[1] + vy * age - 4.9 * age * age
        const floor = .05
        if (y < floor) y = floor
        dummy.position.set(TRAY_WORLD[0] + Math.cos(a) * speed * age, y, TRAY_WORLD[2] + .4 * age + Math.sin(a) * speed * age * .7)
        dummy.rotation.set(age * 11 + i, age * 7, 0)
        dummy.scale.setScalar(1 - cue(age, 2.1, 2.6))
      }
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
    <cylinderGeometry args={[.065, .065, .016, 18]} />
    <meshStandardMaterial color="#ffc93c" emissive="#a86a00" emissiveIntensity={.8} metalness={.85} roughness={.25} />
  </instancedMesh>
}

const confettiColors = ['#ff4fa3', '#ffe36a', '#38e8ff', '#7cff6b', '#b27cff', '#ff8a3c']

function Confetti({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const count = 220
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const c = new Color()
    for (let i = 0; i < count; i++) m.setColorAt(i, c.set(confettiColors[i % confettiColors.length]))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const { introAge, resultAge, won } = timing(show, performance.now())
    // Reveal burst, then a bigger burst on a winning spin.
    const burstAge = won && resultAge > 0 ? resultAge : introAge - 2.75
    const amount = won && resultAge > 0 ? show.prize === 'hero' ? count : 150 : 120
    const active = burstAge > 0 && burstAge < 5.2 && !reducedMotion
    m.visible = active
    if (!active) return
    const origin = [0, 3.6 * MACHINE_SCALE, JACKPOT_BASE_Z + .2]
    for (let i = 0; i < count; i++) {
      const age = burstAge - rand(i + 3) * .25
      if (i >= amount || age < 0) dummy.scale.setScalar(0)
      else {
        const a = rand(i) * Math.PI * 2
        const spread = 1.2 + rand(i + 1) * 2.6
        const drag = 1 - Math.exp(-age * 2.2)
        const x = origin[0] + Math.cos(a) * spread * drag + Math.sin(age * 3 + i) * .12
        const z = origin[2] + Math.sin(a) * spread * drag * .9 + 1.1 * drag
        const y = Math.max(.04, origin[1] + 2.2 * drag - .62 * age * age * .5 - age * .35)
        dummy.position.set(x, y, z)
        dummy.rotation.set(age * (4 + rand(i + 5) * 6), age * 3 + i, age * 5)
        dummy.scale.setScalar(1 - cue(age, 4.2, 5))
      }
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
    <planeGeometry args={[.06, .1]} />
    <meshBasicMaterial side={DoubleSide} toneMapped={false} depthWrite={false} />
  </instancedMesh>
}

function GodRays({ show }: { show: JackpotShow }) {
  const group = useRef<Group>(null)
  const material = useDisposable(() => new MeshBasicMaterial({
    color: '#ffd86a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide,
  }))
  useFrame(() => {
    const now = performance.now()
    const { resultAge, introAge } = timing(show, now)
    const jackpot = show.prize === 'hero' && resultAge > 0
    const reveal = introAge > 2.4 && introAge < 5.2
    const env = jackpot ? cue(resultAge, 0, .5) * (1 - cue(resultAge, 5, 7)) * .55
      : reveal ? cue(introAge, 2.4, 2.9) * (1 - cue(introAge, 4.2, 5.2)) * .32 : 0
    if (group.current) {
      group.current.visible = env > .001
      group.current.rotation.z = now / 1000 * .5
    }
    material.opacity = env
  })
  return <group position={[0, 1.8 * MACHINE_SCALE, JACKPOT_BASE_Z - .7]}>
    <group ref={group} visible={false}>
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 14) * Math.PI * 2]} material={material} renderOrder={8}>
        <planeGeometry args={[.32, 7]} />
      </mesh>)}
    </group>
  </group>
}

function TrapdoorGlow({ show }: { show: JackpotShow }) {
  const ring = useRef<Mesh>(null)
  const material = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    const { introAge } = timing(show, performance.now())
    const env = cue(introAge, .2, .8) * (1 - cue(introAge, 2.6, 3.4))
    if (ring.current) {
      ring.current.visible = env > .001
      ring.current.scale.setScalar(1 + Math.sin(introAge * 8) * .04)
    }
    if (material.current) material.current.opacity = env * .85
  })
  return <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, .03, JACKPOT_BASE_Z]} renderOrder={8} visible={false}>
    <ringGeometry args={[.95, 1.25, 64]} />
    <meshBasicMaterial ref={material} color="#ffcf4a" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
  </mesh>
}

function Spotlights({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const beams = useRef<(Group | null)[]>([])
  const materials = useRef<(MeshBasicMaterial | null)[]>([])
  useFrame(() => {
    const { introAge } = timing(show, performance.now())
    const env = cue(introAge, 0, .4) * (1 - cue(introAge, 4.4, 5.6))
    beams.current.forEach((beam, i) => {
      if (!beam) return
      const side = i === 0 ? -1 : 1
      const sweep = reducedMotion ? 0 : Math.sin(introAge * 2.3 + i * 1.7) * (1 - cue(introAge, 1.6, 2.8))
      beam.visible = env > .001
      beam.rotation.set(-.42 + sweep * .25, 0, side * (.5 - cue(introAge, 1.6, 2.8) * .18) + sweep * .5)
      const material = materials.current[i]
      if (material) material.opacity = env * .16
    })
  })
  return <>
    {[-1, 1].map((side, i) => <group key={side} ref={el => { beams.current[i] = el }} position={[side * 3.3, 5.2, JACKPOT_BASE_Z + 1.4]} visible={false}>
      <mesh position={[0, -2.6, 0]} renderOrder={8}>
        <coneGeometry args={[.9, 5.2, 32, 1, true]} />
        <meshBasicMaterial ref={el => { materials.current[i] = el }} color={side < 0 ? '#ff9bd2' : '#9be8ff'} transparent opacity={0}
          blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>)}
  </>
}

function SadCloud({ show, reducedMotion }: { show: JackpotShow; reducedMotion: boolean }) {
  const cloud = useRef<Group>(null)
  const drops = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const count = 70
  const base: [number, number, number] = [0, 3.05 * MACHINE_SCALE, JACKPOT_BASE_Z + .85]
  useFrame(() => {
    const { resultAge, lost } = timing(show, performance.now())
    const env = lost ? cue(resultAge, .5, 1.2) * (1 - cue(resultAge, 5.6, 6.6)) : 0
    if (cloud.current) {
      cloud.current.visible = env > .001
      cloud.current.scale.setScalar(.4 + .6 * env)
      cloud.current.position.x = Math.sin(resultAge * .9) * .08
    }
    const m = drops.current
    if (!m) return
    m.visible = env > .05 && !reducedMotion
    if (!m.visible) return
    for (let i = 0; i < count; i++) {
      const period = .7 + rand(i) * .3
      const age = ((resultAge - 1 + rand(i + 2) * period) % period) / period
      dummy.position.set(base[0] + (rand(i + 7) - .5) * 1.5, base[1] - .2 - age * 2.6, base[2] + (rand(i + 11) - .5) * .7)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <>
    <group ref={cloud} position={base} visible={false}>
      {[[-.42, 0, 0, .34], [0, .12, 0, .44], [.42, 0, 0, .34], [-.2, -.12, .1, .3], [.22, -.1, .1, .3]].map(([x, y, z, r], i) =>
        <mesh key={i} position={[x, y, z]} renderOrder={8}>
          <sphereGeometry args={[r, 18, 14]} />
          <meshStandardMaterial color="#59606e" roughness={1} transparent opacity={.92} depthWrite={false} />
        </mesh>)}
    </group>
    <instancedMesh ref={drops} args={[undefined, undefined, count]} renderOrder={9} frustumCulled={false} visible={false}>
      <boxGeometry args={[.012, .16, .012]} />
      <meshBasicMaterial color="#8fb8ff" transparent opacity={.75} depthWrite={false} />
    </instancedMesh>
  </>
}

const resultBanner: Record<JackpotPrize, { title: string; text: string }> = {
  hero: { title: 'JACKPOT!', text: '🃏 Hahmokorttipaketti jokaiselle!' },
  gear: { title: 'KOLME MIEKKAA!', text: '⚔️ Ase- ja varustekortti jokaiselle!' },
  gold: { title: 'KOLIKKOSADE!', text: '🪙 Kultaa jokaiselle!' },
  loss: { title: 'Ei tällä kertaa…', text: '💔 Onnenpotti jäi tyhjäksi' },
}

function bannerKind(show: JackpotShow, now: number): JackpotPrize | 'intro' | null {
  const { introAge, resultAge } = timing(show, now)
  if (show.prize && resultAge > 0 && resultAge < (show.prize === 'loss' ? 4.2 : 3.6)) return show.prize
  if (introAge > 2.9 && introAge < 5.9) return 'intro'
  return null
}

function Banners({ show }: { show: JackpotShow }) {
  const [kind, setKind] = useState(() => bannerKind(show, performance.now()))
  useFrame(() => {
    const next = bannerKind(show, performance.now())
    if (next !== kind) setKind(next)
  })
  if (!kind) return null
  const content = kind === 'intro' ? { title: 'YLLÄTYS!', text: '🎰 Onnenpotti saapui · yksi lyönti, yksi pyöräytys' } : resultBanner[kind]
  return <Html center position={kind === 'loss' ? [-2.35, 2.5, JACKPOT_BASE_Z + .9] : [0, 3.45 * MACHINE_SCALE, JACKPOT_BASE_Z + .4]} zIndexRange={[18, 14]} style={{ pointerEvents: 'none' }}>
    <div key={kind} className={`jackpot-banner ${kind}`}>
      <strong>{content.title}</strong>
      <span>{content.text}</span>
    </div>
  </Html>
}

export default function JackpotArena({ show, hitAt = -Infinity, reducedMotion }: {
  show: JackpotShow
  hitAt?: number
  reducedMotion: boolean
}) {
  return <>
    <ArenaArtLayer kind="table" solidSurface renderOrder={1}>
      <CasinoTable />
    </ArenaArtLayer>
    <ArenaArtLayer kind="boss" solidSurface renderOrder={4}>
      <Machine show={show} hitAt={hitAt} reducedMotion={reducedMotion} />
    </ArenaArtLayer>
    <TrapdoorGlow show={show} />
    <Spotlights show={show} reducedMotion={reducedMotion} />
    <GodRays show={show} />
    <CoinFountain show={show} reducedMotion={reducedMotion} />
    <Confetti show={show} reducedMotion={reducedMotion} />
    <SadCloud show={show} reducedMotion={reducedMotion} />
    <Banners show={show} />
  </>
}
