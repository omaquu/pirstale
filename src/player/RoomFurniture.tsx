import { packArt } from '../cards/artUrls'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useTexture } from '@react-three/drei'
import { ExtrudeGeometry, RepeatWrapping, Shape, SRGBColorSpace, type Texture } from 'three'
import MerchantActor from './MerchantActor'
import { heroPacks } from '../cards/heroPacks.mjs'
import { boosterPacks, equipmentPack } from './trading.mjs'
import { VaultGearPrints, VaultHeroPrints, type VaultContents } from './VaultPrints'

type Point = [number, number, number]
export function Block({ pos, size, color, metal = false, surface, relief }: {
  pos: Point; size: Point; color: string; metal?: boolean; surface?: Texture; relief?: Texture
}) {
  return <mesh position={pos} castShadow receiveShadow>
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
    <mesh position={[0,1.98,0]} castShadow receiveShadow><cylinderGeometry args={[.24,.28,3.55,12]}/><meshStandardMaterial color={color} roughness={.7}/></mesh>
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
  return <mesh position={pos} castShadow receiveShadow><boxGeometry args={size} />
    <meshStandardMaterial color={color} map={surface} bumpMap={relief} bumpScale={.035} roughness={horizontal ? .47 : .66} />
  </mesh>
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
  return <mesh position={[0, 0, -.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[19, 13.2]} />
    <meshStandardMaterial color={color} map={floor} bumpMap={floorDepth} bumpScale={bumpScale} roughness={roughness} />
  </mesh>
}

function VaultFurniture({ art, vault }: { art: string; vault?: VaultContents }) {
  const [wood, brass] = useTexture([art+'merchant-walnut.webp', art+'vault-brass.webp'])
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  const sealed = [...heroPacks, ...boosterPacks].filter(({ id }) => id !== equipmentPack.id && (vault?.table?.heroPackInventory?.[id] ?? 0) > 0).map(({ id }) => id)
  if ((vault?.table?.packs ?? 0) > 0) sealed.unshift(equipmentPack.id)
  return <>
    <WalnutFloor art={art} color="#635a63" bumpScale={.066} roughness={.84} />
    <DrawerWall x={-2.25} wood={wood} brass={brass} />
    <DrawerWall x={2.25} wood={wood} brass={brass} />
    <DisplayCase position={[-1.9,0,-.76]} wood={wood} brass={brass}>
      {vault && <VaultHeroPrints vault={vault} />}
    </DisplayCase>
    <DisplayCase position={[.03,0,-1.63]} wood={wood} brass={brass}>
      {vault && <VaultGearPrints vault={vault} />}
    </DisplayCase>
    <DisplayCase position={[2.05,0,-.92]} wood={wood} brass={brass}>
      {sealed.length > 0 && <DisplayPacks ids={sealed.slice(0, 2)} />}
    </DisplayCase>
  </>
}

const auctionCases = [
  { position: [-2.35, 0, -.88], packs: ['equipment', 'dark'] },
  { position: [0, .32, -2.1], packs: ['cyberpunk', 'vaporwave'] },
  { position: [2.35, 0, -.88], packs: ['neko', 'streamer'] },
] satisfies { position: Point; packs: [string, string] }[]

function DisplayPacks({ ids }: { ids: string[] }) {
  const covers = useTexture(ids.map(packArt))
  return <>{covers.map((cover, index) => {
    cover.colorSpace = SRGBColorSpace
    const side = index - (covers.length - 1) / 2
    return <group key={ids[index]} position={[side * .4, 1.3, .075]} rotation={[-.1, side * -.26, side * -.14]}>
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
      <DisplayPacks ids={packs} />
    </DisplayCase>)}
  </>
}

export function RoomFurniture({ room, art, vault }: {
  room: 'shop' | 'market' | 'inventory' | 'slots'; art: string; vault?: VaultContents
}) {
  const stone = room === 'inventory' ? '#3d4948' : '#45323f'
  return <>
    {room === 'shop' && <Block pos={[0,-.12,-.75]} size={[19,.24,13.2]} color="#25212b" />}
    {[-3.4, -1.75, 1.75, 3.4].map(x => <Block key={x} pos={[x,.003,-.8]} size={[.035,.006,12.4]} color="#aa784b" metal />)}
    {[-4.7, -2.95, -1.2, .55, 2.3, 4.05].map(z => <Block key={z} pos={[0,.002,z]} size={[6.8,.005,.028]} color="#6e5346" />)}
    {room !== 'slots' && [-1, 1].map(side => <group key={side}>
      <Column position={[side*4.05,0,1.45]} color={stone} />
      <Column position={[side*3.86,0,-1.7]} color={stone} />
    </group>)}
    {room === 'shop' && <>
      <MerchantActor source={art+'merchant-actor.webp'} />
      <Counter art={art} />
      <group position={[-2.65,.05,-2.62]} scale={.88}><DisplayCase position={[0,0,0]} color="#cf8ad6" /></group>
    </>}
    {room === 'market' && <AuctionFurniture art={art} />}
    {room === 'inventory' && <VaultFurniture art={art} vault={vault} />}
  </>
}

export function RouletteTable({ children, felt }: { children: ReactNode; felt: ReactNode }) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [wood, grain, brass] = useTexture([art + 'merchant-walnut.webp', art + 'merchant-walnut-height.webp', art + 'vault-brass.webp'])
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  const [topWood, topGrain] = useMemo(() => [wood, grain].map(source => {
    const surface = source.clone()
    surface.wrapS = surface.wrapT = RepeatWrapping
    surface.repeat.set(.6, .82)
    surface.needsUpdate = true
    return surface
  }), [wood, grain])
  useEffect(() => () => { topWood.dispose(); topGrain.dispose() }, [topWood, topGrain])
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
  useEffect(() => () => top.dispose(), [top])
  return <group>
    {[-1.48, 1.48].map(x => <group key={x} position={[x,0,0]}>
      <Block pos={[0,.09,0]} size={[.62,.18,1.45]} color="#95726c" surface={wood} relief={grain} />
      <Block pos={[0,.56,0]} size={[.37,1.03,.67]} color="#b48275" surface={wood} relief={grain} />
      <Block pos={[0,.62,.345]} size={[.19,.73,.027]} color="#ae8153" surface={brass} metal />
    </group>)}
    <mesh rotation={[-Math.PI / 2,0,0]} position={[0,.983,0]} geometry={top}>
      <meshStandardMaterial color="#b28c79" map={topWood} bumpMap={topGrain} bumpScale={.042} roughness={.49} />
    </mesh>
    {felt}
    <mesh position={[1.36,1.146,0]}>
      <cylinderGeometry args={[.87,.89,.036,80]} />
      <meshStandardMaterial color="#b78753" map={brass} bumpMap={brass} bumpScale={.017} roughness={.38} metalness={.58} />
    </mesh>
    <group position={[1.36,1.15,0]} scale={.64}>{children}</group>
  </group>
}
