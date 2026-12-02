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
