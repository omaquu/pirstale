export const tiers = [
  { id:'common', label:'Common', color:'#b2bdc7', weight:48 },
  { id:'uncommon', label:'Uncommon', color:'#8bc595', weight:28 },
  { id:'rare', label:'Rare', color:'#88bfff', weight:15 },
  { id:'epic', label:'Epic', color:'#c693f3', weight:7 },
  { id:'legendary', label:'Legendary', color:'#f0be65', weight:1.75 },
  { id:'unique', label:'Unique', color:'#80f2df', weight:.25 },
]
export const prefixes = [
  {name:'Terävä',stat:'attack'}, {name:'Vankkumaton',stat:'shield'}, {name:'Elinvoimainen',stat:'vitality'}
]
export const suffixes = [
  {name:'Aamunkajon suojatti',stat:'heal'}, {name:'Kuutornin kasvatti',stat:'critical'}, {name:'Usvan kulkija',stat:'speed'}
]
export const skills = { nova:'Tähtinova', aura:'Aamukehä' }
export const heroUltimates = {
  Lilith: {
    name: 'Varjopimennys',
    kind: 'attack',
    effect: 'shadow/eclipse',
    palette: 'neon',
    secondaryEffect: 'explosions/plasma-explosion',
    secondaryPalette: 'arcane',
    size: 'large',
    damageMult: 2.35,
    summary: 'Varjopimennys (2.35× hyökkäys)',
  },
  Nyx: {
    name: 'Tähtisade',
    kind: 'attack',
    effect: 'arcane/star-fall',
    palette: 'arcane',
    secondaryEffect: 'holy/holy-pillar',
    secondaryPalette: 'arcane',
    size: 'large',
    damageMult: 2.25,
    summary: 'Tähtisade (2.25× hyökkäys)',
  },
  Vesper: {
    name: 'Ikirouta',
    kind: 'attack',
    effect: 'ice/blizzard-vortex',
    palette: 'ice',
    secondaryEffect: 'ice/frost-nova',
    secondaryPalette: 'ice',
    secondaryGround: true,
    size: 'large',
    damageMult: 2.25,
    summary: 'Ikirouta (2.25× jääisku)',
  },
  Lyra: {
    name: 'Taisteluhuuto',
    kind: 'buff',
    effect: 'lightning/charge-up',
    palette: 'gold',
    secondaryEffect: 'holy/sunburst',
    secondaryPalette: 'gold',
    secondaryGround: true,
    size: 'large',
    buffAttack: 8,
    buffCrit: 20,
    buffText: 'TAISTELUHUUTO · +8 HYÖKK. +20% KRIT.',
    summary: 'Tiimibuffi (+8 hyökkäys & +20% kritti)',
  },
  Selene: {
    name: 'Kuukilpi',
    kind: 'buff',
    effect: 'holy/divine-shield',
    palette: 'holy',
    secondaryEffect: 'holy/blessing',
    secondaryPalette: 'ice',
    secondaryGround: true,
    size: 'large',
    buffShield: 8,
    cleanse: true,
    buffText: 'KUUKILPI · +8 SUOJA & PUHDISTUS',
    summary: 'Tiimibuffi (+8 suoja & poistaa jää/seitin)',
  },
  Iris: {
    name: 'Taivaan Salama',
    kind: 'attack',
    effect: 'lightning/lightning-strike',
    palette: 'volt',
    secondaryEffect: 'lightning/storm-cloud',
    secondaryPalette: 'electric',
    size: 'large',
    damageMult: 2.35,
    summary: 'Taivaan Salama (2.35× salamaisku)',
  },
  Astra: {
    name: 'Aamunkajon Siunaus',
    kind: 'heal_buff',
    effect: 'holy/heal-aoe',
    palette: 'holy',
    secondaryEffect: 'holy/holy-pillar',
    secondaryPalette: 'holy',
    groundPlane: true,
    size: 'large',
    healAll: 18,
    buffAttack: 5,
    buffText: 'AAMUNKAJON SIUNAUS · +18 HP & +5 HYÖKK.',
    summary: 'Tiimiparannus (+18 HP & +5 hyökkäys)',
  },
  Mira: {
    name: 'Tulimeteori',
    kind: 'attack',
    effect: 'fire/meteor',
    palette: 'fire',
    secondaryEffect: 'explosions/firework-burst',
    secondaryPalette: 'fire',
    size: 'large',
    damageMult: 2.4,
    summary: 'Tulimeteori (2.4× tuli-isku)',
  },
}
export function heroUltimateOf(name) {
  return heroUltimates[name] ?? heroUltimates.Nyx
}
export const starterHero = {id:'starter',name:'Nyx',tier:0,prefix:-1,suffix:-1,skill:''}
export const lilithHero = {id:'lilith',name:'Lilith',tier:3,prefix:0,suffix:1,skill:''}
export function drawHero(id, random=Math.random) {
  let n=random()*100
  const tier=Math.max(0,tiers.findIndex(row=>(n-=row.weight)<0))
  const pick=list=>Math.floor(random()*list.length)
  const names=['Lilith','Vesper','Lyra','Selene','Iris','Astra','Mira']
  return {id,name:names[pick(names)],tier,
    prefix:pick(prefixes),suffix:tier>0?pick(suffixes):-1,skill:tier>=4?(random()<.5?'nova':'aura'):''}
}
export function heroBonuses(hero=starterHero){
  const mods={attack:0,shield:0,vitality:0,heal:0,critical:0,speed:0}
  const magnitude=hero.tier+1
  if(prefixes[hero.prefix])mods[prefixes[hero.prefix].stat]+=magnitude
  if(suffixes[hero.suffix])mods[suffixes[hero.suffix].stat]+=magnitude
  if(hero.skill==='aura')mods.shield+=4+hero.tier
  return mods
}
export function heroTraits(hero=starterHero){
  const m=hero.tier+1
  const labels={attack:'hyökkäys',shield:'suoja',vitality:'HP',heal:'parannus',critical:'kriittinen %',speed:'nopeus'}
  const mods=[prefixes[hero.prefix],suffixes[hero.suffix]].filter(Boolean).map(p=>p.name+' +'+m+' '+labels[p.stat])
  if(hero.skill==='nova')mods.push('Tähtinova · joka kolmas isku +'+(12+hero.tier*2)+' vahinkoa')
  if(hero.skill==='aura')mods.push('Aamukehä · jatkuva suoja +'+(4+hero.tier))
  return mods
}
