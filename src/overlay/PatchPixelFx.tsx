import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, DoubleSide, Mesh, NearestFilter, Sprite, SRGBColorSpace, Vector3 } from 'three'
import { clearFrame, composite, createFrame, createFx, drawActor, actorAlphaOf, painterFor, PAL, stockActor } from '../../vendor/pixelfx/core/index.js'
import * as fxFireball from '../../vendor/pixelfx/fx/fire/fireball.js'
import * as fxMeteor from '../../vendor/pixelfx/fx/fire/meteor.js'
import * as fxBrazier from '../../vendor/pixelfx/fx/fire/brazier.js'
import * as fxFlamePillar from '../../vendor/pixelfx/fx/fire/flame-pillar.js'
import * as fxFireRing from '../../vendor/pixelfx/fx/fire/fire-ring.js'
import * as fxFireTornado from '../../vendor/pixelfx/fx/fire/fire-tornado.js'
import * as fxFireBreath from '../../vendor/pixelfx/fx/fire/fire-breath.js'
import * as fxBigExplosion from '../../vendor/pixelfx/fx/explosions/big-explosion.js'
import * as fxSmallExplosion from '../../vendor/pixelfx/fx/explosions/small-explosion.js'
import * as fxPlasmaExplosion from '../../vendor/pixelfx/fx/explosions/plasma-explosion.js'
import * as fxFireworkBurst from '../../vendor/pixelfx/fx/explosions/firework-burst.js'
import * as fxCritHit from '../../vendor/pixelfx/fx/impacts/crit-hit.js'
import * as fxGroundSlam from '../../vendor/pixelfx/fx/impacts/ground-slam.js'
import * as fxHeal from '../../vendor/pixelfx/fx/holy/heal.js'
import * as fxHealAoe from '../../vendor/pixelfx/fx/holy/heal-aoe.js'
import * as fxSmite from '../../vendor/pixelfx/fx/holy/smite.js'
import * as fxHolyPillar from '../../vendor/pixelfx/fx/holy/holy-pillar.js'
import * as fxDivineShield from '../../vendor/pixelfx/fx/holy/divine-shield.js'
import * as fxBlessing from '../../vendor/pixelfx/fx/holy/blessing.js'
import * as fxSunburst from '../../vendor/pixelfx/fx/holy/sunburst.js'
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
import * as fxBlizzardVortex from '../../vendor/pixelfx/fx/ice/blizzard-vortex.js'
import * as fxIceSpikes from '../../vendor/pixelfx/fx/ice/ice-spikes.js'
import * as fxIcicleFall from '../../vendor/pixelfx/fx/ice/icicle-fall.js'
import * as fxLightningStrike from '../../vendor/pixelfx/fx/lightning/lightning-strike.js'
import * as fxBallLightning from '../../vendor/pixelfx/fx/lightning/ball-lightning.js'
import * as fxStormCloud from '../../vendor/pixelfx/fx/lightning/storm-cloud.js'
import * as fxChainLightning from '../../vendor/pixelfx/fx/lightning/chain-lightning.js'
import * as fxChargeUp from '../../vendor/pixelfx/fx/lightning/charge-up.js'
import * as fxDarkExplosion from '../../vendor/pixelfx/fx/shadow/dark-explosion.js'
import * as fxEclipse from '../../vendor/pixelfx/fx/shadow/eclipse.js'
import * as fxPoisonCloud from '../../vendor/pixelfx/fx/nature/poison-cloud.js'
import * as fxHealingBloom from '../../vendor/pixelfx/fx/nature/healing-bloom.js'
import * as fxRootSnare from '../../vendor/pixelfx/fx/nature/root-snare.js'
import * as fxAcidSplash from '../../vendor/pixelfx/fx/nature/acid-splash.js'
import * as fxSporeBurst from '../../vendor/pixelfx/fx/nature/spore-burst.js'
import * as fxThorns from '../../vendor/pixelfx/fx/nature/thorns.js'
import * as fxWebRain from '../../vendor/pixelfx/fx/nature/web-rain.js'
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
  ['fire/flame-pillar', fxFlamePillar as unknown as PatchFxModule],
  ['fire/fire-ring', fxFireRing as unknown as PatchFxModule],
  ['fire/fire-tornado', fxFireTornado as unknown as PatchFxModule],
  ['fire/fire-breath', fxFireBreath as unknown as PatchFxModule],
  ['explosions/big-explosion', fxBigExplosion as unknown as PatchFxModule],
  ['explosions/small-explosion', fxSmallExplosion as unknown as PatchFxModule],
  ['explosions/plasma-explosion', fxPlasmaExplosion as unknown as PatchFxModule],
  ['explosions/firework-burst', fxFireworkBurst as unknown as PatchFxModule],
  ['impacts/crit-hit', fxCritHit as unknown as PatchFxModule],
  ['impacts/ground-slam', fxGroundSlam as unknown as PatchFxModule],
  ['holy/heal', fxHeal as unknown as PatchFxModule],
  ['holy/heal-aoe', fxHealAoe as unknown as PatchFxModule],
  ['holy/smite', fxSmite as unknown as PatchFxModule],
  ['holy/holy-pillar', fxHolyPillar as unknown as PatchFxModule],
  ['holy/divine-shield', fxDivineShield as unknown as PatchFxModule],
  ['holy/blessing', fxBlessing as unknown as PatchFxModule],
  ['holy/sunburst', fxSunburst as unknown as PatchFxModule],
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
  ['ice/blizzard-vortex', fxBlizzardVortex as unknown as PatchFxModule],
  ['ice/ice-spikes', fxIceSpikes as unknown as PatchFxModule],
  ['ice/icicle-fall', fxIcicleFall as unknown as PatchFxModule],
  ['lightning/lightning-strike', fxLightningStrike as unknown as PatchFxModule],
  ['lightning/ball-lightning', fxBallLightning as unknown as PatchFxModule],
  ['lightning/storm-cloud', fxStormCloud as unknown as PatchFxModule],
  ['lightning/chain-lightning', fxChainLightning as unknown as PatchFxModule],
  ['lightning/charge-up', fxChargeUp as unknown as PatchFxModule],
  ['shadow/dark-explosion', fxDarkExplosion as unknown as PatchFxModule],
  ['shadow/eclipse', fxEclipse as unknown as PatchFxModule],
  ['nature/poison-cloud', fxPoisonCloud as unknown as PatchFxModule],
  ['nature/healing-bloom', fxHealingBloom as unknown as PatchFxModule],
  ['nature/root-snare', fxRootSnare as unknown as PatchFxModule],
  ['nature/acid-splash', fxAcidSplash as unknown as PatchFxModule],
  ['nature/spore-burst', fxSporeBurst as unknown as PatchFxModule],
  ['nature/thorns', fxThorns as unknown as PatchFxModule],
  ['nature/web-rain', fxWebRain as unknown as PatchFxModule],
])

const tmpFrom = new Vector3()
const tmpTo = new Vector3()

function modulePath(effectId: string) {
  return `../../vendor/pixelfx/fx/${effectId}.js`
}

const SIZE_SCALE: Record<PatchFxSize, number> = {
  small: 1.95,
  medium: 2.9,
  large: 4.35,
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
  groundPlane = false,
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
  groundPlane?: boolean
  loop?: boolean
  reducedMotion?: boolean
  renderOrder?: number
}) {
  const spriteRef = useRef<Sprite>(null)
  const groundRef = useRef<Mesh>(null)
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
    const [baseW, baseH] = meta.size
    const [baseOx, baseOy] = meta.origin
    // Generous transparent padding for radial fire/magic halos so they NEVER clip into a square box,
    // and compact padding for directional mouth beams so the cone spans full length from mouth to target!
    const pad = beam ? 14 : Math.round(Math.max(baseW, baseH) * 0.36)
    const w = baseW + pad * 2
    const h = baseH + pad * 2
    const ox = baseOx + pad
    const oy = baseOy + pad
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
    // Pre-warm breath/cone loops so frame 0 already blasts ice vividly right out of the dragon's mouth!
    if (beam) fx.update(0.32)
    return {
      meta,
      baseW,
      baseH,
      baseOx,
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
  }, [mod, palette, mirror, seed, playKey, loop, beam])

  useEffect(() => () => runtime?.texture.dispose(), [runtime])

  useFrame(({ camera, size: viewport }, rawDt) => {
    const obj = groundPlane ? groundRef.current : spriteRef.current
    if (!obj || !runtime || !mod) return

    const { meta, fx, frame, image, ctx, texture, ox, oy, w, h, baseW, baseH, baseOx, shouldLoop, directional } = runtime
    const step = 1 / Math.max(10, meta.fps)
    const clampedSpeed = Math.max(0.1, Math.min(3, speed))
    const isTravelling = !!(from && to)
    const travelDur = travelDuration ?? (beam ? 1.45 : 0.85)

    // Smooth radial edge vignette for radial glow halos (skipped for directional mouth beams so mouth jet stays bright!)
    const featherEdges = () => {
      if (beam) return
      const data = image.data
      const cx = w * 0.5
      const cy = h * 0.5
      const rx = w * 0.48
      const ry = h * 0.48
      for (let py = 0; py < h; py++) {
        const dy = (py - cy) / ry
        const dy2 = dy * dy
        for (let px = 0; px < w; px++) {
          const dx = (px - cx) / rx
          const r = Math.sqrt(dx * dx + dy2)
          if (r > 0.74) {
            const j = (py * w + px) * 4 + 3
            const a = data[j]
            if (a > 0) {
              const t = Math.max(0, Math.min(1, (1.0 - r) / 0.26))
              data[j] = Math.round(a * t * t * (3 - 2 * t))
            }
          }
        }
      }
    }

    if (reducedMotion) {
      if (!runtime.drewOnce) {
        fx.update(Math.min(0.45, meta.duration * 0.4))
        clearFrame(frame)
        fx.draw(frame, 'back')
        if (meta.actor && character) {
          drawActor(painterFor(frame).place(ox, oy, mirror), fx.options.actor ?? stockActor(), actorAlphaOf(mod, fx.t, fx.options))
        }
        fx.draw(frame, 'front')
        composite(frame, image.data, null, 1.38)
        featherEdges()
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
        composite(frame, image.data, null, 1.38)
        featherEdges()
        ctx.putImageData(image, 0, 0)
        texture.needsUpdate = true
        runtime.drewOnce = true
      }
      obj.visible = true
    }

    const baseScale = SIZE_SCALE[size]
    const aspect = h / Math.max(1, w)
    const maxDim = Math.max(baseW, baseH)
    const normalized = Math.min(1.4, Math.max(0.78, maxDim / 128))
    const padScale = w / Math.max(1, baseW)
    const worldW = baseScale * normalized * padScale
    const worldH = worldW * aspect

    if (groundPlane && groundRef.current) {
      // 45° isometric flat tabletop plane (shockwaves, frost rings, snare webs, holy blessing circles!)
      const flatW = worldW * 1.12
      const flatH = flatW
      const offX = (0.5 - ox / w) * flatW
      const offZ = (0.5 - oy / h) * flatH
      groundRef.current.scale.set(flatW, flatH, 1)
      groundRef.current.position.set(position[0] + offX, Math.max(0.055, position[1]), position[2] + offZ)
      return
    }

    const sprite = spriteRef.current
    if (!sprite) return

    // Anchor sprite pivot EXACTLY on meta.origin (ox, oy) so craters, slashes, freeze & frost breath hit dead-center!
    const pivotX = mirror ? 1 - ox / w : ox / w
    const pivotY = 1 - oy / h
    sprite.center.set(pivotX, pivotY)
    sprite.scale.set(worldW, worldH, 1)

    if (from && to) {
      tmpFrom.set(from[0], from[1], from[2]).project(camera)
      tmpTo.set(to[0], to[1], to[2]).project(camera)
      const dxNdc = tmpTo.x - tmpFrom.x
      const dyNdc = tmpTo.y - tmpFrom.y
      const dxPx = dxNdc * viewport.width
      const dyPx = dyNdc * viewport.height

      if (beam) {
        // Anchor mouth (ox, oy) directly inside the boss's open jaws and stretch the full icy cone straight onto the target hero!
        const halfVisW = 1 / Math.max(0.02, Math.abs(camera.projectionMatrix.elements[0] || 0.1))
        const halfVisH = 1 / Math.max(0.02, Math.abs(camera.projectionMatrix.elements[5] || 0.1))
        const dxWorld = dxNdc * halfVisW
        const dyWorld = dyNdc * halfVisH
        const distWorld = Math.hypot(dxWorld, dyWorld)
        const activeFrac = Math.max(0.45, (baseW - baseOx) / Math.max(1, w))
        const beamW = Math.max(3.6, (distWorld * 1.18) / activeFrac)
        const beamH = beamW * aspect * 1.38
        sprite.scale.set(beamW, beamH, 1)
        sprite.position.set(from[0], from[1], from[2])
        sprite.material.rotation = Math.atan2(dyWorld, dxWorld)
      } else if (!reducedMotion) {
        const progress = Math.max(0, Math.min(1, runtime.flightTime / Math.max(0.18, travelDur)))
        const arc = Math.sin(Math.PI * progress) * 0.36
        sprite.position.set(
          from[0] + (to[0] - from[0]) * progress,
          from[1] + (to[1] - from[1]) * progress + arc,
          from[2] + (to[2] - from[2]) * progress,
        )
        sprite.material.rotation = directional ? Math.atan2(dyPx, dxPx) : 0
      } else {
        sprite.position.set(to[0], to[1], to[2])
        sprite.material.rotation = 0
      }
    } else {
      sprite.position.set(position[0], position[1], position[2])
      sprite.material.rotation = 0
    }
  })

  if (!runtime) return null

  if (groundPlane) {
    return (
      <mesh ref={groundRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={renderOrder}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={runtime.texture}
          transparent
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
          side={DoubleSide}
        />
      </mesh>
    )
  }

  return (
    <sprite ref={spriteRef} visible={false} renderOrder={renderOrder}>
      <spriteMaterial map={runtime.texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}
