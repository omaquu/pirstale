// A hall room drawn as Gaussian splats in its own Dev render profile (tuned and saved like the Casino).
import { useEffect, type ReactNode } from 'react'
import type { Matrix4 } from 'three'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { getArenaRenderProfile, setArenaRenderProfile, type ArenaRenderProfile } from '../../overlay/devRenderSettings'
import type { KittDioramaCloud, Vec3 } from '../../overlay/kitt/kittSurface'
import { SplatRoom } from '../casino/CasinoSplats'

export function SplatInterior({ profile, cloud, lights, background, children, animate }: {
  profile: ArenaRenderProfile; cloud: () => KittDioramaCloud
  lights: { position: Vec3; color: string; range: number }[]; background: string; children?: ReactNode
  animate?: (groupMats: Matrix4[], time: number) => void
}) {
  useEffect(() => {
    const previous = getArenaRenderProfile()
    setArenaRenderProfile(profile)
    return () => setArenaRenderProfile(previous)
  }, [profile])
  return <>
    <color attach="background" args={[background]} />
    <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
      <SplatRoom cloud={cloud} lights={lights} animate={animate} />
    </ArenaArtLayer>
    {children}
  </>
}
