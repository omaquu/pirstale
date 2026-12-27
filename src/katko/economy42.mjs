import rules from './terms42.json' with {type:'json'};
import {rng} from './rules.mjs';
import {campaignCards} from './force35.mjs';
import {check,pay} from './idle.mjs';
import {remaining} from './depot.mjs';
export const HOUR=3600000, DAY=24*HOUR, terms=rules;
export const packKey42=kind=>kind==='Beast'?'packs':'soldierPacks';
export function startTerms42(g,now,number=1){
 g.soldierPacks=g.demoOffset!=null?3:1;
 g.terms42={number,ends:null,started:now,charged:now,fraction:0,unpaid:0,paid:0,chest:now+rules.chestHours*HOUR,shop:0,forge:0,dropSeed:(g.packSeed^0xd83fab1)>>>0};
}
export function nextRent42(g,castles){
 const rate=(castles-1)*rules.rentPerDay;
 return rate>0 ? g.terms42.charged+Math.ceil((DAY-g.terms42.fraction)/rate) : Infinity;
}
// Integrate castle-time, not a balance sampled once on login. A lost castle
// stops accruing immediately. Unpaid upkeep is settled from future copper only.
export function charge42(g,now,castles){
 const a=g.terms42, elapsed=Math.max(0,now-a.charged);
 const total=a.fraction+elapsed*Math.max(0,castles-1)*rules.rentPerDay;
 check(Number.isSafeInteger(total));
 a.charged+=elapsed;a.fraction=total%DAY;
 const due=a.unpaid+Math.floor(total/DAY),paid=Math.min(due,g.stock.gold);
 if(paid)pay(g,{gold:paid});a.unpaid=due-paid;a.paid+=paid;
}
export function limit42(g,to){
 // Strategy tiers already require the full elapsed construction time.
 if(g.strategy46||!g.terms42||g.demoOffset!=null)return '';
 const left=g.terms42.started+rules.tierHours[to]*HOUR-g.last;
 return left>0?'T'+to+' avautuu: '+remaining(left):'';
}
function roll(g){const a=g.terms42;const p=rng(a.dropSeed)();a.dropSeed=p*2**32;return p}
export const kind42=g=>roll(g)<rules.beastShare?'Beast':'Soldier';
function grant(g){const kind=kind42(g);g[packKey42(kind)]++;return kind}
export function bonus42(g){
 check(g.last>=g.terms42.chest,'Arkku ei ole vielä valmis.');
 g.terms42.chest=g.last+rules.chestHours*HOUR;
 return 'Linnan arkku · +1 '+grant(g)+'-pakka';
}
// Classify only the pack granted by this encounter.
export function finishDrop42(g,previous,wasResolved,cmd,out){
 const summary=g.battle?.summary38;
 const victory=!wasResolved&&summary?.awarded&&!g.battle.practice;
 const earned=g.packs-previous;
 if(!victory && !(cmd.k==='travel'&&earned>0))return;
 let got=[];
 if(earned>0){g.packs-=earned;for(let i=0;i<earned;i++)got.push(grant(g))}
 else if(victory && roll(g)<rules.battleChance)got.push(grant(g));
 if(!got.length)return;
 const label=got.join(' + ')+'-pakka';
 if(victory){summary.pack42=label;summary.packs=got.length;summary.message=summary.message.replace('+1 pakka','+1 '+label)+(earned>0?'':' · +1 '+label)}
 else if(typeof out.reply==='string')out.reply=out.reply.replace('petopakan',label.replace('-pakka','-pakan'));
}
export function pool42(g,kind){
 return campaignCards.filter(c=>c.kind===kind).map(c=>({id:c.id,w:c.tier==='Unique'&&g.bag[c.id]>=2?0:kind==='Beast'?c.w:rules.soldierWeights[c.tier]}));
}
export function draw42(g,kind){
 check(rules.packKinds.includes(kind)&&!g.battle&&g[packKey42(kind)]>0,'Pakka puuttuu.');
 const random=rng(g.packSeed),picks=[];
 for(let i=0;i<rules.pulls;i++){
  const pool=pool42(g,kind);let n=random()*pool.reduce((a,x)=>a+x.w,0);
  const choice=pool.find(x=>(n-=x.w)<0);check(choice,'Korttisarja ei ole käytettävissä.');
  g.bag[choice.id]=(g.bag[choice.id]??0)+1;picks.push(choice.id);
 }
 g[packKey42(kind)]--;g.packSeed=random()*2**32;return picks;
}