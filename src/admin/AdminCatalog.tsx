import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { packArt, wikiHeroArt } from '../cards/artUrls'
import { assembleCard } from '../cards/card'
import { catalogCardFields, catalogCardRule, catalogPackWeight, heroCatalogId } from '../cards/catalogRules.mjs'
import { allConsumables, cardStats, effectiveItemStats, itemTier, starterDraft } from '../cards/equipment.mjs'
import { supportsTier } from '../cards/usvavala.mjs'
import { heroAffinityOf, lilithHero, starterHero, tiers } from '../cards/heroes.mjs'
import { activeHeroPacks, rewardHeroPacks } from '../cards/heroPacks.mjs'
import { heroPackChance, makePlayerWikiCatalog, wikiItems, wikiPacks } from '../cards/playerWikiCatalog.mjs'
import { equipmentPack } from '../player/trading.mjs'
import { EquipmentCardFace, equipmentCardPrint } from '../viewer/EquipmentCardFace'
import { MiniHeroCard } from '../viewer/HeroCard'
import { moveCardParallax, resetCardParallax } from '../viewer/cardMotion'
import '../viewer/workshop.css'
import type { CardRule, CatalogRules, CatalogStatus, PackRule, SaveRules } from './rules'
import { useRuleDraft } from './useRuleDraft'

const defaultRules: CatalogRules = { cards: {}, packs: {} }
const statusNames: Record<CatalogStatus, string> = {
  approved: 'Hyväksytty', pending: 'Odottaa hyväksyntää', vaulted: 'Arkistoitu',
}
const statLabels: Record<string, string> = {
  attack: 'Hyökkäys', shield: 'Suoja', vitality: 'Elämä (HP)', speed: 'Nopeus',
  critical: 'Kriittinen osuma (prosenttiyks.)', heal: 'Parannus', dodge: 'Väistö (prosenttiyks.)',
  doubleAttack: 'Tuplaisku (prosenttiyks.)', lootLuck: 'Saalisonni (prosenttiyks.)',
  rarityFind: 'Harvinaisuuslöytö (prosenttiyks.)', startShield: 'Aloituskilpi',
}
const kindNames = { hero: 'Hahmot', weapon: 'Aseet', equipment: 'Varusteet' }
const byPackId = new Map(wikiPacks.map(pack => [pack.id, pack]))
const equipmentById = new Map(allConsumables.map(item => [item.id, item]))
const formatOdds = new Intl.NumberFormat('fi-FI', { style: 'percent', maximumSignificantDigits: 3 })
const formatNumber = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 3 })
const compareText = new Intl.Collator('fi-FI')
const pageSize = 18

type WikiItem = typeof wikiItems[number]
type WikiPack = typeof wikiPacks[number]
type Entry = { id: string; item: WikiItem; tier: number }
type CatalogView = 'all' | 'hero' | 'weapon' | 'equipment' | 'packs'
const entries = wikiItems.flatMap((item): Entry[] => item.kind === 'hero'
  ? tiers.map((_, tier) => ({ id: heroCatalogId(item.label, tier), item, tier })).filter(entry=>supportsTier(item.label,entry.tier))
  : [{ id: item.id, item, tier: tiers.findIndex(tier => tier.id === itemTier(item.id).tier) }])
const entryMap = new Map(entries.map(entry => [entry.id, entry]))
const cardRule = (id: string, rules: CatalogRules) => catalogCardRule(id, rules) as Partial<CardRule>

function StatusField({ status, onChange, inherited = 'Oletus · Hyväksytty' }: {
  status?: CatalogStatus; inherited?: string; onChange: (status: CatalogStatus | undefined) => void
}) {
  return <label className="admin-field">
    <span>Saatavuus</span>
    <select value={status ?? ''} onChange={event => onChange(event.currentTarget.value as CatalogStatus || undefined)}>
      <option value="">{inherited}</option>
      {Object.entries(statusNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  </label>
}

function WeightField({ weight, onChange, label = 'Nostopainon kerroin' }: {
  weight?: number; onChange: (value: number | undefined) => void; label?: string
}) {
  return <label className="admin-field">
    <span>{label}</span>
    <input type="number" step="any" min={0} max={100} value={weight ?? ''} placeholder="1"
      onChange={event => onChange(event.currentTarget.value ? event.currentTarget.valueAsNumber : undefined)} />
  </label>
}

/** Factory default stats for any hero, weapon, or equipment card (before Admin overrides). */
function factoryBaseStatsFor(entry: Entry): Record<string, number> {
  if (entry.item.kind === 'hero') {
    const preset = [starterHero, lilithHero].find(value => value.name === entry.item.label)
    const character = { ...starterHero, id: entry.id, name: entry.item.label, tier: entry.tier, affinity: preset?.affinity ?? '', lore: preset?.lore }
    const draft = { ...starterDraft, hero: { ...character, affinity: heroAffinityOf(character) } }
    const s = cardStats(draft, defaultRules)
    return {
      attack: s.attack ?? 0,
      shield: s.shield ?? 0,
      vitality: s.vitality ?? 0,
      speed: s.speed ?? 0,
      critical: s.critical ?? 0,
      heal: s.heal ?? 0,
      dodge: s.dodge ?? 0,
      doubleAttack: s.doubleAttack ?? 0,
      lootLuck: s.lootLuck ?? 0,
      rarityFind: s.rarityFind ?? 0,
      startShield: s.startShield ?? 0,
    }
  }
  const baseItem = equipmentById.get(entry.id) as Record<string, unknown> | undefined
  return {
    attack: Number(baseItem?.attack ?? 0),
    shield: Number(baseItem?.shield ?? 0),
    vitality: Number(baseItem?.vitality ?? 0),
    speed: Number(baseItem?.speed ?? 0),
    critical: Number(baseItem?.critical ?? 0),
    heal: Number(baseItem?.heal ?? 0),
    dodge: Number(baseItem?.dodge ?? 0),
    doubleAttack: Number(baseItem?.doubleAttack ?? 0),
    lootLuck: Number(baseItem?.lootLuck ?? 0),
    rarityFind: Number(baseItem?.rarityFind ?? 0),
    startShield: Number(baseItem?.shieldGrant ?? 0),
  }
}

function CardPreview({ entry, rules, active, onSelect }: {
  entry: Entry; rules: CatalogRules; active: boolean; onSelect: () => void
}) {
  const { item } = entry
  const hero = useMemo(() => {
    if (item.kind !== 'hero') return null
    const preset = [starterHero, lilithHero].find(value => value.name === item.label)
    const character = { ...starterHero, id: entry.id, name: item.label, tier: entry.tier, affinity: preset?.affinity ?? '', lore: preset?.lore }
    const draft = { ...starterDraft, hero: { ...character, affinity: heroAffinityOf(character) } }
    return { ...assembleCard(draft), stats: cardStats(draft, rules) }
  }, [entry, item, rules])
  if (hero) return <MiniHeroCard card={hero} active={active} disabled={false}
    onSelect={onSelect} illustration={wikiHeroArt(hero.name)} />

  const baseItem = equipmentById.get(entry.id)
  if (!baseItem) return null
  const effective = effectiveItemStats(baseItem, rules) ?? baseItem
  return <button type="button" className="collectible item-card" {...equipmentCardPrint(baseItem)}
    aria-label={item.label} aria-pressed={active} onClick={onSelect}><EquipmentCardFace item={effective} useRawStats /></button>
}

function RuleConflict({ onDiscard }: { onDiscard: () => void }) {
  return <div className="admin-rule-conflict" role="status">
    <span>Asetuksia päivitettiin muualla muokkauksen aikana.</span>
    <button type="button" onClick={onDiscard}>Lataa tallennetut arvot</button>
  </div>
}

function CardEditor({ entry, rules, revision, canEdit, busy, onSave }: {
  entry: Entry; rules: CatalogRules; revision?: number; canEdit: boolean; busy: boolean; onSave: SaveRules
}) {
  const [wholeFamily, setWholeFamily] = useState(false)
  const edit = useRuleDraft<CardRule>(revision)
  const { draft } = edit
  const id = wholeFamily ? entry.item.id : entry.id
  const inherited = entry.item.kind === 'hero' && !wholeFamily ? cardRule(entry.item.id, rules) : {}
  const stored = rules.cards[id]
  const value = draft ?? stored ?? {}
  const previewRules = useMemo(() => draft ? { ...rules, cards: { ...rules.cards, [id]: draft } } : rules, [rules, draft, id])
  const baseStats = useMemo(() => factoryBaseStatsFor(entry), [entry])
  const odds = useMemo(() => {
    const lootItem = entry.item.kind === 'hero' ? undefined : makePlayerWikiCatalog({ rules: previewRules }).items.find(item => item.id === entry.id)
    return entry.item.packIds.map(packId => ({
      packId,
      chance: entry.item.kind === 'hero'
        ? heroPackChance(entry.item.label, entry.tier, packId, previewRules)
        : lootItem?.packChances[packId] ?? 0,
    }))
  }, [entry, previewRules])
  const disabled = !canEdit || busy || edit.stale

  async function save(rule: CardRule | null) {
    if (!disabled && await onSave({ catalog: { cards: { [id]: rule } } }, edit.expectedRevision)) edit.discard()
  }

  return (
    <section className="admin-catalog-editor" aria-label="Kortin asetukset">
      <header className="admin-rule-heading">
        <div><h2>{entry.item.label}</h2><p>{entry.item.slotLabel} · {tiers[entry.tier]?.label}</p></div>
      </header>
      {edit.stale && <RuleConflict onDiscard={edit.discard} />}
      <form onSubmit={event => { event.preventDefault(); if (draft) void save(value) }}>
        <fieldset disabled={disabled}>
          <legend className="admin-sr-only">Saatavuus, todennäköisyydet ja teho</legend>
          {entry.item.kind === 'hero' && <label className="admin-field">
            <span>Muokkaa</span>
            <select value={wholeFamily ? 'family' : 'variant'} onChange={event => {
              setWholeFamily(event.currentTarget.value === 'family')
              edit.discard()
            }}>
              <option value="variant">{tiers[entry.tier]?.label}-kortti</option>
              <option value="family">Kaikki {entry.item.label}-kortit</option>
            </select>
          </label>}
          <div className="admin-rule-fields">
            <StatusField status={value.status}
              inherited={inherited.status ? `Hahmoperhe · ${statusNames[inherited.status]}` : undefined}
              onChange={status => edit.change({ ...value, status })} />
            <WeightField weight={value.weight} onChange={weight => edit.change({ ...value, weight })} />
          </div>
          <p>Tyhjä paino käyttää oletusta tai hahmoperheen asetusta. Nollapaino poistaa kortin nostoista.</p>
        </fieldset>
        <h3>Pakat ja todennäköisyydet</h3>
        {odds.length ? <>
          <ul className="admin-pack-odds">
            {odds.map(({ packId, chance }) => (
              <li key={packId}><span>{byPackId.get(packId)?.label ?? packId}</span><b>{formatOdds.format(chance)}</b></li>
            ))}
          </ul>
          <p>Mahdollisuus saada valittu {entry.item.kind === 'hero' ? `${tiers[entry.tier]?.label}-kortti` : 'kortti'} vähintään kerran yhdestä pakasta ilman pelaajabonuksia.</p>
        </> : <p>Kortti ei kuulu yhteenkään pakkaan.</p>}
        <fieldset disabled={disabled}>
          <legend>Kortin statsit (oletusarvot)</legend>
          <p>
            Kentissä näkyvät kortin oikeat nykyiset arvot. Tallennetut muutokset päivittyvät suoraan oletukseksi kaikkiin kortteihin
            {entry.item.kind !== 'hero' ? ' (lukittujen ominaisuuksien maksimit päivittyvät samalla Korttipajan päivitykseen).' : '.'}
          </p>
          <div className="admin-rule-fields admin-stat-inputs">
            {catalogCardFields.map(field => {
              const baseVal = baseStats[field] ?? 0
              const inheritedDelta = inherited.stats?.[field] ?? 0
              const effectiveDelta = value.stats?.[field] ?? inheritedDelta
              const currentTotal = Math.round((baseVal + effectiveDelta) * 100) / 100
              const isModified = effectiveDelta !== 0
              return (
                <label key={field} className="admin-field">
                  <span>
                    {statLabels[field] ?? field}
                    {isModified && (
                      <small style={{ marginLeft: 6, color: '#f6ce74', fontWeight: 700 }}>
                        (alkup. {baseVal})
                      </small>
                    )}
                  </span>
                  <input
                    type="number"
                    min={field === 'speed' ? -5 : 0}
                    max={500}
                    step="any"
                    value={Number.isFinite(currentTotal) ? currentTotal : baseVal}
                    onChange={event => {
                      const stats = { ...value.stats }
                      const raw = event.currentTarget.value
                      if (raw === '' || !Number.isFinite(event.currentTarget.valueAsNumber)) {
                        delete stats[field]
                      } else {
                        const nextTotal = event.currentTarget.valueAsNumber
                        const nextDelta = Math.max(-250, Math.min(250, Math.round((nextTotal - baseVal) * 100) / 100))
                        if (nextDelta === inheritedDelta) delete stats[field]
                        else stats[field] = nextDelta
                      }
                      edit.change({ ...value, stats })
                    }}
                  />
                </label>
              )
            })}
          </div>
        </fieldset>
        <div className="admin-editor-actions">
          <button type="submit" className="primary" disabled={disabled || !draft}>Tallenna kortti</button>
          <button type="button" disabled={disabled || !stored} onClick={() => void save(null)}>Palauta oletukset</button>
        </div>
      </form>
    </section>
  )
}

const themedPackIds = new Set(activeHeroPacks.map(pack => pack.id))
function themeShare(id: string, rules: CatalogRules) {
  const rewards = rewardHeroPacks(rules).filter(pack => rules.packs[pack.id]?.raidChance === undefined)
  const total = rewards.reduce((sum, pack) => sum + catalogPackWeight(pack.id, rules), 0)
  return total && rewards.some(pack => pack.id === id) ? catalogPackWeight(id, rules) / total : 0
}

function PackEditor({ pack, rules, revision, canEdit, busy, onSave }: {
  pack: WikiPack; rules: CatalogRules; revision?: number; canEdit: boolean; busy: boolean; onSave: SaveRules
}) {
  const edit = useRuleDraft<PackRule>(revision)
  const { draft } = edit
  const stored = rules.packs[pack.id]
  const value = draft ?? stored ?? {}
  const disabled = !canEdit || busy || edit.stale
  const themed = themedPackIds.has(pack.id)
  const rewardPack = pack.id === equipmentPack.id

  async function save(rule: PackRule) {
    const settings = { status: rule.status, raidChance: rule.raidChance, weight: rule.weight }
    if (!disabled && await onSave({ catalog: { packs: { [pack.id]: settings } } }, edit.expectedRevision)) edit.discard()
  }

  return (
    <section className="admin-catalog-editor" aria-label="Korttipakan asetukset">
      <header className="admin-rule-heading"><div><h2>{pack.label}</h2><p>{pack.description}</p></div></header>
      {edit.stale && <RuleConflict onDiscard={edit.discard} />}
      <form onSubmit={event => { event.preventDefault(); if (draft) void save(value) }}>
        <fieldset disabled={disabled}>
          <legend className="admin-sr-only">Korttipakan saatavuus ja palkinnot</legend>
          <div className="admin-rule-fields">
            <StatusField status={value.status} onChange={status => edit.change({ ...value, status })} />
            {themed && <WeightField label="Paino teemaluutissa" weight={value.weight} onChange={weight => edit.change({ ...value, weight })} />}
            <label className="admin-field">
              <span>{rewardPack ? 'Ensimmäisen varustepakan mahdollisuus (%)' : 'Pakan oma mahdollisuus voittoarkusta (%)'}</span>
              <input type="number" min={0} max={100} step="any" placeholder={rewardPack ? '100' : themed ? 'Teemaluutin oletus' : '0'}
                value={value.raidChance === undefined ? '' : formatNumber.format(value.raidChance * 100).replace(',', '.')}
                onChange={event => edit.change({ ...value, raidChance: event.currentTarget.value ? event.currentTarget.valueAsNumber / 100 : undefined })} />
            </label>
          </div>
          {themed && value.raidChance === undefined && <p>Osuus teemaluutista {formatOdds.format(themeShare(pack.id, { ...rules, packs: { ...rules.packs, [pack.id]: value } }))}.</p>}
        </fieldset>
        <div className="admin-editor-actions">
          <button type="submit" className="primary" disabled={disabled || !draft}>Tallenna pakka</button>
          <button type="button" disabled={disabled || !stored || ![stored.status, stored.weight, stored.raidChance].some(value => value !== undefined)}
            onClick={() => void save({})}>Palauta pakan oletussäädöt</button>
        </div>
      </form>
    </section>
  )
}

function PackCardRow({ entry, packId, chance, rules, revision, canEdit, busy, onSave }: {
  entry: Entry; packId: string; chance: number; rules: CatalogRules; revision?: number
  canEdit: boolean; busy: boolean; onSave: SaveRules
}) {
  const edit = useRuleDraft<string>(revision)
  const weight = rules.packs[packId]?.cardWeights?.[entry.id]
  const input = edit.draft ?? String(weight ?? 1)
  const disabled = !canEdit || busy || edit.stale
  const next = Number(input)
  async function save(value: number | null) {
    if (!disabled && await onSave({ catalog: { packCards: { [packId]: { [entry.id]: value } } } }, edit.expectedRevision)) edit.discard()
  }
  return <li className="admin-pack-card-row">
    <span><strong>{entry.item.label}</strong><small>{tiers[entry.tier]?.label}{weight === 0 ? ' · Poistettu tästä pakasta' : ''}</small></span>
    <b>{formatOdds.format(chance)}</b>
    <form onSubmit={event => { event.preventDefault(); if (input.trim() && (next === 0 || next >= .0001 && next <= 100)) void save(next) }}>
      <label className="admin-field"><span>Painokerroin</span>
        <input aria-label={`${entry.item.label} ${tiers[entry.tier]?.label} nostopaino`} type="number" min={0} max={100} step="any"
          value={input} disabled={disabled} onChange={event => edit.change(event.currentTarget.value)} />
      </label>
      <button type="submit" disabled={disabled || edit.draft === undefined}>Tallenna</button>
      {weight === 0
        ? <button type="button" disabled={disabled} onClick={() => void save(null)}>Palauta pakkaan</button>
        : <button type="button" disabled={disabled} onClick={() => void save(0)}>Poista pakasta</button>}
      {edit.stale && <RuleConflict onDiscard={edit.discard} />}
    </form>
  </li>
}

function PackContents(props: Parameters<typeof PackEditor>[0]) {
  const { pack, rules } = props
  const [filter, setFilter] = useState('')
  const contents = useMemo(() => {
    const active = new Map(makePlayerWikiCatalog({ rules }).items.map(item => [item.id, item]))
    const ids = new Set(pack.groups.flatMap(group => group.itemIds))
    return entries.filter(entry => ids.has(entry.item.id)).map(entry => ({
      entry,
      chance: entry.item.kind === 'hero'
        ? heroPackChance(entry.item.label, entry.tier, pack.id, rules)
        : active.get(entry.id)?.packChances[pack.id] ?? 0,
    }))
  }, [pack, rules])
  const query = filter.trim().toLocaleLowerCase('fi')
  const visible = contents.filter(({ entry }) => (entry.item.label + ' ' + tiers[entry.tier]?.label).toLocaleLowerCase('fi').includes(query))
  return <div className="admin-inline-pack">
    <PackEditor {...props} />
    <h3>Pakan kortit</h3>
    <p>Prosentti kertoo, kuinka usein kortti löytyy vähintään kerran yhdestä avatusta pakasta. Paino tai poisto koskee vain tätä pakkaa.</p>
    <label className="admin-field"><span>Hae pakan korteista</span><input type="search" value={filter} onChange={event => setFilter(event.target.value)} /></label>
    <ul className="admin-pack-card-list">
      {visible.map(({ entry, chance }) => <PackCardRow key={entry.id} {...props} entry={entry} chance={chance} packId={pack.id} />)}
    </ul>
  </div>
}

export function AdminCatalog({ saved, revision, busy, onSave }: {
  saved?: CatalogRules; revision?: number; busy: boolean; onSave: SaveRules
}) {
  const rules = saved ?? defaultRules
  const [view, setView] = useState<CatalogView>('all')
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState(-1)
  const [packFilter, setPackFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sort, setSort] = useState('name')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string>()
  const details = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected && matchMedia('(max-width: 720px)').matches) {
      details.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [selected])
  const queryText = query.trim().toLocaleLowerCase('fi')
  const showsPacks = view === 'packs'
  const filteredCards = useMemo(() => entries.filter(entry => {
    if (view === 'packs' || view !== 'all' && entry.item.kind !== view || tier >= 0 && entry.tier !== tier) return false
    if (packFilter && !entry.item.packIds.includes(packFilter)) return false
    if (statusFilter && (cardRule(entry.id, rules).status ?? 'approved') !== statusFilter) return false
    const name = `${entry.item.label} ${entry.item.slotLabel} ${tiers[entry.tier]?.label} ${entry.id}`
    return name.toLocaleLowerCase('fi').includes(queryText)
  }).sort((a, b) => sort === 'rarity' && a.tier !== b.tier ? b.tier - a.tier : compareText.compare(a.item.label, b.item.label)), [view, tier, packFilter, queryText, statusFilter, sort, rules])
  const filteredPacks = useMemo(() => wikiPacks.filter(pack =>
    (!statusFilter || (rules.packs[pack.id]?.status ?? 'approved') === statusFilter) &&
    pack.label.toLocaleLowerCase('fi').includes(queryText)).sort((a, b) => compareText.compare(a.label, b.label)), [rules, queryText, statusFilter])
  const selectedCard = !showsPacks && selected ? entryMap.get(selected) : undefined
  const selectedPack = showsPacks && selected ? byPackId.get(selected) : undefined
  const count = showsPacks ? filteredPacks.length : filteredCards.length
  const totalPages = Math.max(1, Math.ceil(count / pageSize))
  const activePage = Math.min(page, totalPages - 1)

  function changeView(next: CatalogView) {
    setView(next)
    setSelected(undefined)
    setPage(0)
  }

  return (
    <section className="admin-section admin-catalog">
      <div className="admin-catalog-filters">
        <div className="admin-filter-buttons" aria-label="Korttityyppi">
          {([['all', 'Kaikki kortit'], ...Object.entries(kindNames), ['packs', 'Korttipakat']] as [CatalogView, string][]).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => changeView(key)}>{label}</button>
          ))}
        </div>
        <div className="admin-catalog-inputs">
          <label className="admin-field">
            <span>Hae nimellä</span>
            <input type="search" value={query} onChange={event => { setQuery(event.currentTarget.value); setPage(0) }} />
          </label>
          {!showsPacks && <>
            <label className="admin-field">
              <span>Korttipakka</span>
              <select value={packFilter} onChange={event => { setPackFilter(event.currentTarget.value); setPage(0) }}>
                <option value="">Kaikki pakat</option>
                {wikiPacks.map(pack => <option key={pack.id} value={pack.id}>{pack.label}</option>)}
              </select>
            </label>
            <label className="admin-field">
              <span>Järjestys</span>
              <select value={sort} onChange={event => { setSort(event.currentTarget.value); setPage(0) }}>
                <option value="name">Nimi</option>
                <option value="rarity">Harvinaisin ensin</option>
              </select>
            </label>
          </>}
          <label className="admin-field">
            <span>Saatavuus</span>
            <select value={statusFilter} onChange={event => { setStatusFilter(event.currentTarget.value); setPage(0) }}>
              <option value="">Kaikki tilat</option>
              {Object.entries(statusNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
        </div>
        {!showsPacks && <div className="admin-filter-buttons" aria-label="Harvinaisuus">
          <button type="button" aria-pressed={tier === -1} onClick={() => { setTier(-1); setPage(0) }}>Kaikki harvinaisuudet</button>
          {tiers.map((value, index) => <button type="button" key={value.id} aria-pressed={tier === index}
            style={{ color: value.color }} onClick={() => { setTier(index); setPage(0) }}>{value.label}</button>)}
        </div>}
      </div>
      {!saved && <p className="admin-empty">Asetusten tallennus avautuu ylläpitoyhteyden mukana.</p>}
      <div className={`admin-catalog-body${selectedCard ? ' has-editor' : ''}`}>
        <div className="admin-catalog-results">
          <span className="admin-results-count" aria-live="polite">{count} {showsPacks ? 'pakkaa' : 'korttia'}</span>
          <div className="admin-card-gallery">
            {showsPacks ? filteredPacks.slice(activePage * pageSize, (activePage + 1) * pageSize).map(pack =>
              <Fragment key={pack.id}><article className="admin-printed-card">
                <button type="button" className="admin-pack-card" aria-label={pack.label} aria-expanded={selected === pack.id}
                  onClick={() => setSelected(selected === pack.id ? undefined : pack.id)}
                  onPointerMove={event => moveCardParallax(event.currentTarget, event)}
                  onPointerLeave={event => resetCardParallax(event.currentTarget)} onPointerCancel={event => resetCardParallax(event.currentTarget)}>
                  <img src={packArt(pack.id)} alt="" loading="lazy" />
                </button>
                <span>{pack.label}</span>
                <small>{statusNames[rules.packs[pack.id]?.status ?? 'approved']}</small>
              </article>{selectedPack?.id === pack.id && <PackContents pack={pack} rules={rules} revision={revision}
                busy={busy} canEdit={!!saved} onSave={onSave} />}</Fragment>)
              : filteredCards.slice(activePage * pageSize, (activePage + 1) * pageSize).map(entry =>
                <article key={entry.id} className="admin-printed-card">
                  <CardPreview entry={entry} rules={rules} active={selected === entry.id} onSelect={() => setSelected(entry.id)} />
                  <span>{entry.item.label} · {tiers[entry.tier]?.label}</span>
                  <small>{statusNames[cardRule(entry.id, rules).status ?? 'approved']}</small>
                </article>)}
          </div>
          {totalPages > 1 && <nav className="admin-catalog-pages" aria-label="Sivut">
            <button type="button" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}>Edellinen</button>
            <span>{activePage + 1} / {totalPages}</span>
            <button type="button" disabled={activePage + 1 >= totalPages} onClick={() => setPage(activePage + 1)}>Seuraava</button>
          </nav>}
        </div>
        {selectedCard && <div className="admin-catalog-details" ref={details}>
          {selectedCard && <CardEditor key={selectedCard.id} entry={selectedCard} rules={rules} revision={revision}
            busy={busy} canEdit={!!saved} onSave={onSave} />}
        </div>}
      </div>
    </section>
  )
}
