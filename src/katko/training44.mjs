// Read-only view. Only the authoritative settlement may complete a recruit.
export function training44(g,now){
  const job=g.drills?.[0];
  if(!job)return null;
  const remaining=Math.max(0,job.next-now);
  return {type:job.type,count:job.n,total:g.drills.reduce((sum,j)=>sum+j.n,0),
    remaining,progress:Math.max(0,1-remaining/job.step)};
}
