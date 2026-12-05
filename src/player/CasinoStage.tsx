import { useEffect, useMemo } from 'react'
import { RoundedBox, useTexture } from '@react-three/drei'
import { RepeatWrapping, SRGBColorSpace } from 'three'
import { Block } from './RoomFurniture'

export function CasinoShell({ art }: { art: string }) {
  const [walnut, depth, brass] = useTexture([art + 'merchant-walnut.webp', art + 'merchant-walnut-height.webp', art + 'vault-brass.webp'])
  brass.colorSpace = SRGBColorSpace
  const [floor, floorDepth] = useMemo(() => [walnut, depth].map((image, index) => {
    const texture = image.clone()
    if (index === 0) texture.colorSpace = SRGBColorSpace
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.set(5, 6)
    texture.needsUpdate = true
    return texture
  }), [walnut, depth])
  useEffect(() => () => { floor.dispose(); floorDepth.dispose() }, [floor, floorDepth])
  return <>
    <fog attach="fog" args={['#211622', 12, 24]} />
    <mesh position={[0, 0, -.75]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[19, 13.2]} />
      <meshStandardMaterial color="#765564" map={floor} bumpMap={floorDepth} bumpScale={.035} roughness={.63} />
    </mesh>
    <Block pos={[0, 2.7, -5.15]} size={[18, 5.4, .32]} color="#342336" />
    <Block pos={[-8.75, 2.7, .2]} size={[.38, 5.4, 11]} color="#291c30" />
    <Block pos={[8.75, 2.7, .2]} size={[.38, 5.4, 11]} color="#291c30" />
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

export function SlotCabinet() {
  return <>
    <RoundedBox args={[1.58, .21, 1.08]} radius={.08} position={[0, .13, 0]}>
      <meshStandardMaterial color="#6e4652" roughness={.5} />
    </RoundedBox>
    <RoundedBox args={[1.37, 2.1, .77]} radius={.14} position={[0, 1.23, -.05]}>
      <meshStandardMaterial color="#432b58" roughness={.47} />
    </RoundedBox>
    <RoundedBox args={[1.19, 1.92, .16]} radius={.12} position={[0, 1.27, .33]}>
      <meshStandardMaterial color="#8f603b" roughness={.35} metalness={.66} emissive="#f2a640" emissiveIntensity={.06} />
    </RoundedBox>
    <Block pos={[0, 1.26, .426]} size={[1.04, .63, .055]} color="#251b31" />
    <RoundedBox args={[.96, .24, .12]} radius={.07} position={[0, 1.98, .433]}>
      <meshStandardMaterial color="#a34e79" emissive="#b42c79" emissiveIntensity={.25} roughness={.58} />
    </RoundedBox>
    <Block pos={[0, .79, .485]} size={[1.17, .15, .29]} color="#663b65" />
    <Block pos={[0, .5, .435]} size={[.49, .105, .078]} color="#2a182f" />
    {[-.54, .54].map(x => <mesh key={x} position={[x, 1.36, .44]}>
      <boxGeometry args={[.034, 1.19, .035]} />
      <meshBasicMaterial color="#a66f43" />
    </mesh>)}
  </>
}
