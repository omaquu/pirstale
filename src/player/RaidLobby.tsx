import { CardRail } from '../viewer/CardRail'
import { useEffect, useState } from 'react'
import { assembleCard, type PracticeTable, type RaidRound } from '../cards/card'
import { allConsumables, itemTier, rarity } from '../cards/equipment.mjs'
import { heroPacks } from '../cards/heroPacks.mjs'
import { boosterPacks, equipmentPack } from './trading.mjs'
import { stockBackground } from '../cards/stock'
import { MiniHeroCard } from '../viewer/HeroCard'
import { EquipmentCardFace } from '../viewer/EquipmentCardFace'
import BattleBackdrop from './BattleBackdrop'
import type { CSSProperties } from 'react'
import type { Save } from '../viewer/playerProfile'

const base = import.meta.env.BASE_URL
const phases: Record<RaidRound['phase'], string> = {
  IDLE: 'Areena avoinna', PLAY_CARD: 'Kortit pöytään', REVEAL_AND_BATTLE: 'Taistelu käynnissä', REWARD: 'Palkintokierros',
}

export function Arena({ round, nextBoss, connected, extension }: {
  round?: RaidRound; nextBoss?: PracticeTable['nextBoss']; connected: boolean; extension: boolean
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
  const title = present ? round.bossName : 'Hiljainen areena'

  return <section className="arena-frame" aria-label="Raid-areena">
    <div className="arena-head">
      <div className="arena-title" key={title}>
        <p data-live={connected}><i />{connected && round ? phases[round.phase] : 'Yhdistetään areenalle'}</p>
        <h2>{title}</h2>
      </div>
      <div className="raid-countdown">
        <span>{recruiting ? 'Osallistumisaikaa' : 'Seuraava bossi'}</span>
        <strong role="timer" aria-label={recruiting ? 'Osallistumisaikaa' : 'Seuraava bossi'}>{deadline ? remaining : '–:––'}</strong>
        <small>{recruiting ? 'Lähetä korttisi nyt' : 'Bossi paljastuu saapuessaan'}</small>
      </div>
    </div>
    {!extension && <div className="arena-viewport">
      <BattleBackdrop />
      <span hidden={present} className="arena-sigil" aria-hidden="true">✧</span>
      {present && <iframe className="player-board" src={`${base}overlay?obs=1&arena=1`} title="Pirstalen 3D-taisteluareena" />}
    </div>}
    <div className="arena-footer">
      <span>{round?.slots.length ?? 0}/12 korttia pöydässä</span>
      <span>Bossit vaihtuvat tasatunnein</span>
    </div>
  </section>
}

type VaultSection = 'heroes' | 'gear' | 'packs'

export function PlayerInventory({ table, save, section, onSection, openWorkshop }: {
  table?: PracticeTable; save: Save; section: VaultSection; onSection: (section: VaultSection) => void; openWorkshop: () => void
}) {
  const heroes = table?.heroes ?? []
  const countGear = (id: string) => (table?.browserCardsImported ? 0 : save.copies[id] ?? 0) + (table?.gearStock?.[id] ?? 0)
  const gear = allConsumables.filter((item) => countGear(item.id) > 0)
  const sealed = [
    ...[...heroPacks, ...boosterPacks].map(({ id, name }) => ({
      id, name, count: (id === equipmentPack.id ? table?.packs : table?.heroPackInventory?.[id]) ?? 0,
    })),
  ].filter(({ count }) => count > 0)
  const genericPacks = table?.characterPacks ?? 0

  return <section className="player-panel inventory-vault" aria-label="Oma varasto">
    <header className="vault-header"><h2>Oma varasto</h2><button type="button" className="player-button" onClick={openWorkshop}>Avaa Korttipaja</button></header>
    <nav className="game-subnav" aria-label="Varaston osastot">
      <button type="button" aria-pressed={section === 'heroes'} onClick={() => onSection('heroes')}>Hahmokortit</button>
      <button type="button" aria-pressed={section === 'gear'} onClick={() => onSection('gear')}>Aseet ja varusteet</button>
      <button type="button" aria-pressed={section === 'packs'} onClick={() => onSection('packs')}>Pakat</button>
    </nav>
    <section hidden={section !== 'heroes'} aria-label="Hahmokortit">
      <h3>Hahmokortit <span>{heroes.length}</span></h3>
      <CardRail className="vault-grid vault-heroes" label="hahmokortit">{heroes.map(({ hero, draft, condition }) => {
        const card = assembleCard(draft, condition)
        return <article className="vault-card" key={hero.id}>
          <MiniHeroCard card={card} active={hero.id === (table?.active ?? table?.ownDraft?.hero?.id)} disabled />
        </article>
      })}</CardRail>
      {!heroes.length && <p>{table ? 'Varastossa ei ole hahmokortteja.' : 'Hahmokortteja ladataan.'}</p>}
    </section>
    <section hidden={section !== 'gear'} aria-label="Aseet ja varusteet">
      <h3>Aseet ja varusteet <span>{gear.length}</span></h3>
      <CardRail className="vault-grid" label="varusteet">{gear.map((item) => {
        const tier = itemTier(item.id)
        const grade = rarity(item.id)
        return <article className="vault-card collectible item-card" key={item.id} data-grade={grade} data-tier={tier.tier}
          style={{ '--element': tier.color, '--stock': stockBackground(grade, 0, tier.tier) } as CSSProperties}>
          <EquipmentCardFace item={item} />
          <span className="item-state">{countGear(item.id)} kpl</span>
        </article>
      })}</CardRail>
      {!gear.length && <p>Varastossa ei ole vapaita varusteita.</p>}
    </section>
    <section hidden={section !== 'packs'} aria-label="Avaamattomat pakat">
      <h3>Avaamattomat pakat <span>{sealed.reduce((total, pack) => total + pack.count, genericPacks)}</span></h3>
      <CardRail className="vault-grid" label="pakat">{sealed.map((pack) => <article className="vault-entry" key={pack.id}>
        <img src={`${base}cards/market/${pack.id}.webp`} alt="" loading="lazy" />
        <strong>{pack.name}</strong><span>×{pack.count}</span>
      </article>)}{genericPacks > 0 && <article className="vault-entry"><strong>Hahmopakka</strong><span>×{genericPacks}</span><small>Valitse teema Korttipajassa</small></article>}</CardRail>
      {!sealed.length && !genericPacks && <p>{table ? 'Varastossa ei ole avaamattomia pakkoja.' : 'Pakkoja ladataan.'}</p>}
    </section>
  </section>
}
