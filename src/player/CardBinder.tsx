import { UnitPocketFace, useUnitAlbum } from './UnitAlbum'
import { useMemo, useState } from 'react'
import { assembleCard, type PracticeTable } from '../cards/card'
import { collection, freshCondition, itemTier, slotLabels, starterDraft, weaponCards } from '../cards/equipment.mjs'
import { tiers } from '../cards/heroes.mjs'
import { usvavala, usvaPack } from '../cards/usvavala.mjs'
import { workshopFetch, isBrowserLocalTable } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession } from './account'
import { MiniHeroCard } from '../viewer/HeroCard'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from '../viewer/EquipmentCardFace'
import './binder.css'

type SeriesId = 'usvavala' | 'weapons' | 'equipment' | 'Beast' | 'Soldier'
type StatusFilter = 'all' | 'in_binder' | 'available' | 'missing'

const tierIndexOf = (tierId: string) => Math.max(0, tiers.findIndex((t) => t.id === tierId))

function heroEquippedCount(draft: { weapon?: string | null; parts?: Record<string, string | null | undefined> }) {
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

export default function CardBinder({
  profileId,
  table,
  connected = true,
  onTableChange,
}: {
  profileId: string
  table?: PracticeTable
  connected?: boolean
  onTableChange?: (next: PracticeTable) => void
}) {
  const units = useUnitAlbum()
  const [series, setSeries] = useState<SeriesId>('usvavala')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [rarityFilter, setRarityFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [selectedHeroCopy, setSelectedHeroCopy] = useState<Record<string, string>>({})

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const invHeroes = table?.heroes ?? []
  const invGear = table?.gearStock ?? {}
  const binderHeroes = table?.binder?.heroes ?? []
  const binderGear = table?.binder?.gear ?? {}

  async function mutateBinder(
    key: string,
    payload:
      | { kind: 'deposit_hero'; heroId: string }
      | { kind: 'withdraw_hero'; heroId: string }
      | { kind: 'deposit_gear'; itemId: string }
      | { kind: 'withdraw_gear'; itemId: string },
  ) {
    if (busyKey || !connected || requiresLogin) return
    setBusyKey(key)
    setNotice('')
    try {
      const response = await workshopFetch('?binder=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: profileId }),
        signal: AbortSignal.timeout(8000),
      })
      const body = await response.json().catch(() => null) as (PracticeTable & { error?: string; binderResult?: { name?: string } }) | null
      if (!response.ok || !body) {
        setNotice(body?.error ?? 'Kortin siirto epäonnistui.')
      } else {
        onTableChange?.(body)
        const name = body.binderResult?.name ?? 'Kortti'
        setNotice(
          payload.kind.startsWith('deposit')
            ? `📖 ${name} siirretty korttikansioon (suojattu myynniltä).`
            : `📥 ${name} palautettu varastoon.`,
        )
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe korttikansion päivityksessä.')
    } finally {
      setBusyKey(null)
    }
  }

  const sortedWeapons = useMemo(
    () => [...weaponCards].sort((a, b) => tierIndexOf(itemTier(a.id).tier) - tierIndexOf(itemTier(b.id).tier) || a.label.localeCompare(b.label, 'fi')),
    [],
  )
  const sortedEquipment = useMemo(
    () => [...collection].sort((a, b) => tierIndexOf(itemTier(a.id).tier) - tierIndexOf(itemTier(b.id).tier) || a.label.localeCompare(b.label, 'fi')),
    [],
  )

  // Compute completion stats per series (unique cards placed in binder)
  const usvaCollected = useMemo(
    () => usvavala.filter((h) => binderHeroes.some((r) => r.hero.name === h.name)).length,
    [binderHeroes],
  )
  const weaponsCollected = useMemo(
    () => sortedWeapons.filter((w) => (binderGear[w.id] ?? 0) > 0).length,
    [sortedWeapons, binderGear],
  )
  const equipCollected = useMemo(
    () => sortedEquipment.filter((e) => (binderGear[e.id] ?? 0) > 0).length,
    [sortedEquipment, binderGear],
  )

  const totalCatalog = usvavala.length + sortedWeapons.length + sortedEquipment.length + units.total
  const totalCollected = usvaCollected + weaponsCollected + equipCollected + units.collected
  const totalStoredCopies = units.copies + binderHeroes.length + Object.values(binderGear).reduce((s, n) => s + n, 0)

  const seriesMeta: Record<SeriesId, { label: string; icon: string; collected: number; total: number; desc: string }> = {
    Beast: {label:'Beast',icon:'',collected:units.Beast.collected,total:units.Beast.total,desc:'Pedot · Kokoelma päivittyy automaattisesti.'},
    Soldier: {label:'Soldier',icon:'',collected:units.Soldier.collected,total:units.Soldier.total,desc:'Sotilaat · Kokoelma päivittyy automaattisesti.'},
    usvavala: {
      label: 'Usvavala (Hahmot)',
      icon: '🌌',
      collected: usvaCollected,
      total: usvavala.length,
      desc: 'Revontulten valtiattaret — 12 keräilyhahmoa Commonista Unique-Hallan korttiin.',
    },
    weapons: {
      label: 'Asekortit (Arsenal)',
      icon: '⚔',
      collected: weaponsCollected,
      total: sortedWeapons.length,
      desc: 'Kaikki Pirstalen asekortit harvinaisuusjärjestyksessä.',
    },
    equipment: {
      label: 'Varusteet',
      icon: '🛡',
      collected: equipCollected,
      total: sortedEquipment.length,
      desc: 'Vaatteet, korut ja lisävarusteet koko sarjana.',
    },
  }

  const activeMeta = seriesMeta[series]
  const activePct = activeMeta.total > 0 ? Math.round((activeMeta.collected / activeMeta.total) * 100) : 0
  const needle = search.trim().toLowerCase()

  const renderGearGrid = (items: EquipmentItem[]) => {
    const filtered = items.filter((item) => {
      const inBinder = (binderGear[item.id] ?? 0) > 0
      const inInv = (invGear[item.id] ?? 0) > 0
      if (statusFilter === 'in_binder' && !inBinder) return false
      if (statusFilter === 'available' && !inInv) return false
      if (statusFilter === 'missing' && (inBinder || inInv)) return false
      const tier = itemTier(item.id)
      if (rarityFilter !== 'all' && tier.tier !== rarityFilter) return false
      if (needle && !item.label.toLowerCase().includes(needle) && !slotLabels[item.slot].toLowerCase().includes(needle)) return false
      return true
    })

    if (!filtered.length) {
      return <p className="binder-empty">Valituilla suodattimilla ei löytynyt kortteja tästä sarjasta.</p>
    }

    return (
      <div className="binder-grid">
        {filtered.map((item) => {
          const bCount = binderGear[item.id] ?? 0
          const iCount = invGear[item.id] ?? 0
          const tier = itemTier(item.id)
          const collected = bCount > 0
          const available = iCount > 0
          const slotState = collected ? 'collected' : available ? 'available' : 'missing'
          return (
            <article className="binder-pocket" data-state={slotState} data-rarity={tier.tier} key={item.id}>
              <div className="binder-pocket-card-wrap">
                <div className="collectible item-card binder-gear-card" {...equipmentCardPrint(item)}>
                  <EquipmentCardFace
                    item={item}
                    state={collected ? `Kansiossa ×${bCount}` : available ? `Varastossa ×${iCount}` : 'Puuttuu'}
                  />
                </div>
                {collected && <span className="binder-pill is-collected">✓ Kansiossa{bCount > 1 ? ` ×${bCount}` : ''}</span>}
                {!collected && available && <span className="binder-pill is-available">Varastossa ×{iCount}</span>}
                {!collected && !available && <span className="binder-pill is-missing">Puuttuu</span>}
              </div>
              <div className="binder-pocket-meta">
                <strong>{item.label}</strong>
                <small>{tier.label} · {slotLabels[item.slot]}</small>
              </div>
              <div className="binder-pocket-actions">
                {available && !requiresLogin && (
                  <button
                    type="button"
                    className="binder-btn is-deposit"
                    disabled={Boolean(busyKey) || !connected}
                    onClick={() => void mutateBinder(`dep-g-${item.id}`, { kind: 'deposit_gear', itemId: item.id })}
                  >
                    {busyKey === `dep-g-${item.id}` ? 'Siirretään…' : collected ? `+ Lisää (${iCount} var.)` : '📥 Lisää kansioon'}
                  </button>
                )}
                {collected && !requiresLogin && (
                  <button
                    type="button"
                    className="binder-btn is-withdraw"
                    disabled={Boolean(busyKey) || !connected}
                    onClick={() => void mutateBinder(`wd-g-${item.id}`, { kind: 'withdraw_gear', itemId: item.id })}
                  >
                    {busyKey === `wd-g-${item.id}` ? 'Palautetaan…' : '↩ Varastoon'}
                  </button>
                )}
                {!collected && !available && (
                  <span className="binder-missing-note">Puuttuu sarjasta</span>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  const renderUsvavalaGrid = () => {
    const filtered = usvavala.filter((spec) => {
      const inBinderRows = binderHeroes.filter((r) => r.hero.name === spec.name)
      const inInvRows = invHeroes.filter((r) => r.hero.name === spec.name)
      const inBinder = inBinderRows.length > 0
      const inInv = inInvRows.length > 0
      if (statusFilter === 'in_binder' && !inBinder) return false
      if (statusFilter === 'available' && !inInv) return false
      if (statusFilter === 'missing' && (inBinder || inInv)) return false
      const tierId = tiers[spec.tier]?.id ?? 'common'
      if (rarityFilter !== 'all' && tierId !== rarityFilter) return false
      if (needle && !spec.name.toLowerCase().includes(needle) && !spec.title.toLowerCase().includes(needle) && !spec.affinity.toLowerCase().includes(needle)) return false
      return true
    })

    if (!filtered.length) {
      return <p className="binder-empty">Valituilla suodattimilla ei löytynyt hahmokortteja tästä sarjasta.</p>
    }

    return (
      <div className="binder-grid">
        {filtered.map((spec) => {
          const inBinderRows = binderHeroes.filter((r) => r.hero.name === spec.name)
          // Prefer unupgraded, non-active, non-repairing copies first when depositing to binder
          const inInvRows = invHeroes
            .filter((r) => r.hero.name === spec.name && (r.condition.repairingRounds ?? 0) === 0)
            .sort((a, b) => {
              const aScore = heroEquippedCount(a.draft) * 10 + (a.hero.id === table?.active ? 5 : 0)
              const bScore = heroEquippedCount(b.draft) * 10 + (b.hero.id === table?.active ? 5 : 0)
              return aScore - bScore
            })
          const collected = inBinderRows.length > 0
          const available = inInvRows.length > 0
          const tierObj = tiers[spec.tier] ?? tiers[0]
          const displayRow = inBinderRows[0] ?? inInvRows[0]
          const previewCard = displayRow
            ? assembleCard(displayRow.draft, displayRow.condition)
            : assembleCard(
                {
                  ...starterDraft,
                  player: '',
                  background: usvaPack.background,
                  weapon: null,
                  parts: { wings: null, ears: null, glasses: null, tail: null, clothing: null },
                  hero: {
                    id: `preview-${spec.id}`,
                    name: spec.name,
                    tier: spec.tier,
                    prefix: 0,
                    suffix: 0,
                    affinity: spec.affinity,
                    skill: spec.ultimate?.name ?? spec.title,
                    lore: spec.lore,
                    packId: usvaPack.id,
                  },
                },
                freshCondition,
              )

          const chosenDepositId = selectedHeroCopy[spec.name] && inInvRows.some((r) => r.hero.id === selectedHeroCopy[spec.name])
            ? selectedHeroCopy[spec.name]
            : inInvRows[0]?.hero.id
          const chosenWithdrawId = inBinderRows[inBinderRows.length - 1]?.hero.id
          const slotState = collected ? 'collected' : available ? 'available' : 'missing'

          return (
            <article className="binder-pocket" data-state={slotState} data-rarity={tierObj.id} key={spec.id}>
              <div className="binder-pocket-card-wrap">
                <MiniHeroCard card={previewCard} active={false} disabled />
                {collected && (
                  <span className="binder-pill is-collected">
                    ✓ Kansiossa{inBinderRows.length > 1 ? ` ×${inBinderRows.length}` : ''}
                  </span>
                )}
                {!collected && available && (
                  <span className="binder-pill is-available">Varastossa ×{inInvRows.length}</span>
                )}
                {!collected && !available && <span className="binder-pill is-missing">Puuttuu</span>}
              </div>
              <div className="binder-pocket-meta">
                <strong>{spec.name}</strong>
                <small>{tierObj.label} · {spec.title} · {spec.affinity}</small>
              </div>
              {available && inInvRows.length > 1 && !requiresLogin && (
                <select
                  className="binder-copy-select"
                  aria-label={`Valitse kansioon siirrettävä ${spec.name}`}
                  value={chosenDepositId ?? ''}
                  onChange={(e) => setSelectedHeroCopy((prev) => ({ ...prev, [spec.name]: e.target.value }))}
                >
                  {inInvRows.map((row, idx) => {
                    const eq = heroEquippedCount(row.draft)
                    const isAct = row.hero.id === table?.active
                    return (
                      <option key={row.hero.id} value={row.hero.id}>
                        #{idx + 1}{isAct ? ' ★Aktiivinen' : ''}{eq > 0 ? ` (+${eq} var.)` : ' (Perus)'}
                      </option>
                    )
                  })}
                </select>
              )}
              <div className="binder-pocket-actions">
                {available && chosenDepositId && !requiresLogin && (
                  <button
                    type="button"
                    className="binder-btn is-deposit"
                    disabled={Boolean(busyKey) || !connected}
                    onClick={() => void mutateBinder(`dep-h-${chosenDepositId}`, { kind: 'deposit_hero', heroId: chosenDepositId })}
                  >
                    {busyKey === `dep-h-${chosenDepositId}`
                      ? 'Siirretään…'
                      : collected
                        ? `+ Lisää (${inInvRows.length} var.)`
                        : '📥 Lisää kansioon'}
                  </button>
                )}
                {collected && chosenWithdrawId && !requiresLogin && (
                  <button
                    type="button"
                    className="binder-btn is-withdraw"
                    disabled={Boolean(busyKey) || !connected}
                    onClick={() => void mutateBinder(`wd-h-${chosenWithdrawId}`, { kind: 'withdraw_hero', heroId: chosenWithdrawId })}
                  >
                    {busyKey === `wd-h-${chosenWithdrawId}` ? 'Palautetaan…' : '↩ Varastoon'}
                  </button>
                )}
                {!collected && !available && (
                  <span className="binder-missing-note">Puuttuu sarjasta</span>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  return (
    <section className="player-panel binder-room" aria-label="Keräilykortit ja korttikansio">
      <header className="binder-head">
        <div>
          <h2>📖 Keräilykortit — Korttikansio</h2>
          <p className="binder-lead">
            Siirrä kortteja varastosta turvaan korttikansioon kerätäksesi kokonaisia sarjoja. Kansiossa olevat kortit ovat suojassa myynniltä ja huutokaupalta, ja voit palauttaa ne varastoon milloin vain.
          </p>
        </div>
        <div className="binder-overall-stat">
          <span>Kokoelma kansiossa</span>
          <strong>{totalCollected} / {totalCatalog}</strong>
          <small>{totalStoredCopies} korttia tallessa ({Math.round((totalCollected / Math.max(1, totalCatalog)) * 100)} %)</small>
        </div>
      </header>

      {requiresLogin && (
        <p className="player-feedback" role="status">
          Kirjaudu Twitch- tai Kick-tilillä siirtääksesi kortteja omaan keräilykansioosi.
        </p>
      )}
      {notice && <p className="binder-notice" role="status">{notice}</p>}

      <div className="binder-series-tabs" role="tablist" aria-label="Korttisarjat">
        {(Object.entries(seriesMeta) as [SeriesId, (typeof seriesMeta)[SeriesId]][]).map(([id, meta]) => {
          const pct = meta.total > 0 ? Math.round((meta.collected / meta.total) * 100) : 0
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={series === id}
              className="binder-series-tab"
              data-complete={meta.collected === meta.total && meta.total > 0 ? '1' : undefined}
              onClick={() => setSeries(id)}
            >
              <div className="binder-series-tab-top">
                <span>{meta.icon} {meta.label}</span>
                <strong>{meta.collected}/{meta.total}</strong>
              </div>
              <div className="binder-progress-track">
                <div className="binder-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </button>
          )
        })}
      </div>

      <div className="binder-toolbar">
        <div className="binder-series-summary">
          <h3>{activeMeta.icon} {activeMeta.label}</h3>
          <small>
            {activeMeta.desc} · <strong>{activeMeta.collected}/{activeMeta.total} ({activePct} %)</strong>
            {activeMeta.collected === activeMeta.total && activeMeta.total > 0 ? ' · 🏆 Sarja täynnä!' : ''}
          </small>
        </div>
        <div className="binder-filters">
          <div className="vault-filter-bar" role="group" aria-label="Suodata tilan mukaan">
            <button type="button" aria-pressed={statusFilter === 'all'} onClick={() => setStatusFilter('all')}>Kaikki</button>
            <button type="button" aria-pressed={statusFilter === 'in_binder'} onClick={() => setStatusFilter('in_binder')}>✓ Kansiossa</button>
            <button type="button" aria-pressed={statusFilter === 'available'} onClick={() => setStatusFilter('available')}>📥 Varastossa</button>
            <button type="button" aria-pressed={statusFilter === 'missing'} onClick={() => setStatusFilter('missing')}>◻ Puuttuvat</button>
          </div>
          <select
            className="binder-select"
            aria-label="Harvinaisuus"
            value={rarityFilter}
            onChange={(e) => setRarityFilter(e.target.value)}
          >
            <option value="all">Kaikki harvinaisuudet</option>
            {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <input
            type="search"
            className="binder-search"
            placeholder="Hae korttia…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {(series === 'Beast' || series === 'Soldier') && <div className="binder-grid">
        {units[series].cards.filter(s => s.name.toLowerCase().includes(needle) && (rarityFilter==='all'||s.tierId===rarityFilter) &&
          (statusFilter==='all'||(s.known && (statusFilter==='in_binder'?s.inBinderCount>0:statusFilter==='available'?s.inInvCount>0:s.inBinderCount===0))))
          .map(s=><article key={s.id} className="binder-pocket"><UnitPocketFace slot={s}/><strong>{s.name} · {s.known ? `×${s.inBinderCount}` : '–'}</strong></article>)}
      </div>}
      {series === 'usvavala' && renderUsvavalaGrid()}
      {series === 'weapons' && renderGearGrid(sortedWeapons)}
      {series === 'equipment' && renderGearGrid(sortedEquipment)}
    </section>
  )
}