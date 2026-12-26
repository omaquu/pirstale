import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { packArt } from '../cards/artUrls'
import { assembleCard, type BattleEvent, type BattleQueuedAction, type Card, type PracticeTable, type RaidRound, type RoundSlot } from '../cards/card'
import {
  cardStats,
  GOLD_REPAIR_PER_USE,
  GOLD_SHOP_PER_USE,
  maxUsesForTier,
  readDraft,
  starterDraft,
} from '../cards/equipment.mjs'
import { availableHeroPacks, findHeroPack, heroPacks } from '../cards/heroPacks.mjs'
import { releasedPack } from '../cards/packRelease.mjs'
import { partyAuras } from '../cards/partyAuras.mjs'
import { podiumStartsAt } from '../cards/raidResults.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { skillLabelFor } from '../cards/skillEffects'
import { isTwitchExtension } from '../cards/twitch'
import { HeroCard, MiniHeroCard } from '../viewer/HeroCard'
import { PackOpeningModal, type PackModalData } from '../viewer/PackOpeningModal'
import { awardedHeroCards, awardedItems } from '../viewer/PackRewardCards'
import { BossCard25D } from '../overlay/RaidOverlayHud'
import { favoriteLimit, loadCollection, persist, type Save } from '../viewer/playerProfile'
import { playerSession } from './account'
import { formatPartyBattleEvents } from './BattleLog'
import { DraggablePanelV2 } from './DraggablePanelV2'
import { PirstaleCoinIcon } from './PirstaleCoinIcon'
import { PlayerChatBox } from './PlayerChatBox'
import { boosterPacks, equipmentPack, findShopPack, packContents } from './trading.mjs'
import { updateUiSettings, useUiSettings } from './uiSettings'

const basePath = import.meta.env.BASE_URL
const CombatReportModal = lazy(() => import('../overlay/CombatReportModal').then((mod) => ({ default: mod.CombatReportModal })))
const LootChestVisual = lazy(() => import('../overlay/drop/LootChestVisual').then((mod) => ({ default: mod.LootChestVisual })))

type OwnedPackEntry = {
  key: string
  packId: string
  artId: string
  name: string
  subtitle: string
  kind: 'booster' | 'hero'
  count: number
  color?: string
}

type ChestLootEntry = {
  kind: 'coin' | 'usvavala' | 'weapons' | 'equipment'
  cents?: number
  label: string
}

type LiveDropInfo = {
  id: string
  phase: string
  endsAt: number
  entries?: number
  packKind?: 'usvavala' | 'weapons' | 'equipment'
  packLabel?: string
  topRolls?: { name: string; roll: number }[]
}

const ELEMENT_META: Record<string, { icon: string; label: string; color: string }> = {
  shadow: { icon: '🌑', label: 'Varjo', color: '#b578ff' },
  ice: { icon: '❄', label: 'Jää', color: '#7bd8ff' },
  water: { icon: '💧', label: 'Vesi', color: '#44c8ff' },
  gold: { icon: '✨', label: 'Pyhä', color: '#f5cb79' },
  fire: { icon: '🔥', label: 'Tuli', color: '#ff8a5b' },
  lightning: { icon: '⚡', label: 'Salama', color: '#e2f068' },
}

const STATUS_EFFECT_INFO = {
  partyShield: ['🛡', 'Suoja-aura', 'Lisää kaikkien osallistujien suojaa koko raidin ajaksi.', false],
  partyLoot: ['✦', 'Saalisaura', 'Kasvattaa ryhmän voittokultaa ja lisäpakkamahdollisuutta.', false],
  shield: ['🛡', 'Kilpi', 'Imee saapuvaa vahinkoa ennen HP:n menetystä.', false],
  attack: ['⚔', 'Hyökkäysbuffi', 'Lisää iskujen tekemää vahinkoa.', false],
  critical: ['✦', 'Krittibuffi', 'Nostaa kriittisen iskun mahdollisuutta.', false],
  defense: ['⬟', 'Suojabuffi', 'Vähentää bossin osumista saatavaa vahinkoa.', false],
  loot: ['♦', 'Luuttionni', 'Parantaa mahdollisuutta saada parempaa saalista.', false],
  taunt: ['◎', 'Aggro', 'Bossi keskittää hyökkäyksensä tähän hahmoon.', false],
  freeze: ['❄', 'Jäässä', 'Seuraava vuoro jää väliin.', true],
  stun: ['✷', 'Tainnutettu', 'Seuraava vuoro jää väliin.', true],
  web: ['🕸', 'Seitissä', 'Heikentää iskujen vahinkoa (-40%).', true],
  burn: ['🔥', 'Palaa', 'Tekee palovahinkoa vuoron alussa.', true],
  poison: ['☠', 'Myrkytetty', 'Tekee myrkkyvahinkoa vuoron alussa.', true],
  blind: ['🌫', 'Sokeutettu', 'Osa hyökkäyksistä voi mennä ohi.', true],
  fear: ['👁', 'Kauhu', 'Heikentää hyökkäysvahinkoa.', true],
  emp: ['⚡', 'EMP-heikennys', 'Heikentää hyökkäysvahinkoa (-15%).', true],
  link: ['⛓', 'Verikahleet', 'Jakaa 50% saadusta vahingosta linkitetyn parin kanssa.', true],
  critDown: ['🩸', 'Verenvuoto', 'Puolittaa kriittisen iskun mahdollisuuden.', true],
  paperwork: ['📄', 'Hakemusrumba', 'Seuraavan vuoron vahinko −30%.', true],
} as const

type StatusEffectKind = keyof typeof STATUS_EFFECT_INFO
type StatusBadge = { kind: StatusEffectKind; value?: string; negative: boolean }

type SlotLiveView = {
  hp: number
  ult: number
  shield: number
  statuses: StatusBadge[]
}

const BOSS_HIT_KINDS = new Set([
  'counter', 'boss_slam', 'boss_sweep', 'frost_breath', 'spider_web', 'spider_bite', 'web_rain',
  'ember_cleave', 'ember_burn', 'ember_nova', 'angler_jet', 'angler_lure', 'angler_wave',
  'wasp_sting', 'wasp_honey', 'wasp_swarm', 'iki_hit', 'kalma_hit', 'kalma_skull_hit',
  'minotaur_hit', 'kitt_hit', 'kela_hit', 'sandworm_hit', 'gunslinger_hit', 'lilith_hit',
  'godzilla_hit', 'muumipappa_hit', 'wow_player_hit', 'mimic_hit',
])

function liveBattleSnapshot(round: RaidRound, elapsed: number) {
  const auras = partyAuras(round.slots)
  const states = new Map<string, {
    hp: number
    ult: number
    shield: number
    buffAtk: number
    buffCrit: number
    buffDef: number
    buffLoot: number
    taunt: boolean
    freeze: boolean
    stun: number
    web: number
    burn: number
    poison: number
    blind: number
    fear: number
    emp: boolean
    link: boolean
    critDown: number
    paperwork: boolean
  }>()

  for (const s of round.slots) {
    const st = cardStats(s.draft)
    states.set(s.id, {
      hp: s.startHp,
      ult: s.startUlt,
      shield: st.startShield,
      buffAtk: 0,
      buffCrit: 0,
      buffDef: 0,
      buffLoot: 0,
      taunt: false,
      freeze: false,
      stun: 0,
      web: 0,
      burn: 0,
      poison: 0,
      blind: 0,
      fear: 0,
      emp: false,
      link: false,
      critDown: 0,
      paperwork: false,
    })
  }

  let activeActorId: string | null = null
  let nextActorId: string | null = null
  let bossHp = round.bossMaxHp

  const applyDebuffsFromEvent = (
    target: NonNullable<ReturnType<typeof states.get>>,
    ev: RaidRound['timeline'][number],
    hit?: NonNullable<RaidRound['timeline'][number]['hits']>[number],
  ) => {
    if (ev.frozen) target.freeze = true
    if (ev.stunned) target.stun = Math.max(target.stun, ev.stunTurns ?? 1)
    if (hit?.webbed || ev.webbed) target.web = ev.webbedTurns ?? Math.max(target.web, 2)
    if (hit?.burning || ev.burning) target.burn = ev.burningTurns ?? Math.max(target.burn, 2)
    if (hit?.poisoned || ev.poisoned) target.poison = ev.poisonTurns ?? Math.max(target.poison, 2)
    if (ev.blinded) target.blind = Math.max(target.blind, 2)
    if (ev.feared) target.fear = Math.max(target.fear, 3)
    if (ev.empWeakened) target.emp = true
    if (ev.linked) target.link = true
    if (ev.critReduced) target.critDown = Math.max(target.critDown, 2)
    if (ev.paperwork) target.paperwork = true
    if (ev.taunted) target.taunt = false
  }

  for (const ev of round.timeline) {
    if (ev.atMs > elapsed) {
      if (!nextActorId && ev.kind === 'charge' && ev.slotId) {
        const st = states.get(ev.slotId)
        if (!st || st.hp > 0) nextActorId = ev.slotId
      }
      continue
    }
    if (ev.bossHp !== undefined) bossHp = ev.bossHp
    if (ev.slotId && (ev.kind === 'charge' || ev.kind === 'attack' || ev.kind === 'ultimate' || ev.kind === 'buff_ultimate' || ev.kind === 'heal')) {
      activeActorId = ev.slotId
    }

    // Party-wide debuffs emitted on boss move events
    if (ev.kind === 'kitt_move' && ev.kittMove === 'emp_pulse') {
      for (const st of states.values()) if (st.hp > 0) st.emp = true
    } else if (ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'energy_spill') {
      for (const st of states.values()) if (st.hp > 0) st.emp = true
    }

    const actor = ev.slotId ? states.get(ev.slotId) : undefined
    if (actor) {
      if (ev.slotHp !== undefined && (ev.kind !== 'heal' || !ev.targetId || ev.targetId === ev.slotId)) actor.hp = ev.slotHp
      if (ev.shieldAfter !== undefined && (ev.kind !== 'heal' || !ev.targetId || ev.targetId === ev.slotId)) actor.shield = ev.shieldAfter
      if (ev.ultAfter !== undefined) actor.ult = ev.ultAfter
      if ((ev.kind === 'charge' || ev.kind === 'attack') && ev.taunted) actor.taunt = true
      if (ev.kind === 'attack' || ev.kind === 'ultimate') {
        if (ev.webbedTurns !== undefined) actor.web = ev.webbedTurns
        if (ev.paperwork) actor.paperwork = false
        if (ev.empWeakened) actor.emp = false
        if (ev.blindMiss || actor.blind > 0) actor.blind = Math.max(0, actor.blind - 1)
        if (actor.fear > 0) actor.fear = Math.max(0, actor.fear - 1)
        if (actor.critDown > 0) actor.critDown = Math.max(0, actor.critDown - 1)
      }
      if (ev.kind === 'frozen_skip') actor.freeze = false
      if (ev.kind === 'stun_skip') {
        if (ev.blinded) actor.blind = Math.max(0, ev.stunTurnsLeft ?? actor.blind - 1)
        else actor.stun = Math.max(0, ev.stunTurnsLeft ?? actor.stun - 1)
      }
      if (ev.kind === 'burn_tick') actor.burn = ev.burningTurns ?? Math.max(0, actor.burn - 1)
      if (ev.kind === 'poison_tick') actor.poison = ev.poisonTurns ?? Math.max(0, actor.poison - 1)
      if (ev.kind === 'card_down') {
        actor.hp = 0
        actor.shield = 0
        actor.buffAtk = actor.buffCrit = actor.buffDef = actor.buffLoot = 0
        actor.taunt = actor.freeze = actor.emp = actor.link = actor.paperwork = false
        actor.stun = actor.web = actor.burn = actor.poison = actor.blind = actor.fear = actor.critDown = 0
      }
    }

    if (ev.targetId) {
      const target = states.get(ev.targetId)
      if (target) {
        if (ev.slotHp !== undefined) target.hp = ev.slotHp
        if (ev.shieldAfter !== undefined) target.shield = ev.shieldAfter
        if (ev.kind === 'card_down') {
          target.hp = 0
          target.shield = 0
          target.buffAtk = target.buffCrit = target.buffDef = target.buffLoot = 0
          target.taunt = target.freeze = target.emp = target.link = target.paperwork = false
          target.stun = target.web = target.burn = target.poison = target.blind = target.fear = target.critDown = 0
        }
        if (BOSS_HIT_KINDS.has(ev.kind) && target.hp > 0) {
          applyDebuffsFromEvent(target, ev)
        }
      }
    }

    if (ev.hits) {
      for (const h of ev.hits) {
        const t = states.get(h.targetId)
        if (!t) continue
        if (h.slotHp !== undefined) t.hp = h.slotHp
        if (h.shieldAfter !== undefined) t.shield = h.shieldAfter
        if (h.ultAfter !== undefined) t.ult = h.ultAfter
        if (ev.kind === 'buff_ultimate') {
          t.buffAtk += ev.buffAtk ?? 0
          t.buffCrit += ev.buffCrit ?? 0
          t.buffDef += ev.buffShield ?? 0
          t.buffLoot += ev.buffLoot ?? 0
          if (ev.cleanse) {
            t.freeze = t.emp = t.link = t.paperwork = false
            t.stun = t.web = t.burn = t.poison = t.blind = t.fear = t.critDown = 0
          }
        } else if (BOSS_HIT_KINDS.has(ev.kind) && t.hp > 0) {
          applyDebuffsFromEvent(t, ev, h)
        }
      }
    }
  }

  const slotViews = new Map<string, SlotLiveView>()
  for (const [id, st] of states) {
    const statuses: StatusBadge[] = []
    if (st.hp > 0) {
      if (auras.shield > 0) statuses.push({ kind: 'partyShield', value: `+${auras.shield}`, negative: false })
      if (auras.lootQuantity > 0) statuses.push({ kind: 'partyLoot', value: `+${auras.lootQuantity}%`, negative: false })
      if (st.shield > 0) statuses.push({ kind: 'shield', value: String(st.shield), negative: false })
      if (st.buffAtk > 0) statuses.push({ kind: 'attack', value: `+${st.buffAtk}`, negative: false })
      if (st.buffCrit > 0) statuses.push({ kind: 'critical', value: `+${st.buffCrit}%`, negative: false })
      if (st.buffDef > 0) statuses.push({ kind: 'defense', value: `+${st.buffDef}`, negative: false })
      if (st.buffLoot > 0) statuses.push({ kind: 'loot', value: `+${st.buffLoot}%`, negative: false })
      if (st.taunt) statuses.push({ kind: 'taunt', negative: false })
      if (st.freeze) statuses.push({ kind: 'freeze', negative: true })
      if (st.stun > 0) statuses.push({ kind: 'stun', value: st.stun > 1 ? `${st.stun}v` : undefined, negative: true })
      if (st.web > 0) statuses.push({ kind: 'web', value: `${st.web}v`, negative: true })
      if (st.burn > 0) statuses.push({ kind: 'burn', value: `${st.burn}v`, negative: true })
      if (st.poison > 0) statuses.push({ kind: 'poison', value: `${st.poison}v`, negative: true })
      if (st.blind > 0) statuses.push({ kind: 'blind', negative: true })
      if (st.fear > 0) statuses.push({ kind: 'fear', negative: true })
      if (st.emp) statuses.push({ kind: 'emp', value: '−15%', negative: true })
      if (st.link) statuses.push({ kind: 'link', negative: true })
      if (st.critDown > 0) statuses.push({ kind: 'critDown', value: '−50%', negative: true })
      if (st.paperwork) statuses.push({ kind: 'paperwork', value: '−30%', negative: true })
    }
    slotViews.set(id, { hp: st.hp, ult: st.ult, shield: st.shield, statuses })
  }

  return { slotViews, activeActorId, nextActorId, bossHp }
}

type OwnCardFxKind =
  | 'hit'
  | 'burn'
  | 'poison'
  | 'freeze'
  | 'web'
  | 'stun'
  | 'debuff'
  | 'dodge'
  | 'shield'
  | 'heal'
  | 'buff'
  | 'attack'
  | 'crit'
  | 'ultimate'
  | 'charge'
  | 'ko'

type OwnCardFxBurst = {
  key: string
  kind: OwnCardFxKind
  element: string
  atMs: number
}

type OwnCardFxPopup = {
  id: string
  label: string
  tone: 'hit' | 'crit' | 'ult' | 'attack' | 'heal' | 'buff' | 'shield' | 'dodge' | 'debuff' | 'ko'
}

function classifyBossHitFx(ev: BattleEvent, hit?: NonNullable<BattleEvent['hits']>[number]): OwnCardFxKind {
  if (hit?.dodged || ev.dodged) return 'dodge'
  const dmg = hit?.damage ?? ev.damage ?? 0
  if (dmg <= 0 && (hit?.guarded || ev.guarded || (ev.shieldBlocked ?? 0) > 0)) return 'shield'
  if (ev.frozen || ev.kind === 'frost_breath' || ev.muumipappaMove === 'groke_freeze') return 'freeze'
  if (hit?.webbed || ev.webbed || ev.kind === 'spider_web' || ev.kind === 'web_rain') return 'web'
  if (hit?.burning || ev.burning || ev.kind === 'ember_burn' || ev.kind === 'ember_nova' || ev.kind === 'ember_cleave') return 'burn'
  if (hit?.poisoned || ev.poisoned || ev.kind === 'spider_bite' || ev.kind === 'wasp_sting' || ev.kind === 'wasp_swarm') return 'poison'
  if (ev.stunned || ev.empWeakened || ev.blinded || ev.feared || ev.linked || ev.paperwork) return 'stun'
  return 'hit'
}

function extractOwnCardFx(
  events: BattleEvent[],
  ownSlotId: string | undefined,
  elapsed: number,
  element: string,
): { burst: OwnCardFxBurst | null; popups: OwnCardFxPopup[] } {
  if (!ownSlotId || !events.length) return { burst: null, popups: [] }
  let burst: OwnCardFxBurst | null = null
  const popups: OwnCardFxPopup[] = []
  const BURST_WINDOW_MS = 1450
  const POPUP_WINDOW_MS = 1650

  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]
    const age = elapsed - ev.atMs
    if (age < 0) continue
    if (age > POPUP_WINDOW_MS) break

    const hit = ev.hits?.find((h) => h.targetId === ownSlotId)
    const isActor = ev.slotId === ownSlotId
    const isTarget = ev.targetId === ownSlotId || Boolean(hit)
    const partyEmp = (ev.kind === 'kitt_move' && ev.kittMove === 'emp_pulse')
      || (ev.kind === 'wow_player_move' && ev.wowPlayerMove === 'energy_spill')
    if (!isActor && !isTarget && !partyEmp) continue

    let fxKind: OwnCardFxKind | null = null
    let popup: OwnCardFxPopup | null = null

    if (partyEmp) {
      fxKind = 'stun'
      popup = { id: `${ev.id}-emp`, label: '⚡ EMP −15%', tone: 'debuff' }
    } else if (ev.kind === 'card_down' && (isActor || isTarget)) {
      fxKind = 'ko'
      popup = { id: `${ev.id}-ko`, label: '💀 KAATUI', tone: 'ko' }
    } else if (ev.kind === 'charge' && isActor) {
      fxKind = 'charge'
      if (ev.taunted) popup = { id: `${ev.id}-taunt`, label: '◎ AGGRO', tone: 'buff' }
    } else if ((ev.kind === 'attack' || ev.kind === 'ultimate') && isActor) {
      const isUlt = ev.kind === 'ultimate'
      if (ev.missed) {
        fxKind = 'debuff'
        popup = { id: `${ev.id}-miss`, label: 'HUTI', tone: 'debuff' }
      } else {
        fxKind = isUlt ? 'ultimate' : ev.critical ? 'crit' : 'attack'
        const dmg = ev.damage ?? 0
        const tag = isUlt
          ? `✨ ${ev.ultName ? `${ev.ultName} · ` : ''}${dmg}`
          : `⚔ ${dmg}${ev.critical ? ' KRITTI!' : ''}${ev.doubleAttack ? ' ×2' : ''}`
        popup = { id: `${ev.id}-atk`, label: tag, tone: isUlt ? 'ult' : ev.critical ? 'crit' : 'attack' }
      }
    } else if (ev.kind === 'buff_ultimate' && (isActor || isTarget)) {
      const healedAmt = hit && hit.damage < 0 ? -hit.damage : 0
      fxKind = healedAmt > 0 ? 'heal' : ev.buffShield ? 'shield' : 'buff'
      const bits: string[] = []
      if (healedAmt > 0) bits.push(`+${healedAmt} HP`)
      if (ev.buffAtk) bits.push(`+${ev.buffAtk} HYÖKK`)
      if (ev.buffShield) bits.push(`+${ev.buffShield} KILPI`)
      if (ev.buffCrit) bits.push(`+${ev.buffCrit}% KRITTI`)
      if (ev.cleanse) bits.push('PUHDISTUS')
      popup = {
        id: `${ev.id}-buff`,
        label: bits.length ? `🌟 ${bits.slice(0, 2).join(' · ')}` : `🌟 ${ev.ultName ?? 'BUFFI'}`,
        tone: healedAmt > 0 ? 'heal' : ev.buffShield ? 'shield' : 'buff',
      }
    } else if (ev.kind === 'heal' && (isTarget || (isActor && !ev.targetId))) {
      fxKind = 'heal'
      popup = { id: `${ev.id}-heal`, label: `💚 +${ev.healed ?? 0} HP`, tone: 'heal' }
    } else if (ev.kind === 'burn_tick' && (isActor || isTarget)) {
      fxKind = 'burn'
      popup = { id: `${ev.id}-burn`, label: `🔥 −${ev.damage ?? 0} HP`, tone: 'hit' }
    } else if (ev.kind === 'poison_tick' && (isActor || isTarget)) {
      fxKind = 'poison'
      popup = { id: `${ev.id}-psn`, label: `☠ −${ev.damage ?? 0} HP`, tone: 'hit' }
    } else if (ev.kind === 'frozen_skip' && isActor) {
      fxKind = 'freeze'
      popup = { id: `${ev.id}-frz`, label: '❄ JÄÄSSÄ', tone: 'debuff' }
    } else if (ev.kind === 'stun_skip' && isActor) {
      fxKind = 'stun'
      popup = { id: `${ev.id}-stn`, label: ev.blinded ? '🌫 SOKEUTETTU' : '💫 TAINNUTETTU', tone: 'debuff' }
    } else if (ev.kind === 'mimic_steal' && isTarget) {
      fxKind = 'debuff'
      popup = { id: `${ev.id}-stl`, label: '😈 BUFFI VARASTETTU', tone: 'debuff' }
    } else if (BOSS_HIT_KINDS.has(ev.kind) && isTarget) {
      fxKind = classifyBossHitFx(ev, hit)
      const dmg = hit?.damage ?? ev.damage ?? 0
      const dodged = Boolean(hit?.dodged || ev.dodged)
      const guarded = Boolean(hit?.guarded || ev.guarded)
      if (dodged) {
        popup = { id: `${ev.id}-dodge`, label: '💨 VÄISTÖ!', tone: 'dodge' }
      } else if (dmg <= 0 && (guarded || (ev.shieldBlocked ?? 0) > 0)) {
        popup = { id: `${ev.id}-blk`, label: '🛡 TORJUTTU!', tone: 'shield' }
      } else {
        const extra = hit?.webbed || ev.webbed
          ? ' · 🕸'
          : hit?.burning || ev.burning
            ? ' · 🔥'
            : hit?.poisoned || ev.poisoned
              ? ' · ☠'
              : ev.frozen
                ? ' · ❄'
                : ev.stunned
                  ? ' · 💫'
                  : guarded
                    ? ' · 🛡'
                    : ''
        popup = { id: `${ev.id}-hit`, label: `−${dmg} HP${extra}`, tone: 'hit' }
      }
    }

    if (fxKind && !burst && age <= BURST_WINDOW_MS) {
      burst = { key: `${ev.id}:${fxKind}`, kind: fxKind, element, atMs: ev.atMs }
    }
    if (popup && popups.length < 3) {
      popups.push(popup)
    }
  }

  return { burst, popups: popups.reverse() }
}

function slotPlayerName(slot: RoundSlot): string {
  return (slot.draft.player ?? '').trim() || slot.draft.hero?.name || 'Pelaaja'
}

function slotDisplayName(slot: RoundSlot): string {
  const player = (slot.draft.player ?? '').trim()
  const hero = (slot.draft.hero?.name ?? '').trim()
  if (player && hero && player.toLowerCase() !== hero.toLowerCase()) return `${player} (${hero})`
  return player || hero || 'Sankari'
}

function StatusBadgesRow({ statuses }: { statuses: StatusBadge[] }) {
  if (!statuses.length) return null
  return (
    <div className="v2-status-badges">
      {statuses.map((s) => {
        const [icon, title, desc] = STATUS_EFFECT_INFO[s.kind]
        return (
          <span
            key={s.kind}
            className={`v2-status-chip ${s.negative ? 'is-debuff' : 'is-buff'}`}
            tabIndex={0}
          >
            <span aria-hidden="true">{icon}</span>
            {s.value && <b>{s.value}</b>}
            <span className="v2-status-tip" role="tooltip">
              <strong>{title}{s.value ? ` · ${s.value}` : ''}</strong>
              <span>{desc}</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}

export function BattleHudV2({
  round,
  nextBoss,
  state,
  save,
  connected,
  liveDrop,
  dropNow,
  dropSkewMs,
  claimedDropId,
  claimingDrop,
  onClaimDrop,
  onStateChange,
  onSaveChange,
  onOpenSettings,
  onGoTo,
  casinoBoost = null,
  onOpenCasino,
  layoutEditMode = false,
}: {
  round?: RaidRound
  nextBoss?: PracticeTable['nextBoss']
  state?: PracticeTable
  save: Save
  connected: boolean
  liveDrop: LiveDropInfo | null
  dropNow: number
  dropSkewMs: number
  claimedDropId: string | null
  claimingDrop: boolean
  onClaimDrop: () => void
  onStateChange: (next: PracticeTable) => void
  onSaveChange: (updater: Save | ((current: Save) => Save)) => void
  onOpenSettings: () => void
  onGoTo: (tab: 'workshop' | 'inventory' | 'shop') => void
  casinoBoost?: { multiplier: number; endsAt: number; reason?: string | null } | null
  onOpenCasino?: () => void
  layoutEditMode?: boolean
}) {
  const settings = useUiSettings()
  const [now, setNow] = useState(Date.now)
  const [deckMode, setDeckMode] = useState<'own' | 'battle'>('own')
  const [battleLayout, setBattleLayout] = useState<'fan' | 'row'>('fan')
  const [centerCollapsed, setCenterCollapsed] = useState(false)
  const [logFilter, setLogFilter] = useState<'all' | 'own' | 'damage'>('all')
  const [drawer, setDrawer] = useState<null | 'repair' | 'packs'>(null)
  const [openingPack, setOpeningPack] = useState(false)
  const [openPackTarget, setOpenPackTarget] = useState<OwnedPackEntry | null>(null)
  const [chestModal, setChestModal] = useState<{
    stage: 'loading' | 'dropping' | 'impact' | 'open'
    count: number
    items: ChestLootEntry[]
  } | null>(null)
  const [optimisticHeroId, setOptimisticHeroId] = useState<string | null>(null)
  const [heroPickAnim, setHeroPickAnim] = useState<{
    id: string
    prevId: string | null
    dir: -1 | 1
    key: number
  } | null>(null)
  const [battleTurnCycle, setBattleTurnCycle] = useState<{
    key: number
    outgoingSlot: RoundSlot | null
    arrivingId: string | null
  }>({ key: 0, outgoingSlot: null, arrivingId: null })
  const [inspectedCard, setInspectedCard] = useState<{ card: Card; isOwn: boolean; ownerName?: string } | null>(null)
  const [inspectBossCard, setInspectBossCard] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [repairAmount, setRepairAmount] = useState(1)
  const [sacrificeId, setSacrificeId] = useState('')
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadCollection().favorites ?? [])
  const [selectedAction, setSelectedAction] = useState<BattleQueuedAction>('auto')
  const [actionBusy, setActionBusy] = useState(false)
  const [lastReportRound, setLastReportRound] = useState<RaidRound | null>(null)
  const [dismissedReportId, setDismissedReportId] = useState<string | null>(null)
  const [manualReportOpen, setManualReportOpen] = useState(false)
  const inspectRef = useRef<HTMLDivElement>(null)
  const ownCardStageRef = useRef<HTMLDivElement>(null)

  const autoSendKey = `pirstale:autoSend:${save.profile}`
  const [autoSend, setAutoSendState] = useState(() => {
    try { return localStorage.getItem(autoSendKey) === '1' } catch { return false }
  })
  const autoLastKey = useRef('')

  // Keep favoriteIds synced with Korttipaja & localStorage
  useEffect(() => {
    const syncFavs = () => setFavoriteIds(loadCollection().favorites ?? [])
    syncFavs()
    window.addEventListener('pirstale:favorites', syncFavs)
    window.addEventListener('storage', syncFavs)
    return () => {
      window.removeEventListener('pirstale:favorites', syncFavs)
      window.removeEventListener('storage', syncFavs)
    }
  }, [save.profile, save.favorites])

  useEffect(() => {
    try { setAutoSendState(localStorage.getItem(autoSendKey) === '1') } catch {}
  }, [autoSendKey])

  function setAutoSend(next: boolean) {
    setAutoSendState(next)
    try {
      if (next) localStorage.setItem(autoSendKey, '1')
      else localStorage.removeItem(autoSendKey)
    } catch {}
  }

  useEffect(() => {
    const interval = round?.phase === 'REVEAL_AND_BATTLE' ? 120 : round?.phase === 'REWARD' ? 250 : 1000
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timer)
  }, [round?.id, round?.phase])

  // Auto-switch hand tab to Battle when battle starts, and back to Omat during recruitment
  const prevPhaseRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (round?.phase === 'REVEAL_AND_BATTLE' && prevPhaseRef.current !== 'REVEAL_AND_BATTLE') {
      setDeckMode('battle')
      setManualReportOpen(false)
      setLastReportRound(null)
    } else if (round?.phase === 'PLAY_CARD' && prevPhaseRef.current !== 'PLAY_CARD') {
      setDeckMode('own')
      setSelectedAction('auto')
      setManualReportOpen(false)
    }
    prevPhaseRef.current = round?.phase
  }, [round?.phase])

  // Preserve the finished battle's combat report so it stays readable after REWARD -> IDLE
  useEffect(() => {
    if (round && round.phase === 'REWARD' && (round.combatReport?.length ?? 0) > 0) {
      setLastReportRound(round)
    }
  }, [round])

  // Sync own slot's queuedAction from server round state
  const ownSlot = round?.slots.find((s) => s.id === state?.ownSlotId)
  useEffect(() => {
    if (ownSlot?.queuedAction) setSelectedAction(ownSlot.queuedAction)
    else if (!ownSlot) setSelectedAction('auto')
  }, [ownSlot?.id, ownSlot?.queuedAction])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(t)
  }, [notice])

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const heroes = state?.heroes ?? []
  const activeHeroId = state?.active ?? state?.ownDraft?.hero?.id ?? heroes[0]?.hero.id
  const activeHeroRow = heroes.find((h) => h.hero.id === activeHeroId) ?? heroes[0]
  const activeDraft = activeHeroRow?.draft ?? state?.ownDraft
  const activeCondition = activeHeroRow?.condition ?? state?.ownCondition
  const activeCard = useMemo(
    () => (activeDraft ? assembleCard(activeDraft, activeCondition) : null),
    [activeDraft, activeCondition],
  )

  const recruiting = round?.phase === 'PLAY_CARD'
  const battling = round?.phase === 'REVEAL_AND_BATTLE'
  const rewarding = round?.phase === 'REWARD'
  const present = Boolean(round && round.phase !== 'IDLE')
  const elapsed = !round ? 0 : rewarding ? Infinity : Math.max(0, now - round.startedAt)

  const mimicRevealEv = round?.bossId === 'mimic' ? round.timeline?.find((e) => e.kind === 'mimic_reveal') : undefined
  const mimicDisguised = round?.bossId === 'mimic' && (
    recruiting || (battling && (!mimicRevealEv || elapsed < mimicRevealEv.atMs))
  )
  const mimicJustRevealed = Boolean(
    round?.bossId === 'mimic'
    && battling
    && mimicRevealEv
    && elapsed >= mimicRevealEv.atMs
    && elapsed <= mimicRevealEv.atMs + 10000,
  )

  const liveBattle = useMemo(
    () => (round && (battling || rewarding) ? liveBattleSnapshot(round, elapsed) : null),
    [round, battling, rewarding, elapsed],
  )

  const displayBossName = present ? (mimicDisguised ? 'Onnenpotti' : round!.bossName) : 'Hiljainen areena'
  const bossHp = liveBattle ? liveBattle.bossHp : (round?.bossHp ?? round?.bossMaxHp ?? 0)
  const bossMaxHp = round?.bossMaxHp ?? 1
  const bossHpPct = Math.max(0, Math.min(100, (bossHp / Math.max(1, bossMaxHp)) * 100))
  const showBossBar = Boolean(present && round && round.bossId !== 'jackpot' && !mimicDisguised)
  const showBossCard = showBossBar

  const deadline = recruiting ? round?.phaseEndsAt : nextBoss?.arrivesAt
  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0
  const remaining = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  const visibleEvents = useMemo(
    () => (!round || recruiting ? [] : round.timeline.filter((e) => e.atMs <= elapsed)),
    [round, recruiting, elapsed],
  )
  const activeBossAction = useMemo(() => {
    for (let i = visibleEvents.length - 1; i >= 0; i--) {
      const ev = visibleEvents[i]
      if (elapsed - ev.atMs > 3600) break
      const moveHint = ev.kittMove ?? ev.kelaMove ?? ev.kalmaMove ?? ev.minotaurMove ?? ev.sandwormMove
        ?? ev.gunslingerMove ?? ev.lilithMove ?? ev.godzillaMove ?? ev.muumipappaMove ?? ev.wowPlayerMove
      const isBossEvent = Boolean(
        moveHint
        || ev.kind.startsWith('boss_')
        || ev.kind.endsWith('_move')
        || ev.kind.endsWith('_hit')
        || ev.kind === 'frost_breath'
        || ev.kind.startsWith('spider_')
        || ev.kind.startsWith('ember_')
        || ev.kind.startsWith('angler_')
        || ev.kind.startsWith('wasp_'),
      )
      if (isBossEvent) {
        return { skill: ev.ticker || moveHint || ev.kind, at: performance.now() - Math.max(0, elapsed - ev.atMs) }
      }
    }
    return null
  }, [visibleEvents, elapsed])
  const allLogEntries = useMemo(
    () => (round ? formatPartyBattleEvents(round, visibleEvents, state?.ownSlotId) : []),
    [round, visibleEvents, state?.ownSlotId],
  )
  const filteredLogEntries = useMemo(() => {
    let list = allLogEntries
    if (logFilter === 'own') list = list.filter((e) => e.isOwn)
    else if (logFilter === 'damage') list = list.filter((e) => e.tone === 'hero' || e.tone === 'ult' || e.tone === 'boss' || e.tone === 'ko')
    return list.slice(-40).reverse()
  }, [allLogEntries, logFilter])

  const ownInRound = Boolean(ownSlot)
  const tierMax = activeDraft?.hero ? maxUsesForTier(activeDraft.hero.tier) : Infinity
  const spent = activeCondition?.spent ?? 0
  const inRepairShop = (activeCondition?.repairingRounds ?? 0) > 0
  const retired = Boolean(activeCard && !activeCard.condition.infinite && activeCard.condition.uses === 0)
  const needsRepair = Boolean(activeCard && !activeCard.condition.infinite && spent > 0 && !inRepairShop)
  const clampedRepairAmt = Math.max(1, Math.min(spent || 1, repairAmount))
  const instantGoldCost = +(clampedRepairAmt * GOLD_REPAIR_PER_USE).toFixed(2)
  const shopGoldCost = +(clampedRepairAmt * GOLD_SHOP_PER_USE).toFixed(2)
  const goldBalance = state?.gold ?? 0

  const repairCandidates = useMemo(
    () => activeHeroRow
      ? heroes.filter((h) => h.hero.id !== activeHeroRow.hero.id && h.hero.tier === activeHeroRow.hero.tier)
      : [],
    [heroes, activeHeroRow],
  )

  // Auto-join when enabled in V2 battle view
  useEffect(() => {
    if (!autoSend || !connected || requiresLogin || !activeDraft || !activeCondition || retired || inRepairShop) return
    if (recruiting && round?.bossId === 'jackpot') return
    if (recruiting && ownInRound) return
    const wantQueueOnly = !recruiting || (round?.slots.length ?? 0) >= 12
    if (wantQueueOnly && state?.ownQueuePosition) return
    const key = `${round?.id ?? 'idle'}:${activeHeroId}:${wantQueueOnly ? 'q' : 'j'}`
    if (autoLastKey.current === key) return
    autoLastKey.current = key
    void joinRound(wantQueueOnly)
  }, [autoSend, connected, requiresLogin, activeDraft, activeCondition, retired, inRepairShop, recruiting, round?.id, round?.bossId, round?.slots.length, ownInRound, state?.ownQueuePosition, activeHeroId])

  // Owned unopened card packs (matching VaultV2 so players can open packs straight from Battle!)
  const ownedPacks = useMemo(() => {
    const packInv = state?.heroPackInventory ?? {}
    const boosterIds = new Set(boosterPacks.map((p) => p.id))
    const seen = new Set<string>()
    const out: OwnedPackEntry[] = []
    for (const pack of boosterPacks) {
      if (!releasedPack(pack.id)) continue
      seen.add(pack.id)
      const count = pack.id === equipmentPack.id ? (state?.packs ?? 0) : (packInv[pack.id] ?? 0)
      if (count > 0) {
        out.push({ key: `b:${pack.id}`, packId: pack.id, artId: pack.id, name: pack.name, subtitle: packContents(pack.id), kind: 'booster', count, color: pack.color })
      }
    }
    for (const pack of heroPacks) {
      if (!releasedPack(pack.id)) continue
      seen.add(pack.id)
      const count = packInv[pack.id] ?? 0
      if (count > 0) {
        out.push({ key: `h:${pack.id}`, packId: pack.id, artId: pack.id, name: pack.name, subtitle: pack.theme, kind: 'hero', count, color: pack.color })
      }
    }
    for (const [id, rawCount] of Object.entries(packInv)) {
      const count = Number(rawCount ?? 0)
      if (!releasedPack(id) || count <= 0 || seen.has(id)) continue
      seen.add(id)
      const meta = findShopPack(id) ?? findHeroPack(id)
      out.push({ key: `x:${id}`, packId: id, artId: id, name: meta?.name ?? id, subtitle: meta?.theme ?? packContents(id), kind: boosterIds.has(id) ? 'booster' : 'hero', count, color: meta?.color })
    }
    if ((state?.characterPacks ?? 0) > 0) {
      const freeTheme = availableHeroPacks(state?.rules?.catalog)[0]
      if (freeTheme) {
        out.push({ key: 'voucher', packId: freeTheme.id, artId: freeTheme.id, name: 'Hahmopaketti', subtitle: `Avaa ${freeTheme.name}-teemapakka`, kind: 'hero', count: state!.characterPacks!, color: freeTheme.color })
      }
    }
    return out
  }, [state?.heroPackInventory, state?.packs, state?.characterPacks, state?.rules?.catalog])
  const totalOwnedPacks = useMemo(() => ownedPacks.reduce((sum, p) => sum + p.count, 0), [ownedPacks])

  // Omat tab shows ONLY Favourite heroes marked in Korttipaja (max 6)
  const favoriteHeroes = useMemo(() => {
    const byId = new Map(heroes.map((h) => [h.hero.id, h]))
    return favoriteIds
      .map((id) => byId.get(id))
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .slice(0, favoriteLimit)
  }, [heroes, favoriteIds])

  const displayActiveHeroId = optimisticHeroId ?? activeHeroId

  // Clear optimistic override once server catches up
  useEffect(() => {
    if (optimisticHeroId && activeHeroId === optimisticHeroId) {
      setOptimisticHeroId(null)
    }
  }, [activeHeroId, optimisticHeroId])

  // Auto-clear Omat behind-to-front pick animation state after arc finishes
  useEffect(() => {
    if (!heroPickAnim) return
    const t = window.setTimeout(() => setHeroPickAnim(null), 620)
    return () => clearTimeout(t)
  }, [heroPickAnim?.key])

  async function apiPost(query: string, payload: object): Promise<PracticeTable> {
    const res = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => null) as { error?: string } | null
      throw new Error(err?.error || `HTTP ${res.status}`)
    }
    return await res.json() as PracticeTable
  }

  async function selectHero(targetId: string, clickedIdx?: number) {
    if (busy || !connected || !activeDraft || !activeCondition || targetId === displayActiveHeroId) return
    const prevId = displayActiveHeroId ?? null
    const prevIdx = favoriteHeroes.findIndex((h) => h.hero.id === prevId)
    const nextIdx = clickedIdx ?? favoriteHeroes.findIndex((h) => h.hero.id === targetId)
    const dir: -1 | 1 = (prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx)
      ? (nextIdx < prevIdx ? -1 : 1)
      : (nextIdx < (favoriteHeroes.length - 1) / 2 ? -1 : 1)
    setOptimisticHeroId(targetId)
    setHeroPickAnim((cur) => ({ id: targetId, prevId, dir, key: (cur?.key ?? 0) + 1 }))
    setBusy(true)
    try {
      const next = await apiPost('?select=1', {
        ...activeDraft,
        profile: save.profile,
        active: activeHeroId,
        select: targetId,
        generation: activeCondition.generation,
      })
      onStateChange(next)
      if (next.ownDraft && next.ownCondition) {
        onSaveChange((cur) => {
          const updated = { ...cur, draft: { ...next.ownDraft!, player: cur.draft.player }, generation: next.ownCondition!.generation }
          persist(updated)
          return updated
        })
      }
      setNotice('Aktiivinen hahmokortti vaihdettu.')
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setOptimisticHeroId(null)
      setNotice('Kortin vaihto epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function joinRound(forceNextBoss = false) {
    if (busy || !connected || !activeDraft || !activeCondition || retired || inRepairShop) return
    const payload = readDraft(activeDraft)
    if (!payload) return
    const roundFull = Boolean(recruiting && (round?.slots.length ?? 0) >= 12 && !ownInRound)
    const nextBoss = Boolean(forceNextBoss || !recruiting || roundFull)
    setBusy(true)
    try {
      const next = await apiPost('?join=1', {
        ...payload,
        profile: save.profile,
        generation: activeCondition.generation,
        nextBoss,
      })
      onStateChange(next)
      setNotice(
        next.ownQueuePosition
          ? `Kortti ${activeCard?.name ?? ''} jonottaa seuraavaan bossiin (#${next.ownQueuePosition}).`
          : `Kortti ${activeCard?.name ?? ''} pöydällä (${next.round?.slots.length ?? 1}/12)!`,
      )
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kierrokselle liittyminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelQueue() {
    if (busy || !connected) return
    setBusy(true)
    try {
      const next = await apiPost('?join=1', { profile: save.profile, cancelQueue: true })
      onStateChange(next)
      setAutoSend(false)
      setNotice('Jonopaikka peruttu.')
    } catch {
      setNotice('Jonon peruminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function chooseBattleAction(action: BattleQueuedAction) {
    if (actionBusy || !connected || !ownInRound) return
    setActionBusy(true)
    try {
      const next = await apiPost('?battle_action=1', { profile: save.profile, action })
      onStateChange(next)
      setSelectedAction(action)
      const labels: Record<BattleQueuedAction, string> = {
        auto: '🤖 Automaattinen vuoro',
        attack: '⚔ Perusisku',
        ultimate: '⚡ Ultimate',
        heal: '💚 Parannus',
        guard: '🛡 Puolustus & Kilpi',
        buff: '✨ Ryhmäbuffi',
      }
      setNotice(`Seuraavan vuoron valinta: ${labels[action]}`)
    } catch {
      setNotice('Toiminnon valinta ei onnistunut juuri nyt.')
    } finally {
      setActionBusy(false)
    }
  }

  async function repairActive(mode: 'gold_instant' | 'gold_shop' | 'sacrifice') {
    if (busy || !connected || !activeHeroRow || !needsRepair) return
    const sacId = sacrificeId || repairCandidates[0]?.hero.id || ''
    if (mode === 'sacrifice' && !sacId) return
    setBusy(true)
    try {
      const payload = mode === 'sacrifice'
        ? { profile: save.profile, mode, targetId: activeHeroRow.hero.id, sacrificeId: sacId }
        : { profile: save.profile, mode, targetId: activeHeroRow.hero.id, amount: clampedRepairAmt }
      const next = await apiPost('?repair=1', payload)
      onStateChange(next)
      setDrawer(null)
      setNotice(
        mode === 'gold_instant'
          ? `🪙 ${activeHeroRow.hero.name} korjattu (+${clampedRepairAmt} kestoa)!`
          : mode === 'gold_shop'
            ? `🔧 ${activeHeroRow.hero.name} lähetetty korjaamoon (-50%).`
            : `✨ ${activeHeroRow.hero.name} kesto palautettu täyteen!`,
      )
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch {
      setNotice('Kortin korjaus epäonnistui. Tarkista saldo tai uhrattava kortti.')
    } finally {
      setBusy(false)
    }
  }

  async function cutBattlePack(entry: OwnedPackEntry): Promise<PackModalData | null> {
    if (openingPack || !connected) return null
    setOpeningPack(true)
    setNotice('')
    const draft = state?.ownDraft ?? save.draft ?? starterDraft
    try {
      if (entry.kind === 'booster') {
        const action = (save.pendingPack && (save.pendingPackId ?? equipmentPack.id) === entry.packId)
          ? save.pendingPack
          : crypto.randomUUID()
        onSaveChange((cur) => {
          const nextSave = { ...cur, pendingPack: action, pendingPackId: entry.packId }
          persist(nextSave)
          return nextSave
        })
        const next = await apiPost('?open=1', { ...draft, profile: save.profile, action, packId: entry.packId })
        if (!next.loot) throw new Error('Missing loot')
        const drawn = awardedItems(next.loot)
        onSaveChange((cur) => {
          const nextCopies = { ...cur.copies }
          if (!next.gearStock) for (const { id } of drawn) nextCopies[id] = (nextCopies[id] ?? 0) + 1
          const nextSave = { ...cur, pendingPack: undefined, pendingPackId: undefined, copies: nextCopies }
          persist(nextSave)
          return nextSave
        })
        onStateChange(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { items: drawn, heroes: awardedHeroCards(next.characterLoots ?? [], next.heroes) }
      } else {
        const action = (save.pendingHero && save.pendingHeroPack === entry.packId)
          ? save.pendingHero
          : crypto.randomUUID()
        onSaveChange((cur) => {
          const nextSave = { ...cur, pendingHero: action, pendingHeroPack: entry.packId }
          persist(nextSave)
          return nextSave
        })
        const next = await apiPost('?character=1', {
          ...draft,
          profile: save.profile,
          action,
          active: activeHeroId ?? heroes[0]?.hero.id,
          packId: entry.packId,
          generation: state?.ownCondition?.generation,
        })
        if (!next.characterLoot || !next.heroes) throw new Error('Missing character')
        onSaveChange((cur) => {
          const nextSave = { ...cur, pendingHero: undefined, pendingHeroPack: undefined }
          persist(nextSave)
          return nextSave
        })
        onStateChange(next)
        window.dispatchEvent(new Event('pirstale:inventory'))
        return { heroes: awardedHeroCards([next.characterLoot], next.heroes), items: awardedItems(next.loot ?? []) }
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'No packs') {
        onSaveChange((cur) => {
          const nextSave = {
            ...cur,
            pendingPack: undefined,
            pendingPackId: undefined,
            pendingHero: undefined,
            pendingHeroPack: undefined,
          }
          persist(nextSave)
          return nextSave
        })
      }
      setNotice('Korttipakan avaus epäonnistui.')
      return null
    } finally {
      setOpeningPack(false)
    }
  }

  async function claimStarter() {
    if (busy || !connected || requiresLogin) return
    setBusy(true)
    try {
      const res = await workshopFetch('?claim_starter_chest=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as { ok?: boolean; hero?: { name?: string }; error?: string } | null
      if (!res.ok || !body?.ok) {
        setNotice(body?.error ?? 'Starter-arkun avaus epäonnistui.')
      } else {
        setNotice(`🎁 Starter-arkku avattu! Sait hahmokortin: ${body.hero?.name ?? 'Usvavala'}!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe Starter-arkun avauksessa.')
    } finally {
      setBusy(false)
    }
  }

  async function openChests() {
    if (busy || !connected || (state?.personalChests ?? 0) <= 0) return
    setBusy(true)
    try {
      const res = await workshopFetch('?open_personal_chests=1', { method: 'POST', signal: AbortSignal.timeout(8000) })
      const body = await res.json().catch(() => null) as {
        ok?: boolean
        count?: number
        items?: ChestLootEntry[]
        error?: string
      } | null
      if (!res.ok || !body?.ok) {
        setNotice(body?.error ?? 'Arkkujen avaus epäonnistui.')
      } else {
        const items = (body.items ?? []).filter(Boolean)
        setChestModal({ stage: 'loading', count: body.count ?? Math.max(1, items.length), items })
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setNotice('Yhteysvirhe arkkujen avauksessa.')
    } finally {
      setBusy(false)
    }
  }

  // Synthesize heavy stone slam + bright golden chest-open audio via WebAudio
  function playChestSound(phase: 'impact' | 'open') {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const now = ctx.currentTime
      if (phase === 'impact') {
        const sub = ctx.createOscillator()
        const subGain = ctx.createGain()
        sub.type = 'sine'
        sub.frequency.setValueAtTime(118, now)
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.34)
        subGain.gain.setValueAtTime(0.28, now)
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38)
        sub.connect(subGain).connect(ctx.destination)
        sub.start(now)
        sub.stop(now + 0.4)

        const bufLen = Math.floor(ctx.sampleRate * 0.24)
        const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
        const data = noiseBuf.getChannelData(0)
        for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.8)
        const noise = ctx.createBufferSource()
        noise.buffer = noiseBuf
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(420, now)
        const nGain = ctx.createGain()
        nGain.gain.setValueAtTime(0.22, now)
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
        noise.connect(lp).connect(nGain).connect(ctx.destination)
        noise.start(now)
      } else {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = 'triangle'
          const t0 = now + i * 0.055
          osc.frequency.setValueAtTime(freq, t0)
          g.gain.setValueAtTime(0.0001, t0)
          g.gain.linearRampToValueAtTime(0.11, t0 + 0.02)
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55)
          osc.connect(g).connect(ctx.destination)
          osc.start(t0)
          osc.stop(t0 + 0.58)
        })
      }
      window.setTimeout(() => { void ctx.close().catch(() => {}) }, 1200)
    } catch {}
  }

  // Fallback so chest drop starts even if Canvas onReady is delayed
  useEffect(() => {
    if (!chestModal || chestModal.stage !== 'loading') return
    const t = window.setTimeout(() => {
      setChestModal((cur) => (cur && cur.stage === 'loading' ? { ...cur, stage: 'dropping' } : cur))
    }, 320)
    return () => clearTimeout(t)
  }, [chestModal?.stage])

  // Stage choreography: dropping from sky -> heavy ground slam & flying rocks -> burst open & loot fly-out
  useEffect(() => {
    if (!chestModal) return
    if (chestModal.stage === 'dropping') {
      const t = window.setTimeout(() => {
        playChestSound('impact')
        setChestModal((cur) => (cur && cur.stage === 'dropping' ? { ...cur, stage: 'impact' } : cur))
      }, 500)
      return () => clearTimeout(t)
    }
    if (chestModal.stage === 'impact') {
      const t = window.setTimeout(() => {
        playChestSound('open')
        setChestModal((cur) => (cur && cur.stage === 'impact' ? { ...cur, stage: 'open' } : cur))
      }, 420)
      return () => clearTimeout(t)
    }
  }, [chestModal?.stage])

  // Ordered OTHER participants for Battle mode:
  // [0] -> currently acting / next up other player (displayed right above left buttons)
  // [1..] -> upcoming queue cards (displayed in Viuhka or overlapping Rivi to the left of left buttons)
  const orderedOtherSlots = useMemo(() => {
    if (!round || !round.slots.length) return [] as RoundSlot[]
    const others = round.slots.filter((s) => s.id !== state?.ownSlotId)
    if (others.length <= 1) return others
    const byId = new Map(others.map((s) => [s.id, s]))
    const result: RoundSlot[] = []
    const seen = new Set<string>()
    const pushIf = (id: string | null | undefined) => {
      if (!id || seen.has(id)) return
      const s = byId.get(id)
      if (!s) return
      seen.add(id)
      result.push(s)
    }
    const isAlive = (s: RoundSlot) => (liveBattle?.slotViews.get(s.id)?.hp ?? s.startHp) > 0

    if (battling && liveBattle?.activeActorId) {
      const act = byId.get(liveBattle.activeActorId)
      if (act && isAlive(act)) pushIf(act.id)
    }
    if (battling && liveBattle?.nextActorId) {
      const nxt = byId.get(liveBattle.nextActorId)
      if (nxt && isAlive(nxt)) pushIf(nxt.id)
    }
    if (battling) {
      for (const ev of round.timeline) {
        if (ev.atMs <= elapsed) continue
        if (ev.kind === 'charge' && ev.slotId && byId.has(ev.slotId)) {
          const s = byId.get(ev.slotId)!
          if (isAlive(s)) pushIf(s.id)
        }
      }
    }
    for (const s of others) {
      if (isAlive(s)) pushIf(s.id)
    }
    for (const s of others) {
      pushIf(s.id)
    }
    return result
  }, [round, state?.ownSlotId, battling, liveBattle, elapsed])

  const otherTurnSlot = orderedOtherSlots[0] ?? null
  const upcomingQueueSlots = orderedOtherSlots.slice(1)

  // Physical tabletop fly-in & queue-cycle animation whenever active other participant changes in Battle mode
  const prevOtherSlotRef = useRef<RoundSlot | null>(null)
  useEffect(() => {
    if (deckMode !== 'battle') {
      prevOtherSlotRef.current = otherTurnSlot
      return
    }
    const prev = prevOtherSlotRef.current
    prevOtherSlotRef.current = otherTurnSlot
    if (prev && otherTurnSlot && prev.id !== otherTurnSlot.id) {
      setBattleTurnCycle((cur) => ({
        key: cur.key + 1,
        outgoingSlot: prev,
        arrivingId: prev.id,
      }))
    }
  }, [deckMode, otherTurnSlot?.id])

  useEffect(() => {
    if (!battleTurnCycle.outgoingSlot) return
    const t = window.setTimeout(() => {
      setBattleTurnCycle((cur) => ({ ...cur, outgoingSlot: null, arrivingId: null }))
    }, 660)
    return () => clearTimeout(t)
  }, [battleTurnCycle.key])

  const ownBattleView = ownSlot ? liveBattle?.slotViews.get(ownSlot.id) : undefined
  const ownBattleCard = useMemo(() => {
    if (ownSlot) {
      const base = assembleCard(ownSlot.draft, ownSlot.condition)
      return {
        ...base,
        condition: {
          ...base.condition,
          hp: ownBattleView?.hp ?? ownSlot.startHp,
          maximum: ownSlot.maxHp,
          ult: ownBattleView?.ult ?? ownSlot.startUlt,
        },
      }
    }
    return activeCard
  }, [ownSlot, ownBattleView?.hp, ownBattleView?.ult, activeCard])
  const ownBasicSkill = ownBattleCard
    ? skillLabelFor(ownSlot?.draft.weapon ?? activeDraft?.weapon, ownBattleCard.stats.element, false, ownBattleCard.name, true)
    : 'Perusisku'
  const ownHasHeal = Boolean(ownBattleCard && (ownBattleCard.stats.heal > 0 || ownBattleCard.ultimateSummary.toLowerCase().includes('parant')))
  const ownLiveUlt = ownBattleView?.ult ?? ownSlot?.startUlt ?? activeCondition?.ult ?? 0
  const canPickBattleAction = Boolean(ownInRound && (recruiting || battling) && !actionBusy)

  // Live combat VFX mirrored onto the player's own card in Battle mode
  const ownCardFx = useMemo(
    () => (
      battling && deckMode === 'battle' && ownSlot
        ? extractOwnCardFx(visibleEvents, ownSlot.id, elapsed, ownBattleCard?.stats.element ?? 'shadow')
        : { burst: null, popups: [] }
    ),
    [battling, deckMode, ownSlot, visibleEvents, elapsed, ownBattleCard?.stats.element],
  )

  // Non-remounting recoil/lunge/slip motion on the player's own card when a combat event fires
  useEffect(() => {
    const el = ownCardStageRef.current
    const burst = ownCardFx.burst
    if (!el || !burst) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let keyframes: Keyframe[] | null = null
    let duration = 420
    if (burst.kind === 'hit' || burst.kind === 'burn' || burst.kind === 'poison' || burst.kind === 'ko') {
      keyframes = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        { transform: 'translate3d(-7px, 3px, 0) rotate(-2.2deg)' },
        { transform: 'translate3d(6px, -2px, 0) rotate(1.8deg)' },
        { transform: 'translate3d(-4px, 1px, 0) rotate(-1deg)' },
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
      ]
      duration = 380
    } else if (burst.kind === 'attack' || burst.kind === 'crit') {
      keyframes = [
        { transform: 'translate3d(0, 0, 0) scale(1)' },
        { transform: `translate3d(0, ${burst.kind === 'crit' ? '-14px' : '-9px'}, 0) scale(${burst.kind === 'crit' ? 1.055 : 1.03})` },
        { transform: 'translate3d(0, 0, 0) scale(1)' },
      ]
      duration = burst.kind === 'crit' ? 460 : 360
    } else if (burst.kind === 'ultimate') {
      keyframes = [
        { transform: 'translate3d(0, 0, 0) scale(1)' },
        { transform: 'translate3d(0, -16px, 0) scale(1.07)' },
        { transform: 'translate3d(0, -10px, 0) scale(1.04)' },
        { transform: 'translate3d(0, 0, 0) scale(1)' },
      ]
      duration = 620
    } else if (burst.kind === 'dodge') {
      keyframes = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        { transform: 'translate3d(-15px, -4px, 0) rotate(-4deg)' },
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
      ]
      duration = 380
    } else if (burst.kind === 'heal' || burst.kind === 'buff' || burst.kind === 'shield') {
      keyframes = [
        { transform: 'scale(1)' },
        { transform: 'scale(1.032)' },
        { transform: 'scale(1)' },
      ]
      duration = 440
    }
    if (keyframes) {
      el.animate(keyframes, { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    }
  }, [ownCardFx.burst?.key])

  // Post-battle end summary (Top 3 podium + participant damage/loot table)
  const reportRound = useMemo(() => {
    if (round && round.phase === 'REWARD' && (round.combatReport?.length ?? 0) > 0) return round
    if ((!round || round.phase === 'IDLE') && lastReportRound && (lastReportRound.combatReport?.length ?? 0) > 0) {
      return lastReportRound
    }
    return null
  }, [round, lastReportRound])

  const reportStartAt = useMemo(
    () => (reportRound
      ? podiumStartsAt(reportRound) + (reportRound.winner !== 'party' && reportRound.bossId !== 'jackpot' ? 2800 : 0)
      : Infinity),
    [reportRound],
  )
  const reportReady = Boolean(
    reportRound && (
      !round
      || round.phase === 'IDLE'
      || now >= reportStartAt
    ),
  )
  const showCombatReport = Boolean(
    reportRound && (manualReportOpen || (reportReady && dismissedReportId !== reportRound.id)),
  )
  const closeCombatReport = () => {
    setManualReportOpen(false)
    if (reportRound) setDismissedReportId(reportRound.id)
  }

  useEffect(() => {
    if (!showCombatReport) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCombatReport()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showCombatReport, reportRound?.id])

  const personalChests = state?.personalChests ?? 0
  const showStarterCta = !requiresLogin && state && heroes.length === 0 && state.starterChestClaimed === false
  const ownLogCount = useMemo(() => allLogEntries.filter((e) => e.isOwn).length, [allLogEntries])

  const flipChatPosition = () => {
    updateUiSettings({ chatPosition: settings.chatPosition === 'left' ? 'right' : 'left' })
  }

  return (
    <div className="v2-arena-stage">
      {/* Full-bleed live 3D arena iframe */}
      <div className="v2-arena-viewport">
        {!present && (
          <div className="v2-idle-sigil" aria-hidden="true">
            <span>✧</span>
          </div>
        )}
        {present && (
          <iframe
            className="v2-arena-iframe"
            src={`${basePath}overlay/?obs=1&arena=1&v2=1`}
            title="Pirstalen 3D-taisteluareena"
          />
        )}
      </div>

      {/* TOP-CENTER BOSS HUD (2x larger default + freely movable & resizable) */}
      <DraggablePanelV2
        id="bossHud"
        label="Boss-HUD"
        className="v2-boss-hud"
        baseTransform="translateX(-50%)"
        origin="top center"
        editMode={layoutEditMode}
      >
        <section aria-label="Bossin tila" className="v2-boss-hud-inner">
          <div className="v2-boss-hud-row">
            <div className="v2-boss-core">
              <h2 className="v2-boss-title">{displayBossName}</h2>

              {showBossBar && (
                <div className="v2-boss-hp-wrap">
                  <div className="v2-boss-hp-bar" role="progressbar" aria-valuenow={bossHp} aria-valuemin={0} aria-valuemax={bossMaxHp}>
                    <div className="v2-boss-hp-fill" style={{ width: `${bossHpPct}%` }} />
                    <span className="v2-boss-hp-text">{bossHp} / {bossMaxHp} HP</span>
                  </div>
                  {((round?.bossResistances?.length ?? 0) > 0 || (round?.bossWeaknesses?.length ?? 0) > 0) && (
                    <div className="v2-boss-affinities">
                      {(round?.bossResistances ?? []).map((el) => {
                        const m = ELEMENT_META[el]
                        return (
                          <span key={`res-${el}`} className="v2-aff-chip is-res" title={`Vastustus: ${m?.label ?? el}`}>
                            {m?.icon ?? '🛡'} {m?.label ?? el} −40%
                          </span>
                        )
                      })}
                      {(round?.bossWeaknesses ?? []).map((el) => {
                        const m = ELEMENT_META[el]
                        return (
                          <span key={`weak-${el}`} className="v2-aff-chip is-weak" title={`Heikkous: ${m?.label ?? el}`}>
                            {m?.icon ?? '⚔'} {m?.label ?? el} +30%
                          </span>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="v2-boss-timer">
                <span className="v2-boss-timer-label">
                  {recruiting ? 'Osallistumisaikaa' : present ? (battling ? 'Taistelu käynnissä' : 'Palkintokierros') : 'Seuraava bossi'}
                </span>
                {deadline && !battling && !rewarding && (
                  <strong className="v2-boss-timer-digits">
                    {!recruiting && nextBoss?.pending && seconds === 0 ? 'Saapuu pian' : remaining}
                  </strong>
                )}
                {!present && <small className="v2-boss-timer-sub">Bossi paljastuu saapuessaan</small>}
                {reportRound && !showCombatReport && (
                  <button
                    type="button"
                    className="v2-report-reopen-btn"
                    onClick={() => setManualReportOpen(true)}
                  >
                    🏆 Taisteluraportti
                  </button>
                )}
              </div>
            </div>
          </div>

          {mimicJustRevealed && (
            <div className="v2-mimic-banner" role="alert">
              <strong>SE OLIKIN MIMIC!</strong>
              <span>🔥 Onnenpotti oli ansa · kukaan ei voittanut mitään</span>
            </div>
          )}

          {liveDrop && liveDrop.phase === 'open' && liveDrop.endsAt > dropNow + dropSkewMs && (() => {
            const pIcon = liveDrop.packKind === 'usvavala' ? '✨' : liveDrop.packKind === 'weapons' ? '⚔️' : '🛡️'
            const pName = liveDrop.packLabel ?? 'Korttipakka'
            const leader = liveDrop.topRolls?.[0]
            return (
              <div className="v2-drop-pill" role="region" aria-label="Aktiivinen korttipakkajako">
                <span>
                  🎲 {pIcon} {pName} · ⏳ {Math.max(1, Math.ceil((liveDrop.endsAt - (dropNow + dropSkewMs)) / 1000))}s · 👥 {liveDrop.entries ?? 0}
                  {leader ? ` · 👑 ${leader.roll} (${leader.name})` : ''}
                </span>
                <button
                  type="button"
                  disabled={claimingDrop || claimedDropId === liveDrop.id}
                  onClick={onClaimDrop}
                >
                  {claimedDropId === liveDrop.id ? '✅ Heitetty!' : claimingDrop ? 'Heitetään…' : '🎲 Heitä noppa (!roll)'}
                </button>
              </div>
            )
          })()}

          {notice && <div className="v2-toast" role="status">{notice}</div>}
        </section>
      </DraggablePanelV2>

      {/* FLOATING TAISTELULOKI (draggable + resizable) */}
      {settings.showCombatLog && (
        <DraggablePanelV2
          id="combatLog"
          label="Taisteluloki"
          className="v2-combat-log-anchor"
          origin="bottom left"
          editMode={layoutEditMode}
        >
          <aside className="v2-combat-log" aria-label="Taisteluloki">
            <header className="v2-combat-log-head">
              <h3>TAISTELULOKI</h3>
              <div className="v2-combat-log-controls">
                <select
                  aria-label="Suodata taisteluloki"
                  value={logFilter}
                  onChange={(e) => setLogFilter(e.target.value as 'all' | 'own' | 'damage')}
                >
                  <option value="all">Kaikki</option>
                  <option value="own">Vain omat</option>
                  <option value="damage">Vahinko</option>
                </select>
                <button
                  type="button"
                  className="v2-icon-btn"
                  title="Piilota taisteluloki"
                  onClick={() => updateUiSettings({ showCombatLog: false })}
                >
                  ✕
                </button>
              </div>
            </header>
            <div className="v2-combat-log-body">
              {casinoBoost && casinoBoost.multiplier > 1 && (() => {
                const secs = casinoBoost.endsAt > now ? Math.ceil((casinoBoost.endsAt - now) / 1000) : 0
                const mmss = secs > 0 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : ''
                return (
                  <div className="v2-log-boost-row" role="status">
                    <span>
                      {casinoBoost.reason === 'boss_win'
                        ? <>🏆 <b>Bossiraidi voitettu!</b> 🎰 Kasinon Onnenpotissa <b>{casinoBoost.multiplier}×</b> voittomahd.{mmss ? ` (${mmss})` : ''}</>
                        : <>🎰 Kasinon Onnenpotissa <b>{casinoBoost.multiplier}×</b> voittomahd.{mmss ? ` (${mmss})` : ''}</>}
                    </span>
                    {onOpenCasino && (
                      <button type="button" className="v2-log-boost-link" onClick={onOpenCasino}>
                        Kasino →
                      </button>
                    )}
                  </div>
                )
              })()}
              {recruiting && round ? (
                round.slots.length > 0 ? (
                  <ol className="v2-log-list">
                    {[...round.slots].reverse().map((s) => (
                      <li key={s.id} data-own={s.id === state?.ownSlotId ? '1' : undefined}>
                        <span className="v2-log-dot">●</span>
                        <span><b>{slotDisplayName(s)}</b> liittyi pöytään</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="v2-log-empty">Odotetaan kortteja pöytään…</p>
                )
              ) : filteredLogEntries.length > 0 ? (
                <ol className="v2-log-list">
                  {filteredLogEntries.map((entry) => (
                    <li key={entry.id} data-tone={entry.tone} data-own={entry.isOwn ? '1' : undefined}>
                      <time>{Math.floor(entry.atMs / 1000)}s</time>
                      <span className="v2-log-icon" aria-hidden="true">{entry.icon}</span>
                      <span><b>{entry.actor}</b> {entry.text}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="v2-log-empty">
                  {present ? 'Taistelu alkaa pian…' : 'Taisteluloki päivittyy seuraavalla raidilla.'}
                </p>
              )}
            </div>
          </aside>
        </DraggablePanelV2>
      )}

      {/* FLOATING LIVE CHAT (left or right anchor + draggable + resizable) */}
      {settings.showChat && (
        <DraggablePanelV2
          id="chat"
          label="Live-chat"
          className={`v2-chat-anchor ${settings.chatPosition === 'left' ? 'is-left' : 'is-right'}`}
          origin={settings.chatPosition === 'left' ? 'bottom left' : 'bottom right'}
          editMode={layoutEditMode}
        >
          <PlayerChatBox
            profileId={save.profile}
            playerName={save.draft.player}
            chatPosition={settings.chatPosition}
            onFlipPosition={flipChatPosition}
            onOpenSettings={onOpenSettings}
            onClose={() => updateUiSettings({ showChat: false })}
          />
        </DraggablePanelV2>
      )}

      {/* BOTTOM-CENTER FLOATING CARD HAND & ACTION DOCK */}
      <DraggablePanelV2
        id="cardDock"
        label="Korttipöytä"
        className="v2-bottom-dock-wrap"
        baseTransform="translateX(-50%)"
        origin="bottom center"
        editMode={layoutEditMode}
      >
        <section aria-label="Korttipöytä ja toiminnot" className="v2-dock-stack">
          {/* Quick Drawers (floating ABOVE the bottom card dock — NEVER pushes hero cards down!) */}
          {drawer && (
            <div className="v2-dock-drawer" role="region" aria-label="Pikavalikko">
              <header className="v2-drawer-head">
                <strong>
                  {drawer === 'packs' && `🃏 Avaa korttipakka (${totalOwnedPacks} kpl)`}
                  {drawer === 'repair' && `🔧 Korjaa kortti · ${activeCard?.name ?? ''}`}
                </strong>
                <div className="v2-drawer-head-actions">
                  {drawer === 'packs' && (
                    <button type="button" className="v2-drawer-link" onClick={() => { setDrawer(null); onGoTo('inventory') }}>
                      Avaa Varasto →
                    </button>
                  )}
                  <button type="button" className="v2-icon-btn" onClick={() => setDrawer(null)}>✕</button>
                </div>
              </header>

              {drawer === 'packs' && (
                <div className="v2-battle-pack-grid">
                  {ownedPacks.length === 0 ? (
                    <p className="v2-drawer-empty">Sinulla ei ole avaamattomia korttipakkoja.</p>
                  ) : ownedPacks.map((pack) => (
                    <button
                      key={pack.key}
                      type="button"
                      className="v2-battle-pack-tile"
                      disabled={openingPack}
                      onClick={() => {
                        setDrawer(null)
                        setOpenPackTarget(pack)
                      }}
                    >
                      <span className="v2-battle-pack-count">×{pack.count}</span>
                      <img src={packArt(pack.artId)} alt={pack.name} className="v2-battle-pack-art" />
                      <strong>{pack.name}</strong>
                      <small>{pack.subtitle}</small>
                      <span className="v2-battle-pack-cta">✨ Avaa pakka</span>
                    </button>
                  ))}
                </div>
              )}

              {drawer === 'repair' && (
                <div className="v2-repair-body">
                  {!needsRepair ? (
                    <p className="v2-drawer-empty">
                      {inRepairShop
                        ? `Kortti on korjaamossa vielä ${activeCondition?.repairingRounds} taistelun ajan.`
                        : 'Kortin kestävyys on jo täynnä!'}
                    </p>
                  ) : (
                    <>
                      <div className="v2-repair-slider">
                        <label>
                          Palautettava kesto: <b>+{clampedRepairAmt}</b> / {spent} kulunut ({Number.isFinite(tierMax) ? `${tierMax - spent}/${tierMax}` : '∞'})
                        </label>
                        <input
                          type="range"
                          min={1}
                          max={Math.max(1, spent)}
                          value={clampedRepairAmt}
                          onChange={(e) => setRepairAmount(Number(e.target.value))}
                        />
                      </div>
                      <div className="v2-repair-actions is-split">
                        <button
                          type="button"
                          className="v2-btn-gold"
                          disabled={busy || goldBalance < instantGoldCost}
                          onClick={() => void repairActive('gold_instant')}
                        >
                          🪙 Korjaa heti ({instantGoldCost.toFixed(2)} kultaa)
                        </button>
                        <button
                          type="button"
                          className="v2-btn-obsidian"
                          disabled={busy || goldBalance < shopGoldCost}
                          onClick={() => void repairActive('gold_shop')}
                        >
                          🔧 Korjaamo −50% ({shopGoldCost.toFixed(2)} kultaa · {clampedRepairAmt} raidi)
                        </button>
                      </div>
                      {repairCandidates.length > 0 && (
                        <div className="v2-repair-sac">
                          <select
                            value={sacrificeId || repairCandidates[0].hero.id}
                            onChange={(e) => setSacrificeId(e.target.value)}
                          >
                            {repairCandidates.map((c) => (
                              <option key={c.hero.id} value={c.hero.id}>{c.hero.name}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="v2-btn-crimson"
                            disabled={busy}
                            onClick={() => void repairActive('sacrifice')}
                          >
                            🔥 Uhraa kortti (täysi korjaus)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Main Ornate Gold-Bordered Dock (fixed column widths -> zero button shift between Omat & Battle!) */}
          <div className={`v2-dock-bar ${deckMode === 'battle' ? 'is-battle-mode' : 'is-own-mode'}`}>
            {/* Left Actions + Battle Mode Side Cards (Active Other Turn Above + Upcoming Queue to Left) */}
            <div className="v2-dock-col is-left">
              {/* Battle Mode: Active/Next Other Participant Card right ABOVE the left buttons */}
              {deckMode === 'battle' && otherTurnSlot && (() => {
                const lv = liveBattle?.slotViews.get(otherTurnSlot.id)
                const liveHp = lv?.hp ?? otherTurnSlot.startHp
                const liveUlt = lv?.ult ?? otherTurnSlot.startUlt
                const isTurn = liveBattle?.activeActorId === otherTurnSlot.id && battling
                const isNext = liveBattle?.nextActorId === otherTurnSlot.id && battling
                const basePrint = assembleCard(otherTurnSlot.draft, otherTurnSlot.condition)
                const liveCard: Card = {
                  ...basePrint,
                  condition: { ...basePrint.condition, hp: liveHp, maximum: otherTurnSlot.maxHp, ult: liveUlt },
                }
                const owner = slotPlayerName(otherTurnSlot)
                const outgoingSlot = battleTurnCycle.outgoingSlot
                const outgoingCard = outgoingSlot ? assembleCard(outgoingSlot.draft, outgoingSlot.condition) : null
                return (
                  <div className="v2-battle-left-turn-stage">
                    {outgoingSlot && outgoingCard && (
                      <div key={`out-${battleTurnCycle.key}`} className="v2-battle-outgoing-fly" aria-hidden="true">
                        <MiniHeroCard card={outgoingCard} active={false} disabled />
                      </div>
                    )}
                    <div
                      key={`turn-${otherTurnSlot.id}-${battleTurnCycle.key}`}
                      className={`v2-battle-card is-turn-stage ${battleTurnCycle.key > 0 ? 'is-table-slam' : 'is-initial-slam'} ${isTurn ? 'is-turn' : ''} ${isNext ? 'is-next' : ''} ${liveHp <= 0 ? 'is-ko' : ''}`}
                      role="button"
                      tabIndex={0}
                      title={`Klikkaa tarkastellaksesi: ${slotDisplayName(otherTurnSlot)}`}
                      onClick={() => setInspectedCard({ card: liveCard, isOwn: false, ownerName: owner })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setInspectedCard({ card: liveCard, isOwn: false, ownerName: owner })
                        }
                      }}
                    >
                      {battleTurnCycle.key > 0 && <span className="v2-slam-shockwave" aria-hidden="true" />}
                      <span className={`v2-turn-badge ${isTurn ? '' : 'is-next'}`}>
                        {isTurn ? '⚡ VUOROSSA' : isNext ? '⏭ SEURAAVA' : '🎴 LIITTOLAINEN'}
                      </span>
                      <StatusBadgesRow statuses={lv?.statuses ?? []} />
                      <MiniHeroCard card={liveCard} active={false} disabled showSlotHotspots />
                      <div className="v2-battle-card-bars">
                        <div className="v2-mini-hp"><i style={{ width: `${Math.max(0, Math.min(100, (liveHp / Math.max(1, otherTurnSlot.maxHp)) * 100))}%` }} /></div>
                        {liveCard.hasUltimate && (
                          <div className="v2-mini-ult"><i style={{ width: `${Math.max(0, Math.min(100, liveUlt))}%` }} /></div>
                        )}
                      </div>
                      <span className="v2-battle-player-name" title={slotDisplayName(otherTurnSlot)}>
                        👤 {owner}
                      </span>
                    </div>
                  </div>
                )
              })()}

              {/* Battle Mode: Upcoming Turn Queue Cards to the LEFT of the left buttons (Viuhka or Overlapping Rivi) */}
              {deckMode === 'battle' && upcomingQueueSlots.length > 0 && (
                <div className="v2-battle-queue-side" aria-label="Seuraavana vuorossa olevat kortit">
                  <div
                    key={`qstrip-${battleTurnCycle.key > 0 ? battleTurnCycle.key : 'init'}`}
                    className={`v2-battle-queue-strip ${battleLayout === 'fan' ? 'is-fan' : 'is-row'} ${battleTurnCycle.key > 0 ? (battleLayout === 'row' ? 'is-pushing-row' : 'is-fan-shifting') : 'is-dealing-in'}`}
                    data-count={upcomingQueueSlots.length}
                  >
                    {upcomingQueueSlots.map((slot, idx) => {
                      const lv = liveBattle?.slotViews.get(slot.id)
                      const liveHp = lv?.hp ?? slot.startHp
                      const liveUlt = lv?.ult ?? slot.startUlt
                      const isNext = liveBattle?.nextActorId === slot.id && battling
                      const isArrivingTail = battleTurnCycle.arrivingId === slot.id
                      const basePrint = assembleCard(slot.draft, slot.condition)
                      const liveCard: Card = {
                        ...basePrint,
                        condition: { ...basePrint.condition, hp: liveHp, maximum: slot.maxHp, ult: liveUlt },
                      }
                      const owner = slotPlayerName(slot)
                      const mid = (upcomingQueueSlots.length - 1) / 2
                      const fanTilt = battleLayout === 'fan' ? (idx - mid) * 3.8 : 0
                      const fanDrop = battleLayout === 'fan' ? Math.abs(idx - mid) * 5 : 0
                      const queueStyle = {
                        '--q-rot': `${fanTilt.toFixed(1)}deg`,
                        '--q-drop': `${fanDrop.toFixed(0)}px`,
                        '--deal-delay': `${idx * 48}ms`,
                        transform: `rotate(${fanTilt.toFixed(1)}deg) translateY(${fanDrop.toFixed(0)}px)`,
                      } as CSSProperties
                      return (
                        <div
                          key={slot.id}
                          className={`v2-battle-queue-card ${isNext ? 'is-next' : ''} ${liveHp <= 0 ? 'is-ko' : ''} ${isArrivingTail ? 'is-arriving-tail' : ''}`}
                          style={queueStyle}
                          role="button"
                          tabIndex={0}
                          title={`Klikkaa tarkastellaksesi: ${slotDisplayName(slot)}`}
                          onClick={() => setInspectedCard({ card: liveCard, isOwn: false, ownerName: owner })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setInspectedCard({ card: liveCard, isOwn: false, ownerName: owner })
                            }
                          }}
                        >
                          {isNext && <span className="v2-turn-badge is-next">SEURAAVA</span>}
                          <StatusBadgesRow statuses={lv?.statuses ?? []} />
                          <MiniHeroCard card={liveCard} active={false} disabled showSlotHotspots />
                          <div className="v2-battle-card-bars">
                            <div className="v2-mini-hp"><i style={{ width: `${Math.max(0, Math.min(100, (liveHp / Math.max(1, slot.maxHp)) * 100))}%` }} /></div>
                            {liveCard.hasUltimate && (
                              <div className="v2-mini-ult"><i style={{ width: `${Math.max(0, Math.min(100, liveUlt))}%` }} /></div>
                            )}
                          </div>
                          <span className="v2-battle-player-name" title={slotDisplayName(slot)}>
                            {owner}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Row 1 Left: Omat = Jonota/Liity + AUTO wing | Battle = Perusisku + AUTO Action wing */}
              {deckMode === 'own' ? (
                <div className="v2-dock-split-row">
                  {state?.ownQueuePosition ? (
                    <button type="button" className="v2-dock-btn is-primary" disabled={busy} onClick={() => void cancelQueue()}>
                      <span>⏳ Jonossa (#{state.ownQueuePosition}) · Peru</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="v2-dock-btn is-primary"
                      disabled={busy || !connected || requiresLogin || !activeDraft || retired || inRepairShop}
                      onClick={() => void joinRound(false)}
                    >
                      <span>
                        {ownInRound && recruiting
                          ? 'Päivitä kortti kierrokselle'
                          : recruiting
                            ? 'Lähetä kortti raidiin'
                            : 'Jonota seuraavaan bossiin'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`v2-dock-wing v2-dock-auto-wing ${autoSend ? 'is-on' : ''}`}
                    aria-pressed={autoSend}
                    aria-label={autoSend ? 'Autoliittyminen päällä' : 'Autoliittyminen pois päältä'}
                    title={autoSend ? 'Autoliittyminen PÄÄLLÄ — klikkaa sammuttaaksesi' : 'Autoliittyminen POIS — klikkaa kytkeäksesi päälle'}
                    disabled={requiresLogin || !activeDraft}
                    onClick={() => {
                      const next = !autoSend
                      setAutoSend(next)
                      setNotice(next ? '⟳ Autoliittyminen kytketty päälle.' : 'Autoliittyminen pois päältä.')
                    }}
                  >
                    <span className="v2-wing-ico" aria-hidden="true">⟳</span>
                    <small>AUTO</small>
                  </button>
                </div>
              ) : (
                <div className="v2-dock-split-row">
                  <button
                    type="button"
                    className={`v2-dock-btn ${selectedAction === 'attack' ? 'is-selected' : ''}`}
                    disabled={!canPickBattleAction}
                    title={ownInRound ? `Tee perusisku (${ownBasicSkill}) ja säästä Ultimate` : 'Liity raidiin valitaksesi taistelutoimintoja'}
                    onClick={() => void chooseBattleAction('attack')}
                  >
                    <span>⚔ {ownBasicSkill}</span>
                  </button>

                  <button
                    type="button"
                    className={`v2-dock-wing v2-dock-auto-wing ${selectedAction === 'auto' ? 'is-on' : ''}`}
                    aria-pressed={selectedAction === 'auto'}
                    aria-label="Automaattinen vuoro"
                    title="🤖 Pelaa seuraava vuoro automaattisesti"
                    disabled={!canPickBattleAction}
                    onClick={() => void chooseBattleAction('auto')}
                  >
                    <span className="v2-wing-ico" aria-hidden="true">🤖</span>
                    <small>AUTO</small>
                  </button>
                </div>
              )}

              {/* Row 2 Left: Omat = Korjaa kortti | Battle = Ultimate */}
              {deckMode === 'own' ? (
                <button
                  type="button"
                  className={`v2-dock-btn ${drawer === 'repair' ? 'is-selected' : ''}`}
                  disabled={!activeHeroRow || requiresLogin}
                  onClick={() => setDrawer((d) => (d === 'repair' ? null : 'repair'))}
                >
                  <span>🔧 Korjaa kortti {needsRepair ? `(${spent})` : ''}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className={`v2-dock-btn ${selectedAction === 'ultimate' ? 'is-selected' : ''} ${ownBattleCard?.hasUltimate && ownLiveUlt >= 100 ? 'is-ult-ready-btn' : ''}`}
                  disabled={!canPickBattleAction || !ownBattleCard?.hasUltimate}
                  title={ownBattleCard?.hasUltimate ? `${ownBattleCard.ultimateName}: ${ownBattleCard.ultimateSummary}` : 'Tällä kortilla ei ole Ultimatea'}
                  onClick={() => void chooseBattleAction('ultimate')}
                >
                  <span>⚡ {ownBattleCard?.hasUltimate ? ownBattleCard.ultimateName : 'Ei Ultimatea'}</span>
                  {ownBattleCard?.hasUltimate && <em>{ownLiveUlt}%</em>}
                </button>
              )}

              {/* Row 3 Left (FIXED IN PLACE across Omat & Battle!): Omat/Battle + VIUHKA/RIVI wing */}
              <div className="v2-dock-split-row">
                <button
                  type="button"
                  className={`v2-dock-btn v2-dock-mode-btn ${deckMode === 'battle' ? 'is-selected' : ''}`}
                  aria-pressed={deckMode === 'battle'}
                  title={deckMode === 'own' ? 'Vaihda Battle-näkymään' : 'Vaihda Omat-näkymään'}
                  onClick={() => {
                    setDrawer(null)
                    setDeckMode((m) => (m === 'own' ? 'battle' : 'own'))
                  }}
                >
                  <span>{deckMode === 'own' ? `★ Omat (${favoriteHeroes.length}/${favoriteLimit})` : `⚔ Battle (${round?.slots.length ?? 0})`}</span>
                  <em>{deckMode === 'own' ? `⇄ Battle${round?.slots.length ? ` ${round.slots.length}` : ''}` : '⇄ Omat'}</em>
                </button>

                <button
                  type="button"
                  className={`v2-dock-wing v2-dock-layout-wing ${battleLayout === 'row' ? 'is-row-on' : ''}`}
                  aria-pressed={battleLayout === 'row'}
                  aria-label={battleLayout === 'fan' ? 'Kortit viuhkana — vaihda riviin' : 'Kortit rivissä — vaihda viuhkaan'}
                  title={battleLayout === 'fan' ? 'Kortit viuhkana — klikkaa vaihtaaksesi riviin' : 'Kortit rivissä — klikkaa vaihtaaksesi viuhkaan'}
                  onClick={() => setBattleLayout((l) => (l === 'fan' ? 'row' : 'fan'))}
                >
                  <span className="v2-wing-ico" aria-hidden="true">{battleLayout === 'fan' ? '🂡' : '▦'}</span>
                  <small>{battleLayout === 'fan' ? 'VIUHKA' : 'RIVI'}</small>
                </button>
              </div>
            </div>

            {/* Center Card Hand (Omat = Favorites max 6 / Battle = YOUR OWN CARD LARGE IN CENTER! Collapsible!) */}
            <div className={`v2-dock-hand ${centerCollapsed ? 'is-collapsed' : ''}`}>
              {centerCollapsed ? (
                <button
                  type="button"
                  className="v2-center-collapse-btn is-restore"
                  onClick={() => setCenterCollapsed(false)}
                  title="Palauta kortit näkyviin"
                >
                  <span>▴ {deckMode === 'battle' ? `Näytä oma kortti (${ownBattleCard?.name ?? 'Kortti'})` : `Näytä omat kortit (${favoriteHeroes.length})`}</span>
                </button>
              ) : (
                <>
                  {deckMode === 'own' ? (
                    showStarterCta ? (
                      <button type="button" className="v2-starter-cta" disabled={busy} onClick={() => void claimStarter()}>
                        <strong>🎁 Avaa Starter-arkku</strong>
                        <small>Saat ilmaisen Usvavala-hahmokortin</small>
                      </button>
                    ) : requiresLogin ? (
                      <div className="v2-hand-empty">
                        <strong>Kirjaudu pelataksesi</strong>
                        <small>Valitse Twitch tai Kick oikeasta yläkulmasta</small>
                      </div>
                    ) : favoriteHeroes.length === 0 ? (
                      <div className="v2-hand-empty">
                        <strong>Ei suosikkikortteja valittuna (0/{favoriteLimit})</strong>
                        <small>Merkitse jopa {favoriteLimit} suosikkia ★ Korttipajassa nähdäksesi ne täällä.</small>
                        <button type="button" className="v2-btn-gold" onClick={() => onGoTo('workshop')}>
                          ★ Valitse suosikit Korttipajassa
                        </button>
                      </div>
                    ) : (
                      <div className={`v2-card-fan ${battleLayout === 'row' ? 'is-row' : 'is-fan'}`} data-count={favoriteHeroes.length}>
                        {favoriteHeroes.map((row, idx) => {
                          const isActive = row.hero.id === displayActiveHeroId
                          const isPicking = heroPickAnim?.id === row.hero.id
                          const isPrevActive = Boolean(heroPickAnim && heroPickAnim.prevId === row.hero.id && !isActive)
                          const printed = assembleCard(row.draft, row.condition)
                          const mid = (favoriteHeroes.length - 1) / 2
                          const tilt = battleLayout === 'fan' ? (idx - mid) * 3.6 : 0
                          const drop = battleLayout === 'fan' ? Math.abs(idx - mid) * 5 : 0
                          const cardStyle = {
                            '--rest-rot': `${tilt.toFixed(1)}deg`,
                            '--rest-y': `${drop.toFixed(0)}px`,
                            '--pick-dir': isPicking ? heroPickAnim.dir : 1,
                            transform: isActive ? undefined : `rotate(${tilt.toFixed(1)}deg) translateY(${drop.toFixed(0)}px)`,
                          } as CSSProperties
                          return (
                            <div
                              key={row.hero.id}
                              className={`v2-fan-card ${isActive ? 'is-active' : ''} ${isPicking ? 'is-picking-arc' : ''} ${isPrevActive ? 'is-prev-active' : ''}`}
                              style={cardStyle}
                              onClick={() => {
                                if (isActive) setInspectedCard({ card: printed, isOwn: true })
                                else void selectHero(row.hero.id, idx)
                              }}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  if (isActive) setInspectedCard({ card: printed, isOwn: true })
                                  else void selectHero(row.hero.id, idx)
                                }
                              }}
                              title={isActive ? 'Klikkaa tarkastellaksesi korttia' : `Valitse aktiiviseksi: ${row.hero.name}`}
                            >
                              {isActive && ownInRound && <span className="v2-card-badge">PÖYDÄLLÄ</span>}
                              {isActive && <span className="v2-edge-active-tag">Käytössä</span>}
                              <MiniHeroCard card={printed} active={false} disabled={false} showSlotHotspots />
                            </div>
                          )
                        })}
                      </div>
                    )
                  ) : (
                    /* Battle Mode Center: YOUR OWN CARD LARGE IN THE CENTER */
                    ownBattleCard ? (() => {
                      const ownIsTurn = Boolean(ownSlot && liveBattle?.activeActorId === ownSlot.id && battling)
                      const ownIsNext = Boolean(ownSlot && liveBattle?.nextActorId === ownSlot.id && battling)
                      const ownHp = ownBattleView?.hp ?? ownSlot?.startHp ?? ownBattleCard.condition.hp
                      const ownMaxHp = ownSlot?.maxHp ?? ownBattleCard.condition.maximum
                      const ownKo = ownSlot ? ownHp <= 0 : false
                      const activeStatuses = ownBattleView?.statuses ?? []
                      const statusKinds = new Set(activeStatuses.map((s) => s.kind))
                      const positiveAuraClass =
                        statusKinds.has('taunt') ? 'is-aura-taunt'
                          : statusKinds.has('shield') || statusKinds.has('defense') || statusKinds.has('partyShield') ? 'is-aura-shield'
                            : statusKinds.has('attack') || statusKinds.has('critical') || statusKinds.has('loot') || statusKinds.has('partyLoot') ? 'is-aura-buff'
                              : ''
                      const debuffAuraClass =
                        statusKinds.has('burn') ? 'is-aura-burn'
                          : statusKinds.has('poison') ? 'is-aura-poison'
                            : statusKinds.has('freeze') ? 'is-aura-freeze'
                              : statusKinds.has('web') ? 'is-aura-web'
                                : (statusKinds.has('stun') || statusKinds.has('blind') || statusKinds.has('fear') || statusKinds.has('emp') || statusKinds.has('link') || statusKinds.has('critDown') || statusKinds.has('paperwork')) ? 'is-aura-debuff'
                                  : ''
                      const burst = ownCardFx.burst
                      return (
                        <div
                          className={`v2-battle-own-center ${ownIsTurn ? 'is-turn' : ''} ${ownIsNext ? 'is-next' : ''} ${ownKo ? 'is-ko' : ''} ${burst ? `has-fx-${burst.kind}` : ''}`}
                          role="button"
                          tabIndex={0}
                          title={`Klikkaa tarkastellaksesi omaa korttiasi: ${ownBattleCard.name}`}
                          onClick={() => setInspectedCard({ card: ownBattleCard, isOwn: true })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setInspectedCard({ card: ownBattleCard, isOwn: true })
                            }
                          }}
                        >
                          {ownIsTurn ? (
                            <span className="v2-turn-badge">⚡ SINUN VUOROSI</span>
                          ) : ownIsNext ? (
                            <span className="v2-turn-badge is-next">⏭ SEURAAVANA VUOROSSA</span>
                          ) : ownInRound ? (
                            <span className="v2-card-badge">OMA KORTTI · PÖYDÄLLÄ</span>
                          ) : (
                            <span className="v2-card-badge">OMA KORTTI</span>
                          )}
                          <StatusBadgesRow statuses={activeStatuses} />
                          <div ref={ownCardStageRef} className="v2-own-card-fx-stage">
                            {battling && !ownKo && positiveAuraClass && (
                              <div className={`v2-own-fx-aura ${positiveAuraClass}`} aria-hidden="true" />
                            )}
                            {battling && !ownKo && debuffAuraClass && (
                              <div className={`v2-own-fx-debuff-aura ${debuffAuraClass}`} aria-hidden="true" />
                            )}
                            {burst && (
                              <div
                                key={burst.key}
                                className={`v2-own-fx-burst is-${burst.kind}`}
                                data-element={burst.element}
                                aria-hidden="true"
                              >
                                <span className="v2-own-fx-ring" />
                                <span className="v2-own-fx-sparks" />
                              </div>
                            )}
                            {ownCardFx.popups.length > 0 && (
                              <div className="v2-own-fx-popups" aria-hidden="true">
                                {ownCardFx.popups.map((p) => (
                                  <span key={p.id} className={`v2-own-fx-popup is-${p.tone}`}>
                                    {p.label}
                                  </span>
                                ))}
                              </div>
                            )}
                            <MiniHeroCard card={ownBattleCard} active={false} disabled={false} showSlotHotspots />
                          </div>
                          {ownSlot && (
                            <div className="v2-battle-card-bars">
                              <div className="v2-mini-hp"><i style={{ width: `${Math.max(0, Math.min(100, (ownHp / Math.max(1, ownMaxHp)) * 100))}%` }} /></div>
                              {ownBattleCard.hasUltimate && (
                                <div className="v2-mini-ult"><i style={{ width: `${Math.max(0, Math.min(100, ownLiveUlt))}%` }} /></div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })() : (
                      <div className="v2-hand-empty">
                        <strong>Ei omaa korttia taistelussa</strong>
                        <small>Valitse kortti Omat-tilasta ja liity raidiin</small>
                      </div>
                    )
                  )}
                  <button
                    type="button"
                    className="v2-center-collapse-btn"
                    onClick={() => setCenterCollapsed(true)}
                    title="Kutista kortit pois tieltä taistelun ajaksi"
                  >
                    ▾ Kutista kortit
                  </button>
                </>
              )}
            </div>

            {/* Right Actions + Battle Mode Boss Card Directly Above Right Buttons */}
            <div className="v2-dock-col is-right">
              {deckMode === 'battle' && showBossCard && round && (
                <div className="v2-battle-right-boss-stage">
                  <div
                    className="v2-battle-boss-slot"
                    role="button"
                    tabIndex={0}
                    title={`Klikkaa avataksesi bossikortti isona: ${round.bossName}`}
                    onClick={() => setInspectBossCard(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setInspectBossCard(true)
                      }
                    }}
                  >
                    <BossCard25D
                      bossId={round.bossId}
                      bossName={round.bossName}
                      bossHp={bossHp}
                      bossMaxHp={bossMaxHp}
                      bossResistances={round.bossResistances ?? []}
                      bossWeaknesses={round.bossWeaknesses ?? []}
                      chestMode={Boolean(rewarding && round.winner === 'party')}
                      activeBossSkill={activeBossAction?.skill}
                      activeBossSkillAt={activeBossAction?.at}
                    />
                  </div>
                </div>
              )}

              {deckMode === 'own' ? (
                <>
                  <button
                    type="button"
                    className={`v2-dock-btn ${drawer === 'packs' ? 'is-selected' : totalOwnedPacks > 0 ? 'is-chest' : 'is-chest-empty'}`}
                    disabled={requiresLogin || totalOwnedPacks <= 0 || openingPack}
                    title={totalOwnedPacks > 0 ? `Valitse ja avaa korttipakka (${totalOwnedPacks} kpl)` : 'Ei avaamattomia korttipakkoja'}
                    onClick={() => setDrawer((d) => (d === 'packs' ? null : 'packs'))}
                  >
                    <span>🃏 Avaa Korttipakka</span>
                    <em>{totalOwnedPacks}</em>
                  </button>
                  <button
                    type="button"
                    className="v2-dock-btn"
                    onClick={() => { setDrawer(null); onGoTo('workshop') }}
                    title="Siirry Korttipajaan varustelemaan ja valmistamaan kortteja"
                  >
                    <span>⚒ Korttipaja</span>
                  </button>
                  <button
                    type="button"
                    className={`v2-dock-btn ${personalChests > 0 ? 'is-chest' : 'is-chest-empty'}`}
                    disabled={busy || requiresLogin || personalChests <= 0}
                    title={personalChests > 0 ? `Avaa ${personalChests} henkilökohtaista arkkua` : 'Ei avaamattomia arkkuja (0/3)'}
                    onClick={() => void openChests()}
                  >
                    <span>🎁 {personalChests > 1 ? 'Avaa arkut' : 'Avaa arkku'}</span>
                    <em>{personalChests}/3</em>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={`v2-dock-btn ${selectedAction === 'guard' ? 'is-selected' : ''}`}
                    disabled={!canPickBattleAction}
                    title="Nosta kilpeä ja puolustusta seuraavaksi vuoroksi"
                    onClick={() => void chooseBattleAction('guard')}
                  >
                    <span>🛡 Puolustus</span>
                  </button>
                  <button
                    type="button"
                    className={`v2-dock-btn ${selectedAction === 'buff' ? 'is-selected' : ''}`}
                    disabled={!canPickBattleAction}
                    title="Anna koko ryhmälle +4 Hyökkäys ja +6% Kritti"
                    onClick={() => void chooseBattleAction('buff')}
                  >
                    <span>✨ Buffi</span>
                  </button>
                  <button
                    type="button"
                    className={`v2-dock-btn ${selectedAction === 'heal' ? 'is-selected' : ''} ${!ownHasHeal ? 'is-chest-empty' : ''}`}
                    disabled={!canPickBattleAction || !ownHasHeal}
                    title={ownHasHeal ? 'Paranna heikoimmassa kunnossa olevaa liittolaista' : 'Tällä kortilla ei ole parannustaitoa'}
                    onClick={() => void chooseBattleAction('heal')}
                  >
                    <span>💚 Parannus</span>
                    {!ownHasHeal && <em>—</em>}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </DraggablePanelV2>

      {/* BOTTOM-RIGHT STATUS PILL + QUICK TOGGLES (draggable + resizable) */}
      <DraggablePanelV2
        id="statusBar"
        label="Tilapalkki"
        className="v2-status-anchor"
        origin="bottom right"
        editMode={layoutEditMode}
      >
        <div className="v2-status-pill" role="status">
          {recruiting && round
            ? `VALITSE KORTTI · ${seconds}s · ${round.slots.length} korttia pöydällä`
            : battling && round
              ? `⚙ KIERROS KÄYNNISSÄ · ${displayBossName}`
              : rewarding && round
                ? (round.winner === 'party' ? '🏆 VOITTO · Palkinnot jaettu' : `☠ ${displayBossName} selvisi`)
                : `✧ HILJAINEN AREENA · ${deadline ? remaining : '–:––'}`}
        </div>

        <div className="v2-quick-pills">
          <button
            type="button"
            className={`v2-qpill ${settings.showChat ? 'is-on' : ''}`}
            title={settings.showChat ? 'Piilota chat' : 'Näytä chat'}
            onClick={() => updateUiSettings({ showChat: !settings.showChat })}
          >
            💬
          </button>
          <button
            type="button"
            className={`v2-qpill ${settings.showCombatLog ? 'is-on' : ''}`}
            title={settings.showCombatLog ? 'Piilota taisteluloki' : 'Näytä taisteluloki'}
            onClick={() => updateUiSettings({ showCombatLog: !settings.showCombatLog })}
          >
            📜
          </button>
          <button
            type="button"
            className={`v2-qpill ${deckMode === 'battle' ? 'is-on' : ''}`}
            onClick={() => { setDeckMode('battle'); setLogFilter('all') }}
          >
            👥 Koko ryhmä ({round?.slots.length ?? 0})
          </button>
          <button
            type="button"
            className={`v2-qpill ${deckMode === 'own' ? 'is-on' : ''}`}
            onClick={() => { setDeckMode('own'); setLogFilter('own') }}
          >
            🛡 Oma hahmo ({ownLogCount})
          </button>
        </div>
      </DraggablePanelV2>

      {/* 3D TREASURE CHEST SKY-DROP, ROCK IMPACT, LIGHT PILLAR & BOXLESS LOOT FLY-OUT */}
      {chestModal && (() => {
        const rockShards = [
          { dx: -175, dy: -82, rot: -145, size: 22, delay: 0 },
          { dx: -130, dy: -115, rot: -92, size: 15, delay: 20 },
          { dx: -95, dy: -55, rot: -210, size: 18, delay: 40 },
          { dx: -210, dy: -42, rot: -175, size: 14, delay: 30 },
          { dx: -62, dy: -128, rot: -65, size: 12, delay: 10 },
          { dx: 68, dy: -124, rot: 78, size: 13, delay: 15 },
          { dx: 112, dy: -62, rot: 195, size: 19, delay: 35 },
          { dx: 148, dy: -108, rot: 128, size: 16, delay: 20 },
          { dx: 188, dy: -74, rot: 162, size: 23, delay: 0 },
          { dx: 220, dy: -38, rot: 215, size: 13, delay: 45 },
          { dx: -152, dy: -26, rot: -120, size: 11, delay: 55 },
          { dx: 164, dy: -24, rot: 140, size: 11, delay: 50 },
        ]
        const stardustMotes = Array.from({ length: 18 }, (_, i) => ({
          left: 28 + ((i * 23) % 44),
          delay: (i * 190) % 2400,
          dur: 1700 + ((i * 271) % 1300),
          size: 3 + (i % 4) * 1.6,
          drift: ((i % 2 === 0 ? 1 : -1) * (10 + (i * 7) % 26)),
        }))
        const resolvePackTarget = (item: ChestLootEntry): OwnedPackEntry | null => {
          if (item.kind === 'coin') return null
          const found = ownedPacks.find((p) => p.packId === item.kind || p.artId === item.kind)
          if (found) return found
          return {
            key: item.kind === 'usvavala' ? `h:${item.kind}` : `b:${item.kind}`,
            packId: item.kind,
            artId: item.kind,
            name: item.kind === 'usvavala' ? 'Usvavala' : item.kind === 'weapons' ? 'Arsenal' : 'Equipment',
            subtitle: item.label,
            kind: item.kind === 'usvavala' ? 'hero' : 'booster',
            count: 1,
          }
        }
        const totalItems = chestModal.items.length
        return (
          <div
            className={`v2-chest-modal-backdrop is-${chestModal.stage}`}
            role="dialog"
            aria-modal="true"
            aria-label="Arkun avaus"
            onClick={(e) => {
              if (e.target === e.currentTarget && chestModal.stage === 'open') setChestModal(null)
            }}
          >
            <div className={`v2-chest-modal-shell is-${chestModal.stage}`}>
              <div className={`v2-chest-drop-stage is-${chestModal.stage}`}>
                {/* Upward golden light beam & rising stardust from inside the open chest */}
                {chestModal.stage === 'open' && (
                  <>
                    <div className="v2-chest-light-pillar" aria-hidden="true" />
                    <div className="v2-chest-stardust" aria-hidden="true">
                      {stardustMotes.map((m, idx) => (
                        <span
                          key={idx}
                          className="v2-chest-stardust-mote"
                          style={{
                            left: `${m.left}%`,
                            width: `${m.size}px`,
                            height: `${m.size}px`,
                            animationDelay: `${m.delay}ms`,
                            animationDuration: `${m.dur}ms`,
                            '--sd-drift': `${m.drift}px`,
                          } as CSSProperties}
                        />
                      ))}
                    </div>
                  </>
                )}

                {/* Ground slam shockwaves, dust & flying rocks on impact! */}
                {(chestModal.stage === 'impact' || chestModal.stage === 'open') && (
                  <>
                    <div className="v2-chest-impact-ring" aria-hidden="true" />
                    <div className="v2-chest-impact-ring is-second" aria-hidden="true" />
                    <div className="v2-chest-dust-cloud" aria-hidden="true" />
                    <div className="v2-chest-rocks" aria-hidden="true">
                      {rockShards.map((r, idx) => (
                        <span
                          key={idx}
                          className="v2-chest-rock"
                          style={{
                            width: `${r.size}px`,
                            height: `${Math.round(r.size * 0.78)}px`,
                            animationDelay: `${r.delay}ms`,
                            '--rk-dx': `${r.dx}px`,
                            '--rk-dy': `${r.dy}px`,
                            '--rk-rot': `${r.rot}deg`,
                          } as CSSProperties}
                        />
                      ))}
                    </div>
                  </>
                )}

                <div className={`v2-chest-3d-body is-${chestModal.stage}`}>
                  <Suspense fallback={null}>
                    <LootChestVisual
                      open={chestModal.stage === 'open'}
                      hideInteriorReward
                      chestScale={1.38}
                      dramaticBeam={false}
                      onReady={() => {
                        setChestModal((cur) => (cur && cur.stage === 'loading' ? { ...cur, stage: 'dropping' } : cur))
                      }}
                    />
                  </Suspense>
                </div>
              </div>

              {chestModal.stage === 'open' && (
                <div className="v2-chest-loot-reveal">
                  <h3>{chestModal.count > 1 ? `✨ Avasit ${chestModal.count} arkkua!` : '✨ Arkku avattu!'}</h3>
                  <div className="v2-chest-loot-cards">
                    {chestModal.items.map((item, idx) => {
                      const packTarget = resolvePackTarget(item)
                      const mid = (totalItems - 1) / 2
                      const fromX = Math.round((mid - idx) * 145)
                      const openThisPack = () => {
                        if (!packTarget) return
                        setChestModal(null)
                        setOpenPackTarget(packTarget)
                      }
                      return (
                        <div
                          key={`${item.kind}-${idx}`}
                          className={`v2-chest-loot-item is-${item.kind}${packTarget ? ' is-clickable-pack' : ''}`}
                          style={{
                            '--fly-from-x': `${fromX}px`,
                            animationDelay: `${idx * 130}ms`,
                          } as CSSProperties}
                        >
                          {item.kind === 'coin' ? (
                            <div className="v2-chest-coin-stage">
                              <span className="v2-chest-coin-halo" aria-hidden="true" />
                              <PirstaleCoinIcon size={168} className="v2-chest-p-coin" />
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="v2-chest-pack-stage"
                              onClick={openThisPack}
                              title={`Avaa ${item.label}`}
                            >
                              <span className="v2-chest-pack-orbit" aria-hidden="true" />
                              <span className="v2-chest-pack-glow" aria-hidden="true" />
                              <img src={packArt(item.kind)} alt={item.label} className="v2-chest-pack-img" />
                            </button>
                          )}
                          <strong>{item.label}</strong>
                          {packTarget && (
                            <button
                              type="button"
                              className="v2-btn-gold v2-chest-item-open-btn"
                              onClick={openThisPack}
                            >
                              Avaa
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <div className="v2-inspect-actions">
                    <button type="button" className="v2-btn-obsidian" onClick={() => setChestModal(null)}>
                      Sulje
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {/* CARD PACK OPENING MODAL (exact same flip-and-slide animation as Varasto!) */}
      {openPackTarget && (
        <PackOpeningModal
          packId={openPackTarget.artId}
          name={openPackTarget.name}
          remainingCount={ownedPacks.find((p) => p.key === openPackTarget.key)?.count ?? 0}
          onCut={() => cutBattlePack(openPackTarget)}
          onClose={() => { if (!openingPack) setOpenPackTarget(null) }}
          onCollect={() => setOpenPackTarget(null)}
        />
      )}

      {/* POST-BATTLE END SUMMARY MODAL (Top 3 Podium + Participant Damage & Loot Table) */}
      {showCombatReport && reportRound && (
        <div
          className="v2-combat-report-backdrop"
          role="dialog"
          aria-modal="false"
          aria-label="Taistelun lopputulokset"
        >
          <Suspense fallback={null}>
            <CombatReportModal round={reportRound} onClose={closeCombatReport} />
          </Suspense>
        </div>
      )}

      {/* BOSS CARD FULL-SIZE INSPECT MODAL */}
      {inspectBossCard && round && showBossCard && (
        <div
          className="v2-inspect-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={round.bossName}
          onClick={(e) => { if (e.target === e.currentTarget) setInspectBossCard(false) }}
        >
          <div className="v2-inspect-shell v2-boss-inspect-shell">
            <BossCard25D
              bossId={round.bossId}
              bossName={round.bossName}
              bossHp={bossHp}
              bossMaxHp={bossMaxHp}
              bossResistances={round.bossResistances ?? []}
              bossWeaknesses={round.bossWeaknesses ?? []}
              chestMode={Boolean(rewarding && round.winner === 'party')}
              activeBossSkill={activeBossAction?.skill}
              activeBossSkillAt={activeBossAction?.at}
            />
            <div className="v2-inspect-actions">
              <button type="button" className="v2-btn-obsidian" onClick={() => setInspectBossCard(false)}>
                Sulje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL HERO CARD INSPECT LIGHTBOX (Own & Other Players' Cards — Extra Large!) */}
      {inspectedCard && (
        <div
          className="v2-inspect-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={inspectedCard.card.name}
          onClick={(e) => { if (e.target === e.currentTarget) setInspectedCard(null) }}
        >
          <div className="v2-inspect-shell">
            {inspectedCard.ownerName && (
              <div className="v2-inspect-owner-pill">👤 {inspectedCard.ownerName}</div>
            )}
            <HeroCard card={inspectedCard.card} fusion={0} target={inspectRef} />
            <div className="v2-inspect-actions">
              {inspectedCard.isOwn && (
                <button type="button" className="v2-btn-gold" onClick={() => { setInspectedCard(null); onGoTo('workshop') }}>
                  ✎ Muokkaa Korttipajassa
                </button>
              )}
              <button type="button" className="v2-btn-obsidian" onClick={() => setInspectedCard(null)}>
                Sulje
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
