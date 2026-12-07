import { weaponStyle } from './equipment.mjs'
import type { BossKind } from './card'
import { heroUltimateOf } from './heroes.mjs'

export type PatchFxSize = 'small' | 'medium' | 'large'

export type PatchFxSpec = {
  id: string
  effect: string
  startedAt?: number
  palette?: string
  speed?: number
  size?: PatchFxSize
  mirror?: boolean
  character?: boolean
  seed?: number
  position?: [number, number, number]
  from?: [number, number, number]
  to?: [number, number, number]
  travelDuration?: number
  beam?: boolean
  sourceSlot?: string
  groundPlane?: boolean
  loop?: boolean
}

export type HeroUltimateDef = {
  name: string
  kind: 'attack' | 'buff' | 'heal_buff'
  effect: string
  palette: string
  secondaryEffect?: string
  secondaryPalette?: string
  secondaryGround?: boolean
  groundPlane?: boolean
  size: PatchFxSize
  damageMult?: number
  buffAttack?: number
  buffShield?: number
  buffCrit?: number
  healAll?: number
  cleanse?: boolean
  buffText?: string
  summary: string
}

export function heroUltimateFor(heroName?: string): HeroUltimateDef {
  return heroUltimateOf(heroName) as HeroUltimateDef
}

const elementPalette: Record<string, string> = {
  shadow: 'shadow',
  ice: 'ice',
  water: 'water',
  gold: 'gold',
  fire: 'fire',
  lightning: 'lightning',
}

export function paletteForElement(element?: string): string {
  return (element && elementPalette[element]) || 'arcane'
}

export function skillLabelFor(
  weapon: string | null | undefined,
  element?: string,
  ultimate = false,
  heroName?: string,
  shieldBash = true,
): string {
  if (ultimate) {
    const ult = heroUltimateFor(heroName)
    return `⚡ ${ult.name.toUpperCase()}`
  }
  weapon = weaponStyle(weapon)
  if (weapon === 'bow') return element === 'lightning' ? '🏹 SALAMANUOLI' : '🏹 KAKSOISNUOLI'
  if (weapon === 'trident') return '💧 AALTOPISTO'
  if (weapon === 'blade') return element === 'fire' ? '🔥 LIEKKIVIILTO' : '🗡 VARJOVIILLO'
  if (weapon === 'shield') return shieldBash ? '🛡 KILPI-ISKU (AGGRO)' : '⚔ MIEKKA-ISKU'
  if (weapon === 'relic') return '✨ VALONSÄDE'
  if (weapon === 'wand') {
    if (element === 'fire') return '🔥 TULIPALLO'
    if (element === 'ice') return '❄ JÄÄKEIHÄS'
    if (element === 'water') return '💧 VESIPULSSI'
    if (element === 'lightning') return '⚡ SALAMAPALLO'
    return '🔮 VARJOLOITSU'
  }
  return '👊 PERUSLYÖNTI'
}

export function attackEffectFor(
  weapon: string | null | undefined,
  element?: string,
  shieldBash = true,
): {
  effect: string
  palette: string
  travel: boolean
  beam?: boolean
  size: PatchFxSize
} {
  weapon = weaponStyle(weapon)
  if (weapon === 'fireball') return { effect: 'fire/fireball', palette: 'fire', travel: true, size: 'large' }
  if (weapon === 'bow') return { effect: 'projectiles/arrow', palette: element === 'lightning' ? 'lightning' : 'ice', travel: true, size: 'medium' }
  if (weapon === 'shield') {
    return shieldBash
      ? { effect: 'holy/shield-bash', palette: 'gold', travel: false, size: 'medium' }
      : { effect: 'melee/sword-slash', palette: 'ice', travel: false, size: 'medium' }
  }
  if (weapon === 'trident') return { effect: 'water/geyser', palette: 'water', travel: false, size: 'medium' }
  if (weapon === 'blade') return { effect: 'melee/scythe-reap', palette: element === 'fire' ? 'fire' : paletteForElement(element), travel: false, size: 'medium' }
  if (weapon === 'relic') return { effect: 'holy/light-beam', palette: 'holy', travel: true, beam: true, size: 'medium' }
  if (weapon === 'wand') {
    if (element === 'fire') return { effect: 'fire/fireball', palette: 'fire', travel: true, size: 'medium' }
    if (element === 'ice') return { effect: 'ice/ice-lance', palette: 'ice', travel: true, size: 'medium' }
    if (element === 'water') return { effect: 'water/splash', palette: 'water', travel: true, size: 'medium' }
    if (element === 'lightning') return { effect: 'lightning/ball-lightning', palette: 'lightning', travel: true, size: 'medium' }
    return { effect: 'arcane/arcane-orb', palette: paletteForElement(element), travel: true, size: 'medium' }
  }
  // Unarmed hero: crisp black kinetic strike lines (NOT electric/lightning!)
  return { effect: 'melee/punch', palette: 'ink', travel: false, size: 'small' }
}

export function ultimateEffectFor(element?: string, nova?: boolean): {
  effect: string
  palette: string
  size: PatchFxSize
} {
  if (nova) return { effect: 'arcane/star-fall', palette: 'gold', size: 'large' }
  switch (element) {
    case 'fire':
      return { effect: 'fire/meteor', palette: 'fire', size: 'large' }
    case 'ice':
      return { effect: 'ice/frost-nova', palette: 'ice', size: 'large' }
    case 'water':
      return { effect: 'water/wave-crash', palette: 'water', size: 'large' }
    case 'lightning':
      return { effect: 'lightning/lightning-strike', palette: 'volt', size: 'large' }
    case 'gold':
      return { effect: 'holy/holy-pillar', palette: 'holy', size: 'large' }
    default:
      return { effect: 'shadow/dark-explosion', palette: 'arcane', size: 'large' }
  }
}

export function bossCounterEffectFor(bossId: BossKind): { effect: string; palette: string; size: PatchFxSize } {
  if (bossId === 'spider') return { effect: 'nature/poison-cloud', palette: 'poison', size: 'medium' }
  if (bossId === 'ember') return { effect: 'fire/flame-pillar', palette: 'fire', size: 'large' }
  if (bossId === 'angler') return { effect: 'water/geyser', palette: 'water', size: 'large' }
  if (bossId === 'wasp') return { effect: 'nature/acid-splash', palette: 'poison', size: 'medium' }
  return { effect: 'melee/claw-swipe', palette: 'ice', size: 'medium' }
}
