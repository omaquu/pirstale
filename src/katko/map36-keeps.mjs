import {surface} from './relief.mjs';
import {fort39} from './fort39.mjs';
import {village44,stockade45,mapScale45} from './village44.mjs';
import {prepareSites,detail44} from './map39-sites.mjs';

// Per painting: tight crop within 320×356 cell, tower finial, gate, bridge toe.
const rows={
 vale:[[12,295,312,123,238,267],[9,302,310,99,239,266],[3,313,314,151,244,268]],
 elf: [[12,295,339,126,239,265],[7,306,337,132,245,268],[4,311,340,149,239,269]],
 iron:[[11,298,342,126,240,266],[7,305,338,130,241,269],[2,316,348,157,245,272]],
};
export const keeps=new Map(), closeSheet=new Image();
export const castlesReady=(async()=>{
 const sheet=new Image();sheet.src=ART.map36Keeps;
 closeSheet.src=ART.map38Keeps||ART.map36Keeps;
 await Promise.all([sheet.decode(),closeSheet.decode(),prepareSites(closeSheet)]);
 for(const [people,{cell}] of Object.entries(village44)){
  for(const [level,survey,y,gate] of [[1,village44,640,356],[2,stockade45,1664,354]]){
   const {mapX,mapY}=survey[people],key=people+':'+level;
   const im=detail44(key,cell*512,y);
   keeps.set(key,Object.assign(im,{timber:true,peakX:mapX-.5,peakY:mapY,
    gate:gate/512-.5,toe:(people==='vale'?414:406)/512-.5}));
  }
 }
 // Stone keeps occupy the last three columns of the original sheet.
 Object.entries(rows).forEach(([people,row],j)=>row.forEach(([left,w,h,top,gate,toe],i)=>{
  const sheetX=(i+2)*320+left,sheetY=j*356+4,key=people+':'+(i+3);
  const im=surface(w,h);im.getContext('2d').drawImage(sheet,sheetX,sheetY,w,h,0,0,w,h);
  keeps.set(key,Object.assign(im,{sheetX,sheetY,peakX:top/w-.5,peakY:2/h,gate:gate/w-.5,toe:toe/w-.5,key}));
 }));
})();
export function keepAt(g,q,a,b,z){
 // Fort size conveys local threat. Ownership changes the cloth, not the architecture.
 const home=q.kind==='castle',{people,level}=fort39(g,q),tier=Math.min(5,level);
 // Above the timber tiers, Ember reuses the surveyed iron silhouette, bridge and relief. The prop
 // shader dyes both the full and magnified sheet, without a second atlas.
 const im=keeps.get(people+':'+tier)??keeps.get('iron:'+tier),W=z*(home?2.675:1.91)*mapScale45[tier-1];
 // The world-space tile is the foot of the bridge; leave room for a mounted visitor.
 return [im,a-W*im.toe-.18*z,b-.075*z,W*im.height/im.width];
}