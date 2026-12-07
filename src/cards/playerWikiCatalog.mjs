import { classicChance, classicHeroChance, classicWeaponChance, packChance } from './cardDropOdds.mjs'
import { allConsumables, collection, itemTier, slotLabels, slotRequirements,
  starterCollection, starterWeapons, weaponCards } from './equipment.mjs'
import { activeHeroPacks } from './heroPacks.mjs'
import { heroBonuses, heroUltimateOf, lilithHero, starterHero, tiers } from './heroes.mjs'
import { betaCardSet, packCounts } from './packPools.mjs'
import { slotChances } from '../player/slotMachine.mjs'
import { betaPack, boosterPacks, classicPack, dayMs, equipmentPack, shopStock, weaponPack } from '../player/trading.mjs'

/**
 * @typedef {{
 *   id:string, label:string, kind:'hero'|'weapon'|'equipment', slotLabel:string,
 *   rarityLabel:string, image:string, description:string, prerequisite:string,
 *   stats:string[], acquisition:string[], packIds:string[], packChances:Record<string,number>
 * }} WikiItem
 * @typedef {{label:string, itemIds:string[]}} WikiGroup
 * @typedef {{id:string,label:string,image:string|null,description:string,
 *   acquisition:string[],rules:string[],groups:WikiGroup[]}} WikiPack
 */
const heroId = name => 'hero:' + name
const heroNames = [...new Set([...activeHeroPacks.flatMap(pack => pack.heroes), ...betaCardSet.heroes])]
const allPacks = [...boosterPacks, ...activeHeroPacks]
const packMarket = 'Toinen pelaaja voi myydä avaamattoman pakan markkinoilla.'
const weighted = 'Harvinaisuuslöytö muuttaa aseiden ja varusteiden painoja. Jo pakasta löydetty Unique poistuu pelaajan tulevista nostoista.'
const heroTiers = 'Hahmon nimi ja harvinaisuus arvotaan erikseen. Ilman harvinaisuuslöytöä luokkien osuudet ovat ' + tiers.map(t => t.label+' '+new Intl.NumberFormat('fi-FI').format(t.weight)+' %').join(', ') + '. Harvinaisuuslöytö parantaa korkeampien luokkien mahdollisuutta.'
const fmt = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const fields = [
  ['attack','Hyökkäys'], ['shield','Suoja'], ['vitality','HP'], ['speed','Nopeus'],
  ['critical','Kriittinen osuma',' %'], ['heal','Parannus'], ['doubleAttack','Tuplaisku',' %'],
  ['dodge','Väistö',' %'], ['lootLuck','Saalisonni',' %'], ['rarityFind','Harvinaisuuslöytö',' %'], ['shieldGrant','Aloituskilpi'],
]

function shopSource(id) {
  // Read the shop's quota and price for an untouched account, including rotated themes.
  for (let day = 0; day < Math.max(1, activeHeroPacks.length); day++) {
    const offer = shopStock(day*dayMs, undefined).offers.find(pack => pack.id === id)
    if (offer) return 'Kaupassa ' + fmt.format(offer.priceCents / 100) + ' kultaa. Päiväkiintiö ' + offer.left + ' kpl.'
  }
  return ''
}

function packInfo(pack, equip, arms) {
  const gearGroup = (label, items) => ({ label, itemIds: items.map(item => item.id) })
  const heroGroup = (label, names) => ({ label, itemIds: names.map(heroId) })
  /** @type {WikiPack} */
  const info = { id: pack.id, label: pack.name, image: pack.portrait ?? null,
    description: '', acquisition: [shopSource(pack.id),packMarket].filter(Boolean), rules: [], groups: [] }
  if (pack.id === equipmentPack.id || pack.id === weaponPack.id) {
    const isWeapon = pack.id === weaponPack.id
    const n = isWeapon ? packCounts.weapons : packCounts.equipment
    const type = isWeapon ? 'asetta' : 'varustetta'
    info.description = 'Pakassa on ' + n + ' eri ' + type + '.'
    info.groups = [gearGroup('Arvotaan ' + n + ' eri ' + type, isWeapon ? arms : equip)]
    info.rules = [weighted]
    if (!isWeapon) info.acquisition.push('Uusi pelaaja saa yhden Equipment-pakan. Niitä voi voittaa myös raidin arkusta tai kasinon automaatista (' + slotChances.equipment + ' % kierroksista).')
  } else if (pack.id === classicPack.id) {
    info.description = packCounts.classic + ' satunnaista korttia. Jokaisella nostolla arvotaan kortin tyyppi.'
    info.rules = ['Tavallinen kortti voi toistua. Hahmon nostossa arvotaan ensin yksi aktiivinen teema tasaväkisesti ja sitten yksi sen hahmoista.', weighted, heroTiers]
    info.groups = [heroGroup('Hahmot · ' + fmt.format(100*classicHeroChance) + ' % nostosta', [...new Set(activeHeroPacks.flatMap(p=>p.heroes))]),
      gearGroup('Aseet · ' + fmt.format(100*classicWeaponChance) + ' % nostosta', arms),
      gearGroup('Varusteet · ' + fmt.format(100*(1-classicHeroChance-classicWeaponChance)) + ' % nostosta', equip)]
  } else if (pack.id === betaPack.id) {
    info.description = 'Saat yhden hahmon, yhden aseen ja yhden varusteen Beta-kauden valikoimasta.'
    info.groups = [heroGroup('Yksi hahmo', betaCardSet.heroes),
      gearGroup('Yksi ase', arms.filter(x=>betaCardSet.weapons.some(y=>y.id===x.id))),
      gearGroup('Yksi varuste', equip.filter(x=>betaCardSet.equipment.some(y=>y.id===x.id)))]
    info.rules = [weighted, heroTiers]
  } else {
    info.description = 'Saat yhden ' + pack.name + '-teeman hahmon ja ' + packCounts.themedGear + ' erilaista varustetta.'
    info.groups = [heroGroup('Yksi teeman hahmo', pack.heroes), gearGroup(packCounts.themedGear+' eri varustetta', equip)]
    info.rules = ['Jokainen tämän teeman nimi on yhtä todennäköinen.', heroTiers, weighted]
    info.acquisition.push('Kaupan hahmoteema vaihtuu päivittäin. Uuden pelaajan hahmopakan voi avata haluamassaan aktiivisessa teemassa.',
      'Satunnaisen teemapakan voi saada raidin arkusta, jokaiselta kertyneeltä katselutunnilta tai kasinon automaatista (' + slotChances.hero + ' % kierroksista kaikille teemoille yhteensä).')
  }
  return info
}

/** @returns {WikiItem} */
function gearInfo(item) {
  const tier = itemTier(item.id), role = item.role
  const stats = fields.filter(([key]) => item[key]).map(([key,label,unit='']) =>
    label + ' ' + (item[key] > 0 ? '+' : '') + item[key] + unit)
  if (item.partyShield) stats.push('Koko ryhmälle +'+item.partyShield+' suojaa')
  if (item.partyLootQuantity) stats.push('Koko ryhmälle +'+item.partyLootQuantity+' % saalista')
  if (role) stats.unshift('Rooli · '+role)
  const required = slotRequirements[item.slot]
  const starter = starterCollection.includes(item.id) || starterWeapons.includes(item.id)
  return { id:item.id, label:item.label, kind:item.slot === 'weapon' ? 'weapon' : 'equipment',
    slotLabel:slotLabels[item.slot], rarityLabel:tier.label, image:'collectibles/'+item.image+'.png',
    description:(item.lore ?? '').replace(/^"|"$/g,''), stats,
    prerequisite:required ? slotLabels[item.slot]+'-paikka avautuu '+tiers[required].label+'-hahmolla.' : 'Tämän korttipaikan voi käyttää jo Common-hahmolla.',
    acquisition:[...(starter ? ['Korttipajan aloitusvarastossa on yksi kappale.'] : []),
      'Mirellan vaihtuvassa jälleenmyynnissä voi olla suoraan ostettava kappale.'],
    packIds:[], packChances:{} }
}

/** @returns {WikiItem} */
function heroInfo(name) {
  const starter = [starterHero,lilithHero].find(h=>h.name===name)
  const image = name===lilithHero.name ? 'portrait-lilith.png' : name===starterHero.name ? 'portrait-photo.webp'
    : name==='Kira' ? 'portrait-lyra.webp' : 'portrait-'+name.toLowerCase()+'.webp'
  const acquisition = starter ? ['Aloituskokoelmassa on '+tiers[starter.tier].label+'-'+name+'.'] : []
  acquisition.push('Tarkista myös pelaajamarkkinoiden hahmokortit ja Mirellan jälleenmyynti.')
  const stats = [heroUltimateOf(name).summary]
  if (name==='Kira') {
    const low=heroBonuses({...starterHero,name,tier:0}), high=heroBonuses({...starterHero,name,tier:tiers.length-1})
    stats.push('Saalisonni +'+low.lootLuck+'–'+high.lootLuck+' %', 'Harvinaisuuslöytö +'+low.rarityFind+'–'+high.rarityFind+' %')
  }
  return { id:heroId(name),label:name,kind:'hero',slotLabel:'Hahmo',rarityLabel:'Common–Unique',
    image, description:'Hahmon taipumukseen sopiva ase antaa roolibonuksen.',
    stats, prerequisite:'Hahmon oma ultimate avautuu Epic-luokassa.',
    acquisition,packIds:[],packChances:{} }
}

/** Probabilities are per complete pack, for at least one copy of this exact item or named hero.
 * @param {{unique?: string[], rarityFind?:number}} options
 */
export function makePlayerWikiCatalog({unique=[],rarityFind=0}={}) {
  const eligible = card => !unique.includes(card.id)
  const equip = collection.filter(eligible), arms = weaponCards.filter(eligible)
  const items = [...allConsumables.map(gearInfo), ...heroNames.map(heroInfo)]
  const packs = allPacks.map(pack => packInfo(pack,equip,arms))
  const byId = new Map(items.map(item=>[item.id,item]))
  for (const pack of packs) {
    for (const group of pack.groups) {
      const pool = group.itemIds.map(id=>({id}))
      for (const id of group.itemIds) {
        const item = byId.get(id)
        const isClassic = pack.id === classicPack.id
        const category = item.kind
        let chance
        if (category==='hero') {
          const perDraw = activeHeroPacks.reduce((sum,p)=>sum+(p.heroes.includes(item.label)?1/p.heroes.length:0),0)/activeHeroPacks.length
          chance = isClassic ? 1-(1-classicHeroChance*perDraw)**packCounts.classic : 1/group.itemIds.length
        } else if (isClassic) {
          const typeOdds = category==='weapon' ? classicWeaponChance : 1-classicWeaponChance-classicHeroChance
          chance = classicChance(id,pool,packCounts.classic,rarityFind,typeOdds)
        } else {
          const count = pack.id===betaPack.id ? 1 : pack.id===weaponPack.id ? packCounts.weapons
            : pack.id===equipmentPack.id ? packCounts.equipment : packCounts.themedGear
          chance = packChance(id,pool,count,rarityFind)
        }
        item.packIds.push(pack.id)
        item.packChances[pack.id] = chance
      }
    }
  }
  return { items,packs }
}

export const {items:wikiItems,packs:wikiPacks} = makePlayerWikiCatalog()
