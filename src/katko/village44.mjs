import {fort39} from './fort39.mjs';

// Original generated paintings, keyed and despilled. The map variants use
// the existing map38 bridge; the town retains its original surveyed sill.
// Normalized attachment points are on the meeting hall's ridge, not the sky.
export const village44={
 vale: {cell:0,townX:.504,townY:.214,mapX:.621,mapY:.128},
 elf:  {cell:1,townX:.496,townY:.214,mapX:.600,mapY:.127},
 iron: {cell:2,townX:.509,townY:.215,mapX:.613,mapY:.133},
 ember:{cell:3,townX:.489,townY:.226,mapX:.591,mapY:.136},
};

// Scale after lot fitting: on the castle ridge, all five unscaled frames
// otherwise reach the same eave limit. Keep the final skyline unchanged.
export const townScale45=[.51,.67,.78,.89,1];
export const mapScale45=[.55,.68,.79,.89,1];

// village45 + map45: timber stockades painted from village44 with ImageGen.
// Town cells: 640 × 640, cropped at row 634 so the dirt apron meets the sill.
// The separately projected map row uses the same stone bridge as map44.
export const stockade45={
 vale: {townX:316/640,townY:114/634,mapX:307/512,mapY:60/512},
 elf:  {townX:315/640,townY:114/634,mapX:309/512,mapY:60/512},
 iron: {townX:320/640,townY:96/634, mapX:315/512,mapY:47/512},
 ember:{townX:320/640,townY:103/634,mapX:315/512,mapY:53/512},
};

// Add temporary props only to the GPU stream. Keep projection.items (the
// picking, banner and path list) immutable even when two jobs overlap.
export function workItems44(g,items,materials,t){
 if(!g.construction?.some(j=>j.k==='walls'||j.k==='castle') && !g.posts42?.some(p=>p.work43))return items;
 let out;
 for(let i=0;i<items.length;i++){
  const q=items[i];
  if(!q.site){out?.push(q);continue}
  const {jobs}=fort39(g,q.site);
  if(!jobs.length){out?.push(q);continue}
  out??=items.slice(0,i);out.push(q);
  const deck=(job,wall)=>{
   const stage=job.progress<.3?0:job.progress<.65?1:2;
   const both=jobs.length>1;
   const w=q.w*(wall ? .34 : both ? .42 : .49),unit=w/512;
   const x=q.x-q.w*(wall ? .107 : both ? .22 : .165);
   // Near corner at the toe of the palisade, far corner tucked into the yard.
   const inset=wall ? .018 : (both||q.curtain) ? .128 : .05;
   const y=q.y-q.w*inset+(stage===0 ? 32*unit : 0);
   out.push({im:materials[stage],x,y,w,h:w});
   if(stage!==2)return;
   const lift=(.5+.5*Math.sin(t*1.7))*125;
   const socket=y-w+102*unit,rope=(10+lift)*unit;
   out.push({im:materials[3],x:x+211*unit,y:socket+rope,w:11*unit,h:rope});
   out.push({im:materials[4],x:x+208*unit,y:socket+rope+125*unit,w:92*unit,h:128*unit});
  };
  for(const job of jobs)if(job.key==='castle')deck(job,false);
  if(q.curtain && items[i+1]===q.curtain)out.push(items[++i]);
  for(const job of jobs)if(job.key==='walls')deck(job,true);
 }
 return out??items;
}