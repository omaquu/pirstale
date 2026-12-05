import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { CanvasTexture, MathUtils, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { Block, RoomFurniture, RouletteTable } from './RoomFurniture'
import { CasinoShell, SlotCabinet } from './CasinoStage'
import MerchantActor from './MerchantActor'
import { CabinetReels, CasinoLever, CasinoPlaque, CasinoStation, type CasinoGame } from './CasinoControls'

const art = `${import.meta.env.BASE_URL}cards/market/`
type Room = 'battle' | 'shop' | 'inventory' | 'market' | 'slots'
const palettes = {
  shop: '#281729', market: '#241e2e', inventory: '#222630', slots: '#35172a',
} as const

class SceneBoundary extends Component<{ children: ReactNode; onFailure?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure?.() }
  render() { return this.state.failed ? null : this.props.children }
}

function Relief({ name }: { name: string }) {
  const [color, depth] = useTexture([`${art}${name}.webp`, `${art}${name}-depth.webp`])
  color.colorSpace = SRGBColorSpace
  const mesh = useRef<Mesh>(null)
  const { width, height } = useThree((s) => s.viewport)
  const image = color.image as HTMLImageElement
  const aspect = image.width / image.height
  const h = Math.max(height, width / aspect)
  return <mesh ref={mesh}>
    <planeGeometry args={[h * aspect * 1.035, h * 1.035, 96, 64]} />
    <meshStandardMaterial map={color} displacementMap={depth} displacementScale={.5} displacementBias={-.15}
      emissiveMap={color} emissive="white" emissiveIntensity={.76} roughness={1} />
  </mesh>
}

const wheelOrder = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]
const sectorAngle = 2 * Math.PI / wheelOrder.length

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

function RouletteWheel({ number, rolling }: { number?: number; rolling: boolean }) {
  const wheel = useRef<Group>(null)
  const ball = useRef<Mesh>(null)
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
  return <group>
    <mesh><cylinderGeometry args={[1.3,1.08,.22,80]}/><meshStandardMaterial color="#6a3129" roughness={.3}/></mesh>
    <group ref={wheel} position={[0,.13,0]}>
      <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[1.22,80]}/><meshStandardMaterial color="#412b30" roughness={.4}/></mesh>
      {wheelOrder.map((n,i) => <mesh key={n} rotation={[-Math.PI/2,0,0]} position={[0,.014,0]}>
        <ringGeometry args={[.68,1.11,4,1,-(i+1)*sectorAngle,sectorAngle-.017]}/>
        <meshBasicMaterial color={n === 0 ? '#217253' : i % 2 ? '#902c39' : '#17151d'}/></mesh>)}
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
    roulette: { eye: [1.81, 3.28, 4.65], look: [1.23, 1.25, -.48] },
  },
} satisfies Record<SpatialRoom, Record<string, Tripod>>
const compactCasinoShots = {
  hall: { eye: [.22, 2.85, 10.1], look: [.18, 1.18, -.82] },
  machine: shots.slots.machine,
  roulette: { eye: [2.26, 3.55, 5.2], look: [1.58, 1.28, -.48] },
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
  return <mesh position={[0, 3.3, -6.5]}>
    <planeGeometry args={[width,9.5,72,48]}/>
    <meshStandardMaterial map={color} displacementMap={depth} displacementScale={name === 'merchant-interior' ? .67 : .31}
      emissiveMap={color} emissive="white" emissiveIntensity={.56} roughness={1}/>
  </mesh>
}

function CasinoFloor({ game, number }: { game: CasinoGame; number?: number }) {
  const { station, select, symbols, spinning, rolling, disabled, spin, bet } = game
  const compact = useThree(state => state.size.width < 630)
  const redX = compact ? .1 : -1.42
  const blackX = compact ? 1.26 : -.02
  const plaqueWidth = compact ? 1.11 : 1.32
  return <>
    <CasinoStation position={[-2.45,0,-1.07]} rotation={[0,.15,0]} label="Hedelmäpeli"
      active={station === 'machine'} onPick={() => select('machine')}>
      <SlotCabinet />
      <CabinetReels symbols={symbols} spinning={spinning} />
      {station === 'machine' && <>
        <group position={[-.1,1.3,0]}><CasinoLever spinning={spinning} disabled={disabled} onPick={spin} /></group>
        <CasinoPlaque text="Pyöräytä · 1 kulta" position={[0,.49,.59]} width={1.42} disabled={disabled} onPick={spin} />
      </>}
    </CasinoStation>
    <CasinoStation position={[1.3,0,-.36]} rotation={[0,-.17,0]} label="Ruletti"
      active={station === 'roulette'} onPick={() => select('roulette')}>
      <RouletteTable><RouletteWheel number={number} rolling={rolling} /></RouletteTable>
      <MerchantActor source={art + 'roulette-dealer.webp'} position={[.3, 1.58, -1.17]} height={2.1} idle={false} />
      {station === 'roulette' && <>
        <CasinoPlaque text="◆ Punainen · 1" tint="#893449" position={[redX, .99, 1.07]} width={plaqueWidth} disabled={disabled} onPick={() => bet('red')} />
        <CasinoPlaque text="◆ Musta · 1" tint="#342c41" position={[blackX, .99, 1.07]} width={plaqueWidth} disabled={disabled} onPick={() => bet('black')} />
      </>}
    </CasinoStation>
  </>
}

function Interior({ room, destination, casino, number, onReady, onSettled }: {
  room: SpatialRoom; destination: Tripod; casino?: CasinoGame; number?: number; onReady?: () => void; onSettled?: () => void
}) {
  const compact = useThree(state => state.size.width < 630)
  const cameraShot = compact && casino ? compactCasinoShots[casino.station ?? 'hall'] : destination
  return <>
    <color attach="background" args={[palettes[room]]} />
    {room === 'slots' ? <CasinoShell art={art} /> : <RoomBackdrop name={room === 'shop' ? 'merchant-interior' : 'hall-'+room} />}
    <RoomFurniture room={room} art={art}/>
    {room === 'slots' && casino && <CasinoFloor game={casino} number={number} />}
    <RoomCamera entry={room === 'shop' ? shopEntrance : entrance} destination={cameraShot} onReady={onReady} onSettled={onSettled} />
  </>
}

function CameraMotion() {
  const aim = useRef({x:0,y:0})
  const { invalidate } = useThree()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = (e: PointerEvent) => { aim.current = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }; invalidate() }
    window.addEventListener('pointermove', move, {passive:true})
    return () => window.removeEventListener('pointermove', move)
  }, [invalidate])
  useFrame(({camera},dt) => {
    const x = aim.current.x * .22, y = aim.current.y * .12
    camera.position.x = MathUtils.damp(camera.position.x,x,5,dt)
    camera.position.y = MathUtils.damp(camera.position.y,y,5,dt)
    camera.lookAt(0,0,0)
    if (Math.abs(camera.position.x-x) > .001 || Math.abs(camera.position.y-y) > .001) invalidate()
  })
  return null
}

export function RoomStage({ room, shot, casino, number, onReady, onFailure, onSettled }: {
  room: Room; shot?: string; casino?: CasinoGame; number?: number; onReady?: () => void; onFailure?: () => void; onSettled?: () => void
}) {
  const flat = room === 'battle'
  const roomShots: Record<string, Tripod> = flat ? {} : shots[room]
  const destination = (shot && roomShots[shot]) || Object.values(roomShots)[0] || entrance
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const camera = useMemo(() => ({
    position: flat ? [0, 0, 6.6] as Tripod['eye'] : room === 'shop' ? shopEntrance.eye : entrance.eye,
    fov: 42,
  }), [flat, room])
  return <div className={'room-stage room-stage-'+room} aria-hidden="true">
    <SceneBoundary onFailure={onFailure}><Canvas frameloop={!reduced && room === 'shop' ? 'always' : 'demand'}
      camera={camera} dpr={[1, room === 'shop' ? 2 : 1.5]} fallback={null}>
      <ambientLight intensity={flat ? .8 : 1.3}/><directionalLight position={[2,4,5]} intensity={flat ? .48 : 2.4}/>
      {!flat && <pointLight position={[-2,2,-1]} color="#f0ae76" intensity={12} distance={6}/>}
      <Suspense fallback={null}>
        {flat ? <Relief name="raid-lobby" />
          : <Interior room={room} destination={destination} casino={casino} number={number} onReady={onReady} onSettled={onSettled}/>}
      </Suspense>
      {flat && <CameraMotion/>}
    </Canvas></SceneBoundary>
  </div>
}
