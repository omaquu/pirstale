import { RoomStage } from './RoomStage'
import { useState } from 'react'
import type { PracticeTable } from '../cards/card'
import { MerchantExchange, MerchantShop, gold, type MerchantCard, type MarketAction, type ShopStock } from './MarketScenes'
import './merchant.css'

const art = `${import.meta.env.BASE_URL}cards/market/`
type ShopStation = 'packs' | 'exchange' | 'sell'

const SPEECH: Record<ShopStation | 'hall', string> = {
  packs: 'Tule lähemmäs. Nämä pakat ovat tämän päivän parhaat.',
  exchange: 'Vaihtokorttini vaihtuvat 3 tunnin välein — mukana on myös pelaajien tuomia löytöjä ja tarjouksia!',
  sell: 'Näytä korttisi tai varusteesi. Maksan kullassa heti.',
  hall: 'Katsele vapaasti ympärillesi Sirpaleiden puodissa.',
}

export default function MerchantRoom({
  stock,
  cards,
  merchantResetsAt,
  merchantStockKeys = [],
  merchantGearBought = {},
  gearStock,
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
  merchantGearBought?: Record<string, number>
  gearStock: Record<string, number>
  balance: number
  blocked: boolean
  trade: (action: MarketAction) => Promise<void>
  inventory: Record<string, number>
  packs: number
  heroes: PracticeTable['heroes']
}) {
  const [station, setStation] = useState<ShopStation>('packs')
  const [viewHall, setViewHall] = useState(false)
  const [failed, setFailed] = useState(false)
  const activeShot = viewHall ? 'hall' : station
  const discountCount = cards.filter((c) => (c.discount ?? 0) > 0).length

  return (
    <section
      className="merchant-room merchant-room-3d"
      data-hall-view={viewHall ? '1' : undefined}
      aria-label="Sirpaleiden puoti"
      style={failed ? { backgroundImage: `url('${art}merchant-interior.webp')` } : undefined}
    >
      <div className="merchant-3d-backdrop" aria-hidden="true">
        <RoomStage room="shop" shot={activeShot} onFailure={() => setFailed(true)} />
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
        <div className="merchant-3d-title">
          <h2>Sirpaleiden puoti</h2>
          <span className="merchant-3d-gold">◈ {gold(balance)}</span>
        </div>
        <nav className="merchant-3d-stations" aria-label="Kaupan osastot">
          <button
            type="button"
            className="player-button"
            aria-pressed={!viewHall && station === 'packs'}
            onClick={() => { setStation('packs'); setViewHall(false) }}
          >
            📦 Korttipakat
          </button>
          <button
            type="button"
            className="player-button"
            aria-pressed={!viewHall && station === 'exchange'}
            onClick={() => { setStation('exchange'); setViewHall(false) }}
          >
            🔄 Vaihtokortit ({cards.length}){discountCount > 0 ? ` · ALE!` : ''}
          </button>
          <button
            type="button"
            className="player-button"
            aria-pressed={!viewHall && station === 'sell'}
            onClick={() => { setStation('sell'); setViewHall(false) }}
          >
            💰 Myy Mirellalle
          </button>
          <button
            type="button"
            className="player-button merchant-hall-toggle"
            aria-pressed={viewHall}
            onClick={() => setViewHall((v) => !v)}
          >
            {viewHall ? '📋 Avaa tiski' : '👁️ Katsele 3D-puotia'}
          </button>
        </nav>
      </header>

      <div className="merchant-speech merchant-speech-3d" key={activeShot}>
        <strong>Mirella</strong>
        <p>{SPEECH[activeShot]}</p>
      </div>

      {!viewHall && (
        <div className="merchant-book merchant-book-3d" key={station}>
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
                merchantGearBought={merchantGearBought}
                gearStock={gearStock}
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
                merchantGearBought={merchantGearBought}
                gearStock={gearStock}
                heroes={heroes}
                balance={balance}
                blocked={blocked}
                trade={trade}
              />
            )}
          </div>
        </div>
      )}
    </section>
  )
}
