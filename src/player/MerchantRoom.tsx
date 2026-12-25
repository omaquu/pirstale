import { RoomStage } from './RoomStage'
import { useState } from 'react'
import type { AwakenedGearCard, PracticeTable } from '../cards/card'
import { MerchantExchange, MerchantShop, gold, type MerchantCard, type MarketAction, type ShopStock } from './MarketScenes'
import './merchant.css'

const art = `${import.meta.env.BASE_URL}cards/market/`
type ShopStation = 'packs' | 'exchange' | 'sell'

const SPEECH: Record<ShopStation, string> = {
  packs: 'Tule lähemmäs. Nämä pakat ovat tämän päivän parhaat.',
  exchange: 'Vaihtokorttini vaihtuvat 3 tunnin välein — hinnat elävät varastoni määrän mukaan ja huomioin myös päivitykset sekä varusteet!',
  sell: 'Näytä korttisi tai varusteesi. Maksan kullassa heti — päivitetyt ja varustetut kortit ovat arvokkaampia.',
}

export default function MerchantRoom({
  stock,
  cards,
  merchantResetsAt,
  merchantStockKeys = [],
  merchantStockCounts = {},
  merchantGearBought = {},
  gearStock,
  awakenedGear = [],
  balance,
  blocked,
  trade,
  inventory,
  packs,
  heroes,
}: {
  stock?: ShopStock
  cards: MerchantCard[]
  merchantResetsAt?: number
  merchantStockKeys?: string[]
  merchantStockCounts?: Record<string, number>
  merchantGearBought?: Record<string, number>
  gearStock: Record<string, number>
  awakenedGear?: AwakenedGearCard[]
  balance: number
  blocked: boolean
  trade: (action: MarketAction) => Promise<void>
  inventory: Record<string, number>
  packs: number
  heroes: PracticeTable['heroes']
}) {
  const [station, setStation] = useState<ShopStation>('packs')
  const [failed, setFailed] = useState(false)
  const discountCount = cards.filter((c) => (c.discount ?? 0) > 0).length

  return (
    <section
      className="merchant-room merchant-room-3d"
      aria-label="Kauppa"
      style={failed ? { backgroundImage: `url('${art}merchant-interior.webp')` } : undefined}
    >
      <div className="merchant-3d-backdrop" aria-hidden="true">
        <RoomStage room="shop" shot={station} onFailure={() => setFailed(true)} />
        {failed && (
          <>
            <div className="merchant-stage-glow" />
            <div className="merchant-actor">
              <img src={`${art}merchant-actor.webp`} alt="" decoding="async" />
            </div>
            <div className="merchant-counter"><i /></div>
          </>
        )}
      </div>

      <header className="merchant-3d-topbar">
        <nav className="merchant-3d-stations" aria-label="Kaupan osastot">
          <button
            type="button"
            className="player-button"
            aria-pressed={station === 'packs'}
            onClick={() => setStation('packs')}
          >
            📦 Korttipakat
          </button>
          <button
            type="button"
            className="player-button"
            aria-pressed={station === 'exchange'}
            onClick={() => setStation('exchange')}
          >
            🔄 Vaihtokortit ({cards.length}){discountCount > 0 ? ` · ALE!` : ''}
          </button>
          <button
            type="button"
            className="player-button"
            aria-pressed={station === 'sell'}
            onClick={() => setStation('sell')}
          >
            💰 Myy Mirellalle
          </button>
        </nav>
        <span className="merchant-3d-gold">◈ {gold(balance)}</span>
      </header>

      <div className="merchant-speech merchant-speech-3d" key={station}>
        <strong>Mirella</strong>
        <p>{SPEECH[station]}</p>
      </div>

      <div className="merchant-book merchant-book-3d" key={`book-${station}`}>
        <div className="merchant-book-content">
          {station === 'packs' && (
            <MerchantShop stock={stock} balance={balance} blocked={blocked} trade={trade} inventory={inventory} packs={packs} />
          )}
          {station === 'exchange' && (
            <MerchantExchange
              mode="buy"
              cards={cards}
              resetsAt={merchantResetsAt}
              merchantStockKeys={merchantStockKeys}
              merchantStockCounts={merchantStockCounts}
              merchantGearBought={merchantGearBought}
              gearStock={gearStock}
              awakenedGear={awakenedGear}
              heroes={heroes}
              balance={balance}
              blocked={blocked}
              trade={trade}
            />
          )}
          {station === 'sell' && (
            <MerchantExchange
              mode="sell"
              cards={cards}
              resetsAt={merchantResetsAt}
              merchantStockKeys={merchantStockKeys}
              merchantStockCounts={merchantStockCounts}
              merchantGearBought={merchantGearBought}
              gearStock={gearStock}
              awakenedGear={awakenedGear}
              heroes={heroes}
              balance={balance}
              blocked={blocked}
              trade={trade}
            />
          )}
        </div>
      </div>
    </section>
  )
}
