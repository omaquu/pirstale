import { RoomStage } from './RoomStage'
import { Component, lazy, Suspense, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { PracticeTable } from '../cards/card'
import { MerchantExchange, MerchantShop, gold, type MerchantCard, type MarketAction, type ShopStock } from './MarketScenes'
import './merchant.css'

const MerchantActor = lazy(() => import('./MerchantActor'))
const art = `${import.meta.env.BASE_URL}cards/market/`

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

function Shopkeeper({ selling, compact }: { selling: boolean; compact: boolean }) {
  const [motion, setMotion] = useState(false)
  const [ready, setReady] = useState(false)
  const showActor = useCallback(() => setReady(true), [])
  const hideActor = useCallback(() => setReady(false), [])
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setReady(false)
      setMotion(!preference.matches && !compact)
    }
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [compact])

  return <aside className="merchant-stage" aria-label="Kauppias Mirella">
    <div className="merchant-speech" key={String(selling)}>
      <strong>Mirella</strong>
      <p>{selling ? 'Näytä korttisi. Maksan kullassa heti.' : 'Tule lähemmäs. Nämä pakat ovat tämän päivän parhaat.'}</p>
    </div>
    <div className="merchant-stage-glow" aria-hidden="true" />
    <div className="merchant-actor" aria-hidden="true" data-scene={motion && ready}>
      <img src={`${art}merchant-actor.webp`} alt="" decoding="async" />
      {motion && <SceneBoundary onFailure={hideActor}><Suspense fallback={null}><MerchantActor source={`${art}merchant-actor.webp`} onReady={showActor} /></Suspense></SceneBoundary>}
    </div>
    <div className="merchant-counter" aria-hidden="true"><i /></div>
  </aside>
}

export default function MerchantRoom({ stock, cards, gearStock, balance, blocked, trade, inventory, packs, heroes, active, compact }: {
  stock?: ShopStock; cards: MerchantCard[]; gearStock: Record<string,number>; balance: number; blocked: boolean; trade: (action: MarketAction) => Promise<void>;
  inventory: Record<string, number>; packs: number; heroes: PracticeTable['heroes']; active?: string; compact: boolean;
}) {
  const [mode, setMode] = useState<'buy' | 'sell'>('buy')
  return <section className="merchant-room" style={{ '--merchant-room-art': `url('${art}merchant-interior.webp')` } as CSSProperties} aria-label="Sirpaleiden puoti">
    <RoomStage room="shop" />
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
    <Shopkeeper selling={mode === 'sell'} compact={compact} />
  </section>
}
