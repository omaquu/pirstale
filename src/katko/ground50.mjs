import {hash,terrain} from './land.mjs';
import {W,H,neighbors} from './rules.mjs';

// Snapshot the location, not the camera or combat RNG. Swapping the two
// sides must not change the terrain; neither army starts on a summit.
const names={pass:'Kivisola',grove:'Lehtokukkula',snow:'Tunturiselkä',dune:'Tuulidyynit',
 shore:'Rantatörmä',crag:'Louhosharju',meadow:'Kukkaniitty',siege:'Linnanportti'};
const groundKind={peak:'pass',snow:'snow',wood:'grove',dune:'dune',ash:'crag',sand:'shore',sea:'shore'};
function landscape(m,world,biome){
 if(m.kind==='castle'||m.kind==='fort')return 'siege';
 if(m.kind==='cave'||m.kind==='shards')return 'crag';
 if(m.kind==='ore')return 'pass';
 const surface=terrain(m.x,m.y,world);
 return groundKind[surface]??(biome==='swamp'?'shore':'meadow');
}
export function field50(m,world,biome){
 const seed=Math.floor(hash(m.x,m.y,world^0x7351)*4294967296);
 const kind=landscape(m,world,biome),heights=Array(W*H).fill(0);
 const field={seed,name:names[kind],kind,heights};
 if(kind==='siege')return field;
 const north=seed%2===0,offset=(seed>>>5)%3-1;
 const peaks=[];
 const peak=(x,y,n=2)=>peaks.push([W*(north?y:H-1-y)+x,n]);
 switch(kind){
   case 'pass': peak(4,1);peak(6,5);peak(5,0);break;
   case 'meadow':peak(5+offset,2);peak(5-offset,5,1);break;
   case 'grove':peak(4,2);peak(6,4,1);peak(5,5);break;
   case 'dune':peak(4,1);peak(5,2);peak(6,3);peak(5,5,1);break;
   case 'shore':peak(4,1);peak(6,1);peak(5,2);break;
   case 'snow':peak(5,1);peak(5+offset,3);peak(5,5);break;
   case 'crag':peak(4,4);peak(6,2);peak(5,3);break;
 }
 for(const [key,n] of peaks){
   const x=key%W,cell=key+((seed&4)?10-2*x:0);
   heights[cell]=Math.max(heights[cell],n);
   if(n>1)for(const adj of neighbors(cell,W,H,true))heights[adj]=Math.max(heights[adj],1);
 }
 return field;
}
export function setArena50(g,b,m,rivalId){
 if(!g.strategy46)return;
 const field=b.field50=field50(m,g.seed,b.biome.id);
 const id=rivalId??m.unitId;
 // A garrison is not a commander. The roaming captain can defend its
 // stronghold only if it is actually stationed there, never from afar.
 const rival=id?g.invaders?.find(v=>v.id===id):g.invaders?.find(v=>v.at===m.id&&v.owner===g.owners[m.id]);
 if(rival&&Number.isInteger(rival.leader)&&rival.leader>=0&&rival.leader<6)
   b.rival50={profile:rival.leader,name:rival.name};
 if(b.siege)return;
 const rows=[0,1,2,4,5,6];
 const left=rows[field.seed%3], right=rows[3+(field.seed>>>4)%3];
 // Keep the central east-west lane open. Pick rock sites off the summits.
 b.blocks=[left,right].map((row,i)=>{
   const xs=(field.seed>>>(i+2))&1?[4,6,5]:[6,4,5];
   return xs.map(x=>row*W+x).sort((a,b)=>field.heights[a]-field.heights[b])[0];
 });
}

export const altitude50=(b,i)=>b.field50?.heights?.[i]??0;
// Ranged damage is reduced deterministically. Hero orders originate on
// the edge at ground level. Healing, melee and shield costs stay unchanged.
export function cover50(b,from,to){
 if(!b.field50||from>=0&&neighbors(from,W,H,true).includes(to))return 0;
 return Math.max(0,altitude50(b,to)-altitude50(b,from))*25;
}
