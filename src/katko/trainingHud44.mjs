import {panel53} from './layout53.mjs';
import {training44} from './training44.mjs';
import {campaignCards} from './force35.mjs';
import {remaining} from './depot.mjs';

// A single live queue, not one queue per castle. Show the next individual,
// including the count still in this batch and the units queued behind it.
export function trainingHud44(s,u){
  const nav=s.nav38;
  if(!nav||s.m||s.cityLog40||s.reserveOpen43)return;
  const job=training44(s.g,s.g.last+Math.max(0,performance.now()-s.synced38));
  if(!job)return;
  const {W,H,c,txt,rect,bar,sprite,hit}=u;
  const small=W<780 || nav.y+nav.h+65>H;
  const y0=W<740?3:nav.y+nav.h+5;
  const h=small?44:56, w=small?154:217, x=W-w-(small?5:12);
  const avoid=[nav,...s.timers38,s.guideBox40].filter(Boolean);
  const fits=y=>y>=0 && y+h<=H && !avoid.some(a=>x+w>a.x && x<a.x+a.w && y+h>a.y && y<a.y+a.h);
  const y=[y0,...avoid.map(a=>a.y+a.h+4),H-h-3].find(v=>v>=y0 && fits(v));
  if(y==null)return;
  panel53(s,u,'training','Koulutus',{x,y,w,h},()=>{
    const size=h-10,tx=x+size+11,tw=x+w-tx-8;
    const name=campaignCards[job.type].name;
    const wait=job.remaining?remaining(job.remaining):'Vahvistetaan…';
    const more=job.total-job.count;
    c.save();
    const bg=c.createLinearGradient(x,y,x,y+h);
    bg.addColorStop(0,'#493528');bg.addColorStop(1,'#171510');
    c.fillStyle=bg;c.strokeStyle='#c69e61';c.lineWidth=1.5;
    c.beginPath();c.roundRect(x,y,w,h,7);c.fill();c.stroke();
    rect(x+4,y+4,size+2,size+2,'#ac8c51');
    rect(x+5,y+5,size,size,'#231d18');
    txt(name[0],x+5+size/2,y+5+size/2,18,'#ffecbb','center',size,true);
    sprite(job.type,x+5,y+5,size,size,true);
    txt(name+' × '+job.count,tx,y+h*.27,small?12:15,'#ffecbb','left',tw,true);
    txt((small?'':'Värväys · ')+wait+(more?'  +'+more:''),tx,y+h*.59,small?11:13,'#c7eacf','left',tw);
    bar(tx,y+h-9,tw,job.progress,'#81dfac');c.restore();
    hit(x,y,w,h,'Värväys · '+name,()=>s.open('train41',job.type));
  });
}