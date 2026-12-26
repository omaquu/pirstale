import { useEffect, useMemo, useRef, useState } from 'react'
import { assembleCard } from '../cards/card'
import { allConsumables, starterDraft } from '../cards/equipment.mjs'
import { fixedHero } from '../cards/usvavala.mjs'
import { heroAffinityOf, lilithHero, starterHero, tiers } from '../cards/heroes.mjs'
import { packArt, wikiHeroArt } from '../cards/artUrls'
import { EquipmentCardFace, equipmentCardPrint } from '../viewer/EquipmentCardFace'
import { MiniHeroCard } from '../viewer/HeroCard'
import { KatkoPackCard } from '../viewer/PackKatko43'
import { useKatkoPacks } from './katkoPacks'
import { wikiUnitPacks, type UnitPrint } from './wikiKatko'
import './game-wiki-cards.css'
import { makePlayerWikiCatalog } from '../cards/playerWikiCatalog.mjs'
import { useCatalogRevision } from '../cards/practice'
import { WikiGuide, guideTitles, type GuideId } from './WikiGuide'
import { wikiOwnedCards } from './wikiOwnership.mjs'
import type { PracticeTable } from '../cards/card'
import type { Save } from '../viewer/playerProfile'
import './game-wiki.css'

type Item = {
  id: string; label: string; kind: 'weapon' | 'equipment' | 'hero' | 'unit'; slotLabel: string; rarityLabel: string
  unit?: UnitPrint; drawChance?: number; oddsNote?: string
  image: string | null; description: string; prerequisite: string; acquisition: string[]; packIds: string[]
  packChances?: Record<string, number>; stats?: string[]
}
type Pack = {
  id: string; label: string; description: string; acquisition: string[]; rules: string[]
  groups: { label: string; itemIds: string[] }[]; unitPack?: { cover: string }; oddsNote?: string
}
const byName = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label, 'fi')
const cardUrl = (id: string) => '#wiki/kortti/' + encodeURIComponent(id)
const packUrl = (id: string) => '#wiki/pakka/' + encodeURIComponent(id)
const pct = new Intl.NumberFormat('fi-FI', { style: 'percent', maximumSignificantDigits: 3 })
const oddsExplanation = 'Lähtötodennäköisyys kertoo mahdollisuuden saada kortti vähintään kerran yhdestä pakasta ilman harvinaisuuslöytöbonusta. Oma bonuksesi ja aiemmin saamasi Unique-kortit voivat muuttaa prosenttia.'
const categories = [
  { id: 'aseet', title: 'Aseet', kind: 'weapon' },
  { id: 'varusteet', title: 'Varusteet', kind: 'equipment' },
  { id: 'hahmot', title: 'Hahmot', kind: 'hero' },
  { id: 'joukot', title: 'Joukkokortit', kind: 'unit' },
] as const
const guideIds = Object.keys(guideTitles) as GuideId[]
const aliases: Record<string, string> = {
  'game-wiki/README': '',
  'game-wiki/varustekortit': 'varusteet', 'areenat-ja-bossit': 'raid-saannot', 'iki-turso-motion': 'raid-saannot',
  minotaurus: 'raid-saannot', 'aseanimaatiot': 'aseet', 'pelaajapaivitys': 'peliohje',
  perusasu: 'peliohje', 'korttien-ulkoasu': 'peliohje', 'combat-effects': 'raid-saannot', 'pixel-effects-catalog': 'raid-saannot',
}
const norm = (value: string) => value.toLocaleLowerCase('fi').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
function readRoute() {
  const [path = '', search = ''] = location.hash.replace(/^#wiki\/?/, '').split('?')
  const params = new URLSearchParams(search)
  return { path: Object.hasOwn(aliases, path) ? aliases[path] : path, term: params.get('q') ?? '', missing: params.get('puuttuvat') === '1' }
}
function findId(path: string) {
  try { return decodeURIComponent(path.slice(path.indexOf('/') + 1)) } catch { return '' }
}
function TextList({ lines }: { lines: string[] }) {
  return lines.length === 0 ? null : <ul>{lines.map(line => <li key={line}>{line}</li>)}</ul>
}
const equipmentById = new Map(allConsumables.map(item => [item.id, item]))
function WikiCard({ item, linked = false, heroTier = 0 }: { item: Item; linked?: boolean; heroTier?: number }) {
  const equipment = equipmentById.get(item.id)
  const hero = useMemo(() => {
    if (item.kind !== 'hero') return null
    const preset = [starterHero, lilithHero].find(hero => hero.name === item.label)
    const preview = { ...starterHero, id: item.id, name: item.label, tier: fixedHero(item.label)?.tier ?? heroTier,
      affinity: preset?.affinity ?? '', lore: preset?.lore }
    return assembleCard({ ...starterDraft, hero: { ...preview, affinity: heroAffinityOf(preview) } })
  }, [item, heroTier])
  const open = linked ? () => { location.hash = cardUrl(item.id) } : undefined
  const print = equipment && equipmentCardPrint(equipment)

  if (item.unit) {
    const face = <div className="wiki-unit-face"><KatkoPackCard card={item.unit}/></div>
    return <div className="wiki-card-stage">{linked
      ? <a className="wiki-unit-link" href={cardUrl(item.id)}>{face}<strong>{item.label}</strong></a>
      : face}</div>
  }
  if (equipment && print) return <div className="wiki-card-stage">
    {linked
      ? <button type="button" className="collectible item-card" {...print} onClick={open} aria-label={item.label}><EquipmentCardFace item={equipment}/></button>
      : <div className="collectible item-card" {...print}><EquipmentCardFace item={equipment}/></div>}
  </div>
  return hero && <div className="wiki-card-stage">
    <MiniHeroCard card={hero} active={false} disabled={false} onSelect={open} illustration={wikiHeroArt(hero.name)}/>
  </div>
}
type Ownership = Map<string, number> | null
function OwnedLabel({ id, owned }: { id: string; owned: Ownership }) {
  if (!owned) return null
  const count = owned.get(id) ?? 0
  return <small className="wiki-owned" data-owned={count > 0}>{count ? 'Omistat · ' + count + ' kpl' : 'Puuttuu kokoelmastasi'}</small>
}
function ItemList({ list, owned, heroTier = 0 }: { list: Item[]; owned: Ownership; heroTier?: number }) {
  const [limit, setLimit] = useState(30)
  return <>
    <ul className="wiki-item-list">{list.slice(0, limit).map(item =>
      <li key={item.id}><WikiCard item={item} linked heroTier={heroTier}/>{!item.unit && <OwnedLabel id={item.id} owned={owned}/>}</li>)}</ul>
    {limit < list.length && <button className="wiki-more" onClick={() => setLimit(n => n + 30)}>Näytä lisää ({list.length - limit})</button>}
  </>
}
function PackLinks({ list }: { list: Pack[] }) {
  return <ul className="wiki-pack-list">{list.map(pack => <li key={pack.id}><a href={packUrl(pack.id)}>
    <img src={pack.unitPack?.cover ?? packArt(pack.id)} alt="" loading="lazy"/><strong>{pack.label}</strong></a></li>)}</ul>
}
function itemOdds(item: Item, chance: number) {
  return item.drawChance === undefined ? pct.format(chance) : `Nosto ${pct.format(item.drawChance)} · Pakka ${pct.format(chance)}`
}
function ItemPage({ item, owned, heroTier, setHeroTier, packById }: {
  item: Item; owned: Ownership; heroTier: number; setHeroTier: (tier: number) => void; packById: Map<string, Pack>
}) {
  const category = categories.find(c => c.kind === item.kind)!
  return <>
    <a className="wiki-back" href={'#wiki/' + category.id}>‹ {category.title}</a>
    <div className="wiki-item-heading"><WikiCard item={item} heroTier={heroTier}/><div><h2>{item.label}</h2><p>{[item.slotLabel, item.rarityLabel].filter(Boolean).join(' · ')}</p><OwnedLabel id={item.id} owned={owned}/></div></div>
    {item.kind === 'hero' && !fixedHero(item.label) && <HeroRarity value={heroTier} onChange={setHeroTier}/>}
    {item.description && <p>{item.description}</p>}
    {!!item.stats?.length && <><h3>Ominaisuudet</h3><TextList lines={item.stats}/></>}
    {item.prerequisite && <p>{item.prerequisite}</p>}
    <h3>Mistä saan tämän?</h3>
    <TextList lines={item.acquisition}/>
    {item.packIds.some(id => item.packChances?.[id] !== undefined) && <p className="wiki-note">{item.oddsNote ?? oddsExplanation}</p>}
    <ul className="wiki-source-list">{item.packIds.map(id => {
      const pack = packById.get(id)
      if (!pack) return null
      const chance = item.packChances?.[id]
      return <li key={id}><a href={packUrl(id)}>{pack.label}</a>{chance !== undefined && <span>{itemOdds(item, chance)}</span>}</li>
    })}</ul>

  </>
}
function PackPage({ pack, itemById }: { pack: Pack; itemById: Map<string, Item> }) {
  return <>
    <a className="wiki-back" href="#wiki/pakat">‹ Korttipakat</a>
    <div className="wiki-pack-heading"><img src={pack.unitPack?.cover ?? packArt(pack.id)} alt=""/><div><h2>{pack.label}</h2><p>{pack.description}</p></div></div>
    <h3>Mistä saan pakan?</h3><TextList lines={pack.acquisition}/>
    <p><a href="#shop">Kauppaan</a> · {!pack.unitPack && <><a href="#market">Huutokauppaan</a> · </>}<a href="#inventory">Omat pakat</a></p>
    <h3>Mitä pakasta tulee?</h3><TextList lines={pack.rules}/>
    {pack.groups.some(g => g.itemIds.some(id => itemById.get(id)?.packChances?.[pack.id] !== undefined)) && <p className="wiki-note">{pack.oddsNote ?? `${oddsExplanation} Yhdessä pakassa voi olla useita kortteja.`}</p>}
    {pack.groups.map(group => <section key={group.label}><h4>{group.label}</h4>
      <ul className="wiki-item-list wiki-contents">{group.itemIds.map(id => {
        const item = itemById.get(id)
        if (!item) return null
        const chance = item.packChances?.[pack.id]
        return <li key={id}><WikiCard item={item} linked/>{chance !== undefined && <small>{itemOdds(item, chance)}</small>}</li>
      })}</ul></section>)}

  </>
}
function HeroRarity({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <label className="wiki-filter">Harvinaisuus <select value={value} onChange={event => onChange(Number(event.target.value))}>
    {tiers.map((tier, index) => <option key={tier.id} value={index}>{tier.label}</option>)}
  </select></label>
}
export default function GameWiki({ table, save }: { table?: PracticeTable; save: Save }) {
  const catalogRevision = useCatalogRevision()
  const { account } = useKatkoPacks()
  const unitPrice = account?.packOffer.priceCents
  const collection = categories.filter(c => c.kind !== 'unit' || unitPrice !== undefined)
  const { items, packs, sortedItems, itemById, packById, itemSearch, packSearch } = useMemo(() => {
    const catalog: { items: Item[]; packs: Pack[] } = makePlayerWikiCatalog()
    const { items, packs } = catalog
    if (unitPrice !== undefined) for (const entry of wikiUnitPacks(unitPrice)) {
      items.push(...entry.items)
      packs.push(entry.pack)
    }
    const itemById = new Map(items.map(item => [item.id, item]))
    const packById = new Map(packs.map(pack => [pack.id, pack]))
    const itemSearch = new Map(items.map(item => [item.id, norm([item.label, item.slotLabel, item.rarityLabel, item.description, ...(item.stats ?? []),
      ...item.packIds.map(id => packById.get(id)?.label)].join(' '))]))
    const packSearch = new Map(packs.map(pack => [pack.id, norm([pack.label, pack.description, ...pack.acquisition].join(' '))]))
    return { items, packs, sortedItems: [...items].sort(byName), itemById, packById, itemSearch, packSearch }
  }, [catalogRevision, unitPrice])
  const [heroTier, setHeroTier] = useState(0)
  const owned = useMemo(() => wikiOwnedCards(table, save), [table, save])
  const [route, setRoute] = useState(readRoute)
  const { path, term } = route
  const article = useRef<HTMLElement>(null)
  useEffect(() => {
    // Following an item deep inside a long pack list should reveal the new heading.
    if (path !== 'haku' && article.current && article.current.getBoundingClientRect().top < 0) article.current.scrollIntoView({ block: 'start' })
  }, [path])
  useEffect(() => {
    const changed = () => setRoute(readRoute())
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  function changeList(nextPath: string, value: string, missing: boolean, replace = false) {
    const params = new URLSearchParams()
    if (value) params.set('q', value)
    if (missing) params.set('puuttuvat', '1')
    const url = '#wiki/' + nextPath + (params.size ? '?' + params : '')
    if (replace) history.replaceState(history.state, '', url)
    else history.pushState(history.state, '', url)
    setRoute({ path: nextPath, term: value, missing })
  }
  function search(value: string) { changeList('haku', value, route.missing, path === 'haku') }
  const missingFilter = <label className="wiki-filter"><input type="checkbox" checked={route.missing}
    onChange={event => changeList(path, term, event.target.checked)}/> Näytä puuttuvat</label>
  const waiting = route.missing && !owned
  const pending = <p role="status">Odotetaan oman kokoelman tietoja. Voit selata kaikkia kortteja poistamalla rajauksen.</p>
  // The wallet reports deployable units, not total ownership (album and armies included).
  const matchesOwnership = (item: Item) => !route.missing || !item.unit && !!owned && !owned.has(item.id)
  const category = collection.find(c => c.id === path)
  const terms = norm(term.trim()).split(/\s+/).filter(Boolean)
  const hasTerms = (text: string) => terms.every(t => text.includes(t))
  const item = path.startsWith('kortti/') ? itemById.get(findId(path)) : undefined
  const pack = path.startsWith('pakka/') ? packById.get(findId(path)) : undefined
  const activeSection = category?.id ?? (item && collection.find(c => c.kind === item.kind)?.id) ?? (pack ? 'pakat' : path)
  const nav = [{id:'',title:'Peliwikin etusivu'}, {id:'pakat',title:'Korttipakat'}, ...collection,
    ...guideIds.map(id => ({id, title:guideTitles[id]}))]
  let body
  if (item) body = <ItemPage item={item} owned={item.unit ? null : owned} heroTier={heroTier} setHeroTier={setHeroTier} packById={packById}/>
  else if (pack) body = <PackPage pack={pack} itemById={itemById}/>
  else if (path === 'haku') {
    const foundItems = sortedItems.filter(i => matchesOwnership(i) && hasTerms(itemSearch.get(i.id)!))
    const foundPacks = !route.missing && terms.length ? packs.filter(p => hasTerms(packSearch.get(p.id)!)) : []
    const foundGuides = !route.missing && terms.length ? guideIds.filter(id => hasTerms(norm(guideTitles[id]))) : []
    body = <><h2>{route.missing ? 'Kokoelmastasi puuttuvat kortit' : terms.length ? 'Hakutulokset' : 'Kaikki kortit'}</h2>
      {route.missing && account && <p className="wiki-note">Puuttuvien korttien rajaus ei koske joukkokortteja. <a href="#wiki/joukot">Selaa joukkokortteja</a></p>}
      {missingFilter}{waiting ? pending : <p role="status">{terms.length && !route.missing ? [foundItems.length + ' korttia', foundPacks.length + ' pakkaa', foundGuides.length + ' ohjetta'].join(' · ') : foundItems.length + ' korttia'}</p>}
      {!!foundGuides.length && <ul>{foundGuides.map(id => <li key={id}><a href={'#wiki/' + id}>{guideTitles[id]}</a></li>)}</ul>}
      {!!foundPacks.length && <PackLinks list={foundPacks}/>}
      {!!foundItems.length && <ItemList key={term + route.missing} list={foundItems} owned={owned}/>}
      {!waiting && !foundItems.length && !foundPacks.length && !foundGuides.length && <p>{route.missing && !terms.length ? 'Omistat kaikki luettelon kortit.' : 'Yhtään osumaa ei löytynyt.'} Kokeile toista hakua tai <a href="#wiki/haku">selaa kaikkia kortteja</a>.</p>}</>
  } else if (category?.kind === 'unit') {
    body = <><h2>{category.title}</h2><PackLinks list={packs.filter(p => p.unitPack)}/><ItemList list={sortedItems.filter(i => i.unit)} owned={null}/></>
  } else if (category) {
    const list = sortedItems.filter(i => i.kind === category.kind && matchesOwnership(i))
    body = <><h2>{category.title}</h2>{category.kind === 'hero' && <HeroRarity value={heroTier} onChange={setHeroTier}/>} {missingFilter}{waiting ? pending : <><p role="status">{list.length} korttia{route.missing && !list.length ? ' · Omistat kaikki tämän ryhmän kortit.' : ''}</p><ItemList key={path + route.missing} list={list} owned={owned} heroTier={heroTier}/></>}</>
  } else if (path === 'pakat') body = <><h2>Korttipakat</h2><p>Valitse pakka nähdäksesi sen nostosäännöt ja kaikki mahdolliset kortit.</p><PackLinks list={packs}/></>
  else if (guideIds.includes(path as GuideId)) body = <WikiGuide page={path as GuideId} jackpotOdds={table?.rules?.bosses.jackpotOdds} jackpotRewards={table?.rules?.bosses.jackpotRewards}/>
  else if (!path) body = <><h2>Etsi kokoelmastasi puuttuva kortti</h2>
    <p>Hae korttia nimellä tai selaa korttiluetteloa. Kortin sivulta näet sen ominaisuudet ja mistä pakoista se voi löytyä.</p>
    <p><a href="#wiki/haku?puuttuvat=1">Näytä kokoelmastani puuttuvat kortit</a></p>
    <div className="wiki-collections">{collection.map(c => <a key={c.id} href={'#wiki/' + c.id}><strong>{c.title}</strong><span>{items.filter(i => i.kind === c.kind).length} korttia</span></a>)}</div>
    <h3>Korttipakat</h3><PackLinks list={packs}/>
    <h3>Ensimmäinen raidi?</h3><p><a href="#wiki/peliohje">Näin valitset hahmon, varustat kortin ja liityt taisteluun</a></p></>
  else body = <><h2>Sivua ei löytynyt</h2><p><a href="#wiki">Palaa peliwikiin</a> tai hae korttia nimellä.</p></>
  return <section className="game-wiki" aria-label="Peliwiki">
    <header className="wiki-head"><a href="#wiki">Peliwiki</a>
      <form role="search" aria-label="Hae peliwikistä" onSubmit={e => {e.preventDefault(); search(term)}}>
        <input type="search" aria-label="Kortin, pakan tai peliohjeen haku" placeholder="Hae korttia, pakkaa tai ohjetta" value={path === 'haku' ? term : ''} onChange={e => search(e.target.value)}/>
        <button type="submit">Hae</button></form></header>
    <nav aria-label="Peliwikin osiot">{nav.map(({title,id}) => <a key={id} href={id ? '#wiki/' + id : '#wiki'} aria-current={activeSection === id ? 'page' : undefined}>{title}</a>)}</nav>
    <article key={path} ref={article}>{body}</article>
  </section>
}
