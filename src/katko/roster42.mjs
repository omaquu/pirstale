import {leaders} from './pirstale.mjs';
import {requireFree51,fallen51,revivalLocks51,retireSeat51} from './revival51-state.mjs';
import {campaignCards as cards,hero43} from './force35.mjs';
import {budget} from './travel35.mjs';
import {station37,adjacent37} from './nav37.mjs';
import {coords,site,isMine} from './land.mjs';
import {fieldRank46,reserveGroup46} from './rank46.mjs';

// Only the new-world factory opts in. Old saves never acquire a seat or a copy on load.
export function init42(g){
  if(g.realm42)return g;
  g.realm42=true;
  if(g.demoOffset==null){
    g.ready=cards.map((c,i)=>i<4 ? c.initial : 0);
    g.bag=g.ready.map((n,i)=>i===24 ? 3 : n ? n+1 : 0);
  }else for(const [i,c] of cards.entries()){
    const n=Math.max(g.bag[i]??0,g.ready[i]??0);
    g.bag[i]=n ? n+1 : c.kind==='Soldier' ? 2 : 0;
    g.ready[i]??=0;
  }
  return startPosts42(g);
}

// A restart rebuilds the posts, not the collection or the training queue.
export function restartRoster42(g,next){
  for(const key of ['bag','ready','lastLosses','drills'])next[key]=structuredClone(g[key]);
  if(g.strategy46){
    next.strategy46??=structuredClone(g.strategy46);
    next.strategy46.promoted=structuredClone(g.strategy46.promoted??{});
  }
  next.gate=null;
  startPosts42(next);
  // A defeated two-card realm still needs its two seats while they recover.
  if(g.strategy46 && g.revival51?.length)next.revival51=structuredClone(g.revival51);
  return next;
}
function startPosts42(g){
  g.realm42=true;
  g.posts42=[];
  const guard=freeHero(g);
  if(guard==null)throw Error('Kotilinna tarvitsee puolustajan.');
  // A restart creates a fresh map with default scout 1. That slot may have
  // been sold after a reassignment. Keep all surviving account indices intact.
  if(!hero43(g,g.leader)){
    g.leader=leaders.findIndex((_,i)=>i!==guard && hero43(g,i) && !onJob(g,i));
    if(g.leader<0)throw Error('Retki tarvitsee oman sankarin.');
    g.ap=budget(g);
  }
  g.troops42={};
  if(g.strategy46){
    // Survivors return to the reserve, never to a default campaign formation.
    g.army=[];g.runes={};
    g.posts42.push({id:g.home,guard,scout:g.leader,army:[],troops42:{},runes:{}});
    g.gate=guard;
    return g;
  }
  refill42(g);
  if(g.terms42)clearFallen42(g);
  g.posts42.push({id:g.home,guard,scout:g.leader,...detach(g)});
  g.gate=guard;
  return g;
}

const place=(g,id)=>site(...coords(id),g.seed);
export function seats42(g){
  if(!g.realm42)return [];
  return g.posts42.filter(p=>g.owners[p.id]==='player').map(({id,guard,scout})=>({
    id,name:place(g,id)?.name??id,guard,scout
  }));
}
export function post42(g,i){
  return g.posts42?.find(p=>p.guard===i || p.scout===i);
}
const onJob=(g,i)=>g.trip?.id===i || g.mine===i || g.gate===i;
export function freeHero(g){
  const locks=revivalLocks51(g);
  const i=leaders.findIndex((_,i)=>hero43(g,i) && i!==g.leader && !post42(g,i) && !onJob(g,i) && !locks.includes(i));
  return i<0 ? null : i;
}
function party(g,i){
  return i===g.leader ? g : g.wings.find(h=>h.index===i);
}
// ready is the realm-wide count; each deployed individual belongs to just one
// formation. Never rely on shared references: saves cross JSON boundaries.
const formations=g=>[g,...g.wings,...g.posts42];
export function reserve42(g,i){
  return Math.max(0,formations(g).reduce((n,h)=>n-(h.troops42?.[i]??0),g.ready[i]??0));
}
// Older saves may retain zero-strength slots and still have runes attached.
export function clearFallen42(h){
  for(const i of h.army){
    if(h.troops42[i]>0)continue;
    h.army=h.army.filter(id=>id!==i);
    delete h.troops42[i];
    delete h.runes?.[i];
  }
}
export function refill42(g){
  const counts={};
  for(const i of g.army)counts[i]=Math.min(cards[i].cap,(g.troops42[i]??0)+reserve42(g,i));
  g.troops42=counts;
}
function detach(g,split=true,ranks={}){
  const army=[],troops42={};
  const loose=cards.map((_,i)=>[i,reserve42(g,i)]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  for(const [i,n] of loose.slice(0,4)){
    army.push(i);
    const group=g.strategy46?reserveGroup46(g,i):{n,rank:1};
    troops42[i]=Math.min(cards[i].cap,group.n);
    ranks[i]=group.rank;
  }
  // When the reserve is empty leave a small real detachment from the conquering
  // party. Never take its last member or draw on an unrelated patrol.
  if(split && !army.length)for(const i of g.army){
    if(g.troops42[i]<=1)continue;
    army.push(i);
    troops42[i]=1;
    if(g.strategy46)ranks[i]=fieldRank46(g,i);
    g.troops42[i]--;
    if(army.length===2)break;
  }
  return {army,troops42,runes:{}};
}
export function force42(g,i){
  if(!hero43(g,i) || (fallen51(g,i) && g.battle?.leader!==i))return;
  return party(g,i)??g.posts42.find(p=>p.guard===i);
}
export function reinforce42(g,i,n,hero){
  const owner=force42(g,hero);
  // Fill each wiped stack once, then reinforce the ordering commander. Stable
  // order keeps a single offline settlement equivalent to individual ticks.
  for(const p of g.posts42){
    for(const h of [p,party(g,p.scout)]){
      if(!h?.army.includes(i) || h.troops42[i])continue;
      h.troops42[i]=1;
      n--;
      if(!n)return;
    }
  }
  if(owner?.army.includes(i))owner.troops42[i]=Math.min(cards[i].cap,owner.troops42[i]+n);
}
// A castle fights with its own appointed guard. Only mines borrow the nearest
// held post. A pursuit instead addresses the exact party, even on a mine tile.
export function defensePost42(g,p,hero){
  const held=g.posts42.filter(h=>g.owners[h.id]==='player');
  if(hero!=null)return held.find(h=>h.scout===hero);
  if(!p || g.owners[p.id]!=='player')return;
  if(!isMine(p))return held.find(h=>h.id===p.id);
  const distance=h=>{const [x,y]=coords(h.id);return Math.hypot(p.x-x,p.y-y)};
  return held.sort((a,b)=>distance(a)-distance(b))[0];
}
export function defense42(g,p,hero){
  const post=defensePost42(g,p,hero);
  const h=hero==null ? post : party(g,hero);
  hero??=post?.guard;
  if(!post || !h || force42(g,hero)!==h)throw Error('Puolustajaa ei löytynyt.');
  const army=h.army.filter(i=>h.troops42[i]>0), troops42={...h.troops42};
  // Only pre-season 0.42 campaigns used emergency conscription for an
  // empty garrison. All dispatch42 worlds (including old saves) have terms42.
  if(!g.terms42 && !army.length && h.guard===hero)for(const [i,c] of cards.entries()){
    const n=reserve42(g,i);
    if(!n || (!army.includes(i) && army.length>=7))continue;
    if(!army.includes(i))army.push(i);
    troops42[i]=Math.min(c.cap,(troops42[i]??0)+n);
  }
  return {...g,leader:hero,army,troops42,runes:h.runes,boon:null};
}
function retireScout(g,hero,ap){
  (g.rest42??={})[hero]={day:g.day,ap};
}
function availableAP(g,hero){
  const rest=g.rest42?.[hero];
  return Math.min(budget(g,hero),rest?.day===g.day?rest.ap:Infinity);
}
function spawnScout(g,p,hero,split=false){
  const at=station37(g,p.id);
  const ap=Math.min(availableAP(g,hero),p.restDay===g.day?p.restAp:Infinity);
  const ranks={};
  g.wings.push({index:hero,at,anchor:p.id,ap,boon:null,...detach(g,split,ranks)});
  if(g.strategy46)p.scoutRanks46=ranks;
  p.scout=hero;
}
export function takePost42(g,id){
  const guard=freeHero(g);
  if(guard==null)throw Error('Vapauta uudelle linnalle puolustaja.');
  const ranks={};
  const p={id,guard,scout:null,...detach(g,true,ranks)};
  if(g.strategy46)p.guardRanks46=ranks;
  g.posts42.push(p);
  const hero=freeHero(g);
  if(hero!=null)spawnScout(g,p,hero,true);
  setGate(g);
}
// Only a spare party may stand down. Its movement belongs to the post, so a
// replacement on the same day cannot buy a fresh turn by changing commanders.
export function release42(g,i){
  const p=post42(g,i), h=party(g,i);
  if(!p || p.scout!==i || !h || h===g || fallen51(g,i) || !atGate(g,h,p.id)
      || g.pending.some(q=>q.hero===i || q.at===p.id))return false;
  p.scout=null;
  if(g.strategy46)delete p.scoutRanks46;
  retireScout(g,i,h.ap);
  p.restDay=g.day;
  p.restAp=h.ap;
  g.wings.splice(g.wings.indexOf(h),1);
  return true;
}
export function losePost42(g,id){
  const p=g.posts42.find(p=>p.id===id);
  if(!p)return;
  g.posts42.splice(g.posts42.indexOf(p),1);
  retireSeat51(g,p.guard);
  setGate(g);
  if(p.scout==null)return;
  const h=party(g,p.scout);
  const vacant=g.posts42.find(q=>q.scout==null && g.owners[q.id]==='player');
  if(vacant && h){
    // Rebase the duty only. The party and any separate pursuit stay in place.
    vacant.scout=p.scout;
    vacant.scoutSlots45=p.scoutSlots45;
    if(g.strategy46)vacant.scoutRanks46=p.scoutRanks46;
    h.anchor=vacant.id;
    if(fallen51(g,p.scout))h.at=station37(g,vacant.id,false,h.at);
    return;
  }
  retireSeat51(g,p.scout);
  if(h)retireScout(g,p.scout,h.ap);
  g.pending=g.pending.filter(q=>q.hero!==p.scout);
  if(p.scout!==g.leader){
    g.wings=g.wings.filter(h=>h.index!==p.scout);
  }else if(g.wings.length){
    const {index,...next}=g.wings.shift();
    Object.assign(g,next,{leader:index});
  }
}
export function atGate(g,h,id){
  return g.nav37 ? adjacent37(h.at,id,place(g,id)) : h.at===id;
}
function setGate(g){
  g.gate=(g.posts42.find(p=>p.id===g.home)??g.posts42[0])?.guard??null;
}

// Exchange the two commanders at their own gate, or appoint an uncommitted hero.
// A different castle's post can never be taken as an implicit side effect.
export function assign42(g,castle,role,hero){
  const p=g.realm42 && g.posts42.find(p=>p.id===castle);
  if(!p || g.owners[castle]!=='player' || g.battle || g.lost || !['guard','scout'].includes(role)
      || !hero43(g,hero))throw Error('Virheellinen linnan tai sankarin valinta.');
  const other=role==='guard'?'scout':'guard', swap=p[other]===hero;
  requireFree51(g,p[role],hero);
  if(p[role]===hero)return leaders[hero].name+' on jo paikallaan.';
  if(!swap && (post42(g,hero) || onJob(g,hero)))throw Error('Sankari on jo tehtävässä.');
  if(g.pending.some(q=>q.at===castle || (q.hero!=null && q.hero===p.scout)))throw Error('Hoida puolustus ensin.');
  if(swap && p[role]==null)throw Error('Linna tarvitsee puolustajan.');
  if(role==='scout' && p.scout==null)spawnScout(g,p,hero);
  else if(role==='scout' || swap){
    const h=party(g,p.scout), next=role==='scout'?hero:p.guard;
    if(!h || !atGate(g,h,castle))throw Error('Palauta partio ensin linnan portille.');
    retireScout(g,p.scout,h.ap);
    if(h===g)g.leader=next;
    else h.index=next;
    h.ap=Math.min(h.ap,availableAP(g,next));
  }
  if(swap)p[other]=p[role];
  p[role]=hero;
  setGate(g);
  return leaders[hero].name+(role==='guard'?' puolustaa linnaa.':' johtaa partiota.');
}