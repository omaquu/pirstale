import { income46, stockLimits46 } from './economy46.mjs';
import terms from './terms42.json' with {type:'json'};
import { lines, items } from './data.mjs';
import { plans } from './plant.mjs';
import { docket } from './ledger36.mjs';
import { remaining, cycleTime } from './depot.mjs';

const benefits = {
  dock: 'Kerää omien kaivosten malmi ja sirpaleet täältä.',
  smelt: 'Saat harkkoja muureihin ja rakennusten päivityksiin.',
  forge: 'Käytä voimakiteitä portin suojana ja torneihin.',
  grove: 'Kasvatat raaka-aineet keittiölle ja apteekille.',
  brew: 'Hoida juomilla sankaria tai kaivosväkeä.',
  cook: 'Ruoki linnaväki, jotta kaivostuotanto ei hidastu.',
  rune: 'Torju tasaisesti molempia merkkitulen uhkia.',
  flame: 'Pysäytä merkkitulen raskaat portinmurtajat.',
  frost: 'Suojaa portti merkkitulen vihollisparvilta.',
};
const plural = {ore:'malmia',ingots:'harkkoa',shards:'sirpaletta',crystal:'voimakidettä',herb:'yrttiä',gold:'kuparia',food:'evästä',potion:'juomaa'};
const goods = bag => Object.entries(bag).map(([k,n]) =>
  `${n} ${n===1 ? items[k].toLowerCase() : plural[k]}`).join(' + ');

// Derive the first batch and requirements from the same rules as the server.
export function building45(g,key,plot){
  const next=docket(g,key,plot).next;
  const line=lines[key];
  let recipe=next.effect;
  if(key==='dock') recipe='Enintään '+next.effect;
  else if(line){
    const inputs=goods(line[2]);
    recipe=(inputs ? inputs+' → ' : '') + goods(line[3]) + ` / ${cycleTime(g,line[1])}`;
  }
  const benefit=g.strategy46 && key==='smelt'
    ? 'Harkoista valmistat voimakiteitä ja Kallio-riimun.'
    : benefits[key];
  return {name:plans[key][0],recipe,benefit,price:goods(next.cost)||'Maksuton',
    duration:remaining(next.ms),reason:next.reason};
}
// Overlay the campaign guide without modifying the shared 0.45 recipes.
export function resourceInfo46(g,key,old){
  if(!g.strategy46)return old;
  const income=income46(g);
  const wage=key==='crystal'?'6 h':'h';
  const town=g.owners[g.home]==='player'
    ? `Kotikeskus +${income[key]} / ${wage}.`
    : 'Valtaa kotikeskus takaisin saadaksesi perustuoton.';
  const info={...old};
  if(income[key]) info.market+=` · Automaattituoton raja ${stockLimits46[key]}`;
  const production={ore:'smelt',ingots:'forge',shards:'forge',crystal:'forge',herb:'brew',potion:'brew',food:'cook'}[key];
  if(production)info.recipe={...old.recipe,title:`${plans[production][0]} · T1 · ${cycleTime(g,lines[production][1])} / erä`};
  switch(key){
    case 'gold':
      info.source=`${town} Myy tavaraa torilla tai torju aaltoja portilla.`;
      info.use=`Rakenna, värvää ja korota joukkoja. Lisälinna maksaa ${terms.rentPerDay} kuparia / vrk. Rästi hidastaa kaivoksia ${terms.shortfall} %.`;
      break;
    case 'ore':
      info.source=`${town} Rautakaivos: 2 / 10 min. Kerää kuorma Kuormapihalta.`;
      info.use='Rakenna ja päivitä työpajoja, muureja ja linnoja. Sulatto käyttää malmia harkkoihin.';
      break;
    case 'crystal':
      info.source=`${town} Kerää Kidepajan erät. Kideluolasta saat suoraan 1 / h.`;
      info.use='Nosta kaupungin ja värväyssiipien tasoja, rakenna torneja tai käytä kiteitä portin puolustukseen ja riimuihin.';
      break;
    case 'food':
      info.source=`${town} Kerää Keittiön eväät. Yhteen evääseen tarvitaan ${lines.cook[2].herb} yrttiä.`;
      info.use=`Käytä rakentamiseen ja värväykseen. Linnaväki syö yhden evään linnaa kohti ${terms.mealHours} tunnin välein.`;
      break;
    case 'ingots':info.use='Kidepaja tarvitsee harkkoja voimakiteisiin ja Kallio-riimuun. Harkkoja kuluu myös linnan suojaan.';break;
    case 'shards':info.source='Kidelouhos: 2 sirpaletta / 10 min. Kerää kuorma Kuormapihalta.';break;
    case 'herb':info.source=`Yrttitarha: ${lines.grove[3].herb} yrttiä / ${cycleTime(g,lines.grove[1])} tasolla 1.`;break;
  }
  return info;
}