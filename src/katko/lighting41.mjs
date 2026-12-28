// Town art uses an oblique 960 x 540 survey. Paint the sky BEFORE buildings;
// relight only world pixels, never the buttons, card faces, or hit masks.
import {flame43,socket43} from './flame43.mjs';
import {lamps43} from './lamps43.mjs';
import {lightGlass41} from './windows41.mjs';
import {homes41} from './town40river.mjs';
import {gate41} from './town39Walls.mjs';
import {imageRect,townArt} from './town35layout.mjs';
const {sin,cos,PI}=Math;
const lerp=(a,b,t)=>a+(b-a)*t;
const tint=(rgb,a=1)=>`rgba(${rgb.map(Math.round).join(',')},${a})`;
function glow(c,x,y,rx,ry,rgb,opacity){
 if(opacity<.003||rx<.1||ry<.1)return;
 c.save();c.translate(x,y);c.scale(rx,ry);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,tint(rgb,opacity));g.addColorStop(.38,tint(rgb,opacity*.4));g.addColorStop(1,tint(rgb,0));
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
const fire=[255,138,31],gold=[255,198,72],ice=[89,204,255];
function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=color;c.fill()}
function orb41(h){
 const moon=h<6||h>=18,q=moon?((h+6)%24)/12:(h-6)/12;
 const x=268+q*539,y=123-sin(q*PI)*72,alpha=Math.min(1,Math.max(0,Math.sin(q*PI)*6));
 return {x,y,moon,alpha,q};
}
export function heavens41(c,race,t,sky){
 if(!sky||race!=='vale')return;
 const {h,night,dawn,dusk}=sky;
 c.save();
 const gradient=c.createLinearGradient(0,0,0,185);
 gradient.addColorStop(0,`rgba(15,21,59,${night*.84})`);
 gradient.addColorStop(.62,`rgba(55,74,116,${night*.45})`);
 gradient.addColorStop(1,'rgba(63,80,147,0)');
 c.fillStyle=gradient;c.fillRect(0,0,960,186);
 if(dawn+dusk>.001){
  glow(c,dawn>dusk?290:800,158,494,132,dawn>dusk?[255,171,89]:[255,92,55],(dawn+dusk)*.87);
 }
 for(let i=0;i<148&&night>.05;i++){
  const x=(i*163.2+i*i*.77)%960,y=(i*27.37+i*i*.223)%126;
  if(x<160&&y>95)continue;
  c.globalAlpha=night*(.66+.22*sin(t*1.6+i*45));disc(c,x,y,i%9===1?1.12:.64,'#eef9ff');
 }
 c.globalAlpha=1;
 // A round orb even in a wide viewport; arc never reaches the mountain ridge.
 const {x,y,moon,alpha}=orb41(h);
 c.translate(x,y);const m=c.getTransform();c.scale(m.d/m.a,1);c.globalAlpha=alpha;
 const hue=moon?[159,199,255]:[255,222,141];
 glow(c,0,0,85,85,hue,.69);glow(c,0,0,33,33,hue,.84);
 disc(c,0,0,moon?14:11,moon?'#e7f2ff':'#fffad3');
 if(moon){for(let j=0;j<10;j++)disc(c,8*cos(j*7.5),9*sin(j*4.3),j%3+1,'#7896d538')}
 c.restore();
}
function lantern(c,x,y,r,t,warmth,color=fire){
 const a=warmth*(.94+.04*sin(t*6+x)+.02*sin(y+t*12));
 glow(c,x,y,r*1.35,r*1.09,color,.72*a);
 glow(c,x,y,r*.44,r*.46,gold,.93*a);
 disc(c,x,y,1.58,tint([255,244,183],a));
}
function pool(c,x,y,r,depth,power,color=fire){
 glow(c,x,y,r,depth,color,.54*power);
 glow(c,x,y+depth*.09,r*.48,depth*.53,color===fire?gold:color,.38*power);
}
function beacon(c,boxes,g,t,night){
 const bowl=socket43(boxes[g.plots.flame],g.people||'vale',g.towers?.flame??g.level?.flame);
 if(!bowl)return;
 const {x,y,radius:r,height:h}=bowl;
 const power=.86+.085*sin(t*4.8)+.055*sin(t*8.6+1);
 c.save();c.resetTransform();c.globalCompositeOperation='screen';
 glow(c,x,y-.38*h,2.52*r,1.85*h,[255,88,9],power*(.32+.46*night));
 glow(c,x,y+.13*h,r*1.39,h*.64,fire,power*(.35+.51*night));
 c.globalCompositeOperation='source-over';
 flame43(c,bowl,t,g.wind);
 c.globalCompositeOperation='screen';
 glow(c,x,y,r*1.12,h*.18,gold,power*(.41+.36*night));
 c.restore();
}
export function twilight41(c,boxes,g,t,sky){
 if(!sky)return;
 const {dawn,dusk,night,h}=sky, race=g.people, cave=race==='iron',ash=race==='ember';
 const warm=dawn+dusk, amount=night*(cave||ash?.8:1);
 if(g.realm40)lamps43(c,boxes,race,t,night,false);
 if(amount<.001&&warm<.001)return beacon(c,boxes,g,t,night);
 c.save();c.resetTransform();const {width:w,height:b}=c.canvas;
 const shadow=c.createLinearGradient(0,0,0,b);
 const grade=(target,ratio)=>tint(target.map((v,i)=>lerp(255,v,amount*ratio)*[1,1-warm*.15,1-warm*.34][i]));
 shadow.addColorStop(0,grade([33,57,109],1));
 shadow.addColorStop(.39,grade([78,98,155],1));
 shadow.addColorStop(1,grade([55,79,132],1));
 c.globalCompositeOperation='multiply';c.fillStyle=shadow;c.fillRect(0,0,w,b);
 c.globalCompositeOperation='source-over';
 c.fillStyle=`rgba(11,17,51,${night*.17})`;c.fillRect(0,0,w,b);
 c.save();c.globalCompositeOperation='screen';
 // Project the same survey as the plate, including off-centre narrow views.
 if(boxes.market40){
  const m=boxes.market40,sx=m.w/182;
  c.setTransform(sx,0,0,m.h/59,m.x-369*sx,0);
 }
 else c.scale(w/960,b/540);
 if(race==='vale' && night>.18){
  const {x,y,moon,alpha,q}=orb41(h);
  if(moon){
   const m=c.getTransform();
   c.save();c.translate(x,y);c.scale(m.d/m.a,1);
   glow(c,0,0,68,63,[136,188,255],night*.51*alpha);
   const visible=Math.max(0,Math.min(1,(q-.18)/.06,(.98-q)/.06));
   if(visible)disc(c,0,0,13,tint([210,226,254],night*.85*visible));
   c.restore();
  }
 }
 if(warm>.001){
  glow(c,dawn>dusk?190:843,171,522,185,dawn>dusk?[255,185,97]:[255,104,75],.32*warm);
  glow(c,540,402,260,58,fire,.14*warm);
 }
 if(cave||ash){for(const [x,y] of cave?[[287,45],[544,37],[833,56]]:[[196,88],[393,48],[724,103]])glow(c,x,y,83,104,cave?ice:fire,.54*night)}
 if(race==='elf')for(let j=0;j<39;j++){
   const x=(j*337)%948+6+7*sin(j+t*.71),y=(j*73)%193+118+13*cos(j+t*.67);
   glow(c,x,y,5,6,[176,255,158],night*(.36+.29*sin(t+j)));
 }
 for(const [x,y,w] of homes41.slice(0,g.level.castle)){
  pool(c,x+3,y+1,w*.38,w*.11,night*.78);lantern(c,x+3,y-9,w*.27,t,night);
 }
 if(g.walls)for(const d of [-1,1]){
  const x=gate41[0]+d*21;pool(c,x,gate41[1]+1,26,8,night);
  lantern(c,x,gate41[1]-15,17,t,night);
 }
 // Market lamps now stand at the edge of the stalls; keep the two bridge lights.
 for(const [x,y] of g.realm40?[[515,419],[622,418]]:[[387,348],[423,343],[484,343],[527,346],[515,419],[622,418]]){
   pool(c,x,y+12,32,8,night);lantern(c,x,y,18,t,night);
 }
 for(let j=0;j<13;j++){
  const x=555+7*sin(1.7*t+j),y=431+1.25*j;
  glow(c,x,y,6+3*cos(j),.92,ash?fire:ice,night*.42);
 }
 c.restore();c.globalCompositeOperation='screen';
 const sy=b/540;
 for(const [key,i] of Object.entries(g.plots)){
  const a=boxes[i],level=g.towers?.[key]??g.level?.[key];if(!a||!level)continue;
  const frame=townArt[race]?.[key]?.[Math.min(level,5)-1];if(!frame)continue;
  const [l,top]=imageRect(a,frame);
  lightGlass41(c,frame,l,top,a.w,a.h,night);
  const keep=key==='castle',tower=['flame','rune','frost'].includes(key);
  const light=key==='frost'?ice:key==='rune'?[184,124,255]:fire;
  const flicker=key==='flame'?.92+.08*sin(t*4.8):1;
  pool(c,a.x,a.y+3*sy,Math.min(a.w*.39,64*sy),sy*(keep?14:10),night*flicker,light);
  glow(c,a.x,a.y-a.h*.1,Math.min(33*sy,a.w*.36),a.h*.19,light,.63*night);
  if(tower&&key!=='flame'){
   glow(c,a.x,top+a.h*.2,a.w*.51,a.w*.56,light,.82*night);
   glow(c,a.x,top+a.h*.2,a.w*.27,a.w*.29,light,.46*night);
  }
  if(keep)for(const dir of [-1,1])lantern(c,a.x+dir*a.w*.081,a.y-a.h*.116,a.w*.075,t,night);
  if(key==='smelt')glow(c,a.x,a.y-a.h*.16,28*sy,20*sy,fire,.86*night);
 }
 c.restore();
 beacon(c,boxes,g,t,night);
 if(g.realm40)lamps43(c,boxes,race,t,night,true);
}
