import { releaseMs } from '../playerBattlePose.js'
import type { PatchFxSpec } from '../../cards/skillEffects'

export const playerFxEnabled = typeof location !== 'undefined' && new URLSearchParams(location.search).get('playerFx') !== '0'

// Several boss counters use the same catalog IDs. Claim only player timeline
// entries; local workshop and preview casts have different IDs from raid events.
const spells = {
  'arcane/star-nova': 'nova', 'melee/punch': 'punch', 'melee/scythe-reap': 'reap', 'melee/sword-slash': 'sword',
  'holy/shield-bash': 'bash', 'water/geyser': 'tines', 'holy/light-beam': 'beam',
  'projectiles/arrow': 'arrow', 'fire/fireball': 'fireball', 'water/splash': 'pulse',
  'ice/ice-lance': 'lance', 'lightning/ball-lightning': 'spark', 'arcane/arcane-orb': 'orb',
  'shadow/eclipse': 'eclipse', 'shadow/dark-explosion': 'rupture', 'explosions/plasma-explosion': 'plasma',
  'arcane/star-fall': 'stars', 'holy/holy-pillar': 'pillar', 'ice/blizzard-vortex': 'vortex',
  'ice/frost-nova': 'frost', 'lightning/charge-up': 'rally', 'holy/sunburst': 'shower',
  'holy/divine-shield': 'moon', 'holy/blessing': 'blessing', 'lightning/lightning-strike': 'bolt',
  'lightning/storm-cloud': 'storm', 'holy/heal-aoe': 'dawn', 'fire/meteor': 'meteor',
  'explosions/firework-burst': 'cinders', 'holy/heal': 'heal', 'impacts/crit-hit': 'crit',
  'impacts/ground-slam': 'wave', 'explosions/small-explosion': 'flare',
} as const
export type Spell = typeof spells[keyof typeof spells] | 'shade' | 'fanfare'

const flights = new Set<Spell>(['arrow','beam','lance','orb','pulse','spark','fireball'])

export function playerSpell(fx: PatchFxSpec): Spell | null {
  const { id, effect, palette, size } = fx
  if (!Object.hasOwn(spells, effect)) return null
  const spell = spells[effect as keyof typeof spells]
  if (!fx.position && !fx.to) return null
  if (flights.has(spell) && !(fx.from && fx.to)) return null
  if (fx.from && !flights.has(spell)) return null
  // Workshop and local one-off buttons don't get timeline suffixes.
  const local = id.startsWith('fx-'), workshop = id.startsWith('prev-fx-')
  if (!local && !workshop && !/-(?:atk|nova|shwave|crit|boom|b?ult2?|ult-boom[12]|heal|aheal-.+)$/.test(id)) return null
  if (local && (spell === 'tines' || spell === 'crit')) return null
  if (fx.from && !fx.sourceSlot && !(spell === 'fireball' && fx.loop && size === 'large')) return null
  if (spell === 'punch' && palette !== 'ink') return null
  if (spell === 'tines' && size !== 'medium' && !workshop) return null
  if (spell === 'eclipse' && palette !== 'neon') return 'shade'
  if (spell === 'shower' && fx.groundPlane) return 'fanfare'
  if (spell === 'moon' && palette !== 'holy') return null
  if (spell === 'frost' && !fx.groundPlane) return null
  if (spell === 'heal' && palette !== 'heal') return null
  if (spell === 'wave' && !id.endsWith('-shwave')) return null
  if (spell === 'flare' && palette !== 'fire') return null
  if (spell === 'crit' && palette !== 'gold') return null
  if (spell === 'rupture' && palette !== 'arcane') return null
  if (spell === 'plasma' && !id.endsWith('-ult-boom2') && !id.startsWith('fx-')) return null
  return spell
}

export function lifetime(spell: Spell, fx: PatchFxSpec) {
  if (fx.from && fx.to) return fx.travelDuration ?? .72
  switch (spell) {
    case 'eclipse': case 'shade': return .86
    case 'punch': return .78
    case 'crit': case 'nova': return .52
    case 'reap': case 'sword': case 'bash': case 'tines': case 'wave': return .85
    case 'flare': case 'rupture': case 'plasma': return 1.08
    case 'heal': return 1.15
    default: return 1.72
  }
}
// Atlas order: six blocks per row, each block contains 4 × 4 consecutive frames.
export const clips = [
  'airburst', 'thunderclaw', 'wind-shear', 'amber-aegis', 'geyser', 'dawn-cross',
  'jetstream', 'fireball', 'splash-crown', 'glacial-spire', 'ball-lightning', 'shroud-knot',
  'eclipse', 'singularity', 'kilonova', 'arc-burst', 'comet-barrage', 'pillar-of-dawn',
  'hailstorm', 'frost-nova', 'lions-courage', 'coin-cascade', 'rime-crest', 'sanctum-dome',
  'thunderhead', 'thunder-sigil', 'renewal-nova', 'cinder-shower', 'flashover', 'lifeline',
  'catalyst-flare', 'royal-fanfare', 'miasma', 'thunderbird', 'renewal', 'aurora',
] as const

type Clip = typeof clips[number]
type PlayerEffect = PatchFxSpec & { castHero?: string }
const clipBySpell: Record<Spell, Clip> = {
  nova: 'kilonova', punch: 'airburst', reap: 'thunderclaw', sword: 'wind-shear', bash: 'amber-aegis',
  tines: 'geyser', beam: 'dawn-cross', arrow: 'jetstream', fireball: 'fireball',
  pulse: 'splash-crown', lance: 'glacial-spire', spark: 'ball-lightning', orb: 'shroud-knot',
  eclipse: 'eclipse', shade: 'singularity', rupture: 'kilonova', plasma: 'arc-burst',
  stars: 'comet-barrage', pillar: 'pillar-of-dawn', vortex: 'hailstorm', frost: 'frost-nova',
  rally: 'lions-courage', shower: 'coin-cascade', moon: 'rime-crest', blessing: 'sanctum-dome',
  bolt: 'thunderhead', storm: 'thunder-sigil', dawn: 'renewal-nova', meteor: 'cinder-shower',
  cinders: 'flashover', heal: 'lifeline', crit: 'catalyst-flare', fanfare: 'royal-fanfare',
  wave: 'airburst', flare: 'flashover',
}

// Printed heroes inherit mechanics, but have their own visual identity. Do not
// key on the localized callout, or change the secondary / recipient heal layer.
export function clipFor(spell: Spell, fx: PlayerEffect): Clip {
  if (spell === 'shade' && fx.castHero === 'Pihka') return 'miasma'
  if (spell === 'bolt' && fx.castHero === 'Kaiku') return 'thunderbird'
  if (spell === 'dawn' && fx.castHero === 'Otava') return 'renewal'
  if (spell === 'vortex' && fx.castHero === 'Halla') return 'aurora'
  return clipBySpell[spell]
}

// Stamp only newly appended presentation specs. The immutable combat events
// are shared with the engine; never mutate those or reconstruct their RNG.
export function stampPlayerFx(effects: PlayerEffect[], first: number, kind: string, at: number,
  slot?: string, hero?: string, nova = false) {
  if (typeof location !== 'undefined' && !playerFxEnabled) return
  if (kind !== 'attack' && kind !== 'ultimate' && kind !== 'buff_ultimate' && kind !== 'heal') return
  for (let i=first, end=effects.length; i<end; i++) {
    const fx = effects[i]
    const spell = playerSpell(fx)
    if (!spell) continue
    fx.castHero = hero
    fx.sourceSlot ??= slot
    if (kind === 'attack') {
      // RaidScene receives bossHitAt at +960. The arm is released at +580.
      if (nova && fx.id.endsWith('-atk')) {
        effects.push({ id:fx.id+'-nova', sourceSlot:slot, castHero:hero, startedAt:at+960,
          effect:'arcane/star-nova', palette:'gold', position:fx.to ?? fx.position, size:'medium' })
      }
      if (fx.from && !fx.beam) fx.travelDuration = (960-releaseMs)/1000
      fx.startedAt = at + (spell === 'flare' ? 1220 : spell === 'crit' ? 1050 : releaseMs)
    } else {
      fx.startedAt = at + (spell === 'rupture' || spell === 'plasma' ? 760 : 0)
    }
  }
}
