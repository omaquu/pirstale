// Shared K.I.T.T. boss combat timings, target selection, and move metadata
// Used identically by server/workshop-core.mjs, src/main.tsx, and src/overlay/kitt/KittArena.tsx

export const KITT_BASE_Z = -1.58

export const kittMoves = [
  ['intro', 'Intro (Tyhjyydestä + Turbo)'],
  ['ram_charge', 'Rynnäkkö (2 kohdetta)'],
  ['drone_smoke', 'Droonin Savupommi (3 sokeus)'],
  ['emp_pulse', 'EMP Neon Pulse (-15% DMG)'],
  ['donut_sweep', 'Suditus (Area DMG)'],
  ['turbo_boost', 'Turbo Boost (Savu)'],
]

export const kittCombat = {
  intro: {
    label: 'Saapuu tyhjyydestä + Turbo Boost',
    shout: '🔴 "MIAMI OVERDRIVE — K.I.T.T. SAAPUU!"',
    impactMs: 3600,
    durationMs: 6400,
  },
  ram_charge: {
    label: 'Kaksoisrynnäkkö',
    shout: '🔥 "DRIFT-RYNNÄKKÖ — KAKSI KOHDETTA!"',
    impactMs: 2000,
    durationMs: 4900,
    baseDamage: 20,
    targets: 2,
  },
  drone_smoke: {
    label: 'Droonin savupommi',
    shout: '💨 "DROONI: SAVUPOMMI — 3 SOKEUTETTU (-30% OSUMAT)!"',
    impactMs: 1950,
    durationMs: 5650,
    baseDamage: 12,
    targets: 3,
    blindMissChance: 0.30,
  },
  emp_pulse: {
    label: 'EMP Neon Pulse',
    shout: '⚡ "EMP NEON PULSE — -15% VAHINKO SEURAAVAN KIERROKSEN!"',
    impactMs: 1100,
    durationMs: 3000,
    baseDamage: 13,
    targets: 12,
    weakenFactor: 0.85,
  },
  donut_sweep: {
    label: 'Suditus-pyörähdys',
    shout: '🔥 "SUDITUS — NEON-PYÖRÄHDYS KAIKILLE!"',
    impactMs: 1850,
    durationMs: 4600,
    baseDamage: 16,
    targets: 12,
  },
  turbo_boost: {
    label: 'Turbo Boost',
    shout: '⚡ "TURBO BOOST — POLTTOAALTO!"',
    impactMs: 1450,
    durationMs: 3400,
    baseDamage: 22,
    targets: 1,
  },
}

/**
 * Pick 2 adjacent living heroes in formation order so K.I.T.T.'s sideways drift
 * cleanly strikes both heroes simultaneously.
 */
export function pickAdjacentLivingPair(living, primary) {
  if (!living.length) return []
  const first = primary && living.includes(primary) ? primary : living[0]
  if (living.length === 1) return [first]
  const idx = living.indexOf(first)
  const partner = living[idx + 1] ?? living[idx - 1]
  return partner && partner !== first ? [first, partner] : [first]
}

/**
 * Pick up to maxCount nearby living heroes around the center target for Drone Smoke Bomb.
 */
export function pickSmokeTargets(living, center, maxCount = 3) {
  if (living.length <= maxCount) return [...living]
  const idx = Math.max(0, living.indexOf(center))
  const start = Math.max(0, Math.min(living.length - maxCount, idx - Math.floor(maxCount / 2)))
  return living.slice(start, start + maxCount)
}
