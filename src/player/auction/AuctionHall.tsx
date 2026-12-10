// The auction house as a Gaussian splat room, with the auction emperor behind the podium.
import { Suspense } from 'react'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { SplatRoom } from '../casino/CasinoSplats'
import { AuctionEmperor } from './AuctionEmperor'
import { AUCTION_LIGHTS, getAuctionHallCloud } from './auctionHallSceneData'

export function AuctionHall() {
  return <>
    <color attach="background" args={['#070a18']} />
    <ArenaArtLayer kind="table" renderOrder={1} solidSurface>
      <SplatRoom cloud={getAuctionHallCloud} lights={AUCTION_LIGHTS} />
    </ArenaArtLayer>
    <Suspense fallback={null}><AuctionEmperor /></Suspense>
  </>
}
