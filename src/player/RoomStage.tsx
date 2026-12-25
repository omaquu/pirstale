import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import { HalfFloatType, MathUtils, Spherical, Vector3 } from 'three'
import { getDevRenderSettings, useRenderSetting } from '../overlay/devRenderSettings'
import { ForegroundCrt } from '../overlay/ForegroundCrt'
import { ForegroundVhs } from '../overlay/ForegroundVhs'
import { RoomFurniture } from './RoomFurniture'
import type { CasinoGame } from './CasinoControls'
import { AuctionHall } from './auction/AuctionHall'
import { SplatInterior } from './rooms/SplatInterior'
import { getShopHallCloud, SHOP_LIGHTS } from './rooms/shopHallSceneData'
import { getVaultHallCloud, VAULT_LIGHTS } from './rooms/vaultHallSceneData'
import { CasinoRoom } from './casino/CasinoRoom'
import type { VaultContents } from './VaultPrints'

const art = `${import.meta.env.BASE_URL}cards/market/`
type Room = 'shop' | 'inventory' | 'market' | 'slots'
const palettes = {
  shop: '#281729', market: '#241e2e', inventory: '#222630', slots: '#35172a',
} as const

class SceneBoundary extends Component<{ children: ReactNode; onFailure?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure?.() }
  render() { return this.state.failed ? null : this.props.children }
}

type SpatialRoom = keyof typeof palettes
type Tripod = { eye: [number, number, number]; look: [number, number, number] }
const entrance: Tripod = { eye: [-.85, 1.67, 8.5], look: [0, 1.35, -1.7] }
const shopEntrance: Tripod = { eye: [.24, 1.8, 4.05], look: [.62, 1.67, -1.25] }
/** Where the Casino intro starts: inside the front entrance of the hall, gliding smoothly toward the tables without ever showing the outer box. */
const casinoIntro: Tripod = { eye: [-1.1, 3.0, 5.35], look: [.12, 1.25, -1.55] }
const shots = {
  shop: {
    counter: { eye: [.60, 1.8, 4.05], look: shopEntrance.look },
    packs: { eye: [-1.15, 1.88, 3.65], look: [-.35, 1.55, -1.35] },
    exchange: { eye: [1.45, 1.88, 3.35], look: [.85, 1.48, -1.45] },
    sell: { eye: [.15, 1.72, 2.85], look: [.55, 1.58, -1.25] },
    hall: { eye: [.10, 2.05, 5.15], look: [.20, 1.55, -1.35] },
  },
  market: {
    browse: { eye: [-.65, 1.8, 4.8], look: [0, 1.38, -1.3] },
    sell: { eye: [-2.9, 1.91, 2.8], look: [-2.17, 1.18, -.82] },
    own: { eye: [3.1, 1.91, 2.7], look: [2.26, 1.18, -.82] },
    inspect: { eye: [2.45, 2.03, 1.3], look: [1.5, 1.6, -2.3] },
  },
  inventory: {
    heroes: { eye: [-2.6, 1.88, 3.35], look: [-1.59, 1.36, -1.55] },
    gear: { eye: [-.16, 2.08, 2.25], look: [.07, 1.3, -1.51] },
    packs: { eye: [2.95, 1.91, 3.09], look: [1.75, 1.22, -1.54] },
  },
  slots: {
    hall: { eye: [.1, 2.38, 5.55], look: [.12, 1.05, -.85] },
    machine: { eye: [-2.5, 1.8, 3.15], look: [-2.95, 1.35, -.8] },
    roulette: { eye: [1.10, 3.55, 3.35], look: [1.08, 1.02, -.22] },
    claw: { eye: [-4.45, 1.74, 0.35], look: [-7.65, 1.48, 0.35] },
    wheel: { eye: [4.45, 1.74, 0.35], look: [7.65, 1.56, 0.35] },
    // Close-up of the roulette dealer for the test table's hall preview.
    dealer: { eye: [1.76, 2.16, -.2], look: [1.8, 2.02, -1.57] },
  },
} satisfies Record<SpatialRoom, Record<string, Tripod>>
const compactCasinoShots = {
  hall: { eye: [.18, 2.3, 5.85], look: [.16, .95, -.82] },
  machine: shots.slots.machine,
  roulette: { eye: [1.15, 4.3, 4.75], look: [1.13, 1.22, -.38] },
  claw: shots.slots.claw,
  wheel: shots.slots.wheel,
} satisfies Record<'hall' | NonNullable<CasinoGame['station']>, Tripod>
/** The Casino hall's inside (casinoHallSceneData HALL, minus a margin): the camera never leaves it once settled. */
const casinoBounds = { min: new Vector3(-8.1, .45, -4.6), max: new Vector3(8.1, 4.45, 5.9) }
/** Narrow windows widen the vertical field of view so the hall still fits side to side. */
const BASE_FOV = 42
const MIN_HORIZONTAL_FOV = 58
function fovFor(aspect: number) {
  const needed = 2 * Math.atan(Math.tan(MathUtils.degToRad(MIN_HORIZONTAL_FOV) / 2) / Math.max(aspect, .2))
  return MathUtils.clamp(MathUtils.radToDeg(needed), BASE_FOV, 78)
}

function RoomCamera({ entry, destination, onReady, onSettled, tuned = false, hold = false, bounds }: {
  entry: Tripod; destination: Tripod; onReady?: () => void; onSettled?: () => void
  /** Keep the camera inside the room once the intro glide has ended, and fit narrow windows. */
  bounds?: { min: Vector3; max: Vector3 }
  /** Wait at the entry shot (behind the loading screen); the first glide after it is the slow intro. */
  hold?: boolean
  /** Follow the Dev settings' camera angle, height, zoom and cinematic drift (the Casino). */
  tuned?: boolean
}) {
  const tuning = useRef({ yaw: 0, pitch: 40, zoom: 1, clock: 0, mouseX: 0, mouseY: 0, offset: new Vector3(), sphere: new Spherical() })
  const intro = useRef(hold)
  const { invalidate } = useThree()
  const currentLook = useRef(new Vector3(...entry.look))
  const track = useRef({
    destination: undefined as Tripod | undefined, elapsed: 0,
    fromEye: new Vector3(), fromLook: new Vector3(), toEye: new Vector3(), toLook: new Vector3(),
  })
  const rendered = useRef(false)
  const settled = useRef<Tripod | undefined>(undefined)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useLayoutEffect(() => { invalidate() }, [destination, invalidate])

  useFrame(({ camera, pointer }, dt) => {
    const move = track.current
    if (hold) {
      camera.position.set(...entry.eye)
      currentLook.current.set(...entry.look)
      camera.lookAt(currentLook.current)
      move.destination = undefined
      if (!rendered.current) {
        rendered.current = true
        onReady?.()
      }
      return
    }
    if (move.destination !== destination) {
      move.fromEye.copy(camera.position)
      move.fromLook.copy(currentLook.current)
      move.toEye.set(...destination.eye)
      move.toLook.set(...destination.look)
      move.destination = destination
      move.elapsed = 0
    }

    move.elapsed += Math.min(dt, .045)
    const glide = intro.current ? 2.4 : 1.35
    const t = reduced ? 1 : Math.min(1, move.elapsed / glide)
    if (t >= 1) intro.current = false
    const ease = t * t * (3 - 2 * t)
    camera.position.lerpVectors(move.fromEye, move.toEye, ease)
    currentLook.current.lerpVectors(move.fromLook, move.toLook, ease)
    if (tuned) {
      const cfg = getDevRenderSettings()
      const tune = tuning.current
      const step = Math.min(dt, 0.1)
      tune.yaw = MathUtils.damp(tune.yaw, cfg.cameraYaw, 10, step)
      tune.pitch = MathUtils.damp(tune.pitch, cfg.cameraPitch, 10, step)
      tune.zoom = MathUtils.damp(tune.zoom, cfg.cameraZoom, 10, step)
      const cinematic = cfg.cinematicCamera && !reduced
      if (cinematic) tune.clock += step
      // Orbit around the shot's focus: yaw turns, pitch raises or lowers, zoom moves closer.
      tune.sphere.setFromVector3(tune.offset.copy(camera.position).sub(currentLook.current))
      // A very slow, slight turn toward the mouse.
      const follow = reduced ? 0 : cfg.cameraMouseFollow
      tune.mouseX = MathUtils.damp(tune.mouseX, pointer.x * follow, 1.1, step)
      tune.mouseY = MathUtils.damp(tune.mouseY, pointer.y * follow, 1.1, step)
      tune.sphere.theta += MathUtils.degToRad(tune.yaw) + (cinematic ? Math.sin(tune.clock * 0.21) * 0.16 : 0) - tune.mouseX * 0.11
      tune.sphere.phi = MathUtils.clamp(tune.sphere.phi - MathUtils.degToRad(tune.pitch - 40)
        + (cinematic ? Math.sin(tune.clock * 0.16 + 0.6) * 0.04 : 0) + tune.mouseY * 0.05, 0.12, 1.55)
      tune.sphere.radius /= Math.max(0.3, tune.zoom * (cinematic ? 1.02 + Math.sin(tune.clock * 0.25) * 0.035 : 1))
      camera.position.copy(currentLook.current).add(tune.offset.setFromSpherical(tune.sphere))
    }
    if (bounds) camera.position.clamp(bounds.min, bounds.max)
    if (bounds && 'fov' in camera && 'aspect' in camera) {
      const fov = fovFor(camera.aspect)
      if (Math.abs(camera.fov - fov) > .01) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    }
    camera.lookAt(currentLook.current)
    if (!rendered.current) {
      rendered.current = true
      onReady?.()
    }
    if (t < 1) invalidate()
    else if (settled.current !== destination) {
      settled.current = destination
      onSettled?.()
    }
  })
  return null
}

/** The Dev settings' CRT and VHS screen effects, as in the raid. */
function CasinoScreenEffects() {
  const crt = useRenderSetting('crtEnabled')
  const vhs = useRenderSetting('vhsEnabled')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!crt && !vhs) return null
  return <EffectComposer depthBuffer multisampling={0} frameBufferType={HalfFloatType}>
    {vhs ? <ForegroundVhs reducedMotion={reduced} /> : <></>}
    {crt ? <ForegroundCrt /> : <></>}
  </EffectComposer>
}

function Interior({ room, destination, casino, number, vault, onReady, onSettled, hold }: {
  room: SpatialRoom; destination: Tripod; casino?: CasinoGame; number?: number; vault?: VaultContents;
  onReady?: () => void; onSettled?: () => void; hold?: boolean
}) {
  const compact = useThree(state => state.size.width < 630)
  const cameraShot = compact && casino ? compactCasinoShots[casino.station ?? 'hall'] : destination
  return <>
    <color attach="background" args={[palettes[room]]} />
    {room === 'slots' ? casino && <CasinoRoom game={casino} number={number} />
      : room === 'market' ? <AuctionHall />
      : room === 'inventory' ? <SplatInterior profile="vault" cloud={getVaultHallCloud} lights={VAULT_LIGHTS} background="#081614" />
      : <SplatInterior profile="shop" cloud={getShopHallCloud} lights={SHOP_LIGHTS} background="#0c0610" />}
    <RoomFurniture room={room} art={art} vault={vault} />
    <RoomCamera entry={room === 'shop' ? shopEntrance : room === 'slots' ? casinoIntro : entrance} destination={cameraShot}
      onReady={onReady} onSettled={onSettled} tuned hold={room === 'slots' && hold}
      bounds={room === 'slots' ? casinoBounds : undefined} />
    <CasinoScreenEffects />
  </>
}

function ReleaseWebGLOnUnmount() {
  const { gl } = useThree()
  useEffect(() => () => {
    gl.dispose()
    gl.forceContextLoss()
  }, [gl])
  return null
}

export function RoomStage({ room, shot, casino, number, vault, onReady, onFailure, onSettled, hold }: {
  room: Room; shot?: string; casino?: CasinoGame; number?: number; vault?: VaultContents;
  onReady?: () => void; onFailure?: () => void; onSettled?: () => void
  /** Keep the camera at the entry shot until the room has loaded behind a loading screen. */
  hold?: boolean
}) {
  const [rendered, setRendered] = useState(false)
  const roomShots: Record<string, Tripod> = shots[room]
  const destination = (shot && roomShots[shot]) || Object.values(roomShots)[0] || entrance
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const camera = useMemo(() => ({
    position: room === 'shop' ? shopEntrance.eye : room === 'slots' ? casinoIntro.eye : entrance.eye,
    fov: 42,
  }), [room])
  const hasRoomShadows = room !== 'slots'
  return <div className={'room-stage room-stage-'+room} data-rendered={rendered} aria-hidden="true">
    <SceneBoundary onFailure={onFailure}><Canvas frameloop={!reduced ? 'always' : 'demand'}
      camera={camera} shadows={hasRoomShadows || room === 'slots'} dpr={[1, 1.5]} fallback={null}>
      <ReleaseWebGLOnUnmount />
      <>
        <ambientLight intensity={hasRoomShadows ? .81 : 1.3} />
        <directionalLight color={hasRoomShadows ? '#ffe4c1' : '#ffffff'} position={hasRoomShadows ? [-3.6, 6, 3] : [2, 4, 5]}
          intensity={hasRoomShadows ? 2.05 : 2.4} castShadow={hasRoomShadows}
          shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6}
          shadow-camera-top={5} shadow-camera-bottom={-5} shadow-camera-far={20}
          shadow-bias={-.00045} shadow-normalBias={.025} />
        <pointLight position={[-2,2,-1]} color="#f0ae76" intensity={12} distance={6}/>
        {hasRoomShadows && <pointLight position={[3.3, 2.7, -2]} color="#c999ef" intensity={8} distance={8} />}
      </>
      <Suspense fallback={null}>
        <Interior room={room} destination={destination} casino={casino} number={number} vault={vault}
          onReady={() => { setRendered(true); onReady?.() }} onSettled={onSettled} hold={hold} />
      </Suspense>
    </Canvas></SceneBoundary>
  </div>
}
