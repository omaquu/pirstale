import { Component, Suspense, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
import { DuelHall, type DuelTableState } from './duel/DuelHall'
import type { VaultContents } from './VaultPrints'

const art = `${import.meta.env.BASE_URL}cards/market/`
type Room = 'shop' | 'inventory' | 'market' | 'slots' | 'duel'
const palettes = {
  shop: '#281729', market: '#241e2e', inventory: '#222630', slots: '#35172a', duel: '#09070c',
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
/** Where the Casino intro starts: high above the door, then a slow glide down into the hall. */
const casinoIntro: Tripod = { eye: [.1, 5.6, 15.5], look: [.1, 1.9, -1.2] }
const shots = {
  shop: { counter: { eye: [.60, 1.8, 4.05], look: shopEntrance.look } },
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
    hall: { eye: [.1, 2.65, 8.6], look: [.12, 1.21, -.85] },
    machine: { eye: [-2.5, 1.8, 3.15], look: [-2.95, 1.35, -.8] },
    roulette: { eye: [1.14, 3.3, 3.25], look: [1.12, 1.22, -.4] },
    // Close-up of the roulette dealer for the test table's hall preview.
    dealer: { eye: [1.76, 2.16, -.2], look: [1.8, 2.02, -1.57] },
  },
  // The duel table: the challenger's row nearest the camera, the challenged player's across the table.
  duel: {
    table: { eye: [0, 2.75, 2.55], look: [0, .78, -.08] },
    challenger: { eye: [0, 2.05, 2.2], look: [0, .8, .55] },
    challenged: { eye: [0, 2, 1.15], look: [0, .85, -.68] },
    side: { eye: [4.1, 2.35, .55], look: [0, .82, 0] },
  },
} satisfies Record<SpatialRoom, Record<string, Tripod>>
const compactCasinoShots = {
  hall: { eye: [.22, 2.85, 10.1], look: [.18, 1.18, -.82] },
  machine: shots.slots.machine,
  roulette: { eye: [1.15, 4.3, 4.75], look: [1.13, 1.22, -.38] },
} satisfies Record<'hall' | NonNullable<CasinoGame['station']>, Tripod>
/** Move a duel shot back along its line of sight until the whole table (3.6 m wide) fits across a narrow screen. */
function fitDuelShot(shot: Tripod, aspect: number): Tripod {
  const halfFov = MathUtils.degToRad(42 / 2)
  const halfWidth = Math.atan(Math.tan(halfFov) * aspect)
  const eye = new Vector3(...shot.eye), look = new Vector3(...shot.look)
  const distance = eye.distanceTo(look)
  // Stay inside the hall: a tall portrait screen crops the table edges instead.
  const needed = Math.min(6.2, 2.05 / Math.tan(halfWidth))
  if (needed <= distance) return shot
  const fitted = look.clone().add(eye.sub(look).multiplyScalar(needed / distance))
  return { eye: fitted.toArray() as Tripod['eye'], look: shot.look }
}
const duelEntrance: Tripod = { eye: [0, 3.6, 7.5], look: [0, .9, -.5] }

function RoomCamera({ entry, destination, onReady, onSettled, tuned = false, hold = false }: {
  entry: Tripod; destination: Tripod; onReady?: () => void; onSettled?: () => void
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
    const glide = intro.current ? 4.2 : 1.35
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

function Interior({ room, destination, casino, number, vault, duel, shot, onReady, onSettled, hold }: {
  room: SpatialRoom; destination: Tripod; casino?: CasinoGame; number?: number; vault?: VaultContents; duel?: DuelTableState; shot?: string;
  onReady?: () => void; onSettled?: () => void; hold?: boolean
}) {
  const compact = useThree(state => state.size.width < 630)
  const aspect = useThree(state => Math.round(state.size.width / Math.max(1, state.size.height) * 20) / 20)
  // The whole table fits the overview; the close shots may crop at the sides.
  const duelShot = useMemo(() => room === 'duel' && (shot ?? 'table') === 'table' ? fitDuelShot(destination, aspect) : destination, [room, shot, destination, aspect])
  const cameraShot = compact && casino ? compactCasinoShots[casino.station ?? 'hall'] : duelShot
  return <>
    <color attach="background" args={[palettes[room]]} />
    {room === 'slots' ? casino && <CasinoRoom game={casino} number={number} />
      : room === 'duel' ? <DuelHall duel={duel} />
      : room === 'market' ? <AuctionHall />
      : room === 'inventory' ? <SplatInterior profile="vault" cloud={getVaultHallCloud} lights={VAULT_LIGHTS} background="#081614" />
      : <SplatInterior profile="shop" cloud={getShopHallCloud} lights={SHOP_LIGHTS} background="#0c0610" />}
    {room !== 'duel' && <RoomFurniture room={room} art={art} vault={vault} />}
    <RoomCamera entry={room === 'shop' ? shopEntrance : room === 'slots' ? casinoIntro : room === 'duel' ? duelEntrance : entrance} destination={cameraShot}
      onReady={onReady} onSettled={onSettled} tuned hold={room === 'slots' && hold} />
    <CasinoScreenEffects />
  </>
}

export function RoomStage({ room, shot, casino, number, vault, duel, onReady, onFailure, onSettled, hold }: {
  room: Room; shot?: string; casino?: CasinoGame; number?: number; vault?: VaultContents; duel?: DuelTableState;
  onReady?: () => void; onFailure?: () => void; onSettled?: () => void
  /** Keep the camera at the entry shot until the room has loaded behind a loading screen. */
  hold?: boolean
}) {
  const [rendered, setRendered] = useState(false)
  const roomShots: Record<string, Tripod> = shots[room]
  const destination = (shot && roomShots[shot]) || Object.values(roomShots)[0] || entrance
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const camera = useMemo(() => ({
    position: room === 'shop' ? shopEntrance.eye : room === 'slots' ? casinoIntro.eye : room === 'duel' ? duelEntrance.eye : entrance.eye,
    fov: 42,
  }), [room])
  const hasRoomShadows = room !== 'slots' && room !== 'duel'
  return <div className={'room-stage room-stage-'+room} data-rendered={rendered} aria-hidden="true">
    <SceneBoundary onFailure={onFailure}><Canvas frameloop={!reduced ? 'always' : 'demand'}
      camera={camera} shadows={hasRoomShadows || room === 'slots' ? 'soft' : false} dpr={[1, 1.5]} fallback={null}>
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
        <Interior room={room} destination={destination} casino={casino} number={number} vault={vault} duel={duel} shot={shot}
          onReady={() => { setRendered(true); onReady?.() }} onSettled={onSettled} hold={hold} />
      </Suspense>
    </Canvas></SceneBoundary>
  </div>
}
