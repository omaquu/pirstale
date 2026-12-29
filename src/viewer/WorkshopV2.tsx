import {useUniqueMaterial, UniqueMaterial} from './UniqueMaterial'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { assembleCard, elements, type AwakenedGearCard, type Card, type HiddenStatValues, type PracticeTable } from '../cards/card'
import { faceSize, type CardStatDeltas } from '../cards/face'
import { paintCardBack } from '../overlay/textures'
import {
  allConsumables,
  canEquipSlot,
  cardStats,
  collection,
  equipment,
  formatUpgradeCountdown,
  formatUpgradeDuration,
  freshCondition,
  gearAwakenRules,
  gearHiddenQuality,
  GOLD_REPAIR_PER_USE,
  hasHiddenStats,
  heroPowerScore,
  heroUpgradeLevel,
  itemHiddenStatSpec,
  itemTier,
  maxGearSlotsForTier,
  maxUpgradeLevelForTier,
  maxUsesForTier,
  nextUnlockedSlotFor,
  rarity,
  readDraft,
  slotLabels,
  slots,
  starterDraft,
  upgradeChanceRange,
  upgradeDurationMs,
  upgradeSlotCostCoins,
  weaponCards,
  weapons,
  type Draft,
} from '../cards/equipment.mjs'
import { addUpgradeStats, heroAffinityOf, heroBonuses, heroRoles, heroTraits, tiers, upgradeStatRangesFor } from '../cards/heroes.mjs'
import { heroRarityPerk, itemRarityPerk, rarityPerkText } from '../cards/rarityPerks.mjs'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession } from '../player/account'
import {
  WORKSHOP_TRAY_EVENT,
  addGearToWorkshop,
  addHeroesToWorkshop,
  loadWorkshopTray,
  removeGearFromWorkshop,
  removeHeroesFromWorkshop,
  type WorkshopTray,
} from '../player/workshopTray'
import { gold } from '../player/MarketScenes'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from './EquipmentCardFace'
import { HeroCard, MiniHeroCard } from './HeroCard'
import { CardProvenancePanel } from './CardProvenancePanel'
import { FusionLightningVfx, type FusionVfxBurst, type FusionVfxBurstKind, type FusionVfxMode, type FusionVfxPalette } from './FusionLightningVfx'
import { FusionArrowFlowShader } from './FusionArrowFlowShader'
import { favoriteLimit, loadCollection, persist, type Save } from './playerProfile'
import './workshopV2.css'

function tierToVfxPalette(tier?: number | string | null): FusionVfxPalette {
  if (tier === 5 || tier === 'unique') return 'unique'
  if (tier === 4 || tier === 'legendary') return 'legendary'
  if (tier === 3 || tier === 'epic') return 'epic'
  if (tier === 2 || tier === 'rare') return 'rare'
  if (tier === 1 || tier === 0 || tier === 'common' || tier === 'uncommon') return 'common'
  return 'arcane'
}

const basePath = import.meta.env.BASE_URL

function SacrificeCardBack({ card }: { card: Card }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    paintCardBack(ctx, card, 0, 1, () => {
      const retry = canvasRef.current?.getContext('2d')
      if (retry) paintCardBack(retry, card, 0, 1)
    })
  }, [card])
  return (
    <canvas
      ref={canvasRef}
      width={faceSize.width}
      height={faceSize.height}
      className="wv2-sac-cardback-canvas"
      aria-hidden="true"
    />
  )
}

type SpecialBadge = {
  key: string
  tone: 'lit' | 'aura' | 'synergy' | 'debuff'
  icon: string
  label: string
  value: string
  description: string
  sources: string[]
}

function buildSpecialBadges(draft: Draft): { badges: SpecialBadge[]; power: number } {
  const stats = cardStats(draft)
  const power = heroPowerScore(draft)
  const hero = draft.hero
  const baseTier = Number(hero?.tier ?? 0)
  const tierLabel = tiers[baseTier]?.label ?? 'Common'
  const mods = heroBonuses(hero)
  const weapon = weapons.find((w) => w.id === draft.weapon) ?? null
  const awMods = (draft as Draft & { awakenedMods?: Record<string, Record<string, number>> }).awakenedMods ?? {}
  const equippedParts = slots
    .map((slot) => {
      const id = draft.parts?.[slot]
      const item = id ? equipment[slot].find((e) => e.id === id) ?? null : null
      return item ? { slot, item } : null
    })
    .filter((entry): entry is { slot: (typeof slots)[number]; item: (typeof equipment)[(typeof slots)[number]][number] } => Boolean(entry))

  const cloth = equippedParts.find((e) => e.slot === 'clothing')?.item as (EquipmentItem & { partyShield?: number; partyLootQuantity?: number }) | undefined
  const partyShield = cloth?.partyShield ?? 0
  const partyLootQuantity = cloth?.partyLootQuantity ?? 0

  const badges: SpecialBadge[] = []

  // Collect positive stat sources and debuff sources across hero, weapon & equipment
  const dodgeSources: string[] = ['Perusväistö +4 %']
  if (stats.speed > 6) {
    const spdBonus = ((stats.speed - 6) * 1.5).toFixed(1).replace('.0', '').replace('.', ',')
    dodgeSources.push(`Nopeus (${stats.speed}) +${spdBonus} %`)
  }
  const doubleSources: string[] = []
  if (mods.doubleAttack > 0) doubleSources.push(`${tierLabel}-hahmon perusbonus +${mods.doubleAttack} %`)
  const lootSources: string[] = []
  if (mods.lootLuck > 0) lootSources.push(`${hero?.name ?? 'Hahmo'} (Aarteenmetsästäjä) +${mods.lootLuck} %`)
  const raritySources: string[] = []
  if (mods.rarityFind > 0) raritySources.push(`${hero?.name ?? 'Hahmo'} (Aarteenmetsästäjä) +${mods.rarityFind} %`)
  const startShieldSources: string[] = []
  const guaranteedCritSources: string[] = []
  const missSources: string[] = []

  let speedDebuffTotal = 0
  const speedDebuffSources: string[] = []
  let dodgeDebuffTotal = 0
  const dodgeDebuffSources: string[] = []
  let critDebuffTotal = 0
  const critDebuffSources: string[] = []
  let hpDebuffMult = 1
  const hpDebuffSources: string[] = []

  // Hero rarity perk
  const hPerk = heroRarityPerk(baseTier)
  if (hPerk?.stats?.startShield) startShieldSources.push(`${tierLabel}-hahmo +${hPerk.stats.startShield}`)
  if (hPerk?.healthPercent && hPerk.healthPercent < 0) {
    hpDebuffMult *= 1 + hPerk.healthPercent / 100
    hpDebuffSources.push(`${tierLabel}-hahmo ${hPerk.healthPercent} %`)
  }

  // Weapon awakened stats & perks
  if (weapon) {
    const awW = awMods.weapon
    if (awW?.dodge) dodgeSources.push(`Päivitetty ${weapon.label} +${awW.dodge} %`)
    if (awW?.doubleAttack) doubleSources.push(`Päivitetty ${weapon.label} +${awW.doubleAttack} %`)
    if (awW?.lootLuck) lootSources.push(`Päivitetty ${weapon.label} +${awW.lootLuck} %`)
    if (awW?.rarityFind) raritySources.push(`Päivitetty ${weapon.label} +${awW.rarityFind} %`)
    if (awW?.shieldGrant) startShieldSources.push(`Päivitetty ${weapon.label} +${awW.shieldGrant}`)
    if (weapon.speed < 0) {
      speedDebuffTotal += weapon.speed
      speedDebuffSources.push(`${weapon.label} ${weapon.speed}`)
    }
    const wPerk = itemRarityPerk(weapon.id)
    if (wPerk?.stats?.dodge) {
      if (wPerk.stats.dodge > 0) dodgeSources.push(`${weapon.label} +${wPerk.stats.dodge} %`)
      else {
        dodgeSources.push(`${weapon.label} −${Math.abs(wPerk.stats.dodge)} %`)
        dodgeDebuffTotal += wPerk.stats.dodge
        dodgeDebuffSources.push(`${weapon.label} −${Math.abs(wPerk.stats.dodge)} %`)
      }
    }
    if (wPerk?.stats?.doubleAttack && wPerk.stats.doubleAttack > 0) doubleSources.push(`${weapon.label} +${wPerk.stats.doubleAttack} %`)
    if (wPerk?.stats?.lootLuck && wPerk.stats.lootLuck > 0) lootSources.push(`${weapon.label} +${wPerk.stats.lootLuck} %`)
    if (wPerk?.stats?.rarityFind && wPerk.stats.rarityFind > 0) raritySources.push(`${weapon.label} +${wPerk.stats.rarityFind} %`)
    if (wPerk?.stats?.startShield && wPerk.stats.startShield > 0) startShieldSources.push(`${weapon.label} +${wPerk.stats.startShield}`)
    if (wPerk?.stats?.speed && wPerk.stats.speed < 0) {
      speedDebuffTotal += wPerk.stats.speed
      speedDebuffSources.push(`${weapon.label} −${Math.abs(wPerk.stats.speed)}`)
    }
    if (wPerk?.stats?.critical && wPerk.stats.critical < 0) {
      critDebuffTotal += wPerk.stats.critical
      critDebuffSources.push(`${weapon.label} −${Math.abs(wPerk.stats.critical)} %`)
    }
    if (wPerk?.guaranteedCritical) guaranteedCritSources.push(weapon.label)
    if (wPerk?.missChance) missSources.push(`${weapon.label} (${wPerk.missChance} %)`)
    if (wPerk?.healthPercent && wPerk.healthPercent < 0) {
      hpDebuffMult *= 1 + wPerk.healthPercent / 100
      hpDebuffSources.push(`${weapon.label} ${wPerk.healthPercent} %`)
    }
  }

  // Equipment awakened stats, built-in heavy armor penalties & rarity perks
  for (const { slot, item } of equippedParts) {
    const awS = awMods[slot]
    if (awS?.dodge) dodgeSources.push(`Päivitetty ${item.label} +${awS.dodge} %`)
    if (awS?.doubleAttack) doubleSources.push(`Päivitetty ${item.label} +${awS.doubleAttack} %`)
    if (awS?.lootLuck) lootSources.push(`Päivitetty ${item.label} +${awS.lootLuck} %`)
    if (awS?.rarityFind) raritySources.push(`Päivitetty ${item.label} +${awS.rarityFind} %`)
    if (awS?.shieldGrant) startShieldSources.push(`Päivitetty ${item.label} +${awS.shieldGrant}`)
    if (slot === 'clothing' && item.id === 'armor') {
      speedDebuffTotal -= 2
      speedDebuffSources.push(`${item.label} −2`)
      dodgeDebuffTotal -= 4
      dodgeDebuffSources.push(`${item.label} −4 %`)
      dodgeSources.push(`${item.label} −4 %`)
    }
    const p = itemRarityPerk(item.id)
    if (!p) continue
    if (p.stats?.dodge) {
      if (p.stats.dodge > 0) dodgeSources.push(`${item.label} +${p.stats.dodge} %`)
      else {
        dodgeSources.push(`${item.label} −${Math.abs(p.stats.dodge)} %`)
        dodgeDebuffTotal += p.stats.dodge
        dodgeDebuffSources.push(`${item.label} −${Math.abs(p.stats.dodge)} %`)
      }
    }
    if (p.stats?.doubleAttack && p.stats.doubleAttack > 0) doubleSources.push(`${item.label} +${p.stats.doubleAttack} %`)
    if (p.stats?.lootLuck && p.stats.lootLuck > 0) lootSources.push(`${item.label} +${p.stats.lootLuck} %`)
    if (p.stats?.rarityFind && p.stats.rarityFind > 0) raritySources.push(`${item.label} +${p.stats.rarityFind} %`)
    if (p.stats?.startShield && p.stats.startShield > 0) startShieldSources.push(`${item.label} +${p.stats.startShield}`)
    if (p.stats?.speed && p.stats.speed < 0) {
      speedDebuffTotal += p.stats.speed
      speedDebuffSources.push(`${item.label} −${Math.abs(p.stats.speed)}`)
    }
    if (p.stats?.critical && p.stats.critical < 0) {
      critDebuffTotal += p.stats.critical
      critDebuffSources.push(`${item.label} −${Math.abs(p.stats.critical)} %`)
    }
    if (p.guaranteedCritical) guaranteedCritSources.push(item.label)
    if (p.missChance) missSources.push(`${item.label} (${p.missChance} %)`)
    if (p.healthPercent && p.healthPercent < 0) {
      hpDebuffMult *= 1 + p.healthPercent / 100
      hpDebuffSources.push(`${item.label} ${p.healthPercent} %`)
    }
  }

  // Only include active (> 0) positive special stats
  if (stats.dodge > 0) {
    badges.push({
      key: 'dodge',
      tone: 'lit',
      icon: '🌀',
      label: 'Väistö',
      value: `${stats.dodge}%`,
      description: 'Mahdollisuus väistää bossin isku kokonaan ilman vahinkoa (maksimi 45 %). Nopeus yli 6 kasvattaa väistöä automaattisesti (+1,5 % / piste).',
      sources: dodgeSources,
    })
  }
  if (stats.doubleAttack > 0) {
    badges.push({
      key: 'doubleAttack',
      tone: 'lit',
      icon: '⚔⚔',
      label: 'Tuplaisku',
      value: `${stats.doubleAttack}%`,
      description: 'Mahdollisuus lyödä kahdesti samalla vuorolla perusiskulla (maksimi 75 %).',
      sources: doubleSources,
    })
  }
  if (stats.lootLuck > 0) {
    badges.push({
      key: 'lootLuck',
      tone: 'lit',
      icon: '🍀',
      label: 'Saalisonni',
      value: `+${stats.lootLuck}%`,
      description: 'Kasvattaa bossiraideista saatavan saaliin ja palkintojen määrää.',
      sources: lootSources,
    })
  }
  if (stats.rarityFind > 0) {
    badges.push({
      key: 'rarityFind',
      tone: 'lit',
      icon: '💎',
      label: 'Harvinaisuus',
      value: `+${stats.rarityFind}%`,
      description: 'Parantaa mahdollisuutta löytää harvinaisempia kortteja (Rare, Epic, Legendary, Unique) palkinnoista ja korttipakoista.',
      sources: raritySources,
    })
  }
  if (stats.startShield > 0) {
    badges.push({
      key: 'startShield',
      tone: 'lit',
      icon: '🛡',
      label: 'Aloituskilpi',
      value: `+${stats.startShield}`,
      description: 'Antaa hahmolle ylimääräisen suojakilven heti bossiraidin alussa ennen ensimmäistä hyökkäystä.',
      sources: startShieldSources,
    })
  }
  if (partyShield > 0) {
    badges.push({
      key: 'partyShield',
      tone: 'aura',
      icon: '🔰',
      label: 'Ryhmäkilpi',
      value: `+${partyShield}`,
      description: 'Antaa koko raidijoukkueelle lisäkilpeä taistelun alussa — suojaa myös muita pelaajia.',
      sources: cloth ? [cloth.label] : [],
    })
  }
  if (partyLootQuantity > 0) {
    badges.push({
      key: 'partyLoot',
      tone: 'aura',
      icon: '🎁',
      label: 'Ryhmäsaalis',
      value: `+${partyLootQuantity}%`,
      description: 'Kasvattaa koko raidijoukkueen saalismäärää voitetun bossiraidin palkinnoissa.',
      sources: cloth ? [cloth.label] : [],
    })
  }
  if (stats.guaranteedCritical) {
    badges.push({
      key: 'guaranteedCrit',
      tone: 'aura',
      icon: '🎯',
      label: 'Varma kritti',
      value: '',
      description: 'Jokainen osuva perusisku tekee automaattisesti kriittisen osuman.',
      sources: guaranteedCritSources,
    })
  }
  if (stats.synergy) {
    badges.push({
      key: 'synergy',
      tone: 'synergy',
      icon: '✦',
      label: stats.synergy,
      value: '',
      description: 'Aseen rooli vastaa hahmon luontaista roolia — antaa pysyvän lisäbonuksen kortin päästatseihin.',
      sources: weapon ? [`${weapon.label} (${weapon.role})`] : [],
    })
  }

  // Active debuffs / drawbacks (always shown when present)
  if (stats.missChance > 0) {
    badges.push({
      key: 'missChance',
      tone: 'debuff',
      icon: '⚠',
      label: 'Hutiriski',
      value: `${stats.missChance}%`,
      description: 'Mahdollisuus, että perusisku menee ohi bossista eikä tee lainkaan vahinkoa.',
      sources: missSources,
    })
  }
  if (hpDebuffMult < 1) {
    const pctLoss = Math.round((1 - hpDebuffMult) * 100)
    badges.push({
      key: 'hpDebuff',
      tone: 'debuff',
      icon: '💔',
      label: 'Maksimi-HP',
      value: `−${pctLoss}%`,
      description: 'Pienentää kortin maksimi-HP:ta prosentuaalisesti vastapainona harvinaisen kortin vahvoille bonuksille.',
      sources: hpDebuffSources,
    })
  }
  if (speedDebuffTotal < 0) {
    badges.push({
      key: 'speedDebuff',
      tone: 'debuff',
      icon: '🐢',
      label: 'Nopeus',
      value: `−${Math.abs(speedDebuffTotal)}`,
      description: 'Hidastaa kortin vuorojärjestystä raidissa ja voi pienentää nopeudesta saatavaa väistöbonusta.',
      sources: speedDebuffSources,
    })
  }
  if (dodgeDebuffTotal < 0) {
    badges.push({
      key: 'dodgeDebuff',
      tone: 'debuff',
      icon: '⬇',
      label: 'Väistö',
      value: `−${Math.abs(dodgeDebuffTotal)}%`,
      description: 'Raskas tai erikoisvaruste heikentää kortin väistömahdollisuutta (laskettu jo mukaan kokonaisväistöön).',
      sources: dodgeDebuffSources,
    })
  }
  if (critDebuffTotal < 0) {
    badges.push({
      key: 'critDebuff',
      tone: 'debuff',
      icon: '⬇',
      label: 'Kritti',
      value: `−${Math.abs(critDebuffTotal)}%`,
      description: 'Heikentää kriittisen osuman todennäköisyyttä (laskettu jo mukaan kortin krittiin).',
      sources: critDebuffSources,
    })
  }

  return { badges, power }
}

function HeroSpecialsBar({ draft, maxWidth }: { draft: Draft; maxWidth?: number }) {
  const { badges, power } = useMemo(() => buildSpecialBadges(draft), [draft])
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const hovered = hoveredKey ? badges.find((b) => b.key === hoveredKey) ?? null : null

  return (
    <div
      className="wv2-hero-specials"
      style={maxWidth ? { maxWidth } : undefined}
      aria-label="Valitun kortin erikoisstatsit, buffit ja debuffit"
      onMouseLeave={() => setHoveredKey(null)}
    >
      {hovered && (
        <div className={`wv2-special-tooltip is-${hovered.tone}`} role="tooltip">
          <div className="wv2-special-tooltip-head">
            <span>{hovered.icon} {hovered.label}{hovered.value ? ` ${hovered.value}` : ''}</span>
            <small>{hovered.tone === 'debuff' ? 'Debuff' : 'Aktiivinen etu'}</small>
          </div>
          <p>{hovered.description}</p>
          {hovered.sources.length > 0 && (
            <div className="wv2-special-tooltip-src">
              <strong>Lähteet:</strong> {hovered.sources.join(' · ')}
            </div>
          )}
        </div>
      )}
      <div className="wv2-hero-specials-head">
        <span>✦ Erikoisstatsit &amp; buffit <em className="wv2-specials-hint">(valitse kuvake)</em></span>
        <strong>⚡ Voima {power}</strong>
      </div>
      <div className="wv2-hero-specials-grid">
        {badges.length === 0 ? (
          <span className="wv2-special-empty">Ei aktiivisia erikoisstatseja tai debuffeja</span>
        ) : badges.map((b) => (
          <button
            key={b.key}
            type="button"
            className={`wv2-special-chip is-${b.tone} ${hoveredKey === b.key ? 'is-hovered' : ''}`}
            onMouseEnter={() => setHoveredKey(b.key)}
            onClick={() => setHoveredKey(b.key)}
            onFocus={() => setHoveredKey(b.key)}
            onBlur={() => setHoveredKey((cur) => (cur === b.key ? null : cur))}
          >
            <span className="wv2-special-chip-ico" aria-hidden="true">{b.icon}</span>
            <span>{b.label}</span>
            {b.value && <b>{b.value}</b>}
          </button>
        ))}
      </div>
    </div>
  )
}

type SubTab = 'workshop' | 'fusion'
type CatalogFilter = 'all' | 'heroes' | 'weapons' | 'gear'
type SlotFilter = 'all' | 'weapon' | (typeof slots)[number]
type SortMode = 'default' | 'power' | 'rarity' | 'name' | 'uses'
type GroupSortMode = 'power' | 'upgrade' | 'hp' | 'attack' | 'shield' | 'heal'

type FusionBase =
  | { kind: 'hero'; heroId: string }
  | { kind: 'gear_raw'; itemId: string }
  | { kind: 'gear_awakened'; awakenedId: string }
  | null

type GearForgeOutcome = {
  kind: 'awaken' | 'reroll'
  succeeded: boolean
  itemId: string
  itemLabel: string
  chance: number
  cost: number
  copiesConsumed: number
  prevStats?: HiddenStatValues
  card: AwakenedGearCard | null
}

type UpgradeOutcome = {
  succeeded: boolean
  heroName: string
  prevLevel: number
  newLevel: number
  chance: number
  cost: number
  unlockedSlotLabel?: string | null
}

export default function WorkshopV2({
  state,
  save,
  connected,
  onStateChange,
  onSaveChange,
}: {
  state?: PracticeTable
  save: Save
  connected: boolean
  onStateChange: (next: PracticeTable) => void
  onSaveChange: (updater: Save | ((current: Save) => Save)) => void
}) {
  const [subTab, setSubTab] = useState<SubTab>(() => location.hash === '#workshop/fusion' ? 'fusion' : 'workshop')
  const workbench = useRef<HTMLDivElement>(null)
  const jumpTo = (selector: string) => workbench.current?.querySelector(selector)?.scrollIntoView({ block: 'start', inline: 'nearest' })
  useLayoutEffect(() => {
    if (window.matchMedia('(max-width: 1024px)').matches) {
      workbench.current?.closest('[data-room-menu]')?.scrollTo(0, 0)
    }
  }, [subTab])
  const [workshopTray, setWorkshopTray] = useState<WorkshopTray>(() => loadWorkshopTray(save.profile))
  const [catalogSource, setCatalogSource] = useState<'workbench' | 'vault'>(() => {
    const initial = loadWorkshopTray(save.profile)
    return initial.heroes.length > 0 || initial.gear.length > 0 ? 'workbench' : 'vault'
  })
  const [filter, setFilter] = useState<CatalogFilter>('all')
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [rarityFilter, setRarityFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [elementFilter, setElementFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<SortMode>('default')
  const [groupModal, setGroupModal] = useState<{ name: string; tier: number } | null>(null)
  const [groupSortBy, setGroupSortBy] = useState<GroupSortMode>('power')
  const [fusionBase, setFusionBase] = useState<FusionBase>(null)
  const [sacrificeId, setSacrificeId] = useState<string>('')
  const [gearSacrificeReady, setGearSacrificeReady] = useState<boolean>(false)
  const [gearOutcome, setGearOutcome] = useState<GearForgeOutcome | null>(null)
  const [pendingEquip, setPendingEquip] = useState<EquipmentItem | null>(null)
  const [pendingAwakened, setPendingAwakened] = useState<AwakenedGearCard | null>(null)
  const [hoveredEquip, setHoveredEquip] = useState<{ item: EquipmentItem; awakened: AwakenedGearCard | null } | null>(null)
  const [inspectHeroId, setInspectHeroId] = useState<string | null>(null)
  const [dragFavIndex, setDragFavIndex] = useState<number | null>(null)
  const [dragOverFavIndex, setDragOverFavIndex] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [fusionTick, setFusionTick] = useState(0)
  const [status, setStatus] = useState('')
  const [lastUpgrade, setLastUpgrade] = useState<UpgradeOutcome | null>(null)
  const [dragOverBase, setDragOverBase] = useState(false)
  const [dragOverSac, setDragOverSac] = useState(false)
  const [forgeNow, setForgeNow] = useState(() => Date.now())
  const [trashingTorn, setTrashingTorn] = useState(false)
  const [liveGaugePct, setLiveGaugePct] = useState<number>(0)
  const [liveGaugeNorm, setLiveGaugeNorm] = useState<number>(0.5)
  const liveGaugeRef = useRef<number>(0)
  const gaugeBarFillRef = useRef<HTMLDivElement>(null)
  const gaugeStarRef = useRef<SVGSVGElement>(null)
  const [rollReveal, setRollReveal] = useState<{
    base: number
    locked: boolean
    finalChance: number | null
  } | null>(null)
  const [vfxBurst, setVfxBurst] = useState<FusionVfxBurst | null>(null)
  const [vfxImpact, setVfxImpact] = useState<FusionVfxBurstKind | null>(null)
  const vfxImpactTimerRef = useRef<number | null>(null)
  const triggerVfxBurst = (kind: FusionVfxBurstKind) => {
    setVfxBurst({ kind, seq: Date.now() + Math.random() })
    setVfxImpact(kind)
    if (vfxImpactTimerRef.current) window.clearTimeout(vfxImpactTimerRef.current)
    vfxImpactTimerRef.current = window.setTimeout(() => {
      setVfxImpact(null)
      vfxImpactTimerRef.current = null
    }, 900)
  }
  useEffect(() => () => {
    if (vfxImpactTimerRef.current) window.clearTimeout(vfxImpactTimerRef.current)
  }, [])
  const heroRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const inspectRef = useRef<HTMLDivElement>(null)
  const fusionStageRef = useRef<HTMLDivElement>(null)
  const baseSlotRef = useRef<HTMLDivElement>(null)
  const sacSlotRef = useRef<HTMLDivElement>(null)
  const resultSlotRef = useRef<HTMLDivElement>(null)
  const [arcGeom, setArcGeom] = useState<{
    w: number; h: number
    x1Top: number; y1Top: number; topHalfH: number
    x1Bot: number; y1Bot: number; botHalfH: number
    x2: number; y2Top: number; y2Bot: number
  } | null>(null)
  const autoRefreshTriggeredRef = useRef<string | null>(null)

  const pendingUpgrade = state?.pendingUpgrade ?? null
  const pendingRemainingMs = pendingUpgrade ? Math.max(0, pendingUpgrade.completesAt - forgeNow) : 0
  const pendingReady = Boolean(pendingUpgrade && (pendingUpgrade.ready || pendingRemainingMs <= 0))

  useEffect(() => {
    if (!pendingUpgrade || pendingUpgrade.ready) return
    const id = window.setInterval(() => setForgeNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [pendingUpgrade])

  useEffect(() => {
    if (!pendingUpgrade || pendingUpgrade.ready || pendingRemainingMs > 0) return
    if (autoRefreshTriggeredRef.current === pendingUpgrade.id) return
    autoRefreshTriggeredRef.current = pendingUpgrade.id
    void (async () => {
      try {
        const res = await workshopFetch(`?profile=${encodeURIComponent(save.profile)}`, { cache: 'no-store' })
        if (res.ok) {
          const fresh = await res.json().catch(() => null) as PracticeTable | null
          if (fresh) onStateChange(fresh)
        }
      } catch {}
    })()
  }, [pendingUpgrade, pendingRemainingMs, save.profile, onStateChange])

  useEffect(() => {
    const syncTray = () => setWorkshopTray(loadWorkshopTray(save.profile))
    syncTray()
    window.addEventListener(WORKSHOP_TRAY_EVENT, syncTray)
    return () => window.removeEventListener(WORKSHOP_TRAY_EVENT, syncTray)
  }, [save.profile])

  useEffect(() => {
    if (subTab !== 'workshop' && hoveredEquip) setHoveredEquip(null)
  }, [subTab, hoveredEquip])

  const requiresLogin = connected && !playerSession() && !isTwitchExtension() && !isBrowserLocalTable()
  const heroes = state?.heroes ?? []
  const activeHeroId = state?.active ?? state?.ownDraft?.hero?.id ?? heroes[0]?.hero.id
  const activeRow = heroes.find((h) => h.hero.id === activeHeroId) ?? heroes[0]
  const activeDraft = activeRow?.draft ?? state?.ownDraft
  const activeCondition = activeRow?.condition ?? state?.ownCondition
  const activeCard = useMemo(
    () => (activeDraft ? assembleCard(activeDraft, activeCondition) : null),
    [activeDraft, activeCondition],
  )
  const fallbackBackCard = useMemo(() => assembleCard(starterDraft, freshCondition), [])

  const openFusionEmpty = () => {
    setFusionBase(null)
    setSacrificeId('')
    setGearSacrificeReady(false)
    setGearOutcome(null)
    setLastUpgrade(null)
    setSubTab('fusion')
  }

  const placeFusionBase = (next: FusionBase) => {
    setFusionBase(next)
    setSacrificeId('')
    setGearSacrificeReady(false)
    setGearOutcome(null)
    setLastUpgrade(null)
  }

  // Measure exact pixel anchor points from Base & Sacrifice right edges directly into Result card left edge!
  useLayoutEffect(() => {
    const stage = fusionStageRef.current
    if (!stage) {
      setArcGeom(null)
      return
    }
    const measure = () => {
      const s = fusionStageRef.current
      const b = baseSlotRef.current
      const sc = sacSlotRef.current
      const r = resultSlotRef.current
      if (!s || !b || !sc || !r) {
        setArcGeom(null)
        return
      }
      const sr = s.getBoundingClientRect()
      const br = b.getBoundingClientRect()
      const scr = sc.getBoundingClientRect()
      const rr = r.getBoundingClientRect()
      if (sr.width < 40 || sr.height < 40 || rr.width < 40) return
      setArcGeom({
        w: Math.round(sr.width),
        h: Math.round(sr.height),
        x1Top: br.right - sr.left - 2,
        y1Top: br.top + br.height * 0.5 - sr.top,
        topHalfH: br.height * 0.5,
        x1Bot: scr.right - sr.left - 2,
        y1Bot: scr.top + scr.height * 0.5 - sr.top,
        botHalfH: scr.height * 0.5,
        x2: rr.left - sr.left + 2,
        y2Top: rr.top + rr.height * 0.44 - sr.top,
        y2Bot: rr.top + rr.height * 0.56 - sr.top,
      })
    }
    measure()
    const raf = window.requestAnimationFrame(measure)
    const ro = new ResizeObserver(measure)
    ro.observe(stage)
    if (baseSlotRef.current) ro.observe(baseSlotRef.current)
    if (sacSlotRef.current) ro.observe(sacSlotRef.current)
    if (resultSlotRef.current) ro.observe(resultSlotRef.current)
    window.addEventListener('resize', measure)
    return () => {
      window.cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [subTab, fusionBase, sacrificeId, gearSacrificeReady, pendingUpgrade])

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadCollection().favorites ?? [])
  useEffect(() => {
    const sync = () => setFavoriteIds(loadCollection().favorites ?? [])
    window.addEventListener('pirstale:favorites', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('pirstale:favorites', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  // Only free (non-binder) inventory stock!
  const gearStock = state?.gearStock ?? {}
  const awakenedGearList = state?.awakenedGear ?? []

  // Hero fusion state — driven strictly by what the player placed in Pohjakortti (fusionBase), NEVER auto-filled!
  const fusionHeroRow = fusionBase?.kind === 'hero'
    ? heroes.find((h) => h.hero.id === fusionBase.heroId) ?? null
    : null
  const fusionHeroDraft = fusionHeroRow?.draft ?? null
  const fusionHeroCondition = fusionHeroRow?.condition ?? freshCondition
  const fusionHeroCard = useMemo(
    () => (fusionHeroDraft ? assembleCard(fusionHeroDraft, fusionHeroCondition) : null),
    [fusionHeroDraft, fusionHeroCondition],
  )

  // Gear fusion state — driven strictly by what the player placed in Pohjakortti (gear_raw or gear_awakened)
  const isGearReroll = fusionBase?.kind === 'gear_awakened'
  const gearBaseAw = fusionBase?.kind === 'gear_awakened'
    ? awakenedGearList.find((a) => a.id === fusionBase.awakenedId) ?? null
    : null
  const gearBaseItem = fusionBase?.kind === 'gear_raw'
    ? allConsumables.find((c) => c.id === fusionBase.itemId) ?? null
    : gearBaseAw
      ? allConsumables.find((c) => c.id === gearBaseAw.itemId) ?? null
      : null
  const gearRules = gearBaseItem ? gearAwakenRules(gearBaseItem, isGearReroll) : null
  const gearHiddenSpecs = gearBaseItem ? itemHiddenStatSpec(gearBaseItem) : []
  const gearOwned = gearBaseItem ? (gearStock[gearBaseItem.id] ?? 0) : 0
  const gearSacNeeded = gearRules ? gearRules.sacrificeCopies : 0
  const gearAvailableSac = isGearReroll ? gearOwned : Math.max(0, gearOwned - 1)
  const gearHasEnoughCopies = gearAvailableSac >= gearSacNeeded
  const unique = useUniqueMaterial(state, gearRules?.anyMaterial ? gearBaseItem?.id : undefined, gearBaseAw?.id)
  const gearSacFilled = Boolean(gearBaseItem && gearRules && (gearRules.anyMaterial ? unique.selected : gearSacrificeReady && gearHasEnoughCopies))
  const gearCanForge = Boolean(gearBaseItem && gearRules && !(gearBaseAw?.isMaxed))

  // Clear fusionBase if the placed card no longer exists in inventory
  useEffect(() => {
    if (!fusionBase) return
    if (fusionBase.kind === 'hero' && !heroes.some((h) => h.hero.id === fusionBase.heroId)) {
      setFusionBase(null)
      setSacrificeId('')
    } else if (fusionBase.kind === 'gear_raw' && (gearStock[fusionBase.itemId] ?? 0) <= 0) {
      setFusionBase(null)
      setGearSacrificeReady(false)
    } else if (fusionBase.kind === 'gear_awakened' && !awakenedGearList.some((a) => a.id === fusionBase.awakenedId)) {
      setFusionBase(null)
      setGearSacrificeReady(false)
    }
  }, [fusionBase, heroes, gearStock, awakenedGearList])

  // Matching duplicate heroes eligible as sacrifice for upgrading fusionHeroRow
  const upgradeCandidates = useMemo(() => {
    if (!fusionHeroRow) return []
    return heroes.filter(
      (h) =>
        h.hero.id !== fusionHeroRow.hero.id
        && h.hero.tier === fusionHeroRow.hero.tier
        && h.hero.name === fusionHeroRow.hero.name,
    )
  }, [heroes, fusionHeroRow])

  // Clear invalid sacrifice selection if base hero or candidates changed
  useEffect(() => {
    if (sacrificeId && !upgradeCandidates.some((c) => c.hero.id === sacrificeId)) {
      setSacrificeId('')
    }
  }, [sacrificeId, upgradeCandidates])

  const selectedSacrifice = upgradeCandidates.find((c) => c.hero.id === sacrificeId) ?? null

  // Active hero upgrade metadata (used in Korttipaja tab)
  const baseTier = Number(activeRow?.hero.tier ?? 0)
  const curUpgradeLevel = activeRow ? heroUpgradeLevel(activeRow.hero) : 0
  const maxUpgradeLevel = maxUpgradeLevelForTier(baseTier)
  const canUpgradeMore = Boolean(activeRow && curUpgradeLevel < maxUpgradeLevel)

  // Fusion altar hero upgrade metadata (used in Yhdistäminen tab)
  const fusionBaseTier = Number(fusionHeroRow?.hero.tier ?? 0)
  const fusionCurUpgradeLevel = fusionHeroRow ? heroUpgradeLevel(fusionHeroRow.hero) : 0
  const fusionMaxUpgradeLevel = maxUpgradeLevelForTier(fusionBaseTier)
  const fusionCanUpgradeMore = Boolean(fusionHeroRow && fusionCurUpgradeLevel < fusionMaxUpgradeLevel)
  const nextUpgradeStep = fusionCurUpgradeLevel + 1
  const craftingRules = state?.rules?.crafting ?? null
  const upgradeCost = upgradeSlotCostCoins(nextUpgradeStep, craftingRules)
  const heroChanceRange = fusionCanUpgradeMore ? upgradeChanceRange(fusionBaseTier, nextUpgradeStep, craftingRules) : { base: 0, min: 0, max: 0, spread: 0 }
  const chanceRange = gearCanForge && gearRules
    ? { base: gearRules.baseChance, min: gearRules.minChance, max: gearRules.maxChance, spread: gearRules.spread }
    : heroChanceRange
  const hasActiveForgeGauge = Boolean(!pendingUpgrade && (fusionCanUpgradeMore || gearCanForge))
  const statRanges = fusionHeroRow && fusionCanUpgradeMore ? upgradeStatRangesFor(fusionHeroRow.hero, selectedSacrifice?.hero ?? null) : null

  // Variable-speed dynamic timing bar with elastic edge-snap (shared for BOTH hero fusion & gear Päivitä/Paranna!)
  useEffect(() => {
    if (subTab !== 'fusion' || !hasActiveForgeGauge || pendingUpgrade) return
    const { base, min, max, spread } = chanceRange
    const applyBarDom = (norm: number) => {
      const clamped = Math.max(0, Math.min(1, norm))
      const posPct = 8 + clamped * 84
      if (gaugeBarFillRef.current) gaugeBarFillRef.current.style.width = `${posPct.toFixed(2)}%`
      if (gaugeStarRef.current) gaugeStarRef.current.style.left = `${posPct.toFixed(2)}%`
    }
    if (rollReveal?.locked && rollReveal.finalChance !== null) {
      liveGaugeRef.current = rollReveal.finalChance
      setLiveGaugePct(rollReveal.finalChance)
      const n = max > min ? (rollReveal.finalChance - min) / (max - min) : 0.5
      setLiveGaugeNorm(n)
      applyBarDom(n)
      return
    }
    if (spread <= 0 || max <= min) {
      liveGaugeRef.current = base
      setLiveGaugePct(base)
      setLiveGaugeNorm(0.5)
      applyBarDom(0.5)
      return
    }

    let raf = 0
    let lastNow = performance.now()
    let value = Math.max(min, Math.min(max, liveGaugeRef.current >= min && liveGaugeRef.current <= max ? liveGaugeRef.current : base))
    let dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1
    let currentSpeed = 1.6 // percent per second
    let targetSpeed = 1.6
    let nextRegimeAt = lastNow + 1400
    let lastInt = Math.round(value)
    let lastTone: 'high' | 'mid' | 'low' = 'mid'

    const pickRegime = () => {
      const r = Math.random()
      // ~38% slow 1%-at-a-time creep, ~32% medium drift, ~30% fast thrilling surge!
      if (r < 0.38) {
        targetSpeed = 0.5 + Math.random() * 0.8
        return 1400 + Math.random() * 1400
      }
      if (r < 0.70) {
        targetSpeed = 2.4 + Math.random() * 2.4
        return 1000 + Math.random() * 1200
      }
      targetSpeed = 6.8 + Math.random() * 7.2
      if (Math.random() < 0.35) dir = dir === 1 ? -1 : 1
      return 650 + Math.random() * 900
    }

    const initNorm = (value - min) / (max - min)
    liveGaugeRef.current = value
    setLiveGaugePct(lastInt)
    setLiveGaugeNorm(initNorm)
    applyBarDom(initNorm)

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000))
      lastNow = now

      if (now >= nextRegimeAt) {
        nextRegimeAt = now + pickRegime()
      }
      currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 4.5)
      const rangeSpan = Math.max(2, max - min)
      const normBefore = (value - min) / rangeSpan
      const distFromMid = Math.abs(normBefore - 0.5) * 2 // 0 at center -> 1 at either extreme

      // Elastic acceleration near BOTH extremes (green max & red min) so perfect max AND terrible min are harder/briefer to catch!
      const edgeBoost = distFromMid > 0.48
        ? 1 + Math.pow((distFromMid - 0.48) / 0.52, 2) * 3.5
        : 1
      // Soft early turn-back probability when heading outward past 64% toward either extreme
      const headingOutward = (dir > 0 && normBefore > 0.5) || (dir < 0 && normBefore < 0.5)
      if (headingOutward && distFromMid > 0.64 && Math.random() < dt * (1.1 + distFromMid * 1.4)) {
        dir = dir === 1 ? -1 : 1
      }

      const scaledRate = currentSpeed * edgeBoost * (rangeSpan / 10)
      value += dir * scaledRate * dt

      if (value >= max) {
        value = max - (value - max)
        dir = -1
        currentSpeed = Math.max(currentSpeed, 5.4)
      } else if (value <= min) {
        value = min + (min - value)
        dir = 1
        currentSpeed = Math.max(currentSpeed, 5.4)
      }
      value = Math.max(min, Math.min(max, value))
      liveGaugeRef.current = value

      const norm = (value - min) / rangeSpan
      applyBarDom(norm)

      const rounded = Math.round(value)
      const tone: 'high' | 'mid' | 'low' = norm >= 0.78 ? 'high' : norm <= 0.22 ? 'low' : 'mid'
      if (rounded !== lastInt || tone !== lastTone) {
        lastInt = rounded
        lastTone = tone
        setLiveGaugePct(rounded)
        setLiveGaugeNorm(norm)
      }
      raf = window.requestAnimationFrame(tick)
    }

    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [subTab, hasActiveForgeGauge, pendingUpgrade, chanceRange.base, chanceRange.min, chanceRange.max, chanceRange.spread, rollReveal])
  const upgradeDuration = upgradeDurationMs(nextUpgradeStep, craftingRules)
  const nextSlotKey = fusionHeroRow ? nextUnlockedSlotFor(fusionHeroRow.hero) : null
  const nextSlotLabel = nextSlotKey ? slotLabels[nextSlotKey] : null

  // Build live preview of upgraded result card (+1 level, same rarity!)
  const upgradedPreviewDraft = useMemo<Draft | null>(() => {
    if (!fusionHeroDraft || !fusionHeroRow || !fusionCanUpgradeMore) return null
    const nextHero = { ...fusionHeroRow.hero, upgradeLevel: nextUpgradeStep }
    return { ...fusionHeroDraft, hero: nextHero }
  }, [fusionHeroDraft, fusionHeroRow, fusionCanUpgradeMore, nextUpgradeStep])

  const upgradedPreviewCard = useMemo(
    () => (upgradedPreviewDraft ? assembleCard(upgradedPreviewDraft, fusionHeroCondition) : null),
    [upgradedPreviewDraft, fusionHeroCondition],
  )

  const upgradedPreviewDeltas = useMemo<CardStatDeltas | undefined>(() => {
    const unlockIdx = nextSlotKey ? 1 + slots.indexOf(nextSlotKey) : undefined
    const unlockSlot = unlockIdx && unlockIdx > 0 ? unlockIdx : undefined
    if (!selectedSacrifice || !statRanges) {
      return unlockSlot !== undefined ? { unlockingSlotIndex: unlockSlot } : undefined
    }
    return {
      ranges: {
        hp: `(+${statRanges.vitality[0]}–${statRanges.vitality[1]})`,
        attack: `(+${statRanges.attack[0]}–${statRanges.attack[1]})`,
        shield: `(+${statRanges.shield[0]}–${statRanges.shield[1]})`,
        speed: `(+${statRanges.speed[0]}–${statRanges.speed[1]})`,
        critical: `(+${statRanges.critical[0]}–${statRanges.critical[1]}%)`,
        heal: `(+${statRanges.heal[0]}–${statRanges.heal[1]})`,
      },
      unlockingSlotIndex: unlockSlot,
    }
  }, [selectedSacrifice, statRanges, nextSlotKey])

  const balance = state?.gold ?? 0
  const spent = activeCondition?.spent ?? 0
  const inRepairShop = (activeCondition?.repairingRounds ?? 0) > 0
  const needsRepair = Boolean(activeCard && !activeCard.condition.infinite && spent > 0 && !inRepairShop)
  const fullRepairCost = +(spent * GOLD_REPAIR_PER_USE).toFixed(2)

  const freeWeapons = useMemo(() => weaponCards.filter((w) => (gearStock[w.id] ?? 0) > 0), [gearStock])
  const freeGear = useMemo(() => collection.filter((g) => (gearStock[g.id] ?? 0) > 0), [gearStock])

  const trayHeroSet = useMemo(() => new Set(workshopTray.heroes), [workshopTray.heroes])
  const trayGearSet = useMemo(() => new Set(workshopTray.gear), [workshopTray.gear])
  const workbenchHeroes = useMemo(() => heroes.filter((r) => trayHeroSet.has(r.hero.id)), [heroes, trayHeroSet])
  const workbenchWeapons = useMemo(() => freeWeapons.filter((w) => trayGearSet.has(w.id)), [freeWeapons, trayGearSet])
  const workbenchGear = useMemo(() => freeGear.filter((g) => trayGearSet.has(g.id)), [freeGear, trayGearSet])
  const workbenchTotalCount = workbenchHeroes.length + workbenchWeapons.length + workbenchGear.length
  const vaultTotalCount = heroes.length + freeWeapons.length + freeGear.length
  const sourceHeroes = catalogSource === 'workbench' ? workbenchHeroes : heroes
  const sourceWeapons = catalogSource === 'workbench' ? workbenchWeapons : freeWeapons
  const sourceGear = catalogSource === 'workbench' ? workbenchGear : freeGear

  const hasCatalogFilters = Boolean(searchQuery.trim() || rarityFilter !== 'all' || roleFilter !== 'all' || elementFilter !== 'all' || slotFilter !== 'all')
  const clearCatalogFilters = () => {
    setSearchQuery('')
    setRarityFilter('all')
    setRoleFilter('all')
    setElementFilter('all')
    setSlotFilter('all')
  }

  const heroEquippedCount = (draft: Draft) => (draft.weapon ? 1 : 0) + Object.values(draft.parts ?? {}).filter(Boolean).length

  const sortedHeroes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = sourceHeroes.filter((row) => {
      const aff = heroAffinityOf(row.hero)
      const tierObj = tiers[row.hero.tier] ?? tiers[0]
      if (rarityFilter !== 'all' && tierObj.id !== rarityFilter) return false
      if (roleFilter !== 'all' && aff !== roleFilter) return false
      if (elementFilter !== 'all') {
        const elId = cardStats(row.draft).element
        if (elId !== elementFilter) return false
      }
      if (q) {
        const hay = `${row.hero.name} ${tierObj.label} ${aff} ${heroTraits(row.hero).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (sortBy === 'power') list.sort((a, b) => heroPowerScore(b.draft) - heroPowerScore(a.draft) || b.hero.tier - a.hero.tier)
    else if (sortBy === 'rarity') list.sort((a, b) => b.hero.tier - a.hero.tier || heroPowerScore(b.draft) - heroPowerScore(a.draft) || a.hero.name.localeCompare(b.hero.name, 'fi'))
    else if (sortBy === 'name') list.sort((a, b) => a.hero.name.localeCompare(b.hero.name, 'fi'))
    else if (sortBy === 'uses') {
      list.sort((a, b) => {
        const au = maxUsesForTier(a.hero.tier) === Infinity ? 9999 : Math.max(0, maxUsesForTier(a.hero.tier) - (a.condition.spent ?? 0))
        const bu = maxUsesForTier(b.hero.tier) === Infinity ? 9999 : Math.max(0, maxUsesForTier(b.hero.tier) - (b.condition.spent ?? 0))
        return bu - au
      })
    } else {
      // Default: matching upgrade candidates first, then active, then highest tier & power!
      const candIds = new Set(upgradeCandidates.map((c) => c.hero.id))
      list.sort((a, b) => {
        const aC = candIds.has(a.hero.id) ? 1 : 0
        const bC = candIds.has(b.hero.id) ? 1 : 0
        if (aC !== bC) return bC - aC
        const aAct = a.hero.id === activeHeroId ? 1 : 0
        const bAct = b.hero.id === activeHeroId ? 1 : 0
        if (aAct !== bAct) return bAct - aAct
        return b.hero.tier - a.hero.tier || heroPowerScore(b.draft) - heroPowerScore(a.draft) || a.hero.name.localeCompare(b.hero.name, 'fi')
      })
    }
    return list
  }, [sourceHeroes, sortBy, upgradeCandidates, activeHeroId, searchQuery, rarityFilter, roleFilter, elementFilter])

  // Stack identical un-upgraded (+0) base cards together while keeping every upgraded (+1..+4) card separate!
  type HeroCatalogEntry = {
    key: string
    kind: 'single' | 'stack'
    rep: (typeof heroes)[number]
    rows: (typeof heroes)[number][]
    totalSameGroup: number
  }
  const catalogHeroEntries = useMemo<HeroCatalogEntry[]>(() => {
    const groupTotals = new Map<string, number>()
    for (const r of heroes) {
      const gk = `${r.hero.name}|${r.hero.tier}`
      groupTotals.set(gk, (groupTotals.get(gk) ?? 0) + 1)
    }

    const singles: HeroCatalogEntry[] = []
    const baseStacks = new Map<string, (typeof heroes)[number][]>()
    const orderKeys: { type: 'single' | 'stack'; id: string }[] = []

    for (const row of sortedHeroes) {
      const upLvl = heroUpgradeLevel(row.hero)
      const gk = `${row.hero.name}|${row.hero.tier}`
      if (upLvl > 0) {
        const key = `single:${row.hero.id}`
        singles.push({ key, kind: 'single', rep: row, rows: [row], totalSameGroup: groupTotals.get(gk) ?? 1 })
        orderKeys.push({ type: 'single', id: key })
      } else {
        const existing = baseStacks.get(gk)
        if (existing) {
          existing.push(row)
        } else {
          baseStacks.set(gk, [row])
          orderKeys.push({ type: 'stack', id: gk })
        }
      }
    }

    const singleMap = new Map(singles.map((s) => [s.key, s]))
    const out: HeroCatalogEntry[] = []
    for (const ref of orderKeys) {
      if (ref.type === 'single') {
        const entry = singleMap.get(ref.id)
        if (entry) out.push(entry)
      } else {
        const rows = baseStacks.get(ref.id)
        if (!rows || rows.length === 0) continue
        const byPower = [...rows].sort((a, b) => heroPowerScore(b.draft) - heroPowerScore(a.draft))
        const activeInStack = byPower.find((r) => r.hero.id === activeHeroId)
        const sacInStack = byPower.find((r) => r.hero.id === sacrificeId)
        const rep = activeInStack ?? sacInStack ?? byPower[0]
        out.push({
          key: `stack:${ref.id}`,
          kind: rows.length > 1 ? 'stack' : 'single',
          rep,
          rows: byPower,
          totalSameGroup: groupTotals.get(ref.id) ?? rows.length,
        })
      }
    }
    return out
  }, [sortedHeroes, heroes, activeHeroId, sacrificeId])

  const rankOf = (id: string) => ['regular', 'rare', 'epic', 'legendary', 'unique'].indexOf(rarity(id))
  const sortedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    let base: EquipmentItem[] = filter === 'weapons'
      ? [...sourceWeapons]
      : filter === 'gear'
        ? [...sourceGear]
        : [...sourceWeapons, ...sourceGear]
    if (slotFilter !== 'all') {
      base = base.filter((item) => item.slot === slotFilter)
    }
    if (rarityFilter !== 'all') {
      base = base.filter((item) => itemTier(item.id).tier === rarityFilter)
    }
    if (elementFilter !== 'all') {
      base = base.filter((item) => item.element === elementFilter)
    }
    if (q) {
      base = base.filter((item) => {
        const sLabel = item.slot === 'weapon' ? 'ase' : slotLabels[item.slot]
        return item.label.toLowerCase().includes(q) || sLabel.toLowerCase().includes(q)
      })
    }
    if (sortBy === 'rarity') base.sort((a, b) => rankOf(b.id) - rankOf(a.id) || a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'name') base.sort((a, b) => a.label.localeCompare(b.label, 'fi'))
    else if (sortBy === 'uses') base.sort((a, b) => (gearStock[b.id] ?? 0) - (gearStock[a.id] ?? 0))
    else if (sortBy === 'power') base.sort((a, b) => (b.attack + b.shield) - (a.attack + a.shield) || rankOf(b.id) - rankOf(a.id))
    return base
  }, [filter, slotFilter, sourceWeapons, sourceGear, sortBy, gearStock, searchQuery, rarityFilter, elementFilter])

  function toggleHeroesInWorkbench(ids: string[], label: string) {
    const allIn = ids.length > 0 && ids.every((id) => trayHeroSet.has(id))
    const next = allIn
      ? removeHeroesFromWorkshop(save.profile, ids)
      : addHeroesToWorkshop(save.profile, ids)
    setWorkshopTray(next)
    setStatus(allIn ? `📦 ${label} siirretty takaisin Varastoon.` : `⚒ ${label} lähetetty Korttipajaan!`)
  }

  function toggleGearInWorkbench(item: EquipmentItem) {
    const inTray = trayGearSet.has(item.id)
    const next = inTray
      ? removeGearFromWorkshop(save.profile, item.id)
      : addGearToWorkshop(save.profile, item.id)
    setWorkshopTray(next)
    setStatus(inTray ? `📦 ${item.label} siirretty takaisin Varastoon.` : `⚒ ${item.label} lähetetty Korttipajaan!`)
  }

  async function moveCardToBinder(payload: { kind: 'deposit_hero'; heroId: string } | { kind: 'deposit_gear'; itemId: string }, label: string) {
    if (busy || !connected || requiresLogin) return
    if (payload.kind === 'deposit_hero') {
      const isFav = favoriteIds.includes(payload.heroId)
      const inTray = trayHeroSet.has(payload.heroId)
      const isAct = payload.heroId === activeHeroId
      if (isFav || inTray || isAct) {
        setStatus(`🔒 ${label} on ${isAct ? 'aktiivinen kortti' : isFav ? 'suosikkikortti' : 'Korttipajassa'} eikä sitä voi siirtää keräilykansioon.`)
        return
      }
    }
    setBusy(true)
    setStatus('')
    try {
      const next = await apiPost('?binder=1', { ...payload, profile: save.profile })
      onStateChange(next)
      if (payload.kind === 'deposit_hero') {
        setWorkshopTray(removeHeroesFromWorkshop(save.profile, [payload.heroId]))
        if (inspectHeroId === payload.heroId) setInspectHeroId(null)
      } else if ((next.gearStock?.[payload.itemId] ?? 0) <= 0) {
        setWorkshopTray(removeGearFromWorkshop(save.profile, payload.itemId))
        if (pendingEquip?.id === payload.itemId) setPendingEquip(null)
      }
      setStatus(`📖 ${label} siirretty keräilykorttikansioon!`)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Siirto keräilykorttikansioon epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function apiPost(query: string, payload: object): Promise<PracticeTable & { upgradeResult?: UpgradeOutcome; error?: string }> {
    const res = await workshopFetch(query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    const body = await res.json().catch(() => null) as (PracticeTable & { upgradeResult?: UpgradeOutcome; error?: string }) | null
    if (!res.ok || !body) {
      throw new Error(body?.error || `HTTP ${res.status}`)
    }
    return body
  }

  function toggleFavorite(heroId: string) {
    let addedToFav = false
    onSaveChange((current) => {
      const ownedFavs = (current.favorites ?? []).filter((id) => heroes.some((r) => r.hero.id === id))
      const already = ownedFavs.includes(heroId)
      addedToFav = !already && ownedFavs.length < favoriteLimit
      const nextFavs = already
        ? ownedFavs.filter((id) => id !== heroId)
        : [...ownedFavs, heroId].slice(0, favoriteLimit)
      const nextSave = { ...current, favorites: nextFavs }
      persist(nextSave)
      setFavoriteIds(nextFavs)
      window.setTimeout(() => window.dispatchEvent(new Event('pirstale:favorites')), 0)
      return nextSave
    })
    if (addedToFav) {
      setWorkshopTray(addHeroesToWorkshop(save.profile, [heroId]))
    }
  }

  // Ensure all favorite hero cards are automatically kept in Korttipaja's own tray
  useEffect(() => {
    const ownedIds = new Set(heroes.map((r) => r.hero.id))
    const missingFavs = favoriteIds.filter((id) => ownedIds.has(id) && !workshopTray.heroes.includes(id))
    if (missingFavs.length > 0) {
      setWorkshopTray(addHeroesToWorkshop(save.profile, missingFavs))
    }
  }, [favoriteIds, heroes, workshopTray.heroes, save.profile])

  function reorderFavorites(fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return
    onSaveChange((current) => {
      const ownedFavs = (current.favorites ?? []).filter((id) => heroes.some((r) => r.hero.id === id))
      if (fromIdx >= ownedFavs.length || toIdx >= ownedFavs.length) return current
      const nextFavs = [...ownedFavs]
      const [moved] = nextFavs.splice(fromIdx, 1)
      nextFavs.splice(toIdx, 0, moved)
      const nextSave = { ...current, favorites: nextFavs }
      persist(nextSave)
      setFavoriteIds(nextFavs)
      window.setTimeout(() => window.dispatchEvent(new Event('pirstale:favorites')), 0)
      return nextSave
    })
  }

  async function selectHero(targetId: string) {
    if (busy || !connected || !activeDraft || !activeCondition || targetId === activeHeroId) return
    setBusy(true)
    setStatus('')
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
      setSacrificeId('')
      setLastUpgrade(null)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Kortin vaihto epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function runUpgrade() {
    if (busy || !connected || !fusionHeroRow || !selectedSacrifice || !fusionCanUpgradeMore || pendingUpgrade) return
    if (balance < upgradeCost) {
      setStatus(`Kultaa ei ole riittävästi (vaatii ${upgradeCost} kultaa).`)
      return
    }
    // Lock IMMEDIATELY on the exact percentage shown on the moving bar at click instant!
    const clickedChance = Math.max(
      chanceRange.min,
      Math.min(chanceRange.max, Math.round(liveGaugeRef.current || chanceRange.base)),
    )
    setBusy(true)
    setStatus('')
    setRollReveal({ base: chanceRange.base, locked: true, finalChance: clickedChance })
    setLiveGaugePct(clickedChance)
    try {
      const res = await apiPost('?upgrade_hero=1', {
        profile: save.profile,
        targetId: fusionHeroRow.hero.id,
        sacrificeId: selectedSacrifice.hero.id,
        lockedChance: clickedChance,
      })
      const confirmedChance = res.pendingUpgrade?.chance ?? clickedChance
      setRollReveal({ base: chanceRange.base, locked: true, finalChance: confirmedChance })
      setLiveGaugePct(confirmedChance)
      triggerVfxBurst('ignite')
      await new Promise((r) => window.setTimeout(r, 950))
      setRollReveal(null)
      onStateChange(res)
      setSacrificeId('')
      setForgeNow(Date.now())
      setStatus(`⏳ Taonta aloitettu (${confirmedChance}%)! ${fusionHeroRow.hero.name} +${nextUpgradeStep} valmistuu ajassa ${formatUpgradeDuration(upgradeDuration)}.`)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setRollReveal(null)
      setStatus(err instanceof Error ? err.message : 'Korttien yhdistäminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function runGearForge() {
    if (busy || !connected || !gearBaseItem || !gearRules || !gearCanForge || !gearSacFilled) return
    if (balance + 1e-6 < gearRules.costCoins) {
      setStatus(`Kultaa ei ole riittävästi (vaatii ${gearRules.costCoins.toFixed(2).replace('.', ',')} kultaa).`)
      return
    }
    const clickedChance = Math.max(
      gearRules.minChance,
      Math.min(gearRules.maxChance, Math.round(liveGaugeRef.current || gearRules.baseChance)),
    )
    setBusy(true)
    setStatus('')
    setGearOutcome(null)
    setRollReveal({ base: gearRules.baseChance, locked: true, finalChance: clickedChance })
    setLiveGaugePct(clickedChance)
    try {
      const payload = isGearReroll
        ? { profile: save.profile, kind: 'reroll', awakenedId: gearBaseAw?.id, lockedChance: clickedChance }
        : { profile: save.profile, kind: 'awaken', itemId: gearBaseItem.id, lockedChance: clickedChance }
      const res = await apiPost('?awaken_gear=1', { ...payload, ...unique.payload }) as PracticeTable & { awakenResult?: GearForgeOutcome }
      await new Promise((r) => window.setTimeout(r, 750))
      setRollReveal(null)
      onStateChange(res)
      setGearSacrificeReady(false)
      unique.reset()
      if (res.awakenResult) {
        setGearOutcome(res.awakenResult)
        if (res.awakenResult.succeeded && res.awakenResult.card) {
          // Keep the newly upgraded/improved loose gear card in Pohjakortti — NEVER auto-equip onto any hero!
          setFusionBase({ kind: 'gear_awakened', awakenedId: res.awakenResult.card.id })
          setFusionTick((v) => v + 1)
          const prevQ = res.awakenResult.prevStats ? gearHiddenQuality(res.awakenResult.itemId, res.awakenResult.prevStats) : null
          const nextQ = gearHiddenQuality(res.awakenResult.itemId, res.awakenResult.card.hiddenStats)
          const unlockedMore = res.awakenResult.kind === 'awaken' || Boolean(prevQ && nextQ.unlockedCount > prevQ.unlockedCount)
          const improved = unlockedMore || !prevQ || nextQ.qualityPct >= prevQ.qualityPct
          triggerVfxBurst(improved ? 'win' : 'reroll')
        } else {
          triggerVfxBurst('fail')
        }
      }
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setRollReveal(null)
      setStatus(err instanceof Error ? err.message : 'Kortin päivitys epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function claimPendingUpgrade() {
    if (busy || !connected || !pendingUpgrade || !pendingReady) return
    const isFail = pendingUpgrade.succeeded === false
    if (isFail) setTrashingTorn(true)
    setBusy(true)
    setStatus('')
    try {
      if (isFail) await new Promise((r) => window.setTimeout(r, 340))
      const res = await apiPost('?claim_upgrade=1', { profile: save.profile })
      onStateChange(res)
      if (res.upgradeResult) {
        setLastUpgrade(res.upgradeResult)
        if (res.upgradeResult.succeeded) {
          setFusionTick((v) => v + 1)
          triggerVfxBurst('win')
          setStatus(
            `✨ ONNISTUI! ${res.upgradeResult.heroName} +${res.upgradeResult.newLevel} — uusi varustepaikka (${res.upgradeResult.unlockedSlotLabel ?? 'slotti'}) avattu ja vanhat varusteet säilyivät!`,
          )
        } else {
          setStatus(
            `🗑 Revitty uhrikortti heitetty roskiin. ${res.upgradeResult.heroName} ja sen varusteet säilyivät ehjinä — voit yrittää uudelleen!`,
          )
        }
      }
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Tuloksen lunastus epäonnistui.')
    } finally {
      setTrashingTorn(false)
      setBusy(false)
    }
  }

  async function repairActiveCard() {
    if (busy || !connected || !activeRow || !needsRepair || spent <= 0) return
    setBusy(true)
    setStatus('')
    try {
      const next = await apiPost('?repair=1', {
        profile: save.profile,
        mode: 'gold_instant',
        targetId: activeRow.hero.id,
        amount: spent,
      })
      onStateChange(next)
      setFusionTick((v) => v + 1)
      setStatus(`🔧 ${activeRow.hero.name} korjattu täyteen (+${spent} kestoa · ${fullRepairCost.toFixed(2)} 🪙)!`)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Kortin korjaus epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function repairAllFavorites() {
    if (busy || !connected || damagedFavorites.length === 0) return
    setBusy(true)
    setStatus('')
    let repairedCount = 0
    let latestState: PracticeTable | null = null
    try {
      for (const row of damagedFavorites) {
        const amt = row.condition.spent ?? 0
        if (amt <= 0) continue
        latestState = await apiPost('?repair=1', {
          profile: save.profile,
          mode: 'gold_instant',
          targetId: row.hero.id,
          amount: amt,
        })
        repairedCount++
      }
      if (latestState) onStateChange(latestState)
      if (repairedCount > 0) {
        setFusionTick((v) => v + 1)
        setStatus(`✨ Korjattiin ${repairedCount} suosikkikorttia täyteen!`)
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch (err) {
      if (latestState) onStateChange(latestState)
      setStatus(
        repairedCount > 0
          ? `Korjattiin ${repairedCount}/${damagedFavorites.length} suosikkia: ${err instanceof Error ? err.message : 'Kulta loppui kesken.'}`
          : (err instanceof Error ? err.message : 'Suosikkikorttien korjaus epäonnistui.'),
      )
    } finally {
      setBusy(false)
    }
  }

  async function confirmEquip(item: EquipmentItem, awakenedCard: AwakenedGearCard | null = null) {
    if (busy || !connected || !activeDraft || !activeCondition) return
    if (!canEquipSlot(item.slot, activeDraft.hero)) return
    setBusy(true)
    setStatus('')
    try {
      const eq = await apiPost('?equipStock=1', {
        profile: save.profile,
        active: activeHeroId,
        generation: activeCondition.generation,
        ...(awakenedCard ? { awakenedId: awakenedCard.id } : { itemId: item.id }),
      })
      onStateChange(eq)
      const slotKey = item.slot === 'weapon' ? 'weapon' : item.slot
      const nextAwMods = { ...((activeDraft as Draft & { awakenedMods?: Record<string, Record<string, number>> }).awakenedMods ?? {}) }
      if (awakenedCard) nextAwMods[slotKey] = { ...(awakenedCard.hiddenStats as Record<string, number>) }
      else delete nextAwMods[slotKey]
      const nextDraft: Draft = item.slot === 'weapon'
        ? { ...activeDraft, weapon: item.id, awakenedMods: nextAwMods }
        : { ...activeDraft, parts: { ...activeDraft.parts, [item.slot]: item.id }, awakenedMods: nextAwMods }
      const putRes = await workshopFetch('', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nextDraft, profile: save.profile, generation: activeCondition.generation, preserveAppearance: true }),
      })
      if (putRes.ok) {
        const updated = await putRes.json().catch(() => null) as PracticeTable | null
        if (updated) onStateChange(updated)
      }
      setPendingEquip(null)
      setPendingAwakened(null)
      setFusionTick((v) => v + 1)
      setStatus(`✨ ${awakenedCard ? `Päivitetty ${item.label}` : item.label} kiinnitetty korttiin ${activeCard?.name ?? ''}!`)
      window.dispatchEvent(new Event('pirstale:inventory'))
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Kortin kiinnitys epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  async function joinRaid() {
    if (busy || !connected || !activeDraft || !activeCondition) return
    const payload = readDraft(activeDraft)
    if (!payload) return
    const nextBoss = state?.round?.phase !== 'PLAY_CARD'
    setBusy(true)
    try {
      const next = await apiPost('?join=1', { ...payload, profile: save.profile, generation: activeCondition.generation, nextBoss })
      onStateChange(next)
      setStatus(next.ownQueuePosition ? `⏳ Jonossa seuraavaan bossiin (#${next.ownQueuePosition}).` : '⚔ Kortti päivitetty kierrokselle!')
    } catch {
      setStatus('Kierrokselle lähettäminen epäonnistui.')
    } finally {
      setBusy(false)
    }
  }

  const draftPartyAuras = (draft?: Draft | null) => {
    const clothId = draft?.parts?.clothing
    const cloth = clothId ? equipment.clothing.find((c) => c.id === clothId) : undefined
    return {
      partyShield: (cloth as { partyShield?: number } | undefined)?.partyShield ?? 0,
      partyLootQuantity: (cloth as { partyLootQuantity?: number } | undefined)?.partyLootQuantity ?? 0,
    }
  }

  const itemSpecialLines = (item: EquipmentItem | null) => {
    if (!item) return { bonuses: [] as string[], drawbacks: [] as string[] }
    const { bonuses, drawbacks } = rarityPerkText(itemRarityPerk(item.id))
    const raw = item as EquipmentItem & { partyShield?: number; partyLootQuantity?: number }
    if (raw.partyShield) bonuses.push(`Ryhmän aloituskilpi +${raw.partyShield}`)
    if (raw.partyLootQuantity) bonuses.push(`Ryhmän saalisbonus +${raw.partyLootQuantity}%`)
    if (item.id === 'armor') drawbacks.push('Raskas haarniska: −2 Nopeus, −4 % Väistö')
    if (item.id === 'visor') bonuses.push('Visiiri: +5 % Kritti')
    return { bonuses, drawbacks }
  }

  const pendingComparison = useMemo(() => {
    if (!pendingEquip || !activeDraft) return null
    const before = cardStats(activeDraft)
    const beforePower = heroPowerScore(activeDraft)
    const beforeAuras = draftPartyAuras(activeDraft)
    const slotKey = pendingEquip.slot === 'weapon' ? 'weapon' : pendingEquip.slot
    const nextAwMods = { ...((activeDraft as Draft & { awakenedMods?: Record<string, Record<string, number>> }).awakenedMods ?? {}) }
    if (pendingAwakened) nextAwMods[slotKey] = { ...(pendingAwakened.hiddenStats as Record<string, number>) }
    else delete nextAwMods[slotKey]
    const nextDraft: Draft = pendingEquip.slot === 'weapon'
      ? { ...activeDraft, weapon: pendingEquip.id, awakenedMods: nextAwMods }
      : { ...activeDraft, parts: { ...activeDraft.parts, [pendingEquip.slot]: pendingEquip.id }, awakenedMods: nextAwMods }
    const after = cardStats(nextDraft)
    const afterPower = heroPowerScore(nextDraft)
    const afterAuras = draftPartyAuras(nextDraft)

    type StatRow = { label: string; before: number; after: number; diff: number; suffix?: string; lowerIsBetter?: boolean; alwaysShow?: boolean }
    const coreRows: StatRow[] = [
      { label: '⚡ Voima', before: beforePower, after: afterPower, diff: afterPower - beforePower, alwaysShow: true },
      { label: '❤ HP', before: before.vitality, after: after.vitality, diff: after.vitality - before.vitality, alwaysShow: true },
      { label: '⚔ Hyökkäys', before: before.attack, after: after.attack, diff: after.attack - before.attack, alwaysShow: true },
      { label: '🛡 Suoja', before: before.shield, after: after.shield, diff: after.shield - before.shield, alwaysShow: true },
      { label: '💨 Nopeus', before: before.speed, after: after.speed, diff: after.speed - before.speed, alwaysShow: true },
      { label: '🎯 Kritti', before: before.guaranteedCritical ? 100 : before.critical, after: after.guaranteedCritical ? 100 : after.critical, diff: (after.guaranteedCritical ? 100 : after.critical) - (before.guaranteedCritical ? 100 : before.critical), suffix: '%', alwaysShow: true },
      { label: '💚 Parannus', before: before.heal, after: after.heal, diff: after.heal - before.heal, alwaysShow: true },
    ]
    const specialRows: StatRow[] = [
      { label: '🌀 Väistö', before: before.dodge, after: after.dodge, diff: after.dodge - before.dodge, suffix: '%', alwaysShow: true },
      { label: '⚔⚔ Tuplaisku', before: before.doubleAttack, after: after.doubleAttack, diff: after.doubleAttack - before.doubleAttack, suffix: '%' },
      { label: '🍀 Saalisonni', before: before.lootLuck, after: after.lootLuck, diff: after.lootLuck - before.lootLuck, suffix: '%' },
      { label: '💎 Harvinaisuus', before: before.rarityFind, after: after.rarityFind, diff: after.rarityFind - before.rarityFind, suffix: '%' },
      { label: '🛡 Aloituskilpi', before: before.startShield, after: after.startShield, diff: after.startShield - before.startShield },
      { label: '🔰 Ryhmäkilpi', before: beforeAuras.partyShield, after: afterAuras.partyShield, diff: afterAuras.partyShield - beforeAuras.partyShield },
      { label: '🎁 Ryhmäsaalis', before: beforeAuras.partyLootQuantity, after: afterAuras.partyLootQuantity, diff: afterAuras.partyLootQuantity - beforeAuras.partyLootQuantity, suffix: '%' },
      { label: '⚠ Hutiriski', before: before.missChance, after: after.missChance, diff: after.missChance - before.missChance, suffix: '%', lowerIsBetter: true },
    ].filter((r) => r.alwaysShow || r.before !== 0 || r.after !== 0)

    const roleChanged = before.role !== after.role ? { before: before.role, after: after.role } : null
    const synergyChanged = before.synergy !== after.synergy ? { before: before.synergy, after: after.synergy } : null
    const guaranteedCritChange = before.guaranteedCritical !== after.guaranteedCritical
      ? (after.guaranteedCritical ? 'gain' : 'loss')
      : null

    return { coreRows, specialRows, roleChanged, synergyChanged, guaranteedCritChange }
  }, [pendingEquip, pendingAwakened, activeDraft])

  const fusionTierInfo = tiers[fusionBaseTier] ?? tiers[0]
  const activeIsFav = Boolean(activeHeroId && favoriteIds.includes(activeHeroId))
  const favoriteHeroRows = useMemo(
    () => favoriteIds.map((id) => heroes.find((h) => h.hero.id === id)).filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [favoriteIds, heroes],
  )
  const damagedFavorites = useMemo(
    () => favoriteHeroRows.filter((r) => maxUsesForTier(r.hero.tier) !== Infinity && (r.condition.spent ?? 0) > 0 && (r.condition.repairingRounds ?? 0) === 0),
    [favoriteHeroRows],
  )
  const favoritesRepairCost = useMemo(
    () => +(damagedFavorites.reduce((sum, r) => sum + (r.condition.spent ?? 0) * GOLD_REPAIR_PER_USE, 0)).toFixed(2),
    [damagedFavorites],
  )
  const inspectedHeroRow = useMemo(
    () => (inspectHeroId ? heroes.find((h) => h.hero.id === inspectHeroId) ?? null : null),
    [inspectHeroId, heroes],
  )
  const replacingEquipItem = useMemo(() => {
    if (!pendingEquip || !activeDraft) return null
    const existingId = pendingEquip.slot === 'weapon' ? activeDraft.weapon : activeDraft.parts?.[pendingEquip.slot]
    if (!existingId) return null
    if (existingId === pendingEquip.id && !pendingAwakened) return null
    return allConsumables.find((c) => c.id === existingId) ?? null
  }, [pendingEquip, pendingAwakened, activeDraft])

  const hoverEquipPreview = useMemo(() => {
    if (subTab !== 'workshop' || !hoveredEquip || !activeDraft || !activeCondition) return null
    const { item, awakened } = hoveredEquip
    const locked = !canEquipSlot(item.slot, activeDraft.hero)
    const slotKey = item.slot === 'weapon' ? 'weapon' : item.slot
    const existingId = item.slot === 'weapon' ? activeDraft.weapon : activeDraft.parts?.[item.slot]
    const replacingItem = existingId ? allConsumables.find((c) => c.id === existingId) ?? null : null
    const sameAsCurrent = !awakened && existingId === item.id
    if (locked || sameAsCurrent) {
      return { item, awakened, slotKey, locked, sameAsCurrent, replacingItem, deltas: undefined, changes: [] as { label: string; diff: number; after: number; suffix?: string; lowerIsBetter?: boolean }[] }
    }
    const before = cardStats(activeDraft)
    const beforePower = heroPowerScore(activeDraft)
    const beforeAuras = draftPartyAuras(activeDraft)
    const nextAwMods = { ...((activeDraft as Draft & { awakenedMods?: Record<string, Record<string, number>> }).awakenedMods ?? {}) }
    if (awakened) nextAwMods[slotKey] = { ...(awakened.hiddenStats as Record<string, number>) }
    else delete nextAwMods[slotKey]
    const nextDraft: Draft = item.slot === 'weapon'
      ? { ...activeDraft, weapon: item.id, awakenedMods: nextAwMods }
      : { ...activeDraft, parts: { ...activeDraft.parts, [item.slot]: item.id }, awakenedMods: nextAwMods }
    const after = cardStats(nextDraft)
    const afterPower = heroPowerScore(nextDraft)
    const afterAuras = draftPartyAuras(nextDraft)
    const beforeCrit = before.guaranteedCritical ? 100 : before.critical
    const afterCrit = after.guaranteedCritical ? 100 : after.critical
    const deltas: CardStatDeltas = {
      hp: after.vitality - before.vitality,
      attack: after.attack - before.attack,
      shield: after.shield - before.shield,
      speed: after.speed - before.speed,
      critical: afterCrit - beforeCrit,
      heal: after.heal - before.heal,
      role: after.role !== before.role ? after.role : undefined,
      element: after.element !== before.element ? elements[after.element]?.label : undefined,
    }
    const changes: { label: string; diff: number; after: number; suffix?: string; lowerIsBetter?: boolean }[] = [
      { label: '⚡ Voima', diff: afterPower - beforePower, after: afterPower },
      { label: '❤ HP', diff: after.vitality - before.vitality, after: after.vitality },
      { label: '⚔ Hyökk.', diff: after.attack - before.attack, after: after.attack },
      { label: '🛡 Suoja', diff: after.shield - before.shield, after: after.shield },
      { label: '💨 Nop.', diff: after.speed - before.speed, after: after.speed },
      { label: '🎯 Kritti', diff: afterCrit - beforeCrit, after: afterCrit, suffix: '%' },
      { label: '💚 Par.', diff: after.heal - before.heal, after: after.heal },
      { label: '🌀 Väistö', diff: after.dodge - before.dodge, after: after.dodge, suffix: '%' },
      { label: '⚔⚔ Tupla', diff: after.doubleAttack - before.doubleAttack, after: after.doubleAttack, suffix: '%' },
      { label: '🍀 Saalis', diff: after.lootLuck - before.lootLuck, after: after.lootLuck, suffix: '%' },
      { label: '💎 Harv.', diff: after.rarityFind - before.rarityFind, after: after.rarityFind, suffix: '%' },
      { label: '🛡 Aloituskilpi', diff: after.startShield - before.startShield, after: after.startShield },
      { label: '🔰 Ryhmäkilpi', diff: afterAuras.partyShield - beforeAuras.partyShield, after: afterAuras.partyShield },
      { label: '🎁 Ryhmäsaalis', diff: afterAuras.partyLootQuantity - beforeAuras.partyLootQuantity, after: afterAuras.partyLootQuantity, suffix: '%' },
      { label: '⚠ Huti', diff: after.missChance - before.missChance, after: after.missChance, suffix: '%', lowerIsBetter: true },
    ].filter((r) => r.diff !== 0)
    return { item, awakened, slotKey, locked, sameAsCurrent, replacingItem, deltas, changes }
  }, [subTab, hoveredEquip, activeDraft, activeCondition])
  const totalShownCount = (slotFilter === 'all' && (filter === 'all' || filter === 'heroes') ? sortedHeroes.length : 0)
    + (filter === 'heroes' && slotFilter === 'all' ? 0 : sortedItems.length)

  return (
    <div
      className="wv2-root"
      ref={workbench}
      style={{ ['--wv2-card-back-url' as string]: `url("${basePath}cards/nyx/usvavala/reverse.webp")` }}
    >
      {!requiresLogin && (
        <nav className="wv2-jump" aria-label="Korttipajan osiot">
          {subTab === 'workshop' ? <>
            <button type="button" onClick={() => jumpTo('.wv2-left-col')}>Kortti</button>
            <button type="button" onClick={() => jumpTo('.wv2-equip-station')}>Varusteet</button>
            <button type="button" onClick={openFusionEmpty}>Valmistus</button>
          </> : <>
            <button type="button" onClick={() => setSubTab('workshop')}>Korttipaja</button>
            <button type="button" onClick={() => jumpTo('.wv2-center-altar')}>Valmistus</button>
          </>}
          <button type="button" onClick={() => jumpTo('.wv2-right-col')}>Kokoelma</button>
        </nav>
      )}
      {status && (
        <div className={`wv2-status-banner ${lastUpgrade ? (lastUpgrade.succeeded ? 'is-ok' : 'is-fail') : ''}`} role="status">
          {status}
        </div>
      )}

      {requiresLogin ? (
        <div className="wv2-empty-state">
          <h3>Kirjaudu sisään avataksesi Korttipajan</h3>
          <p>Kirjaudu Twitch- tai Kick-tilillä oikeasta yläkulmasta päivittääksesi ja varustaaksesi korttejasi.</p>
        </div>
      ) : (
        /* MAIN 3-COLUMN OBSIDIAN FORGE (matches mockup!) */
        <div className={`wv2-grid ${subTab === 'fusion' ? 'is-fusion-focus' : ''}`}>
          {/* LEFT COLUMN: Valittu kortti — only shown in Korttipaja, hidden during Crafting/Yhdistäminen! */}
          {subTab === 'workshop' && (
          <section className="wv2-panel wv2-left-col">
            <h3 className="wv2-panel-title">Valittu kortti</h3>

            {activeCard && activeRow ? (
              <>
                <div className={`wv2-selected-card-stage ${hoverEquipPreview && !hoverEquipPreview.locked && !hoverEquipPreview.sameAsCurrent ? 'is-hover-preview' : ''}`}>
                  <HeroCard
                    card={activeCard}
                    deltas={hoverEquipPreview && !hoverEquipPreview.locked && !hoverEquipPreview.sameAsCurrent ? hoverEquipPreview.deltas : undefined}
                    fusion={fusionTick}
                    target={heroRef}
                  />
                </div>

                {hoverEquipPreview && (
                  <div className={`wv2-hover-diff-box ${hoverEquipPreview.locked ? 'is-locked' : hoverEquipPreview.replacingItem ? 'is-replace' : ''}`} role="status">
                    <div className="wv2-hover-diff-head">
                      {hoverEquipPreview.locked ? (
                        <span>🔒 Lukittu paikka ({slotLabels[hoverEquipPreview.item.slot]})</span>
                      ) : hoverEquipPreview.sameAsCurrent ? (
                        <span>✓ {hoverEquipPreview.item.label} on jo käytössä</span>
                      ) : hoverEquipPreview.replacingItem ? (
                        <span>🔄 Korvaa: <b>{hoverEquipPreview.replacingItem.label}</b> → <em>{hoverEquipPreview.awakened ? '✨ ' : ''}{hoverEquipPreview.item.label}</em></span>
                      ) : (
                        <span>✨ Kiinnitä: <em>{hoverEquipPreview.awakened ? '✨ ' : ''}{hoverEquipPreview.item.label}</em></span>
                      )}
                    </div>
                    {!hoverEquipPreview.locked && !hoverEquipPreview.sameAsCurrent && (
                      <div className="wv2-hover-diff-chips">
                        {hoverEquipPreview.changes.length === 0 ? (
                          <span className="wv2-hover-chip is-neutral">Ei tilastomuutosta</span>
                        ) : hoverEquipPreview.changes.map((c) => {
                          const good = c.lowerIsBetter ? c.diff < 0 : c.diff > 0
                          return (
                            <span key={c.label} className={`wv2-hover-chip ${good ? 'is-up' : 'is-down'}`}>
                              {c.label} <b>{c.diff > 0 ? `+${c.diff}` : c.diff}{c.suffix ?? ''}</b>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeDraft && <HeroSpecialsBar draft={activeDraft} />}

                <div className="wv2-selected-quick-row">
                  <button
                    type="button"
                    className={`wv2-pill-btn ${activeIsFav ? 'is-fav' : ''}`}
                    disabled={!activeIsFav && favoriteIds.length >= favoriteLimit}
                    onClick={() => toggleFavorite(activeRow.hero.id)}
                  >
                    {activeIsFav ? `★ Suosikki (${favoriteIds.length}/${favoriteLimit})` : `☆ Lisää suosikiksi (${favoriteIds.length}/${favoriteLimit})`}
                  </button>
                  <button type="button" className="wv2-pill-btn is-primary" disabled={busy} onClick={() => void joinRaid()}>
                    ⚔ Lähetä raidiin
                  </button>
                  <button
                    type="button"
                    className={`wv2-pill-btn ${needsRepair ? 'is-primary' : ''}`}
                    disabled={busy || !needsRepair || balance < fullRepairCost}
                    title={needsRepair ? `Korjaa ${activeRow.hero.name} täyteen (+${spent} kestoa)` : inRepairShop ? `Korjaamossa (${activeCondition?.repairingRounds} taistelua)` : 'Kortin kestävyys on täynnä'}
                    onClick={() => void repairActiveCard()}
                  >
                    {needsRepair
                      ? `🔧 Korjaa kortti (${fullRepairCost.toFixed(2)} 🪙)`
                      : inRepairShop
                        ? `🔧 Korjaamossa (${activeCondition?.repairingRounds}k)`
                        : '✓ Kesto täynnä'}
                  </button>
                  <button
                    type="button"
                    className={`wv2-pill-btn ${damagedFavorites.length > 0 ? 'is-primary' : ''}`}
                    disabled={busy || damagedFavorites.length === 0 || balance < favoritesRepairCost}
                    title={damagedFavorites.length > 0 ? `Korjaa kaikki ${damagedFavorites.length} kulunutta suosikkikorttia kullalla` : 'Kaikki suosikkikortit ovat kunnossa'}
                    onClick={() => void repairAllFavorites()}
                  >
                    {damagedFavorites.length > 0
                      ? `✨ Korjaa suosikit (${damagedFavorites.length} · ${favoritesRepairCost.toFixed(2)} 🪙)`
                      : '✓ Suosikit kunnossa'}
                  </button>
                </div>
              </>
            ) : (
              <p className="wv2-muted-note">Ei valittua hahmokorttia.</p>
            )}
          </section>
          )}

          {/* CENTER COLUMN: Korttipaja = Varusteet & Suosikit · Yhdistäminen = Craftaus & Yhdistäminen */}
          {subTab === 'workshop' ? (
            <section className="wv2-panel wv2-equip-station">
              {/* Generated Tabletop Craftaaminen / Yhdistäminen Portal Plaque Button — right at the TOP! */}
              <button
                type="button"
                className="wv2-craft-portal-btn is-workshop-top"
                onClick={openFusionEmpty}
              >
                <img
                  className="wv2-craft-portal-img"
                  src={`${basePath}cards/ui-v2-craft-portal.jpg`}
                  alt=""
                  aria-hidden="true"
                />
                <span className="wv2-craft-portal-overlay">
                  <strong>✦ Siirry Valmistukseen{pendingUpgrade ? (pendingReady ? ' ✨ Valmis!' : ' ⏳') : ''}</strong>
                  <small>
                    {pendingUpgrade
                      ? (pendingReady ? '✨ Taonta valmis! Lunasta lopputulos →' : `⏳ Taonta käynnissä · ${formatUpgradeCountdown(pendingRemainingMs)}`)
                      : canUpgradeMore
                        ? `Avaa seuraava varustepaikka (${nextSlotLabel ?? 'uusi paikka'}) ja päivitä kortteja →`
                        : 'Yhdistä ja päivitä hahmoja, aseita ja varusteita →'}
                  </small>
                </span>
              </button>

              {activeCard && activeRow ? (
                <>
                  {/* 6 Visual Equipment Slots on Selected Hero */}
                  <div className="wv2-equip-section">
                    <div className="wv2-slot-grid">
                      {(['weapon', ...slots] as const).map((slotKey) => {
                        const unlocked = canEquipSlot(slotKey, activeDraft?.hero)
                        const equippedId = slotKey === 'weapon' ? activeDraft?.weapon : activeDraft?.parts?.[slotKey]
                        const equippedItem = equippedId ? allConsumables.find((c) => c.id === equippedId) ?? null : null
                        const isFilteredHere = slotFilter === slotKey
                        const isHoverTarget = hoverEquipPreview?.slotKey === slotKey
                        return (
                          <div
                            key={slotKey}
                            className={`wv2-gear-socket ${equippedItem ? 'is-filled' : unlocked ? 'is-open' : 'is-locked'} ${isFilteredHere ? 'is-slot-selected' : ''} ${isHoverTarget ? 'is-hover-target' : ''}`}
                            onClick={() => {
                              if (!unlocked) {
                                openFusionEmpty()
                              } else if (isFilteredHere) {
                                setSlotFilter('all')
                              } else {
                                setSlotFilter(slotKey)
                                setFilter(slotKey === 'weapon' ? 'weapons' : 'gear')
                              }
                            }}
                          >
                            <div className="wv2-gear-socket-head">
                              <span>{slotKey === 'weapon' ? '⚔ Ase' : slotLabels[slotKey]}</span>
                              {equippedItem ? (
                                <em className="is-ok">✓ Kiinnitetty</em>
                              ) : unlocked ? (
                                <em className="is-open">{isFilteredHere ? 'Valittu' : 'Avoin'}</em>
                              ) : (
                                <em className="is-lock">🔒 Lukittu</em>
                              )}
                            </div>

                            {equippedItem ? (
                              <>
                                <div className="wv2-gear-socket-card">
                                  <div className="collectible item-card wv2-socket-mini-face" {...equipmentCardPrint(equippedItem)}>
                                    <EquipmentCardFace
                                      item={equippedItem}
                                      state="Käytössä"
                                      awakenedStats={(activeDraft as Draft & { awakenedMods?: Record<string, HiddenStatValues> })?.awakenedMods?.[slotKey] ?? null}
                                    />
                                  </div>
                                </div>
                                <span className="wv2-mini-btn wv2-socket-replace-btn">Korvaa</span>
                              </>
                            ) : unlocked ? (
                              <div className="wv2-gear-socket-empty">
                                <span className="wv2-socket-plus">+</span>
                                <small>{slotKey === 'weapon' ? 'Näytä asekortit oikealla' : `Näytä ${slotLabels[slotKey]}-kortit`}</small>
                              </div>
                            ) : (
                              <div className="wv2-gear-socket-empty is-locked">
                                <span className="wv2-socket-lock">🔒</span>
                                <small>Avaa yhdistämällä Craftauksessa</small>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Visual 6-Slot Reorderable Favorite Cards Tray */}
                  <div className="wv2-fav-tray-section">
                    <div className="wv2-section-bar">
                      <div>
                        <strong>★ Suosikkikortit ({favoriteHeroRows.length}/{favoriteLimit})</strong>
                        <small>Raahaa suosikkikortteja tai käytä ‹ › nuolia vaihtaaksesi järjestystä. Näkyvät Taistelussa tässä järjestyksessä.</small>
                      </div>
                    </div>

                    <div className="wv2-fav-slots-grid">
                      {Array.from({ length: favoriteLimit }, (_, idx) => {
                        const favRow = favoriteHeroRows[idx]
                        if (!favRow) {
                          return (
                            <div key={`fav-empty-${idx}`} className="wv2-fav-slot is-empty" onClick={() => { setSlotFilter('all'); setFilter('heroes') }}>
                              <span className="wv2-fav-empty-star">☆</span>
                              <small>Vapaa suosikkipaikka</small>
                            </div>
                          )
                        }
                        const isAct = favRow.hero.id === activeHeroId
                        const printed = assembleCard(favRow.draft, favRow.condition)
                        return (
                          <div
                            key={favRow.hero.id}
                            className={`wv2-fav-slot is-filled ${isAct ? 'is-active' : ''} ${dragOverFavIndex === idx ? 'is-drag-target' : ''}`}
                            draggable
                            onDragStart={(e) => {
                              setDragFavIndex(idx)
                              e.dataTransfer.effectAllowed = 'move'
                              e.dataTransfer.setData('text/pirstale-fav-idx', String(idx))
                            }}
                            onDragOver={(e) => {
                              e.preventDefault()
                              if (dragFavIndex !== null && dragFavIndex !== idx) setDragOverFavIndex(idx)
                            }}
                            onDragLeave={() => {
                              if (dragOverFavIndex === idx) setDragOverFavIndex(null)
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              const raw = e.dataTransfer.getData('text/pirstale-fav-idx')
                              const from = raw ? Number(raw) : dragFavIndex
                              if (typeof from === 'number' && Number.isFinite(from) && from !== idx) {
                                reorderFavorites(from, idx)
                              }
                              setDragFavIndex(null)
                              setDragOverFavIndex(null)
                            }}
                            onDragEnd={() => {
                              setDragFavIndex(null)
                              setDragOverFavIndex(null)
                            }}
                          >
                            <div className="wv2-fav-order-controls">
                              {idx > 0 && (
                                <button type="button" className="wv2-fav-shift" title="Siirrä vasemmalle" onClick={() => reorderFavorites(idx, idx - 1)}>‹</button>
                              )}
                              {idx < favoriteHeroRows.length - 1 && (
                                <button type="button" className="wv2-fav-shift" title="Siirrä oikealle" onClick={() => reorderFavorites(idx, idx + 1)}>›</button>
                              )}
                              <button
                                type="button"
                                className="wv2-fav-remove"
                                title="Poista suosikeista"
                                onClick={() => toggleFavorite(favRow.hero.id)}
                              >
                                ✕
                              </button>
                            </div>
                            <div className="wv2-fav-slot-card" onClick={() => setInspectHeroId(favRow.hero.id)}>
                              <MiniHeroCard card={printed} active={false} disabled={false} />
                            </div>
                            <button
                              type="button"
                              className={`wv2-mini-btn ${isAct ? 'is-base-active' : ''}`}
                              disabled={isAct || busy}
                              onClick={() => void selectHero(favRow.hero.id)}
                            >
                              {isAct ? '★ Valittuna' : 'Valitse'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <p className="wv2-muted-note">Valitse hahmokortti kokoelmasta aloittaaksesi varustamisen.</p>
              )}
            </section>
          ) : (
          <section
            className={`wv2-panel wv2-center-altar ${selectedSacrifice || gearSacFilled || pendingUpgrade ? 'is-charged' : ''} ${lastUpgrade?.succeeded || gearOutcome?.succeeded || (pendingReady && pendingUpgrade?.succeeded) ? 'is-fusion-surge' : ''}`}
          >
            {/* Matching Tabletop Portal Plaque Button back to Korttipaja — placed cleanly at the TOP */}
            <button
              type="button"
              className="wv2-craft-portal-btn is-workshop-return"
              onClick={() => setSubTab('workshop')}
            >
              <img
                className="wv2-craft-portal-img"
                src={`${basePath}cards/ui-v2-workshop-portal.jpg`}
                alt=""
                aria-hidden="true"
              />
              <span className="wv2-craft-portal-overlay">
                <strong>⚔ Siirry Korttipajaan</strong>
                <small>Kiinnitä ase- ja varustekortteja, korjaa kortteja ja järjestä suosikit →</small>
              </span>
            </button>

            {pendingUpgrade ? (() => {
              const targetRow = heroes.find((r) => r.hero.id === pendingUpgrade.targetId) ?? activeRow
              const sacCard = pendingUpgrade.sacrificeSnapshot
                ? assembleCard(pendingUpgrade.sacrificeSnapshot.draft, pendingUpgrade.sacrificeSnapshot.condition ?? freshCondition)
                : null
              const targetBaseCard = targetRow ? assembleCard(targetRow.draft, targetRow.condition) : null
              const targetUpgradedCard = targetRow
                ? assembleCard(
                  {
                    ...targetRow.draft,
                    hero: {
                      ...targetRow.hero,
                      upgradeLevel: pendingUpgrade.nextStep,
                      ...(pendingUpgrade.rolledStats
                        ? { upgradeStats: addUpgradeStats(targetRow.hero.upgradeStats, pendingUpgrade.rolledStats) }
                        : {}),
                    },
                  },
                  targetRow.condition,
                )
                : null
              const pctDone = pendingUpgrade.durationMs > 0
                ? Math.max(0, Math.min(100, Math.round(((pendingUpgrade.durationMs - pendingRemainingMs) / pendingUpgrade.durationMs) * 100)))
                : 100

              if (!pendingReady || pendingUpgrade.succeeded === undefined) {
                return (
                  <div className="wv2-pending-stage is-forging">
                    <div className="wv2-pending-badge">⏳ TAONTA KÄYNNISSÄ · {pendingUpgrade.heroName} +{pendingUpgrade.nextStep}</div>
                    <div className="wv2-pending-cards-row">
                      {targetBaseCard && (
                        <div className="wv2-pending-card-col">
                          <span className="wv2-slot-caption">Pohjakortti</span>
                          <div className="wv2-input-card is-base is-pulsing">
                            <MiniHeroCard card={targetBaseCard} active={false} disabled />
                          </div>
                        </div>
                      )}
                      <div className="wv2-forging-core">
                        <div className="wv2-forging-orb" aria-hidden="true">✦</div>
                        <strong className="wv2-countdown-clock">{formatUpgradeCountdown(pendingRemainingMs)}</strong>
                        <small>{pctDone}% valmis</small>
                      </div>
                      {sacCard && (
                        <div className="wv2-pending-card-col">
                          <span className="wv2-slot-caption">Uhrikortti</span>
                          <div className="wv2-input-card is-sacrifice is-filled is-pulsing">
                            <MiniHeroCard card={sacCard} active={false} disabled />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="wv2-forge-progress-track">
                      <div className="wv2-forge-progress-fill" style={{ width: `${pctDone}%` }} />
                    </div>
                    <p className="wv2-forge-hint">
                      Onnistumismahdollisuus:{' '}
                      <b className={pendingUpgrade.baseChance && pendingUpgrade.chance > pendingUpgrade.baseChance ? 'wv2-lucky-chance' : ''}>
                        {pendingUpgrade.baseChance && pendingUpgrade.chance > pendingUpgrade.baseChance ? '✨ ' : ''}
                        {pendingUpgrade.chance}%
                      </b>
                      {' '}· Avaa paikan <b>{pendingUpgrade.unlockedSlotLabel ?? 'uusi slotti'}</b>.<br />
                      Taonta jatkuu taustalla — lopputulos paljastuu animaationa kun palaat Korttipajaan ajan päätyttyä!
                    </p>
                  </div>
                )
              }

              if (pendingUpgrade.succeeded) {
                return (
                  <div className="wv2-pending-stage is-win" key={`win-${pendingUpgrade.id}`}>
                    <div className="wv2-pending-badge is-win">✨ YHDISTÄMINEN ONNISTUI!</div>
                    <div className="wv2-merge-reveal-scene">
                      <FusionLightningVfx
                        mode="charged"
                        palette="gold"
                        burst={{ kind: 'win', seq: pendingUpgrade.nextStep * 1000 + pendingUpgrade.id.length }}
                      />
                      <div className="wv2-merge-burst-ring" aria-hidden="true" />
                      {sacCard && (
                        <div className="wv2-merge-sac-behind" aria-hidden="true">
                          <MiniHeroCard card={sacCard} active={false} disabled />
                        </div>
                      )}
                      {targetUpgradedCard && (
                        <div className="wv2-merge-result-front">
                          <HeroCard card={targetUpgradedCard} fusion={fusionTick + 1} target={previewRef} />
                        </div>
                      )}
                    </div>
                    {pendingUpgrade.rolledStats && (
                      <div className="wv2-result-deltas is-rolled">
                        <span>HP <b>+{pendingUpgrade.rolledStats.vitality}</b></span>
                        <span>Hyökk <b>+{pendingUpgrade.rolledStats.attack}</b></span>
                        <span>Suoja <b>+{pendingUpgrade.rolledStats.shield}</b></span>
                        <span>Kritti <b>+{pendingUpgrade.rolledStats.critical}%</b></span>
                        {pendingUpgrade.rolledStats.speed > 0 && <span>Nop <b>+{pendingUpgrade.rolledStats.speed}</b></span>}
                        {pendingUpgrade.rolledStats.heal > 0 && <span>Par <b>+{pendingUpgrade.rolledStats.heal}</b></span>}
                      </div>
                    )}
                    <p className="wv2-reveal-summary is-win">
                      <b>{pendingUpgrade.heroName} +{pendingUpgrade.nextStep}</b> on valmis!
                      {pendingUpgrade.unlockedSlotLabel && <> Avattu uusi varustepaikka: <b>{pendingUpgrade.unlockedSlotLabel}</b>.</>}
                      {' '}Kaikki aiemmat varusteet säilyivät mukana.
                    </p>
                    <button
                      type="button"
                      className="wv2-forge-cta"
                      disabled={busy}
                      onClick={() => void claimPendingUpgrade()}
                    >
                      {busy ? 'Lunastetaan…' : `✨ Lunasta ${pendingUpgrade.heroName} +${pendingUpgrade.nextStep}`}
                    </button>
                  </div>
                )
              }

              return (
                <div className={`wv2-pending-stage is-fail ${trashingTorn ? 'is-trashing' : ''}`} key={`fail-${pendingUpgrade.id}`}>
                  <div className="wv2-pending-badge is-fail">💔 YHDISTÄMINEN EPÄONNISTUI ({pendingUpgrade.chance}%)</div>
                  <div className="wv2-fail-reveal-scene">
                    {sacCard && (
                      <div className="wv2-torn-card-wrap">
                        <span className="wv2-slot-caption">Revitty uhrikortti</span>
                        <div className="wv2-torn-card">
                          <div className="wv2-torn-crack-glow" aria-hidden="true" />
                          <div className="wv2-torn-half is-left">
                            <MiniHeroCard card={sacCard} active={false} disabled />
                          </div>
                          <div className="wv2-torn-half is-right">
                            <MiniHeroCard card={sacCard} active={false} disabled />
                          </div>
                        </div>
                      </div>
                    )}
                    {targetBaseCard && (
                      <div className="wv2-fail-safe-base">
                        <span className="wv2-slot-caption">✓ Pohjakortti säilyi ehjänä</span>
                        <div className="wv2-input-card is-base">
                          <MiniHeroCard card={targetBaseCard} active={false} disabled />
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="wv2-reveal-summary is-fail">
                    Uhrikortti repeytyi taonnassa, mutta <b>{pendingUpgrade.heroName}</b> ja sen varusteet säilyivät täysin ehjinä. Heitä revitty kortti roskiin yrittääksesi uudelleen.
                  </p>
                  <button
                    type="button"
                    className="wv2-trash-btn"
                    disabled={busy}
                    onClick={() => void claimPendingUpgrade()}
                  >
                    {busy ? 'Heitetään roskiin…' : '🗑 Roskiin'}
                  </button>
                </div>
              )
            })() : (() => {
              const altarCharged = Boolean(selectedSacrifice || gearSacFilled)
              const gearTierInfo = gearBaseItem ? itemTier(gearBaseItem.id) : null
              const cardBackRef = fusionHeroCard ?? activeCard ?? fallbackBackCard
              const resultVfxMode: FusionVfxMode = rollReveal?.locked
                ? 'casting'
                : altarCharged
                  ? 'charged'
                  : fusionBase
                    ? 'ready'
                    : 'idle'
              const resultVfxPalette: FusionVfxPalette = fusionHeroRow
                ? tierToVfxPalette(fusionHeroRow.hero.tier)
                : gearTierInfo
                  ? tierToVfxPalette(gearTierInfo.tier)
                  : 'arcane'
              const handleDropOnBase = (e: React.DragEvent) => {
                e.preventDefault()
                setDragOverBase(false)
                // Swap Uhrikortti -> Pohjakortti when dragging sacrifice hero onto base hero
                const swapFromSac = e.dataTransfer.getData('text/pirstale-swap-sac')
                if (swapFromSac && fusionHeroRow && selectedSacrifice && swapFromSac === selectedSacrifice.hero.id) {
                  const oldBaseId = fusionHeroRow.hero.id
                  setFusionBase({ kind: 'hero', heroId: selectedSacrifice.hero.id })
                  setSacrificeId(oldBaseId)
                  setGearOutcome(null)
                  setLastUpgrade(null)
                  return
                }
                const droppedAwId = e.dataTransfer.getData('text/pirstale-awakened-id')
                if (droppedAwId && awakenedGearList.some((a) => a.id === droppedAwId)) {
                  placeFusionBase({ kind: 'gear_awakened', awakenedId: droppedAwId })
                  return
                }
                const droppedGearId = e.dataTransfer.getData('text/pirstale-gear-id')
                if (droppedGearId && (gearStock[droppedGearId] ?? 0) > 0 && hasHiddenStats(droppedGearId)) {
                  placeFusionBase({ kind: 'gear_raw', itemId: droppedGearId })
                  return
                }
                const droppedHeroId = e.dataTransfer.getData('text/pirstale-hero-id')
                if (droppedHeroId && heroes.some((h) => h.hero.id === droppedHeroId)) {
                  placeFusionBase({ kind: 'hero', heroId: droppedHeroId })
                }
              }
              const handleDropOnSac = (e: React.DragEvent) => {
                e.preventDefault()
                setDragOverSac(false)
                // Swap Pohjakortti -> Uhrikortti when dragging base hero onto sacrifice hero
                const swapFromBase = e.dataTransfer.getData('text/pirstale-swap-base')
                if (swapFromBase && fusionHeroRow && selectedSacrifice && swapFromBase === fusionHeroRow.hero.id) {
                  const oldSacId = selectedSacrifice.hero.id
                  setFusionBase({ kind: 'hero', heroId: oldSacId })
                  setSacrificeId(fusionHeroRow.hero.id)
                  setGearOutcome(null)
                  setLastUpgrade(null)
                  return
                }
                if (fusionHeroRow) {
                  const droppedId = e.dataTransfer.getData('text/pirstale-hero-id')
                  if (droppedId && upgradeCandidates.some((c) => c.hero.id === droppedId)) {
                    setSacrificeId(droppedId)
                  }
                } else if (gearRules?.anyMaterial && !busy) {
                  const dt=e.dataTransfer
                  const id=dt.getData('text/pirstale-gear-id')
                  const aw=dt.getData('text/pirstale-awakened-id')
                  const key=id ? `gear:${id}` : aw ? `awakened:${aw}` : `hero:${dt.getData('text/pirstale-hero-id')}`
                  unique.choose(key)
                } else if (gearBaseItem && gearHasEnoughCopies && gearSacNeeded > 0) {
                  const droppedGearId = e.dataTransfer.getData('text/pirstale-gear-id')
                  if (droppedGearId === gearBaseItem.id) {
                    setGearSacrificeReady(true)
                  }
                }
              }
              return (
              <>
                <div className="wv2-fusion-stage" ref={fusionStageRef}>
                  {/* Left inputs: Pohjakortti (starts EMPTY until player places a hero, weapon, or gear!) + Uhrikortti / Materiaali */}
                  <div className="wv2-fusion-inputs">
                    <div className="wv2-slot-block">
                      <span className="wv2-slot-caption">Pohjakortti</span>
                      <div
                        className="wv2-slot-halo-wrap"
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverBase(true) }}
                        onDragLeave={() => setDragOverBase(false)}
                        onDrop={handleDropOnBase}
                      >
                        <div
                          ref={baseSlotRef}
                          className={`wv2-input-card is-base ${!fusionBase ? 'is-empty-base' : ''} ${dragOverBase ? 'is-drop-hover' : ''}`}
                          draggable={Boolean(fusionHeroRow)}
                          onDragStart={(e) => {
                            if (!fusionHeroRow) return
                            e.dataTransfer.setData('text/pirstale-swap-base', fusionHeroRow.hero.id)
                            e.dataTransfer.setData('text/pirstale-hero-id', fusionHeroRow.hero.id)
                          }}
                        >
                          {fusionHeroCard && fusionHeroRow ? (
                            <>
                              <MiniHeroCard card={fusionHeroCard} active={false} disabled />
                              <button
                                type="button"
                                className="wv2-clear-sac"
                                title="Tyhjennä pohjakortti"
                                onClick={() => placeFusionBase(null)}
                              >
                                ✕
                              </button>
                            </>
                          ) : gearBaseItem ? (
                            <>
                              <div className="collectible item-card wv2-forge-gear-card" {...equipmentCardPrint(gearBaseItem)}>
                                <EquipmentCardFace
                                  item={gearBaseItem}
                                  state={gearBaseAw ? (gearBaseAw.isMaxed ? '★ MAX' : `✨ ${gearBaseAw.qualityPct}%`) : `${gearOwned} kpl`}
                                  awakenedStats={gearBaseAw?.hiddenStats ?? null}
                                />
                              </div>
                              <button
                                type="button"
                                className="wv2-clear-sac"
                                title="Tyhjennä pohjakortti"
                                onClick={() => placeFusionBase(null)}
                              >
                                ✕
                              </button>
                            </>
                          ) : (
                            <div className="wv2-sacred-empty-card is-cardback">
                              <SacrificeCardBack card={cardBackRef} />
                              <div className="wv2-sacred-empty-content is-cardback-overlay">
                                <strong>Valitse pohjakortti</strong>
                                <small>Valitse <b>✦ Pohjaksi</b> tai vedä hahmo, ase tai varuste kokoelmasta</small>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <small className="wv2-slot-sub">
                        {fusionHeroRow
                          ? `${fusionTierInfo.label} · ${maxGearSlotsForTier(fusionHeroRow.hero) + 1}/6 paikkaa`
                          : gearBaseItem && gearTierInfo
                            ? `${gearTierInfo.label} · ${slotLabels[gearBaseItem.slot]}${gearBaseAw ? ` · Laatu ${gearBaseAw.qualityPct}%` : ''}`
                            : 'Tyhjä paikka — valitse kortti kokoelmasta'}
                      </small>
                    </div>

                    <div className="wv2-slot-block">
                      <span className="wv2-slot-caption">Uhrikortti / Materiaali</span>
                      <div
                        className="wv2-slot-halo-wrap"
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSac(true) }}
                        onDragLeave={() => setDragOverSac(false)}
                        onDrop={handleDropOnSac}
                      >
                        <div
                          ref={sacSlotRef}
                          className={`wv2-input-card is-sacrifice ${dragOverSac ? 'is-drop-hover' : ''} ${altarCharged ? 'is-filled' : ''}`}
                          draggable={Boolean(selectedSacrifice)}
                          onDragStart={(e) => {
                            if (!selectedSacrifice) return
                            e.dataTransfer.setData('text/pirstale-swap-sac', selectedSacrifice.hero.id)
                            e.dataTransfer.setData('text/pirstale-hero-id', selectedSacrifice.hero.id)
                          }}
                        >
                          {fusionHeroRow ? (
                            selectedSacrifice ? (
                              <>
                                <MiniHeroCard card={assembleCard(selectedSacrifice.draft, selectedSacrifice.condition)} active={false} disabled />
                                <button
                                  type="button"
                                  className="wv2-clear-sac"
                                  title="Poista uhrikortti"
                                  onClick={() => setSacrificeId('')}
                                >
                                  ✕
                                </button>
                              </>
                            ) : (
                              <div className="wv2-sacred-empty-card is-cardback">
                                <SacrificeCardBack card={cardBackRef} />
                                <div className="wv2-sacred-empty-content is-cardback-overlay">
                                  <strong>{upgradeCandidates.length > 0 ? 'Laita uhrikortti tähän' : 'Ei tuplakorttia'}</strong>
                                  <small>
                                    {upgradeCandidates.length > 0
                                      ? `${fusionHeroRow.hero.name} (${fusionTierInfo.label}) · ${upgradeCandidates.length} vapaana`
                                      : `Tarvitset toisen ${fusionTierInfo.label} ${fusionHeroRow.hero.name} -kortin`}
                                  </small>
                                  {upgradeCandidates.length > 0 && (
                                    <button
                                      type="button"
                                      className="wv2-quick-pick-btn"
                                      onClick={() => setSacrificeId(upgradeCandidates[0].hero.id)}
                                    >
                                      + Lisää kortti
                                    </button>
                                  )}
                                </div>
                              </div>
                            )
                          ) : gearBaseItem && gearRules ? (
                            gearRules.anyMaterial ? (
                              <UniqueMaterial picker={unique} busy={busy} />
                            ) : gearSacFilled ? (
                              <>
                                <div className="collectible item-card wv2-forge-gear-card" {...equipmentCardPrint(gearBaseItem)}>
                                  <EquipmentCardFace
                                    item={gearBaseItem}
                                    state={`×${gearSacNeeded} uhrataan`}
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="wv2-clear-sac"
                                  title="Poista uhrikortit"
                                  onClick={() => setGearSacrificeReady(false)}
                                >
                                  ✕
                                </button>
                              </>
                            ) : (
                              <div className="wv2-sacred-empty-card is-cardback">
                                <SacrificeCardBack card={cardBackRef} />
                                <div className="wv2-sacred-empty-content is-cardback-overlay">
                                  <strong>{gearHasEnoughCopies ? 'Laita uhrikortti tähän' : 'Ei tarpeeksi kopioita'}</strong>
                                  <small>
                                    Vaatii ×{gearSacNeeded} kpl korttia {gearBaseItem.label} ({gearAvailableSac} vapaana)
                                  </small>
                                  {gearHasEnoughCopies && (
                                    <button
                                      type="button"
                                      className="wv2-quick-pick-btn"
                                      onClick={() => setGearSacrificeReady(true)}
                                    >
                                      + Lisää ×{gearSacNeeded}
                                    </button>
                                  )}
                                </div>
                              </div>
                            )
                          ) : (
                            <div className="wv2-sacred-empty-card is-cardback">
                              <SacrificeCardBack card={cardBackRef} />
                              <div className="wv2-sacred-empty-content is-cardback-overlay">
                                <strong>Uhrikortti</strong>
                                <small>Aseta ensin pohjakortti yläpaikkaan</small>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* WebGL GLSL fluid/water-energy glow streams flowing along exact arrows from Pohjakortti & Uhrikortti into Lopputulos */}
                  {arcGeom && (
                    <FusionArrowFlowShader
                      geom={arcGeom}
                      baseActive={Boolean(fusionBase)}
                      sacActive={altarCharged}
                      casting={Boolean(rollReveal?.locked)}
                      surgeSeq={vfxBurst?.seq ?? 0}
                    />
                  )}

                  {/* Right output: Hero upgrade preview, Gear Päivitä/Paranna preview, OR clean empty awaiting slot */}
                  <div className="wv2-fusion-result">
                    {!fusionBase ? (
                      <>
                        <span className="wv2-result-title">Lopputulos</span>
                        <div className="wv2-result-halo-wrap">
                          <FusionLightningVfx mode={resultVfxMode} palette={resultVfxPalette} burst={vfxBurst} />
                          <div ref={resultSlotRef} className={`wv2-result-anchor ${rollReveal?.locked ? 'is-casting-tremor' : ''} ${vfxImpact ? `is-vfx-impact-${vfxImpact}` : ''}`}>
                            <div className="wv2-result-empty-card" aria-label="Ei valittua pohjakorttia">
                              <SacrificeCardBack card={cardBackRef} />
                              <span className="wv2-result-empty-q" aria-hidden="true">?</span>
                            </div>
                          </div>
                        </div>
                        <p className="wv2-result-empty-tip">
                          Valitse tai vedä pohjakortti kokoelmasta — hahmokortit avaavat lisävarustepaikkoja, ja ase- tai varustekortit avaavat ja parantavat lukittuja ominaisuuksia.
                        </p>
                      </>
                    ) : fusionHeroRow ? (
                      fusionCanUpgradeMore && upgradedPreviewCard ? (
                        <>
                          <span className="wv2-result-title">
                            Lopputulos: <b>{fusionHeroRow.hero.name} +{nextUpgradeStep}</b> <em>({fusionTierInfo.label})</em>
                          </span>
                          <div className="wv2-result-halo-wrap">
                            <FusionLightningVfx mode={resultVfxMode} palette={resultVfxPalette} burst={vfxBurst} />
                            <div ref={resultSlotRef} className={`wv2-result-anchor ${rollReveal?.locked ? 'is-casting-tremor' : ''} ${vfxImpact ? `is-vfx-impact-${vfxImpact}` : ''}`}>
                              <div
                                className={`wv2-result-card-wrap ${selectedSacrifice ? 'is-electrified' : 'is-preview-awaiting'} ${lastUpgrade?.succeeded ? 'is-glow-win' : ''}`}
                              >
                                <HeroCard
                                  card={upgradedPreviewCard}
                                  deltas={upgradedPreviewDeltas}
                                  fusion={fusionTick}
                                  target={previewRef}
                                />
                              </div>
                            </div>
                          </div>
                          {!selectedSacrifice && (
                            <small className="wv2-result-await-hint">
                              Aseta uhrikortti vasemmalle nähdäksesi mahdolliset lisästatsit ja käynnistääksesi yhdistämisen
                            </small>
                          )}

                          {selectedSacrifice && statRanges && (() => {
                            const statLabelsMap: Record<string, string> = {
                              vitality: 'HP',
                              attack: 'Hyökk',
                              shield: 'Suoja',
                              critical: 'Kritti',
                              speed: 'Nop',
                              heal: 'Parannus',
                            }
                            const w = statRanges.weights
                            const sh = statRanges.sacrificeShifts
                            const sacBoosted = Object.entries(sh)
                              .filter(([, v]) => v >= 0.08)
                              .sort((a, b) => b[1] - a[1])
                              .map(([k]) => statLabelsMap[k])
                            const chipCls = (k: 'vitality' | 'attack' | 'shield' | 'critical' | 'speed' | 'heal') =>
                              sh[k] >= 0.08 ? 'is-sac-boost' : w[k] >= 0.62 ? 'is-role-focus' : ''
                            return (
                            <div className="wv2-roll-ranges-panel">
                              <span className="wv2-roll-ranges-label">
                                ⚡ Mahdolliset lisästatsit · Roolipainotus: <b>{statRanges.role}</b>
                              </span>
                              <div className="wv2-result-deltas">
                                <span className={chipCls('vitality')}>HP <b>+{statRanges.vitality[0]}–{statRanges.vitality[1]}</b>{w.vitality >= 0.62 ? ' ▲' : ''}</span>
                                <span className={chipCls('attack')}>Hyökk <b>+{statRanges.attack[0]}–{statRanges.attack[1]}</b>{w.attack >= 0.62 ? ' ▲' : ''}</span>
                                <span className={chipCls('shield')}>Suoja <b>+{statRanges.shield[0]}–{statRanges.shield[1]}</b>{w.shield >= 0.62 ? ' ▲' : ''}</span>
                                <span className={chipCls('critical')}>Kritti <b>+{statRanges.critical[0]}–{statRanges.critical[1]}%</b>{w.critical >= 0.62 ? ' ▲' : ''}</span>
                                <span className={chipCls('speed')}>Nop <b>+{statRanges.speed[0]}–{statRanges.speed[1]}</b>{w.speed >= 0.62 ? ' ▲' : ''}</span>
                                <span className={chipCls('heal')}>Par <b>+{statRanges.heal[0]}–{statRanges.heal[1]}</b>{w.heal >= 0.34 ? ' ▲' : ''}</span>
                                {nextSlotLabel && (
                                  <span className="is-slot">🔓 Avaa varustepaikan: <b>{nextSlotLabel}</b></span>
                                )}
                              </div>
                              {sacBoosted.length > 0 && (
                                <span className="wv2-sac-influence-note">
                                  ✦ Uhrikortin vaikutus: <b>{sacBoosted.join(' · ')} ▲</b>
                                </span>
                              )}
                            </div>
                            )
                          })()}
                        </>
                      ) : (
                        <div ref={resultSlotRef} className="wv2-maxed-card">
                          <span className="wv2-maxed-star">✦</span>
                          <strong>Kaikki 6 varustepaikkaa auki!</strong>
                          <p>{fusionHeroRow.hero.name} ({fusionTierInfo.label}{fusionCurUpgradeLevel > 0 ? ` +${fusionCurUpgradeLevel}` : ''}) on saavuttanut maksimimäärän varustepaikkoja.</p>
                        </div>
                      )
                    ) : gearBaseItem && gearTierInfo ? (
                      <>
                        <span className="wv2-result-title">
                          {gearBaseAw?.isMaxed
                            ? <>★ Maksimitaso: <b>{gearBaseItem.label}</b></>
                            : isGearReroll
                              ? <>Parannettava kortti: <b>✨ {gearBaseItem.label}</b> <em>({gearTierInfo.label})</em></>
                              : <>Lopputulos: <b>Päivitetty {gearBaseItem.label}</b> <em>({gearTierInfo.label})</em></>}
                        </span>
                        <div className="wv2-result-halo-wrap">
                          <FusionLightningVfx mode={resultVfxMode} palette={resultVfxPalette} burst={vfxBurst} />
                          <div ref={resultSlotRef} className={`wv2-result-anchor ${rollReveal?.locked ? 'is-casting-tremor' : ''} ${vfxImpact ? `is-vfx-impact-${vfxImpact}` : ''}`}>
                            <div
                              className={`wv2-result-card-wrap is-gear-result ${gearSacFilled ? 'is-electrified' : 'is-preview-awaiting'} ${gearOutcome?.succeeded ? 'is-glow-win' : ''}`}
                            >
                              <div className="collectible item-card wv2-forge-gear-result-face" {...equipmentCardPrint(gearBaseItem)}>
                                <EquipmentCardFace
                                  item={gearBaseItem}
                                  state={gearBaseAw ? (gearBaseAw.isMaxed ? '★ MAX' : `✨ Päivitetty · ${gearBaseAw.qualityPct}%`) : '✨ Päivitettävissä'}
                                  awakenedStats={gearBaseAw?.hiddenStats ?? null}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {gearBaseAw ? (() => {
                          const unlockedSpecs = gearHiddenSpecs.filter(
                            (spec) => Number(gearBaseAw.hiddenStats[spec.key as keyof HiddenStatValues] ?? 0) > 0,
                          )
                          const lockedCount = Math.max(0, gearHiddenSpecs.length - unlockedSpecs.length)
                          return (
                            <div className="wv2-roll-ranges-panel wv2-gear-specs-panel">
                              <span className="wv2-roll-ranges-label">
                                ✨ Avatut ominaisuudet ({unlockedSpecs.length}/{gearHiddenSpecs.length}) · Laatu <b>{gearBaseAw.qualityPct} %</b>{gearBaseAw.isMaxed ? ' · ★ MAKSIMI!' : ''}
                              </span>
                              <div className="wv2-result-deltas">
                                {unlockedSpecs.map((spec) => {
                                  const curVal = Number(gearBaseAw.hiddenStats[spec.key as keyof HiddenStatValues] ?? 0)
                                  return (
                                    <span key={spec.key} className={curVal >= spec.max ? 'is-slot' : 'is-role-focus'}>
                                      {spec.label} <b>+{curVal}{spec.suffix}</b> <em>({spec.min}–{spec.max}{spec.suffix})</em>
                                    </span>
                                  )
                                })}
                                {Array.from({ length: lockedCount }, (_, idx) => (
                                  <span key={`lock-${idx}`} aria-label="Lukittu ominaisuus">🔒</span>
                                ))}
                              </div>
                              {!gearBaseAw.isMaxed && gearRules && (
                                <span className="wv2-sac-influence-note">
                                  {lockedCount > 0
                                    ? <>✨ Päivitetyn kortin etu: <b>+{gearRules.rerollBonus} % suurempi onnistuminen</b> · Seuraava valmistus avaa <b>yhden lukitun ominaisuuden</b> säilyttäen jo avatut!</>
                                    : <>✨ Päivitetyn kortin etu: <b>+{gearRules.rerollBonus} % suurempi onnistuminen</b> · Uudelleenheitto arpoo kaikki avatut ominaisuudet yhdessä (voivat nousta tai laskea).</>}
                                </span>
                              )}
                            </div>
                          )
                        })() : (
                          <div className="wv2-roll-ranges-panel wv2-gear-specs-panel">
                            <span className="wv2-roll-ranges-label">
                              {Array.from({ length: gearHiddenSpecs.length }, () => '🔒').join(' ')}
                            </span>
                            {'lore' in gearBaseItem && gearBaseItem.lore && (
                              <blockquote className="wv2-gear-lore-clue">{gearBaseItem.lore}</blockquote>
                            )}
                            <span className="wv2-sac-influence-note">
                              {gearHiddenSpecs.length > 1
                                ? 'Jokainen lukittu ominaisuus avataan erikseen yksi kerrallaan. Päivitetty kortti jää vapaaksi varastoosi.'
                                : 'Päivitetty kortti jää vapaaksi varastoosi (ei kiinnity hahmoihin automaattisesti).'}
                            </span>
                          </div>
                        )}

                        {gearOutcome && (() => {
                          const prevQuality = gearOutcome.prevStats
                            ? gearHiddenQuality(gearOutcome.itemId, gearOutcome.prevStats)
                            : null
                          const nextQuality = gearOutcome.card
                            ? gearHiddenQuality(gearOutcome.itemId, gearOutcome.card.hiddenStats)
                            : null
                          const unlockedMore = Boolean(
                            gearOutcome.succeeded
                            && nextQuality
                            && (gearOutcome.kind === 'awaken' || (prevQuality && nextQuality.unlockedCount > prevQuality.unlockedCount)),
                          )
                          const rerollDelta = gearOutcome.kind === 'reroll' && !unlockedMore && nextQuality && prevQuality
                            ? nextQuality.qualityPct - prevQuality.qualityPct
                            : 0
                          const remainingLocks = nextQuality ? Math.max(0, nextQuality.totalCount - nextQuality.unlockedCount) : 0
                          return (
                            <div className={`wv2-gear-outcome ${gearOutcome.succeeded ? (rerollDelta < 0 ? 'is-down' : 'is-win') : 'is-fail'}`} role="status">
                              <strong>
                                {gearOutcome.succeeded
                                  ? (unlockedMore
                                    ? `✨ OMINAISUUS AVATTU (${gearOutcome.chance} %)! ${gearOutcome.itemLabel} on varastossasi.`
                                    : rerollDelta > 0
                                      ? `🌟 PARANNETTU (${gearOutcome.chance} %)! ${gearOutcome.itemLabel} vahvistui!`
                                      : rerollDelta < 0
                                        ? `🎲 UUDELLEENHEITTO (${gearOutcome.chance} %)! ${gearOutcome.itemLabel} sai heikommat arvot.`
                                        : `🎲 UUDELLEENHEITTO (${gearOutcome.chance} %)! ${gearOutcome.itemLabel} sai uudet arvot.`)
                                  : `💨 Epäonnistui (${gearOutcome.chance} %). ${gearOutcome.kind === 'awaken' ? 'Pohjakortti säilyi varastossa.' : 'Päivitetty kortti säilyi ennallaan.'}`}
                              </strong>
                              {gearOutcome.succeeded && gearOutcome.card && (
                                <small>
                                  {itemHiddenStatSpec(gearOutcome.itemId)
                                    .filter((s) => Number(gearOutcome.card?.hiddenStats[s.key as keyof HiddenStatValues] ?? 0) > 0)
                                    .map((s) => {
                                      const nv = Number(gearOutcome.card?.hiddenStats[s.key as keyof HiddenStatValues] ?? 0)
                                      const pv = gearOutcome.prevStats ? Number(gearOutcome.prevStats[s.key as keyof HiddenStatValues] ?? 0) : 0
                                      return pv > 0 && pv !== nv
                                        ? `${s.label}: +${pv}${s.suffix} → +${nv}${s.suffix}`
                                        : `${s.label}: +${nv}${s.suffix} (${s.min}–${s.max}${s.suffix})`
                                    }).join(' · ')}
                                  {remainingLocks > 0 ? ` · ${Array.from({ length: remainingLocks }, () => '🔒').join(' ')}` : ''}
                                  {' · '}Laatu {gearOutcome.card.qualityPct} %
                                </small>
                              )}
                            </div>
                          )
                        })()}
                      </>
                    ) : null}

                    {/* Mockup layout: Onnistuminen bar + Tarvittavat materiaalit sit directly beneath the Lopputulos card! */}
                    {hasActiveForgeGauge && (() => {
                      const shownPct = rollReveal?.locked && rollReveal.finalChance !== null
                        ? rollReveal.finalChance
                        : (liveGaugePct || chanceRange.base)
                      const norm = rollReveal?.locked && rollReveal.finalChance !== null
                        ? (chanceRange.max > chanceRange.min ? (rollReveal.finalChance - chanceRange.min) / (chanceRange.max - chanceRange.min) : 0.5)
                        : liveGaugeNorm
                      const barPosPct = 8 + Math.max(0, Math.min(1, norm)) * 84
                      const toneClass = norm >= 0.78 ? 'is-high' : norm <= 0.22 ? 'is-low' : 'is-mid'
                      const lockDelta = rollReveal?.locked && rollReveal.finalChance !== null
                        ? rollReveal.finalChance - rollReveal.base
                        : 0
                      const isGearMode = Boolean(gearCanForge && gearBaseItem && gearRules)
                      const activeCost = isGearMode && gearRules ? gearRules.costCoins : upgradeCost
                      const canAfford = balance + 1e-6 >= activeCost
                      return (
                        <div className="wv2-result-controls-stack">
                          <div className={`wv2-kuva2-chance ${rollReveal?.locked ? 'is-locked-in' : rollReveal ? 'is-rolling' : ''}`}>
                            <div className="wv2-kuva2-chance-title">
                              <span>{rollReveal?.locked ? 'Lukittu onnistuminen:' : 'Onnistuminen:'}</span>
                              <strong className={toneClass}>
                                {shownPct}%
                              </strong>
                              {rollReveal?.locked && lockDelta !== 0 && (
                                <span className={`wv2-roll-delta-pop ${lockDelta > 0 ? 'is-up' : 'is-down'}`}>
                                  {lockDelta > 0 ? `+${lockDelta}% ✨` : `${lockDelta}%`}
                                </span>
                              )}
                            </div>

                            <div className={`wv2-kuva2-bar-row ${toneClass} ${rollReveal?.locked ? 'is-locked-tremor' : ''}`}>
                              <div className="wv2-kuva2-bar-track">
                                <div
                                  ref={gaugeBarFillRef}
                                  className={`wv2-kuva2-bar-fill ${toneClass} ${rollReveal?.locked ? 'is-locked-flash' : ''}`}
                                  style={{ width: `${barPosPct.toFixed(2)}%` }}
                                />
                              </div>
                              <svg
                                ref={gaugeStarRef}
                                className={`wv2-kuva2-seal ${toneClass} ${rollReveal?.locked ? 'is-burst' : ''}`}
                                style={{ left: `${barPosPct.toFixed(2)}%` }}
                                viewBox="0 0 64 64"
                                aria-hidden="true"
                              >
                                <defs>
                                  <radialGradient id="wv2SealCore" cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor="#f2ffcf" />
                                    <stop offset="48%" stopColor="currentColor" />
                                    <stop offset="100%" stopColor="rgba(16,32,20,0.88)" />
                                  </radialGradient>
                                </defs>
                                <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.4" strokeDasharray="3 3" />
                                <polygon
                                  points="32,4 38,16 52,12 48,26 60,32 48,38 52,52 38,48 32,60 26,48 12,52 16,38 4,32 16,26 12,12 26,16"
                                  fill="rgba(16,26,22,0.86)"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                />
                                <circle cx="32" cy="32" r="15" fill="url(#wv2SealCore)" stroke="#f6ffe0" strokeWidth="1.4" />
                                <polygon
                                  points="32,19 36,28 45,32 36,36 32,45 28,36 19,32 28,28"
                                  fill="#f8ffe6"
                                  opacity="0.92"
                                />
                              </svg>
                            </div>
                            <small className="wv2-kuva2-sub">
                              {isGearMode && gearRules && gearTierInfo
                                ? (() => {
                                  const unlockedCnt = gearBaseAw
                                    ? gearHiddenSpecs.filter((s) => Number(gearBaseAw.hiddenStats[s.key as keyof HiddenStatValues] ?? 0) > 0).length
                                    : 0
                                  const lockedCnt = Math.max(0, gearHiddenSpecs.length - unlockedCnt)
                                  if (isGearReroll && lockedCnt > 0) {
                                    return `Avaa seuraava ominaisuus (${unlockedCnt}/${gearHiddenSpecs.length}) · ${gearTierInfo.label} · Etu +${gearRules.rerollBonus} %`
                                  }
                                  if (isGearReroll) {
                                    return `Paranna kaikkia ominaisuuksia · ${gearTierInfo.label} · Päivitetyn kortin etu +${gearRules.rerollBonus} %`
                                  }
                                  return `Avaa 1 lukittu ominaisuus · ${gearTierInfo.label}`
                                })()
                                : `${nextUpgradeStep}. uusi varustepaikka · Harvinaisuus pysyy (${fusionTierInfo.label})`}
                            </small>
                          </div>

                          <div className="wv2-kuva2-materials-block">
                            <span className="wv2-kuva2-mat-heading">Tarvittavat materiaalit</span>
                            <div className="wv2-kuva2-materials-grid">
                              {/* Material 1: Duplicate Card(s) */}
                              <div className={`wv2-kuva2-mat-card ${(isGearMode ? gearSacFilled : Boolean(selectedSacrifice)) ? 'is-ready' : 'is-missing'}`}>
                                <div className="wv2-kuva2-mat-icon is-shard" aria-hidden="true">
                                  <svg viewBox="0 0 48 48">
                                    <defs>
                                      <linearGradient id="wv2ShardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#d8b6ff" />
                                        <stop offset="50%" stopColor="#7a4ed8" />
                                        <stop offset="100%" stopColor="#26184c" />
                                      </linearGradient>
                                    </defs>
                                    <polygon points="24,4 38,16 33,42 15,42 10,16" fill="url(#wv2ShardGrad)" stroke="#e4caff" strokeWidth="1.6" />
                                    <polygon points="24,4 30,22 24,42 18,22" fill="rgba(255,244,255,0.28)" />
                                    <polyline points="10,16 24,22 38,16" fill="none" stroke="rgba(255,244,255,0.5)" strokeWidth="1.2" />
                                  </svg>
                                </div>
                                <div className="wv2-kuva2-mat-info">
                                  {isGearMode && gearBaseItem ? (
                                    <>
                                      <strong>{gearRules?.anyMaterial ? unique.selected?.label ?? 'Vapaavalintainen kortti' : `${gearBaseItem.label} ×${gearSacNeeded}`}</strong>
                                      <span className={gearSacFilled ? 'is-ok' : 'is-no'}>
                                        {gearSacFilled
                                            ? `✓ ${gearSacNeeded}/${gearSacNeeded} asetettu`
                                            : `✕ 0/${gearSacNeeded} (${gearRules?.anyMaterial ? unique.choices.length : gearAvailableSac} vapaana)`}
                                      </span>
                                    </>
                                  ) : fusionHeroRow ? (
                                    <>
                                      <strong>{fusionHeroRow.hero.name} ({fusionTierInfo.label})</strong>
                                      <span className={selectedSacrifice ? 'is-ok' : 'is-no'}>
                                        {selectedSacrifice ? '✓ 1/1 asetettu' : `✕ 0/1 (${upgradeCandidates.length} vapaana)`}
                                      </span>
                                    </>
                                  ) : null}
                                </div>
                              </div>

                              {/* Material 2: Gold Payment */}
                              <div className={`wv2-kuva2-mat-card ${canAfford ? 'is-ready' : 'is-missing'}`}>
                                <div className="wv2-kuva2-mat-icon is-gold" aria-hidden="true">
                                  <svg viewBox="0 0 48 48">
                                    <defs>
                                      <radialGradient id="wv2CoinGrad" cx="38%" cy="32%" r="65%">
                                        <stop offset="0%" stopColor="#fff6c8" />
                                        <stop offset="52%" stopColor="#eab952" />
                                        <stop offset="100%" stopColor="#7e4f12" />
                                      </radialGradient>
                                    </defs>
                                    <circle cx="24" cy="24" r="18" fill="url(#wv2CoinGrad)" stroke="#ffe8a6" strokeWidth="1.8" />
                                    <circle cx="24" cy="24" r="13" fill="none" stroke="rgba(96,54,8,0.55)" strokeWidth="1.3" strokeDasharray="3 2" />
                                    <polygon points="24,14 28,22 35,24 28,26 24,34 20,26 13,24 20,22" fill="#fff4c4" />
                                  </svg>
                                </div>
                                <div className="wv2-kuva2-mat-info">
                                  <strong>Kulta ×{activeCost.toFixed(2).replace(/\.00$/, '').replace('.', ',')}</strong>
                                  <span className={canAfford ? 'is-ok' : 'is-no'}>
                                    {canAfford ? `✓ ${gold(balance)}` : `✕ ${gold(balance)} / ${activeCost}`}
                                  </span>
                                </div>
                              </div>

                              {/* Material 3: Forge Time (heroes) or Instant Update (gear) */}
                              <div className="wv2-kuva2-mat-card is-time">
                                <div className="wv2-kuva2-mat-icon is-dust" aria-hidden="true">
                                  <svg viewBox="0 0 48 48">
                                    <defs>
                                      <linearGradient id="wv2GlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#ffd8ff" />
                                        <stop offset="55%" stopColor="#b86eff" />
                                        <stop offset="100%" stopColor="#4c207a" />
                                      </linearGradient>
                                    </defs>
                                    <rect x="12" y="6" width="24" height="4" rx="2" fill="#e6be6c" />
                                    <rect x="12" y="38" width="24" height="4" rx="2" fill="#e6be6c" />
                                    <path d="M15 10 L33 10 L26 24 L33 38 L15 38 L22 24 Z" fill="rgba(22,14,42,0.82)" stroke="#d9b472" strokeWidth="1.4" />
                                    <polygon points="18,36 30,36 24,27" fill="url(#wv2GlassGrad)" />
                                    <polygon points="19,13 29,13 24,21" fill="url(#wv2GlassGrad)" opacity="0.72" />
                                  </svg>
                                </div>
                                <div className="wv2-kuva2-mat-info">
                                  {isGearMode ? (
                                    <>
                                      <strong>{isGearReroll ? 'Parannusetu' : 'Välitön päivitys'}</strong>
                                      <span className="is-time-txt">{isGearReroll && gearRules ? `✨ +${gearRules.rerollBonus} % mahd.` : '⚡ Valmis heti'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <strong>Taonta-aika</strong>
                                      <span className="is-time-txt">⏳ {formatUpgradeDuration(upgradeDuration)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                  </div>
                </div>

                {/* Full-width Centered Ornate Gold Runic CTA Button */}
                {hasActiveForgeGauge && (() => {
                  const isGearMode = Boolean(gearCanForge && gearBaseItem && gearRules)
                  const activeCost = isGearMode && gearRules ? gearRules.costCoins : upgradeCost
                  const canAfford = balance + 1e-6 >= activeCost
                  const ctaReady = isGearMode
                    ? Boolean(!busy && gearSacFilled && canAfford)
                    : Boolean(!busy && selectedSacrifice && canAfford)
                  return (
                  <div className="wv2-fusion-footer">
                    <div className="wv2-kuva2-cta-rail">
                      <div className="wv2-kuva2-rune-wing is-left" aria-hidden="true">
                        <span>ᚦ ᚱ ᚲ ᚷ ᚹ ᚺ</span>
                      </div>
                      <div className="wv2-kuva2-forge-btn-wrap">
                        <FusionLightningVfx
                          shape="button"
                          mode={rollReveal?.locked ? 'casting' : ctaReady ? 'charged' : 'idle'}
                          palette={ctaReady ? 'gold' : resultVfxPalette}
                          burst={vfxBurst}
                        />
                        <svg className="wv2-kuva2-crown is-top" viewBox="0 0 36 14" aria-hidden="true">
                          <polygon points="18,1 32,13 4,13" fill="#2c1d10" stroke="#f6d88c" strokeWidth="1.6" />
                          <polygon points="18,4 25,12 11,12" fill="#f2cc76" />
                        </svg>
                        <button
                          type="button"
                          className="wv2-kuva2-forge-btn"
                          disabled={!ctaReady}
                          onClick={() => void (isGearMode ? runGearForge() : runUpgrade())}
                        >
                          <svg className="wv2-kuva2-btn-frame" viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true">
                            <polygon points="20,2 340,2 358,30 340,58 20,58 2,30" fill="none" stroke="#fff0be" strokeWidth="2.2" />
                            <polygon points="24,7 336,7 351,30 336,53 24,53 9,30" fill="none" stroke="rgba(104,64,14,0.55)" strokeWidth="1.2" />
                            <polygon points="10,30 18,23 22,30 18,37" fill="#fff4cc" />
                            <polygon points="350,30 342,23 338,30 342,37" fill="#fff4cc" />
                          </svg>
                          <span className="wv2-kuva2-btn-label">
                            {busy
                              ? 'Valmistetaan…'
                              : `Valmista (${activeCost.toFixed(2).replace('.', ',')} kultaa)`}
                          </span>
                        </button>
                        <svg className="wv2-kuva2-crown is-bot" viewBox="0 0 36 14" aria-hidden="true">
                          <polygon points="18,1 32,13 4,13" fill="#2c1d10" stroke="#f6d88c" strokeWidth="1.6" />
                          <polygon points="18,4 25,12 11,12" fill="#f2cc76" />
                        </svg>
                      </div>
                      <div className="wv2-kuva2-rune-wing is-right" aria-hidden="true">
                        <span>ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ</span>
                      </div>
                    </div>

                    <p className="wv2-forge-hint">
                      {isGearMode
                        ? 'Ajoita klikkaus parhaaseen prosenttiin! Pohjakortti säilyy aina ehjänä epäonnistuessakin, ja päivitetty kortti jää vapaaksi varastoosi — voit kiinnittää sen haluamallesi hahmolle Korttipajassa.'
                        : `Taonta kestää ${formatUpgradeDuration(upgradeDuration)} (myös epäonnistuessa). Pohjakortti ja sen varusteet säilyvät aina ehjinä — lopputulos paljastuu kun palaat Korttipajaan!`}
                    </p>
                  </div>
                  )
                })()}
              </>
              )
            })()}
          </section>
          )}

          {/* RIGHT COLUMN: Korttipajan työpöytä & Varasto */}
          <section className="wv2-panel wv2-right-col">
            <div className="wv2-source-tabs" role="tablist" aria-label="Korttilähde">
              <button
                type="button"
                role="tab"
                aria-selected={catalogSource === 'workbench'}
                className={catalogSource === 'workbench' ? 'is-active' : ''}
                onClick={() => setCatalogSource('workbench')}
              >
                ⚒ Korttipaja <span>{workbenchTotalCount}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={catalogSource === 'vault'}
                className={catalogSource === 'vault' ? 'is-active' : ''}
                onClick={() => setCatalogSource('vault')}
              >
                📦 Varasto <span>{vaultTotalCount}</span>
              </button>
            </div>

            <div className="wv2-filter-tabs" role="tablist">
              {([
                ['all', 'Kaikki'],
                ['heroes', 'Hahmot'],
                ['weapons', 'Aseet'],
                ['gear', 'Varusteet'],
              ] as [CatalogFilter, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filter === id}
                  className={filter === id ? 'is-active' : ''}
                  onClick={() => {
                    setFilter(id)
                    setSlotFilter('all')
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="wv2-catalog-search-row">
              <input
                type="search"
                className="wv2-catalog-search"
                placeholder="🔍 Hae korttia, roolia tai ominaisuutta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {hasCatalogFilters && (
                <button type="button" className="wv2-filter-clear-btn" title="Tyhjennä suodattimet" onClick={clearCatalogFilters}>
                  ✕
                </button>
              )}
            </div>

            <div className="wv2-catalog-filters-row">
              <select
                aria-label="Suodata harvinaisuuden mukaan"
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value)}
              >
                <option value="all">Kaikki harvinaisuudet</option>
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              {(filter === 'all' || filter === 'heroes') && slotFilter === 'all' && (
                <select
                  aria-label="Suodata roolin mukaan"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">Kaikki roolit</option>
                  {heroRoles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              )}
              <select
                aria-label="Suodata elementin mukaan"
                value={elementFilter}
                onChange={(e) => setElementFilter(e.target.value)}
              >
                <option value="all">Kaikki elementit</option>
                {Object.entries(elements).map(([id, el]) => (
                  <option key={id} value={id}>{el.label}</option>
                ))}
              </select>
            </div>

            {slotFilter !== 'all' && (
              <div className="wv2-active-slot-chip">
                <span>🎯 Paikka: <b>{slotFilter === 'weapon' ? 'Ase' : slotLabels[slotFilter]}</b></span>
                <button type="button" onClick={() => setSlotFilter('all')}>✕ Näytä kaikki</button>
              </div>
            )}

            <div className="wv2-sort-row">
              <label>
                <span>Järjestä:</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)}>
                  <option value="default">Oletus</option>
                  <option value="power">Voima (korkein)</option>
                  <option value="rarity">Harvinaisuus</option>
                  <option value="name">Nimi</option>
                  <option value="uses">Kesto / Määrä</option>
                </select>
              </label>
              <small>({totalShownCount} kpl)</small>
            </div>

            <div className="wv2-catalog-scroll">
              {/* Heroes: identical base (+0) cards stacked with ×N badge, upgraded (+1+) cards always separate! */}
              {slotFilter === 'all' && (filter === 'all' || filter === 'heroes') && catalogHeroEntries.length > 0 && (
                <div className="wv2-catalog-grid">
                  {catalogHeroEntries.map((entry) => {
                    const row = entry.rep
                    const isStack = entry.kind === 'stack'
                    const isAct = entry.rows.some((r) => r.hero.id === activeHeroId)
                    const isBaseHero = fusionBase?.kind === 'hero' && entry.rows.some((r) => r.hero.id === fusionBase.heroId)
                    const eligibleSacRows = entry.rows.filter((r) => upgradeCandidates.some((c) => c.hero.id === r.hero.id))
                    const isCand = eligibleSacRows.length > 0
                    const quickSacTarget = eligibleSacRows.length > 0
                      ? [...eligibleSacRows].sort((a, b) => heroEquippedCount(a.draft) - heroEquippedCount(b.draft) || heroPowerScore(a.draft) - heroPowerScore(b.draft))[0]
                      : null
                    const isSac = entry.rows.some((r) => r.hero.id === sacrificeId)
                    const isFav = favoriteIds.includes(row.hero.id)
                    const upLvl = heroUpgradeLevel(row.hero)
                    const printed = assembleCard(row.draft, row.condition)
                    const power = heroPowerScore(row.draft)
                    return (
                      <div
                        key={entry.key}
                        className={`wv2-cat-hero ${isStack ? 'is-stacked' : ''} ${subTab === 'fusion' ? (isBaseHero ? 'is-active' : '') : (isAct ? 'is-active' : '')} ${isCand ? 'is-candidate' : ''} ${isSac ? 'is-sacrifice' : ''}`}
                        draggable={subTab === 'fusion' || Boolean(quickSacTarget)}
                        onDragStart={(e) => {
                          const dragTargetId = quickSacTarget?.hero.id ?? row.hero.id
                          e.dataTransfer.setData('text/pirstale-hero-id', dragTargetId)
                        }}
                      >
                        <button
                          type="button"
                          className={`wv2-fav-btn ${isFav ? 'is-fav' : ''}`}
                          disabled={!isFav && favoriteIds.length >= favoriteLimit}
                          title={isFav ? 'Poista suosikeista' : `Lisää suosikkeihin (max ${favoriteLimit})`}
                          onClick={() => toggleFavorite(row.hero.id)}
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                        {upLvl > 0 && <span className="wv2-up-pill">+{upLvl}</span>}
                        {isStack ? (
                          <button
                            type="button"
                            className="wv2-stack-badge"
                            title={`Näytä kaikki ${tiers[row.hero.tier]?.label ?? ''} ${row.hero.name} -kortit (${entry.totalSameGroup} kpl) voiman mukaan`}
                            onClick={(e) => {
                              e.stopPropagation()
                              setGroupModal({ name: row.hero.name, tier: row.hero.tier })
                            }}
                          >
                            ×{entry.rows.length}
                          </button>
                        ) : entry.totalSameGroup > 1 ? (
                          <button
                            type="button"
                            className="wv2-group-peek-pill"
                            title={`Vertaa kaikkia ${tiers[row.hero.tier]?.label ?? ''} ${row.hero.name} -kortteja (${entry.totalSameGroup} kpl)`}
                            onClick={(e) => {
                              e.stopPropagation()
                              setGroupModal({ name: row.hero.name, tier: row.hero.tier })
                            }}
                          >
                            ☰ {entry.totalSameGroup}
                          </button>
                        ) : null}
                        <span className="wv2-power-tag" title="Kortin kokonaisvoima">⚡{power}</span>
                        <div
                          className="wv2-cat-hero-face"
                          title={isStack
                            ? `Klikkaa avataksesi kaikki ${tiers[row.hero.tier]?.label ?? ''} ${row.hero.name} -kortit (järjestetty voiman mukaan)`
                            : 'Klikkaa katsoaksesi kortti isompana'}
                          onClick={() => {
                            if (isStack) {
                              setGroupModal({ name: row.hero.name, tier: row.hero.tier })
                            } else {
                              setInspectHeroId(row.hero.id)
                            }
                          }}
                        >
                          <MiniHeroCard card={printed} active={false} disabled={false} />
                        </div>
                        <div className="wv2-cat-hero-actions">
                          {subTab === 'fusion' ? (
                            quickSacTarget ? (
                              <button
                                type="button"
                                className={`wv2-mini-btn ${isSac ? 'is-gold' : 'is-violet'}`}
                                onClick={() => setSacrificeId(isSac ? '' : quickSacTarget.hero.id)}
                              >
                                {isSac ? '✓ Uhrikortti' : isStack ? `✦ Uhriksi (×${eligibleSacRows.length})` : '✦ Uhriksi'}
                              </button>
                            ) : isStack ? (
                              <button
                                type="button"
                                className={`wv2-mini-btn ${isBaseHero ? 'is-base-active' : ''}`}
                                onClick={() => setGroupModal({ name: row.hero.name, tier: row.hero.tier })}
                              >
                                {isBaseHero ? `★ Pohjassa (×${entry.rows.length})` : `Valitse ×${entry.rows.length}`}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`wv2-mini-btn ${isBaseHero ? 'is-base-active' : ''}`}
                                onClick={() => placeFusionBase(isBaseHero ? null : { kind: 'hero', heroId: row.hero.id })}
                              >
                                {isBaseHero ? '★ Pohjakortti' : '✦ Pohjaksi'}
                              </button>
                            )
                          ) : isStack ? (
                            <button
                              type="button"
                              className={`wv2-mini-btn ${isAct ? 'is-base-active' : ''}`}
                              onClick={() => setGroupModal({ name: row.hero.name, tier: row.hero.tier })}
                            >
                              {isAct ? `★ Valittuna (×${entry.rows.length})` : `Näytä ×${entry.rows.length}`}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={`wv2-mini-btn ${isAct ? 'is-base-active' : ''}`}
                              disabled={isAct}
                              onClick={() => void selectHero(row.hero.id)}
                            >
                              {isAct ? '★ Valittuna' : 'Valitse'}
                            </button>
                          )}
                          {(() => {
                            const entryIds = entry.rows.map((r) => r.hero.id)
                            const inWb = entryIds.every((id) => trayHeroSet.has(id))
                            return (
                              <button
                                type="button"
                                className={`wv2-tray-move-btn ${inWb ? 'is-in-tray' : ''}`}
                                title={
                                  catalogSource === 'workbench'
                                    ? `Siirrä ${row.hero.name}${entryIds.length > 1 ? ` (×${entryIds.length})` : ''} takaisin Varastoon`
                                    : inWb
                                      ? `${row.hero.name} on jo Korttipajassa — klikkaa poistaaksesi`
                                      : `Lähetä ${row.hero.name}${entryIds.length > 1 ? ` (×${entryIds.length})` : ''} Korttipajaan`
                                }
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleHeroesInWorkbench(entryIds, `${row.hero.name}${entryIds.length > 1 ? ` ×${entryIds.length}` : ''}`)
                                }}
                              >
                                {catalogSource === 'workbench' ? '📦' : inWb ? '✓⚒' : '⚒'}
                              </button>
                            )
                          })()}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Upgraded individual Weapons & Gear cards (show right above regular loose copies!) */}
              {(filter !== 'heroes' || slotFilter !== 'all') && (() => {
                const q = searchQuery.trim().toLowerCase()
                const matchingAw = awakenedGearList
                  .map((aw) => ({ aw, item: allConsumables.find((c) => c.id === aw.itemId) }))
                  .filter((x): x is { aw: AwakenedGearCard; item: EquipmentItem } => {
                    if (!x.item) return false
                    if (slotFilter !== 'all' && x.item.slot !== slotFilter) return false
                    if (slotFilter === 'all' && filter === 'weapons' && x.item.slot !== 'weapon') return false
                    if (slotFilter === 'all' && filter === 'gear' && x.item.slot === 'weapon') return false
                    if (rarityFilter !== 'all' && itemTier(x.item.id).tier !== rarityFilter) return false
                    if (elementFilter !== 'all' && x.item.element !== elementFilter) return false
                    if (q && !x.item.label.toLowerCase().includes(q)) return false
                    return true
                  })
                if (matchingAw.length === 0) return null
                return (
                  <div className="wv2-catalog-grid wv2-items-grid" style={{ marginBottom: 14 }}>
                    {matchingAw.map(({ aw, item }) => {
                      const locked = !canEquipSlot(item.slot, activeDraft?.hero)
                      const existingSlotId = item.slot === 'weapon' ? activeDraft?.weapon : activeDraft?.parts?.[item.slot]
                      const willReplace = Boolean(existingSlotId)
                      const isBaseAw = fusionBase?.kind === 'gear_awakened' && fusionBase.awakenedId === aw.id
                      const handleClickAw = () => {
                        if (subTab === 'fusion') {
                          placeFusionBase(isBaseAw ? null : { kind: 'gear_awakened', awakenedId: aw.id })
                        } else {
                          setPendingAwakened(aw)
                          setPendingEquip(item)
                        }
                      }
                      return (
                        <div
                          key={aw.id}
                          className={`wv2-cat-gear ${isBaseAw ? 'is-equipped' : ''}`}
                          draggable={subTab === 'fusion'}
                          onPointerEnter={() => { if (subTab === 'workshop') setHoveredEquip({ item, awakened: aw }) }}
                          onPointerLeave={() => { if (subTab === 'workshop') setHoveredEquip((cur) => (cur?.awakened?.id === aw.id ? null : cur)) }}
                          onDragStart={(e) => {
                            if (subTab !== 'fusion') return
                            e.dataTransfer.setData('text/pirstale-awakened-id', aw.id)
                          }}
                        >
                          <span className="wv2-stack-badge is-gear-count" title="Päivityksen laatu">
                            {aw.isMaxed ? '★ MAX' : `✨ ${aw.qualityPct}%`}
                          </span>
                          <div className="wv2-cat-gear-face">
                            <button
                              type="button"
                              className={`collectible item-card wv2-equip-tile ${subTab === 'workshop' && willReplace ? 'is-replace' : ''}`}
                              {...equipmentCardPrint(item)}
                              onClick={handleClickAw}
                            >
                              <EquipmentCardFace
                                item={item}
                                state={subTab === 'fusion' ? '✨ Päivitetty' : locked ? `🔒 ${slotLabels[item.slot]}` : '✨ Päivitetty'}
                                awakenedStats={aw.hiddenStats}
                              />
                            </button>
                          </div>
                          <div className="wv2-cat-hero-actions">
                            <button
                              type="button"
                              className={`wv2-mini-btn ${isBaseAw ? 'is-base-active' : 'is-gold'}`}
                              disabled={busy}
                              onClick={handleClickAw}
                            >
                              {subTab === 'fusion'
                                ? (isBaseAw ? '★ Pohjakortti' : aw.isMaxed ? '★ MAX' : '✦ Pohjaksi')
                                : (locked ? '👁 Tiedot' : willReplace ? '🔄 Korvaa' : '✨ Kiinnitä')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}

              {/* Free Weapons & Gear (unified ×N badge + stack fan matching Hero cards!) */}
              {(filter !== 'heroes' || slotFilter !== 'all') && sortedItems.length > 0 && (
                <div className="wv2-catalog-grid wv2-items-grid">
                  {sortedItems.map((item) => {
                    const existingSlotId = item.slot === 'weapon'
                      ? activeDraft?.weapon
                      : activeDraft?.parts?.[item.slot]
                    const equipped = existingSlotId === item.id
                    const willReplace = Boolean(existingSlotId && !equipped)
                    const locked = !canEquipSlot(item.slot, activeDraft?.hero)
                    const count = gearStock[item.id] ?? 0
                    const inWb = trayGearSet.has(item.id)
                    const canUpgradeGear = hasHiddenStats(item)
                    const isBaseGear = fusionBase?.kind === 'gear_raw' && fusionBase.itemId === item.id
                    const isMatchingGearSac = Boolean(gearBaseItem && !gearRules?.anyMaterial && gearBaseItem.id === item.id && gearSacNeeded > 0)
                    const reqTier = tiers[item.slot === 'weapon' ? 0 : (item.slot === 'clothing' ? 0 : item.slot === 'glasses' ? 1 : item.slot === 'ears' ? 2 : item.slot === 'tail' ? 3 : 4)]
                    const handleClickGear = () => {
                      if (subTab === 'fusion') {
                        if (isMatchingGearSac) {
                          if (gearHasEnoughCopies) setGearSacrificeReady((v) => !v)
                        } else if (canUpgradeGear) {
                          placeFusionBase(isBaseGear ? null : { kind: 'gear_raw', itemId: item.id })
                        } else {
                          setPendingAwakened(null)
                          setPendingEquip(item)
                        }
                      } else {
                        setPendingAwakened(null)
                        setPendingEquip(item)
                      }
                    }
                    return (
                      <div
                        key={item.id}
                        className={`wv2-cat-gear ${count > 1 ? 'is-stacked' : ''} ${subTab === 'fusion' ? (isBaseGear ? 'is-equipped' : '') : (equipped ? 'is-equipped' : '')}`}
                        draggable={subTab === 'fusion' && (canUpgradeGear || gearRules?.anyMaterial)}
                        onPointerEnter={() => { if (subTab === 'workshop') setHoveredEquip({ item, awakened: null }) }}
                        onPointerLeave={() => { if (subTab === 'workshop') setHoveredEquip((cur) => (cur?.item.id === item.id && !cur.awakened ? null : cur)) }}
                        onDragStart={(e) => {
                          if (subTab !== 'fusion' || (!canUpgradeGear && !gearRules?.anyMaterial)) return
                          e.dataTransfer.setData('text/pirstale-gear-id', item.id)
                        }}
                      >
                        {count > 1 && (
                          <span className="wv2-stack-badge is-gear-count" title={`${item.label} · ${count} kpl vapaana`}>
                            ×{count}
                          </span>
                        )}
                        <div className="wv2-cat-gear-face">
                          <button
                            type="button"
                            className={`collectible item-card wv2-equip-tile ${subTab === 'workshop' && equipped ? 'is-equipped' : ''} ${subTab === 'workshop' && willReplace ? 'is-replace' : ''}`}
                            {...equipmentCardPrint(item)}
                            title={
                              subTab === 'fusion'
                                ? (isMatchingGearSac
                                  ? `Aseta ×${gearSacNeeded} kpl uhrikortiksi`
                                  : canUpgradeGear
                                    ? `Aseta ${item.label} pohjakortiksi päivitykseen`
                                    : 'Tällä kortilla ei ole päivitettävää lukittua ominaisuutta')
                                : locked
                                  ? `Lukittu — vaatii paikan ${slotLabels[item.slot]} (${reqTier.label} tai päivitä korttia)`
                                  : willReplace
                                    ? `🔄 Korvaa nykyinen ${slotLabels[item.slot]}-kortti (tuhoaa aiemman)`
                                    : `Katso & kiinnitä: ${item.label}`
                            }
                            onClick={handleClickGear}
                          >
                            <EquipmentCardFace
                              item={item}
                              state={
                                subTab === 'fusion'
                                  ? (isBaseGear ? '★ Pohjassa' : isMatchingGearSac ? `Uhri ×${gearSacNeeded}` : canUpgradeGear ? 'Päivitettävissä' : slotLabels[item.slot])
                                  : equipped
                                    ? '✓ Kiinnitetty'
                                    : locked
                                      ? `🔒 ${slotLabels[item.slot]}`
                                      : willReplace
                                        ? '🔄 Korvaa'
                                        : 'Kiinnitä'
                              }
                            />
                          </button>
                        </div>
                        <div className="wv2-cat-hero-actions">
                          {subTab === 'fusion' ? (
                            isMatchingGearSac ? (
                              <button
                                type="button"
                                className={`wv2-mini-btn ${gearSacFilled ? 'is-gold' : 'is-violet'}`}
                                disabled={busy || !gearHasEnoughCopies}
                                onClick={handleClickGear}
                              >
                                {gearSacFilled ? '✓ Uhrikortti' : gearHasEnoughCopies ? `✦ Uhriksi (×${gearSacNeeded})` : `Vaatii ×${gearSacNeeded}`}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`wv2-mini-btn ${isBaseGear ? 'is-base-active' : ''}`}
                                disabled={busy || !canUpgradeGear}
                                onClick={handleClickGear}
                              >
                                {isBaseGear ? '★ Pohjakortti' : canUpgradeGear ? '✦ Pohjaksi' : 'Ei päivitettävä'}
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              className={`wv2-mini-btn ${equipped ? 'is-base-active' : ''}`}
                              disabled={busy}
                              onClick={handleClickGear}
                            >
                              {equipped ? '✓ Kiinnitetty' : locked ? '👁 Tiedot' : willReplace ? 'Korvaa' : 'Kiinnitä'}
                            </button>
                          )}
                          <button
                            type="button"
                            className={`wv2-tray-move-btn ${inWb ? 'is-in-tray' : ''}`}
                            title={
                              catalogSource === 'workbench'
                                ? `Siirrä ${item.label} takaisin Varastoon`
                                : inWb
                                  ? `${item.label} on jo Korttipajassa — klikkaa poistaaksesi`
                                  : `Lähetä ${item.label} (×${count}) Korttipajaan`
                            }
                            onClick={() => toggleGearInWorkbench(item)}
                          >
                            {catalogSource === 'workbench' ? '📦' : inWb ? '✓⚒' : '⚒'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {totalShownCount === 0 && (
                <div className="wv2-empty-tray-note">
                  {catalogSource === 'workbench' && workbenchTotalCount === 0 ? (
                    <>
                      <p className="wv2-muted-note">
                        Korttipajan työpöytä on vielä tyhjä. Lähetä tänne haluamasi hahmot, aseet ja varusteet (esim. Riimukilpi), niin näet craftauksessa vain valitsemasi kortit!
                      </p>
                      <button type="button" className="v2-btn-gold" onClick={() => setCatalogSource('vault')}>
                        📦 Avaa Varasto ja valitse kortit →
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="wv2-muted-note">
                        {catalogSource === 'workbench'
                          ? 'Korttipajan työpöydällä ei ole tätä suodatinta vastaavia kortteja.'
                          : 'Ei vapaita kortteja tässä suodattimessa (keräilykorttikansion kortit on suojattu ja piilotettu).'}
                      </p>
                      {catalogSource === 'workbench' && (
                        <button type="button" className="v2-btn-obsidian" onClick={() => setCatalogSource('vault')}>
                          📦 Selaa kaikkia Varasto-välilehdellä →
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* FULL-SIZE HERO CARD INSPECT MODAL (click any card in Korttikokoelma to enlarge & select!) */}
      {/* HERO STACK / GROUP POWER COMPARISON MODAL (click any stacked hero e.g. Common Sara ×5!) */}
      {groupModal && (() => {
        const groupRows = heroes
          .filter((r) => r.hero.name === groupModal.name && r.hero.tier === groupModal.tier)
          .map((r) => ({
            row: r,
            stats: cardStats(r.draft),
            power: heroPowerScore(r.draft),
            upLvl: heroUpgradeLevel(r.hero),
            eqCount: heroEquippedCount(r.draft),
            traits: heroTraits(r.hero),
          }))
        const maxPower = groupRows.reduce((m, x) => Math.max(m, x.power), 0)
        groupRows.sort((a, b) => {
          if (groupSortBy === 'upgrade') return b.upLvl - a.upLvl || b.power - a.power
          if (groupSortBy === 'hp') return b.stats.vitality - a.stats.vitality || b.power - a.power
          if (groupSortBy === 'attack') return b.stats.attack - a.stats.attack || b.power - a.power
          if (groupSortBy === 'shield') return b.stats.shield - a.stats.shield || b.power - a.power
          if (groupSortBy === 'heal') return b.stats.heal - a.stats.heal || b.power - a.power
          return b.power - a.power || b.upLvl - a.upLvl
        })
        const groupTier = tiers[groupModal.tier] ?? tiers[0]
        return (
          <div
            className="v2-inspect-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${groupTier.label} ${groupModal.name}`}
            onClick={(e) => { if (e.target === e.currentTarget) setGroupModal(null) }}
          >
            <div className="wv2-group-modal">
              <div className="wv2-group-modal-head">
                <div>
                  <span className="wv2-group-eyebrow" style={{ color: groupTier.color }}>
                    {groupTier.label} · {groupRows.length} kpl · {heroAffinityOf(groupRows[0]?.row.hero)}
                  </span>
                  <h3>{groupModal.name} — kaikki kortit</h3>
                  <small>Järjestä voiman tai statin mukaan: näet heti parhaan kortin ja mitkä sopivat uhrikorteiksi (uhrikortin statsit vaikuttavat taonnan tulokseen!)</small>
                </div>
                <button type="button" className="wv2-group-close" onClick={() => setGroupModal(null)}>✕</button>
              </div>

              <div className="wv2-group-sort-tabs">
                {([
                  ['power', '⚡ Voima'],
                  ['upgrade', '⬆ Päivitys'],
                  ['hp', '❤ HP'],
                  ['attack', '⚔ Hyökk'],
                  ['shield', '🛡 Suoja'],
                  ['heal', '💚 Parannus'],
                ] as [GroupSortMode, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={groupSortBy === id ? 'is-active' : ''}
                    onClick={() => setGroupSortBy(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="wv2-group-list">
                {groupRows.map(({ row, stats, power, upLvl, eqCount, traits }, idx) => {
                  const isAct = row.hero.id === activeHeroId
                  const isBest = power === maxPower && idx === 0
                  const isCand = upgradeCandidates.some((c) => c.hero.id === row.hero.id)
                  const isSac = sacrificeId === row.hero.id
                  const isFav = favoriteIds.includes(row.hero.id)
                  const isFodder = !isAct && !isBest && eqCount === 0 && upLvl === 0 && !isFav
                  const printed = assembleCard(row.draft, row.condition)
                  return (
                    <div key={row.hero.id} className={`wv2-group-row ${isAct ? 'is-active' : ''} ${isSac ? 'is-sacrifice' : ''}`}>
                      <div
                        className="wv2-group-thumb"
                        title="Klikkaa katsoaksesi kortti isompana"
                        onClick={() => setInspectHeroId(row.hero.id)}
                      >
                        <MiniHeroCard card={printed} active={false} disabled={false} />
                      </div>
                      <div className="wv2-group-info">
                        <div className="wv2-group-row-top">
                          <strong>
                            #{idx + 1} {row.hero.name}{upLvl > 0 ? ` +${upLvl}` : ''}
                          </strong>
                          <span className="wv2-group-power">⚡ Voima {power}</span>
                          {isBest && <span className="wv2-group-badge is-best">★ Paras</span>}
                          {isAct && <span className="wv2-group-badge is-active">Käytössä</span>}
                          {eqCount > 0 && <span className="wv2-group-badge is-eq">⚔ {eqCount} varustetta</span>}
                          {isFodder && <span className="wv2-group-badge is-fodder">Uhrattavissa</span>}
                        </div>
                        <div className="wv2-group-stats">
                          <span>HP <b>{stats.vitality}</b></span>
                          <span>Hyökk <b>{stats.attack}</b></span>
                          <span>Suoja <b>{stats.shield}</b></span>
                          <span>Nop <b>{stats.speed}</b></span>
                          <span>Krit <b>{stats.guaranteedCritical ? 100 : stats.critical}%</b></span>
                          <span>Par <b>{stats.heal}</b></span>
                        </div>
                        {traits.length > 0 && (
                          <div className="wv2-group-traits">{traits.join(' · ')}</div>
                        )}
                      </div>
                      <div className="wv2-group-actions">
                        {subTab === 'fusion' ? (
                          <button
                            type="button"
                            className={`wv2-mini-btn ${fusionBase?.kind === 'hero' && fusionBase.heroId === row.hero.id ? 'is-base-active' : ''}`}
                            onClick={() => {
                              placeFusionBase({ kind: 'hero', heroId: row.hero.id })
                              setGroupModal(null)
                            }}
                          >
                            {fusionBase?.kind === 'hero' && fusionBase.heroId === row.hero.id ? '★ Pohjakortti' : '✦ Pohjaksi'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`wv2-mini-btn ${isAct ? 'is-base-active' : ''}`}
                            disabled={isAct}
                            onClick={() => {
                              void selectHero(row.hero.id)
                              setGroupModal(null)
                            }}
                          >
                            {isAct ? '★ Valittuna' : 'Valitse'}
                          </button>
                        )}
                        {isCand && (
                          <button
                            type="button"
                            className={`wv2-mini-btn ${isSac ? 'is-gold' : 'is-violet'}`}
                            onClick={() => {
                              setSacrificeId(isSac ? '' : row.hero.id)
                              if (!isSac) setSubTab('fusion')
                              setGroupModal(null)
                            }}
                          >
                            {isSac ? '✓ Uhrikortti' : '✦ Uhriksi'}
                          </button>
                        )}
                        <button
                          type="button"
                          className={`wv2-group-fav ${isFav ? 'is-fav' : ''}`}
                          disabled={!isFav && favoriteIds.length >= favoriteLimit}
                          title={isFav ? 'Poista suosikeista' : 'Lisää suosikkeihin'}
                          onClick={() => toggleFavorite(row.hero.id)}
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })()}

      {inspectedHeroRow && (() => {
        const isAct = inspectedHeroRow.hero.id === activeHeroId
        const isCand = upgradeCandidates.some((c) => c.hero.id === inspectedHeroRow.hero.id)
        const isSac = sacrificeId === inspectedHeroRow.hero.id
        const isFav = favoriteIds.includes(inspectedHeroRow.hero.id)
        const inspectedCard = assembleCard(inspectedHeroRow.draft, inspectedHeroRow.condition)
        return (
          <div
            className="v2-inspect-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={inspectedHeroRow.hero.name}
            onClick={(e) => { if (e.target === e.currentTarget) setInspectHeroId(null) }}
          >
            <div className="v2-inspect-shell">
              <HeroCard card={inspectedCard} fusion={0} target={inspectRef} />
              <HeroSpecialsBar draft={inspectedHeroRow.draft} maxWidth={468} />
              <CardProvenancePanel hero={inspectedHeroRow.hero} currentOwnerFallback={inspectedHeroRow.draft.player || save.draft.player} compact />
              <div className="v2-inspect-actions">
                {subTab === 'fusion' ? (
                  <button
                    type="button"
                    className={fusionBase?.kind === 'hero' && fusionBase.heroId === inspectedHeroRow.hero.id ? 'wv2-mini-btn is-base-active' : 'v2-btn-gold'}
                    onClick={() => {
                      placeFusionBase({ kind: 'hero', heroId: inspectedHeroRow.hero.id })
                      setInspectHeroId(null)
                    }}
                  >
                    {fusionBase?.kind === 'hero' && fusionBase.heroId === inspectedHeroRow.hero.id ? '★ Pohjakortti' : '✦ Aseta pohjakortiksi'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={isAct ? 'wv2-mini-btn is-base-active' : 'v2-btn-gold'}
                    disabled={isAct || busy}
                    onClick={() => {
                      void selectHero(inspectedHeroRow.hero.id)
                      setInspectHeroId(null)
                    }}
                  >
                    {isAct ? '★ Valittuna' : '✓ Valitse kortti'}
                  </button>
                )}
                {subTab === 'fusion' && isCand && (
                  <button
                    type="button"
                    className="wv2-btn-indigo"
                    onClick={() => {
                      setSacrificeId(isSac ? '' : inspectedHeroRow.hero.id)
                      setInspectHeroId(null)
                    }}
                  >
                    {isSac ? '✕ Poista uhrikortista' : '✦ Valitse uhrikortiksi'}
                  </button>
                )}
                <button
                  type="button"
                  className={trayHeroSet.has(inspectedHeroRow.hero.id) ? 'v2-btn-gold' : 'v2-btn-obsidian'}
                  onClick={() => toggleHeroesInWorkbench([inspectedHeroRow.hero.id], inspectedHeroRow.hero.name)}
                >
                  {trayHeroSet.has(inspectedHeroRow.hero.id) ? '📦 Poista Korttipajasta' : '⚒ Lähetä Korttipajaan'}
                </button>
                {(() => {
                  const inTray = trayHeroSet.has(inspectedHeroRow.hero.id)
                  const isAct = inspectedHeroRow.hero.id === activeHeroId
                  const binderBlocked = isFav || inTray || isAct
                  return (
                    <button
                      type="button"
                      className="v2-btn-obsidian"
                      disabled={busy || !connected || binderBlocked || (inspectedHeroRow.condition.repairingRounds ?? 0) > 0}
                      title={
                        isAct
                          ? 'Aktiivista korttia ei voi siirtää keräilykansioon'
                          : isFav
                            ? 'Suosikkikorttia ei voi siirtää keräilykansioon — poista ensin suosikeista'
                            : inTray
                              ? 'Korttipajassa olevaa korttia ei voi siirtää keräilykansioon — poista ensin Korttipajasta'
                              : 'Siirrä kortti keräilykansioon'
                      }
                      onClick={() => void moveCardToBinder({ kind: 'deposit_hero', heroId: inspectedHeroRow.hero.id }, inspectedHeroRow.hero.name)}
                    >
                      {binderBlocked ? '🔒 Suojattu kansiolta' : '📖 Siirrä kansioon'}
                    </button>
                  )
                })()}
                <button
                  type="button"
                  className={`wv2-pill-btn ${isFav ? 'is-fav' : ''}`}
                  disabled={!isFav && favoriteIds.length >= favoriteLimit}
                  onClick={() => toggleFavorite(inspectedHeroRow.hero.id)}
                >
                  {isFav ? '★ Suosikki' : '☆ Suosikiksi'}
                </button>
                <button type="button" className="v2-btn-obsidian" onClick={() => setInspectHeroId(null)}>
                  Sulje
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ONE-TIME EQUIPMENT CONFIRMATION & TRANSFER MODAL */}
      {pendingEquip && (() => {
        const eqCount = pendingAwakened ? 1 : (gearStock[pendingEquip.id] ?? 0)
        const eqExistingId = pendingEquip.slot === 'weapon' ? activeDraft?.weapon : activeDraft?.parts?.[pendingEquip.slot]
        const eqAlreadyEquipped = !pendingAwakened && eqExistingId === pendingEquip.id
        const eqLocked = !canEquipSlot(pendingEquip.slot, activeDraft?.hero)
        const eqInTray = trayGearSet.has(pendingEquip.id)
        const newFx = itemSpecialLines(pendingEquip)
        const oldFx = itemSpecialLines(replacingEquipItem)
        const eqHiddenSpecs = itemHiddenStatSpec(pendingEquip)
        return (
        <div
          className="v2-inspect-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Kiinnitä ${pendingEquip.label}`}
          onClick={(e) => { if (e.target === e.currentTarget) { setPendingEquip(null); setPendingAwakened(null) } }}
        >
          <div className="v2-equip-confirm-card">
            <div className="v2-equip-preview-wrap">
              <div className="collectible item-card v2-equip-preview-face" {...equipmentCardPrint(pendingEquip)}>
                {pendingAwakened ? (
                  <span className="wv2-stack-badge is-gear-count">{pendingAwakened.isMaxed ? '★ MAX' : `✨ ${pendingAwakened.qualityPct}%`}</span>
                ) : eqCount > 1 ? (
                  <span className="wv2-stack-badge is-gear-count">×{eqCount}</span>
                ) : null}
                <EquipmentCardFace
                  item={pendingEquip}
                  state={pendingAwakened ? '✨ Päivitetty' : pendingEquip.slot === 'weapon' ? 'Asekortti' : slotLabels[pendingEquip.slot]}
                  awakenedStats={pendingAwakened?.hiddenStats ?? null}
                />
              </div>
            </div>
            <div className="v2-equip-confirm-info">
              <div className="v2-equip-confirm-head">
                <h3>{pendingAwakened ? `✨ ${pendingEquip.label}` : pendingEquip.label} {!pendingAwakened && eqCount > 1 ? <small>(×{eqCount})</small> : null}</h3>
                <span className="v2-equip-slot-pill">
                  {pendingEquip.slot === 'weapon' ? '⚔ Ase' : slotLabels[pendingEquip.slot]}
                </span>
              </div>
              {!pendingAwakened && eqHiddenSpecs.length > 0 && (
                <p style={{ margin: '0 0 8px', fontSize: 12.5, color: '#f4d99a' }}>
                  🔒 Kortissa on {eqHiddenSpecs.length} lukittua ominaisuutta (lue kortin kuvaus vihjeeksi) — voit päivittää sen Yhdistäminen-välilehdellä!
                </p>
              )}
              <p className="v2-equip-confirm-target">
                Vaikutus pääkorttiin: <b>{activeCard?.name ?? 'Aktiivinen hahmo'}</b>
                {curUpgradeLevel > 0 ? ` +${curUpgradeLevel}` : ''}
                {replacingEquipItem && (
                  <> · Korvataan: <b className="is-old">{replacingEquipItem.label}</b> → <b className="is-new">{pendingEquip.label}</b></>
                )}
              </p>

              {pendingComparison && !eqAlreadyEquipped && (
                <div className="v2-equip-impact-box">
                  <div className="v2-equip-impact-title">Pääkortin statsit (ennen → jälkeen)</div>
                  <div className="v2-equip-impact-grid">
                    {[...pendingComparison.coreRows, ...pendingComparison.specialRows].map((row) => {
                      const suffix = row.suffix ?? ''
                      const isPos = row.lowerIsBetter ? row.diff < 0 : row.diff > 0
                      const isNeg = row.lowerIsBetter ? row.diff > 0 : row.diff < 0
                      const cls = row.diff === 0 ? 'is-same' : isPos ? 'is-pos' : isNeg ? 'is-neg' : 'is-same'
                      return (
                        <div key={row.label} className={`v2-equip-impact-row ${cls}`}>
                          <span className="v2-ei-label">{row.label}</span>
                          <span className="v2-ei-vals">
                            <em>{row.before}{suffix}</em>
                            <i aria-hidden="true">→</i>
                            <b>{row.after}{suffix}</b>
                          </span>
                          {row.diff !== 0 && (
                            <span className={`v2-ei-delta ${cls}`}>
                              {row.diff > 0 ? '+' : ''}{row.diff}{suffix}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {(pendingComparison.roleChanged || pendingComparison.synergyChanged || pendingComparison.guaranteedCritChange || newFx.bonuses.length > 0 || newFx.drawbacks.length > 0 || oldFx.bonuses.length > 0 || oldFx.drawbacks.length > 0) && (
                    <div className="v2-equip-perk-changes">
                      {pendingComparison.roleChanged && (
                        <span className="v2-epc-chip is-info">
                          Rooli: {pendingComparison.roleChanged.before} → <b>{pendingComparison.roleChanged.after}</b>
                        </span>
                      )}
                      {pendingComparison.synergyChanged && (
                        <span className={`v2-epc-chip ${pendingComparison.synergyChanged.after ? 'is-gain' : 'is-loss'}`}>
                          {pendingComparison.synergyChanged.after
                            ? `✦ Synergia: ${pendingComparison.synergyChanged.after}`
                            : `− Menetät synergian (${pendingComparison.synergyChanged.before})`}
                        </span>
                      )}
                      {pendingComparison.guaranteedCritChange === 'gain' && (
                        <span className="v2-epc-chip is-gain">+ 🎯 Jokainen osuva perusisku on kriittinen</span>
                      )}
                      {pendingComparison.guaranteedCritChange === 'loss' && (
                        <span className="v2-epc-chip is-loss">− Menetät varman kriittisen</span>
                      )}
                      {newFx.bonuses.map((b) => (
                        <span key={`nb-${b}`} className="v2-epc-chip is-gain">+ {b}</span>
                      ))}
                      {newFx.drawbacks.map((d) => (
                        <span key={`nd-${d}`} className="v2-epc-chip is-loss">⚠ {d}</span>
                      ))}
                      {replacingEquipItem && oldFx.bonuses.map((b) => (
                        <span key={`ob-${b}`} className="v2-epc-chip is-loss">− Poistuu ({replacingEquipItem.label}): {b}</span>
                      ))}
                      {replacingEquipItem && oldFx.drawbacks.map((d) => (
                        <span key={`od-${d}`} className="v2-epc-chip is-gain">✓ Haitta poistuu: {d}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {eqLocked ? (
                <div className="v2-equip-warning" role="alert">
                  <strong>🔒 Varustepaikka lukittu ({slotLabels[pendingEquip.slot]})</strong>
                  <span>Päivitä hahmokorttia tai valitse korkeamman harvinaisuuden kortti kiinnittääksesi tämän.</span>
                </div>
              ) : eqAlreadyEquipped ? (
                <div className="v2-equip-warning" role="status">
                  <strong>✓ Jo kiinnitetty aktiiviseen korttiin</strong>
                  <span>Voit silti hallita kortin sijaintia Korttipajan, Varaston ja Korttikansion välillä.</span>
                </div>
              ) : replacingEquipItem ? (
                <div className="v2-equip-warning is-destroy" role="alert">
                  <strong>🔥 Korvaa kortin: {replacingEquipItem.label}</strong>
                  <span>
                    <b>Tämä tuhoaa aiemman kortin ({replacingEquipItem.label}) pysyvästi</b> eikä sitä voi palauttaa varastoon. Myös uusi kortti on kertakäyttöinen.
                  </span>
                </div>
              ) : (
                <div className="v2-equip-warning" role="alert">
                  <strong>⚠ Kertakäyttöinen kortti</strong>
                  <span>
                    Tämä kortti on kertakäyttöinen. Kiinnittäminen kuluttaa yhden kappaleen pysyvästi varastostasi eikä korttia voi irrottaa takaisin.
                  </span>
                </div>
              )}
              <div className="v2-inspect-actions">
                {!eqLocked && !eqAlreadyEquipped && (
                  <button type="button" className={replacingEquipItem ? 'v2-btn-crimson' : 'v2-btn-gold'} disabled={busy} onClick={() => void confirmEquip(pendingEquip, pendingAwakened)}>
                    {busy ? 'Kiinnitetään…' : replacingEquipItem ? '🔄 Korvaa & kiinnitä' : '✓ Kiinnitä korttiin'}
                  </button>
                )}
                {!pendingAwakened && hasHiddenStats(pendingEquip) && (
                  <button
                    type="button"
                    className="v2-btn-gold"
                    onClick={() => {
                      const id = pendingEquip.id
                      setPendingEquip(null)
                      setPendingAwakened(null)
                      placeFusionBase({ kind: 'gear_raw', itemId: id })
                      setSubTab('fusion')
                    }}
                  >
                    ✦ Päivitä Yhdistämisessä
                  </button>
                )}
                {pendingAwakened && !pendingAwakened.isMaxed && (
                  <button
                    type="button"
                    className="v2-btn-gold"
                    onClick={() => {
                      const awId = pendingAwakened.id
                      setPendingEquip(null)
                      setPendingAwakened(null)
                      placeFusionBase({ kind: 'gear_awakened', awakenedId: awId })
                      setSubTab('fusion')
                    }}
                  >
                    🌟 Paranna Yhdistämisessä
                  </button>
                )}
                {!pendingAwakened && (
                  <button type="button" className={eqInTray ? 'v2-btn-gold' : 'v2-btn-obsidian'} onClick={() => toggleGearInWorkbench(pendingEquip)}>
                    {eqInTray ? '📦 Poista Korttipajasta' : '⚒ Lähetä Korttipajaan'}
                  </button>
                )}
                {!pendingAwakened && eqCount > 0 && (
                  <button type="button" className="v2-btn-obsidian" disabled={busy || !connected} onClick={() => void moveCardToBinder({ kind: 'deposit_gear', itemId: pendingEquip.id }, pendingEquip.label)}>
                    📖 1 kpl kansioon
                  </button>
                )}
                <button type="button" className="v2-btn-obsidian" disabled={busy} onClick={() => { setPendingEquip(null); setPendingAwakened(null) }}>
                  Peruuta
                </button>
              </div>
            </div>
          </div>
        </div>
        )
      })()}
    </div>
  )
}
