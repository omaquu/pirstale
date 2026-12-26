import {art,surface,halo} from './relief.mjs';
import {stone,occlusion} from './town39Stone.mjs';
import {verge41,works41,edges41,holdout41} from './town41Verge.mjs';
import {progress} from './plant.mjs';
import {drawBanner39} from './banner39.mjs';

// Each run ends on dry land. A third coordinate is the first tier with a
// watchtower at that bend. Neither the river nor the falls is a wall span.
export const gate41=[225,516];
const banks={gate:gate41,
 back:[
  [[-12,333],[75,278,2],[247,278],[321,296,3],[451,297],[543,301]],
  [[711,300],[790,294,2],[881,299],[975,314]],
 ],
 front:[
  [[-15,471],[82,498,1],[192,516]],
  [[258,516],[350,512,1]],
  [[586,521,1,.82],[649,534],[846,535],[902,510,2],[981,466]],
 ],
};
// Older settlements have no brook. Retain the original gate and side returns.
const original={gate:[482,510],
 back:[[[55,485],[30,401,1],[49,290,3],[104,238,1],[285,227,3],[478,222,2],
  [681,225,3],[849,232,1],[918,279,3],[940,386,1],[911,482]]],
 front:[[[911,482,3],[865,524,1],[612,535],[515,509]],
  [[449,509],[326,532],[135,523,1],[55,485,3]]],
};
function timber(c,x,y,u,v,d){
 const l=Math.hypot(u-x,v-y);
 c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
 c.fillStyle='#281912';c.fillRect(0,-d*.5,l,d+.7);
 c.drawImage(art.millBeam,0,-d*.5,l,d);
 c.fillStyle='#ffcb8266';c.fillRect(0,-d*.5,l,d*.17);c.restore();
}
function palisade(c,w,h,n){
 for(let j=0;j<n;j++){
  const d=w/n,x=d*(j+.5),y=-h*(.9+.05*Math.sin(66*j));
  timber(c,x,0,x,y,d*1.04);
  c.beginPath();c.moveTo(x-d/2,y+.2);c.lineTo(x,-h-1);c.lineTo(x+d/2,y+.2);
  c.fillStyle=j%2?'#b38758':'#c69763';c.fill();
  c.lineTo(x,y);c.lineTo(x,-h-1);c.fillStyle='#6b442d';c.fill();
 }
 for(const a of [.23,.7])timber(c,0,-h*a,w,-h*a,2.4);
}
function section(c,[x,y],[u,v],level){
 const near=(y+v)/2,scale=.48+near/930,h=[0,19,24,31][level]*scale;
 const w=Math.hypot(u-x,(v-y)*1.25);
 // Near-vertical curtains need a visible wall walk and return face; a
 // single sheared front elevation collapses to a hairline at grazing angles.
 if(Math.abs(v-y)>Math.abs(u-x)*.85){
  const n=Math.ceil(Math.abs(v-y)/4),d=level===1?4:level===2?7:10;
  for(let j=0;j<=n;j++){
   const a=(v>y?j:n-j)/n,b=x+(u-x)*a,e=y+(v-y)*a;
   c.save();c.translate(b,e);c.scale(x>480?-1:1,1);
   if(level===1)timber(c,-1,1,d*.4,-h+(j%3),d);
   else{
    c.fillStyle='#241a20';c.fillRect(-d*.65,-h*.8,d+3,h*.8+3);
    c.drawImage(art.millPier,40+j%5*7,13,26,14,-d*.6,-h*.76,d+2,5);
    c.fillStyle='#26181d7d';c.fillRect(-d*.6,-h*.76,d+2,5);
    if(j%2===0)stone(c,'curtain',-d*.6,-h,d*.68,h+1);
   }
   c.restore();
  }
 }
 c.save();c.transform((u-x)/w,(v-y)/w,0,1,x,y);
 const g=c.createLinearGradient(0,-4,0,8);
 g.addColorStop(0,'#1b1118d9');g.addColorStop(1,'#24142100');c.fillStyle=g;c.fillRect(-2,-4,w+4,12);
 if(level===1)palisade(c,w,h,Math.ceil(w/(4.8*scale)));
 else{
  const n=Math.max(1,Math.round(w/(2.4*h))),span=w/n;
  for(let j=0;j<n;j++)stone(c,'curtain',span*j-.65,-h,span+1.3,h+1.4);
  if(Math.abs(y-v)>40){c.fillStyle='#211c244a';c.fillRect(0,-h*.83,w,h*.84)}
 }
 c.restore();
}
function watch(c,[x,y,tier,scale=1],level){
 if(!tier||level<tier)return;
 const k=(.46+y/950)*scale;
 c.save();c.translate(x,y);c.scale(k,k);
 occlusion(c,1,1,28,6);
 if(level===1){
  c.translate(-11,1);palisade(c,22,32,5);
  c.translate(-3,-25);palisade(c,28,13,7);timber(c,0,-10,28,-10,2);
 }else if(level===2)stone(c,'drum',-18,-43,36,47);
 else stone(c,'spire',-19,-65,38,69);
 c.restore();
}
function gateway(c,n,[gateX,gateY]){
 c.save();c.translate(gateX,gateY);
 // The opening remains transparent, with a worn road continuing through it.
 for(const s of [-1,1])occlusion(c,30*s,0,28,6,.94);
 if(n===1){
  for(const s of [-1,1]){
   c.save();c.translate(s*28-12,1);palisade(c,24,39,6);
   timber(c,1,-7,23,-29,2.7);timber(c,23,-7,1,-29,2.7);
   c.translate(-3,-30);palisade(c,30,17,8);c.restore();
  }
  timber(c,-19,-31,19,-31,6);timber(c,-18,-28,-8,-19,3);timber(c,18,-28,8,-19,3);
 }else{
  const w=n===2?78:94,h=n===2?51:56;
  stone(c,'gate',-w/2,-h,w,h+4);
  if(n===3)for(const d of [-1,1])stone(c,'spire',42*d-17,-61,34,65);
 }
 c.restore();
}
// Keep at most the two levels needed by an upgrade. Only the clipping
// line and small worksite props depend on the clock.
const layers=new Map();
function painted(level,race,rim){
 const key=race+level+(rim===banks)+!!edges41.naturalWidth;
 if(layers.has(key))return layers.get(key);
 function layer(y,h,runs,front){
  const c=surface(2400,Math.ceil(h*2.5)).getContext('2d');
  c.scale(2.5,2.5);c.translate(0,-y);
  for(const run of runs){
   for(let i=1;i<run.length;i++)section(c,run[i-1],run[i],level);
   for(const bend of run)watch(c,bend,level);
  }
  if(front)gateway(c,level,rim.gate);
  if(race!=='vale'){
   c.globalCompositeOperation='source-atop';c.fillStyle=race==='elf'?'#41583727':race==='ember'?'#420e0ba0':'#14203955';c.fillRect(0,y,960,h);
  }
  if(rim===banks)holdout41(c,race,front);
  return ctx=>ctx.drawImage(c.canvas,0,y,960,h);
 }
 const value={back:rim===banks?layer(210,140,rim.back,false):layer(145,350,rim.back,false),front:layer(394,146,rim.front,true)};
 if(layers.size>=2)layers.delete(layers.keys().next().value);
 layers.set(key,value);return value;
}
function raising(c,rim,side,p,next){
 if(p<=0)return;
 c.save();c.beginPath();
 // The face rises from its own plinth, not the bottom of the viewport.
 // Stagger the courses so the gateway is the last structure topped out.
 const lift=side==='front'?p:Math.min(1,p*1.35),h=lift*72;
 for(const run of rim[side]){
  for(let i=1;i<run.length;i++){
   const [x,y]=run[i-1],[u,v]=run[i];
   c.moveTo(x,y-h);c.lineTo(u,v-h);c.lineTo(u,v+12);c.lineTo(x,y+12);c.closePath();
  }
  for(const [x,y,tier] of run)if(tier)c.rect(x-20,y-h,40,h+10);
 }
 if(side==='front'){
  const [x,y]=rim.gate;
  c.rect(x-60,y-h,120,h+10);
 }
 c.clip();next[side](c);c.restore();
}
export function perimeter(c,g,race,t,items,preview){
 const job=g.construction?.find(j=>j.k==='walls');
 const current=Math.min(3,Math.max(0,g.walls||0));
 const level=preview?.key==='walls'&&!job?Math.min(3,preview.level):current;
 const rim=g.realm40?banks:original,[gateX,gateY]=rim.gate;
 const canPaint=art.millBeam?.naturalWidth&&art.millPier?.naturalWidth;
 const base=canPaint&&level?painted(level,race,rim):null;
 const next=canPaint&&job?painted(job.to,race,rim):null;
 const p=job?progress(g,job):0;
 if(base)base.back(c);
 if(next)raising(c,rim,'back',p,next);
 if(g.realm40)verge41(c,race,items);
 if(!base&&!next)return;
 items.push([521,()=>{
  if(base)base.front(c);
  if(level===3&&!job)drawBanner39(c,gateX-42,gateY-59,24,t,g.wind??1,g.owners?.[g.home]||g.owner||'player',race);
  if(level>1)for(const d of [-1,1])halo(c,gateX+d*(level===2?16:19),gateY-(level===2?25:28),6+Math.sin(7*t+d),'#ff9b3452');
  if(next){
   raising(c,rim,'front',p,next);
   c.save();c.translate(gateX-gate41[0],gateY-gate41[1]);works41(c,race,job.to,p);c.restore();
  }
 }]);
}
