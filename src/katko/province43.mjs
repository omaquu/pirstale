import {site,coords} from './land.mjs';
import {fort39} from './fort39.mjs';
import {recipes} from './data.mjs';
import {keepHours46,keepPrice46} from './economy46.mjs';
import {HOUR,limit42} from './economy42.mjs';
import {pay,check} from './idle.mjs';
import config from './district43.json' with {type:'json'};
export const wardPower43=config.shield;
export function quote43(g,id){
 const post=g.posts42?.find(t=>t.id===id);
 if(!post||g.owners[id]!=='player')return null;
 const p=site(...coords(id),g.seed),f=fort39(g,p),to=f.level+1;
 const ordinal=g.posts42.filter(t=>t.id!==g.home).indexOf(post)+1;
 const multiplier=Math.max(1,ordinal+1),tier=config.tiers[to];
 // A district starts at a third of the capital budget before the existing
 // distance multiplier; use the same tier deadlines as the capital.
 const base=g.strategy46?keepPrice46(to):tier?.cost;
 const hours=tier && g.strategy46?keepHours46(to):tier?.hours;
 const cost=tier?Object.fromEntries(Object.entries(base).map(([k,n])=>[k,(g.strategy46?Math.ceil(n/3):n)*multiplier])):{};
 const hold=g.pending.some(q=>q.at===id);
 const missing=obj=>Object.keys(obj).some(k=>g.stock[k]<obj[k]);
 const why=id===g.home?'Kehitä päälinnassa':!tier?'Ylin taso':post.work43?'Rakenteilla':hold?'Puolusta linnaa ensin':limit42(g,to)||(missing(cost)?'Tarvikkeita puuttuu':'');
 const ward=post.ward43?'Suojavala voimassa':missing(recipes.ward43[1])?'Tarvikkeita puuttuu':'';
 return {id,post,to,name:p.name,level:f.level,multiplier,cost,hours,why,ward};
}
export function district43(g,k,id,level){
 const q=quote43(g,id);check(q,'Et hallitse linnaa.');
 if(k==='ward43'){
  check(!q.ward,q.ward);pay(g,recipes.ward43[1]);q.post.ward43=true;
  return q.name+' · Suojavala valmiina';
 }
 check(k==='fort43'&&!q.why&&level===q.to,q.why||'Tarkista päivitystaso.');
 pay(g,q.cost);q.post.work43={k:'castle',to:level,start:g.last,end:g.last+q.hours*HOUR};
 return q.name+' · Linnoitus alkoi';
}
export function settleDistricts43(g){
 for(const p of g.posts42||[])if(p.work43?.end<=g.last){
  (g.strongholds43??={})[p.id]=p.work43.to;
  delete p.work43;
 }
}