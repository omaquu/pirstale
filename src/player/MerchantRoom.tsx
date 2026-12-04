import { RoomStage } from './RoomStage'
import { useState, type CSSProperties } from 'react'
import type { PracticeTable } from '../cards/card'
import { MerchantExchange, MerchantShop, gold, type MerchantCard, type MarketAction, type ShopStock } from './MarketScenes'
import './merchant.css'

const art = `${import.meta.env.BASE_URL}cards/market/`

function Shopkeeper({ mode }: { mode: 'buy' | 'sell' }) {
  const [ready, setReady] = useState(false)
  const selling = mode === 'sell'
  return <aside className="merchant-stage" aria-label="Kauppias Mirella" data-room-ready={ready}>
    <RoomStage room="shop" shot={mode} onReady={() => setReady(true)} onFailure={() => setReady(false)} />
    <div className="merchant-speech" key={String(selling)}>
      <strong>Mirella</strong>
      <p>{selling ? 'Näytä korttisi. Maksan kullassa heti.' : 'Tule lähemmäs. Nämä pakat ovat tämän päivän parhaat.'}</p>
    </div>
    <div className="merchant-stage-glow" aria-hidden="true" />
    <div className="merchant-actor" aria-hidden="true">
      <img src={`${art}merchant-actor.webp`} alt="" decoding="async" />
    </div>
    <div className="merchant-counter" aria-hidden="true"><i /></div>
  </aside>
}

export default function MerchantRoom({ stock, cards, gearStock, balance, blocked, trade, inventory, packs, heroes, active }: {
  stock?: ShopStock; cards: MerchantCard[]; gearStock: Record<string,number>; balance: number; blocked: boolean; trade: (action: MarketAction) => Promise<void>;
  inventory: Record<string, number>; packs: number; heroes: PracticeTable['heroes']; active?: string;
}) {
  const [mode, setMode] = useState<'buy' | 'sell'>('buy')
  return <section className="merchant-room" style={{ '--merchant-room-art': `url('${art}merchant-interior.webp')` } as CSSProperties} aria-label="Sirpaleiden puoti">
    <div className="merchant-book">
      <header className="merchant-book-heading"><h2>Sirpaleiden puoti</h2><span>{gold(balance)}</span></header>
      <nav className="merchant-tabs" aria-label="Kaupankäynti">
        <button type="button" className="player-button" aria-pressed={mode === 'buy'} onClick={() => setMode('buy')}>Osta</button>
        <button type="button" className="player-button" aria-pressed={mode === 'sell'} onClick={() => setMode('sell')}>Myy</button>
      </nav>
      <div className="merchant-book-content" key={mode}>
        {mode === 'buy' && <MerchantShop stock={stock} balance={balance} blocked={blocked} trade={trade} inventory={inventory} packs={packs} />}
        <MerchantExchange mode={mode} cards={cards} gearStock={gearStock} heroes={heroes} active={active} balance={balance} blocked={blocked} trade={trade} />
      </div>
    </div>
    <Shopkeeper mode={mode} />
  </section>
}
