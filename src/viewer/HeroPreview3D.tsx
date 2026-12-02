import { OrthographicCamera } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { OrthographicCamera as Camera } from 'three'
import type { Draft } from '../cards/card'
import { InkActors, type ActorSlot } from '../overlay/InkActors'

function PreviewCamera() {
  const camera = useRef<Camera>(null)
  const { width, height } = useThree((state) => state.size)
  useLayoutEffect(() => {
    camera.current?.lookAt(0, 0.92, 0)
  }, [])
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[0, 1.85, 5.2]}
      zoom={Math.min(width / 2.35, height / 2.75)}
      near={0.1}
      far={25}
    />
  )
}

function MiniPlinth() {
  return (
    <group position={[0, -0.02, 0]}>
      <mesh position-y={-0.06}>
        <cylinderGeometry args={[0.76, 0.86, 0.14, 8]} />
        <meshStandardMaterial color="#251a36" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position-y={0.015} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.62, 0.70, 8]} />
        <meshBasicMaterial color="#b378f5" toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function HeroPreview3D({
  draft,
  label,
  previewing,
}: {
  draft: Draft
  label: string
  previewing?: string
}) {
  const [yawOffset, setYawOffset] = useState(0.28)
  const drag = useRef<{ active: boolean; x: number }>({ active: false, x: 0 })
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const actors: ActorSlot[] = useMemo(
    () => [
      {
        id: 'workshop-preview-hero',
        draft,
        position: [0, 0.03, 0],
        yaw: yawOffset,
        scale: 0.95,
        spin: !drag.current.active,
      },
    ],
    [draft, yawOffset],
  )

  return (
    <div
      className="hero-3d-box"
      onPointerDown={(e) => {
        drag.current = { active: true, x: e.clientX }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!drag.current.active) return
        const dx = e.clientX - drag.current.x
        drag.current.x = e.clientX
        setYawOffset((y) => y + dx * 0.015)
      }}
      onPointerUp={() => {
        drag.current.active = false
      }}
      onPointerCancel={() => {
        drag.current.active = false
      }}
      title="Vedä kääntääksesi 3D-hahmoa"
    >
      <div className="hero-3d-name">{label}</div>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <PreviewCamera />
        <ambientLight intensity={1.1} color="#d4c4ff" />
        <directionalLight position={[2, 4, 4]} intensity={2.4} color="#f5e3ff" />
        <MiniPlinth />
        <Suspense fallback={null}>
          <InkActors actors={actors} showBoss={false} pixelRows={220} reducedMotion={reducedMotion} />
        </Suspense>
      </Canvas>
      <span className="hero-3d-caption">{previewing ? `Esikatselu: ${previewing}` : '3D Areena · vedä kääntääksesi'}</span>
    </div>
  )
}
