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
import {terms,DAY,startTerms42,draw42,bonus42,limit42,charge42,finishDrop42} from './economy42.mjs';
export function register42(){registerHeroes42();registerSoldiers42(recruits)}
export function join42(g,now,number=1,ends){
 register42();embark40(g);init42(g);g.supply42=provision42();startTerms42(g,now,number,ends);
 for(const c of campaignCards){g.bag[c.id]??=0;g.ready[c.id]??=0}
 return g.demoOffset==null?newPath43(g):g;
}
export function create42(now,seed){register42();return join42(campaign(now,seed),now)}
export function create43(now,seed){return begin43(create42(now,seed))}
// Only the authoritative host creates the next season. No client command can
// change its deadline or submit a balance. Lost kingdoms retain that same deadline.
function renew(g,now,expired){
 const prev=g.terms42,period=terms.days*DAY;
 const steps=expired?1+Math.floor((now-prev.ends)/period):0;
 let seed=Math.floor(Math.random()*2**32);
 if(seed===(g.seed>>>0))seed=(seed+1)>>>0;
 const next=campaign(now,seed);
 if(g.demoOffset!=null)next.demoOffset=g.demoOffset;
 join42(next,now,prev.number+steps,prev.ends+steps*period);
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
  next.terms42=prev;next.chronicle=g.chronicle;next.supply42={...g.supply42,careUntil:Math.max(0,g.supply42.careUntil-g.tick)};
 }
 next.rev=g.rev+1;next.processed=expired?[]:g.processed;
 next.notice=expired?'Uusi kausi · sankarit ja kortit säilyivät.':'Uusi valtakunta · kokoelma säilyi.';
 for(const key of Object.keys(g))delete g[key];Object.assign(g,next);
 return {g,elapsed:0,reply:next.notice,reset42:true};
}
const extra=new Set(['open42','guard42','scout42','supply42','ward43','fort43','meal42','care42']);
// Caller owns a SQLite BEGIN IMMEDIATE or IndexedDB readwrite transaction.
// A rejected command must abort it, including any elapsed-time settlement.
export function dispatch42(g,cmd,time,exchange){
 // Stage elapsed training together with the order, also for the local demo.
 // A bad destination must not commit a tick, consume the id or advance rev.
 if(g.realm42 && ['transfer43','formation40','army'].includes(cmd.k)){
  const next=structuredClone(g), result=dispatch(next,cmd,time,exchange);
  if(result.reset42)for(const key of Object.keys(g))delete g[key];
  Object.assign(g,next);
  return {...result,g};
 }
 return dispatch(g,cmd,time,exchange);
}
function dispatch(g,cmd,time,exchange){
 if(!g.realm42)return processTurn(g,cmd,time,exchange);
 register42();
 const {k,a,b,id}=cmd,now=Math.max(g.last,time+(g.demoOffset??0));
 check(Number.isSafeInteger(now));
 if(now>=g.terms42.ends)return renew(g,now,true);
 if(k!=='sync'){
  check(cmd.rev===g.rev,'Tilanne muuttui. Päivitä näkymä.');
  check(id==null||(typeof id==='string'&&id.length>0&&id.length<=128&&!g.processed.includes(id)),'Tilaus on jo kirjattu.');
  check(!g.lost||k==='restart','Aloita uusi valtakunta.');
 }
 const count=seats42(g).length;
 g.supply42??=provision42();
 if(k==='restart'){check(g.lost&&!g.battle);return renew(g,now,false)}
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
  if(k==='open42'||k==='open')out.reply={picks:draw42(g,k==='open'?'Beast':a)};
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
 const priorPacks=before+g.soldierPacks;
 finishDrop42(g,before,wasResolved,cmd,result);
 if(g.chronicle?.path===43&&g.packs+g.soldierPacks>priorPacks)g.chronicle.done.pack=true;
 charge42(g,g.last,count);
 g.supply42.missing=Math.min(g.supply42.missing,g.posts42.length);
 return result;
}