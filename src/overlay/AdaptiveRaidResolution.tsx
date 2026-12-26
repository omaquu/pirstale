import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { isObsOverlayMode } from './devRenderSettings'

export function AdaptiveRaidResolution() {
  const meter = useRef({ elapsed: 0, frames: 0, fast: 0, slow: 0 })
  useFrame(({ gl, setDpr }, delta) => {
    const m = meter.current
    if (document.hidden || delta > 1 || delta <= 0) {
      m.elapsed = m.frames = m.slow = m.fast = 0
      return
    }
    m.frames++
    m.elapsed += delta
    if (m.elapsed < 2) return
    const average = m.elapsed / m.frames
    m.elapsed = m.frames = 0
    m.slow = average > .037 ? m.slow + 1 : 0
    m.fast = average < .0205 ? m.fast + 1 : 0
    if (m.slow < 2 && m.fast < 5) return
    const ratio = gl.getPixelRatio()
    const ceiling = isObsOverlayMode() ? 1 : Math.min(1.25, Math.max(1, window.devicePixelRatio || 1))
    const next = m.slow >= 2 ? Math.max(.75, ratio - .25) : Math.min(ceiling, ratio + .25)
    if (next !== ratio) setDpr(next)
    m.slow = m.fast = 0
  })
  return null
}
