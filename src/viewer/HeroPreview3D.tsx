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
    camera.current?.lookAt(0, 0.56, 0)
  }, [])
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[0, 1.02, 4.6]}
      zoom={Math.min(width / 1.48, height / 1.68)}
      near={0.1}
      far={25}
    />
  )
}

function MiniPlinth() {
  return (
    <group position={[0, -0.02, 0]}>
      <mesh position-y={-0.05}>
        <cylinderGeometry args={[0.50, 0.58, 0.11, 18]} />
        <meshStandardMaterial color="#1f2838" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position-y={0.012} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.41, 0.46, 18]} />
        <meshBasicMaterial color="#4bf7c8" toneMapped={false} />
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
  const [backView, setBackView] = useState(false)
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const actorSlots = useMemo<ActorSlot[]>(
    () => [
      {
        id: 'workshop-preview',
        draft,
        position: [0, 0.02, 0],
        yaw: 0.22,
        scale: 1.0,
        spin: !backView,
        backView,
      },
    ],
    [draft, backView],
  )

  return (
    <div
      className="hero-3d-box"
      onClick={() => setBackView((v) => !v)}
      title="Klikkaa kääntääksesi hahmoa (etu / taka)"
    >
      <div className="hero-3d-name">{label}</div>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <PreviewCamera />
        <ambientLight intensity={1.1} color="#d4c4ff" />
        <directionalLight position={[2, 4, 4]} intensity={2.4} color="#f5e3ff" />
        <MiniPlinth />
        <Suspense fallback={null}>
          <InkActors
            actors={actorSlots}
            showBoss={false}
            pixelRows={380}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </Canvas>
      <span className="hero-3d-caption">
        {previewing ? `Esikatselu: ${previewing}` : backView ? 'Takaosa · klikkaa kääntääksesi' : 'Areenahahmo · klikkaa kääntääksesi'}
      </span>
    </div>
  )
}
