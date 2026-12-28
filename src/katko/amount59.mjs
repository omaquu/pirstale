import {campaignCards as cards} from './force35.mjs';
import {gold,light,mint} from './ink35.mjs';
import {gradient,metal,plate} from './table42.mjs';
import {plan43} from './muster43.mjs';

const zone=i=>i<0?'Reservi':i?'Retki':'Linna';

// Draw in screen coordinates, outside the movable deck. The slider changes
// only this pending order. Never debit a roster until dispatch acknowledges it.
export function amount59(s,u){
  const d=s.amount59;
  if(!d)return;
  if(s.m||s.map||s.model||s.g.battle||s.g.lost||!s.g.strategy46){s.amount59=null;return}
  s.areas.length=0;s.raisedHit41=s.overCard41=s.hover37=null;s.tip='';
  const {c,W,H,txt,rect,button}=u,{a,castleId,min,max,total,rank}=d;
  const [from,to,id]=a;
  const close=()=>{
    if(s.amount59!==d)return;
    s.amount59=null;s.areas.length=0;s.mx=s.my=-500;s.focus=-1;
  };
  const preview=()=>{
    const p=plan43(s.g,[...a,d.amount],castleId);
    if(s.g.rev!==d.rev || p.rank!==rank || p.total!==total || p.min!==min || p.max!==max)
      return {error:p.error||'Tilanne muuttui. Valitse ryhmä uudelleen.'};
    return p;
  };
  const confirm=()=>{
    if(s.amount59!==d || s.busy || s.anim || preview().error)return;
    close();s.send('transfer43',[...a,d.amount],castleId);
  };
  const plan=preview();
  const w=Math.min(W-16,434),h=Math.min(H-14,270),x=(W-w)/2,y=(H-h)/2,cx=W/2;
  const edge=x+14,span=w-28,row=Math.min(44,h*.17),cy=y+h*.54;
  c.save();
  rect(0,0,W,H,'#0e070db5');
  u.hit(0,0,W,H,'',()=>{});
  plate(c,{x,y,w,h},gradient(c,y,h,'#502b25','#26131b','#1c1117'),metal(c,y,h),9);
  plate(c,{x:x+4,y:y+4,w:w-8,h:h-8},null,'#daac6866',6);
  txt(`${cards[id].name}  ${'★'.repeat(rank)}`,cx,y+h*.105,20,gold,'center',span,true);
  txt(`${zone(from)}  →  ${zone(to)}`,cx,y+h*.21,15,light,'center',span);
  txt(`Siirrä  ${d.amount} / ${total}`,cx,y+h*.35,22,mint,'center',span,true);

  const left=edge+row+17,right=W-left;
  const value=min===max?1:(d.amount-min)/(max-min);
  const change=n=>{d.amount=Math.max(min,Math.min(max,n))};
  const set=px=>change(Math.round(min+(max-min)*(px-left)/(right-left)));
  rect(left,cy-3,right-left,6,'#11080c');
  rect(left,cy-2,(right-left)*value,4,gold);
  c.beginPath();c.arc(left+(right-left)*value,cy,10,0,Math.PI*2);
  c.fillStyle=metal(c,cy-10,20);c.fill();c.strokeStyle=gold;c.lineWidth=1.5;c.stroke();
  u.hit(left-12,cy-row/2,right-left+24,row,'Siirrettävä määrä',px=>{if(Number.isFinite(px))set(px)});
  s.areas.at(-1).slider={set,target:d,key:'amount',min,max,step:1};
  button(edge,cy-row/2,row,row,'−',()=>change(d.amount-1),false,22);
  button(W-edge-row,cy-row/2,row,row,'+',()=>change(d.amount+1),false,22);
  txt(plan.error||plan.label,cx,y+h*.705,14,plan.error?'#ffab94':gold,'center',span);
  const bw=(span-16)/3,by=y+h-row-13;
  button(edge,by,bw,row,'Peru',close);
  button(edge+bw+8,by,bw,row,max===total?'Kaikki':'Maksimi',()=>change(max));
  button(edge+2*(bw+8),by,bw,row,'Siirrä',plan.error?null:confirm,true);
  // The town pans on unclaimed space, including over a plot.
  for(const area of s.areas)area.panel53='amount59';
  c.restore();
}