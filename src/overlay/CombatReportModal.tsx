import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard, type CombatReportEntry, type RaidRound } from '../cards/card'
import { allConsumables } from '../cards/equipment.mjs'
import { contribution, creditedDamage, rankRaidCards } from '../cards/raidResults.mjs'
import { MiniHeroCard } from '../viewer/HeroCard'
import { useCasinoSlotConfig } from '../player/casino/casinoHallSettings'
import '../viewer/workshop.css'
import './raid-results.css'

const format = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })

function lootSummary(entry: CombatReportEntry) {
  const rewards = []
  if (entry.goldWon) rewards.push(`${format.format(entry.goldWon)} kultaa`)
  if (entry.equipPacksWon) rewards.push(`${entry.equipPacksWon} varustepakka${entry.equipPacksWon > 1 ? 'a' : ''}`)
  if (entry.heroPacksWon) rewards.push(`${entry.heroPacksWon} hahmopakka${entry.heroPacksWon > 1 ? 'a' : ''}`)
  for (const id of entry.gearWon ?? []) rewards.push(allConsumables.find(item => item.id === id)?.label ?? id)
  if (entry.jackpotPrize === 'loss') rewards.unshift('💔 Oma pyöräytys: ei voittoa')
  return rewards.join(' · ')
}

export function CombatReportModal({ round, onClose, fadingOut = false }: { round: RaidRound; onClose?: () => void; fadingOut?: boolean }) {
  const [detailSlot, setDetailSlot] = useState<string>()
  const dialog = useRef<HTMLDialogElement>(null)
  const { slotBoost } = useCasinoSlotConfig()
  const showCasinoBoostNotice = round.winner === 'party' && round.bossId !== 'jackpot'
    && slotBoost.bossWinMultiplier > 1 && slotBoost.bossWinMinutes > 0
  const entries = round.combatReport
  const report = useMemo(() => {
    const ranked: CombatReportEntry[] = rankRaidCards(entries ?? [], round.slots)
    const slots = new Map(round.slots.map(slot => [slot.id, slot]))
    return {
      ranked,
      podium: ranked.slice(0, 3).map((entry, index) => {
        const slot = slots.get(entry.slotId)
        return { entry, place: index + 1, card: slot ? assembleCard(slot.draft, slot.condition) : null }
      }),
      totalContribution: ranked.reduce((total, entry) => total + contribution(entry), 0),
    }
  }, [entries, round.slots])

  const selected = report.podium.find(({ entry }) => entry.slotId === detailSlot)
  useEffect(() => { if (selected && !dialog.current?.open) dialog.current?.showModal() }, [selected])
  if (!report.ranked.length) return null
  return (
    <section
      className={`raid-results${fadingOut ? ' is-fading-out' : ''}`}
      aria-labelledby="raid-result-title"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <header className="raid-results-head">
        <h2 id="raid-result-title">{round.bossName} <span>·</span> {round.bossId === 'jackpot' ? round.winner === 'party' ? 'Voitto!' : 'Ei voittoa' : round.winner === 'party' ? 'Voitto' : 'Tappio'}</h2>
        {onClose && (
          <button
            type="button"
            className="raid-results-close"
            aria-label="Sulje raidin tulokset"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            ×
          </button>
        )}
      </header>
      {showCasinoBoostNotice && (
        <div className="raid-casino-boost-banner" role="status">
          <strong>🎰 Bossivoitto-boosti aktivoitu!</strong>
          <span>
            Kasinon Onnenpotissa nyt <b>{slotBoost.bossWinMultiplier}×</b> voittomahdollisuudet seuraavat <b>{slotBoost.bossWinMinutes} min</b>!
          </span>
        </div>
      )}
      <ol className="raid-podium" aria-label="Eniten vahinkoa tehneet kortit">
        {report.podium.map(({ entry, place, card }) => (
          <li key={entry.slotId} data-place={place}>
            {card && <MiniHeroCard card={card} active={false} disabled={false} onSelect={() => setDetailSlot(entry.slotId)} />}
            <div className="raid-podium-step">
              <strong className="raid-place" aria-label={`Sija ${place}`}>{place}</strong>
              <div><b>{entry.name}</b><span>{format.format(creditedDamage(entry))} vahinkoa</span></div>
            </div>
          </li>
        ))}
      </ol>
      {selected?.card && <dialog ref={dialog} className="raid-card-detail" aria-label={selected.card.name}
        onClose={() => setDetailSlot(undefined)}>
        <MiniHeroCard card={selected.card} active={false} disabled />
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>Sulje kortti</button>
      </dialog>}
      <div className="raid-results-table">
        <table>
          <caption>Kaikkien osallistujien panos</caption>
          <thead><tr>
            <th scope="col">Pelaaja</th><th scope="col">Vahinko</th><th scope="col">Buffiosuus</th>
            <th scope="col">Parannus</th><th scope="col">Torjuttu</th><th scope="col">Panos</th><th scope="col">Saalis</th>
          </tr></thead>
          <tbody>{report.ranked.map(entry => {
            const percent = report.totalContribution > 0 ? 100 * contribution(entry) / report.totalContribution : 0
            return <tr key={entry.slotId}>
              <th scope="row"><b>{entry.name}</b><small>{entry.heroName} · {entry.role}</small></th>
              <td className="raid-damage">{format.format(creditedDamage(entry))}</td>
              <td>{format.format(entry.buffDamageGiven)}</td>
              <td>{format.format(entry.healingDone)}</td>
              <td>{format.format(entry.shieldBlocked)}</td>
              <td title={`${format.format(contribution(entry))} pistettä`}>{format.format(Math.round(percent))} %</td>
              <td>{lootSummary(entry) || '–'}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </section>
  )
}
