import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCursor, useTexture } from '@react-three/drei'
import { CanvasTexture, MathUtils, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { Block, RoomFurniture, RouletteTable } from './RoomFurniture'
import { CasinoShell, SlotCabinet } from './CasinoStage'
import MerchantActor from './MerchantActor'
import { CabinetReels, CasinoLever, CasinoStation, type CasinoGame } from './CasinoControls'
import { rouletteColor, rouletteWheelOrder as wheelOrder } from './roulette.mjs'
import { RouletteFelt } from './RouletteFelt'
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

const sectorAngle = 2 * Math.PI / wheelOrder.length
const pocketSwatches = { green: '#217253', red: '#902c39', black: '#17151d' }

function createPocketLabels() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff2d5'
  ctx.font = 'bold 16px Georgia'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  wheelOrder.forEach((number, index) => {
    const angle = (index + .5) * sectorAngle
    ctx.save()
    ctx.translate(256 + Math.cos(angle) * 167, 256 + Math.sin(angle) * 167)
    ctx.rotate(angle + Math.PI / 2)
    ctx.fillText(String(number), 0, 0)
    ctx.restore()
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function RouletteWheel({ number, rolling, onSpin }: { number?: number; rolling: boolean; onSpin?: () => void }) {
  const wheel = useRef<Group>(null)
  const ball = useRef<Mesh>(null)
  const [hovered, setHovered] = useState(false)
  useCursor(Boolean(onSpin && hovered))
  const flight = useRef({ angle: Math.PI / 2, radius: .91, height: .22 })
  const labels = useMemo(createPocketLabels, [])
  useEffect(() => () => labels.dispose(), [labels])
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useFrame(({ invalidate }, elapsed) => {
    if (!wheel.current || !ball.current) return
    const dt = Math.min(elapsed, .05)
    const position = flight.current
    if (rolling && !reduced) {
      wheel.current.rotation.y += dt * 2.5
      position.angle -= dt * 6
      position.radius = MathUtils.damp(position.radius, 1.15, 5, dt)
      position.height = MathUtils.damp(position.height, .265, 5, dt)
      invalidate()
    } else if (number !== undefined) {
      const pocket = (wheelOrder.indexOf(number) + .5) * sectorAngle
      const delta = pocket - Math.PI / 2 - wheel.current.rotation.y
      const wheelTurn = Math.atan2(Math.sin(delta), Math.cos(delta))
      const follow = reduced ? 1 : 1 - Math.exp(-dt * 5)
      wheel.current.rotation.y += wheelTurn * follow
      const difference = pocket - wheel.current.rotation.y - position.angle
      const ballTurn = Math.atan2(Math.sin(difference), Math.cos(difference))
      position.angle += ballTurn * follow
      position.radius = MathUtils.lerp(position.radius, .91, follow)
      position.height = MathUtils.lerp(position.height, .22, follow)
      if (!reduced && Math.abs(wheelTurn) + Math.abs(ballTurn) + Math.abs(position.radius - .91) > .003) invalidate()
    } else {
      position.radius = MathUtils.damp(position.radius, .91, 4, dt)
      position.height = MathUtils.damp(position.height, .22, 4, dt)
      if (Math.abs(position.radius - .91) > .003) invalidate()
    }
    ball.current.position.set(position.radius * Math.cos(position.angle), position.height, position.radius * Math.sin(position.angle))
  })
  return <group onPointerOver={onSpin ? event => { event.stopPropagation(); setHovered(true) } : undefined}
    onPointerOut={onSpin ? () => setHovered(false) : undefined}
    onClick={onSpin ? event => { event.stopPropagation(); onSpin() } : undefined}>
    <mesh><cylinderGeometry args={[1.3,1.08,.22,80]}/><meshStandardMaterial color="#6a3129" roughness={.3}/></mesh>
    <group ref={wheel} position={[0,.13,0]}>
      <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[1.22,80]}/><meshStandardMaterial color="#412b30" roughness={.4}/></mesh>
      {wheelOrder.map((n,i) => <mesh key={n} rotation={[-Math.PI/2,0,0]} position={[0,.014,0]}>
        <ringGeometry args={[.68,1.11,4,1,-(i+1)*sectorAngle,sectorAngle-.017]}/>
        <meshBasicMaterial color={pocketSwatches[rouletteColor(n)]}/></mesh>)}
      <mesh position={[0,.017,0]} rotation={[-Math.PI / 2,0,0]}>
        <planeGeometry args={[2.38,2.38]} />
        <meshBasicMaterial map={labels} transparent depthWrite={false} />
      </mesh>
    </group>
    {[.65,1.13,1.24].map(radius => <mesh key={radius} rotation={[Math.PI/2,0,0]} position={[0,.16,0]}>
      <torusGeometry args={[radius,.026,8,80]}/><meshStandardMaterial color="#d8ac68" metalness={.5} roughness={.25}/></mesh>)}
    <mesh position={[0,.22,0]}><coneGeometry args={[.57,.24,48]}/><meshStandardMaterial color="#936546" roughness={.36}/></mesh>
    <mesh position={[0,.41,0]}><cylinderGeometry args={[.058,.09,.38,16]}/><meshStandardMaterial color="#f0c271"/></mesh>
    {[0,Math.PI/2].map(angle => <group key={angle} position={[0,.51,0]} rotation={[0,angle,0]}>
      <Block pos={[0,0,0]} size={[.55,.046,.048]} color="#e4b872" metal/>
      {[-.27,.27].map(x => <mesh key={x} position={[x,0,0]}><sphereGeometry args={[.057,12,8]}/><meshStandardMaterial color="#e8c788"/></mesh>)}
    </group>)}
    <mesh ref={ball}><sphereGeometry args={[.052,16,12]}/><meshBasicMaterial color="#fff4dd"/></mesh>
  </group>
}

type SpatialRoom = keyof typeof palettes
type Tripod = { eye: [number, number, number]; look: [number, number, number] }
const entrance: Tripod = { eye: [-.85, 1.67, 8.5], look: [0, 1.35, -1.7] }
const shopEntrance: Tripod = { eye: [.24, 1.8, 4.05], look: [.62, 1.67, -1.25] }
const shots = {
  shop: { counter: { eye: [.60, 1.8, 4.05], look: shopEntrance.look } },
  market: {
    browse: { eye: [-.65, 1.8, 4.8], look: [0, 1.38, -1.3] },
    sell: { eye: [-2.9, 1.91, 2.8], look: [-2.17, 1.18, -.82] },
    own: { eye: [3.1, 1.91, 2.7], look: [2.26, 1.18, -.82] },
    inspect: { eye: [1.25, 2.03, 1.6], look: [0, 1.46, -2.05] },
  },
  inventory: {
    heroes: { eye: [-2.6, 1.88, 3.35], look: [-1.59, 1.36, -1.55] },
    gear: { eye: [-.16, 2.08, 2.25], look: [.07, 1.3, -1.51] },
    packs: { eye: [2.95, 1.91, 3.09], look: [1.75, 1.22, -1.54] },
  },
  slots: {
    hall: { eye: [.1, 2.65, 8.6], look: [.12, 1.21, -.85] },
    machine: { eye: [-1.94, 1.72, 2.84], look: [-2.42, 1.25, -.8] },
    roulette: { eye: [1.15, 4.03, 4.45], look: [1.12, 1.3, -.35] },
  },
} satisfies Record<SpatialRoom, Record<string, Tripod>>
const compactCasinoShots = {
  hall: { eye: [.22, 2.85, 10.1], look: [.18, 1.18, -.82] },
  machine: shots.slots.machine,
  roulette: { eye: [1.16, 5.1, 5.9], look: [1.13, 1.25, -.35] },
} satisfies Record<'hall' | NonNullable<CasinoGame['station']>, Tripod>

function RoomCamera({ entry, destination, onReady, onSettled }: {
  entry: Tripod; destination: Tripod; onReady?: () => void; onSettled?: () => void
}) {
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

  useFrame(({ camera }, dt) => {
    const move = track.current
    if (move.destination !== destination) {
      move.fromEye.copy(camera.position)
      move.fromLook.copy(currentLook.current)
      move.toEye.set(...destination.eye)
      move.toLook.set(...destination.look)
      move.destination = destination
      move.elapsed = 0
    }

    move.elapsed += Math.min(dt, .045)
    const t = reduced ? 1 : Math.min(1, move.elapsed / 1.35)
    const ease = t * t * (3 - 2 * t)
    camera.position.lerpVectors(move.fromEye, move.toEye, ease)
    currentLook.current.lerpVectors(move.fromLook, move.toLook, ease)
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

function RoomBackdrop({ name }: { name: string }) {
  const [color, depth] = useTexture([`${art}${name}.webp`, `${art}${name}-depth.webp`])
  color.colorSpace = SRGBColorSpace
  const image = color.image as HTMLImageElement
  const width = Math.max(19, 9.5 * image.width / image.height)
  return <mesh position={[0, 3.3, -6.5]} receiveShadow>
    <planeGeometry args={[width,9.5,72,48]}/>
    <meshStandardMaterial map={color} displacementMap={depth} displacementScale={name === 'merchant-interior' ? .67 : .31}
      emissiveMap={color} emissive="white" emissiveIntensity={.4} roughness={1}/>
  </mesh>
}

function CasinoFloor({ game, number }: { game: CasinoGame; number?: number }) {
  const { station, select, symbols, spinning, rolling, disabled, spin, wagers, placeRouletteBet, spinRoulette } = game
  const atRoulette = station === 'roulette'
  return <>
    <CasinoStation position={[-2.45,0,-1.07]} rotation={[0,.15,0]}
      active={station === 'machine'} onPick={() => select('machine')}>
      <SlotCabinet art={art} />
      <CabinetReels symbols={symbols} spinning={spinning} />
      <group position={[-.1,1.3,0]}>
        <CasinoLever spinning={spinning} disabled={disabled} onPick={station === 'machine' ? spin : undefined} />
      </group>
    </CasinoStation>
    <CasinoStation position={[1.3,0,-.36]} rotation={[0,-.17,0]}
      active={atRoulette} onPick={() => select('roulette')}>
      <RouletteTable felt={<RouletteFelt wagers={atRoulette ? wagers : []} onPlace={atRoulette ? placeRouletteBet : undefined} />}>
        <RouletteWheel number={number} rolling={rolling} onSpin={atRoulette ? spinRoulette : undefined} />
      </RouletteTable>
      <MerchantActor source={art + 'roulette-dealer.webp'} position={[.3, 1.54, -1.02]} height={3.08} idle={false} />
    </CasinoStation>
  </>
}

function Interior({ room, destination, casino, number, vault, onReady, onSettled }: {
  room: SpatialRoom; destination: Tripod; casino?: CasinoGame; number?: number; vault?: VaultContents;
  onReady?: () => void; onSettled?: () => void
}) {
  const compact = useThree(state => state.size.width < 630)
  const cameraShot = compact && casino ? compactCasinoShots[casino.station ?? 'hall'] : destination
  return <>
    <color attach="background" args={[palettes[room]]} />
    {room === 'slots' ? <CasinoShell art={art} /> : <RoomBackdrop name={room === 'shop' ? 'merchant-interior' : 'hall-'+room} />}
    <RoomFurniture room={room} art={art} vault={vault} />
    {room === 'slots' && casino && <CasinoFloor game={casino} number={number} />}
    <RoomCamera entry={room === 'shop' ? shopEntrance : entrance} destination={cameraShot} onReady={onReady} onSettled={onSettled} />
  </>
}

export function RoomStage({ room, shot, casino, number, vault, onReady, onFailure, onSettled }: {
  room: Room; shot?: string; casino?: CasinoGame; number?: number; vault?: VaultContents;
  onReady?: () => void; onFailure?: () => void; onSettled?: () => void
}) {
  const [rendered, setRendered] = useState(false)
  const roomShots: Record<string, Tripod> = shots[room]
  const destination = (shot && roomShots[shot]) || Object.values(roomShots)[0] || entrance
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const camera = useMemo(() => ({
    position: room === 'shop' ? shopEntrance.eye : entrance.eye,
    fov: 42,
  }), [room])
  const hasRoomShadows = room !== 'slots'
  return <div className={'room-stage room-stage-'+room} data-rendered={rendered} aria-hidden="true">
    <SceneBoundary onFailure={onFailure}><Canvas frameloop={!reduced && room === 'shop' ? 'always' : 'demand'}
      camera={camera} shadows={hasRoomShadows ? 'soft' : false} dpr={[1, room === 'shop' ? 2 : 1.5]} fallback={null}>
      <ambientLight intensity={hasRoomShadows ? .81 : 1.3} />
      <directionalLight color={hasRoomShadows ? '#ffe4c1' : '#ffffff'} position={hasRoomShadows ? [-3.6, 6, 3] : [2, 4, 5]}
        intensity={hasRoomShadows ? 2.05 : 2.4} castShadow={hasRoomShadows}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6}
        shadow-camera-top={5} shadow-camera-bottom={-5} shadow-camera-far={20}
        shadow-bias={-.00045} shadow-normalBias={.025} />
      <pointLight position={[-2,2,-1]} color="#f0ae76" intensity={12} distance={6}/>
      {hasRoomShadows && <pointLight position={[3.3, 2.7, -2]} color="#c999ef" intensity={8} distance={8} />}
      <Suspense fallback={null}>
        <Interior room={room} destination={destination} casino={casino} number={number} vault={vault}
          onReady={() => { setRendered(true); onReady?.() }} onSettled={onSettled} />
      </Suspense>
    </Canvas></SceneBoundary>
  </div>
}
