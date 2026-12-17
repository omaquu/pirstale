import { releasedPack } from './packRelease.mjs'
import { classicPackProbability, classicHeroChance, classicWeaponChance, packChance } from './cardDropOdds.mjs'
import { catalogCardRule, forPack, getCatalogRules, heroCatalogId } from './catalogRules.mjs'
import { allConsumables, collection, itemPerkText, itemTier, slotLabels, slotRequirements,
  starterCollection, starterWeapons, weaponCards } from './equipment.mjs'
import { activeHeroPacks, availableHeroPacks } from './heroPacks.mjs'
import { heroRarityPerk, rarityPerkText } from './rarityPerks.mjs'
import { fixedHero, usvaPack, usvaDistribution } from './usvavala.mjs'
import { heroBonuses, heroPortraitFile, heroDrawRows, heroUltimateOf, lilithHero, starterHero, tiers } from './heroes.mjs'
import { betaCardSet, classicDrawPools, eligibleGear, packCounts, packHasCards } from './packPools.mjs'
import { slotChances } from '../player/slotMachine.mjs'
import { betaPack, boosterPacks, classicPack, equipmentPack, shopStock, weaponPack } from '../player/trading.mjs'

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
const allPacks = [...boosterPacks, ...activeHeroPacks].filter(p => releasedPack(p.id))
const packMarket = 'Toinen pelaaja voi myydä avaamattoman pakan markkinoilla.'
const weighted = 'Harvinaisuuslöytö muuttaa aseiden ja varusteiden painoja. Jo pakasta löydetty Unique poistuu pelaajan tulevista nostoista.'
const heroTiers = 'Hahmon nimi ja harvinaisuus arvotaan erikseen. Ilman harvinaisuuslöytöä luokkien osuudet ovat ' + tiers.map(t => t.label+' '+new Intl.NumberFormat('fi-FI').format(t.weight)+' %').join(', ') + '. Harvinaisuuslöytö parantaa korkeampien luokkien mahdollisuutta.'
const fmt = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })
const fields = [
  ['attack','Hyökkäys'], ['shield','Suoja'], ['vitality','HP'], ['speed','Nopeus'],
  ['critical','Kriittinen osuma',' %'], ['heal','Parannus'], ['doubleAttack','Tuplaisku',' %'],
  ['dodge','Väistö',' %'], ['lootLuck','Saalisonni',' %'], ['rarityFind','Harvinaisuuslöytö',' %'], ['shieldGrant','Aloituskilpi'],
]

function shopSource(id, rules) {
  const offer = shopStock(0, undefined, rules).offers.find(pack => pack.id === id)
  return offer ? 'Kaupassa ' + fmt.format(offer.priceCents / 100) + ' kultaa. Päiväkiintiö ' + offer.left + ' kpl.' : ''
}

function packInfo(pack, equip, arms, rules, heroThemes) {
  const gearGroup = (label, items) => ({ label, itemIds: items.map(item => item.id) })
  const heroGroup = (label, names) => ({ label, itemIds: names.map(heroId) })
  /** @type {WikiPack} */
  const info = { id: pack.id, label: pack.name, image: pack.portrait ?? null,
    description: '', acquisition: [shopSource(pack.id, rules),packMarket].filter(Boolean), rules: [], groups: [] }
  if (!packHasCards(pack.id, rules)) return { ...info, description: 'Pakka on poissa kierrosta.', acquisition: [] }
  if (pack.id === equipmentPack.id || pack.id === weaponPack.id) {
    const isWeapon = pack.id === weaponPack.id
    const n = isWeapon ? packCounts.weapons : packCounts.equipment
    const type = isWeapon ? 'asetta' : 'varustetta'
    info.description = 'Pakassa on ' + n + ' eri ' + type + '.'
    info.groups = [gearGroup('Arvotaan ' + n + ' eri ' + type, isWeapon ? arms : equip)]
    info.rules = [weighted]
    if (!isWeapon) info.acquisition.push('Uusi pelaaja saa yhden Equipment-pakan. Niitä voi voittaa myös raidin arkusta tai kasinon automaatista (' + slotChances.equipment + ' % kierroksista).')
    else info.acquisition.push('Asepakan voi voittaa kasinon automaatista (' + slotChances.weapons + ' % kierroksista).')
  } else if (pack.id === classicPack.id) {
    info.description = packCounts.classic + ' satunnaista korttia. Jokaisella nostolla arvotaan kortin tyyppi.'
    info.rules = ['Tavallinen kortti voi toistua. Hahmon nostossa arvotaan ensin yksi aktiivinen teema tasaväkisesti ja sitten yksi sen hahmoista. Usvavalassa hahmojen harvinaisuudet ovat kiinteät.', weighted, heroTiers]
    info.groups = [heroGroup('Hahmot · ' + fmt.format(100*classicHeroChance) + ' % nostosta', [...new Set(heroThemes.flatMap(p=>p.heroes))]),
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
    info.rules = pack.id===usvaPack.id
      ? [`${pack.heroes.length} eri hahmoa, joilla on kiinteä harvinaisuus. Halla on sarjan ainoa Unique.`,
        'Perusjakauma: ' + tiers.flatMap((t,i) => usvaDistribution[i] ? [`${t.label} ${fmt.format(usvaDistribution[i])} %`] : []).join(', ') + '. Harvinaisuuslöytö ja ylläpidon säädöt vaikuttavat nostoihin.',
        'Varusteista jo löydetty Unique poistuu pelaajan tulevista varustenostoista. Hahmon voi saada uudestaan.']
      : ['Jokainen tämän teeman nimi on yhtä todennäköinen.', heroTiers, weighted]
    info.acquisition.push('Uuden pelaajan hahmopakan voi avata Usvavala-pakkana. Kaupan ostokiintiö uusiutuu päivittäin.',
      'Teemapakan voi saada raidin arkusta tai kasinon automaatista (' + slotChances.hero + ' % kierroksista kaikille teemoille yhteensä). Kun chat-arvonta on käytössä, se korvaa katselutunnin automaattisen pakan.')
    if (pack.id === usvaPack.id) info.acquisition.push('Tuntilöytö: lähetyksen aikana valitulla kanavalla arvotaan yksi Usvavala-pakka tunnissa. Valitulla on 90 sekuntia kirjoittaa !claim. Jos pakka vapautuu, muut voivat osallistua kirjoittamalla !claim minuutin sisällä. Vain yksi osallistuminen per tili. Avaa varasto samalla Twitch- tai Kick-tilillä.')
  }
  return info
}

/** @returns {WikiItem} */
function gearInfo(item, rules) {
  const tier = itemTier(item.id), role = item.role
  const extra = catalogCardRule(item.id, rules).stats
  const stats = fields.map(([key,label,unit='']) => [label, unit, (item[key] ?? 0) + (extra?.[key === 'shieldGrant' ? 'startShield' : key] ?? 0)])
    .filter(([, , amount]) => amount).map(([label,unit,amount]) => label + ' ' + (amount > 0 ? '+' : '') + amount + unit)
  const perk = itemPerkText(item.id)
  stats.push(...perk.bonuses.map(text => 'Erikoisuus · '+text), ...perk.drawbacks.map(text => 'Käyttäjän haitta · '+text))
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
  const printed = fixedHero(name)
  if (printed) return { id:heroId(name), label:name, kind:'hero', slotLabel:printed.title, rarityLabel:tiers[printed.tier].label,
    image:heroPortraitFile(name), description:printed.lore, stats:[printed.affinity, ...(printed.ultimate?[printed.ultimate.summary]:[])],
    prerequisite:printed.ultimate?'Oma ultimate käytössä.':'Tällä kortilla ei ole ultimatea.', acquisition,packIds:[],packChances:{} }
  const stats = [heroUltimateOf(name).summary]
  for (const tier of [4, 5]) {
    const perk = rarityPerkText(heroRarityPerk(tier))
    stats.push(tiers[tier].label + ' · ' + [...perk.bonuses, ...perk.drawbacks].join(' · '))
  }
  if (name==='Kira') {
    const low=heroBonuses({...starterHero,name,tier:0}), high=heroBonuses({...starterHero,name,tier:tiers.length-1})
    stats.push('Saalisonni +'+low.lootLuck+'–'+high.lootLuck+' %', 'Harvinaisuuslöytö +'+low.rarityFind+'–'+high.rarityFind+' %')
  }
  return { id:heroId(name),label:name,kind:'hero',slotLabel:'Hahmo',rarityLabel:'Common–Unique',
    image, description:'Hahmon taipumukseen sopiva ase antaa roolibonuksen.',
    stats, prerequisite:'Hahmon oma ultimate avautuu Epic-luokassa.',
    acquisition,packIds:[],packChances:{} }
}

function heroPerDraw(names, name, tier, rarityFind, rules) {
  const rows = heroDrawRows(names, rarityFind, rules)
  const total = rows.reduce((sum, row) => sum + row.weight, 0)
  if (!total) return 0
  return rows.reduce((sum, row, index) => sum + ((tier === undefined || index === tier)
    ? row.alternatives.find(option => option.name === name)?.weight ?? 0 : 0), 0) / total
}

/** Probability of a named hero (or exact rarity) appearing at least once in a complete pack. */
export function heroPackChance(name, tier, packId, rules = getCatalogRules(), rarityFind = 0, unique = []) {
  if (!packHasCards(packId, rules)) return 0
  rules = forPack(rules, packId)
  if (packId === betaPack.id) return heroPerDraw(betaCardSet.heroes, name, tier, rarityFind, rules)
  if (packId === classicPack.id) {
    const themes = availableHeroPacks(rules)
    const hit = themes.reduce((sum, pack) => sum + heroPerDraw(pack.heroes, name, tier, rarityFind, rules), 0) / Math.max(1, themes.length)
    return classicPackProbability(heroCatalogId(name, tier), classicDrawPools(rules, unique), packCounts.classic, rarityFind, rules, hit)
  }
  const pack = activeHeroPacks.find(row => row.id === packId)
  return pack ? heroPerDraw(pack.heroes, name, tier, rarityFind, rules) : 0
}

/** Probabilities are per complete pack, for at least one copy of this exact item or named hero.
 * @param {{unique?: string[], rarityFind?:number, rules?:ReturnType<typeof getCatalogRules>}} options
 */
export function makePlayerWikiCatalog({unique=[],rarityFind=0,rules=getCatalogRules()}={}) {
  const equip = eligibleGear(collection, rules, unique), arms = eligibleGear(weaponCards, rules, unique)
  const items = [...allConsumables.map(item => gearInfo(item, rules)), ...heroNames.map(heroInfo)]
  const themes = availableHeroPacks(forPack(rules, classicPack.id))
  const classic = classicDrawPools(rules, unique)
  const packs = allPacks.map(pack => packInfo(pack,equip,arms,rules,themes))
  const byId = new Map(items.map(item=>[item.id,item]))
  for (const pack of packs) {
    const drawRules = forPack(rules, pack.id)
    for (const group of pack.groups) {
      const pool = group.itemIds.map(id=>({id}))
      for (const id of [...group.itemIds]) {
        const item = byId.get(id)
        const isClassic = pack.id === classicPack.id
        const category = item.kind
        let chance
        if (!packHasCards(pack.id, rules)) chance = 0
        else if (category==='hero') {
          chance = heroPackChance(item.label, undefined, pack.id, rules, rarityFind, unique)
        } else if (isClassic) {
          chance = classicPackProbability(id,classic,packCounts.classic,rarityFind,drawRules)
        } else {
          const count = pack.id===betaPack.id ? 1 : pack.id===weaponPack.id ? packCounts.weapons
            : pack.id===equipmentPack.id ? packCounts.equipment : packCounts.themedGear
          chance = packChance(id,pool,count,rarityFind,drawRules)
        }
        if (chance <= 0) continue
        item.packIds.push(pack.id)
        item.packChances[pack.id] = chance
      }
      group.itemIds = group.itemIds.filter(id => byId.get(id).packChances[pack.id] > 0)
    }
  }
  return { items,packs }
}

export const {items:wikiItems,packs:wikiPacks} = makePlayerWikiCatalog()