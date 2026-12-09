// Shared Godzilla (Kaiju-Kuningas) raid boss combat timings & target selection.

export const GODZILLA_BASE_Z = -1.92

export const godzillaMoves = [
  ['intro', 'Intro (Talot Sortuu)'],
  ['atomic_breath', 'Atomisäde (Laser · 4 kohd.)'],
  ['kaiju_stomp', 'Jättitallaus (3 kohd. · Stun)'],
  ['building_throw', 'Kerrostalon Heitto (2 kohd.)'],
  ['titan_roar', 'Titaanikarjaisu (Vahinko -30% · 3k)'],
]

export const godzillaCombat = {
  intro: {
    label: 'Kaiju-Kuningas Nousee',
    durationMs: 5900,
    impactMs: 2850,
    shout: '',
  },
  atomic_breath: {
    label: 'Atomisäde (Laser)',
    durationMs: 4200,
    impactMs: 1650,
    maxTargets: 4,
    baseDamage: 21,
    shout: '⚡ "ATOMISÄDE · KAUPUNKI SULAA!"',
  },
  kaiju_stomp: {
    label: 'Jättitallaus (Stun)',
    durationMs: 3500,
    impactMs: 1380,
    maxTargets: 3,
    stunRounds: 1,
    baseDamage: 18,
    shout: '💥 "JÄTTITALLAUS · MAA MURSKAUTUU!"',
  },
  building_throw: {
    label: 'Kerrostalon Heitto',
    durationMs: 3750,
    impactMs: 1920,
    maxTargets: 2,
    baseDamage: 22,
    shout: '🏢 "KERROSTALON HEITTO!"',
  },
  titan_roar: {
    label: 'Titaanikarjaisu (Vahinko -30% · 3k)',
    durationMs: 3650,
    impactMs: 1300,
    baseDamage: 10,
    fearFactor: 0.70,
    fearRounds: 3,
    shout: '🌊 "TITAANIKARJAISU · VAHINKO HEIKKENEE!"',
  },
}

export function pickGodzillaCluster(living, allSlots, maxCount = 3, anchor = undefined) {
  if (!living.length) return []
  const ordered = [...living].sort(
    (a, b) => allSlots.findIndex(s => s.id === a.id) - allSlots.findIndex(s => s.id === b.id),
  )
  if (ordered.length <= maxCount) return ordered
  const anchorIdx = anchor ? ordered.findIndex(s => s.id === anchor.id) : Math.floor(ordered.length / 2)
  const center = anchorIdx >= 0 ? anchorIdx : Math.floor(ordered.length / 2)
  const start = Math.max(0, Math.min(ordered.length - maxCount, center - Math.floor(maxCount / 2)))
  return ordered.slice(start, start + maxCount)
}
