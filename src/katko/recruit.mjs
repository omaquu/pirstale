import {campaignCards as cards,beasts,enableSoldiers,rankedStat46} from './force35.mjs';
import {changeRank46} from './rank46.mjs';
import {reserve42,force42,reinforce42,clearFallen42} from './roster42.mjs';
import minutes from './drill.json' with {type:'json'};
import {built} from './plant.mjs';
import {checkIdle43} from './recruit43.mjs';

export const armyLimit=7;

// Stack counts live in ready[type], never in the number of copies of an ID.
// Keep the first slot even if it is waiting for replacements after a defeat.
export function normalizeArmy(g){
  const ids=[...new Set(g.army)].filter(i=>Number.isInteger(i)&&cards[i]).slice(0,armyLimit);
  if(ids.length!==g.army.length)g.army=ids;
}

// bag is ownership. 'ready' includes deployed units; never add a second copy for a leader.
export function initRoster(g){
  if(g.campaign)enableSoldiers();
  normalizeArmy(g);
  if(g.terms42 && g.posts42)for(const h of [g,...g.posts42,...g.wings])clearFallen42(h);
  g.ready ??= g.realm42 ? cards.map(()=>0) : g.bag.slice(0,beasts.length);
  if(g.campaign)for(let i=beasts.length;i<cards.length;i++)g.ready[i]??=0;
  g.drills ??= [];
  // Called before the first offline tick, including after a saved defeat.
  checkIdle43(g);
}
export const duration=i=>(cards[i].tier==='Uncommon'?60:minutes[cards[i].tier])*60000;
// Only extras can become troops. The album copy is not a recruit, even after a wipe.
const capacity=(g,i)=>Math.max(0,(g.bag[i]??0)-(g.realm42?1:0));
export const trained=(g,i)=>g.strategy46 ? (g.bag[i]>0?g.ready?.[i]??0:0) : Math.min(capacity(g,i),g.ready?.[i]??(!g.realm42 && i<beasts.length?capacity(g,i):0));
export function fieldSize(g,i){
  const n=Math.min(cards[i].cap,trained(g,i));
  if(g.recruit43 && !g.troops42)return 0;
  if(!g.realm42 || !g.troops42)return n;
  return Math.min(n,g.army.includes(i) ? g.troops42[i]??0 : reserve42(g,i));
}
export const waiting=(g,i)=>g.drills?.reduce((n,j)=>n+(j.type===i?j.n:0),0)??0;
export const free=(g,i)=>g.strategy46?0:Math.max(0,capacity(g,i)-trained(g,i)-waiting(g,i));
export const canFight=g=>g.army.some(i=>fieldSize(g,i)>0);
export const nextDue=g=>g.drills?.[0]?.next??Infinity;
export function enqueue(g,i,n=1){
  if(g.strategy46)throw Error('Värvää viikon erä Värvää-kirjasta.');
  if(g.battle||!built(g,'castle'))throw Error('Tarvitset valmiin Usvalinnan.');
  if(!Number.isInteger(i)||!cards[i]||!Number.isSafeInteger(n)||n<1||n>free(g,i))throw Error('Ei tarpeeksi vapaita kortteja.');
  initRoster(g);
  const last=g.drills.at(-1),start=Math.max(g.last,last?.end??0),step=duration(i);
  const end=start+n*step;
  if(!Number.isSafeInteger(end))throw Error('Virheellinen valmistumisaika.');
  g.drills.push({type:i,n,step,next:start+step,end,...(g.realm42?{hero:g.leader}:{})});
  return `${cards[i].name} × ${n} · lisätty koulutusjonoon`;
}
// Absolute deadlines like construction. Do not iterate over time or retroactively fill idle slots.
export function finishDrills(g,now){
  initRoster(g);
  while(nextDue(g)<=now){
    const j=g.drills[0];
    const done=Math.min(j.n,1+Math.floor((now-j.next)/j.step));
    // Only prepaid classic orders can remain after conversion. New weekly
    // recruits share ready[] but must not consume those queued places.
    const gain=g.strategy46?done:Math.min(done,Math.max(0,capacity(g,j.type)-g.ready[j.type]));
    g.ready[j.type]+=gain;
    if(gain){
      // Seasonal recruits stay in the shared reserve until explicitly assigned.
      if(g.realm42 && g.posts42 && !g.terms42)reinforce42(g,j.type,gain,j.hero);
      const log=g.report.recruits??={};log[j.type]=(log[j.type]??0)+gain;
      g.notice=`${cards[j.type].name} × ${gain} · koulutus valmis`;
    }
    j.next+=done*j.step;j.n-=done;
    if(!j.n)g.drills.shift();
  }
}
const individualHP=u=>rankedStat46(cards[u.type].hp,u.rank46);
export const living=u=>Math.ceil(u.hp/individualHP(u));
// Healing can mend the wounded individual but cannot bring a fallen one back.
export const healLimit=u=>Math.min(u.max,living(u)*individualHP(u));
export function casualties(b){
  if(!b||b.practice)return [];
  return b.units.filter(u=>!u.side).map(u=>({type:u.type,n:(u.deployed??Math.ceil(u.max/individualHP(u)))-living(u)})).filter(j=>j.n>0);
}
export function retire(g){
  const b=g.battle;if(!b||b.practice||b.accounted)return;
  initRoster(g);const dead=casualties(b);
  const force=g.realm42 && force42(g,b.leader);
  for(const {type,n} of dead){
    if(g.strategy46){
      const unit=b.units.find(u=>!u.side && u.type===type);
      changeRank46(g,type,unit.rank46??1,-n);
    }
    g.ready[type]=Math.max(0,g.ready[type]-n);
    if(force && force.troops42[type]){
      // A call-up may include reservists. Never charge the garrison for new
      // recruits that arrived after this battle started.
      const deployed=b.guardStart42 ? b.guardStart42[type]??0 : n;
      force.troops42[type]=Math.max(0,force.troops42[type]-Math.min(n,deployed));
    }
  }
  if(force && g.terms42)clearFallen42(force);
  g.lastLosses=dead;b.accounted=true;
}