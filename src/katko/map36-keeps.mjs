import {surface} from './relief.mjs';
import {fort39} from './fort39.mjs';
import {village44} from './village44.mjs';
import {prepareSites,detail44} from './map39-sites.mjs';

// Per painting: tight crop within 320×356 cell, tower finial, gate, bridge toe.
const rows={
 vale:[[11,298,311,142,216,257],[13,293,301,135,215,252],[12,295,312,123,238,267],[9,302,310,99,239,266],[3,313,314,151,244,268]],
 elf: [[11,297,326,131,212,252],[12,295,326,132,220,254],[12,295,339,126,239,265],[7,306,337,132,245,268],[4,311,340,149,239,269]],
 iron:[[8,304,328,131,217,256],[11,297,333,121,217,254],[11,298,342,126,240,266],[7,305,338,130,241,269],[2,316,348,157,245,272]],
};
export const keeps=new Map(), closeSheet=new Image();
export const castlesReady=(async()=>{
 const sheet=new Image();sheet.src=ART.map36Keeps;
 closeSheet.src=ART.map38Keeps||ART.map36Keeps;
 await Promise.all([sheet.decode(),closeSheet.decode(),prepareSites(closeSheet)]);
 Object.entries({...rows,ember:rows.iron.slice(0,1)}).forEach(([people,row],j)=>row.forEach(([left,w,h,top,gate,toe],i)=>{
  if(i===0){
   const {cell,mapX,mapY}=village44[people],key=people+':1';
   const im=detail44(key,cell*512,640);
   keeps.set(key,Object.assign(im,{village:true,peakX:mapX-.5,peakY:mapY,gate:gate/w-.5,toe:toe/w-.5}));
   return;
  }
  const im=surface(w,h);im.getContext('2d').drawImage(sheet,i*320+left,j*356+4,w,h,0,0,w,h);
  Object.assign(im,{sheetX:i*320+left,sheetY:j*356+4,peakX:top/w-.5,peakY:2/h,gate:gate/w-.5,toe:toe/w-.5,key:people+':'+(i+1)});
  keeps.set(im.key,im);
 }));
})();
export function keepAt(g,q,a,b,z){
 // Fort size conveys local threat. Ownership changes the cloth, not the architecture.
 const home=q.kind==='castle',{people,level:tier}=fort39(g,q);
 // Above the village tier, Ember reuses the surveyed iron silhouette, bridge and relief. The prop
 // shader dyes both the full and magnified sheet, without a second atlas.
 const im=keeps.get(people+':'+tier)??keeps.get('iron:'+tier),W=z*(home?2.00+.135*tier:1.41+.10*tier);
 // The world-space tile is the foot of the bridge; leave room for a mounted visitor.
 return [im,a-W*im.toe-.18*z,b-.075*z,W*im.height/im.width];
}