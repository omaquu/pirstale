import {art,dim} from './relief.mjs';
import {fort39} from './fort39.mjs';
import {drawBanner39} from './banner39.mjs';

// A hoist with a suspended block rises from the *current* facade, not
// tomorrow's. Do not cache progress or the job alongside projected roots.
function stage(c,q,job,t){
 const wall=job.key==='walls';
 const rows=(wall?1:3)+Math.floor(2*job.progress);
 c.save();c.translate(q.x-q.w*(wall?.18:.16),q.y-q.h*(wall?.091:.145));
 c.scale(q.w/310,q.w/310);
 function beam(x,y,u,v,w){
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
  const len=Math.hypot(u-x,v-y);
  c.fillStyle='#27151af5';c.fillRect(-1,-w/2-1,len+2,w+2);
  c.drawImage(art.millBeam,0,-w/2,len,w);c.fillStyle='#efb668';c.fillRect(0,-w/2,len,.95);c.restore();
 }
 const y=-rows*24;
 c.save();c.transform(1,.21,0,1,0,0);
 for(let x=-54;x<=54;x+=27){
  beam(x,0,x,y-11,4);
  for(let n=0;x<54&&n<rows;n++){
   const k=(n+x/27)&1;beam(x,-24*(n+k),x+27,-24*(n+1-k),2.6);
  }
 }
 for(let v=0;v>=y;v-=24)beam(-59,v,59,v,4);
 beam(-57,y-9,57,y-9,2);c.restore();
 if(!wall){
  beam(31,y+10,31,y-41,5);beam(31,y-5,56,y-37,3);beam(20,y-37,78,y-37,5);
  const lift=y-21+(.5+.5*Math.sin(1.7*t))*42;
  beam(70,y-37,70,lift,1.3);c.drawImage(art.millCog,65,y-42,10,10);
  beam(70,lift,61,lift+8,1);beam(70,lift,79,lift+8,1);
  c.drawImage(art.millPier,36,16,128,15,59,lift+7,22,10);beam(58,lift+17,82,lift+17,2);
 }
 c.restore();
}
function shield(c,owner){
 const own=owner==='player';
 c.beginPath();c.moveTo(-11,-9);c.lineTo(0,-12);c.lineTo(11,-9);c.lineTo(10,3);c.quadraticCurveTo(9,9,0,14);c.quadraticCurveTo(-9,9,-10,3);c.closePath();
 c.strokeStyle='#251423';c.lineWidth=4;c.stroke();c.fillStyle=own?'#11634e':'#8c1931';c.fill();
 c.strokeStyle=own?'#ffe39b':'#ffa28f';c.lineWidth=1.6;c.stroke();
 c.beginPath();
 if(own){c.moveTo(-6,0);c.lineTo(-2,5);c.lineTo(6,-5)}
 else {c.moveTo(-4,-5);c.lineTo(4,5);c.moveTo(4,-5);c.lineTo(-4,5)}
 c.strokeStyle='#fff4c4';c.lineWidth=3.1;c.lineCap='round';c.stroke();
}
function plaque(c,y,width){
 c.beginPath();c.roundRect(0,y,width,21,5);c.fillStyle='#221523f5';c.fill();
 c.lineWidth=1.3;c.strokeStyle='#deb268';c.stroke();
}
function level(c,f,owner){
 plaque(c,-10,63);
 c.font='bold 14px Georgia';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#fff0c9';c.fillText('T'+f.level,17,1);
 c.fillStyle='#e7c080';c.fillRect(31,-3,13,9);
 for(let x=31;x<=41;x+=5)c.fillRect(x,-6,3,4);
 c.fillStyle='#281926';c.fillRect(36,1,3,5);
 c.fillStyle='#fff0c9';c.fillText(String(f.walls),53,1);
 if(owner){c.save();c.translate(-8,0);shield(c,owner);c.restore()}
 f.jobs.forEach(({key,progress},i)=>{
  const y=14+24*i;
  plaque(c,y,96);c.fillStyle='#ffedc5';c.font='bold 12px Georgia';
  c.fillText((key==='castle'?'Linna':'Muuri')+' '+Math.floor(progress*100)+' %',48,y+9);
  c.fillStyle='#936c43';c.fillRect(4,y+16,88,3);c.fillStyle='#ffd770';c.fillRect(4,y+16,88*progress,3);
 });
}
export function siteMarks(c,g,q,t,wind){
 const {im,x,y,w,h,owner}=q;
 const f=im.gate?fort39(g,q.site):null;
 if(!owner&&!f)return;
 if(f)for(const job of f.jobs)stage(c,q,job,t);
 const staff=f?dim(w*.255,31,116):dim(h*.46,28,95);
 drawBanner39(c,x+w*(im.peakX??.05),y-h*(1-(im.peakY??.12)),staff,t,wind,owner,owner==='player'?g.people:f?.people??q.people);
 c.save();c.translate(x-w*(f?.355:.33),y-h*(f?.74:.8));
 const scale=f?dim(w/223,.8,1.32):dim(w/145,.72,1.18);c.scale(scale,scale);
 if(f)level(c,f,owner);else shield(c,owner);
 c.restore();
}
