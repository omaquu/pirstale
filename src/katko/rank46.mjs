// ready[] already counts everyone. Only upgraded soldiers need a second tally.
// A post records the single rank of each deployed stack, like its saved slots.
// Losing a post or releasing a patrol therefore returns the exact survivors to
// the shared reserve without inventing a rank for the other soldiers there.
export function changeRank46(g,id,rank,delta){
  if(rank<2 || !delta)return;
  const ledger=g.strategy46.promoted??={};
  const counts=ledger[id]??={};
  counts[rank]=(counts[rank]??0)+delta;
  if(!counts[rank])delete counts[rank];
  if(!counts[2]&&!counts[3])delete ledger[id];
}
export function activePost46(g){
  return g.posts42.find(p=>p.scout===g.leader || p.guard===g.leader);
}
export function fieldRank46(g,id){
  const post=activePost46(g);
  return post?.[post.guard===g.leader?'guardRanks46':'scoutRanks46']?.[id]??1;
}
export function reserveBands46(g,id){
  const counts=g.strategy46.promoted?.[id];
  const two=counts?.[2]??0,three=counts?.[3]??0;
  const bands=[0,(g.ready[id]??0)-two-three,two,three];
  for(const p of g.posts42){
    const scout=p.scout===g.leader?g:g.wings.find(w=>w.index===p.scout);
    bands[p.guardRanks46?.[id]??1]-=p.troops42[id]??0;
    bands[p.scoutRanks46?.[id]??1]-=scout?.troops42[id]??0;
  }
  return bands;
}
// Old and new recruits may coexist in the reserve. A deployed stack is
// homogeneous: reinforce its current rank, or draw the lowest rank first.
export function reserveGroup46(g,id,preferred){
  const bands=reserveBands46(g,id);
  const rank=bands[preferred]>0?preferred:bands.findIndex(n=>n>0);
  return {n:bands[rank]??0,rank};
}
export function rank46(g,id,side){
  if(!g.strategy46)return 1;
  if(side==='reserve')return Math.max(0,reserveBands46(g,id).findIndex(n=>n>0));
  const post=activePost46(g);
  const row=side==='guard'?post:side==='scout'?g:null;
  return row?.troops42[id]>0?post?.[side+'Ranks46']?.[id]??1:0;
}
