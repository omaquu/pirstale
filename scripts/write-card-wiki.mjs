// Run from the project directory after editing card drops or equipment.
import { writeFile } from 'node:fs/promises'
import { allConsumables, expeditionCollection, collection, weaponCards, itemTier, partyAuraLabel } from '../src/cards/equipment.mjs'
import { packChance , classicChance, classicHeroChance, classicWeaponChance } from '../src/cards/cardDropOdds.mjs'

const slots = { clothing: 'Asut', ears: 'Päähineet ja korvat', glasses: 'Lasit', tail: 'Hännät', wings: 'Siivet', weapon: 'Aseet' }
const statNames = { attack:'Hyökkäys', shield:'Suoja', vitality:'HP', speed:'Nopeus', dodge:'Väistö', critical:'Kriittinen', heal:'Parannus', shieldGrant:'Aloituskilpi', doubleAttack:'Kaksoisisku', lootLuck:'Saalisonni', rarityFind:'Harvinaisuuslöytö' }
const percentageStats = new Set(['dodge','critical','doubleAttack','lootLuck','rarityFind'])
const elements = {gold:'Kulta',ice:'Jää',shadow:'Varjo',lightning:'Salama',fire:'Tuli',water:'Vesi',poison:'Myrkky'}
const formatChance = value => new Intl.NumberFormat('fi-FI', { style:'percent', minimumFractionDigits:2, maximumFractionDigits:2 }).format(value)
const ranks = ['common','uncommon','rare','epic','legendary','unique']
const lines = [
  '# Varustekortit ja pudotusmahdollisuudet',
  '',
  'Kokoelmassa on ' + expeditionCollection.length + ' korttia. Hattu ja korvat käyttävät samaa varustepaikkaa. Pakan voi saada esimerkiksi raidipalkintona. Alla olevat prosentit kertovat, millä todennäköisyydellä **avattu pakka** sisältää halutun kortin.',
  '',
  'Varusteet arvotaan Equipment-pakasta, aseet Arsenal-pakasta. Kolme nostoa tehdään ilman palautusta. Teemapakassa on hahmo ja kaksi varustetta. Classic-pakan jokaisessa neljässä nostossa on 76 % mahdollisuus varusteeseen, 18 % aseeseen ja 6 % hahmoon. Classicissa tavallinen kortti voi toistua. Tämän kokoelman korttien mahdollisuus Beta-pakasta on 0 %.',
  '',
  'Prosentit on laskettu hahmolle, jonka harvinaisuuslöytö on 0 ja joka ei ole vielä saanut yhtään Unique-korttia. Ensimmäisen noston luku on kortin paino jaettuna kaikkien arvottavien korttien yhteispainolla. Koko pakan luku on todennäköisyys saada kortti vähintään kerran. Harvinaisuuslöytö muuttaa painoja. Jo saadun Unique-kortin mahdollisuus on 0 %, ja muiden korttien osuudet kasvavat.',
  '',
  'Yöbrokadin saalismäärä ja Aamunkudoksen suoja vaikuttavat raidin osallistujiin. Useampi saman asun kantaja antaa saman auran kerran. Yöbrokadin määräbonus vaikuttaa saaliiseen ennen pakkojen avaamista.',
]
for (const [slot, name] of Object.entries(slots)) {
  lines.push('', '## ' + name, '', '| Kortti | Harvinaisuus | Elementti | Vaikutus | 1. nosto | Equipment / Arsenal (3 nostoa) | Teemapakka (2 varustetta) | Classic (4 nostoa) |', '| --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const card of expeditionCollection.filter(item=>item.slot===slot).sort((a,b)=>ranks.indexOf(a.tier)-ranks.indexOf(b.tier))) {
    const pool = slot === 'weapon' ? weaponCards : collection
    const tier = itemTier(card.id)
    const stats = Object.entries(statNames).filter(([stat]) => card[stat]).map(([stat, label]) => {
      const n = card[stat]
      return label + ' ' + (n>0?'+':'') + n + (percentageStats.has(stat)?' %':'')
    })
    if (card.role) stats.unshift(card.role)
    const aura=partyAuraLabel(card.id)
    if (aura) stats.push('**'+aura+'**')
    const odds = [packChance(card.id,pool,1), packChance(card.id,pool,3), slot==='weapon'?0:packChance(card.id,pool,2), classicChance(card.id,pool,4,0,slot==='weapon'?classicWeaponChance:1-classicHeroChance-classicWeaponChance)]
    lines.push('| **'+card.label+'** | '+tier.label+' | '+elements[card.element]+' | '+stats.join(', ')+' | '+odds.map(formatChance).join(' | ')+' |')
  }
}
await writeFile(new URL('../docs/game-wiki/varustekortit.md', import.meta.url), lines.join('\n')+'\n')
