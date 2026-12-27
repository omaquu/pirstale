import {leaders} from './pirstale.mjs';

// The account adapter also reads the locks *outside* its temporary leaders list.
// Local strategy games have no account IDs (same convention as artillery49).
export const records=g=>g.strategy46 ? g.revival51??[] : [];
export const heroId51=(g,i)=>g.heroIds42 ? g.heroIds42[i] : `local:${i}`;
export const indexOf=(g,id)=>g.heroIds42 ? g.heroIds42.indexOf(id) : leaders.findIndex((_,i)=>heroId51(g,i)===id);
export const party=(g,i)=>g.leader===i ? g : g.wings.find(w=>w.index===i);
export function fallen51(g,i){
  return records(g).some(r=>r.heroId===heroId51(g,i));
}
export function revivalLocks51(g){
  const ids=new Set(records(g).flatMap(r=>[r.heroId,r.recruitId].filter(Boolean)));
  return [...ids].map(id=>indexOf(g,id)).filter(i=>i>=0);
}

export function requireFree51(g,...indices){
  if(!records(g).length)return;
  const locks=revivalLocks51(g);
  if(indices.some(i=>locks.includes(i)))throw Error('Sankari on kaatunut tai varattu. Avaa Majatalo linnassa.');
}

// No inn can accept an order for a vanished seat. Keep the fallen card on
// its normal recovery clock and release any spare that no longer has a job.
export function retireSeat51(g,i){
  const job=records(g).find(r=>r.heroId===heroId51(g,i));
  if(!job)return;
  if(!job.end)job.end=g.last+12*3_600_000;
  else if(job.recruitId!==job.heroId)job.end+=6*3_600_000;
  job.recruitId=job.heroId;
}
