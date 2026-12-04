import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { SRGBColorSpace, type Mesh } from 'three'

export default function MerchantActor({ source }: { source: string }) {
  const [texture, depth] = useTexture([source, source.replace('.webp', '-depth.webp')])
  texture.colorSpace = SRGBColorSpace
  const portrait = useRef<Mesh>(null)
  const image = texture.image as HTMLImageElement
  const height = 2.65
  useFrame(({ clock }) => {
    if (portrait.current) portrait.current.position.y = 1.79 + Math.sin(clock.elapsedTime * 1.4) * .018
  })
  return <mesh ref={portrait} position={[.72, 1.79, -1.32]}>
    <planeGeometry args={[height * image.width / image.height, height, 84, 108]} />
    <meshStandardMaterial map={texture} displacementMap={depth} displacementScale={.62} displacementBias={-.27}
      emissive="white" emissiveMap={texture} emissiveIntensity={.5} roughness={.96}
      transparent alphaTest={.035} />
  </mesh>
}
