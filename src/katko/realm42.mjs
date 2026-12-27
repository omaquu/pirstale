import {guard51} from './revival51.mjs';
import {remember47} from './daily47.mjs';
import {commands46,enable46,restore46,execute46} from './strategy46.mjs';
export {enable46};
import {initWeekly46} from './weekly46.mjs';
import {surrender44,checkChest44,chestDelay44} from './surrender44.mjs';
import {begin43} from './recruit43.mjs';
import {district43,settleDistricts43} from './province43.mjs';
import {provision42,provisionOrder42} from './supply42.mjs';
import {campaign,embark40,processTurn} from './turn.mjs';
import {playDemo} from './demo.mjs';
import {init42,assign42,seats42,restartRoster42} from './roster42.mjs';
import {registerHeroes42,registerSoldiers42} from './catalog42.mjs';
import recruits from './soldier42.json' with {type:'json'};
import {campaignCards} from './force35.mjs';
import {check} from './idle.mjs';
import {lvl} from './plant.mjs';
import {register40,newPath43} from './chronicle40.mjs';
import {startTerms42,draw42,bonus42,limit42,charge42,finishDrop42} from './economy42.mjs';
export function register42(){registerHeroes42();registerSoldiers42(recruits)}
export function join42(g,now,number=1){
 register42();embark40(g);init42(g);g.supply42=provision42();startTerms42(g,now,number);
 for(const c of campaignCards){g.bag[c.id]??=0;g.ready[c.id]??=0}
 return g.demoOffset==null?newPath43(g):g;
}
export function create42(now,seed){register42();return join42(campaign(now,seed),now)}
export function create46(now,seed){return enable46(create43(now,seed),now,true)}
export function create43(now,seed){return begin43(create42(now,seed))}
// Host-only transition: never reachable from a player's order or clock.
export function nextSeason43(g,now,number){
 check(Number.isSafeInteger(number)&&number>g.terms42.number&&now>=g.last);
 return renew(g,now,number);
}
function renew(g,now,number){
 const prev=g.terms42,expired=number>prev.number;
 let seed=Math.floor(Math.random()*2**32);
 if(seed===(g.seed>>>0))seed=(seed+1)>>>0;
 const next=campaign(now,seed);
 if(g.demoOffset!=null)next.demoOffset=g.demoOffset;
 join42(next,now,number);
 next.bag=g.bag.slice();next.packs=g.packs;next.soldierPacks=g.soldierPacks;
 next.packSeed=g.packSeed;next.terms42.dropSeed=prev.dropSeed;
 next.ready=next.ready.map((n,i)=>Math.min(n,Math.max(0,next.bag[i]-1)));
 if(!expired)restartRoster42(g,next);
 if(g.recruit43){
  if(expired)begin43(next,true);
  else next.recruit43=true;
 }
 if(g.heroIds42)next.heroIds42=g.heroIds42.slice();
 if(!expired){
  next.terms42={...prev};
  const delay=chestDelay44(g,now);
  if(delay)next.terms42.mapPackAfter44=now+delay;
  next.chronicle=g.chronicle;next.supply42={...g.supply42,careUntil:Math.max(0,g.supply42.careUntil-g.tick)};
 }
 if(g.strategy46){
  if(!expired){
   delete next.strategy46;
   next.ready.fill(0);next.drills=[];
   for(const h of [next,...next.posts42,...next.wings]){h.army=[];h.troops42={};h.runes={}}
   next.chronicle={next:0,done:{},path:43,deployed:{}};
  }
  restore46(next,g.strategy46,now,expired);
 }
 next.rev=g.rev+1;next.processed=expired?[]:g.processed;
 next.notice=expired?'Uusi kausi · sankarit ja kortit säilyivät.':'Uusi valtakunta · kokoelma säilyi.';
 for(const key of Object.keys(g))delete g[key];Object.assign(g,next);
 return {g,elapsed:0,reply:next.notice,reset42:true};
}
const extra=new Set(['open42','guard42','scout42','swap43','supply42','ward43','fort43','meal42','care42']);
// Caller owns a SQLite BEGIN IMMEDIATE or IndexedDB readwrite transaction.
// A rejected command must abort it, including any elapsed-time settlement.
export function dispatch42(g,cmd,time,exchange){
 // Stage elapsed training together with the order, also for the local demo.
 // A bad destination must not commit a tick, consume the id or advance rev.
 if(g.realm42 && (commands46.has(cmd.k)||['transfer43','formation40','army','swap43','people'].includes(cmd.k)||g.strategy46&&['endday','dawn47','day','campday','rest','resetWorld44','restart'].includes(cmd.k))){
  const next=structuredClone(g), result=dispatch(next,cmd,time,exchange);
  remember47(next);
  if(result.reset42)for(const key of Object.keys(g))delete g[key];
  Object.assign(g,next);
  return {...result,g};
 }
 const out=dispatch(g,cmd,time,exchange);
 remember47(g);
 return out;
}
function dispatch(g,cmd,time,exchange){
 if(!g.realm42)return processTurn(g,cmd,time,exchange);
 register42();
 const {k,a,b,id}=cmd,now=Math.max(g.last,time+(g.demoOffset??0));
 check(Number.isSafeInteger(now));
 if(g.strategy46)check(!['endday','dawn47'].includes(k),'Retkipäivä vaihtuu automaattisesti.');
 g.terms42.ends=null; // Retire deadlines from older saves without losing progress.
 if(k!=='sync'){
  check(cmd.rev===g.rev,'Tilanne muuttui. Päivitä näkymä.');
  check(id==null||(typeof id==='string'&&id.length>0&&id.length<=128&&!g.processed.includes(id)),'Tilaus on jo kirjattu.');
  check(!g.lost||k==='restart','Aloita uusi valtakunta.');
 }
 const count=seats42(g).length;
 g.supply42??=provision42();
 if(k==='travel')checkChest44(g,a,now);
 if(k==='resetWorld44'){
  if(g.strategy46)guard51(g,k,a,b);
  const prior=g.strategy46;
  const res=surrender44(g,cmd,now,create43);
  restore46(g,prior,now,false);
  return res;
 }
 if(g.strategy46){
  check(k!=='recruit','Käytä kaupungin Värvää-kirjaa.');
  if(k==='people')check(!g.strategy46.founded && !g.battle,'Kansa on jo valittu tälle kaudelle.');
 }
 if(commands46.has(k)){
  check(g.strategy46&&!g.battle,'Päätä taistelu ennen värväystä.');
  const out=processTurn(g,{k:'sync'},now);
  settleDistricts43(g);charge42(g,now,count);
  guard51(g,k,a,b);
  out.reply=execute46(g,k,a,b);
  register40(g,k,g.at,g.army.join(','));
  if(id!=null)g.processed.push(id);
  g.rev++;return out;
 }
 if(k==='restart'){check(g.lost&&!g.battle);return renew(g,now,g.terms42.number)}
 if(k==='upgrade'){
  // A deadline can pass between the last client snapshot and this order.
  // Resolve the previous site first and check the actual destination tier.
  processTurn(g,{k:'sync'},now);
  const reason=limit42(g,lvl(g,a)+1);check(!reason,reason);
 }
 check(k!=='buyPack42','Korttipakat myydään Mirellalla tilikullalla.');
 if(extra.has(k)||k==='open'){
  check(!g.battle);const out=processTurn(g,{k:'sync'},now);
  settleDistricts43(g);
  if(g.strategy46)guard51(g,k,a,b);
  if(k==='open42'||k==='open')out.reply={picks:draw42(g,k==='open'?'Beast':a)};
  else if(k==='swap43'){
   const post=g.posts42.find(p=>p.id===a);
   check(post && post.scout===g.leader && post.guard!=null && post.guard!==g.leader && b==null,'Valitse oman linnan partio.');
   // assign42 enforces gate, pending defence, ownership and AP. The two
   // detachments follow their respective leaders, including attached runes.
   assign42(g,a,'guard',post.scout);
   for(const key of ['army','troops42','runes'])[post[key],g[key]]=[g[key],post[key]];
   [post.slots45,post.scoutSlots45]=[post.scoutSlots45,post.slots45];
   if(g.strategy46)[post.guardRanks46,post.scoutRanks46]=[post.scoutRanks46,post.guardRanks46];
   out.reply='Sankarit ja joukot vaihtoivat paikkoja.';
  }
  else if(k==='meal42'||k==='care42')out.reply=provisionOrder42(g,k);
  else if(k==='supply42')out.reply=bonus42(g);
  else if(k==='ward43'||k==='fort43')out.reply=district43(g,k,a,b);
  else {check(typeof a==='string'&&Number.isSafeInteger(b));out.reply=assign42(g,a,k==='guard42'?'guard':'scout',b)}
  register40(g,k==='open'?'open42':k,g.at,g.army.join(','));
  if(id!=null)g.processed.push(id);g.rev++;return out;
 }
 const before=g.packs,wasResolved=!!g.battle?.summary38;
 const result=g.demoOffset!=null?playDemo(g,cmd,time):processTurn(g,cmd,now,exchange);
 settleDistricts43(g);
 if(k==='defend' && g.battle?.gateWave44)g.terms42.gateWaves=(g.terms42.gateWaves??0)+1;
 if(k==='people'&&g.strategy46) {g.strategy46.people=g.people;initWeekly46(g,now)}
 const priorPacks=before+g.soldierPacks;
 if(k==='travel' && g.packs>before)g.terms42.lastMapPack44=now;
 finishDrop42(g,before,wasResolved,cmd,result);
 if(g.chronicle?.path===43&&g.packs+g.soldierPacks>priorPacks)g.chronicle.done.pack=true;
 charge42(g,g.last,count);
 g.supply42.missing=Math.min(g.supply42.missing,g.posts42.length);
 return result;
}