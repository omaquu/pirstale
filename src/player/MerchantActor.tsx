import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { useEffect, useRef, type RefObject } from 'react'
import { MathUtils, SRGBColorSpace, type Mesh } from 'three'

function MerchantSprite({ source, onReady, aim }: { source: string; onReady: () => void; aim: RefObject<number> }) {
  const portrait = useTexture(source)
  const { width, height } = useThree((state) => state.viewport)
  const mesh = useRef<Mesh>(null)
  const image = portrait.image as HTMLImageElement
  const aspect = image.naturalWidth / image.naturalHeight
  const planeHeight = Math.min(height * 1.03, (width * .94) / aspect)

  useEffect(() => {
    portrait.colorSpace = SRGBColorSpace
    portrait.needsUpdate = true
    onReady()
  }, [portrait, onReady])

  useFrame(({ clock }, delta) => {
    if (!mesh.current) return
    const time = clock.elapsedTime
    const ease = 1 - Math.exp(-delta * 3)
    mesh.current.position.x = MathUtils.lerp(mesh.current.position.x, Math.sin(time * .62) * .028 + aim.current * .045, ease)
    mesh.current.position.y = -height / 2 + planeHeight / 2 + Math.sin(time * 1.23) * .009
    mesh.current.rotation.z = Math.sin(time * .62) * .012
    mesh.current.rotation.y = MathUtils.lerp(mesh.current.rotation.y, aim.current * .055, ease)
    mesh.current.scale.y = 1 + Math.sin(time * 1.23) * .008
  })

  return <mesh ref={mesh} position={[0, -height / 2 + planeHeight / 2, 0]}>
    <planeGeometry args={[planeHeight * aspect, planeHeight]} />
    <meshBasicMaterial map={portrait} transparent depthWrite={false} toneMapped={false} />
  </mesh>
}

export default function MerchantActor({ source, onReady }: { source: string; onReady: () => void }) {
  const aim = useRef(0)
  return <div className="merchant-portrait-canvas" onPointerMove={(event) => {
    if (event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    aim.current = (event.clientX - bounds.left) / bounds.width * 2 - 1
  }} onPointerLeave={() => { aim.current = 0 }}>
    <Canvas orthographic camera={{ position: [0, 0, 5], zoom: 100 }} dpr={[1, 1.5]} fallback={null}>
      <MerchantSprite source={source} onReady={onReady} aim={aim} />
    </Canvas>
  </div>
}
