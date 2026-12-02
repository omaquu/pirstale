import { OrthographicCamera } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { OrthographicCamera as Camera } from 'three'
import type { Draft } from '../cards/card'
import { PixelHero } from '../overlay/PixelHero'

function PreviewCamera() {
  const camera = useRef<Camera>(null)
  const { width, height } = useThree((state) => state.size)
  useLayoutEffect(() => {
    camera.current?.lookAt(0, 0.88, 0)
  }, [])
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[0, 1.45, 5.2]}
      zoom={Math.min(width / 2.25, height / 2.65)}
      near={0.1}
      far={25}
    />
  )
}

function MiniPlinth() {
  return (
    <group position={[0, -0.02, 0]}>
      <mesh position-y={-0.06}>
        <cylinderGeometry args={[0.76, 0.86, 0.14, 16]} />
        <meshStandardMaterial color="#1f2838" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position-y={0.015} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.62, 0.70, 16]} />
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
        <PixelHero
          draft={draft}
          position={[0, 0.04, 0]}
          scale={1.02}
          backView={backView}
          reducedMotion={reducedMotion}
        />
      </Canvas>
      <span className="hero-3d-caption">
        {previewing ? `Esikatselu: ${previewing}` : backView ? 'Takaosa · klikkaa kääntääksesi' : 'Areenahahmo · klikkaa kääntääksesi'}
      </span>
    </div>
  )
}
