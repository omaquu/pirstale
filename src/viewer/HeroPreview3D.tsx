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
    camera.current?.lookAt(0, 0.64, 0)
  }, [])
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[0, 1.05, 4.6]}
      zoom={Math.min(width / 1.95, height / 1.62)}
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
  const [userTurned, setUserTurned] = useState(false)
  const drag = useRef<{ active: boolean; id: number; x: number; startYaw: number }>({
    active: false,
    id: -1,
    x: 0,
    startYaw: 0.24,
  })
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = { active: true, id: e.pointerId, x: e.clientX, startYaw: yaw }
    e.currentTarget.setPointerCapture(e.pointerId)
    setUserTurned(true)
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active || drag.current.id !== e.pointerId) return
    // Strict horizontal turntable rotation only (no diagonal/vertical pitch tilt!)
    const dx = e.clientX - drag.current.x
    setYaw(drag.current.startYaw + dx * 0.016)
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active || drag.current.id !== e.pointerId) return
    drag.current.active = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  function onDoubleClick() {
    setYaw(0.24)
    setUserTurned(false)
  }

  const actorSlots = useMemo<ActorSlot[]>(
    () => [
      {
        id: 'workshop-preview',
        draft,
        position: [0, 0.02, 0],
        yaw,
        pitch: 0,
        scale: 1.0,
        spin: !userTurned,
      },
    ],
    [draft, yaw, userTurned],
  )

  return (
    <div
      className="hero-3d-box"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      title="Vedä sivuttain pyörittääksesi hahmoa 360° · tuplaklikkaa palauttaaksesi"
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
          <ambientLight intensity={1.9} color="#faf4ff" />
          <directionalLight position={[2, 4, 5]} intensity={3.2} color="#ffffff" />
          <directionalLight position={[-3, 2, 3]} intensity={1.7} color="#eee4ff" />
          <directionalLight position={[0, 3, -4]} intensity={1.9} color="#cdb8ff" />
          <MiniPlinth />
          <Suspense fallback={null}>
            <InkActors
              actors={actorSlots}
              showBoss={false}
              pixelRows={520}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </Canvas>
      </PreviewBoundary>
      <span className="hero-3d-caption">
        {previewing ? `Esikatselu: ${previewing}` : 'Vedä sivuttain pyörittääksesi 360°'}
      </span>
    </div>
  )
}
