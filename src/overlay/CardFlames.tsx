import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three'
import { clearFrame, composite, createFrame, createFx } from '../../vendor/pixelfx/core/fx.js'
import * as cardFlames from '../../vendor/pixelfx/fx/fire/card-flames.js'

const defaultPalette = ['#4a1712', '#8a1f17', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#fff3a6', '#ffffff']

export function CardFlames({
  active,
  intensity = 1,
  tint,
  seed = 7,
  reducedMotion,
}: {
  active: boolean
  intensity?: number
  tint?: string
  seed?: number
  reducedMotion: boolean
}) {
  const [width, height] = cardFlames.meta.size
  const [ox, oy] = cardFlames.meta.origin

  const palette = useMemo(() => {
    if (!tint) return defaultPalette
    return ['#2b0b12', '#5e1424', '#9c243a', tint, tint, '#ffd584', '#ffecae', '#fff8d6', '#ffffff']
  }, [tint])

  const runtime = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(width, height)
    const frame = createFrame(width, height)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.minFilter = NearestFilter
    texture.magFilter = NearestFilter
    texture.generateMipmaps = false
    return { canvas, ctx, image, frame, texture }
  }, [width, height])

  const fx = useMemo(
    () => createFx(cardFlames, { x: ox, y: oy, intensity, seed, palette }),
    [ox, oy, intensity, seed, palette],
  )
  const lastTick = useRef(-1)

  useEffect(() => {
    lastTick.current = -1
  }, [active, fx])

  useEffect(() => () => runtime.texture.dispose(), [runtime])

  useFrame(({ clock }) => {
    if (!active || intensity <= 0.05) return
    const tick = reducedMotion ? 0 : Math.floor(clock.elapsedTime * cardFlames.meta.fps)
    if (tick === lastTick.current) return
    lastTick.current = tick
    const dt = reducedMotion ? 0.35 : 1 / cardFlames.meta.fps
    fx.update(dt)
    clearFrame(runtime.frame)
    fx.draw(runtime.frame, undefined)
    composite(runtime.frame, runtime.image.data, null)
    runtime.ctx.putImageData(runtime.image, 0, 0)
    runtime.texture.needsUpdate = true
  })

  if (!active || intensity <= 0.05) return null

  const pxToWorld = 1.65 / 54
  return (
    <group>
      {/* Perimeter flames hugging the flat tabletop card */}
      <mesh position={[0, (oy - height / 2) * pxToWorld, 0.072]} renderOrder={28}>
        <planeGeometry args={[width * pxToWorld, height * pxToWorld]} />
        <meshBasicMaterial map={runtime.texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Rising angled flame aura lifting upward off the flat card into the air */}
      <mesh position={[0, 0.12, 0.44]} rotation-x={0.85} renderOrder={29}>
        <planeGeometry args={[width * pxToWorld * 1.04, height * pxToWorld * 0.74]} />
        <meshBasicMaterial map={runtime.texture} transparent opacity={0.82} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
