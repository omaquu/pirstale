import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { PlaneGeometry, SRGBColorSpace, type Mesh } from 'three'

const height = 2.65
const columns = 84
const rows = 108

function portraitGeometry(image: HTMLImageElement, depth: HTMLImageElement) {
  const mesh = new PlaneGeometry(height * image.width / image.height, height, columns, rows)
  const samples = document.createElement('canvas')
  samples.width = columns + 1
  samples.height = rows + 1
  const pixels = samples.getContext('2d')
  if (!pixels) return mesh

  pixels.drawImage(depth, 0, 0, samples.width, samples.height)
  const levels = pixels.getImageData(0, 0, samples.width, samples.height).data
  const vertices = mesh.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    // Limit the depth so the portrait holds its shape during the dolly move.
    vertices.setZ(i, (levels[i * 4] / 255 - .48) * .17)
  }
  mesh.computeBoundingSphere()
  return mesh
}

export default function MerchantActor({ source }: { source: string }) {
  const [texture, depth] = useTexture([source, source.replace('.webp', '-depth.webp')])
  const maxAnisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy())
  useEffect(() => {
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(maxAnisotropy, 8)
    texture.needsUpdate = true
  }, [texture, maxAnisotropy])
  const geometry = useMemo(() => portraitGeometry(texture.image as HTMLImageElement, depth.image as HTMLImageElement), [texture, depth])
  useEffect(() => () => geometry.dispose(), [geometry])
  const portrait = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (portrait.current) portrait.current.position.y = 1.79 + Math.sin(clock.elapsedTime * 1.4) * .009
  })
  return <mesh ref={portrait} position={[.72, 1.79, -1.32]} geometry={geometry}>
    <meshBasicMaterial map={texture} transparent alphaTest={.035} toneMapped={false} />
  </mesh>
}
