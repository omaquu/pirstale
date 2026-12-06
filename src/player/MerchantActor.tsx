import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { PlaneGeometry, SRGBColorSpace, type Mesh } from 'three'

const merchantPosition: [number, number, number] = [.72, 1.79, -1.32]
const columns = 84
const rows = 108

function portraitGeometry(image: HTMLImageElement, depth: HTMLImageElement, height: number) {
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

export default function MerchantActor({ source, position = merchantPosition, height = 2.65, idle = true }: {
  source: string; position?: [number, number, number]; height?: number; idle?: boolean
}) {
  const [texture, depth] = useTexture([source, source.replace('.webp', '-depth.webp')])
  const maxAnisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy())
  useEffect(() => {
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(maxAnisotropy, 8)
    texture.needsUpdate = true
  }, [texture, maxAnisotropy])
  const geometry = useMemo(
    () => portraitGeometry(texture.image as HTMLImageElement, depth.image as HTMLImageElement, height),
    [texture, depth, height],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  const portrait = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (idle && portrait.current) portrait.current.position.y = position[1] + Math.sin(clock.elapsedTime * 1.4) * .009
  })
  return <mesh ref={portrait} position={position} geometry={geometry} castShadow>
    <meshBasicMaterial map={texture} transparent alphaTest={.035} toneMapped={false} />
  </mesh>
}
