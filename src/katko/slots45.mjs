import {armyLimit} from './recruit.mjs';

// Only the ordered, compact army and troops42 own units. The post remembers
// gaps on each side even when the scout is an inactive wing. Ignore fallen
// ids, stale entries and duplicates, and fill old saves in their saved order.
export function slots45(h,saved){
  const live=new Set(h.army.filter(i=>h.troops42[i]>0));
  const slots=Array.from({length:armyLimit},(_,i)=>live.delete(saved?.[i])?saved[i]:null);
  for(const id of live){
    const i=slots.indexOf(null);
    if(i<0)break;
    slots[i]=id;
  }
  return slots;
}
export function battleSlots45(g){
  const post=g.posts42?.find(p=>p.guard===g.leader||p.scout===g.leader);
  return post?slots45(g,post.guard===g.leader?post.slots45:post.scoutSlots45):g.army;
}
