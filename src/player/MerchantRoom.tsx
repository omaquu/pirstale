import { RoomStage } from './RoomStage'
import { useState } from 'react'
import type { AwakenedGearCard, PracticeTable } from '../cards/card'
import { MerchantExchange, MerchantQuests, MerchantShop, gold, type MerchantCard, type MarketAction, type MirellaQuestBoard, type ShopStock } from './MarketScenes'
import './merchant.css'

const art = `${import.meta.env.BASE_URL}cards/market/`
type ShopStation = 'packs' | 'exchange' | 'sell' | 'quests'

const SPEECH: Record<ShopStation, string> = {
  packs: 'Tule lähemmäs. Nämä pakat ovat tämän päivän parhaat.',
  exchange: 'Valikoimani vaihtuu 3 tunnin välein — hinnat elävät varastoni mukaan, ja yleisillä korteilla suoritat myös tehtäviäni!',
  sell: 'Näytä korttisi tai varusteesi. Maksan kullassa heti — päivitetyt ja varustetut kortit ovat arvokkaampia.',
  quests: 'Jos sinulta löytyy pyytämiäni kortteja, toimita ne tiskille — palkitsen hyvin, ja luottoasiakkaille avaan oman kassakaappini!',
}

export default function MerchantRoom({
  stock,
  cards,
  merchantResetsAt,
  merchantStockKeys = [],
  merchantStockCounts = {},
  merchantGearBought = {},
  merchantQuests,
  mirellaDiscountPercent = 0,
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
  merchantQuests?: MirellaQuestBoard
  mirellaDiscountPercent?: number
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
  const readyQuestCount = (merchantQuests?.global?.status === 'active' && merchantQuests.global.canClaim ? 1 : 0)
    + (merchantQuests?.flash?.status === 'active' && merchantQuests.flash.canClaim ? 1 : 0)
    + (merchantQuests?.daily.canClaim ? 1 : 0)
    + (merchantQuests?.weekly.canClaim ? 1 : 0)
    + (merchantQuests?.monthly?.canClaim ? 1 : 0)
  const hasSpecialQuest = Boolean(
    (merchantQuests?.global?.status === 'active' && merchantQuests.global.isMirellaSpecial)
    || (merchantQuests?.daily.isMirellaSpecial && !merchantQuests.daily.claimed)
    || (merchantQuests?.weekly.isMirellaSpecial && !merchantQuests.weekly.claimed)
    || (merchantQuests?.monthly?.isMirellaSpecial && !merchantQuests.monthly.claimed),
  )

  return (
    <section
      className="merchant-room merchant-room-3d"
      aria-label="Kauppa"
      style={failed ? { backgroundImage: `url('${art}merchant-interior.webp')` } : undefined}
    >
      <div className="merchant-3d-backdrop" aria-hidden="true">
        <RoomStage room="shop" shot={station === 'quests' ? 'sell' : station} onFailure={() => setFailed(true)} />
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
            🛒 Osta ({cards.length}){discountCount > 0 ? ` · ALE!` : ''}
          </button>
          <button
            type="button"
            className="player-button"
            aria-pressed={station === 'sell'}
            onClick={() => setStation('sell')}
          >
            💰 Myy
          </button>
          <button
            type="button"
            className={`player-button${hasSpecialQuest ? ' is-quest-special' : ''}`}
            aria-pressed={station === 'quests'}
            onClick={() => setStation('quests')}
          >
            📜 Tehtävät{readyQuestCount > 0 ? ` (${readyQuestCount} valmis!)` : hasSpecialQuest ? ' · ✦' : ''}
          </button>
        </nav>
        <div className="merchant-3d-right-status">
          {mirellaDiscountPercent > 0 && (
            <span className="merchant-vip-chip" title="Mirellan kauppiaankruunu aktiivinen valitulla hahmolla">
              👑 −{mirellaDiscountPercent} % ALE
            </span>
          )}
          <span className="merchant-3d-gold">◈ {gold(balance)}</span>
        </div>
      </header>

      <div className="merchant-speech merchant-speech-3d" key={station}>
        <strong>Mirella</strong>
        <p>{SPEECH[station]}</p>
      </div>

      <div className="merchant-book merchant-book-3d" data-station={station} key={`book-${station}`}>
        <div className="merchant-book-content">
          {station === 'packs' && (
            <MerchantShop
              stock={stock}
              balance={balance}
              blocked={blocked}
              trade={trade}
              inventory={inventory}
              packs={packs}
              mirellaDiscountPercent={mirellaDiscountPercent}
            />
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
          {station === 'quests' && (
            <MerchantQuests quests={merchantQuests} blocked={blocked} trade={trade} />
          )}
        </div>
      </div>
    </section>
  )
}
