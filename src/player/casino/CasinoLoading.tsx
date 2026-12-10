import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'

/**
 * The Kasino's loading screen. It stays up until the scene has drawn its first frame and
 * every texture and model is in, then fades out and hands over to the camera intro.
 */
export function CasinoLoading({ ready, onLoaded }: { ready: boolean; onLoaded: () => void }) {
  const { active, progress } = useProgress()
  const [fading, setFading] = useState(false)
  const [gone, setGone] = useState(false)
  const [tick, setTick] = useState(0)
  const shown = useRef(performance.now())
  const loaded = useRef(onLoaded)
  loaded.current = onLoaded

  useEffect(() => {
    if (fading) return
    // Give a stuck download 25 s before opening the doors anyway.
    const waited = performance.now() - shown.current
    const done = ready && (!active || waited > 25_000)
    if (!done) {
      const retry = setTimeout(() => setTick(n => n + 1), 1000)
      return () => clearTimeout(retry)
    }
    // A short beat after the last file, so shaders compile behind the curtain.
    const timer = setTimeout(() => {
      setFading(true)
      loaded.current()
    }, Math.max(700, 1400 - waited))
    return () => clearTimeout(timer)
  }, [ready, active, fading, tick])

  useEffect(() => {
    if (!fading) return
    const timer = setTimeout(() => setGone(true), 900)
    return () => clearTimeout(timer)
  }, [fading])

  if (gone) return null
  const percent = ready && !active ? 100 : Math.min(99, Math.round(progress * 0.9 + (ready ? 10 : 0)))
  return <div className="casino-loading" data-fading={fading} role="status" aria-live="polite">
    <div className="casino-loading-card">
      <p className="casino-loading-title">KASINO</p>
      <div className="casino-loading-bar" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
      <p className="casino-loading-text">{percent < 100 ? `Kasino latautuu · ${percent} %` : 'Ovet aukeavat'}</p>
    </div>
  </div>
}
