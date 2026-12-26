import {surface} from './relief.mjs';

// Keep the instanced array at 0.38's original layer size; the full-size
// paintings share a second close-up sheet and are also the picking masters.
export const sites={},walls=[null],fineSites=surface(2048,2176);
export const works44=[];
// Shared 2x sheet: the original mine row followed by village, worksite and wooden fort rows.
// A separate native copy supplies the same silhouette for magnified picking.
export function detail44(key,x,y,w=512,h=512){
 const fine=surface(w,h),im=surface(w/2,h/2),c=im.getContext('2d');
 fine.getContext('2d').drawImage(fineSites,x,y,w,h,0,0,w,h);
 c.imageSmoothingQuality='high';c.drawImage(fine,0,0,w/2,h/2);
 return Object.assign(im,{key,fine,sheetX:x/2,sheetY:y/2});
}
export async function prepareSites(closeSheet){
 const sharp=fineSites.getContext('2d'),village=new Image(),timber=new Image();
 village.src=ART.map44;timber.src=ART.map45;
 await Promise.all(['Ore','Shards','Cave'].map(async(name,i)=>{
  const fine=new Image();fine.src=ART['map39'+name];await fine.decode();
  const h=Math.round(fine.height/2),im=surface(312,h),c=im.getContext('2d');
  c.imageSmoothingQuality='high';c.drawImage(fine,0,0,312,h);
  sharp.drawImage(fine,624*i,0,624,h*2);
  const [peakX,peakY,glowX,glowY,glow]=[
   [.14,.073,-.175,.345,'#ff912354'],[.11,.034,.15,.19,'#32f9ff57'],[-.11,.06,.014,.305,'#a047ff61']
  ][i];
  sites[name.toLowerCase()]=Object.assign(im,{key:name,fine,sheetX:i*312,peakX,peakY,glowX,glowY,glow});
 }));
 await Promise.all([closeSheet.decode(),village.decode(),timber.decode()]);
 sharp.drawImage(village,0,640);
 sharp.drawImage(timber,0,1664);
 for(const x of [0,512,1024])works44.push(detail44('deck'+x,x,1152));
 works44.push(detail44('rope',1650,1152,12,22),detail44('load',1536,1152,92,128));
 for(let n=1;n<=3;n++)walls[n]=curtain(n,closeSheet);
}

// A second defensive line following the diagonal of the painted outer yard.
// These three relief layers are generated once; like the gate they receive
// the shared directional, rain, snow, specular and contact-shadow passes.
function curtain(level,sheet){
 const im=surface(312,216),c=im.getContext('2d');
 c.translate(0,24);
 const scale=sheet.width/3200;
 function crop(x,y,w,h){c.drawImage(sheet,x*scale,y*scale,w*scale,h*scale,x,y,w,h)}
 let seed=9421;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function rect(x,y,w,h,body,cap){
  c.fillStyle='#241921';c.fillRect(x-1,y-1,w+2,h+2);
  c.fillStyle=body;c.fillRect(x,y,w,h);
  c.fillStyle=cap;c.fillRect(x,y,w,1.3);
 }
 function stone(x,y,w,h){
  rect(x,y,w,h,['#796759','#968375','#78665a','#ac9981','#8b7966'][Math.floor(rand()*5)],'#d5bc92');
  c.fillStyle='#281e2144';c.fillRect(x,y+h-2,w,2);
 }
 function masonry(x,w,height){
  c.save();c.beginPath();c.rect(x,-height,w,height);c.clip();
  for(let j=0;j<height;j+=7)for(let k=x-(j%2)*9;k<x+w;k+=18)stone(k,-j-6,17,6);
  c.restore();
  rect(x-2,-height-4,w+4,6,'#755641','#f1cd92');
  for(let k=x;k<x+w-5;k+=17)stone(k,-height-15,11,11);
 }
 function tower(x){
  // Surveyed round bastion on the first valley plate. Keep the corbel
  // course and weathered rock base, replace its roof with an open parapet.
  c.save();c.translate(x,base(x)+4);c.scale(.48,.53);c.translate(-276,-583);
  c.save();c.clip(new Path2D('M229 385 H324 V406 L316 430 L320 517 L326 555 L336 583 L313 589 L286 581 L250 586 L222 575 L218 551 L230 519 L234 431 L229 408 Z'));
  crop(215,380,126,218);c.restore();
  c.fillStyle='#594336';c.beginPath();c.ellipse(276,386,48,13,0,0,7);c.fill();
  for(let i=0;i<12;i++){
   const a=Math.PI*(1+i/6),dx=Math.cos(a)*43,dy=Math.sin(a)*11;
   stone(269+dx,371+dy,13,16);
  }
  c.restore();
 }
 const base=x=>x<155?76+x*.542:160+(x-155)*.142;
 for(const [x,w,s] of [[7,148,.542],[155,148,.142]]){
  c.save();c.translate(x,base(x));c.transform(1,s,0,1,0,0);
  if(level===1){
   for(let j=0;j<w;j+=10){
    const h=27+rand()*8;
    rect(j,-h,9,h,rand()>.5?'#86502d':'#754128','#e8af6a');
    c.fillStyle='#f0bd74';c.beginPath();c.moveTo(j,-h);c.lineTo(j+4,-h-12);c.lineTo(j+9,-h);c.fill();
    c.fillStyle='#32161688';c.fillRect(j+5,-h,4,h);
   }
   for(const v of [-9,-23])rect(0,v,w,5,'#5e3a23','#cd9453');
  }else masonry(0,w,level===3?55:46);
  const shade=c.createLinearGradient(0,-40,0,2);shade.addColorStop(0,'#170c1400');shade.addColorStop(1,'#1b141bd8');
  c.fillStyle=shade;c.fillRect(0,-40,w,42);c.restore();
 }
 // Break the straight lower edge with the painted mossy scree from the
 // same foundation, not a second floating rectangle under the wall.
 for(let x=20;x<303;x+=28){
  c.save();c.translate(x,base(x));c.scale(.33+rand()*.1,.26+rand()*.18);c.translate(-181,-568);
  c.clip(new Path2D('M140 550 L165 523 L184 529 L203 516 L218 545 L229 576 L201 590 L159 583 Z'));
  crop(135,514,99,81);c.restore();
 }
 if(level===3)for(const x of [30,154,283])tower(x);
 return im;
}