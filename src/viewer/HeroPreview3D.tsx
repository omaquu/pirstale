import { OrthographicCamera } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Component, Suspense, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { OrthographicCamera as Camera } from 'three'
import type { Draft } from '../cards/card'
import { InkActors, type ActorSlot } from '../overlay/InkActors'

class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err: Error) {
    console.error('HeroPreview3D:', err)
  }
  render() {
    return this.state.failed ? <div className="hero-3d-box loading">3D-esikatselu ei käytettävissä</div> : this.props.children
  }
}

function PreviewCamera() {
  const camera = useRef<Camera>(null)
  const { width, height } = useThree((state) => state.size)
  useLayoutEffect(() => {
    camera.current?.lookAt(0, 0.63, 0)
  }, [])
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[0, 1.08, 4.6]}
      zoom={Math.min(width / 1.56, height / 1.78)}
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
  const [yaw, setYaw] = useState(0.24)
  const [pitch, setPitch] = useState(0)
  const [userTurned, setUserTurned] = useState(false)
  const drag = useRef<{ active: boolean; id: number; x: number; y: number; startYaw: number; startPitch: number }>({
    active: false,
    id: -1,
    x: 0,
    y: 0,
    startYaw: 0.24,
    startPitch: 0,
  })
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = { active: true, id: e.pointerId, x: e.clientX, y: e.clientY, startYaw: yaw, startPitch: pitch }
    e.currentTarget.setPointerCapture(e.pointerId)
    setUserTurned(true)
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active || drag.current.id !== e.pointerId) return
    const dx = e.clientX - drag.current.x
    const dy = e.clientY - drag.current.y
    setYaw(drag.current.startYaw + dx * 0.016)
    setPitch(Math.max(-0.28, Math.min(0.28, drag.current.startPitch + dy * 0.006)))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active || drag.current.id !== e.pointerId) return
    drag.current.active = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  function onDoubleClick() {
    setYaw(0.24)
    setPitch(0)
    setUserTurned(false)
  }

  const actorSlots = useMemo<ActorSlot[]>(
    () => [
      {
        id: 'workshop-preview',
        draft,
        position: [0, 0.02, 0],
        yaw,
        pitch,
        scale: 1.0,
        spin: !userTurned,
      },
    ],
    [draft, yaw, pitch, userTurned],
  )

  return (
    <div
      className="hero-3d-box"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      title="Vedä pyörittääksesi hahmoa 360° · tuplaklikkaa palauttaaksesi"
    >
      <div className="hero-3d-name">{label}</div>
      <PreviewBoundary>
        <Canvas
          dpr={[1, 1.25]}
          gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0)
            gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
          }}
        >
          <PreviewCamera />
          <ambientLight intensity={1.1} color="#d4c4ff" />
          <directionalLight position={[2, 4, 4]} intensity={2.4} color="#f5e3ff" />
          <MiniPlinth />
          <Suspense fallback={null}>
            <InkActors
              actors={actorSlots}
              showBoss={false}
              pixelRows={500}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </Canvas>
      </PreviewBoundary>
      <span className="hero-3d-caption">
        {previewing ? `Esikatselu: ${previewing}` : 'Vedä pyörittääksesi 360°'}
      </span>
    </div>
  )
}
