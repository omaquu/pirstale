import { partyAuras } from '../cards/partyAuras.mjs'
import { useEffect, useId, useMemo, useState } from 'react'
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
  iki_hit: 'Syvyysisku',
  kalma_hit: 'Kalman kynsi',
  kalma_skull_hit: 'Kallopuraisu',
  minotaur_hit: 'Minotauruksen isku',
  kitt_hit: 'KITT-hyökkäys',
  kela_hit: 'Kela-päätös',
  sandworm_hit: 'Hiekkamadon isku',
  gunslinger_hit: 'Länkkärin laukaus',
  lilith_hit: 'Lilithin isku',
  godzilla_hit: 'Godzillan isku',
  muumipappa_hit: 'Muumipapan isku',
  wow_player_hit: 'WoW-pelaajan raivo',
  mimic_hit: 'Mimicin puraisu',
}

const bossMoveLabels: Record<string, string> = {
  gore: 'Sarvipusku', strike: 'Kirvesisku',
  ram_charge: 'Puskuri-isku', drone_smoke: 'Savuverho', turbo_boost: 'Turbo-isku', emp_pulse: 'EMP-pulssi', donut_sweep: 'Donitsipyörähdys',
  burrow_quake: 'Maajäristys', sky_dive: 'Taivassyöksy', rock_spit: 'Kivisylky',
  quick_draw: 'Pikaveto', twin_stun: 'Kaksoislaukaus', stare_down: 'Tuijotus', dual_barrage: 'Rumpalituli',
  blood_petals: 'Veriterälehdet', crimson_chains: 'Veriketjut', blood_tornado: 'Veripyörre', blood_blight: 'Veriruton aalto', claw_slash: 'Kynsiviilto',
  atomic_breath: 'Atomihenkäys', kaiju_stomp: 'Kaiju-tömähdys', building_throw: 'Talonheitto', titan_roar: 'Titaanin karjaisu',
  shotgun_blast: 'Haulikkolaukaus', groke_freeze: 'Mörön hyytö', pipe_smoke: 'Piipunsavu', double_barrel: 'Tuplapiippu',
  keyboard_smash: 'Näppismurska', energy_spill: 'Energiajuomaroiske', mic_rage: 'Mikkiraivo', hot_pocket: 'Hot Pocket -palovamma',
  tongue_lash: 'Kieliruiska', chomp: 'Puraisu', coin_spit: 'Kolikkosylky', reel_storm: 'Kelamyrsky', mirror: 'Heijastus', steal: 'Buffivarkaus',
  skulls: 'Kallokehä', shield: 'Luukilpi', scratch: 'Kynsi-isku', vortex: 'Kalmapyörre',
}

function bossMoveName(event: BattleEvent): string {
  const moveKey =
    event.minotaurMove ?? event.kittMove ?? event.sandwormMove ?? event.gunslingerMove ??
    event.lilithMove ?? event.godzillaMove ?? event.muumipappaMove ?? event.wowPlayerMove ??
    event.mimicMove ?? event.kalmaMove ?? (typeof event.kelaMove === 'string' ? event.kelaMove : undefined)
  if (moveKey && bossMoveLabels[moveKey]) return bossMoveLabels[moveKey]
  return bossAttacks[event.kind] ?? 'Bossin isku'
}

export type PartyLogEntry = {
  id: string
  atMs: number
  tone: 'hero' | 'ult' | 'heal' | 'boss' | 'ko' | 'system'
  icon: string
  actor: string
  text: string
  isOwn: boolean
}

function slotDisplayName(slot: RoundSlot | undefined): string {
  if (!slot) return 'Sankari'
  const player = (slot.draft.player ?? '').trim()
  const hero = (slot.draft.hero?.name ?? '').trim()
  if (player && hero && player.toLowerCase() !== hero.toLowerCase()) return `${player} (${hero})`
  return player || hero || 'Sankari'
}

function shortActorName(slot: RoundSlot | undefined): string {
  if (!slot) return 'Sankari'
  return (slot.draft.player ?? '').trim() || slot.draft.hero?.name || 'Sankari'
}

export function formatPartyBattleEvents(
  round: RaidRound,
  events: BattleEvent[],
  ownSlotId?: string | null,
): PartyLogEntry[] {
  const byId = new Map(round.slots.map((s) => [s.id, s]))
  const statsById = new Map(round.slots.map((s) => [s.id, cardStats(s.draft)]))
  const entries: PartyLogEntry[] = []

  for (const event of events) {
    if (event.kind === 'charge' || event.kind === 'reveal') continue
    if (
      event.kind.endsWith('_move') &&
      event.kind !== 'kalma_block'
    ) continue

    const actorSlot = event.slotId ? byId.get(event.slotId) : undefined
    const targetSlot = event.targetId ? byId.get(event.targetId) : undefined
    const isOwn = Boolean(
      ownSlotId && (
        event.slotId === ownSlotId ||
        event.targetId === ownSlotId ||
        event.hits?.some((h) => h.targetId === ownSlotId)
      ),
    )

    if (event.kind === 'initiative') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'system',
        icon: '🎲',
        actor: 'Aloitus',
        text: event.ticker ?? (event.startingSide === 'boss' ? `${round.bossName} aloittaa (noppa ${event.roll})` : `Ryhmä aloittaa (noppa ${event.roll})`),
        isOwn: false,
      })
      continue
    }

    if (event.kind === 'mimic_reveal') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'boss',
        icon: '👾',
        actor: 'Mimic',
        text: 'Onnenpotti paljastui Mimiciksi!',
        isOwn: false,
      })
      continue
    }

    if (event.kind === 'kalma_block') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'boss',
        icon: '🛡',
        actor: round.bossName,
        text: `Kalma nosti luukilven${event.kalmaShieldHp ? ` (${event.kalmaShieldHp} HP)` : ''}`,
        isOwn: false,
      })
      continue
    }

    if (event.kind === 'mimic_steal') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'boss',
        icon: '😈',
        actor: round.bossName,
        text: event.ticker ?? `Varasti buffeja kohteelta ${shortActorName(targetSlot)}`,
        isOwn,
      })
      continue
    }

    if (event.kind === 'attack' || event.kind === 'ultimate') {
      const stats = actorSlot ? statsById.get(actorSlot.id) : undefined
      const skill = event.ultName ?? skillLabelFor(event.weapon, stats?.element ?? 'void', false, actorSlot?.draft.hero?.name, event.shieldBash !== false)
      const isUlt = event.kind === 'ultimate'
      const text = event.missed
        ? `${skill} → Huti`
        : `${skill} → ${round.bossName}: ${event.damage ?? 0} dmg${event.critical ? ' · KRITTI!' : ''}${event.doubleAttack ? ' · Tupla' : ''}${event.weakHit ? ' · Heikkous' : ''}${event.resisted ? ' · Vastustus' : ''}`
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: isUlt ? 'ult' : 'hero',
        icon: isUlt ? '✨' : '⚔',
        actor: slotDisplayName(actorSlot),
        text,
        isOwn,
      })
      continue
    }

    if (event.kind === 'buff_ultimate') {
      const parts: string[] = []
      if (event.buffAtk) parts.push(`+${event.buffAtk} Hyökk`)
      if (event.buffShield) parts.push(`+${event.buffShield} Kilpi`)
      if (event.buffCrit) parts.push(`+${event.buffCrit}% Kritti`)
      if (event.cleanse) parts.push('Puhdistus')
      const healedAmt = event.hits?.find((h) => h.damage < 0)
      if (healedAmt) parts.push(`+${-healedAmt.damage} HP`)
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'heal',
        icon: '🌟',
        actor: slotDisplayName(actorSlot),
        text: `${event.ultName ?? 'Ultimate'} ryhmälle${parts.length ? ` (${parts.join(', ')})` : ''}`,
        isOwn,
      })
      continue
    }

    if (event.kind === 'heal') {
      const who = targetSlot && targetSlot.id !== actorSlot?.id ? ` → ${shortActorName(targetSlot)}` : ' (itseä)'
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'heal',
        icon: '💚',
        actor: slotDisplayName(actorSlot),
        text: `Paransi${who}: +${event.healed ?? 0} HP`,
        isOwn,
      })
      continue
    }

    if (event.kind === 'card_down') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'ko',
        icon: '💀',
        actor: slotDisplayName(actorSlot ?? targetSlot),
        text: 'Kaatui taistelussa!',
        isOwn,
      })
      continue
    }

    if (event.kind === 'boss_down') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'system',
        icon: '🏆',
        actor: round.bossName,
        text: `${round.bossName} kukistettu!`,
        isOwn: false,
      })
      continue
    }

    if (event.kind === 'frozen_skip' || event.kind === 'stun_skip') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'system',
        icon: event.kind === 'frozen_skip' ? '❄' : '💫',
        actor: slotDisplayName(actorSlot),
        text: event.kind === 'frozen_skip' ? 'Jäässä — vuoro jäi väliin' : 'Tainnutettu — vuoro jäi väliin',
        isOwn,
      })
      continue
    }

    if (event.kind === 'burn_tick' || event.kind === 'poison_tick') {
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: 'boss',
        icon: event.kind === 'burn_tick' ? '🔥' : '☠',
        actor: slotDisplayName(actorSlot ?? targetSlot),
        text: `${event.kind === 'burn_tick' ? 'Palaminen' : 'Myrkky'}: −${event.damage ?? 0} HP`,
        isOwn,
      })
      continue
    }

    if (event.kind === 'jackpot_spin' || event.kind === 'jackpot_result' || event.kind === 'jackpot_miss') {
      if (event.kind === 'jackpot_spin') continue
      entries.push({
        id: event.id,
        atMs: event.atMs,
        tone: event.kind === 'jackpot_miss' ? 'system' : 'ult',
        icon: '🎰',
        actor: slotDisplayName(actorSlot),
        text: event.ticker ?? (event.kind === 'jackpot_miss' ? 'Ei osumaa' : `Onnenpotti osui!`),
        isOwn,
      })
      continue
    }

    if (bossAttacks[event.kind]) {
      const move = bossMoveName(event)
      if (event.hits && event.hits.length > 1) {
        const total = event.hits.reduce((sum, h) => sum + Math.max(0, h.damage ?? 0), 0)
        const names = event.hits.slice(0, 3).map((h) => shortActorName(byId.get(h.targetId))).join(', ')
        const more = event.hits.length > 3 ? ` +${event.hits.length - 3}` : ''
        entries.push({
          id: event.id,
          atMs: event.atMs,
          tone: 'boss',
          icon: '💥',
          actor: round.bossName,
          text: `${move} → ${names}${more} (yht. ${total} dmg)`,
          isOwn,
        })
      } else {
        const hit = event.hits?.[0]
        const victim = byId.get(hit?.targetId ?? event.targetId ?? '')
        const dmg = hit?.damage ?? event.damage ?? 0
        const dodged = hit?.dodged ?? event.dodged
        const guarded = hit?.guarded ?? event.guarded
        entries.push({
          id: event.id,
          atMs: event.atMs,
          tone: 'boss',
          icon: '💥',
          actor: round.bossName,
          text: `${move} → ${shortActorName(victim)}: ${dodged ? 'Väisti!' : `−${dmg} HP`}${guarded ? ' · Torjui' : ''}`,
          isOwn,
        })
      }
    }
  }

  return entries
}

const effects = {
  partyShield: ['🛡', 'Aamunkudoksen suoja-aura', 'Lisää kaikkien osallistujien suojaa koko raidin ajaksi.'],
  partyLoot: ['✦', 'Yöbrokadin saalisaura', 'Kasvattaa koko ryhmän voittokultaa ja jokaisen saaman pakan mahdollisuutta antaa toinen samanlainen pakka.'],
  shield: ['🛡', 'Kilpi', 'Suojaa saapuvalta vahingolta.'],
  attack: ['⚔', 'Hyökkäys', 'Iskut tekevät enemmän vahinkoa.'],
  critical: ['✦', 'Kriittinen', 'Kriittisen iskun mahdollisuus kasvaa.'],
  defense: ['⬟', 'Suoja', 'Vähentää osumista saatavaa vahinkoa.'],
  loot: ['♦', 'Luutionni', 'Parantaa mahdollisuutta saada saalista.'],
  taunt: ['◎', 'Aggro', 'Pomon huomio on tässä hahmossa.'],
  freeze: ['❄', 'Jäässä', 'Seuraava vuoro jää väliin.'],
  stun: ['✷', 'Tainnutettu', 'Seuraava vuoro jää väliin.'],
  web: ['🕸', 'Seitissä', 'Seitti hidastaa hahmoa.'],
  burn: ['🔥', 'Palaa', 'Palaminen tekee vahinkoa vuoron alussa.'],
  poison: ['☠', 'Myrkytetty', 'Myrkky tekee vahinkoa vuoron alussa.'],
} as const

type Effect = { kind: keyof typeof effects; value?: string }

function EffectRow({ label, statuses, negative = false }: { label: string; statuses: Effect[]; negative?: boolean }) {
  const id = useId()
  return <div className="battle-status" data-negative={negative || undefined}>
    <strong>{label}</strong>
    {!statuses.length && <span>Ei aktiivisia</span>}
    {statuses.map(({ kind, value }) => {
      const [icon, name, description] = effects[kind]
      const tooltip = `${id}-${kind}`
      return <span className="battle-effect" key={kind}>
        <button type="button" className="battle-effect-icon" aria-label={value ? name + ' ' + value : name} aria-describedby={tooltip}>{icon}</button>
        <span className="battle-effect-tooltip" role="tooltip" id={tooltip}>
          <strong>{name}{value ? ` · ${value}` : ''}</strong> {description}
        </span>
      </span>
    })}
  </div>
}

function replay(slot: RoundSlot, events: BattleEvent[], auras: ReturnType<typeof partyAuras>) {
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
      text = event.missed ? `${skill} · Huti`
        : `${skill} · ${event.damage ?? 0} vahinkoa${event.critical ? ' · Kriittinen' : ''}${event.doubleAttack ? ' · Tuplaisku' : ''}`
      web = event.webbedTurns ?? web
    } else if (event.kind === 'heal') {
      text = `${target ? 'Sait parannusta' : 'Paransit liittolaista'} · +${event.healed ?? 0} HP`
    } else if (event.kind === 'card_down') {
      text = 'Hahmosi kaatui'
      hp = 0
      shield = 0
      buffs.attack = buffs.crit = buffs.defense = buffs.loot = 0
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
      text = `${bossMoveName(event)} · ${target.dodged ? 'Väistit' : `−${target.damage ?? 0} HP`}${target.guarded ? ' · Torjuit' : ''}`
    }
    if (text) log.push({ id: event.id, text, atMs: event.atMs })
  }

  const activeBuffs: Effect[] = []
  if (auras.shield > 0) activeBuffs.push({ kind: 'partyShield', value: `+${auras.shield}` })
  if (auras.lootQuantity > 0) activeBuffs.push({ kind: 'partyLoot', value: `+${auras.lootQuantity} %` })
  if (shield > 0) activeBuffs.push({ kind: 'shield', value: String(shield) })
  if (buffs.attack > 0) activeBuffs.push({ kind: 'attack', value: `+${buffs.attack}` })
  if (buffs.crit > 0) activeBuffs.push({ kind: 'critical', value: `+${buffs.crit} %` })
  if (buffs.defense > 0) activeBuffs.push({ kind: 'defense', value: `+${buffs.defense}` })
  if (buffs.loot > 0) activeBuffs.push({ kind: 'loot', value: `+${buffs.loot} %` })
  if (taunt) activeBuffs.push({ kind: 'taunt' })
  const debuffs: Effect[] = []
  if (freeze) debuffs.push({ kind: 'freeze' })
  if (stun) debuffs.push({ kind: 'stun' })
  if (web > 0) debuffs.push({ kind: 'web' })
  if (burn > 0) debuffs.push({ kind: 'burn' })
  if (poison > 0) debuffs.push({ kind: 'poison' })
  return { hp, ult, log, buffs: activeBuffs, debuffs }
}

/** Compact live battle feed pinned to the top-left corner of the battle arena viewport. */
export function ArenaBattleFeed({ round, ownSlotId }: { round: RaidRound; ownSlotId?: string | null }) {
  const [collapsed, setCollapsed] = useState(false)
  const [onlyOwn, setOnlyOwn] = useState(false)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (round.phase !== 'REVEAL_AND_BATTLE') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [round.id, round.phase])

  const elapsed = round.phase === 'REWARD' ? Infinity : now - round.startedAt
  const visibleEvents = useMemo(
    () => (round.phase === 'PLAY_CARD' ? [] : round.timeline.filter((e) => e.atMs <= elapsed)),
    [round.phase, round.timeline, elapsed],
  )
  const allEntries = useMemo(
    () => formatPartyBattleEvents(round, visibleEvents, ownSlotId),
    [round, visibleEvents, ownSlotId],
  )
  const shown = useMemo(
    () => (onlyOwn ? allEntries.filter((e) => e.isOwn) : allEntries).slice(-32).reverse(),
    [allEntries, onlyOwn],
  )

  return (
    <aside className="arena-live-log" data-collapsed={collapsed ? '1' : undefined} aria-label="Taisteluloki">
      <header className="arena-live-log-head">
        <strong>⚔ Taisteluloki</strong>
        <div className="arena-live-log-controls">
          {!collapsed && ownSlotId && round.phase !== 'PLAY_CARD' && (
            <button
              type="button"
              className="arena-live-log-pill"
              aria-pressed={onlyOwn}
              onClick={() => setOnlyOwn((v) => !v)}
            >
              {onlyOwn ? 'Oma' : 'Kaikki'}
            </button>
          )}
          <button
            type="button"
            className="arena-live-log-pill"
            aria-label={collapsed ? 'Laajenna taisteluloki' : 'Pienennä taisteluloki'}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? `+ (${round.phase === 'PLAY_CARD' ? round.slots.length : allEntries.length})` : '−'}
          </button>
        </div>
      </header>
      {!collapsed && (
        <div className="arena-live-log-body">
          {round.phase === 'PLAY_CARD' ? (
            round.slots.length > 0 ? (
              <ol className="arena-live-log-list">
                {[...round.slots].reverse().map((s) => (
                  <li key={s.id} data-tone="hero" data-own={s.id === ownSlotId ? '1' : undefined}>
                    <span className="arena-live-log-icon" aria-hidden="true">🎴</span>
                    <span className="arena-live-log-line">
                      <b>{slotDisplayName(s)}</b> liittyi pöytään
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="arena-live-log-empty">Odotetaan kortteja pöytään…</p>
            )
          ) : shown.length > 0 ? (
            <ol className="arena-live-log-list">
              {shown.map((entry) => (
                <li key={entry.id} data-tone={entry.tone} data-own={entry.isOwn ? '1' : undefined}>
                  <time>{Math.floor(entry.atMs / 1000)}s</time>
                  <span className="arena-live-log-icon" aria-hidden="true">{entry.icon}</span>
                  <span className="arena-live-log-line">
                    <b>{entry.actor}</b> {entry.text}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="arena-live-log-empty">Taistelu alkaa…</p>
          )}
        </div>
      )}
    </aside>
  )
}

export function BattleLog({ round, ownSlotId }: { round: RaidRound; ownSlotId: string | null | undefined }) {
  const [now, setNow] = useState(Date.now)
  const [scope, setScope] = useState<'party' | 'own'>('party')
  useEffect(() => {
    if (round.phase !== 'REVEAL_AND_BATTLE') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 180)
    return () => clearInterval(timer)
  }, [round.id, round.phase])
  const elapsed = round.phase === 'REWARD' ? Infinity : now - round.startedAt
  const events = useMemo(() => round.timeline.filter((event) => event.atMs <= elapsed), [round.timeline, elapsed])
  const partyEntries = useMemo(() => formatPartyBattleEvents(round, events, ownSlotId), [round, events, ownSlotId])
  const slot = round.slots.find((entry) => entry.id === ownSlotId)
  const auras = useMemo(() => partyAuras(round.slots), [round.slots])
  const view = slot ? replay(slot, events, auras) : null
  const hp = view?.hp
  const ult = view?.ult
  const card = useMemo(() => {
    if (!slot) return null
    const print = assembleCard(slot.draft, slot.condition)
    return { ...print, condition: { ...print.condition, hp: hp ?? print.condition.hp, maximum: slot.maxHp, ult: ult ?? print.condition.ult } }
  }, [slot, hp, ult])
  const opening = events.find((event) => event.kind === 'initiative')
  const bossHp = events.filter((event) => event.bossHp !== undefined).at(-1)?.bossHp ?? round.bossMaxHp

  return (
    <section className="player-panel battle-log">
      <header className="player-panel-title"><h2>{round.bossName}</h2><strong>{bossHp}/{round.bossMaxHp} HP</strong></header>
      <progress aria-label="Bossin elämä" value={bossHp} max={round.bossMaxHp} />
      {opening && <p className="player-dice"><InitiativeDice event={opening} age={elapsed - opening.atMs} boss={round.bossName} /></p>}
      {view && card && slot && (
        <>
          <div className="battle-character">
            <div className="battle-card-preview">
              <MiniHeroCard card={card} active={false} disabled />
            </div>
            <div>
              <h3 style={{ color: card.tint }}>{card.name}</h3>
              <small>{card.tierLabel} · {card.stats.role}</small>
              <p>{view.hp}/{slot.maxHp} HP{card.hasUltimate ? ` · Ultimate ${view.ult} %` : ''}</p>
              <progress aria-label="Hahmosi elämä" value={view.hp} max={slot.maxHp} />
            </div>
          </div>
          <EffectRow label="Buffit" statuses={view.buffs} />
          <EffectRow label="Debuffit" statuses={view.debuffs} negative />
        </>
      )}
      <div className="battle-log-head-row">
        <h3>Taisteluloki</h3>
        {view && (
          <div className="vault-filter-bar" role="group" aria-label="Taistelulokin näkymä">
            <button type="button" aria-pressed={scope === 'party'} onClick={() => setScope('party')}>Koko ryhmä ({partyEntries.length})</button>
            <button type="button" aria-pressed={scope === 'own'} onClick={() => setScope('own')}>Oma hahmo ({view.log.length})</button>
          </div>
        )}
      </div>
      {scope === 'own' && view ? (
        view.log.length ? <ol className="battle-events">
          {[...view.log].reverse().map(({ id, text, atMs }) => (
            <li key={id}><time>{Math.floor(atMs / 1000)} s</time><span>{text}</span></li>
          ))}
        </ol> : <p>Korttisi on pöydällä. Taistelutapahtumat ilmestyvät tähän.</p>
      ) : partyEntries.length ? (
        <ol className="battle-events">
          {[...partyEntries].reverse().map((entry) => (
            <li key={entry.id} data-own={entry.isOwn ? '1' : undefined}>
              <time>{Math.floor(entry.atMs / 1000)} s</time>
              <span>{entry.icon} <strong>{entry.actor}</strong> {entry.text}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p>{slot ? 'Korttisi on pöydällä. Taistelutapahtumat ilmestyvät tähän.' : 'Taistelutapahtumat ilmestyvät tähän, kun kierros alkaa.'}</p>
      )}
      {round.phase === 'REWARD' && <p className="player-dice">{round.winner === 'party' ? 'Pelaajat voittivat' : `${round.bossName} voitti`}</p>}
    </section>
  )
}
