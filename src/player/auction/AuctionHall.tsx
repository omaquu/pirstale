// The auction house as a Gaussian splat room, with the auction emperor behind the podium.
import { Suspense, useEffect } from 'react'
import { getArenaRenderProfile, setArenaRenderProfile } from '../../overlay/devRenderSettings'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { SplatRoom } from '../casino/CasinoSplats'
import { AuctionEmperor } from './AuctionEmperor'
import { AUCTION_LIGHTS, getAuctionHallCloud } from './auctionHallSceneData'

export function AuctionHall() {
  // The auction house has its own Dev render profile, tuned and saved like the Casino's.
  useEffect(() => {
    const previous = getArenaRenderProfile()
    setArenaRenderProfile('auction')
    return () => setArenaRenderProfile(previous)
  }, [])
  return <>
    <color attach="background" args={['#070a18']} />
    <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
      <SplatRoom cloud={getAuctionHallCloud} lights={AUCTION_LIGHTS} />
    </ArenaArtLayer>
    <ArenaArtLayer kind="dealer" renderOrder={5}>
      <Suspense fallback={null}><AuctionEmperor /></Suspense>
    </ArenaArtLayer>
  </>
}
