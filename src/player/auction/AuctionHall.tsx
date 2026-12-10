// The auction house as a Gaussian splat room, with the auction emperor behind the podium.
import { Suspense } from 'react'
import { ArenaArtLayer } from '../../overlay/ArenaArtLayer'
import { SplatInterior } from '../rooms/SplatInterior'
import { AuctionEmperor } from './AuctionEmperor'
import { AUCTION_LIGHTS, getAuctionHallCloud } from './auctionHallSceneData'

export function AuctionHall() {
  return <SplatInterior profile="auction" cloud={getAuctionHallCloud} lights={AUCTION_LIGHTS} background="#070a18">
    <ArenaArtLayer kind="dealer" renderOrder={5}>
      <Suspense fallback={null}><AuctionEmperor /></Suspense>
    </ArenaArtLayer>
  </SplatInterior>
}
