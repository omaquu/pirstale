import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { MathUtils, SRGBColorSpace, type Group, type Mesh } from 'three'

const art = `${import.meta.env.BASE_URL}cards/market/`
type Room = 'battle' | 'shop' | 'inventory' | 'market' | 'slots' | 'cabinet'
type Station = 'machine' | 'roulette'
const palettes = {
  market: ['#30324e', '#e3b476'], inventory: ['#221e38', '#83cccb'], slots: ['#35172a', '#f4ad59'],
} as const

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

function Relief({ name, contain }: { name: string; contain: boolean }) {
  const [color, depth] = useTexture([`${art}${name}.webp`, `${art}${name}-depth.webp`])
  color.colorSpace = SRGBColorSpace
  const mesh = useRef<Mesh>(null)
  const { width, height } = useThree((s) => s.viewport)
  const image = color.image as HTMLImageElement
  const aspect = image.width / image.height
  const h = (contain ? Math.min : Math.max)(height, width / aspect)
  return <mesh ref={mesh}>
    <planeGeometry args={[h * aspect * 1.035, h * 1.035, 96, 64]} />
    <meshStandardMaterial map={color} displacementMap={depth} displacementScale={contain ? .18 : .5} displacementBias={-.15}
      emissiveMap={color} emissive="white" emissiveIntensity={.76} roughness={1} transparent={contain} />
  </mesh>
}

function Block({ pos, size, color, metal = false }: { pos: [number, number, number]; size: [number, number, number]; color: string; metal?: boolean }) {
  return <mesh position={pos}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={metal ? .4 : .78} metalness={metal ? .38 : .05} /></mesh>
}

const wheelOrder = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]
const sectorAngle = 2 * Math.PI / wheelOrder.length

function RouletteWheel({ number }: { number?: number }) {
  const wheel = useRef<Group>(null)
  const ball = useRef<Mesh>(null)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useFrame((_, dt) => {
    if (!wheel.current || !ball.current) return
    if (number === undefined) {
      if (!reduced) wheel.current.rotation.y += dt * .16
    } else {
      const target = (wheelOrder.indexOf(number) + .5) * sectorAngle - Math.PI / 2
      const delta = Math.atan2(Math.sin(target-wheel.current.rotation.y), Math.cos(target-wheel.current.rotation.y))
      wheel.current.rotation.y += reduced ? delta : delta * (1 - Math.exp(-dt*3))
    }
    const a = number === undefined ? wheel.current.rotation.y * -2 : Math.PI / 2
    ball.current.position.set(.91*Math.cos(a),.22,.91*Math.sin(a))
  })
  return <group position={[0,-.12,0]} rotation={[.35,0,0]}>
    <mesh><cylinderGeometry args={[1.3,1.08,.22,80]}/><meshStandardMaterial color="#6a3129" roughness={.3}/></mesh>
    <group ref={wheel} position={[0,.13,0]}>
      <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[1.22,80]}/><meshStandardMaterial color="#412b30" roughness={.4}/></mesh>
      {wheelOrder.map((n,i) => <mesh key={n} rotation={[-Math.PI/2,0,0]} position={[0,.014,0]}>
        <ringGeometry args={[.68,1.11,4,1,-(i+1)*sectorAngle,sectorAngle-.017]}/>
        <meshBasicMaterial color={n === 0 ? '#217253' : i % 2 ? '#902c39' : '#17151d'}/></mesh>)}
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

function Interior({ room, select, number }: { room: keyof typeof palettes; select?: (id: Station) => void; number?: number }) {
  const width = useThree(state => state.viewport.width)
  const stationScale = Math.min(1, width / 7.6)
  const [wall, trim] = palettes[room]
  return <>
    <color attach="background" args={[wall]} />
    <group position={[0,0,-2.8]} scale={1.5}><Relief name={'hall-'+room} contain={false} /></group>
    {room === 'market' && <group position={[0,-1.58,-1]} scale={.65}>
      {[0,1,2].map((n) => <Block key={n} pos={[0,n*.22,-n*.35]} size={[11-n*.65,.22,2.1]} color={n === 2 ? '#966739' : wall} />)}
      {[-3.4,0,3.4].map((x,i) => <group key={x} position={[x,.78,-.45]}>
        <Block pos={[0,0,0]} size={[1.4,.95,1]} color="#47394b" /><Block pos={[0,.53,0]} size={[1.52,.13,1.13]} color={trim} metal />
        <mesh position={[0,1.2,0]} rotation={[0,.36,0]}><octahedronGeometry args={[.48+i*.09]} /><meshStandardMaterial color={['#ba8feb','#e69d64','#75babe'][i]} metalness={.45} roughness={.19}/></mesh>
      </group>)}
    </group>}
    {room === 'inventory' && <group position={[0,-1.8,.15]}><Block pos={[0,0,0]} size={[5.6,.68,1.45]} color="#504156"/><Block pos={[0,.39,0]} size={[5.8,.12,1.6]} color={trim} metal /></group>}
    {room === 'slots' && <group scale={stationScale}>
      <group position={[-1.95,-.22,-.25]} onClick={() => select?.('machine')}>
        <Block pos={[0,-.4,-.23]} size={[1.58,1.75,.69]} color="#9d683d" />
        <group scale={[.43,.43,.43]} position={[0,.03,.19]}><CabinetFace /></group>
      </group>
      <group position={[1.65,-.45,.2]} onClick={() => select?.('roulette')}>
        <mesh position={[0,-.97,0]}><cylinderGeometry args={[.26,.52,1.23,32]}/><meshStandardMaterial color="#5b3832"/></mesh>
        <mesh position={[0,-.36,0]}><cylinderGeometry args={[1.4,1.31,.13,64]}/><meshStandardMaterial color="#342d38"/></mesh>
        <RouletteWheel number={number}/>
      </group>
    </group>}
  </>
}

function CabinetFace() {
  const [color, depth] = useTexture([art+'cabinet.webp', art+'cabinet-depth.webp'])
  color.colorSpace = SRGBColorSpace
  return <mesh><planeGeometry args={[3.9,5.3,64,80]}/><meshStandardMaterial transparent map={color} displacementMap={depth} displacementScale={.34} emissive="white" emissiveMap={color} emissiveIntensity={.6}/></mesh>
}

function CameraMotion({ flat }: { flat: boolean }) {
  const aim = useRef({x:0,y:0})
  const { invalidate } = useThree()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = (e: PointerEvent) => { aim.current = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }; invalidate() }
    window.addEventListener('pointermove', move, {passive:true})
    return () => window.removeEventListener('pointermove', move)
  }, [invalidate])
  useFrame(({camera},dt) => {
    const x = aim.current.x * (flat ? .22 : .39), y = aim.current.y * .12
    camera.position.x = MathUtils.damp(camera.position.x,x,5,dt)
    camera.position.y = MathUtils.damp(camera.position.y,y + (flat ? 0 : .3),5,dt)
    camera.lookAt(0,0,flat ? 0 : -1.6)
    if (Math.abs(camera.position.x-x) > .001 || Math.abs(camera.position.y-y-(flat ? 0 : .3)) > .001) invalidate()
  })
  return null
}

export function RoomStage({ room, select, number }: { room: Room; select?: (id: Station) => void; number?: number }) {
  const flat = room === 'battle' || room === 'shop' || room === 'cabinet'
  return <div className={'room-stage room-stage-'+room} aria-hidden="true">
    <SceneBoundary><Canvas frameloop={room === 'slots' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'always' : 'demand'}
      camera={{position:[0,flat ? 0 : .3,6.6],fov:42}} dpr={[1,1.5]} fallback={null}>
      <ambientLight intensity={flat ? .8 : 1.4}/><directionalLight position={[2,4,5]} intensity={flat ? .48 : 3.2}/>
      <Suspense fallback={null}>{flat ? <Relief name={room === 'battle' ? 'raid-lobby' : room === 'shop' ? 'merchant-interior' : 'cabinet'} contain={room === 'cabinet'}/> : <Interior room={room} select={select} number={number}/>}</Suspense>
      <CameraMotion flat={flat}/>
    </Canvas></SceneBoundary>
  </div>
}
