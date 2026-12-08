const cardsRoot = `${import.meta.env.BASE_URL}cards/`

export const pirstaleLogo = cardsRoot + 'pirstale-logo.webp?v=crest'
export const packArt = (id: string) => `${cardsRoot}market/${id}.webp?v=pack-titles`

const wideEquipmentArt = new Set([
  'ax_dawn_tail', 'ax_dawn_wings', 'ax_dawn_head',
  'ax_frost_tail', 'ax_frost_wings', 'ax_frost_head',
  'ax_dusk_tail', 'ax_dusk_wings', 'ax_dusk_head',
  'angel-wings', 'dawnweave', 'college', 'goth',
])

const generatedEquipmentArt = new Set([
  ...wideEquipmentArt,
  'ax_dawn_glasses', 'ax_dusk_glasses', 'ax_frost_glasses',
  'ajanhaaroittaja', 'havurauta', 'jaaruusu', 'suokaarijousi', 'laihon-lyhty',
])

export const hasGeneratedEquipmentArt = (image: string) => generatedEquipmentArt.has(image)
export const usesWideEquipmentArt = (image: string) => wideEquipmentArt.has(image)
export const equipmentArt = (image: string) =>
  `${cardsRoot}nyx/collectibles/${image}${usesWideEquipmentArt(image) ? '-wide' : ''}.${hasGeneratedEquipmentArt(image) ? 'webp' : 'png'}`

const wikiHeroPortraits = new Set(['Astra', 'Iris', 'Kira', 'Lilith', 'Lyra', 'Mira', 'Nyx', 'Selene', 'Vesper'])
export const wikiHeroArt = (name: string) => wikiHeroPortraits.has(name)
  ? `${cardsRoot}nyx/wiki-portraits/${name.toLowerCase()}.webp`
  : undefined
