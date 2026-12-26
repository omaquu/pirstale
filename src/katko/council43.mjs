import {leaders} from './pirstale.mjs';
import {assign42} from './roster42.mjs';
import {role} from './idle.mjs';
// One eligibility check for each possible transition (not each print).
// Let the real appointment rule decide e.g. gate adjacency and pending raids.
export function choices43(g,castle,job){
 const post=g.posts42.find(p=>p.id===castle);
 if(!post||!['guard','scout'].includes(job))return [];
 const other=post[job==='guard'?'scout':'guard'],validity=new Map(),options=[];
 for(const [id,h] of leaders.entries()){
  if(!h||h.id==='vacant')continue;
  const current=id===post[job],swap=id===other&&post[job]!=null;
  let reason=current?'Nykyinen':role(g,id)!=='Vapaa'&&!swap?role(g,id):'';
  const busy=g.posts42.find(p=>p.guard===id||p.scout===id);
  if(!current&&busy&&!swap)reason=busy.guard===id?'Puolustaa linnaa':'Retkellä';
  if(!reason){
   if(!validity.has(swap)){
    const snapshot=structuredClone(g);
    try{assign42(snapshot,castle,job,id);validity.set(swap,'')}
    catch(e){validity.set(swap,e.message)}
   }
   reason=validity.get(swap);
  }
  options.push({id,current,swap,reason,allowed:!reason,instance:h.instance??h.id});
 }
 return options.sort((a,b)=>Number(b.allowed)-Number(a.allowed)||Number(a.swap)-Number(b.swap)||Number(b.current)-Number(a.current));
}
export function grid43(w,h){
 const cols=Math.max(1,Math.min(4,Math.floor(w/139))),rows=h>=491?2:1,per=cols*rows;
 const dx=w/cols,dy=(h-48)/rows;
 const slots=Array.from({length:per},(_,i)=>({x:(i%cols)*dx+3,y:Math.floor(i/cols)*dy+2,w:dx-6,h:dy-5}));
 return {per,slots};
}
