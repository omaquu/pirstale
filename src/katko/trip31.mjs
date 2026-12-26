// An estimate, not a command. No rest, well reward or passive regeneration assumed.
export function plan(path,ap,cap=12){
 let days=0,left=ap,total=0,today=0;
 for(const q of path){
  const cost=q.n-total;
  if(cost>left){days++;left=cap}
  left-=cost;total=q.n;if(!days)today=total;
 }
 return {days,left,today,total};
}