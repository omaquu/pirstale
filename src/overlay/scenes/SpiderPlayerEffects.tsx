import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { makeSilkBinding } from '../../effects/boss/lukki/seittilaukaus/effect'

export function spiderVenomStrength(poisoned: boolean | undefined, tickAt: number | undefined, reducedMotion: boolean) {
  const age = (performance.now() - (tickAt ?? -Infinity)) / 1000
  const pulse = !reducedMotion && age >= 0 && age < .52 ? .44 * (1 - age / .52) ** 2 : 0
  return (poisoned ? .44 : 0) + pulse
}

export function SpiderSilkBinding({ reducedMotion }: { reducedMotion: boolean }) {
  const net = useMemo(() => makeSilkBinding(), [])
  const started = useRef(performance.now())
  useFrame(() => {
    const settle = reducedMotion ? 1 : Math.min(1, (performance.now() - started.current) / 210)
    net.scale.set(1 + .21 * (1 - settle), 1, 1 + .25 * (1 - settle))
    net.material.opacity = .64 + .28 * settle
  })
  useEffect(() => () => {
    net.geometry.dispose()
    net.material.dispose()
  }, [net])
  return <primitive name="Varjolukin kiinnittynyt seitti" object={net} />
}
