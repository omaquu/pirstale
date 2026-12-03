import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { NearestFilter, Sprite, SRGBColorSpace, Vector3 } from 'three'
import { effectIds, effectUrl, strikeFrame } from '../cards/effects'

const tmpStrikeFrom = new Vector3()
const tmpStrikeTo = new Vector3()

export function PixelStrike({
  clock,
  weapon,
  from = [0, 1.05, 0.55],
  to = [0, 1.38, -1.45],
  reducedMotion,
}: {
  clock: RefObject<number>
  weapon: string | null
  from?: [number, number, number]
  to?: [number, number, number]
  reducedMotion: boolean
}) {
  const sprite = useRef<Sprite>(null)
  const originals = useTexture(effectIds.map(effectUrl))
  const maps = useMemo(
    () =>
      originals.map((source) => {
        const texture = source.clone()
        texture.colorSpace = SRGBColorSpace
        texture.magFilter = texture.minFilter = NearestFilter
        texture.generateMipmaps = false
        texture.needsUpdate = true
        return texture
      }),
    [originals],
  )
  useEffect(() => () => maps.forEach((map) => map.dispose()), [maps])

  useFrame(({ camera, size: viewport }) => {
    const obj = sprite.current
    if (!obj) return
    const frame = strikeFrame(weapon, (performance.now() - clock.current) / 1000, reducedMotion)
    obj.visible = !!frame
    if (!frame) return
    const { id, sheet, column, row, travel } = frame
    const rows = Math.ceil(sheet.frames / sheet.columns)
    const map = maps[effectIds.indexOf(id)]
    map.repeat.set(1 / sheet.columns, 1 / rows)
    map.offset.set(column / sheet.columns, 1 - (row + 1) / rows)
    if (obj.material.map !== map) {
      obj.material.map = map
      obj.material.needsUpdate = true
    }
    const [w, h] = sheet.frameSize
    const scale = id === 'arrow' ? 1.85 : 2.3
    obj.scale.set(scale, (scale * h) / w, 1)
    const dx = to[0] - from[0]
    const dz = to[2] - from[2]
    if (id === 'arrow' && !reducedMotion) {
      tmpStrikeFrom.set(from[0], from[1], from[2]).project(camera)
      tmpStrikeTo.set(to[0], to[1], to[2]).project(camera)
      const dxPx = (tmpStrikeTo.x - tmpStrikeFrom.x) * viewport.width
      const dyPx = (tmpStrikeTo.y - tmpStrikeFrom.y) * viewport.height
      obj.material.rotation = Math.atan2(dyPx, dxPx)
    } else {
      obj.material.rotation = 0
    }
    const arc = Math.sin(Math.PI * travel) * 0.28
    obj.position.set(
      from[0] + dx * travel,
      from[1] + (to[1] - from[1]) * travel + arc + (id === 'smite' ? 0.26 : 0),
      from[2] + dz * travel,
    )
  })

  return (
    <sprite ref={sprite} visible={false} renderOrder={30}>
      <spriteMaterial transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}
