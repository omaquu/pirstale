import { lines, items } from './data.mjs';
import { plans } from './plant.mjs';
import { docket } from './ledger36.mjs';
import { remaining } from './depot.mjs';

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
const plural = {ore:'malmia',ingots:'harkkoa',shards:'sirpaletta',crystal:'voimakidettä',herb:'yrttiä',gold:'kuparia'};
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
    recipe=(inputs ? inputs+' → ' : '') + goods(line[3]) + ` / ${5*line[1]} s`;
  }
  return {name:plans[key][0],recipe,benefit:benefits[key],price:goods(next.cost)||'Maksuton',
    duration:remaining(next.ms),reason:next.reason};
}
