import type { CardProvenance, starterHero } from '../cards/heroes.mjs'
import './cardProvenance.css'

const fmtDate = new Intl.DateTimeFormat('fi-FI', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const fmtCoins = (cents: number) =>
  `${new Intl.NumberFormat('fi-FI', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(cents / 100)} 🪙`

const EVENT_LABEL: Record<CardProvenance['history'][number]['event'], string> = {
  found: '✨ Löydetty',
  buy_now: '🏷️ Osta heti',
  auction: '🔨 Huutokauppa',
  merchant_sell: '💰 Myyty Mirellalle',
  merchant_buy: '✦ Ostettu Mirellalta',
}

export function CardProvenancePanel({
  hero,
  currentOwnerFallback,
  compact = false,
}: {
  hero?: typeof starterHero | null
  currentOwnerFallback?: string | null
  compact?: boolean
}) {
  const prov = hero?.provenance
  const ownerFallback = currentOwnerFallback?.trim() || 'Tuntematon'
  const currentOwner = prov?.currentOwner || ownerFallback
  const foundBy = prov?.foundBy || ownerFallback
  const foundAt = prov?.foundAt
  const history = Array.isArray(prov?.history) ? prov.history : []
  const transfers = history.filter((entry) => entry.event !== 'found')

  return (
    <div className={`card-provenance-box ${compact ? 'is-compact' : ''}`}>
      <div className="card-provenance-head">
        <strong>📜 Kortin omistushistoria</strong>
        {prov && prov.transfers > 0 && (
          <span className="card-provenance-count">{prov.transfers} omistajanvaihdosta</span>
        )}
      </div>

      <div className="card-provenance-summary">
        <div>
          <span>Nykyinen omistaja</span>
          <b>👤 {currentOwner}</b>
        </div>
        <div>
          <span>Ensimmäinen löytäjä</span>
          <b>
            ✨ {foundBy}
            {prov?.source ? <small> ({prov.source})</small> : null}
          </b>
          {foundAt ? <time>{fmtDate.format(foundAt)}</time> : <time>Varhainen kokoelmakortti</time>}
        </div>
      </div>

      {transfers.length > 0 ? (
        <ol className="card-provenance-timeline">
          {[...transfers].reverse().map((item, idx) => (
            <li key={`${item.at}-${idx}`}>
              <span className="card-prov-event">{EVENT_LABEL[item.event] ?? item.event}</span>
              <span className="card-prov-route">
                {item.from ? (
                  <>
                    <b>{item.from}</b> → <b>{item.owner}</b>
                  </>
                ) : (
                  <b>{item.owner}</b>
                )}
              </span>
              {typeof item.priceCents === 'number' && item.priceCents > 0 && (
                <span className="card-prov-price">{fmtCoins(item.priceCents)}</span>
              )}
              <time className="card-prov-time">{fmtDate.format(item.at)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="card-provenance-original">
          ✦ Alkuperäinen omistaja — kortti ei ole vielä vaihtanut omistajaa.
        </p>
      )}
    </div>
  )
}
