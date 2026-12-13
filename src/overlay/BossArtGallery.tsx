import { useState } from 'react'
import { raidBosses } from '../cards/raidBosses.mjs'
import { BOSS_CARD_SPECS, getBossCardSpec } from './bossCardData'
import { BossCard25D } from './RaidOverlayHud'
import './BossArtGallery.css'

const entries = Object.values(BOSS_CARD_SPECS).map(({ id }) => getBossCardSpec(id))
const base = import.meta.env.BASE_URL

/** Local inspection only: the real HUD component, with no table subscription or gameplay writes. */
export default function BossArtGallery() {
  const [selected, select] = useState(() => entries.find(b => b.id === location.hash.slice(1)) ?? entries[0])
  const [torn, setTorn] = useState(false)
  const [cast, setCast] = useState<{key: string; at: number}>()
  const boss = raidBosses[selected.id as keyof typeof raidBosses]
  const raid = selected.id === 'minotaur' ? 'arena=minotaurus&view=raid' : `boss=${selected.id}`
  return <main className="boss-art-gallery">
    <header><img src={`${base}cards/pirstale-logo.webp`} alt="Pirstale"/><h1>Bossikortit</h1>
      <a href={`${base}admin/?studio=1`}>Raidikeskus ↗</a></header>
    <div className="bag-layout">
      <section className="bag-preview" aria-label="Valittu kortti">
        <BossCard25D key={selected.id} bossId={selected.id} bossName={selected.name}
          bossHp={torn ? 0 : boss.baseline5Hp} bossMaxHp={boss.baseline5Hp}
          bossResistances={boss.resistances} bossWeaknesses={boss.weaknesses}
          chestMode={false} activeBossSkill={cast?.key} activeBossSkillAt={cast?.at} />
        <div className="bag-buttons">
          <button onClick={() => {setTorn(!torn); setCast(undefined)}}>{torn ? 'Palauta kortti' : 'Revi kortti'}</button>
          <a target="_blank" rel="noreferrer" href={selected.portraitUrl}>Avaa kuva ↗</a>
          <a href={`${base}overlay/?preview=1&hud=1&playerFx=1&${raid}`}>Testipöytä ↗</a>
        </div>
      </section>
      <section className="bag-collection" aria-label="Kuvitukset">
        <div className="bag-title">Kuvitukset <b>{entries.length}</b></div>
        <div className="bag-grid">{entries.map(entry => <button key={entry.id} aria-pressed={entry === selected}
          onClick={() => { select(entry); setTorn(false); setCast(undefined); history.replaceState(null, '', `#${entry.id}`) }}>
          <img src={entry.portraitUrl} alt=""/><span>{entry.name}</span>
        </button>)}</div>
        <div className="bag-title">Kokeile taitoa · {selected.name}</div>
        <div className="bag-buttons">{selected.skills.map(skill => <button key={skill.name} onClick={() => {
          setTorn(false); setCast({ key: skill.matchKeys[0], at: performance.now() })
        }}>{skill.name}</button>)}</div>
      </section>
    </div>
  </main>
}
