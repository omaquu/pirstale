import {hero43} from './force35.mjs';
import {station37} from './nav37.mjs';
import {budget} from './travel35.mjs';
import {site,coords} from './land.mjs';
import {defensePost42} from './roster42.mjs';
import {records,heroId51,indexOf,party,fallen51,revivalLocks51,requireFree51} from './revival51-state.mjs';
export {heroId51,fallen51,revivalLocks51};

export function guard51(g,k,a,b){
  if(!records(g).length)return;
  switch(k){
    case 'travel':case 'assault':case 'fight':case 'bless':case 'recallmap':
    case 'load51':case 'unload51':case 'buy51':
    case 'rest':case 'catapult49':case 'army':case 'formation40':case 'rune':
      return requireFree51(g,g.leader);
    case 'hero':case 'standdown':case 'expedition':case 'duty':
      return requireFree51(g,a,k==='duty' && b==='gate'?g.gate:null);
    case 'leader':return requireFree51(g,a,g.leader);
    case 'scout42':case 'guard42':case 'swap43':{
      const post=g.posts42.find(p=>p.id===a);
      if(k==='swap43')return requireFree51(g,post?.scout,post?.guard);
      return requireFree51(g,b,k==='guard42'?post?.guard:post?.scout);
    }
    case 'defend':{
      const d=g.pending.find(q=>q.id===a);
      if(d)return requireFree51(g,d.hero??defensePost42(g,site(...coords(d.at),g.seed))?.guard);
      break;
    }
    case 'resetWorld44':throw Error('Odota ensin Majatalon sankareiden paluuta.');
  }
}
export function fall51(g,i){
  if(!g.strategy46 || !hero43(g,i) || fallen51(g,i))return;
  const post=g.posts42.find(p=>p.scout===i||p.guard===i);
  if(!post)return;
  if(post.scout===i){
    const h=party(g,i);
    h.at=station37(g,post.id,false,h.at);
    h.anchor=post.id;
    h.boon=null;
    h.ap=0;
    g.pending=g.pending.filter(q=>q.hero!==i);
  }
  (g.revival51??=[]).push({heroId:heroId51(g,i)});
}
const hour=3_600_000;
// With two casualties a matching physical ID is unambiguous. A spare fills
// the scout seat first; the menu uses this same order for its destination.
export function vacancies51(g,post){
  return [post.scout,post.guard].map(i=>records(g).find(r=>r.heroId===heroId51(g,i)&&!r.end)).filter(Boolean);
}
function unassigned(g,i){
  return !!hero43(g,i) && !party(g,i) && !g.posts42.some(p=>p.guard===i||p.scout===i)
    && g.gate!==i && g.mine!==i && g.trip?.id!==i;
}
export function candidate51(g,i){
  return unassigned(g,i) && !revivalLocks51(g).includes(i);
}
export function recruitHero51(g,castle,id){
  if(!g.strategy46 || g.battle || g.lost || typeof id!=='string' || !id)
    throw Error('Majatalo ei ole käytettävissä.');
  const post=g.posts42.find(p=>p.id===castle && g.owners[p.id]==='player');
  const i=indexOf(g,id),hero=hero43(g,i);
  if(!post || !hero)throw Error('Valitse oma linna ja sankarikortti.');
  const vacancies=vacancies51(g,post);
  const job=vacancies.find(r=>r.heroId===id)??vacancies[0];
  if(!job || (id!==job.heroId && !candidate51(g,i)))throw Error('Valitse kaatunut tai vapaa sankari.');
  const hours=id===job.heroId?12:6,end=g.last+hours*hour;
  if(!Number.isSafeInteger(end))throw Error('Virheellinen valmistumisaika.');
  Object.assign(job,{recruitId:id,end});
  return `Majatalo · ${hero.name} · ${hours} h`;
}
export function settleRevival51(g){
  // A new campaign day may have queued a pursuit while the party was down.
  // Never transfer it to a new commander or discard an unrelated siege.
  if(records(g).length && g.pending.length)g.pending=g.pending.filter(q=>q.hero==null || !fallen51(g,q.hero));
  for(const job of records(g)){
    if(!(job.end<=g.last))continue;
    if(job.recruitId!==job.heroId){
      const old=indexOf(g,job.heroId),next=indexOf(g,job.recruitId);
      const post=g.posts42.find(p=>p.scout===old || p.guard===old);
      if(post && !unassigned(g,next)){
        // A stale local snapshot must never appoint a recycled account slot.
        delete job.end;delete job.recruitId;
        continue;
      }
      if(post?.scout===old){
        const h=party(g,old);
        post.scout=next;
        if(h===g)g.leader=next;
        else h.index=next;
        h.ap=Math.min(h.ap,budget(g,next));
      }else if(post){
        post.guard=next;
        if(g.gate===old)g.gate=next;
      }
      // Replacing a Hero must not allow an immediate free swap back.
      job.recruitId=job.heroId;
      job.end+=6*hour;
      if(job.end>g.last)continue;
    }
    g.revival51=g.revival51.filter(r=>r!==job);
  }
}