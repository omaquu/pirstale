// Shared Lilith (Diablo 4 Crimson Cathedral) raid boss combat timings & target selection.

export const LILITH_BASE_Z = -1.78

export const lilithMoves = [
  ['intro', 'Intro (Verilätäkkö)'],
  ['blood_petals', 'Veriterälehdet (Sade · AoE)'],
  ['crimson_chains', 'Verikahleet (Linkki · 2 kohd.)'],
  ['blood_tornado', 'Veripyörremyrsky (Kauhu & Huti)'],
  ['blood_blight', 'Verilätäkkö (Krit -50% · 2k)'],
  ['claw_slash', 'Tuplaraapaisu (Vasen → Oikea)'],
]

export const lilithCombat = {
  intro: {
    label: 'Veren Äidin Nousu',
    durationMs: 5800,
    impactMs: 2500,
    shout: '🩸 "VERI HERÄÄ — TERVETULOA KATEDRAALIIN!"',
  },
  blood_petals: {
    label: 'Veriterälehdet (Sade · AoE)',
    durationMs: 3450,
    impactMs: 1120,
    impactTimesMs: [920, 1220, 1520],
    baseDamage: 14,
    shout: '🥀 "VERITERÄLEHTIEN SADE KAIKKIEN PÄÄLLE!"',
  },
  crimson_chains: {
    label: 'Verikahleet (Sielulinkki)',
    durationMs: 3400,
    impactMs: 1180,
    maxTargets: 2,
    linkRounds: 2,
    shareFactor: 0.50,
    baseDamage: 14,
    shout: '⛓ "VERIKAHLEET SITOVAT KOHTALONNE YHTEEN!"',
  },
  blood_tornado: {
    label: 'Veripyörremyrsky (Kauhu & Huti)',
    durationMs: 4100,
    impactMs: 1520,
    baseDamage: 17,
    fearFactor: 0.75,
    fearRounds: 2,
    missRounds: 2,
    shout: '🌪 "VERIPYÖRREMYRSKY · KAUHU JA SOKEUS!"',
  },
  blood_blight: {
    label: 'Verilätäkkö (Krit -50%)',
    durationMs: 3300,
    impactMs: 1380,
    baseDamage: 9,
    critPenaltyRounds: 2,
    critPenaltyMult: 0.50,
    shout: '🩸 "VERILÄTÄKKÖ SYÖ TARKKUUTENNE!"',
  },
  claw_slash: {
    label: 'Tuplaraapaisu (Vasen → Oikea)',
    durationMs: 3100,
    impactMs: 780,
    impactTimesMs: [780, 1240],
    maxTargets: 1,
    baseDamage: 13,
    shout: '🩸 "TUPLARAAPAISU!"',
  },
}

export function pickLilithTargets(living, allSlots, maxCount = 3, anchor = undefined) {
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
