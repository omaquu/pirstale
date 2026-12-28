import {village44,stockade45,townScale45} from './village44.mjs';
import {registerGlass41} from './windows41.mjs';
import {heavens41} from './lighting41.mjs';
import {camera,sites,townLayout as surveyLayout,townArt,elevation,imageRect,registerMask} from './town35layout.mjs';
import {art,ready,surface,halo} from './relief.mjs';
import {traffic} from './rail36.mjs';
import {canvasMiners} from './miners.mjs';
import {worksite} from './site38.mjs';
import {progress} from './plant.mjs';
import {ground,footing,backdrop} from './town39Ground.mjs';
import {stoneReady} from './town39Stone.mjs';
import {perimeter} from './town39Walls.mjs';
import {drawBanner39} from './banner39.mjs';
import {foundation40} from './town40yards.mjs';
import {vergeReady41} from './town41Verge.mjs';
import {ridgeFoot42} from './ground42.mjs';
import {panorama40,homes40} from './town40river.mjs';
export {townArt};

// The original rectangle and its hit closure share a survey. Scale about
// the entrance (not the image centre), including the worksite and dusk pass.
export function townLayout(width,height,g,preview=null,pan=0){
 const boxes=surveyLayout(width,height,g,preview,pan);
 const plot=preview?.key==='castle'?preview.plot:g.plots.castle;
 const box=boxes[plot];
 if(!box||(preview?.plot===plot&&preview.key!=='castle'))return boxes;
 const level=preview?.key==='castle'?preview.level:g.level?.castle;
 const scale=townScale45[(level||1)-1]??1;
 if(scale===1)return boxes;
 const {x,y,w,h,contains}=box;
 const fitted=boxes[plot]={...box,w:w*scale,h:h*scale};
 if(contains)Object.defineProperty(fitted,'contains',{value:(u,v)=>contains(x+(u-x)/scale,y+(v-y)/scale)});
 return boxes;
}

// This module owns no frame loop, events or game state. Atlas decoding can run
// in parallel with the host's original material library.
const imgs={},keeps={},plates={};
export const townPlate40 = race => plates[race || 'vale'];
const towerKey=key=>key==='flame'||key==='rune'||key==='frost';
// Only the colour plate is enlarged. Keep masks, roof and door coordinates
// on their original survey; both the courtyard and inspector use this path.
function drawPlate(c,race,key,stage,frame,x,y,w,h){
 if(key==='castle'&&stage<=2){
  const {cell}=village44[race];
  c.imageSmoothingQuality='high';
  const size=stage===1?512:640;
  // Inset the empty sky without moving the sill. The smaller inspector
  // otherwise samples the previous row's apron on high quality filtering.
  const height=stage===1?510:634,sky=8*h/height;
  c.drawImage(stage===1?imgs.villages:imgs.timber,size*(cell%2),size*(cell>>1)+8,size,height-8,x,y+sky,w,h-sky);
  return;
 }
 const keep=key==='castle'&&keeps[race];
 const [u,v,a,b]=frame,k=keep?2:1;
 if(w<a*k*.65)c.imageSmoothingQuality='medium';
 c.drawImage(towerKey(key)?imgs.Towers:keep||imgs[race+'Art'],u*k,v*k,a*k,b*k,x,y,w,h);
}
const shadows=new WeakMap();
function prepare(race,main){
 // Read back only at decode time, never in the pointer or animation path.
 const c=surface(420,430).getContext('2d',{willReadFrequently:true});
 for(const [key,series] of Object.entries(townArt[race]))for(const [i,frame] of series.entries()){
  const im=towerKey(key)?imgs.Towers:main;
  const [x,y,w,h]=frame;
  c.clearRect(0,0,w,h);
  const village=key==='castle'&&i<2;
  if(village)drawPlate(c,race,key,i+1,frame,0,0,w,h);
  else c.drawImage(im,x,y,w,h,0,0,w,h);
  const {data}=c.getImageData(0,0,w,h),mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++)mask[i]=data[i*4+3];
  registerMask(frame,mask);
  registerGlass41(frame,village?(i?'stockade':'village'):key,data,race);
  const s=surface(Math.ceil(w/3),Math.ceil(h/3)).getContext('2d');
  s.filter='blur(1px)';s.drawImage(c.canvas,0,0,w,h,0,0,s.canvas.width,s.canvas.height);
  s.filter='none';s.globalCompositeOperation='source-in';s.fillStyle='#160f20';s.fillRect(0,0,w,h);
  // Build only the bottom contour, avoiding a drop shadow around the skyline.
  const foot=surface(w,h+24).getContext('2d');
  foot.fillStyle='#160f20';
  for(let u=0;u<w;u++){
   let v=h-1;while(v>h*.69&&mask[v*w+u]<115)v--;
   if(v>h*.69)foot.fillRect(u,v-11,1,16);
  }
  const contact=surface(Math.ceil(w/2),Math.ceil(h/2)+12).getContext('2d');
  contact.filter='blur(2px)';contact.drawImage(foot.canvas,0,0,w/2,(h+24)/2);
  shadows.set(frame,{cast:s.canvas,contact:contact.canvas,mask});
 }
}
async function decode(name){
 const im=new Image();im.src=ART[name];await im.decode();return im;
}
const crownReady43=ART.crown43?decode('crown43').then(im=>imgs.crown43=im):null;
const villages=Promise.all([
 decode('village44').then(im=>imgs.villages=im),
 decode('village45').then(im=>imgs.timber=im),
]);
const towers=decode('town40Towers').then(im=>imgs.Towers=im);
export const townReady=Promise.all([ready,stoneReady,vergeReady41,crownReady43,
 ...Object.keys(townArt).flatMap(race=>[
  decode('town40'+race).then(im=>plates[race]=im),
  race!=='ember'&&decode('site38'+race).then(im=>keeps[race]=im),
  Promise.all([decode(race==='ember'?'town40Forge':'city36'+race),towers,villages]).then(([im])=>{
   prepare(race,im);imgs[race+'Art']=im;
  }),
 ]),
 ...['elf','iron','Market'].map(async name=>imgs[name]=await decode('town35'+name)),
]);
const {sin,cos,PI}=Math;
const W=1440,H=810;
function layer(src,w=W,h=H){
 const c=surface(w,h).getContext('2d');
 if(src)c.drawImage(src,0,0);
 return c;
}
function valley(){
 // Keep the accepted painting and wind/horizon survey. Decode masks once;
 // only small moving cutouts above the stationary ground are redrawn.
 const rock=layer(art.court), sky=layer(art.horizon,W,166);
 const mask=sky.getImageData(0,0,W,166),photo=rock.getImageData(0,0,W,166);
 for(let k=0;k<mask.data.length;k+=4)photo.data[k+3]=255-mask.data[k];
 rock.putImageData(photo,0,0);
 const zones=layer(art.windMask).getImageData(0,0,W,H).data;
 const trees=layer(art.court),pix=trees.getImageData(0,0,W,H);
 for(let i=0;i<zones.length;i+=4)pix.data[i+3]=zones[i];
 trees.putImageData(pix,0,0);
 return {rock:rock.canvas,trees:trees.canvas};
}
let valleyLayers;
function mountain(c,t,parallax){
 const {rock,trees}=valleyLayers??=valley();
 const u=(W+((t*7.2+parallax*12)%W))%W;
 c.fillStyle='#a2c6ec';c.fillRect(0,0,W,170);
 c.drawImage(art.highSky,u-W,0);c.drawImage(art.highSky,u,0);
 c.drawImage(rock,0,0);
 backdrop(c,rock,parallax*18);
 for(const [x,y,w,h] of [[0,0,580,314],[1060,55,380,235],[0,416,140,302],[1280,433,160,287]]){
  for(let i=x;i<x+w;i+=12){
   const a=t*1.65+i*38/W+y*.011;
   const dx=2.25*(sin(a)+.29*sin(2.4*a+i*63/W));
   c.drawImage(trees,i,y,12,h,i+dx+(y<314?parallax*18:0),y+.43*cos(a),12.4,h);
  }
 }
}
// Vertical fall, spray and horizontal river follow different flow fields.
function cascade(c,im,x,y,w,h,clock,lava=false){
 for(let j=0;j<h;j+=3){
  const a=(j-clock)*.17+x;
  const shift=Math.min(1,j/6)*(sin(a)+.56*sin(1.71*a));
  c.drawImage(im,x+shift,y+j-shift*1.6,w,3,x,y+j,w,3.35);
 }
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<34;i++){
  const v=(i*.397+clock/h)%1;
  const p=x+(i*.592%1)*w+sin(i+v*5)*1.5;
  c.fillStyle=lava?'#ff500033':'#c6ecff38';c.fillRect(p,y+h*v,1.3,1+sin(PI*v)*6);
 }
 c.restore();
 for(let i=0;i<6;i++)halo(c,x+w*(.5+.54*sin(i*9+clock*.01)),y+h-2+6*cos(clock*.04+i),13+i*3,lava?'#ff52001c':'#d7f0ff16');
}
function landscape(c,race,t,pan){
 const base=race==='vale'?art.court:imgs[race];
 if(!base?.width){c.fillStyle='#192737';c.fillRect(0,0,W,H);return}
 if(race==='vale'){
  if(!art.windMask?.naturalWidth||!art.horizon?.naturalWidth||!art.highSky?.naturalWidth){c.drawImage(base,0,0);return}
  mountain(c,t,pan);
  c.save();c.translate(pan*18,0);
  cascade(c,base,623,225,10,42,t*67);
  cascade(c,base,668,201,14,76,t*67);
  for(let i=0;i<4;i++)cascade(c,base,707+i*14,198,13,87,t*67+i*29);
  c.restore();
  for(let j=0;j<68;j+=2){
   const x=Math.max(0,264-j*4.3),end=301-j*2.9;
   const p=t*3+j*.38;
   c.drawImage(base,x+2+2*sin(p),302+j+.66*cos(p),end-x,2,x,302+j,end-x,2.4);
  }
 }else{
  c.drawImage(base,0,0);
  const iron=race==='iron',d=pan*13+1.6*sin(.49*t);
  backdrop(c,base,d);
  c.save();c.translate(d,0);
  if(iron){
   for(const [x,y,w,h] of [[707,230,9,91],[862,163,7,143],[1086,227,9,90],[1174,137,9,158]])cascade(c,base,x,y,w,h,t*27,true);
  }else{
   cascade(c,base,767,190,17,121,t*72);
   for(const x of [0,1140])for(let i=0;i<300;i+=15)c.drawImage(base,x+i,0,15,153,x+i+2*sin(t*1.6+i*.041),0,16,153);
  }
  c.restore();
  for(let j=0;j<8;j++)halo(c,146+j*167+70*sin(t*.17+j),294+15*cos(t*.27+j*7),118,iron?'#6da4d812':'#f7ffd712');
  for(let j=0;j<53;j++){
   const q=(j*.127+t*.056)%1;
   const x=(j*107)%W+27*sin(t*.6+j),y=180+(iron?1-q:q)*335;
   if(iron){c.fillStyle='#ffae519c';c.fillRect(x,y,1.7,3)}
   else{c.fillStyle=j%2?'#e7c44cbb':'#97af44cb';c.beginPath();c.ellipse(x,y,3,.6+Math.abs(sin(t*4+j)),j+t*2,0,2*PI);c.fill()}
  }
 }
}
function shade(c,x,y,rx,ry,opacity=.7){
 c.save();c.translate(x,y);c.scale(rx,ry);
 const grad=c.createRadialGradient(0,0,.1,0,0,1);
 grad.addColorStop(0,`rgba(20,12,17,${opacity})`);grad.addColorStop(.63,`rgba(21,11,19,${opacity*.68})`);grad.addColorStop(1,'#180f1800');
 c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
}
const heat={smelt:'#ff510078',forge:'#29ccff54',cook:'#ff87295e',brew:'#f9a7374c',flame:'#ff600095',rune:'#ffca5b55',frost:'#35baff70'};
// The card and courtyard use the identical silhouette, colours and aspect.
export function houseArt36(ctx,race,key,level,x,y,w,h){
 const im=imgs[race+'Art'],stage=Math.max(1,Math.min(5,level||1));
 const frame=townArt[race]?.[key]?.[stage-1];
 if(!im||!frame||!(w>0&&h>0))return;
 const [width,height]=elevation(key,stage),s=Math.min(w/width,h/height)*(key==='castle'?townScale45[stage-1]:1);
 ctx.save();
 drawPlate(ctx,race,key,stage,frame,x+(w-width*s)/2,y+h-height*s,width*s,height*s);
  ctx.restore();
  return true;
}
// Second socket on a lower guard tower. The central staff stays on the
// original survey; this shorter standard remains visible below the treasury.
const guardSocket={
 vale:[[167,52],[33,43],[33,48],[34,62],[34,82]],
 elf:[[22,32],[23,68],[23,76],[27,78],[29,95]],
 iron:[[30,67],[30,96],[32,99],[28,110],[29,124]],
};
function house(c,box,site,race,t,g,preview,sky){
 const {key,stage,level}=site,{x,y,w,h}=box,im=imgs[race+'Art'];
 if(!im||!level)return;
 const frame=townArt[race][key][stage-1], [,,sw,sh,tip,cap]=frame;
 const [left,top]=imageRect(box,frame),cx=left+w*.5,px=left+w*tip/sw,py=top+h*cap/sh;
 const castle=key==='castle',tower=['rune','flame','frost'].includes(key);
 const z=Math.min(w/105,h/91),on=g.jobs?.[key]&&g.on?.[key]&&!(key==='dock'&&g.jam);
 const shadeMap=shadows.get(frame);
 const ridge=g.realm40&&imgs.Market&&(castle||tower)&&[5,7,8,9].includes(box.plot);
 // The same frame can move between a ridge and a lower lot. Keep the
 // original registered alpha by reference, not a second copy per view.
 if(ridge)shadeMap.ridge??=ridgeFoot42(imgs.Market,race,frame,shadeMap.mask,castle);
 else shadeMap.base??=footing(frame,shadeMap.mask);
 // A new build has no permanent art. Only a paid upgrade keeps its current
 // stage visible; the scaffold is a separate depth-sorted draw below.
 // The wall face, not the eaves, touches the ground. Foreshorten cast shadows
 // into the road plane; ambient contact is strongest along the foot of the wall.
 c.save();c.translate(cx,y-h*.042);const shift=sky?Math.cos(sky.h*Math.PI/12-Math.PI/2):-.41;
 c.transform(1,0,shift*.63,.16+.15*Math.abs(shift),0,0);c.globalAlpha=sky ? .46-.22*sky.night : .46;
 const {cast,contact}=shadeMap;
 c.drawImage(cast,-w*.49,-h,w,h);c.restore();
 c.save();c.globalAlpha=.73;c.drawImage(contact,left,top,w,h*(sh+24)/sh);c.restore();
 shade(c,cx+.046*w,y-h*.054,w*.64,w*.138,.51);
 shade(c,cx,y-h*.031,w*.56,w*.079,ridge?.36:.72);
 if(g.realm40&&!ridge&&imgs.Market&&(tower||castle))foundation40(c,imgs.Market,race,x,y,left,w,castle);
 if(tower&&imgs.Market&&!g.realm40){
  const row=['vale','elf','iron'].indexOf(race==='ember'?'iron':race);
  c.drawImage(imgs.Market,4*232,row*232,232,232,cx-w*.54,y-w*.458,w*1.08,w*.49);
 }
 (ridge?shadeMap.ridge:shadeMap.base)(c,left,top,w,h);
 drawPlate(c,race,key,stage,frame,left,top,w,h);
 if(castle){
  const owner=g.owners?.[g.home]||g.owner||'player';
  if(stage<=2){
   const {townX,townY}=(stage===1?village44:stockade45)[race];
   drawBanner39(c,left+w*townX,top+h*townY+z,w*.146,t,g.wind??1,owner,race);
  }else{
   drawBanner39(c,px,py+z,Math.min(w*.146,py+z-(g.realm40?8:2)),t,g.wind??1,owner,race);
   if(race!=='ember'){
    const [a,b]=guardSocket[race][stage-1];
    drawBanner39(c,left+w*a/210,top+h*b/200,w*.112,t+.15,g.wind??1,owner,race);
   }else for(const side of [.157,.852]){
    const f=side>.5?.1:0;halo(c,left+w*side,top+h*(.12+f-.030*(stage-1)),w*(.11+.015*sin(t*7+side)),'#ff44008e');
   }
  }
  halo(c,x,y-5*z,12*z,'#ff942c3d');
 }
 const hot=heat[key],light=tower?top+h*.17:y-h*.155;
 if(hot&&key!=='flame')halo(c,x,light,w*(.185+.02*sin(t*5+x)),hot);
 if(key==='smelt'&&on&&!preview){
  for(let i=0;i<14;i++){
   const q=(i*.417+t*.54)%1;
   shade(c,px+(q*21+4*sin(3*q+i))*z,py-q*59*z,(3+q*10)*z,(4+q*8)*z,.14*(1-q));
  }
 }
 if(key==='smelt'&&on){
  for(let j=0;j<14;j++){
   const f=(t*1.14+j*.731)%1;
   c.fillStyle=f<.5?'#ffeb8f':'#fc8e3b';
   c.fillRect(x+z*(7+4*f)*sin(t*4+j*9),light-z*f*26,z,2*z*(1-f));
  }
 }
 if(preview)halo(c,x,y-2*z,w*.53,'#edd17640');
}
let mining;
function quarter(c,g,race,t,items){
 const cell=232,row=['vale','elf','iron'].indexOf(race==='ember'?'iron':race),sheet=imgs.Market;
 if(!sheet||!g.level?.castle)return;
 function put(k,x,y,w){
  items.push([y,()=>{
   shade(c,x,y,w*.6,w*.084,.74);
   c.drawImage(sheet,k*cell,row*cell,cell,cell,x-w/2,y-w*.98,w,w);
   if(k===3)for(let i=0;i<15;i++){
    const f=(t*1.7+i*.539)%1;
    c.fillStyle='#cdf6ff9a';c.fillRect(x+sin(i*7)*w*.17,y-w*(.46-.18*f),1,1.4);
   }
  }]);
 }
 // One civic landmark and a stall at the woods' edge. Leave the main
 // street, junctions and the upper waterfall clear even in a full city.
 put(3,464,276,60);
 if(Object.keys(g.plots).length>=4)put(2,875,251,59);
}
export function paintTown(ctx,g,time,preview=null,pan=0,sky=null){
 const {width,height}=ctx.canvas,{sx,sy,offset}=camera(width,height,pan);
 if(g.realm40)preview=null;
 const boxes=townLayout(width,height,g,preview,pan),race=g.people||'vale';
 ctx.save();
 if(g.realm40){
  ctx.setTransform(sx,0,0,sy,offset,0);
  panorama40(ctx,plates[race],race,time,g.wind??1,pan,cascade);
  heavens41(ctx,race,time,sky);
 }else{
  ctx.setTransform(sx/1.5,0,0,sy/1.5,offset,0);
  landscape(ctx,race,time,pan);
 }
 ctx.setTransform(sx,0,0,sy,offset,0);
 const list=sites(g,preview),items=[];
 boxes.workers41=[];
 ground(ctx,list,g,race,Math.min(1,sy/sx),g.realm40?plates[race]:race==='vale'?art.court:imgs[race]);
 perimeter(ctx,g,race,time,items,preview);
 const haul=traffic(ctx,g,time,items,list,Math.min(1,sy/sx));
 if(g.realm40)homes40(ctx,g,time,items,imgs.Market);else quarter(ctx,g,race,time,items);
 for(const {plot} of boxes){
  const site=list[plot];if(!site)continue;
  const box=boxes[plot],job=g.construction?.find(j=>j.k===site.key);
  items.push([box.y/sy,()=>{
   if(site.level){
    ctx.save();ctx.resetTransform();house(ctx,box,site,race,time,g,preview?.plot===plot,sky);ctx.restore();
   }
   if(job&&imgs[race+'Art']&&art.millBeam?.naturalWidth&&art.millCog?.naturalWidth&&art.millPier?.naturalWidth){
    const frame=townArt[race][site.key][site.stage-1];
    worksite(ctx,box,site,frame,sx,sy,offset,progress(g,job),time,boxes.workers41);
   }
  }]);
 }
 // Recompose the original tree after the keep and its scaffold but before
 // the loading yard. Same plate coordinates and tint pass, including at night.
 if(g.realm40&&race==='vale'&&imgs.crown43){
   items.push([367,()=>ctx.drawImage(imgs.crown43,0,390*540/941,180*960/1672,265*540/941)]);
 }
 items.sort((a,b)=>a[0]-b[0]);for(const [,draw] of items)draw();
 if(g.rates)(mining??=canvasMiners())(ctx,g,time,false,(x,y)=>[x,y],boxes.workers41,haul);
 ctx.restore();return boxes;
}