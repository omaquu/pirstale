import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, Group } from 'three'
import type { BossKind } from '../cards/card'
import { drawTexture, tableInlay } from './textures'

const tableWidth = 0.86
const tableLength = 1.08
const tableSegments = 24

const themes = {
  warden: {
    neon: new Color('#4bf7c8').multiplyScalar(2.1),
    secondary: new Color('#ff9c3b').multiplyScalar(2.4),
    bandDark: '#121924',
    bandMid: '#1f2b3b',
    bandMetal: '#485a70',
    topTint: '#b8d0e2',
    ringLine: '#4bf7c8',
    slotFill: '#0e1722',
    slotRim: '#4df7cc',
  },
  spider: {
    neon: new Color('#ff4a95').multiplyScalar(2.2),
    secondary: new Color('#8ee4ff').multiplyScalar(2.4),
    bandDark: '#151226',
    bandMid: '#261e3f',
    bandMetal: '#544473',
    topTint: '#c8bfe8',
    ringLine: '#7cd8ff',
    slotFill: '#140e24',
    slotRim: '#8be0ff',
  },
  ember: {
    neon: new Color('#ff6c1e').multiplyScalar(2.3),
    secondary: new Color('#ffd466').multiplyScalar(2.5),
    bandDark: '#1a1012',
    bandMid: '#311c1b',
    bandMetal: '#663c30',
    topTint: '#d8b7ab',
    ringLine: '#ff8a30',
    slotFill: '#1c0f0e',
    slotRim: '#ff963c',
  },
} as const

function TableBand({ y, upper, lower, thickness, color }: {
  y: number; upper: number; lower: number; thickness: number; color: string
}) {
  return (
    <mesh position-y={y} scale={[tableWidth, 1, tableLength]}>
      <cylinderGeometry args={[upper, lower, thickness, tableSegments]} />
      <meshStandardMaterial color={color} metalness={0.45} roughness={0.55} />
    </mesh>
  )
}

function CardSlotPad({ x, z, fill, rim }: { x: number; z: number; fill: string; rim: string }) {
  const w = 0.86
  const h = 1.22
  const t = 0.026
  return (
    <group position={[x, 0.022, z]} rotation-x={-Math.PI / 2}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={fill} transparent opacity={0.68} depthWrite={false} />
      </mesh>
      <mesh position={[0, h / 2 - t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, -h / 2 + t / 2, 0.002]}>
        <planeGeometry args={[w, t]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[-w / 2 + t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[w / 2 - t / 2, 0, 0.002]}>
        <planeGeometry args={[t, h]} />
        <meshBasicMaterial color={rim} transparent opacity={0.76} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

function BrazierLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const flame = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!flame.current || reducedMotion) return
    const t = clock.elapsedTime
    flame.current.scale.set(
      1 + Math.sin(t * 11 + x) * 0.12,
      1 + Math.sin(t * 15 + z) * 0.18,
      1 + Math.cos(t * 9 + x) * 0.12,
    )
    flame.current.rotation.y = t * 1.4
  })
  return (
    <group position={[x, 0.03, z]}>
      <mesh position-y={0.14}>
        <cylinderGeometry args={[0.16, 0.25, 0.28, 6]} />
        <meshStandardMaterial color="#1d2633" metalness={0.35} roughness={0.72} />
      </mesh>
      <mesh position-y={0.33}>
        <cylinderGeometry args={[0.26, 0.15, 0.14, 6]} />
        <meshStandardMaterial color="#384759" metalness={0.48} roughness={0.58} />
      </mesh>
      <mesh position-y={0.405} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.21, 6]} />
        <meshBasicMaterial color="#ff6a18" toneMapped={false} />
      </mesh>
      <group ref={flame} position-y={0.56}>
        <mesh scale={[0.13, 0.28, 0.13]}>
          <coneGeometry args={[1, 1.4, 5]} />
          <meshBasicMaterial color="#ff9e2c" toneMapped={false} />
        </mesh>
        <mesh position-y={-0.04} scale={[0.08, 0.18, 0.08]}>
          <coneGeometry args={[1, 1.3, 5]} />
          <meshBasicMaterial color="#fff0a6" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function CrystalLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const crystal = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!crystal.current || reducedMotion) return
    crystal.current.rotation.y = clock.elapsedTime * (x < 0 ? 0.65 : -0.65)
    crystal.current.position.y = 0.52 + Math.sin(clock.elapsedTime * 1.8 + x) * 0.036
  })
  return (
    <group position={[x, 0.04, z]}>
      <mesh position-y={0.06}>
        <cylinderGeometry args={[0.26, 0.31, 0.12, 8]} />
        <meshStandardMaterial color="#1b152c" metalness={0.54} roughness={0.43} />
      </mesh>
      <mesh position-y={0.14}>
        <cylinderGeometry args={[0.21, 0.25, 0.05, 8]} />
        <meshStandardMaterial color="#584675" metalness={0.48} roughness={0.44} />
      </mesh>
      <mesh position-y={0.171} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.127, 0.17, 8]} />
        <meshBasicMaterial color={themes.spider.secondary} toneMapped={false} />
      </mesh>
      <group ref={crystal} position-y={0.52}>
        <mesh scale={[0.13, 0.3, 0.13]} rotation-z={0.19}>
          <octahedronGeometry />
          <meshStandardMaterial color="#a6e5ff" emissive="#d84fa0" emissiveIntensity={2.1}
            metalness={0.18} roughness={0.29} flatShading />
        </mesh>
        <mesh rotation-x={Math.PI / 2.4}>
          <torusGeometry args={[0.23, 0.006, 5, 28]} />
          <meshBasicMaterial color={themes.spider.neon} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

export function RitualTable({ bossId = 'warden', reducedMotion }: { bossId?: BossKind; reducedMotion: boolean }) {
  const theme = themes[bossId]
  const inlay = useMemo(() => tableInlay(bossId), [bossId])
  const top = useMemo(() => drawTexture(1024, 1024, (ctx) => {
    if (bossId === 'warden') {
      // Cracked weathered dark-slate graveyard flagstones (matching Dracolich Image 1!)
      const stone = ctx.createRadialGradient(512, 460, 110, 512, 512, 620)
      stone.addColorStop(0, '#2a3748')
      stone.addColorStop(0.65, '#1b2432')
      stone.addColorStop(1, '#101620')
      ctx.fillStyle = stone
      ctx.fillRect(0, 0, 1024, 1024)
      // Flagstone masonry grid + weathered cracks
      ctx.strokeStyle = '#0a0f17'
      ctx.lineWidth = 4
      for (let row = 0; row < 8; row++) {
        const y = row * 128
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke()
        const shift = (row % 2) * 80
        for (let col = 0; col < 7; col++) {
          const x = col * 160 + shift
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 128); ctx.stroke()
        }
      }
      for (let i = 0; i < 95; i++) {
        const ox = (i * 137) % 1024
        const oy = (i * 89) % 1024
        ctx.strokeStyle = i % 5 === 0 ? '#4bf7c818' : '#080c1444'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(ox, oy)
        ctx.lineTo(ox + 34, oy + 19)
        ctx.lineTo(ox + 18, oy + 46)
        ctx.stroke()
      }
    } else if (bossId === 'ember') {
      // Charred volcanic basalt flagstones with glowing molten lava cracks (Tuhkakuningas Citadel!)
      const stone = ctx.createRadialGradient(512, 460, 100, 512, 512, 620)
      stone.addColorStop(0, '#3a1d19')
      stone.addColorStop(0.58, '#231315')
      stone.addColorStop(1, '#120a0d')
      ctx.fillStyle = stone
      ctx.fillRect(0, 0, 1024, 1024)
      ctx.strokeStyle = '#0c0507'
      ctx.lineWidth = 4
      for (let row = 0; row < 8; row++) {
        const y = row * 128
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke()
        const shift = (row % 2) * 80
        for (let col = 0; col < 7; col++) {
          const x = col * 160 + shift
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 128); ctx.stroke()
        }
      }
      for (let i = 0; i < 75; i++) {
        const ox = (i * 151) % 1024
        const oy = (i * 97) % 1024
        ctx.strokeStyle = i % 3 === 0 ? '#ff6f1c55' : '#ffbe5228'
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.8
        ctx.beginPath()
        ctx.moveTo(ox, oy)
        ctx.lineTo(ox + 44, oy + 22)
        ctx.lineTo(ox + 26, oy + 62)
        ctx.stroke()
      }
    } else {
      // Midnight obsidian cavern rock tabletop (matching Varjolukki Image 3!)
      const stone = ctx.createRadialGradient(512, 470, 120, 512, 512, 630)
      stone.addColorStop(0, '#32264a')
      stone.addColorStop(1, '#141024')
      ctx.fillStyle = stone
      ctx.fillRect(0, 0, 1024, 1024)
      for (let index = 0; index < 130; index++) {
        const offset = (index * 91) % 1024
        ctx.strokeStyle = index % 7 === 0 ? '#7cd8ff1d' : '#0c081a55'
        ctx.beginPath()
        ctx.moveTo(0, offset)
        ctx.bezierCurveTo(340, offset - 30, 620, offset + 30, 1024, offset - 15)
        ctx.stroke()
      }
    }
  }), [bossId])
  useEffect(() => () => {
    inlay.dispose()
    top.dispose()
  }, [inlay, top])

  return (
    <group>
      <TableBand y={-0.64} upper={3.3} lower={3.16} thickness={0.28} color={theme.bandDark} />
      <TableBand y={-0.46} upper={3.77} lower={3.38} thickness={0.22} color={theme.bandMid} />
      <TableBand y={-0.32} upper={4.08} lower={3.82} thickness={0.10} color={theme.bandMetal} />
      <TableBand y={-0.19} upper={4.21} lower={4.05} thickness={0.19} color={theme.bandDark} />
      <mesh position-y={-0.091} scale={[tableWidth, 1, tableLength]}>
        <cylinderGeometry args={[4.24, 4.2, 0.025, tableSegments, 1, true]} />
        <meshBasicMaterial color={theme.neon} toneMapped={false} />
      </mesh>
      <TableBand y={-0.04} upper={4.31} lower={4.19} thickness={0.085} color={theme.bandMid} />
      <mesh position-y={0.007} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <circleGeometry args={[4.19, tableSegments]} />
        <meshStandardMaterial color={theme.topTint} map={top} metalness={0.22} roughness={0.80} />
      </mesh>
      <mesh position-y={0.012} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <ringGeometry args={[4.09, 4.13, tableSegments]} />
        <meshBasicMaterial color={theme.ringLine} />
      </mesh>
      <mesh position={[0, 0.019, 0.05]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.6, 5.6]} />
        <meshBasicMaterial map={inlay} transparent depthWrite={false} opacity={0.88} />
      </mesh>
      {[-2, -1, 0, 1, 2].map((slot) => (
        <CardSlotPad
          key={slot}
          x={slot * 0.95}
          z={2.95 - Math.abs(slot / 2) * 0.14}
          fill={theme.slotFill}
          rim={theme.slotRim}
        />
      ))}
      {[-1, 1].map((side) =>
        bossId === 'warden' || bossId === 'ember' ? (
          <group key={side}>
            <BrazierLamp x={side * 2.86} z={-0.45} reducedMotion={reducedMotion} />
            <mesh position={[side * 3.12, 0.14, 0.85]} rotation-y={side * 0.32}>
              <boxGeometry args={[0.16, 0.28, 0.16]} />
              <meshStandardMaterial color={bossId === 'ember' ? '#3a1d19' : '#2c3a4c'} roughness={0.82} />
            </mesh>
          </group>
        ) : (
          <CrystalLamp key={side} x={side * 2.86} z={-0.45} reducedMotion={reducedMotion} />
        ),
      )}
    </group>
  )
}
