import { packArt } from '../cards/artUrls'
import { KatkoPackOpening, type KatkoPackKind } from '../viewer/PackKatko43'
import { ownedKatkoPacks, useKatkoPacks } from './katkoPacks'
import { releasedPack } from '../cards/packRelease.mjs'
import { availableHeroPacks, findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession } from './account'
import { weatherDescription } from '../cards/raidWeather.mjs'
import { CardRail } from '../viewer/CardRail'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { assembleCard, elements, type PracticeTable, type RaidRound } from '../cards/card'
import { allConsumables, itemPerkText, itemTier, slotLabels, slots, starterDraft } from '../cards/equipment.mjs'
import type { VaultSection } from './vaultNotice'
import { HeroCard, MiniHeroCard } from '../viewer/HeroCard'
import { CardProvenancePanel } from '../viewer/CardProvenancePanel'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from '../viewer/EquipmentCardFace'
import { PackOpeningModal, type PackModalData } from '../viewer/PackOpeningModal'
import { awardedHeroCards, awardedItems } from '../viewer/PackRewardCards'
import BattleBackdrop from './BattleBackdrop'
import { ArenaBattleFeed } from './BattleLog'
import { persist, type Save } from '../viewer/playerProfile'
import { boosterPacks, equipmentPack, findShopPack, packContents } from './trading.mjs'

const base = import.meta.env.BASE_URL
const phases: Record<RaidRound['phase'], string> = {
  IDLE: 'Areena avoinna', PLAY_CARD: 'Kortit pöytään', REVEAL_AND_BATTLE: 'Taistelu käynnissä', REWARD: 'Palkintokierros',
}

export function Arena({ round, nextBoss, connected, extension, ownSlotId }: {
  round?: RaidRound; nextBoss?: PracticeTable['nextBoss']; connected: boolean; extension: boolean; ownSlotId?: string | null
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const recruiting = round?.phase === 'PLAY_CARD'
  const present = !!round && round.phase !== 'IDLE'
  const deadline = recruiting ? round.phaseEndsAt : nextBoss?.arrivesAt
  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0
  const remaining = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const mimicRevealEv = round?.bossId === 'mimic' ? round.timeline?.find(e => e.kind === 'mimic_reveal') : undefined
  const mimicDisguised = round?.bossId === 'mimic' && (
    round.phase === 'PLAY_CARD'
    || (round.phase === 'REVEAL_AND_BATTLE' && (!mimicRevealEv || now < round.startedAt + mimicRevealEv.atMs))
  )
  const title = present ? (mimicDisguised ? 'Onnenpotti' : round.bossName) : 'Hiljainen areena'

  return <section className="arena-frame" aria-label="Raid-areena">
    <div className="arena-head">
      <div className="arena-title" key={title}>
        <p data-live={connected}><i />{connected && round ? phases[round.phase] : 'Yhdistetään areenalle'}</p>
        <h2>{title}</h2>
      </div>
      <div className="raid-countdown">
        <span>{recruiting ? 'Osallistumisaikaa' : 'Seuraava bossi'}</span>
        <strong role="timer" aria-label={recruiting ? 'Osallistumisaikaa' : 'Seuraava bossi'}>
          {!recruiting && nextBoss?.pending && seconds === 0 ? 'Saapuu pian' : deadline ? remaining : '–:––'}
        </strong>
        <small>{recruiting ? 'Lähetä korttisi nyt' : 'Bossi paljastuu saapuessaan'}</small>
      </div>
    </div>
    {!extension && <div className="arena-viewport">
      <BattleBackdrop />
      <span hidden={present} className="arena-sigil" aria-hidden="true">✧</span>
      {present && <iframe className="player-board" src={`${base}overlay/?obs=1&arena=1`} title="Pirstalen 3D-taisteluareena" />}
      {present && round && <ArenaBattleFeed round={round} ownSlotId={ownSlotId} />}
    </div>}
    <div className="arena-footer">
      <span>{round?.slots.length ?? 0}/12 korttia pöydässä</span>
      {round?.weather && round.weather !== 'clear' && <span>{weatherDescription(round.weather, round.weatherRules)}</span>}
      <span>{present ? '🖱️ Raahaa kuvakulmaa · Rullaa zoom · Tuplaklikkaus keskittää' : 'Uusi bossi 60 min edellisen taistelun päättymisestä'}</span>
    </div>
  </section>
}

type OwnedPackEntry = {
  key: string
  packId: string
  artId: string
  name: string
  subtitle: string
  kind: 'booster' | 'hero' | KatkoPackKind
  cover?: string
  count: number
  color?: string
}

type HeroRow = NonNullable<PracticeTable['heroes']>[number]
type BaseHeroStack = {
  key: string
  representative: HeroRow
  count: number
  hasActive: boolean
}

function heroEquippedCount(draft: HeroRow['draft']) {
  return (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length
}

function stackDepth(count: number): '2' | '3' | undefined {
  return count >= 3 ? '3' : count === 2 ? '2' : undefined
}

export function PlayerInventory({
  table,
  save,
  section,
  onSection,
  unread,
  connected = true,
  onTableChange,
  onSaveChange,
}: {
  table?: PracticeTable
  save: Save
  section: VaultSection
  onSection: (section: VaultSection) => void
  unread: VaultSection[]
  connected?: boolean
  onTableChange?: (next: PracticeTable) => void
  onSaveChange?: (updater: Save | ((current: Save) => Save)) => void
}) {
  const [heroFilter, setHeroFilter] = useState<'all' | 'upgraded' | 'base'>('all')
  const katko = useKatkoPacks()
  const [openTarget, setOpenTarget] = useState<OwnedPackEntry | null>(null)
  const [opening, setOpening] = useState(false)
  const [packError, setPackError] = useState('')
  const [chestBusy, setChestBusy] = useState(false)
  const [chestNotice, setChestNotice] = useState('')
  const [starterBusy, setStarterBusy] = useState(false)
  const [binderBusy, setBinderBusy] = useState(false)
  const [binderNotice, setBinderNotice] = useState('')
  const [inspectCard, setInspectCard] = useState<
    | { kind: 'hero'; row: HeroRow; count: number; active: boolean }
    | { kind: 'gear'; item: EquipmentItem; count: number }
    | null
  >(null)
  const inspectDialogRef = useRef<HTMLDialogElement>(null)
  const inspectHeroTarget = useRef<HTMLDivElement>(null)
  const personalChests = table?.personalChests ?? 0
  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()

  useEffect(() => {
    const dialog = inspectDialogRef.current
    if (!dialog) return
    if (inspectCard) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [inspectCard])

  async function openStarterChest() {
    if (starterBusy || !connected || requiresLogin) return
    setStarterBusy(true)
    setChestNotice('')
    try {
      const response = await workshopFetch('?claim_starter_chest=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await response.json().catch(() => null) as { ok?: boolean; hero?: { name?: string }; error?: string } | null
      if (!response.ok || !body?.ok) {
        setChestNotice(body?.error ?? 'Starter-arkun avaus epäonnistui.')
      } else {
        setChestNotice(`🎁 Starter-arkku avattu! Sait hahmokortin: ${body.hero?.name ?? 'Usvavala'} (Common)!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setChestNotice('Yhteysvirhe Starter-arkun avauksessa.')
    } finally {
      setStarterBusy(false)
    }
  }

  async function openPersonalChests() {
    if (chestBusy || !connected || personalChests <= 0) return
    setChestBusy(true)
    setChestNotice('')
    try {
      const response = await workshopFetch('?open_personal_chests=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await response.json().catch(() => null) as { ok?: boolean; count?: number; items?: { label: string }[]; error?: string } | null
      if (!response.ok || !body?.ok) {
        setChestNotice(body?.error ?? 'Arkkujen avaus epäonnistui.')
      } else {
        const list = (body.items ?? []).map(i => i.label).join(' + ')
        setChestNotice(`Avasit ${body.count ?? 1} arkkua: ${list}!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setChestNotice('Yhteysvirhe arkkujen avauksessa.')
    } finally {
      setChestBusy(false)
    }
  }

  const heroes = table?.heroes ?? []
  const activeHeroId = table?.active ?? table?.ownDraft?.hero?.id
  const upgradedHeroes: { row: HeroRow; equipped: number; active: boolean }[] = []
  const baseStackMap = new Map<string, BaseHeroStack>()

  for (const row of heroes) {
    const equipped = heroEquippedCount(row.draft)
    const active = row.hero.id === activeHeroId
    if (equipped > 0) {
      upgradedHeroes.push({ row, equipped, active })
    } else {
      const stackKey = `${row.hero.name}|${row.hero.tier}|${row.hero.affinity}|${row.hero.skill}|${row.hero.packId ?? ''}`
      const existing = baseStackMap.get(stackKey)
      if (existing) {
        existing.count += 1
        if (active) {
          existing.hasActive = true
          existing.representative = row
        }
      } else {
        baseStackMap.set(stackKey, { key: stackKey, representative: row, count: 1, hasActive: active })
      }
    }
  }
  const baseHeroStacks = Array.from(baseStackMap.values())
  const unupgradedTotal = baseHeroStacks.reduce((sum, stack) => sum + stack.count, 0)

  const countGear = (id: string) => (table?.browserCardsImported ? 0 : save.copies[id] ?? 0) + (table?.gearStock?.[id] ?? 0)
  const gear = allConsumables.filter((item) => countGear(item.id) > 0)
  const totalGearCopies = gear.reduce((sum, item) => sum + countGear(item.id), 0)

  // Build full list of owned unopened packs (equipment + booster packs + theme hero packs + universal hero vouchers)
  const packInv = table?.heroPackInventory ?? {}
  const boosterIds = new Set(boosterPacks.map((p) => p.id))
  const seenPackIds = new Set<string>()
  const ownedPacks: OwnedPackEntry[] = []

  for (const pack of boosterPacks) {
    if (!releasedPack(pack.id)) continue
    seenPackIds.add(pack.id)
    const count = pack.id === equipmentPack.id ? (table?.packs ?? 0) : (packInv[pack.id] ?? 0)
    if (count > 0) {
      ownedPacks.push({
        key: `booster:${pack.id}`,
        packId: pack.id,
        artId: pack.id,
        name: pack.name,
        subtitle: packContents(pack.id),
        kind: 'booster',
        count,
        color: pack.color,
      })
    }
  }

  for (const pack of heroPacks) {
    if (!releasedPack(pack.id)) continue
    seenPackIds.add(pack.id)
    const count = packInv[pack.id] ?? 0
    if (count > 0) {
      ownedPacks.push({
        key: `hero:${pack.id}`,
        packId: pack.id,
        artId: pack.id,
        name: pack.name,
        subtitle: pack.theme,
        kind: 'hero',
        count,
        color: pack.color,
      })
    }
  }

  for (const [id, rawCount] of Object.entries(packInv)) {
    const count = Number(rawCount ?? 0)
    if (!releasedPack(id) || count <= 0 || seenPackIds.has(id)) continue
    seenPackIds.add(id)
    const meta = findShopPack(id) ?? findHeroPack(id)
    const isBooster = boosterIds.has(id)
    ownedPacks.push({
      key: `extra:${id}`,
      packId: id,
      artId: id,
      name: meta?.name ?? id,
      subtitle: meta?.theme ?? packContents(id),
      kind: isBooster ? 'booster' : 'hero',
      count,
      color: meta?.color,
    })
  }

  if ((table?.characterPacks ?? 0) > 0) {
    const freeTheme = availableHeroPacks(table?.rules?.catalog)[0]
    if (freeTheme) {
      ownedPacks.push({
        key: 'char-voucher',
        packId: freeTheme.id,
        artId: freeTheme.id,
        name: 'Hahmopaketti',
        subtitle: `Avaa ${freeTheme.name}-teemapakka`,
        kind: 'hero',
        count: table!.characterPacks!,
        color: freeTheme.color,
      })
    }
  }

  ownedPacks.push(...ownedKatkoPacks(katko.account))
  const totalPacks = ownedPacks.reduce((sum, entry) => sum + entry.count, 0)
  const tabs: [VaultSection, string][] = [
    ['heroes', 'Hahmokortit'],
    ['gear', 'Aseet ja varusteet'],
    ['packs', totalPacks > 0 ? `Pakat (${totalPacks})` : 'Pakat'],
  ]

  function updateSaveState(updater: (current: Save) => Save) {
    if (onSaveChange) {
      onSaveChange((current) => {
        const next = updater(current)
        persist(next)
        return next
      })
    } else {
      persist(updater(save))
    }
  }

  async function postPack(query: string, payload: object): Promise<PracticeTable> {
    const response = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 409) throw new Error('No packs')
    if (!response.ok || response.status === 204) throw new Error('Pack rejected')
    const next: PracticeTable = await response.json()
    if (next.version !== 6) throw new Error('Unexpected game version')
    return next
  }

  async function cutVaultPack(entry: OwnedPackEntry): Promise<PackModalData | null> {
    if (opening || !connected) return null
    setOpening(true)
    setPackError('')
    const draft = table?.ownDraft ?? save.draft ?? starterDraft
    try {
      if (entry.kind === 'booster') {
        const action = (save.pendingPack && (save.pendingPackId ?? equipmentPack.id) === entry.packId)
          ? save.pendingPack
          : crypto.randomUUID()
        updateSaveState((cur) => ({ ...cur, pendingPack: action, pendingPackId: entry.packId }))
        const next = await postPack('?open=1', { ...draft, profile: save.profile, action, packId: entry.packId })
        if (!next.loot) throw new Error('Missing loot')
        const drawn = awardedItems(next.loot)
        updateSaveState((cur) => {
          const nextCopies = { ...cur.copies }
          if (!next.gearStock) for (const { id } of drawn) nextCopies[id] = (nextCopies[id] ?? 0) + 1
          return { ...cur, pendingPack: undefined, pendingPackId: undefined, copies: nextCopies }
        })
        onTableChange?.(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { items: drawn, heroes: awardedHeroCards(next.characterLoots ?? [], next.heroes) }
      } else {
        const action = (save.pendingHero && save.pendingHeroPack === entry.packId)
          ? save.pendingHero
          : crypto.randomUUID()
        updateSaveState((cur) => ({ ...cur, pendingHero: action, pendingHeroPack: entry.packId }))
        const next = await postPack('?character=1', {
          ...draft,
          profile: save.profile,
          action,
          active: activeHeroId ?? heroes[0]?.hero.id,
          packId: entry.packId,
          generation: table?.ownCondition?.generation,
        })
        if (!next.characterLoot || !next.heroes) throw new Error('Missing character')
        updateSaveState((cur) => ({ ...cur, pendingHero: undefined, pendingHeroPack: undefined }))
        onTableChange?.(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { heroes: awardedHeroCards([next.characterLoot], next.heroes), items: awardedItems(next.loot ?? []) }
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        updateSaveState((cur) => ({
          ...cur,
          pendingPack: undefined,
          pendingPackId: undefined,
          pendingHero: undefined,
          pendingHeroPack: undefined,
        }))
        setPackError('Pakka oli jo avattu tai saldo päivittyi. Päivitetään varasto.')
        window.dispatchEvent(new Event('pirstale:inventory'))
      } else {
        setPackError('Pakan avaus epäonnistui. Yritä hetken kuluttua uudelleen.')
      }
      return null
    } finally {
      setOpening(false)
    }
  }

  async function moveInspectToBinder(payload: { kind: 'deposit_hero'; heroId: string } | { kind: 'deposit_gear'; itemId: string }) {
    if (binderBusy || !connected || requiresLogin) return
    setBinderBusy(true)
    setBinderNotice('')
    try {
      const response = await workshopFetch('?binder=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, profile: save.profile }),
        signal: AbortSignal.timeout(8000),
      })
      const body = await response.json().catch(() => null) as (PracticeTable & { error?: string; binderResult?: { name?: string } }) | null
      if (!response.ok || !body) {
        setBinderNotice(body?.error ?? 'Siirto korttikansioon epäonnistui.')
      } else {
        onTableChange?.(body)
        setInspectCard(null)
        setBinderNotice(`📖 ${body.binderResult?.name ?? 'Kortti'} siirrettiin keräilykansioon (suojattu myynniltä).`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setBinderNotice('Yhteysvirhe siirrettäessä korttikansioon.')
    } finally {
      setBinderBusy(false)
    }
  }

  const showUpgraded = heroFilter === 'all' || heroFilter === 'upgraded'
  const showBase = heroFilter === 'all' || heroFilter === 'base'
  const splitHeroSubsections = heroFilter === 'all' && upgradedHeroes.length > 0 && baseHeroStacks.length > 0

  return <section className="player-panel inventory-vault" aria-label="Oma varasto">
    <header className="vault-header">
      <h2>Oma varasto</h2>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a className="player-button" href="#binder">📖 Keräilykortit</a>
        <a className="player-button" href={isTwitchExtension() ? `${base}korttipaja/` : '#workshop'}>Avaa Korttipaja</a>
      </div>
    </header>
    {binderNotice && <p className="player-feedback" role="status" style={{ marginBottom: 8 }}>{binderNotice}</p>}
    <nav className="game-subnav" aria-label="Varaston osastot">
      {tabs.map(([id, title]) => <button key={id} type="button" aria-pressed={section === id} onClick={() => onSection(id)}>
        {title}{unread.includes(id) && <span className="vault-notice" aria-label="Uutta saalista">!</span>}
      </button>)}
    </nav>

    {!requiresLogin && !isBrowserLocalTable() && table && heroes.length === 0 && table.starterChestClaimed === false && (
      <div className="player-feedback" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <span>🎁 Starter-arkku odottaa! Avaa 1× ilmainen Common Usvavala-hahmokortti (jaettu chatin !join kanssa).</span>
        <button type="button" className="player-button" disabled={starterBusy || !connected} onClick={() => void openStarterChest()}>
          {starterBusy ? 'Avataan…' : '🎁 Avaa Starter-arkku'}
        </button>
      </div>
    )}

    {(personalChests > 0 || chestNotice) && (
      <div className="player-feedback" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <span>
          {personalChests > 0
            ? `📦 Löydetyt arkut: ${personalChests}/3 avaamatonta — voit avata myös chatissa (!open)`
            : chestNotice}
        </span>
        {personalChests > 0 && (
          <button type="button" className="player-button" disabled={chestBusy || !connected} onClick={() => void openPersonalChests()}>
            {chestBusy ? 'Avataan…' : `Avaa kaikki arkut (${personalChests})`}
          </button>
        )}
      </div>
    )}

    <section hidden={section !== 'heroes'} aria-label="Hahmokortit">
      <div className="vault-section-bar">
        <h3>Hahmokortit <span>{heroes.length}</span></h3>
        {heroes.length > 0 && (
          <div className="vault-filter-bar" role="group" aria-label="Suodata hahmokortit">
            <button type="button" aria-pressed={heroFilter === 'all'} onClick={() => setHeroFilter('all')}>
              Kaikki <span>{heroes.length}</span>
            </button>
            <button type="button" aria-pressed={heroFilter === 'upgraded'} onClick={() => setHeroFilter('upgraded')}>
              ✦ Varustetut <span>{upgradedHeroes.length}</span>
            </button>
            <button type="button" aria-pressed={heroFilter === 'base'} onClick={() => setHeroFilter('base')}>
              Peruskortit <span>{unupgradedTotal}</span>
            </button>
          </div>
        )}
      </div>

      {showUpgraded && upgradedHeroes.length > 0 && (
        <div className="vault-subgroup">
          {splitHeroSubsections && <h4 className="vault-subtitle vault-subtitle-upgraded">✦ Varustetut hahmokortit <span>{upgradedHeroes.length}</span></h4>}
          <CardRail className="vault-grid vault-heroes" label="varustetut hahmokortit">{upgradedHeroes.map(({ row, equipped, active }) => {
            const { hero, draft, condition } = row
            const card = assembleCard(draft, condition)
            return <article className="vault-card vault-hero-item" data-upgraded="true" key={hero.id}>
              <MiniHeroCard card={card} active={active} disabled={false} onSelect={() => setInspectCard({ kind: 'hero', row, count: 1, active })} />
              <span className="vault-status-badge vault-status-upgraded" title={`Varustettu: ${equipped} korttia`}>
                {active ? `★ Aktiivinen · +${equipped}` : `✦ Varustettu · +${equipped}`}
              </span>
            </article>
          })}</CardRail>
        </div>
      )}

      {showBase && baseHeroStacks.length > 0 && (
        <div className="vault-subgroup">
          {splitHeroSubsections && <h4 className="vault-subtitle">Peruskortit (päivittämättömät) <span>{unupgradedTotal}</span></h4>}
          <CardRail className="vault-grid vault-heroes" label="perushahmokortit">{baseHeroStacks.map(({ key, representative, count, hasActive }) => {
            const { draft, condition } = representative
            const card = assembleCard(draft, condition)
            const depth = stackDepth(count)
            return <article className="vault-card vault-hero-item vault-stack-wrap" data-stack={depth} data-base="true" key={key}>
              <div className="vault-stack-card">
                <MiniHeroCard card={card} active={hasActive} disabled={false} onSelect={() => setInspectCard({ kind: 'hero', row: representative, count, active: hasActive })} />
              </div>
              <span className={`vault-status-badge ${hasActive ? 'vault-status-active' : 'vault-status-base'}`}>
                {hasActive ? '★ Aktiivinen · Perus' : 'Peruskortti'}
              </span>
              {count > 1 && <span className="vault-count-badge" aria-label={`${count} kappaletta`}>×{count}</span>}
            </article>
          })}</CardRail>
        </div>
      )}

      {!heroes.length && <p>{requiresLogin ? 'Kirjaudu Twitch- tai Kick-tilillä nähdäksesi korttisi ja avataksesi Starter-arkun.' : table ? 'Varastossa ei ole hahmokortteja.' : 'Hahmokortteja ladataan.'}</p>}
      {heroes.length > 0 && heroFilter === 'upgraded' && upgradedHeroes.length === 0 && (
        <p className="vault-empty-hint">Ei vielä varustettuja hahmokortteja. Voit varustaa kortteja Korttipajassa.</p>
      )}
      {heroes.length > 0 && heroFilter === 'base' && baseHeroStacks.length === 0 && (
        <p className="vault-empty-hint">Kaikki hahmokorttisi on jo varustettu!</p>
      )}
    </section>

    <section hidden={section !== 'gear'} aria-label="Aseet ja varusteet">
      <h3>Aseet ja varusteet <span>{totalGearCopies}</span></h3>
      <CardRail className="vault-grid" label="varusteet">{gear.map((item) => {
        const count = countGear(item.id)
        const depth = stackDepth(count)
        return <article className="vault-card vault-stack-wrap vault-gear-item" data-stack={depth} key={item.id}>
          <button
            type="button"
            className="vault-inspect-trigger vault-stack-card collectible item-card"
            {...equipmentCardPrint(item)}
            aria-label={`Katso kortti ${item.label}`}
            onClick={() => setInspectCard({ kind: 'gear', item, count })}
          >
            <EquipmentCardFace item={item} state={count > 1 ? `${count} kpl` : '1 kpl'} />
          </button>
          {count > 1 && <span className="vault-count-badge" aria-label={`${count} kappaletta`}>×{count}</span>}
        </article>
      })}</CardRail>
      {!gear.length && <p>Varastossa ei ole vapaita varusteita.</p>}
    </section>

    <section hidden={section !== 'packs'} aria-label="Avaamattomat pakat">
      <div className="vault-section-bar">
        <h3>Avaamattomat pakat <span>{totalPacks}</span></h3>
        {totalPacks > 0 && <small className="vault-pack-hint">Valitse pakka avataksesi sen suoraan varastossa</small>}
      </div>
      {packError && <p className="vault-pack-error" role="status">{packError}</p>}
      {ownedPacks.length > 0 ? (
        <div className="vault-packs-grid">
          {ownedPacks.map((entry) => {
            const depth = stackDepth(entry.count)
            return (
              <button
                key={entry.key}
                type="button"
                className="vault-pack-tile vault-stack-wrap"
                data-stack={depth}
                style={entry.color ? ({ '--pack-accent': entry.color } as CSSProperties) : undefined}
                disabled={opening || !connected}
                onClick={() => {
                  setPackError('')
                  setOpenTarget(entry)
                }}
              >
                <span className="vault-pack-surface vault-stack-card">
                  <span className="vault-pack-art-wrap">
                    <img src={entry.cover ?? packArt(entry.artId)} alt="" draggable={false} />
                  </span>
                  <strong className="vault-pack-name">{entry.name}</strong>
                  <small className="vault-pack-sub">{entry.subtitle}</small>
                  <span className="vault-pack-cta">Avaa pakka</span>
                </span>
                {entry.count > 1 && <span className="vault-count-badge" aria-label={`${entry.count} pakkaa`}>×{entry.count}</span>}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="vault-empty-hint">{table ? 'Varastossa ei ole avaamattomia pakkoja. Saat pakkoja raideista ja Kaupasta.' : 'Ladataan pakkoja...'}</p>
      )}
    </section>

    <dialog
      ref={inspectDialogRef}
      className="vault-card-dialog"
      aria-label="Kortin esikatselu"
      onCancel={(event) => {
        event.preventDefault()
        setInspectCard(null)
      }}
      onClick={(event) => {
        if (event.target === inspectDialogRef.current) setInspectCard(null)
      }}
    >
      {inspectCard && (() => {
        if (inspectCard.kind === 'hero') {
          const { row, count, active } = inspectCard
          const card = assembleCard(row.draft, row.condition)
          const equippedIds = [row.draft.weapon, ...slots.map((s) => row.draft.parts?.[s])].filter(Boolean) as string[]
          const equippedNames = equippedIds
            .map((id) => allConsumables.find((entry) => entry.id === id)?.label)
            .filter(Boolean)
          return (
            <div className="vault-card-dialog-inner">
              <button type="button" className="vault-dialog-close" aria-label="Sulje esikatselu" onClick={() => setInspectCard(null)}>✕</button>
              <div className="vault-dialog-card-col">
                <HeroCard card={card} fusion={0} target={inspectHeroTarget} />
              </div>
              <div className="vault-dialog-info-col">
                <span className="vault-dialog-eyebrow">
                  {card.tierLabel} · {card.stats.role} · {card.element.label}
                  {active ? ' · ★ Aktiivinen' : ''}
                  {count > 1 ? ` · ×${count} kpl` : ''}
                </span>
                <h3>{card.name}</h3>
                <dl className="vault-dialog-stats">
                  <div><dt>Hyökkäys</dt><dd>{card.stats.attack}</dd></div>
                  <div><dt>Suoja</dt><dd>{card.stats.shield}</dd></div>
                  <div><dt>HP</dt><dd>{card.stats.vitality}</dd></div>
                  <div><dt>Nopeus</dt><dd>{card.stats.speed}</dd></div>
                  <div><dt>Kritti</dt><dd>{card.stats.critical} %</dd></div>
                  {card.stats.heal > 0 && <div><dt>Parannus</dt><dd>{card.stats.heal}</dd></div>}
                  {card.stats.dodge > 0 && <div><dt>Väistö</dt><dd>{card.stats.dodge} %</dd></div>}
                  {card.stats.doubleAttack > 0 && <div><dt>Tuplaisku</dt><dd>{card.stats.doubleAttack} %</dd></div>}
                  <div><dt>Kesto</dt><dd>{card.condition.infinite ? '∞' : `${card.condition.uses}/${card.condition.maxUses}`}</dd></div>
                </dl>
                {card.hasUltimate && (
                  <p className="vault-dialog-perk">
                    <strong>Ultimate · {card.ultimateName}:</strong> {card.ultimateSummary}
                  </p>
                )}
                {(card.heroPerks?.length ?? 0) > 0 && (
                  <div className="vault-dialog-perks">
                    {(card.heroPerks ?? []).map((p) => <span key={p} className="vault-dialog-perk-chip">✦ {p}</span>)}
                  </div>
                )}
                {equippedNames.length > 0 && (
                  <p className="vault-dialog-equipped">
                    <strong>Varustettu:</strong> {equippedNames.join(', ')}
                  </p>
                )}
                {card.lore && <blockquote className="vault-dialog-lore">{card.lore}</blockquote>}
                <CardProvenancePanel hero={row.hero} currentOwnerFallback={row.draft.player || save.draft.player || playerSession()?.name} />
                {!requiresLogin && (
                  <div className="vault-dialog-actions">
                    <button
                      type="button"
                      className="player-button"
                      disabled={binderBusy || !connected || (row.condition.repairingRounds ?? 0) > 0}
                      onClick={() => void moveInspectToBinder({ kind: 'deposit_hero', heroId: row.hero.id })}
                    >
                      {binderBusy ? 'Siirretään…' : '📖 Siirrä korttikansioon'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        }
        const { item, count } = inspectCard
        const tier = itemTier(item.id)
        const { bonuses, drawbacks } = itemPerkText(item.id)
        const statRows: [string, string][] = [
          ['Hyökkäys', `+${item.attack}`],
          ['Suoja', `+${item.shield}`],
        ]
        if ('vitality' in item && item.vitality) statRows.push(['HP', `+${item.vitality}`])
        if ('speed' in item && item.speed) statRows.push(['Nopeus', `+${item.speed}`])
        if ('critical' in item && item.critical) statRows.push(['Kritti', `+${item.critical} %`])
        if ('heal' in item && item.heal) statRows.push(['Parannus', `+${item.heal}`])
        if ('dodge' in item && item.dodge) statRows.push(['Väistö', `+${item.dodge} %`])
        if ('doubleAttack' in item && item.doubleAttack) statRows.push(['Tuplaisku', `+${item.doubleAttack} %`])
        if ('lootLuck' in item && item.lootLuck) statRows.push(['Saalisonni', `+${item.lootLuck} %`])
        if ('rarityFind' in item && item.rarityFind) statRows.push(['Harvinaisuuslöytö', `+${item.rarityFind} %`])
        return (
          <div className="vault-card-dialog-inner">
            <button type="button" className="vault-dialog-close" aria-label="Sulje esikatselu" onClick={() => setInspectCard(null)}>✕</button>
            <div className="vault-dialog-card-col">
              <div className="collectible item-card vault-dialog-gear-card" {...equipmentCardPrint(item)}>
                <EquipmentCardFace item={item} state={`${count} kpl`} />
              </div>
            </div>
            <div className="vault-dialog-info-col">
              <span className="vault-dialog-eyebrow">
                {slotLabels[item.slot]} · {tier.label} · {elements[item.element].label}
                {'role' in item && item.role ? ` · ${item.role}` : ''}
                {count > 1 ? ` · ×${count} kpl` : ''}
              </span>
              <h3>{item.label}</h3>
              <dl className="vault-dialog-stats">
                {statRows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              {bonuses.length > 0 && (
                <div className="vault-dialog-perks">
                  {bonuses.map((text) => (
                    <span key={text} className="vault-dialog-perk-chip">
                      ✦ {text.startsWith('Ryhmä') || text.startsWith('Passiivinen') || text.startsWith('Jokainen') ? text : `Passiivinen buffi: ${text}`}
                    </span>
                  ))}
                </div>
              )}
              {drawbacks.length > 0 && (
                <div className="vault-dialog-perks">
                  {drawbacks.map((text) => <span key={text} className="vault-dialog-perk-chip is-drawback">⚠ Haitta: {text}</span>)}
                </div>
              )}
              {'lore' in item && item.lore && <blockquote className="vault-dialog-lore">{item.lore}</blockquote>}
              {!requiresLogin && (table?.gearStock?.[item.id] ?? 0) > 0 && (
                <div className="vault-dialog-actions">
                  <button
                    type="button"
                    className="player-button"
                    disabled={binderBusy || !connected}
                    onClick={() => void moveInspectToBinder({ kind: 'deposit_gear', itemId: item.id })}
                  >
                    {binderBusy ? 'Siirretään…' : '📖 Siirrä 1 kpl korttikansioon'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })()}
    </dialog>

    {openTarget && (openTarget.kind === 'Beast' || openTarget.kind === 'Soldier' ? (
      <KatkoPackOpening
        kind={openTarget.kind}
        remainingCount={katko.account?.packs[openTarget.kind] ?? 0}
        onOpen={kind => connected ? katko.open(kind) : Promise.reject(new Error('Ei yhteyttä.'))}
        onClose={() => setOpenTarget(null)}
      />
    ) : (
      <PackOpeningModal
        packId={openTarget.artId}
        name={openTarget.name}
        remainingCount={ownedPacks.find((p) => p.key === openTarget.key)?.count ?? 0}
        onCut={() => cutVaultPack(openTarget)}
        onClose={() => { if (!opening) setOpenTarget(null) }}
        onCollect={() => setOpenTarget(null)}
      />
    ))}
  </section>
}
