import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, type Mesh, type Scene } from 'three'
import { getDevRenderSettings } from '../devRenderSettings'
import { Brush } from './Brush'

export function StrokeLayer({ name, draw, triangles, order = 42 }: {
  name: string
  draw: (brush: Brush, now: number, scene: Scene) => void
  triangles: number
  order?: number
}) {
  const mesh = useRef<Mesh>(null)
  const b = useMemo(() => new Brush(triangles), [triangles])
  useEffect(() => () => b.geometry.dispose(), [b])
  useFrame(({ camera, scene }) => {
    const layer = mesh.current
    if (!layer) return
    b.reset(layer, camera, 1, getDevRenderSettings().brightness)
    draw(b, performance.now(), scene)
    b.finish()
    layer.visible = b.geometry.drawRange.count > 0
  })
  return <mesh ref={mesh} name={name} geometry={b.geometry} renderOrder={order} frustumCulled={false} raycast={() => {}}>
    <meshBasicMaterial vertexColors transparent toneMapped={false} depthWrite={false} side={DoubleSide} forceSinglePass />
  </mesh>
}
