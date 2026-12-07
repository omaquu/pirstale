import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { PerspectiveCamera } from 'three'

export function DioramaFraming() {
  const {camera,size} = useThree()
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return
    camera.zoom = Math.min(1,size.width / Math.max(1,size.height*1.09))
    camera.updateProjectionMatrix()
  },[camera,size.width,size.height])
  return null
}
