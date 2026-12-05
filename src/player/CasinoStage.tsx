import { RoundedBox, useTexture } from '@react-three/drei'
import { SRGBColorSpace, type Texture } from 'three'
import { Block, WalnutFloor } from './RoomFurniture'

function CasinoColumn({ position, wood, grain, brass }: {
  position: [number, number, number]; wood: Texture; grain: Texture; brass: Texture
}) {
  return <group position={position}>
    <Block pos={[0, .17, 0]} size={[.76, .34, .76]} color="#947075" surface={wood} relief={grain} />
    <mesh position={[0, 2.45, 0]}>
      <cylinderGeometry args={[.265, .31, 4.24, 28]} />
      <meshStandardMaterial color="#b6928e" map={wood} bumpMap={grain} bumpScale={.055} roughness={.63} />
    </mesh>
    {[.43, 4.43].map(y => <mesh key={y} position={[0, y, 0]}>
      <cylinderGeometry args={[.34, .35, .15, 28]} />
      <meshStandardMaterial color="#d5aa6b" map={brass} roughness={.36} metalness={.52} />
    </mesh>)}
    <Block pos={[0, 4.55, 0]} size={[.78, .24, .78]} color="#c7a375" surface={brass} metal />
  </group>
}

export function CasinoShell({ art }: { art: string }) {
  const [wood, grain, brass] = useTexture([art + 'merchant-walnut.webp', art + 'merchant-walnut-height.webp', art + 'vault-brass.webp'])
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  return <>
    <fog attach="fog" args={['#211622', 12, 24]} />
    <WalnutFloor art={art} color="#765564" bumpScale={.035} roughness={.63} />
    <Block pos={[0, 2.7, -5.15]} size={[18, 5.4, .32]} color="#342336" />
    <Block pos={[-8.75, 2.7, .2]} size={[.38, 5.4, 11]} color="#291c30" />
    <Block pos={[8.75, 2.7, .2]} size={[.38, 5.4, 11]} color="#291c30" />
    <Block pos={[0, 4.78, 0]} size={[18, .2, 12]} color="#655163" surface={wood} />
    {[-1.7, 1.45].map(z => <Block key={z} pos={[0, 4.57, z]} size={[18, .22, .62]}
      color="#93747c" surface={wood} relief={grain} />)}
    {[-4.05, 4.05].map(x => [-1.7, 1.45].map(z =>
      <CasinoColumn key={x + ':' + z} position={[x, 0, z]} wood={wood} grain={grain} brass={brass} />))}
    <Block pos={[0, 4.7, -4.92]} size={[18, .16, .15]} color="#b38155" surface={brass} metal />
    <Block pos={[0, .21, -4.92]} size={[18, .42, .15]} color="#593543" />
    {[-6, -3, 0, 3, 6].map(x => <group key={x} position={[x, 0, -4.92]}>
      <Block pos={[0, 2.43, 0]} size={[2.67, 4.05, .13]} color="#77516e" />
      <Block pos={[0, 2.43, .08]} size={[2.48, 3.86, .08]} color="#311c30" />
      {[-1.24, 1.24].map(side => <Block key={side} pos={[side, 2.42, .15]} size={[.042, 3.9, .06]} color="#b3855c" metal />)}
      <Block pos={[0, 3.08, .18]} size={[.33, .72, .07]} color="#d2a066" surface={brass} metal />
      <mesh position={[0, 3.18, .245]} rotation={[0, 0, Math.PI / 4]}>
        <torusGeometry args={[.188, .019, 8, 24]} />
        <meshStandardMaterial color="#e2ac6e" metalness={.6} roughness={.35} />
      </mesh>
      <mesh position={[0, 3.18, .23]}><sphereGeometry args={[.12, 16, 8]} />
        <meshStandardMaterial color="#ffd49a" emissive="#ff9446" emissiveIntensity={2} />
      </mesh>
      <pointLight position={[0, 3.12, .48]} color="#ffa655" intensity={12} distance={4.5} />
    </group>)}
  </>
}

export function SlotCabinet({ art }: { art: string }) {
  const [face, relief, wood, brass] = useTexture([art + 'cabinet.webp', art + 'cabinet-depth.webp',
    art + 'merchant-walnut.webp', art + 'vault-brass.webp'])
  face.colorSpace = SRGBColorSpace
  wood.colorSpace = SRGBColorSpace
  brass.colorSpace = SRGBColorSpace
  return <>
    <RoundedBox args={[1.49, .19, .98]} radius={.08} position={[0, .13, -.04]}>
      <meshStandardMaterial color="#9d713e" map={brass} roughness={.44} metalness={.35} />
    </RoundedBox>
    <RoundedBox args={[1.34, 1.98, .83]} radius={.14} position={[0, 1.15, -.03]}>
      <meshStandardMaterial color="#79658d" map={wood} roughness={.57} />
    </RoundedBox>
    <mesh position={[0, 1.27, .49]}>
      <planeGeometry args={[1.52, 2.28, 54, 80]} />
      <meshStandardMaterial map={face} displacementMap={relief} displacementScale={.07} displacementBias={-.028}
        emissive="white" emissiveMap={face} emissiveIntensity={.4} roughness={.48} transparent alphaTest={.08} />
    </mesh>
  </>
}
