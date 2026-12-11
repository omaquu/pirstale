// Test table preview of the duel table: the splat duel hall with demo cards in all six slots, a looping
// demo duel (attacks, hits, a dodge, a heal and a fallen card), the camera shots and the duel hall's own
// Dev settings. Saved for every player together with the Casino's settings.
import { useEffect, useMemo, useState } from 'react'
import { assembleCard } from '../../cards/card'
import { starterDraft } from '../../cards/equipment.mjs'
import { starterHero } from '../../cards/heroes.mjs'
import { DevRenderPanel, DevSection } from '../../overlay/DevRenderPanel'
import { updateDevRenderSettings, useDevRenderSettings } from '../../overlay/devRenderSettings'
import { RoomStage } from '../RoomStage'
import { saveCasinoForPlayers } from '../casino/CasinoHallPreview'
import { useCasinoHallSettings } from '../casino/casinoHallSettings'
import type { DuelCardMoment, DuelTableState } from './DuelHall'
import '../rooms.css'
import '../casino/casino-preview.css'

const shots: [string, string][] = [['table', 'Pöytä'], ['challenger', 'Haastaja'], ['challenged', 'Haastettava'], ['side', 'Sivulta']]
const lineups: [string, string, number][][] = [
  [['Nyx', 'blade', 1], ['Kira', 'shield', 2], ['Lyra', 'relic', 3]],
  [['Vesper', 'wand', 2], ['Selene', 'bow', 1], ['Lilith', 'wand', 3]],
]
/** The demo duel: who acts on whom, and how much it hurts. */
const script: { actor: [0 | 1, number]; target: [0 | 1, number]; kind: DuelCardMoment; amount: number }[] = [
  { actor: [0, 0], target: [1, 0], kind: 'hit', amount: 18 },
  { actor: [1, 1], target: [0, 1], kind: 'hit', amount: 12 },
  { actor: [0, 1], target: [1, 2], kind: 'dodge', amount: 0 },
  { actor: [1, 0], target: [0, 0], kind: 'critical', amount: 26 },
  { actor: [0, 2], target: [0, 0], kind: 'heal', amount: 14 },
  { actor: [1, 2], target: [0, 2], kind: 'hit', amount: 15 },
  { actor: [0, 0], target: [1, 1], kind: 'critical', amount: 60 },
]

function useDemoDuel(playing: boolean, filled: number): DuelTableState {
  const cards = useMemo(() => lineups.map(side => side.map(([name, weapon, tier], index) => {
    const hero = { ...starterHero, id: `demo-${name}`, name, tier, lore: '' }
    const card = assembleCard({ ...starterDraft, player: name, weapon, hero, background: index % 2 ? 'goth' : 'moon' } as Parameters<typeof assembleCard>[0])
    return { card, maxHp: Math.max(1, card.condition.maximum) }
  })), [])
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setStep(value => (value + 1) % (script.length + 2)), 1100)
    return () => clearInterval(timer)
  }, [playing])
  return useMemo(() => {
    const hp = cards.map(side => side.map(row => row.maxHp))
    for (const event of script.slice(0, step)) {
      const [s, i] = event.target
      if (event.kind === 'heal') hp[s][i] = Math.min(cards[s][i].maxHp, hp[s][i] + event.amount)
      else hp[s][i] = Math.max(0, hp[s][i] - event.amount)
    }
    const now = step > 0 ? script[step - 1] : undefined
    const sides = cards.map((side, s) => side.map((row, i) => {
      if (i >= filled) return undefined
      let moment: DuelCardMoment | undefined
      if (now?.target[0] === s && now.target[1] === i) moment = now.kind
      else if (now?.actor[0] === s && now.actor[1] === i) moment = 'active'
      return { card: row.card, hp: hp[s][i], maxHp: row.maxHp, moment }
    })) as DuelTableState['sides']
    return { sides }
  }, [cards, step, filled])
}

function DuelDevSection() {
  const casino = useCasinoHallSettings()
  const s = useDevRenderSettings()
  const [open, setOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const save = async () => {
    setBusy(true)
    setNotice('')
    setNotice(await saveCasinoForPlayers(casino.style, casino.dealer))
    setBusy(false)
  }
  const slider = (key: 'duelCardTilt' | 'duelCardScale' | 'duelCardLift' | 'duelHitFlash' | 'duelSlotGlow', label: string, min: number, max: number, step: number, show: (value: number) => string) =>
    <label className="dev-slider-row">
      <span>{label} <b>{show(s[key])}</b></span>
      <input type="range" min={min} max={max} step={step} value={s[key]} onChange={event => updateDevRenderSettings({ [key]: Number(event.target.value) })} />
    </label>
  return <DevSection title="Kaksintaistelupöytä" open={open} onToggle={() => setOpen(value => !value)}>
    <p className="casino-dev-note">Sali ja pöytä käyttävät Pelisali-säätöjä. Kortit piirretään terävinä.</p>
    {slider('duelCardTilt', 'Korttien kallistus kameraan', 0, 70, 1, value => `${Math.round(value)}°`)}
    {slider('duelCardScale', 'Korttien koko', 0.7, 1.2, 0.01, value => `${Math.round(value * 100)}%`)}
    {slider('duelCardLift', 'Hyökkääjän nousu', 0, 0.3, 0.01, value => `${Math.round(value * 100)} cm`)}
    {slider('duelHitFlash', 'Osuman välähdys', 0, 1.5, 0.05, value => `${Math.round(value * 100)}%`)}
    {slider('duelSlotGlow', 'Tyhjän korttipaikan hehku', 0, 2, 0.05, value => `${Math.round(value * 100)}%`)}
    <button type="button" className="dev-save-btn" disabled={busy} onClick={() => void save()}>
      {busy ? 'Tallennetaan…' : 'Tallenna kaksintaistelupöytä ja salit kaikille pelaajille'}
    </button>
    {notice && <p className="casino-dev-note" role="status">{notice}</p>}
  </DevSection>
}

export default function DuelHallPreview({ onClose }: { onClose: () => void }) {
  const [shot, setShot] = useState('table')
  const [playing, setPlaying] = useState(true)
  const [filled, setFilled] = useState(3)
  const duel = useDemoDuel(playing, filled)
  return <div className="casino-preview">
    <div className="casino-preview-stage">
      <RoomStage room="duel" shot={shot} duel={duel} />
    </div>
    <DevRenderPanel arena initialOpen casino={<DuelDevSection />} />
    <aside className="casino-preview-panel">
      <header>
        <span>Kaksintaistelupöytä · esikatselu</span>
        <button type="button" onClick={onClose}>Sulje</button>
      </header>
      <div className="casino-preview-body">
        <div className="casino-preview-row">
          {shots.map(([id, label]) => <button key={id} type="button" aria-pressed={shot === id} onClick={() => setShot(id)}>{label}</button>)}
        </div>
        <div className="casino-preview-row">
          {[1, 2, 3].map(count => <button key={count} type="button" aria-pressed={filled === count} onClick={() => setFilled(count)}>{count} {count === 1 ? 'kortti' : 'korttia'}</button>)}
          <button type="button" aria-pressed={playing} onClick={() => setPlaying(value => !value)}>{playing ? 'Tauko' : 'Toista ottelu'}</button>
        </div>
      </div>
    </aside>
  </div>
}
