export const items = {
  ore: 'Malmi',
  ingots: 'Harkko',
  shards: 'Sirpale',
  crystal: 'Voimakide',
  herb: 'Yrtti',
  potion: 'Juoma',
  food: 'Eväs',
  gold: 'Kupari',
  seal: 'Sinetti'
};
export const lines = {
  dock: ['Kuormapiha', 1, {}, {}],
  grove: ['Lehto', 2, {}, { herb: 2 }],
  smelt: ['Sulatto', 2, { ore: 2 }, { ingots: 1 }],
  forge: ['Kidepaja', 4, { ingots: 2, shards: 2 }, { crystal: 1 }],
  brew: ['Apteekki', 3, { herb: 3 }, { potion: 1 }],
  cook: ['Keittiö', 2, { herb: 2 }, { food: 1 }]
};
// Assignment abilities keyed to the existing commander catalogue, never the rarity.
export const perks = {
  rauta: { gate: 'Pysäyttää ensimmäisen murtajan (−5 uhkaa).', mine: 'Lajittelee kuormasta yhden lisäsirpaleen.', guard: 5, extra: { shards: 1 }, save: 4 },
  sara: {
    gate: 'Merkitsee parven: −8 uhkaa parviaallossa.',
    mine: 'Hakee evään joka kolmannen kuorman mukana.',
    swarm: 8,
    extra: { food: 1 },
    every: 3,
    hunt: 2
  },
  sumu: {
    gate: 'Sytyttää riimut ilman voimakidettä joka toinen aalto.',
    mine: 'Erottelee kuormasta ylimääräisen harkon.',
    free: true,
    extra: { ingots: 1 },
    evade: 3
  }
};
export const hunts = [
  { name: 'Usvametsä', danger: 14, hp: 22, rounds: 4, prize: { shards: 3, herb: 2 } },
  { name: 'Kuilun pesä', danger: 23, hp: 37, rounds: 6, prize: { crystal: 1, ingots: 2 } }
];
export const recipes = {
  satchel:['Löytäjän laukku · saalisonni +16',{ingots:4,herb:6,gold:14}],
  lens:['Kidepeili · harvinaisuuslöytö +22',{crystal:3,shards:6,gold:16}],
  guard: ['Kallio-riimu', { ingots: 3, crystal: 1 }],
  swift: ['Tuuli-riimu', { herb: 5, crystal: 1 }],
  ember: ['Hiillos-riimu', { crystal: 2, shards: 4 }],
  pack: ['Valan petojen pakka', { crystal: 4, shards: 12, gold: 12 }],
  ward43: ['Linnan suojavala', {ingots:6,crystal:2,seal:1}],
  blade: ['Vanha komento', { ingots: 6, crystal: 2, seal: 1 }]
};
export const towers = { frost: ['Huurre', 'Parvia vastaan', 4, 0], flame: ['Liekki', 'Murtajia vastaan', 0, 4], rune: ['Riimu', 'Tasainen teho', 2, 2] };
export const prices = { ore: 3, shards: 5, ingots: 8, crystal: 16, food: 6, potion: 9, herb: 2 };
export const themes = ['Usvametsä', 'Kupariharju', 'Kuuraonni', 'Yölehto'];