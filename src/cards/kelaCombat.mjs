// Only attacks enter the rotation. Both the raid and isolated rehearsals use these timings.
export const kelaRotation = /** @type {const} */ (['hylkays', 'hakemusrumba', 'karenssi'])
export const kelaCombat = {
  intro: { label: 'Intro · Luukku aukeaa', durationMs: 4200, impactMs: 1800, shout: 'Seuraava! Vuoronumero 404.' },
  hylkays: {
    label: 'Kielteinen toimeentulotukipäätös', shout: 'TOIMEENTULOTUKI HYLÄTTY · 0,00 €',
    durationMs: 2550, impactMs: 1450, baseDamage: 23,
  },
  hakemusrumba: {
    label: 'Työttömyyshakemukset', shout: 'TYÖTTÖMYYSHAKEMUKSET · LIITE PUUTTUU!',
    durationMs: 3100, impactMs: 1750, baseDamage: 8, damageFactor: 0.70,
  },
  karenssi: {
    label: 'Karenssi', shout: 'KARENSSI TULOSSA!',
    durationMs: 4050, impactMs: 2850, baseDamage: 56,
  },
}
export const kelaChestOpenMs = 3550
