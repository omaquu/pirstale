const cardsRoot = `${import.meta.env.BASE_URL}cards/`

export const pirstaleLogo = cardsRoot + 'pirstale-logo.webp?v=crest'
export const packArt = (id: string) => `${cardsRoot}market/${id}.webp?v=${id === 'usvavala' ? 'raven-2' : 'pack-titles'}`

const wideEquipmentArt = new Set([
  'ax_dawn_tail', 'ax_dawn_wings', 'ax_dawn_head',
  'ax_frost_tail', 'ax_frost_wings', 'ax_frost_head',
  'ax_dusk_tail', 'ax_dusk_wings', 'ax_dusk_head',
  'angel-wings', 'dawnweave', 'college', 'goth',
  'embercloth', 'mourning-velvet', 'fieldwork', 'ax_fox_tailor',
  'ax_grove_wings', 'ax_grove_head', 'ax_grove_glasses', 'ax_grove_tail',
  'suokaarijousi', 'laihon-lyhty', 'havurauta', 'ajanhaaroittaja',
  'tidewatch', 'eclipse-regalia', 'yobrokadi', 'ax_velvet_cat',
  'ax_soot_wings', 'ax_soot_head', 'ax_soot_glasses', 'ax_soot_tail',
  'ax_eclipse_wings', 'ax_eclipse_head', 'ax_eclipse_glasses', 'ax_eclipse_tail',
  'aurinkovalli', 'trident', 'tidecaller',
  'blade', 'shield', 'relic', 'jaaruusu',
  'ax_mirella_glasses', 'ax_mirella_tail', 'ax_mirella_wings', 'mirella_coat', 'ax_mirella_head',
])

const generatedEquipmentArt = new Set([
  ...wideEquipmentArt,
  'ax_dawn_glasses', 'ax_dusk_glasses', 'ax_frost_glasses',
])

const containedEquipmentArt = new Set<string>()

const artKey = (image: string, id?: string) => id === 'trident' || id === 'tidecaller' ? id : image
export const hasGeneratedEquipmentArt = (image: string, id?: string) => generatedEquipmentArt.has(artKey(image, id))
export const usesWideEquipmentArt = (image: string, id?: string) => wideEquipmentArt.has(artKey(image, id))
export const usesContainedEquipmentArt = (image: string, id?: string) => containedEquipmentArt.has(artKey(image, id))
export const equipmentArt = (image: string, id?: string) =>
  `${cardsRoot}nyx/collectibles/${artKey(image, id)}${usesWideEquipmentArt(image, id) ? '-wide' : ''}.${hasGeneratedEquipmentArt(image, id) ? 'webp' : 'png'}`

export const equipmentDepthArt = (art: string) => art.replace(/\/([^/]+)\.(?:png|webp)$/, '/depth/$1.webp')

const equipmentLandscapes: Record<string, string> = {
  shadow: 'goth', fire: 'sun', gold: 'sun', ice: 'moon', water: 'moon', lightning: 'moon', poison: 'forest',
}
const equipmentBackdropOverrides: Record<string, string> = {
  bow: 'sun',
}
const backdropDepthAvailable = new Set(['goth', 'sun'])
const backdropSceneFor = (element: string, id?: string) =>
  (id && equipmentBackdropOverrides[id]) || equipmentLandscapes[element] || 'forest'
export const equipmentBackdrop = (element: string, id?: string) => `${cardsRoot}nyx/bg-${backdropSceneFor(element, id)}.png`
export const equipmentBackdropDepth = (element: string, id?: string) => {
  const scene = backdropSceneFor(element, id)
  return backdropDepthAvailable.has(scene) ? `${cardsRoot}nyx/depth/bg-${scene}.webp` : undefined
}

const wikiHeroPortraits = new Set(['Astra', 'Iris', 'Kira', 'Lilith', 'Lyra', 'Mira', 'Nyx', 'Selene', 'Vesper'])
export const wikiHeroArt = (name: string) => wikiHeroPortraits.has(name)
  ? `${cardsRoot}nyx/wiki-portraits/${name.toLowerCase()}.webp`
  : undefined
