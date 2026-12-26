import additions from './heroes42.json' with {type:'json'};
import {leaders,assembleCard} from './pirstale.mjs';
import {perks} from './data.mjs';
import {campaignCards} from './force35.mjs';
import {prints43} from './usva43.mjs';

const attacks=rows=>rows.map(([name,color,ops,text])=>({name,color,ops,...(text?{text}:{})}));
// Capture only the base designs, before an account can replace the active list.
// Never copy an instance, a sample draft or its derived stats into a hosted kit.
const kits=new Map(leaders.map(({id,name,moves,draft})=>[name,
  {id,name,moves:structuredClone(moves),affinity:draft.hero.affinity}]));
for(const {id,name,affinity,attack,support,perk} of [...additions,...prints43]){
  kits.set(name,{id,name,affinity,moves:attacks(attack),support});
  perks[id]=structuredClone(typeof perk==='string'?perks[perk]:perk);
}
export function commanderKit43(name){
  const kit=kits.get(name);
  return kit && structuredClone(kit);
}

// Registration is explicit: the historical rule/test entry points retain their own catalogue.
export function registerHeroes42(){
 if(!leaders.length || leaders.some(row=>!row || row.instance || row.id==='vacant'))return;
 for(const row of additions){
  if(leaders.some(c=>c.id===row.id))continue;
  const {attack,gear,weapon,fx,perk,support,...hero}=row;
  const draft={...structuredClone(leaders[0].draft),weapon,hero:{...hero,tier:0,prefix:-1,suffix:-1,skill:'',packId:'usvavala'}};
  const moves=attacks(attack);
  const card=assembleCard(draft);
  leaders.push({id:hero.id,name:hero.name,draft,weapon,gear,stats:card.stats,moves,fx,support});
 }
}
export function registerSoldiers42(rows){
 for(const c of rows){
  if(campaignCards[c.id]?.name===c.name)continue;
  if(c.id!==campaignCards.length||c.kind!=='Soldier'||!c.ops?.length)throw Error('Virheellinen kaarti: '+c.name);
  campaignCards.push(c);
 }
}
