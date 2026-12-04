import { useEffect, useMemo, useState } from 'react'
import { assembleCard, type BattleEvent, type RaidRound, type RoundSlot } from '../cards/card'
import { cardStats } from '../cards/equipment.mjs'
import { skillLabelFor } from '../cards/skillEffects'
import { InitiativeDice } from './InitiativeDice'
import { MiniHeroCard } from '../viewer/HeroCard'
import '../viewer/workshop.css'

const bossAttacks: Partial<Record<BattleEvent['kind'], string>> = {
  counter: 'Vastaisku', boss_slam: 'Murskaisku', boss_sweep: 'Raapaisu', frost_breath: 'Jäähenkäys',
  spider_web: 'Seittilaukaus', spider_bite: 'Myrkkypurema', web_rain: 'Seittisade',
  ember_cleave: 'Laavamurska', ember_burn: 'Polttomerkki', ember_nova: 'Tulimyrsky',
  angler_jet: 'Syvyyspaine', angler_lure: 'Lyhtyloukku', angler_wave: 'Hyökyaalto',
  wasp_sting: 'Myrkkypisto', wasp_honey: 'Hunaja-ansa', wasp_swarm: 'Parvi-isku',
}

function replay(slot: RoundSlot, events: BattleEvent[]) {
  const stats = cardStats(slot.draft)
  const log: { id: string; text: string; atMs: number }[] = []
  let hp = slot.startHp
  let shield = stats.startShield
  let ult = slot.startUlt
  const buffs = { attack: 0, crit: 0, defense: 0, loot: 0 }
  let freeze = false
  let stun = false
  let web = 0
  let burn = 0
  let poison = 0
  let taunt = false

  for (const event of events) {
    const ownAction = event.slotId === slot.id
    const hit = event.hits?.find((target) => target.targetId === slot.id)
    const target = hit ?? (event.targetId === slot.id ? event : undefined)
    const ownState = target ?? (ownAction && (event.kind !== 'heal' || !event.targetId) ? event : undefined)
    if (ownState) {
      hp = ownState.slotHp ?? hp
      shield = ownState.shieldAfter ?? shield
      ult = ownState.ultAfter ?? ult
    }
    if (event.kind === 'initiative') {
      log.push({ id: event.id, text: event.ticker ?? `Noppa ${event.roll}`, atMs: event.atMs })
      continue
    }
    if (!ownAction && !target) continue
    if (ownAction && (event.kind === 'charge' || event.kind === 'attack') && event.taunted) taunt = true
    if (event.kind === 'charge' || event.kind === 'reveal') continue

    let text = ''
    if (event.kind === 'buff_ultimate' && hit) {
      buffs.attack += event.buffAtk ?? 0
      buffs.crit += event.buffCrit ?? 0
      buffs.defense += event.buffShield ?? 0
      buffs.loot += event.buffLoot ?? 0
      if (event.cleanse) {
        freeze = stun = false
        web = burn = poison = 0
      }
      text = `${event.ultName ?? 'Ultimate'} · Buffi${hit.damage < 0 ? ` · +${-hit.damage} HP` : ''}`
    } else if (ownAction && (event.kind === 'attack' || event.kind === 'ultimate')) {
      const skill = event.ultName ?? skillLabelFor(event.weapon, stats.element, false, slot.draft.hero?.name, event.shieldBash !== false)
      text = `${skill} · ${event.damage ?? 0} vahinkoa${event.critical ? ' · Kriittinen' : ''}${event.doubleAttack ? ' · Tuplaisku' : ''}`
      web = event.webbedTurns ?? web
    } else if (event.kind === 'heal') {
      text = `${target ? 'Sait parannusta' : 'Paransit liittolaista'} · +${event.healed ?? 0} HP`
    } else if (event.kind === 'card_down') {
      text = 'Hahmosi kaatui'
      hp = 0
      web = burn = poison = 0
      freeze = stun = taunt = false
    } else if (event.kind === 'frozen_skip' || event.kind === 'stun_skip') {
      text = event.kind === 'frozen_skip' ? 'Jäätynyt · Vuoro ohitettu' : 'Tainnutettu · Vuoro ohitettu'
      if (event.kind === 'frozen_skip') freeze = false
      else stun = false
    } else if (event.kind === 'burn_tick' || event.kind === 'poison_tick') {
      burn = event.burningTurns ?? burn
      poison = event.poisonTurns ?? poison
      text = `${event.kind === 'burn_tick' ? 'Palaminen' : 'Myrkky'} · −${event.damage ?? 0} HP`
    } else if (target && bossAttacks[event.kind]) {
      freeze ||= !!event.frozen
      stun ||= !!event.stunned
      if (target.webbed) web = event.webbedTurns ?? Math.max(web, 1)
      if (target.burning) burn = event.burningTurns ?? Math.max(burn, 1)
      if (target.poisoned) poison = event.poisonTurns ?? Math.max(poison, 1)
      if (event.taunted) taunt = false
      text = `${bossAttacks[event.kind]} · ${target.dodged ? 'Väistit' : `−${target.damage ?? 0} HP`}${target.guarded ? ' · Torjuit' : ''}`
    }
    if (text) log.push({ id: event.id, text, atMs: event.atMs })
  }

  return {
    hp, shield, ult, log,
    buffs: [shield > 0 && `Kilpi ${shield}`, buffs.attack > 0 && `Hyökkäys +${buffs.attack}`,
      buffs.crit > 0 && `Kriittinen +${buffs.crit} %`, buffs.defense > 0 && `Suoja +${buffs.defense}`,
      buffs.loot > 0 && `Luutionni +${buffs.loot} %`, taunt && 'Aggro'].filter(Boolean),
    debuffs: [freeze && 'Jäässä', stun && 'Tainnutettu', web > 0 && 'Seitissä', burn > 0 && 'Palaa', poison > 0 && 'Myrkytetty'].filter(Boolean),
  }
}

export function BattleLog({ round, ownSlotId }: { round: RaidRound; ownSlotId: string | null | undefined }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (round.phase !== 'REVEAL_AND_BATTLE') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 180)
    return () => clearInterval(timer)
  }, [round.id, round.phase])
  const elapsed = round.phase === 'REWARD' ? Infinity : now - round.startedAt
  const events = useMemo(() => round.timeline.filter((event) => event.atMs <= elapsed), [round.timeline, elapsed])
  const slot = round.slots.find((entry) => entry.id === ownSlotId)
  const view = slot ? replay(slot, events) : null
  const card = useMemo(() => slot ? assembleCard(slot.draft, slot.condition) : null, [slot])
  const opening = events.find((event) => event.kind === 'initiative')
  const bossHp = events.filter((event) => event.bossHp !== undefined).at(-1)?.bossHp ?? round.bossMaxHp

  return (
    <section className="player-panel battle-log">
      <header className="player-panel-title"><h2>{round.bossName}</h2><strong>{bossHp}/{round.bossMaxHp} HP</strong></header>
      <progress aria-label="Bossin elämä" value={bossHp} max={round.bossMaxHp} />
      {opening && <p className="player-dice"><InitiativeDice event={opening} age={elapsed - opening.atMs} boss={round.bossName} /></p>}
      {view && card && slot ? (
        <>
          <div className="battle-character">
            <div className="battle-card-preview">
              <MiniHeroCard card={card} active={false} disabled onSelect={() => {}} />
            </div>
            <div>
              <h3 style={{ color: card.tint }}>{card.name}</h3>
              <small>{card.tierLabel} · {card.stats.role}</small>
              <p>{view.hp}/{slot.maxHp} HP{card.hasUltimate ? ` · Ultimate ${view.ult} %` : ''}</p>
              <progress aria-label="Hahmosi elämä" value={view.hp} max={slot.maxHp} />
            </div>
          </div>
          <div className="battle-status"><strong>Buffit</strong> <span>{view.buffs.join(' · ') || 'Ei aktiivisia'}</span></div>
          <div className="battle-status" data-negative><strong>Debuffit</strong> <span>{view.debuffs.join(' · ') || 'Ei aktiivisia'}</span></div>
          <h3>Taisteluloki</h3>
          {view.log.length ? <ol className="battle-events">
            {[...view.log].reverse().map(({ id, text, atMs }) => (
              <li key={id}><time>{Math.floor(atMs / 1000)} s</time><span>{text}</span></li>
            ))}
          </ol> : <p>Korttisi on pöydällä. Taistelutapahtumat ilmestyvät tähän.</p>}
        </>
      ) : <p>Lähetä korttisi kierrokselle nähdäksesi oman hahmosi taistelulokin.</p>}
      {round.phase === 'REWARD' && <p className="player-dice">{round.winner === 'party' ? 'Pelaajat voittivat' : `${round.bossName} voitti`}</p>}
    </section>
  )
}
