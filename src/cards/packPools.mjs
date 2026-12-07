import { collection, weaponCards } from './equipment.mjs'

export const packCounts = { equipment: 3, weapons: 3, classic: 4, themedGear: 2 }

export const betaCardSet = {
  heroes: ['Nyx', 'Kira', 'Lilith', 'Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira'],
  equipment: collection.filter(({ id }) =>
    ['hoodie', 'armor', 'glasses', 'visor', 'cat', 'horns', 'fox', 'tail', 'bat', 'angel'].includes(id)),
  weapons: weaponCards.filter(({ id }) =>
    ['blade', 'shield', 'bow', 'wand', 'relic', 'trident', 'tidecaller'].includes(id)),
}
