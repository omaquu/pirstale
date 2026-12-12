// Shared WoW Player Meme ("Sotamestari / Ei Elämää") raid boss combat timings & target selection.

export const WOW_PLAYER_BASE_Z = -1.72

export const wowPlayerMoves = [
  ['intro', 'Intro (Pelituoli Kääntyy)'],
  ['keyboard_smash', 'Näppäimistömurska (3 kohd. + Stun)'],
  ['energy_spill', 'Energiajuomatulva (AoE · Vahinko -20%)'],
  ['mic_rage', 'Mikkiraivo (Kauhu & Huti · AoE)'],
  ['hot_pocket', 'Mikropizzaheitto (2 kohd.)'],
]

export const wowPlayerCombat = {
  intro: {
    label: 'Sotamestari Kääntyy',
    durationMs: 5000,
    impactMs: 2450,
    shout: '🖥️ "KUKA PERKELE PULLASI BOSSIN?!"',
  },
  keyboard_smash: {
    label: 'Näppäimistömurska (3 kohd. + Stun)',
    durationMs: 3500,
    impactMs: 1220,
    maxTargets: 3,
    stunRounds: 1,
    baseDamage: 18,
    shout: '⌨️ "NÄPPÄIMISTÖMURSKA · GG EZ!"',
  },
  energy_spill: {
    label: 'Energiajuomatulva (AoE · Vahinko -20%)',
    durationMs: 3600,
    impactMs: 1320,
    baseDamage: 12,
    fearFactor: 0.80,
    fearRounds: 2,
    damageDebuffMult: 0.80,
    damageDebuffRounds: 2,
    shout: '🥫 "ENERGIAJUOMATULVA · TAHMEA LATTIA!"',
  },
  mic_rage: {
    label: 'Mikkiraivo (Kauhu & Huti · AoE)',
    durationMs: 3900,
    impactMs: 1380,
    baseDamage: 15,
    fearFactor: 0.75,
    fearRounds: 2,
    missChance: 0.30,
    missRounds: 2,
    shout: '🎧 "MIKKIRAIVO · WIPE! MINUS 50 DKP!"',
  },
  hot_pocket: {
    label: 'Mikropizzaheitto (2 kohd.)',
    durationMs: 3400,
    impactMs: 1480,
    impactTimesMs: [1320, 1620],
    maxTargets: 2,
    baseDamage: 20,
    shout: '🍕 "MIKROPIZZAHEITTO · TULIKUUMA JUUSTO!"',
  },
}

export function pickWowPlayerTargets(living, allSlots, maxCount = 3, anchor = undefined) {
  if (!living.length) return []
  const ordered = [...living].sort(
    (a, b) => allSlots.findIndex(s => s.id === a.id) - allSlots.findIndex(s => s.id === b.id),
  )
  if (ordered.length <= maxCount) return ordered
  const anchorIdx = anchor ? ordered.findIndex(s => s.id === anchor.id) : 0
  const start = anchorIdx >= 0 ? anchorIdx : 0
  const step = Math.max(1, Math.floor(ordered.length / maxCount))
  const picked = []
  for (let i = 0; i < maxCount; i++) {
    const c = ordered[(start + i * step) % ordered.length]
    if (!picked.includes(c)) picked.push(c)
  }
  for (const h of ordered) {
    if (picked.length >= maxCount) break
    if (!picked.includes(h)) picked.push(h)
  }
  return picked
}
