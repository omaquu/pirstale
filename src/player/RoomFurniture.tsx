import { demoCard } from '../cards/card'
import { cardBack } from '../overlay/textures'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useTexture } from '@react-three/drei'
import { CanvasTexture, ExtrudeGeometry, RepeatWrapping, Shape, SRGBColorSpace, type Texture } from 'three'
import MerchantActor from './MerchantActor'

type Point = [number, number, number]
export function Block({ pos, size, color, metal = false, surface, relief }: {
  pos: Point; size: Point; color: string; metal?: boolean; surface?: Texture; relief?: Texture
}) {
  return <mesh position={pos}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} map={surface} bumpMap={relief} bumpScale={.025}
      roughness={metal ? .41 : .74} metalness={metal ? .45 : .04} />
  </mesh>
}

function DisplayCase({ position, color, wood, brass, dome = false, children }: {
  position: Point; color?: string; wood?: Texture; brass?: Texture; dome?: boolean; children?: ReactNode
}) {
  return <group position={position}>
    <Block pos={[0, .49, 0]} size={[1.48, .98, 1]} color={wood ? '#a28469' : '#34202b'} surface={wood} />
    <Block pos={[0, .52, .505]} size={[1.23, .62, .05]} color={wood ? '#caa88a' : '#694332'} surface={wood} />
    <Block pos={[0, .99, 0]} size={[1.62, .08, 1.12]} color={brass ? '#ecc686' : '#aa7742'} surface={brass} metal />
    <Block pos={[0, 1.04, 0]} size={[1.38, .025, .9]} color="#251629" />
    {children ?? <mesh position={[0, 1.36, 0]} rotation={[-.2, .14, .05]}>
      <boxGeometry args={[.45, .64, .04]} />
      <meshStandardMaterial color={color} metalness={.5} roughness={.22} emissive={color} emissiveIntensity={.18} />
    </mesh>}
    <mesh position={[0, dome ? 1.06 : 1.35, 0]} scale={dome ? [.69, .66, .43] : 1}>
      {dome ? <sphereGeometry args={[1, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        : <boxGeometry args={[1.4, .58, .92]} />}
      <meshPhysicalMaterial color="#b4d6ff" roughness={.17} transparent opacity={.13} depthWrite={false} />
    </mesh>
    {dome && <mesh position={[0, 1.065, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, .62, 1]}>
      <torusGeometry args={[.68, .017, 8, 48]} />
      <meshStandardMaterial color="#bc8b52" map={brass} roughness={.34} metalness={.54} />
    </mesh>}
  </group>
}

function DrawerWall({ x, wood, brass }: { x: number; wood: Texture; brass: Texture }) {
  return <group position={[x, 0, -3.1]} rotation={[0, -Math.sign(x) * .17, 0]}>
    <Block pos={[0, 1.44, 0]} size={[2.75, 2.88, .6]} color="#94785f" surface={wood} />
    {Array.from({ length: 16 }, (_, index) => {
      const px = (index % 4 - 1.5) * .65
      const py = Math.floor(index / 4) * .65 + .49
      return <group position={[px, py, .32]} key={index}>
        <Block pos={[0, 0, 0]} size={[.58, .55, .08]} color={index % 3 === 0 ? '#e5c7a2' : '#c4a283'} surface={brass} relief={brass} metal />
        <Block pos={[0, -.03, .061]} size={[.18, .043, .05]} color="#d2a66b" metal />
      </group>
    })}
  </group>
}

function Column({ position, color }: { position: Point; color: string }) {
  return <group position={position}>
    <Block pos={[0,.18,0]} size={[.65,.36,.65]} color={color}/>
    <mesh position={[0,1.98,0]}><cylinderGeometry args={[.24,.28,3.55,12]}/><meshStandardMaterial color={color} roughness={.7}/></mesh>
    <Block pos={[0,3.73,0]} size={[.67,.22,.67]} color="#8f6c55" />
    <mesh position={[0,2.77,.27]}><sphereGeometry args={[.085,12,8]}/><meshStandardMaterial color="#ffcc8d" emissive="#ffc36d" emissiveIntensity={2}/></mesh>
  </group>
}

function Counter({ art }: { art: string }) {
  const [surface, relief] = useTexture([art+'merchant-walnut.webp', art+'merchant-walnut-height.webp'])
  surface.colorSpace = SRGBColorSpace
  return <group position={[.43, 0, -.48]}>
    <WoodBlock surface={surface} relief={relief} pos={[0, .57, 0]} size={[3.9, 1.12, .96]} color="#65433d" />
    <WoodBlock surface={surface} relief={relief} pos={[0, 1.16, 0]} size={[4.06, .14, 1.11]} color="#c6a37b" horizontal />
    <Block pos={[0, 1.23, .57]} size={[4.03, .026, .037]} color="#ae824b" metal />
    {[-1.28, 0, 1.28].map(x => <group key={x} position={[x, .61, .479]}>
      <WoodBlock surface={surface} relief={relief} pos={[0, 0, .025]} size={[1.11, .75, .045]} color="#936e59" />
      <WoodBlock surface={surface} relief={relief} pos={[0, 0, .052]} size={[.98, .62, .028]} color="#ae826d" />
    </group>)}
  </group>
}

function WoodBlock({ pos, size, surface, relief, color, horizontal = false }: {
  pos: Point; size: Point; surface: Texture; relief: Texture; color: string; horizontal?: boolean
}) {
  return <mesh position={pos}><boxGeometry args={size} />
    <meshStandardMaterial color={color} map={surface} bumpMap={relief} bumpScale={.035} roughness={horizontal ? .47 : .66} />
  </mesh>
}

function CardPile({ texture, count, color }: { texture: Texture; count: number; color: string }) {
  return <group position={[0, 1.17, -.09]} rotation={[-.41, .16, 0]}>
    {Array.from({ length: count }, (_, index) => <group key={index}
      position={[(index % 3 - 1) * .013, index * .018, (index % 2 - .5) * .014]} rotation={[0,(index % 2 - .5) * .08,0]}>
      <mesh position={[0,.009,0]}>
        <boxGeometry args={[.475, .016, .665]} />
        <meshStandardMaterial color={index % 2 ? '#c7b9aa' : color} roughness={.88} />
      </mesh>
      {index === count - 1 && <mesh position={[0,.018,0]} rotation={[-Math.PI / 2,0,0]}>
        <planeGeometry args={[.475, .668]} />
        <meshBasicMaterial map={texture} transparent alphaTest={.1} toneMapped={false} />
      </mesh>}
    </group>)}
  </group>
}

export function WalnutFloor({ art, color, bumpScale, roughness }: {
  art: string; color: string; bumpScale: number; roughness: number
}) {
  const [wood, relief] = useTexture([art+'merchant-walnut.webp', art+'merchant-walnut-height.webp'])
  const [floor, floorDepth] = useMemo(() => [wood, relief].map((map, index) => {
    const tiled = map.clone()
    if (index === 0) tiled.colorSpace = SRGBColorSpace
    tiled.wrapS = tiled.wrapT = RepeatWrapping
    tiled.repeat.set(5, 6)
    tiled.needsUpdate = true
    return tiled
  }), [wood, relief])
  useEffect(() => () => { floor.dispose(); floorDepth.dispose() }, [floor, floorDepth])
  return <mesh position={[0, 0, -.75]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[19, 13.2]} />
    <meshStandardMaterial color={color} map={floor} bumpMap={floorDepth} bumpScale={bumpScale} roughness={roughness} />
  </mesh>
}

function VaultFurniture({ art }: { art: string }) {
  const [wood, brass] = useTexture([art+'merchant-walnut.webp', art+'vault-brass.webp'])
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  const printedBack = useMemo(() => cardBack(demoCard), [])
  useEffect(() => () => printedBack.dispose(), [printedBack])
  return <>
    <WalnutFloor art={art} color="#635a63" bumpScale={.066} roughness={.84} />
    <DrawerWall x={-2.25} wood={wood} brass={brass} />
    <DrawerWall x={2.25} wood={wood} brass={brass} />
    <DisplayCase position={[-1.9,0,-.76]} color="#88c6cc" wood={wood} brass={brass}>
      <CardPile texture={printedBack} count={7} color="#89628f" />
    </DisplayCase>
    <DisplayCase position={[.03,0,-1.63]} color="#ba7b9f" wood={wood} brass={brass}>
      <CardPile texture={printedBack} count={10} color="#826495" />
    </DisplayCase>
    <DisplayCase position={[2.05,0,-.92]} color="#dbb575" wood={wood} brass={brass}>
      <CardPile texture={printedBack} count={5} color="#8f704f" />
    </DisplayCase>
  </>
}

const auctionCases = [
  { position: [-2.35, 0, -.88], packs: ['equipment', 'dark'] },
  { position: [0, .32, -2.1], packs: ['cyberpunk', 'vaporwave'] },
  { position: [2.35, 0, -.88], packs: ['neko', 'streamer'] },
] satisfies { position: Point; packs: [string, string] }[]

function AuctionPacks({ art, ids }: { art: string; ids: [string, string] }) {
  const covers = useTexture(ids.map(id => art + id + '.webp'))
  return <>{covers.map((cover, index) => {
    cover.colorSpace = SRGBColorSpace
    const side = index === 0 ? -1 : 1
    return <group key={ids[index]} position={[side * .2, 1.3, .075]} rotation={[-.1, side * -.13, side * -.07]}>
      <Block pos={[0, 0, 0]} size={[.322, .472, .026]} color="#29202e" metal />
      <mesh position={[0, 0, .014]}>
        <planeGeometry args={[.322, .472]} />
        <meshStandardMaterial map={cover} emissive="white" emissiveMap={cover} emissiveIntensity={.5} roughness={.46} />
      </mesh>
    </group>
  })}</>
}

function AuctionFurniture({ art }: { art: string }) {
  const [wood, brass] = useTexture([art+'merchant-walnut.webp', art+'vault-brass.webp'])
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  return <>
    <WalnutFloor art={art} color="#635a63" bumpScale={.066} roughness={.84} />
    <Block pos={[0, .16, -2.12]} size={[3.45, .32, 2.1]} color="#65505b" surface={wood} />
    {auctionCases.map(({ position, packs }) => <DisplayCase key={packs[0]} position={position} wood={wood} brass={brass} dome>
      <AuctionPacks art={art} ids={packs} />
    </DisplayCase>)}
  </>
}

export function RoomFurniture({ room, art }: { room: 'shop' | 'market' | 'inventory' | 'slots'; art: string }) {
  const stone = room === 'inventory' ? '#3d4948' : '#45323f'
  return <>
    {room === 'shop' && <Block pos={[0,-.12,-.75]} size={[19,.24,13.2]} color="#25212b" />}
    {[-3.4, -1.75, 1.75, 3.4].map(x => <Block key={x} pos={[x,.003,-.8]} size={[.035,.006,12.4]} color="#aa784b" metal />)}
    {[-4.7, -2.95, -1.2, .55, 2.3, 4.05].map(z => <Block key={z} pos={[0,.002,z]} size={[6.8,.005,.028]} color="#6e5346" />)}
    {[-1, 1].map(side => <group key={side}>
      <Column position={[side*4.05,0,1.45]} color={stone} />
      <Column position={[side*3.86,0,-1.7]} color={stone} />
    </group>)}
    {room === 'shop' && <>
      <MerchantActor source={art+'merchant-actor.webp'} />
      <Counter art={art} />
      <group position={[-2.65,.05,-2.62]} scale={.88}><DisplayCase position={[0,0,0]} color="#cf8ad6" /></group>
    </>}
    {room === 'market' && <AuctionFurniture art={art} />}
    {room === 'inventory' && <VaultFurniture art={art} />}
  </>
}

function createBettingMat() {
  const mat = document.createElement('canvas')
  mat.width = 768
  mat.height = 432
  const ctx = mat.getContext('2d')!
  ctx.fillStyle = '#215d49'
  ctx.fillRect(0, 0, mat.width, mat.height)
  for (let i = 0; i < 4400; i++) {
    ctx.fillStyle = i % 2 ? '#0d3a2660' : '#58a07d50'
    ctx.fillRect((i*7879) % 768, (i*5197) % 431, 2, 1)
  }

  ctx.font = 'bold 25px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const reds = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
  function cell(x: number, y: number, w: number, h: number, shade: string, label: string) {
    ctx.fillStyle = shade
    ctx.strokeStyle = '#f2d89d'
    ctx.lineWidth = 2
    ctx.fillRect(x, y, w, h)
    ctx.strokeRect(x, y, w, h)
    ctx.fillStyle = '#fff0d4'
    ctx.fillText(label, x + w / 2, y + h / 2)
  }
  cell(32, 70, 53, 201, '#276751', '0')
  for (let number = 1; number <= 36; number++) {
    const row = 2 - (number - 1) % 3
    const column = Math.floor((number - 1) / 3)
    cell(85 + column * 51, 70 + row * 67, 51, 67, reds.has(number) ? '#963a48' : '#21222d', String(number))
  }
  for (let i = 0; i < 3; i++) cell(85 + i * 204, 271, 204, 46, '#245e4a', ['1–12','13–24','25–36'][i])
  cell(85, 317, 306, 49, '#963a48', 'PUNAINEN')
  cell(391, 317, 306, 49, '#21222d', 'MUSTA')
  const texture = new CanvasTexture(mat)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function RouletteTable({ children }: { children: ReactNode }) {
  const top = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(-2, -.82)
    shape.lineTo(1.47, -.82)
    shape.quadraticCurveTo(2.36, -.82, 2.36, 0)
    shape.quadraticCurveTo(2.36, .82, 1.47, .82)
    shape.lineTo(-2, .82)
    shape.quadraticCurveTo(-2.2, .82, -2.2, .62)
    shape.lineTo(-2.2, -.62)
    shape.quadraticCurveTo(-2.2, -.82, -2, -.82)
    return new ExtrudeGeometry(shape, { depth: .09, bevelEnabled: true, bevelSize: .09, bevelThickness: .06, bevelSegments: 3, steps: 1 })
  }, [])
  const mat = useMemo(createBettingMat, [])
  useEffect(() => () => { top.dispose(); mat.dispose() }, [top, mat])
  return <group>
    {[-1.48, 1.48].map(x => <group key={x} position={[x,0,0]}>
      <Block pos={[0,.09,0]} size={[.62,.18,1.45]} color="#492b27"/>
      <Block pos={[0,.56,0]} size={[.37,1.03,.67]} color="#603830"/>
    </group>)}
    <mesh rotation={[-Math.PI / 2,0,0]} position={[0,.983,0]} geometry={top}>
      <meshStandardMaterial color="#8b5139" roughness={.39}/>
    </mesh>
    <mesh rotation={[-Math.PI / 2,0,0]} position={[-.62,1.148,0]}>
      <planeGeometry args={[2.78,1.54]}/>
      <meshStandardMaterial map={mat} roughness={.96}/>
    </mesh>
    <mesh position={[1.36,1.146,0]}><cylinderGeometry args={[.87,.89,.036,80]}/><meshStandardMaterial color="#39252b" /></mesh>
    <group position={[1.36,1.15,0]} scale={.64}>{children}</group>
  </group>
}
