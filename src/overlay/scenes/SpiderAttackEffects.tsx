import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Group, Vector3 } from 'three'
import { SpiderBite, SPIDER_BITE_ID } from '../../effects/boss/lukki/purema/effect'
import { WEB_SHOT_ID, WEB_SHOT_LAUNCH_MS, WebShot } from '../../effects/boss/lukki/seittilaukaus/effect'
import { WEB_RAIN_ID, WebRain } from '../../effects/boss/lukki/seittisade/effect'
import { getDevRenderSettings } from '../devRenderSettings'
import type { PatchFxSpec } from '../../cards/skillEffects'

const effectIds = new Set([SPIDER_BITE_ID, WEB_SHOT_ID, WEB_RAIN_ID])
export const usesSpiderAttackEffect = (id: string) => effectIds.has(id)

const rainPositions = [[-1.42, .08, .74], [0, .08, 1.34], [1.42, .08, .74]] as const

export function SpiderAttackEffect({ fx, reducedMotion, bossPose }: {
  fx: PatchFxSpec; reducedMotion: boolean; bossPose?: RefObject<Group | null>
}) {
  const effects = useMemo(() => {
    if (fx.effect === SPIDER_BITE_ID) return [new SpiderBite(fx.seed)]
    if (fx.effect === WEB_SHOT_ID) return [new WebShot(fx.seed)]
    return rainPositions.map(([x, y, z], index) => {
      const effect = new WebRain((fx.seed ?? 0) + index)
      effect.position.set(x, y, z)
      return effect
    })
  }, [fx.effect, fx.seed])
  const muzzle = useMemo(() => new Vector3(), [])
  const shotStart = useMemo(() => [0, 0, 0] as [number, number, number], [])
  const launchedAt = useRef<number>(-Infinity)
  useEffect(() => () => effects.forEach(effect => effect.dispose()), [effects])

  useFrame(() => {
    if (fx.startedAt === undefined) return
    const age = (performance.now() - fx.startedAt) / 1000
    // Effects share the arena's brightness control and preserve the original silk colors.
    const brightness = getDevRenderSettings().brightness
    for (const effect of effects) {
      if (effect instanceof SpiderBite && fx.position) effect.position.set(...fx.position)
      if (effect instanceof WebShot && fx.from && fx.to && age >= WEB_SHOT_LAUNCH_MS / 1000
          && launchedAt.current !== fx.startedAt) {
        const pose = !reducedMotion && bossPose?.current
        if (pose) pose.localToWorld(muzzle.set(0, 1.43, -1.31)).toArray(shotStart)
        effect.setPath(pose ? shotStart : fx.from, fx.to)
        launchedAt.current = fx.startedAt
      }
      effect.seek(age, brightness, reducedMotion)
    }
  })

  return <group name={fx.effect}>
    {effects.map((effect, index) => <primitive key={index} object={effect} />)}
  </group>
}
