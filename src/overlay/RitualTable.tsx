import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, Group, type PointLight } from 'three'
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
    bandMid: '#26201a',
    bandMetal: '#5d4a3a',
    topTint: '#d6ece4',
    ringLine: '#4bf7c8',
    slotFill: '#0b1d19',
    slotRim: '#4df7cc',
  },
  spider: {
    neon: new Color('#ff4a95').multiplyScalar(2.2),
    secondary: new Color('#8ee4ff').multiplyScalar(2.4),
    bandDark: '#151226',
    bandMid: '#261e3f',
    bandMetal: '#544473',
    topTint: '#dcd2f5',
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
    topTint: '#ecd0c6',
    ringLine: '#ff8a30',
    slotFill: '#1c0f0e',
    slotRim: '#ff963c',
  },
} as const

function TableBand({
  y,
  upper,
  lower,
  thickness,
  color,
}: {
  y: number
  upper: number
  lower: number
  thickness: number
  color: string
}) {
  return (
    <mesh position-y={y} scale={[tableWidth, 1, tableLength]}>
      <cylinderGeometry args={[upper, lower, thickness, tableSegments]} />
      <meshStandardMaterial color={color} metalness={0.38} roughness={0.58} />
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
        <meshBasicMaterial color={fill} transparent opacity={0.56} depthWrite={false} />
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
  const sparkA = useRef<Group>(null)
  const sparkB = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + x * 0.7
    if (flame.current && !reducedMotion) {
      const flicker = Math.sin(t * 13.4) * 0.14 + Math.sin(t * 23.1) * 0.07
      flame.current.scale.set(
        1 + Math.sin(t * 11.2) * 0.12,
        1 + flicker + 0.08,
        1 + Math.cos(t * 9.8) * 0.12,
      )
      flame.current.rotation.y = t * 1.9
      flame.current.rotation.z = Math.sin(t * 8.4) * 0.10
    }
    if (sparkA.current && sparkB.current && !reducedMotion) {
      const p1 = (t * 0.75) % 1
      const p2 = (t * 0.75 + 0.5) % 1
      sparkA.current.position.set(Math.sin(t * 4.5) * 0.09, 0.62 + p1 * 0.48, Math.cos(t * 3.8) * 0.09)
      sparkA.current.scale.setScalar(Math.max(0.01, (1 - p1) * 1.1))
      sparkB.current.position.set(Math.cos(t * 4.1) * 0.10, 0.60 + p2 * 0.44, Math.sin(t * 5.2) * 0.08)
      sparkB.current.scale.setScalar(Math.max(0.01, (1 - p2) * 0.95))
    }
    if (lightRef.current) {
      const pulse = reducedMotion
        ? 0
        : Math.sin(t * 12.6) * 0.65 + Math.sin(t * 21.3) * 0.35 + Math.cos(t * 7.1) * 0.25
      lightRef.current.intensity = 4.6 + pulse
      lightRef.current.position.set(
        Math.sin(t * 8.2) * 0.03,
        0.92 + Math.sin(t * 14.0) * 0.025,
        Math.cos(t * 7.4) * 0.03,
      )
    }
  })

  return (
    <group position={[x, 0.02, z]}>
      {/* Dynamic flickering warm torch light illuminating the billiard felt & nearby heroes/boss! */}
      <pointLight ref={lightRef} position={[0, 0.92, 0]} color="#ff9234" intensity={4.6} distance={7.2} decay={1.65} />

      {/* Sculpted stepped iron & antique-brass Gothic torch pedestal */}
      <mesh position-y={0.04}>
        <cylinderGeometry args={[0.24, 0.29, 0.08, 8]} />
        <meshStandardMaterial color="#191f2b" metalness={0.55} roughness={0.52} />
      </mesh>
      <mesh position-y={0.11}>
        <cylinderGeometry args={[0.15, 0.22, 0.07, 8]} />
        <meshStandardMaterial color="#7d5c32" metalness={0.72} roughness={0.34} />
      </mesh>
      {/* Fluted wrought-iron torch shaft */}
      <mesh position-y={0.28}>
        <cylinderGeometry args={[0.075, 0.11, 0.30, 8]} />
        <meshStandardMaterial color="#232c3b" metalness={0.52} roughness={0.58} />
      </mesh>
      {/* Brass decorative collar ring */}
      <mesh position-y={0.41} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.105, 0.022, 6, 12]} />
        <meshStandardMaterial color="#c89445" metalness={0.78} roughness={0.28} />
      </mesh>
      {/* Flared wrought-iron brazier fire-bowl + 4 curved gothic iron ribs */}
      <mesh position-y={0.49}>
        <cylinderGeometry args={[0.25, 0.11, 0.15, 8]} />
        <meshStandardMaterial color="#1e2532" metalness={0.62} roughness={0.46} />
      </mesh>
      <mesh position-y={0.565} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.245, 0.018, 6, 12]} />
        <meshStandardMaterial color="#b37f38" metalness={0.76} roughness={0.30} />
      </mesh>
      {[0, 1, 2, 3].map((idx) => {
        const a = (idx / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh
            key={idx}
            position={[Math.cos(a) * 0.21, 0.57, Math.sin(a) * 0.21]}
            rotation={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]}
          >
            <boxGeometry args={[0.028, 0.19, 0.028]} />
            <meshStandardMaterial color="#283142" metalness={0.65} roughness={0.42} />
          </mesh>
        )
      })}
      {/* Glowing ember coal bed */}
      <mesh position-y={0.568} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.215, 10]} />
        <meshBasicMaterial color="#ff5a14" toneMapped={false} />
      </mesh>
      {/* Multi-layered dancing flame plumes */}
      <group ref={flame} position-y={0.68}>
        <mesh scale={[0.16, 0.34, 0.16]}>
          <coneGeometry args={[1, 1.45, 6]} />
          <meshBasicMaterial color="#ff6a18" toneMapped={false} />
        </mesh>
        <mesh position={[0.04, -0.02, 0.02]} rotation-z={-0.18} scale={[0.11, 0.26, 0.11]}>
          <coneGeometry args={[1, 1.35, 5]} />
          <meshBasicMaterial color="#ff9e2c" toneMapped={false} />
        </mesh>
        <mesh position={[-0.04, -0.03, -0.02]} rotation-z={0.16} scale={[0.10, 0.24, 0.10]}>
          <coneGeometry args={[1, 1.3, 5]} />
          <meshBasicMaterial color="#ffae34" toneMapped={false} />
        </mesh>
        <mesh position-y={-0.05} scale={[0.085, 0.20, 0.085]}>
          <coneGeometry args={[1, 1.25, 5]} />
          <meshBasicMaterial color="#fff3b0" toneMapped={false} />
        </mesh>
      </group>
      {/* Rising ember sparks */}
      <group ref={sparkA} position={[0, 0.85, 0]}>
        <mesh>
          <boxGeometry args={[0.026, 0.026, 0.026]} />
          <meshBasicMaterial color="#ffd966" toneMapped={false} />
        </mesh>
      </group>
      <group ref={sparkB} position={[0, 0.96, 0]}>
        <mesh>
          <boxGeometry args={[0.022, 0.022, 0.022]} />
          <meshBasicMaterial color="#ff8c2c" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function CrystalLamp({ x, z, reducedMotion }: { x: number; z: number; reducedMotion: boolean }) {
  const crystal = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + x * 0.5
    if (crystal.current && !reducedMotion) {
      crystal.current.rotation.y = t * (x < 0 ? 0.65 : -0.65)
      crystal.current.position.y = 0.56 + Math.sin(t * 1.8) * 0.04
    }
    if (lightRef.current) {
      lightRef.current.intensity = 4.2 + (reducedMotion ? 0 : Math.sin(t * 4.2) * 0.55)
    }
  })

  return (
    <group position={[x, 0.03, z]}>
      <pointLight ref={lightRef} position={[0, 0.85, 0]} color="#c070ff" intensity={4.2} distance={6.8} decay={1.65} />
      <mesh position-y={0.06}>
        <cylinderGeometry args={[0.26, 0.31, 0.12, 8]} />
        <meshStandardMaterial color="#1b152c" metalness={0.54} roughness={0.43} />
      </mesh>
      <mesh position-y={0.14}>
        <cylinderGeometry args={[0.21, 0.25, 0.05, 8]} />
        <meshStandardMaterial color="#6e5694" metalness={0.56} roughness={0.38} />
      </mesh>
      <mesh position-y={0.171} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.127, 0.17, 8]} />
        <meshBasicMaterial color={themes.spider.secondary} toneMapped={false} />
      </mesh>
      <group ref={crystal} position-y={0.56}>
        <mesh scale={[0.14, 0.32, 0.14]} rotation-z={0.19}>
          <octahedronGeometry />
          <meshStandardMaterial
            color="#a6e5ff"
            emissive="#d84fa0"
            emissiveIntensity={2.2}
            metalness={0.18}
            roughness={0.29}
            flatShading
          />
        </mesh>
        <mesh rotation-x={Math.PI / 2.4}>
          <torusGeometry args={[0.24, 0.008, 6, 28]} />
          <meshBasicMaterial color={themes.spider.neon} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function drawBilliardFeltTexture(bossId: BossKind) {
  return drawTexture(1024, 1024, (ctx) => {
    // Rich casino/billiard baize felt gradient tailored to each arena
    const grad = ctx.createRadialGradient(512, 470, 90, 512, 512, 620)
    if (bossId === 'warden') {
      // Classic deep emerald-teal tournament billiard cloth!
      grad.addColorStop(0, '#1c5347')
      grad.addColorStop(0.58, '#133a33')
      grad.addColorStop(1, '#0b221e')
    } else if (bossId === 'ember') {
      // Deep velvet crimson-obsidian felt cloth
      grad.addColorStop(0, '#4a1c1f')
      grad.addColorStop(0.58, '#2d1115')
      grad.addColorStop(1, '#16080b')
    } else {
      // Midnight royal indigo-violet billiard felt cloth
      grad.addColorStop(0, '#2c2252')
      grad.addColorStop(0.58, '#1c1538')
      grad.addColorStop(1, '#0e0a1f')
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 1024)

    // Fine woven diagonal twill + felt nap fibers (tactile billiard baize cloth grain!)
    const img = ctx.getImageData(0, 0, 1024, 1024)
    const d = img.data
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4
        // Deterministic fast hash for organic wool felt nap
        let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 127412, 374761393)
        h = Math.imul(h ^ (h >>> 13), 1274126177)
        const n = ((h ^ (h >>> 16)) >>> 0) / 4294967296
        // Fine 45-degree twill textile weave + perpendicular cross-thread
        const twill = Math.sin((x + y) * 1.15) * 4.5 + Math.sin((x - y) * 0.9) * 2.5
        const nap = (n - 0.5) * 18 + twill
        d[i] = Math.max(0, Math.min(255, d[i] + nap))
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + nap * 1.05))
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + nap * 0.96))
      }
    }
    ctx.putImageData(img, 0, 0)

    // Subtle wool micro-fibers brushed across the felt surface
    ctx.lineWidth = 0.7
    for (let i = 0; i < 1800; i++) {
      const fx = ((i * 397) % 1024)
      const fy = ((i * 613) % 1024)
      const ang = ((i * 73) % 360) * (Math.PI / 180)
      const len = 3 + (i % 6)
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.048)'
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len)
      ctx.stroke()
    }

    // Subtle stitched baize rail shadow ring near outer cushion edge
    ctx.strokeStyle = 'rgba(0,0,0,0.34)'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.arc(512, 512, 488, 0, Math.PI * 2)
    ctx.stroke()
  })
}

export function RitualTable({ bossId = 'warden', reducedMotion }: { bossId?: BossKind; reducedMotion: boolean }) {
  const theme = themes[bossId]
  const inlay = useMemo(() => tableInlay(bossId), [bossId])
  const top = useMemo(() => drawBilliardFeltTexture(bossId), [bossId])

  useEffect(
    () => () => {
      inlay.dispose()
      top.dispose()
    },
    [inlay, top],
  )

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
      {/* Cushioned wooden/dark-metal billiard rail lip */}
      <TableBand y={-0.035} upper={4.33} lower={4.20} thickness={0.095} color={theme.bandMid} />
      {/* Matte woven billiard felt tabletop surface responding to dynamic torch point lights! */}
      <mesh position-y={0.007} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <circleGeometry args={[4.19, tableSegments]} />
        <meshStandardMaterial color={theme.topTint} map={top} metalness={0.04} roughness={0.93} />
      </mesh>
      <mesh position-y={0.012} rotation={[-Math.PI / 2, 0, 0]} scale={[tableWidth, tableLength, 1]}>
        <ringGeometry args={[4.09, 4.13, tableSegments]} />
        <meshBasicMaterial color={theme.ringLine} />
      </mesh>
      <mesh position={[0, 0.019, 0.05]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.6, 5.6]} />
        <meshBasicMaterial map={inlay} transparent depthWrite={false} opacity={0.82} />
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
            <BrazierLamp x={side * 2.95} z={1.45} reducedMotion={reducedMotion} />
          </group>
        ) : (
          <group key={side}>
            <CrystalLamp x={side * 2.86} z={-0.45} reducedMotion={reducedMotion} />
            <CrystalLamp x={side * 2.95} z={1.45} reducedMotion={reducedMotion} />
          </group>
        ),
      )}
    </group>
  )
}
