import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, NearestFilter, Sprite, SRGBColorSpace } from 'three'
import { clearFrame, composite, createFrame, createFx, drawActor, actorAlphaOf, painterFor, PAL, stockActor } from '../../vendor/pixelfx/core/index.js'
import type { PatchFxSize } from '../cards/skillEffects'

// Lazy dynamic loader for all 232 Patch pixel-effects (+ custom fire/card-flames)
const fxModules = import.meta.glob('../../vendor/pixelfx/fx/*/*.js') as Record<string, () => Promise<PatchFxModule>>

type PatchFxModule = {
  meta?: {
    name?: string
    size?: [number, number]
    origin?: [number, number]
    duration?: number
    loop?: boolean
    fps?: number
    actor?: number
    options?: Record<string, unknown>
  }
  create?: (opts: Record<string, unknown>) => unknown
  draw?: (...args: unknown[]) => void
  drawBack?: (...args: unknown[]) => void
}

const moduleCache = new Map<string, PatchFxModule>()

function modulePath(effectId: string) {
  return `../../vendor/pixelfx/fx/${effectId}.js`
}

const SIZE_SCALE: Record<PatchFxSize, number> = {
  small: 1.55,
  medium: 2.35,
  large: 3.35,
}

export function PatchPixelFx({
  effect,
  palette = 'own',
  speed = 1,
  size = 'medium',
  mirror = false,
  character = false,
  seed = 1,
  playKey,
  position = [0, 1.3, -1.6],
  from,
  to,
  loop,
  reducedMotion = false,
  renderOrder = 32,
}: {
  effect: string
  palette?: string
  speed?: number
  size?: PatchFxSize
  mirror?: boolean
  character?: boolean
  seed?: number
  playKey: string | number
  position?: [number, number, number]
  from?: [number, number, number]
  to?: [number, number, number]
  loop?: boolean
  reducedMotion?: boolean
  renderOrder?: number
}) {
  const spriteRef = useRef<Sprite>(null)
  const [mod, setMod] = useState<PatchFxModule | null>(() => moduleCache.get(effect) ?? null)

  useEffect(() => {
    let active = true
    const cached = moduleCache.get(effect)
    if (cached) {
      setMod(cached)
      return
    }
    const loader = fxModules[modulePath(effect)]
    if (!loader) {
      setMod(null)
      return
    }
    loader()
      .then((loaded) => {
        moduleCache.set(effect, loaded)
        if (active) setMod(loaded)
      })
      .catch(() => {
        if (active) setMod(null)
      })
    return () => {
      active = false
    }
  }, [effect])

  const runtime = useMemo(() => {
    if (!mod) return null
    const meta = {
      fps: 30,
      loop: false,
      duration: 1,
      size: [96, 96] as [number, number],
      origin: [48, 48] as [number, number],
      ...mod.meta,
    }
    const [w, h] = meta.size
    const [ox, oy] = meta.origin
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(w, h)
    const frame = createFrame(w, h)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.minFilter = NearestFilter
    texture.magFilter = NearestFilter
    texture.generateMipmaps = false

    const palTable = PAL as Record<string, string[]>
    const palOpt = palette !== 'own' && palTable[palette] ? { palette: palTable[palette] } : {}
    const fx = createFx(mod, { x: ox, y: oy, flip: mirror, seed, ...palOpt })
    return {
      meta,
      w,
      h,
      ox,
      oy,
      ctx,
      image,
      frame,
      texture,
      fx,
      acc: 0,
      finished: false,
      drewOnce: false,
      shouldLoop: loop ?? !!meta.loop,
    }
  }, [mod, palette, mirror, seed, playKey, loop])

  useEffect(() => () => runtime?.texture.dispose(), [runtime])

  useFrame((_, rawDt) => {
    const obj = spriteRef.current
    if (!obj || !runtime || !mod) return

    const { meta, fx, frame, image, ctx, texture, ox, oy, shouldLoop } = runtime
    const step = 1 / Math.max(10, meta.fps)
    const clampedSpeed = Math.max(0.1, Math.min(3, speed))

    if (reducedMotion) {
      if (!runtime.drewOnce) {
        fx.update(Math.min(0.35, meta.duration * 0.4))
        clearFrame(frame)
        fx.draw(frame, 'back')
        if (meta.actor && character) {
          drawActor(painterFor(frame).place(ox, oy, mirror), fx.options.actor ?? stockActor(), actorAlphaOf(mod, fx.t, fx.options))
        }
        fx.draw(frame, 'front')
        composite(frame, image.data, null)
        ctx.putImageData(image, 0, 0)
        texture.needsUpdate = true
        runtime.drewOnce = true
      }
      obj.visible = true
    } else {
      runtime.acc = Math.min(runtime.acc + Math.min(0.1, rawDt) * clampedSpeed, 0.25)
      let stepped = false
      while (runtime.acc >= step) {
        runtime.acc -= step
        if (!shouldLoop && fx.t >= meta.duration) {
          runtime.finished = true
          break
        }
        fx.update(step)
        stepped = true
      }

      if (runtime.finished) {
        obj.visible = false
        return
      }

      if (stepped || !runtime.drewOnce) {
        clearFrame(frame)
        fx.draw(frame, 'back')
        const tt = shouldLoop ? fx.t % meta.duration : Math.min(fx.t, meta.duration)
        if (meta.actor && character) {
          drawActor(painterFor(frame).place(ox, oy, mirror), fx.options.actor ?? stockActor(), actorAlphaOf(mod, tt, fx.options))
        }
        fx.draw(frame, 'front')
        composite(frame, image.data, null)
        ctx.putImageData(image, 0, 0)
        texture.needsUpdate = true
        runtime.drewOnce = true
      }
      obj.visible = true
    }

    const baseScale = SIZE_SCALE[size]
    const aspect = runtime.h / Math.max(1, runtime.w)
    const maxDim = Math.max(runtime.w, runtime.h)
    const normalized = Math.min(1.35, Math.max(0.75, maxDim / 128))
    const worldW = baseScale * normalized
    obj.scale.set(worldW, worldW * aspect, 1)

    if (from && to && !reducedMotion) {
      const progress = Math.max(0, Math.min(1, fx.t / Math.max(0.18, meta.duration * 0.82)))
      const arc = Math.sin(Math.PI * progress) * 0.34
      obj.position.set(
        from[0] + (to[0] - from[0]) * progress,
        from[1] + (to[1] - from[1]) * progress + arc,
        from[2] + (to[2] - from[2]) * progress,
      )
    } else {
      obj.position.set(position[0], position[1], position[2])
    }
  })

  if (!runtime) return null

  return (
    <sprite ref={spriteRef} visible={false} renderOrder={renderOrder}>
      <spriteMaterial map={runtime.texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}
