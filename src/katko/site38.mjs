// Temporary scenery only. Draw in the same depth slot as the house, not in
// the HUD, terrain cache or alpha mask. All lengths are in courtyard units.
import {art,surface} from './relief.mjs';

import {elevation} from './town35layout.mjs';

const {sin,cos}=Math;
function shade(c,x,y,rx,ry){
 c.save();c.translate(x,y);c.scale(rx,ry);
 const grad=c.createRadialGradient(0,0,0,0,0,1);
 grad.addColorStop(0,'#1c1117ed');grad.addColorStop(.68,'#24151b96');grad.addColorStop(1,'#23141b00');
 c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
}
function line(c,x,y,u,v,thick,color){
 c.strokeStyle=color;c.lineWidth=thick;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function beam(c,x,y,u,v,d=2.7){
 const l=Math.hypot(u-x,v-y);
 c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
 c.fillStyle='#211217d4';c.fillRect(-.45,-d*.5-.4,l+1,d+1.4);
 c.drawImage(art.millBeam,0,-d*.5,l,d);
 c.fillStyle='#e7b374';c.fillRect(0,-d*.5,l,d*.16);
 c.fillStyle='#421d1894';c.fillRect(0,d*.21,l,d*.29);
 c.restore();
}
function tie(c,x,y){
 c.fillStyle='#341b14';c.fillRect(x-2.1,y-2.1,4.2,4.4);
 for(let k=-1;k<=1;k++)line(c,x-2.1,y+k+.4,x+2.1,y+k-.35,.7,k===0?'#976337':'#e9b86e');
 line(c,x+.6,y-2.2,x+1.1,y+2.1,.9,'#69411e');
}
// All front ledgers recede towards the wing. A narrow, darker return face
// and the deck boards above each ledger put the workmen on a walkable plane.
function stage(c,from,to,n,rise,stairs){
 const bays=Math.max(1,Math.round((to-from)/29)),span=(to-from)/bays;
 const base=x=>1-Math.abs(x)*.145;
 const step=(x,j)=>base(x)-j*rise;
 const corner=Math.abs(to)>Math.abs(from)?to:from,far=corner+Math.sign(corner)*9;
 beam(c,far,base(far)-6,far,step(far,n)-10,2.4);
 for(let j=1;j<=n;j++){
  beam(c,corner,step(corner,j-1),far,step(far,j)-6,1.65);
  beam(c,corner,step(corner,j),far,step(far,j)-6,2.8);
 }
 for(let i=0;i<=bays;i++){
  const x=from+span*i;
  shade(c,x,base(x),7,2.1);
  beam(c,x,base(x),x,step(x,n)-9-(i%3)*1.5,3.3);
  for(let j=1;j<=n;j++){
   if(i<bays){
    const other=x+span,flip=(j+i)%2;
    beam(c,x,step(x,j-flip)-1,other,step(other,j-1+flip)-1,2);
    if((i+j)%3===1)beam(c,x,step(x,j-1+flip)-1,other,step(other,j-flip)-1,1.8);
   }
  }
 }
 for(let j=1;j<=n;j++){
  const a=from-3,b=to+3;
  beam(c,a+1,step(a,j)-2.4,b+1,step(b,j)-2.4,2.5);
  beam(c,a,step(a,j),b,step(b,j),3.1);
  if(j===n)beam(c,a+1,step(a,j)-7,b-1,step(b,j)-7,1.3);
  for(let i=0;i<=bays;i++){
   const x=from+i*span;tie(c,x,step(x,j));
  }
 }
 if(stairs){
  const top=(from+to)/2,foot=top-8,h=n*rise+4;
  for(const off of [-3.6,3.6])beam(c,foot+off,base(top)+3,top+off,base(top)+3-h,1.75);
  for(let a=3;a<h;a+=4.3){
   const x=foot+8*a/h,y=base(top)+3-a;
   line(c,x-4,y,x+4,y,2,'#432114');line(c,x-4,y-.35,x+4,y-.35,1,'#f1bf75');
  }
 }
}
// Staggered courses of warm clay bricks or rough grey ashlar, with a bright
// upper plane, end grain in shade, and a few missing blocks at the crown.
function pile(c,x,y,stone){
 const dx=stone?10:7.6,dy=stone?5.4:3.85;
 shade(c,x,y,21,4.2);
 c.save();c.translate(x,y);c.transform(1,-.078,0,1,0,0);
 const count=stone?[3,3,2]:[4,4,3,2];
 for(let row=0;row<count.length;row++){
  for(let i=0;i<count[row];i++){
   const n=(i+2*row)%3;
   const a=(i-count[row]/2)*dx+(row%2?1.5:0),b=-dy*(row+1)+n*.16;
   c.fillStyle='#2e1b18';c.fillRect(a-.25,b-.2,dx+.5,dy+.5);
   c.drawImage(art.millPier,36+17*n,15,16,12,a,b,dx-.35,dy-.3);
   c.fillStyle=stone?['#ad9b7866','#d1b89066','#4b3b325e'][n]:['#aa4121a6','#be5836c0','#7e2a1fb0'][n];
   c.fillRect(a,b,dx-.35,dy-.3);
   if(i===count[row]-1){
    c.fillStyle='#453431';c.beginPath();c.moveTo(a+dx,b);c.lineTo(a+dx+4,b-2);
    c.lineTo(a+dx+4,b+dy-2);c.lineTo(a+dx,b+dy);c.fill();
   }
   c.fillStyle=stone?'#b4a893':'#cc7956';c.beginPath();c.moveTo(a,b);c.lineTo(a+4,b-2);c.lineTo(a+dx+4,b-2);c.lineTo(a+dx,b);c.fill();
   line(c,a+.4,b+.15,a+dx-.4,b+.1,.55,stone?'#e4d7b6':'#f1ae72');
  }
 }
 for(let i=0;i<8;i++){
  const a=15*sin(i*7),b=1+cos(i*13);
  line(c,a,b,a+2,b-.4,1.8,'#3b271f');line(c,a,b-.6,a+2,b-1,1,stone?'#a69882':'#aa5c3a');
 }
 c.restore();
}
function hoist(c,x,y,t){
 c.save();c.translate(x,y);
 beam(c,0,6,0,-31,4);beam(c,0,-5,18,-28,2.8);
 beam(c,-7,-28,25,-28,3.8);tie(c,0,-28);
 const lift=.5+.5*cos(t*1.35),bottom=-14+lift*(4-y*.75),dx=22+sin(t*2.7)*1.3;
 line(c,0,-12,22,-29,1.5,'#301d10');
 line(c,22,-29,dx,bottom,1.9,'#291810');line(c,21.6,-29,dx-.4,bottom,.65,'#efca8a');
 c.drawImage(art.millCog,19,-31.2,6,6);
 c.save();c.translate(0,-12);c.rotate(8*lift);c.drawImage(art.millCog,-7,-7,14,14);c.restore();
 for(const a of [-5,5])line(c,dx,bottom,dx+a,bottom+7,1.25,'#321d12');
 c.drawImage(art.millPier,36,16,128,15,dx-6,bottom+5,12,6);
 beam(c,dx-7,bottom+11,dx+7,bottom+11,1.7);
 for(const a of [-5,5])line(c,dx+a,bottom+5,dx+a,bottom+12,1.2,'#392218');
 c.restore();
}

// Cache only fixed joinery. The crane and mason anchors remain in scene space.
const frames61=new Map();
function fixed61(c,key,left,right,top,paint){
 const x=Math.floor(Math.min(-56,left-24)),y=Math.floor(top);
 const w=Math.ceil(Math.max(66,right+30))-x,h=14-y;
 let tile=frames61.get(key);
 if(!tile){
  tile=surface(w*2,h*2);
  const ctx=tile.getContext('2d');
  ctx.setTransform(2,0,0,2,-2*x,-2*y);
  paint(ctx);
  if(frames61.size>=16)frames61.delete(frames61.keys().next().value);
 }else frames61.delete(key);
 frames61.set(key,tile);
 c.drawImage(tile,x,y,w,h);
}

export function worksite(c,box,site,frame,sx,sy,offset,p,t,workers){
 function mason(ctx,x,y,clock,scale){
  const tr=ctx.getTransform();
  workers?.push({x:x*tr.a+tr.e,y:y*tr.d+tr.f,h:Math.max(14,scale*112*tr.d),angle:Math.PI-.3,phase:(clock*.85)%1,action:'strike'});
 }
 const [w,h]=elevation(site.key,site.stage),castle=site.key==='castle';
 // The horizontal lot spacing stretches on ultrawide screens, the eaves don't.
 c.save();c.translate((box.x-offset)/sx,box.y/sy);c.scale(box.w/(sx*w),box.h/(sy*h));
 const u=frame[6]/frame[2],left=-w*u*.87,right=w*(1-u)*.87;
 const height=site.level ? .50+.23*p : .26+.52*p;
 const gate=castle?26:12,main=right>-left,tiers=Math.max(2,Math.round(h*height/26));
 const rise=castle?27:23,lo=main?gate:left,hi=main?right:-gate;
 const clock=t+box.plot*.73;
 const key=[left,right,castle].join(':');
 fixed61(c,`${key}:${tiers}:${!!site.level}`,left,right,-tiers*rise-Math.max(-left,right)*.15-22,c=>{
   if(!site.level){
    const a=left-2,b=right+2;
    beam(c,a,-Math.abs(a)*.14,0,1,4);beam(c,0,1,b,-Math.abs(b)*.14,4);
    for(const x of [a,b])beam(c,x,-Math.abs(x)*.14,x*.8,-Math.abs(x)*.14-10,3);
   }
   stage(c,lo,hi,tiers,rise,true);
   stage(c,main?left:gate,main?-gate:right,Math.max(1,tiers-1),rise,false);
 });
 const x=lo+(hi-lo)*.36,y=1-Math.abs(x)*.145-tiers*rise;
 hoist(c,x,y,clock);
 mason(c,hi-9,1-Math.abs(hi-9)*.145-tiers*rise,clock,castle?.19:.17);
 if(castle)mason(c,(main?left:gate)+16,-(tiers-1)*rise-Math.abs((main?left:gate)+16)*.145,clock+1.3,.19);
 fixed61(c,key,left,right,-25,c=>{
   const wood=main?lo:hi-26;
   for(let i=0;i<3;i++)beam(c,wood+i,2-i*3.1,wood+25+i,-1-i*3.1,3.1);
   pile(c,Math.min(-24,left*.65),1,false);
   if(castle)pile(c,36,1,false);
   pile(c,Math.max(24,right*.7),1,true);
 });
 c.restore();
}
