import { ArenaArtLayer } from '../overlay/ArenaArtLayer'
import { OrthographicCamera } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Component, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { Draft } from '../cards/card'
import { cardStats } from '../cards/equipment.mjs'
import { attackEffectFor, skillLabelFor, type PatchFxSpec } from '../cards/skillEffects'
import { InkActors, type ActorSlot } from '../overlay/InkActors'
import { PlayerGaussian, usesPlayerGaussian } from '../overlay/PlayerGaussian'
import { SplatFxList } from '../overlay/SplatFx'
import { releaseMs } from '../overlay/playerBattlePose.js'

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

function PreviewCamera({ creator, zoom }: { creator: boolean; zoom: number }) {
  const { width, height } = useThree((state) => state.size)
  return (
    <OrthographicCamera
      makeDefault
      position={[creator ? 0 : .06, creator ? 1.04 + (zoom-1)*.43 : 1.04, 4.9]}
      rotation-x={-Math.atan2(.46, 4.9)}
      zoom={creator ? Math.min(width / 1.02, height / 1.36) * zoom : Math.min(width / 2.75, height / 1.72)}
      near={0.1}
      far={25}
    />
  )
}

function MiniPlinth({ x = 0, color = '#4bf7c8' }: { x?: number; color?: string }) {
  return (
    <group position={[x, -0.02, 0]}>
      <mesh position-y={-0.05}>
        <cylinderGeometry args={[0.46, 0.54, 0.11, 18]} />
        <meshStandardMaterial color="#1f2838" metalness={0.35} roughness={0.6} />
      </mesh>
      <mesh position-y={0.012} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.37, 0.42, 18]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

const HERO_POS: [number, number, number] = [-0.62, 0.02, 0]
const DUMMY_POS: [number, number, number] = [0.74, 0.04, 0]
const DUMMY_TARGET: [number, number, number] = [DUMMY_POS[0] - .12, .62, .04]

export default function HeroPreview3D({
  draft,
  label,
  previewing,
  creator = false,
}: {
  draft: Draft
  label: string
  previewing?: string
  creator?: boolean
}) {
  const [yaw, setYaw] = useState(creator ? .25 : .92)
  const [zoom, setZoom] = useState(1)
  const [attackAt, setAttackAt] = useState(-Infinity)
  const [motion,setMotion] = useState<'attack'|'idle'|'hit'|'dance'>('idle')
  const [motionAt,setMotionAt] = useState(-Infinity)
  const [dummyHitAt, setDummyHitAt] = useState(-Infinity)
  const [fxList, setFxList] = useState<PatchFxSpec[]>([])
  const drag = useRef<{ active: boolean; id: number; x: number; startYaw: number }>({
    active: false,
    id: -1,
    x: 0,
    startYaw: 0.92,
  })
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const stats = useMemo(() => cardStats(draft), [draft])
  const skillLabel = useMemo(() => skillLabelFor(draft.weapon, stats.element, false, draft.hero?.name, false), [draft.weapon, stats.element, draft.hero?.name])
  const attackLoadout = useRef({ weapon: draft.weapon, element: stats.element })

  // One strike per explicit press, with the same timing origin as its visual effects.
  useEffect(() => {
    if (reducedMotion || motion !== 'attack') return
    if (attackLoadout.current.weapon !== draft.weapon || attackLoadout.current.element !== stats.element) {
      setFxList([])
      setMotion('idle')
      return
    }
    const timers: number[] = []
    const triggerStrike = () => {
      const now = motionAt
      const atkFx = attackEffectFor(draft.weapon, stats.element, false)
      setAttackAt(now)
      const travelDuration = atkFx.beam ? .65 : .48
      const hitDelay = releaseMs + (atkFx.travel && !atkFx.beam ? 1000 * travelDuration : 0)
      const fxId = `prev-fx-${now}`
      timers.push(
        window.setTimeout(() => {
          setFxList([
            atkFx.travel
              ? {
                  id: fxId,
                  effect: atkFx.effect,
                  palette: atkFx.palette,
                  beam: atkFx.beam,
                  sourceSlot: 'workshop-preview',
                  size: 'small',
                  from: [HERO_POS[0], HERO_POS[1] + .76, HERO_POS[2]],
                  to: DUMMY_TARGET,
                  travelDuration,
                  loop: !atkFx.beam,
                }
              : {
                  id: fxId,
                  effect: atkFx.effect,
                  palette: atkFx.palette,
                  size: 'small',
                  position: [DUMMY_POS[0] - 0.14, 0.62, 0.12],
                  loop: false,
                },
          ])
        }, releaseMs),
      )
      timers.push(
        window.setTimeout(() => {
          setDummyHitAt(performance.now())
        }, hitDelay),
      )
      timers.push(
        window.setTimeout(() => {
          setFxList((cur) => cur.filter((x) => x.id !== fxId))
        }, hitDelay + 620),
      )
    }
    triggerStrike()
    timers.push(window.setTimeout(() => setMotion('idle'), 1800))
    return () => {
      timers.forEach(clearTimeout)
    }
  }, [draft.weapon, stats.element, reducedMotion,motion,motionAt])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = { active: true, id: e.pointerId, x: e.clientX, startYaw: yaw }
    e.currentTarget.setPointerCapture(e.pointerId)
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
    setYaw(creator ? .25 : .92)
    setZoom(1)
  }

  const actorSlots = useMemo<ActorSlot[]>(
    () => [
      {
        id: 'workshop-preview',
        aimAt: DUMMY_TARGET,
        shieldBash: false,
        draft,
        position: creator ? [0, .02, 0] : HERO_POS,
        yaw,
        pitch: 0,
        scale: 0.96,
        spin: false,
        attackAt: motion==='attack' ? attackAt : undefined,
        hurtAt: motion==='hit' ? motionAt : undefined,
        cheerAt: motion==='dance' ? motionAt : undefined,
      },
    ],
    [draft, yaw, attackAt,motion,motionAt,creator],
  )

  const dummySpec = useMemo(
    () => ({
      position: DUMMY_POS,
      yaw: -1.12,
      scale: 0.34,
      hitAt: dummyHitAt,
    }),
    [dummyHitAt],
  )

  return <div className={creator ? 'avatar-preview' : undefined}>
    {creator && <div className="avatar-camera">
      <div role="group" aria-label="Kuvakulma">
        {([['Etu', 0], ['Sivu', Math.PI/2], ['Taka', Math.PI]] as const).map(([name, angle]) =>
          <button className="avatar-creator-button" type="button" key={name} onClick={() => setYaw(angle)}>{name}</button>)}
      </div>
      <label>Zoom <input type="range" min={1} max={2.25} step={.05} value={zoom} onChange={event => setZoom(event.target.valueAsNumber)} /></label>
    </div>}
    <div
      className={`hero-3d-box${creator ? ' avatar-turntable' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      title="Vedä sivuttain pyörittääksesi hahmoa 360° · tuplaklikkaa palauttaaksesi"
    >
      <div className="hero-3d-name">{label}</div>
      {!creator && <div className="hero-3d-skill-tag">{skillLabel}</div>}
      <PreviewBoundary>
        <Canvas
          dpr={[1, 1.25]}
          gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0)
            gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
          }}
        >
          <PreviewCamera creator={creator} zoom={zoom} />
          <ambientLight intensity={1.9} color="#faf4ff" />
          <directionalLight position={[2, 4, 5]} intensity={3.2} color="#ffffff" />
          <directionalLight position={[-3, 2, 3]} intensity={1.7} color="#eee4ff" />
          <directionalLight position={[0, 3, -4]} intensity={1.9} color="#cdb8ff" />
          <MiniPlinth x={creator ? 0 : HERO_POS[0]} color="#4bf7c8" />
          {!creator && <MiniPlinth x={DUMMY_POS[0]} color="#f27b8e" />}
          {(!creator || actorSlots.some(slot => !usesPlayerGaussian(slot))) && <Suspense fallback={null}>
            <InkActors
              actors={actorSlots}
              practiceDummy={creator ? undefined : dummySpec}
              showBoss={false}
              pixelRows={520}
              reducedMotion={reducedMotion}
            />
            <SplatFxList effects={fxList} reducedMotion={reducedMotion} />
          </Suspense>}
          <Suspense fallback={null}>
            <ArenaArtLayer kind="actors" renderOrder={4}>
              {actorSlots.filter(usesPlayerGaussian).map(slot =>
                <PlayerGaussian key={slot.id} slot={slot} reducedMotion={reducedMotion} />)}
            </ArenaArtLayer>
          </Suspense>
        </Canvas>
      </PreviewBoundary>
      {!creator && <div role="group" aria-label="Hahmon liike" style={{position:'absolute',bottom:24,left:6,display:'flex',gap:4,zIndex:2}}
        onPointerDown={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()}>
        {([['idle','Lepo'],['attack','Isku'],['hit','Osuma'],['dance','Tanssi']] as const).map(([id,name])=>
          <button type="button" key={id} aria-pressed={motion===id} onClick={()=>{
            if (id === 'attack') attackLoadout.current = { weapon: draft.weapon, element: stats.element }
            setMotion(id); setMotionAt(performance.now()); setFxList([])
          }}>{name}</button>)}
      </div>}
      <span className="hero-3d-caption">
        {creator ? 'Pyöritä hahmoa vetämällä' : previewing ? `Esikatselu: ${previewing}` : 'Harjoitusvartija · Vedä sivuttain pyörittääksesi 360°'}
      </span>
    </div>
  </div>
}
