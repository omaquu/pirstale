import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, NearestFilter, Sprite, SRGBColorSpace, Vector3 } from 'three'
import { clearFrame, composite, createFrame, createFx, drawActor, actorAlphaOf, painterFor, PAL, stockActor } from '../../vendor/pixelfx/core/index.js'
import * as fxFireball from '../../vendor/pixelfx/fx/fire/fireball.js'
import * as fxMeteor from '../../vendor/pixelfx/fx/fire/meteor.js'
import * as fxBrazier from '../../vendor/pixelfx/fx/fire/brazier.js'
import * as fxSmallExplosion from '../../vendor/pixelfx/fx/explosions/small-explosion.js'
import * as fxPlasmaExplosion from '../../vendor/pixelfx/fx/explosions/plasma-explosion.js'
import * as fxCritHit from '../../vendor/pixelfx/fx/impacts/crit-hit.js'
import * as fxGroundSlam from '../../vendor/pixelfx/fx/impacts/ground-slam.js'
import * as fxHeal from '../../vendor/pixelfx/fx/holy/heal.js'
import * as fxSmite from '../../vendor/pixelfx/fx/holy/smite.js'
import * as fxHolyPillar from '../../vendor/pixelfx/fx/holy/holy-pillar.js'
import * as fxClawSwipe from '../../vendor/pixelfx/fx/melee/claw-swipe.js'
import * as fxHeavyCleave from '../../vendor/pixelfx/fx/melee/heavy-cleave.js'
import * as fxScytheReap from '../../vendor/pixelfx/fx/melee/scythe-reap.js'
import * as fxArrow from '../../vendor/pixelfx/fx/projectiles/arrow.js'
import * as fxMagicMissile from '../../vendor/pixelfx/fx/projectiles/magic-missile.js'
import * as fxArcaneOrb from '../../vendor/pixelfx/fx/arcane/arcane-orb.js'
import * as fxStarFall from '../../vendor/pixelfx/fx/arcane/star-fall.js'
import * as fxDissolveBurn from '../../vendor/pixelfx/fx/spawn/dissolve-burn.js'
import * as fxFrostNova from '../../vendor/pixelfx/fx/ice/frost-nova.js'
import * as fxFrostBreath from '../../vendor/pixelfx/fx/ice/frost-breath.js'
import * as fxFreeze from '../../vendor/pixelfx/fx/ice/freeze.js'
import * as fxIceShatter from '../../vendor/pixelfx/fx/ice/ice-shatter.js'
import * as fxIceLance from '../../vendor/pixelfx/fx/ice/ice-lance.js'
import * as fxLightningStrike from '../../vendor/pixelfx/fx/lightning/lightning-strike.js'
import * as fxBallLightning from '../../vendor/pixelfx/fx/lightning/ball-lightning.js'
import * as fxDarkExplosion from '../../vendor/pixelfx/fx/shadow/dark-explosion.js'
import * as fxPoisonCloud from '../../vendor/pixelfx/fx/nature/poison-cloud.js'
import type { PatchFxSize } from '../cards/skillEffects'

// Lazy dynamic loader for all 232 Patch pixel-effects (+ custom fire/card-flames)
const fxModules = import.meta.glob('../../vendor/pixelfx/fx/*/*.js') as Record<string, () => Promise<PatchFxModule>>

type PatchFxModule = {
  meta?: {
    name?: string
    tags?: string[]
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

const moduleCache = new Map<string, PatchFxModule>([
  ['fire/fireball', fxFireball as unknown as PatchFxModule],
  ['fire/meteor', fxMeteor as unknown as PatchFxModule],
  ['fire/brazier', fxBrazier as unknown as PatchFxModule],
  ['explosions/small-explosion', fxSmallExplosion as unknown as PatchFxModule],
  ['explosions/plasma-explosion', fxPlasmaExplosion as unknown as PatchFxModule],
  ['impacts/crit-hit', fxCritHit as unknown as PatchFxModule],
  ['impacts/ground-slam', fxGroundSlam as unknown as PatchFxModule],
  ['holy/heal', fxHeal as unknown as PatchFxModule],
  ['holy/smite', fxSmite as unknown as PatchFxModule],
  ['holy/holy-pillar', fxHolyPillar as unknown as PatchFxModule],
  ['melee/claw-swipe', fxClawSwipe as unknown as PatchFxModule],
  ['melee/heavy-cleave', fxHeavyCleave as unknown as PatchFxModule],
  ['melee/scythe-reap', fxScytheReap as unknown as PatchFxModule],
  ['projectiles/arrow', fxArrow as unknown as PatchFxModule],
  ['projectiles/magic-missile', fxMagicMissile as unknown as PatchFxModule],
  ['arcane/arcane-orb', fxArcaneOrb as unknown as PatchFxModule],
  ['arcane/star-fall', fxStarFall as unknown as PatchFxModule],
  ['spawn/dissolve-burn', fxDissolveBurn as unknown as PatchFxModule],
  ['ice/frost-nova', fxFrostNova as unknown as PatchFxModule],
  ['ice/frost-breath', fxFrostBreath as unknown as PatchFxModule],
  ['ice/freeze', fxFreeze as unknown as PatchFxModule],
  ['ice/ice-shatter', fxIceShatter as unknown as PatchFxModule],
  ['ice/ice-lance', fxIceLance as unknown as PatchFxModule],
  ['lightning/lightning-strike', fxLightningStrike as unknown as PatchFxModule],
  ['lightning/ball-lightning', fxBallLightning as unknown as PatchFxModule],
  ['shadow/dark-explosion', fxDarkExplosion as unknown as PatchFxModule],
  ['nature/poison-cloud', fxPoisonCloud as unknown as PatchFxModule],
])

const tmpFrom = new Vector3()
const tmpTo = new Vector3()

function modulePath(effectId: string) {
  return `../../vendor/pixelfx/fx/${effectId}.js`
}

const SIZE_SCALE: Record<PatchFxSize, number> = {
  small: 1.85,
  medium: 2.75,
  large: 4.1,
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
  travelDuration,
  beam = false,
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
  travelDuration?: number
  beam?: boolean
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
      flightTime: 0,
      finished: false,
      drewOnce: false,
      shouldLoop: loop ?? !!meta.loop,
      directional: Array.isArray(meta.tags) && meta.tags.includes('directional'),
    }
  }, [mod, palette, mirror, seed, playKey, loop])

  useEffect(() => () => runtime?.texture.dispose(), [runtime])

  useFrame(({ camera, size: viewport }, rawDt) => {
    const obj = spriteRef.current
    if (!obj || !runtime || !mod) return

    const { meta, fx, frame, image, ctx, texture, ox, oy, shouldLoop, directional } = runtime
    const step = 1 / Math.max(10, meta.fps)
    const clampedSpeed = Math.max(0.1, Math.min(3, speed))
    const isTravelling = !!(from && to)
    const travelDur = travelDuration ?? 0.85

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
      const dt = Math.min(0.1, rawDt) * clampedSpeed
      if (isTravelling) {
        runtime.flightTime += dt
        if (runtime.flightTime >= travelDur) {
          runtime.finished = true
          obj.visible = false
          return
        }
      }
      runtime.acc = Math.min(runtime.acc + dt, 0.25)
      let stepped = false
      while (runtime.acc >= step) {
        runtime.acc -= step
        if (!isTravelling && !shouldLoop && fx.t >= meta.duration) {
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
        const tt = shouldLoop || isTravelling ? fx.t % meta.duration : Math.min(fx.t, meta.duration)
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
    const normalized = Math.min(1.4, Math.max(0.75, maxDim / 128))
    const worldW = baseScale * normalized
    obj.scale.set(worldW, worldW * aspect, 1)

    if (from && to && !reducedMotion) {
      if (beam) {
        // Directional breath/beam cone anchored from shooter mouth toward target!
        obj.position.set(
          from[0] + (to[0] - from[0]) * 0.44,
          from[1] + (to[1] - from[1]) * 0.44,
          from[2] + (to[2] - from[2]) * 0.44,
        )
      } else {
        const progress = Math.max(0, Math.min(1, runtime.flightTime / Math.max(0.18, travelDur)))
        const arc = Math.sin(Math.PI * progress) * 0.36
        obj.position.set(
          from[0] + (to[0] - from[0]) * progress,
          from[1] + (to[1] - from[1]) * progress + arc,
          from[2] + (to[2] - from[2]) * progress,
        )
      }
      if (directional) {
        tmpFrom.set(from[0], from[1], from[2]).project(camera)
        tmpTo.set(to[0], to[1], to[2]).project(camera)
        const dx = (tmpTo.x - tmpFrom.x) * viewport.width
        const dy = (tmpTo.y - tmpFrom.y) * viewport.height
        obj.material.rotation = Math.atan2(dy, dx)
      } else {
        obj.material.rotation = 0
      }
    } else {
      obj.position.set(position[0], position[1], position[2])
      obj.material.rotation = 0
    }
  })

  if (!runtime) return null

  return (
    <sprite ref={spriteRef} visible={false} renderOrder={renderOrder}>
      <spriteMaterial map={runtime.texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}
