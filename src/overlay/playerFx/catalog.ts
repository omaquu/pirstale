import type { PatchFxSpec } from '../../cards/skillEffects'

export const playerFxEnabled = typeof location !== 'undefined' && new URLSearchParams(location.search).get('playerFx') === '1'

// Several boss counters use the same catalog IDs. Claim only player timeline
// entries; local workshop and preview casts have different IDs from raid events.
const spells = {
  'melee/punch': 'punch', 'melee/scythe-reap': 'reap', 'melee/sword-slash': 'sword',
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
  if (!fx.from && flights.has(spell)) return null
  if (fx.from && !fx.sourceSlot && !(spell === 'fireball' && fx.loop && size === 'large')) return null
  if (spell === 'punch' && palette !== 'ink') return null
  if (spell === 'tines' && size !== 'medium') return null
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
    case 'punch': case 'crit': return .52
    case 'reap': case 'sword': case 'bash': case 'tines': case 'wave': return .85
    case 'flare': case 'rupture': case 'plasma': return 1.08
    case 'heal': return 1.15
    default: return 1.72
  }
}
