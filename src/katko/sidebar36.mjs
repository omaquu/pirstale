import { image } from './ink35.mjs';
import {reserve42} from './roster42.mjs';
import { cards, leaders, size } from './combat.mjs';
import { hero43 } from './force35.mjs';
import { registerCommanderFx43 } from './commanderFx43.mjs';
import { trained } from './recruit.mjs';
import { role } from './idle.mjs';
import { budget } from './travel35.mjs';
import { known } from './vision.mjs';
import { around, coords, site } from './land.mjs';
import { houseArt36, townPlate40 } from './town35.mjs';
import { compass } from './sidebar36-map.mjs';

// The hosted HUD also boots on a resumed battle, before the first map draw.
if(globalThis.document?.querySelector?.('meta[name=katko43]'))registerCommanderFx43();

// Layout units match the supplied 432 × 1152 metalwork. All hit rectangles use CSS pixels.
const fullRail = (W,H) => H>=640 && W>=1.25*H;
export function sidebarWidth(W,H) {
  const width=fullRail(W,H) ? H*432/1152 : Math.min(.28*W,.52*H);
  return Math.max(1,Math.floor(width));
}
const ivory = '#fff6e3', gilt = '#f6d69d';
const metal = ['#7f5736','#ffdf94','#a67345','#ffe4ab','#8c633e'];
const patina = ['#191421','#342638','#211a2d','#17131f'];
function gradient(c,y,h,colors) {
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function box(c,x,y,w,h,fill,edge,width=1.5,r=6) {
  c.beginPath(); c.roundRect(x,y,w,h,r);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
}
function label(c,text,x,y,sz,w,fill=ivory,serif=false) {
  c.font=`${serif?'bold':'600'} ${sz}px ${serif?'Georgia,serif':'"Segoe UI",sans-serif'}`;
  c.textAlign='center'; c.textBaseline='middle';
  c.fillStyle='#0a0710'; c.fillText(text,x,y+1.6,w);
  c.fillStyle=fill; c.fillText(text,x,y,w);
}
function stone(c,x,y,r,tint='#b63fc8') {
  c.save(); c.translate(x,y); c.rotate(Math.PI/4);
  box(c,-r,-r,r*2,r*2,gradient(c,-r,2*r,metal),'#321c22',1.2,0);
  r*=.7;
  box(c,-r,-r,r*2,r*2,tint,'#43183c',1.6,0);
  for(const [x,y,color] of [[-r,-r,'#ffecffc9'],[r,-r,'#ffd3ff64'],[r,r,'#18092cad'],[-r,r,'#3705358a']]) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(0,0); c.lineTo(-y,x); c.fillStyle=color; c.fill();
  }
  c.restore();
}
function heading(c,title,y,span) {
  const gap = (432-span)/2;
  for (const dir of [-1,1]) {
    c.save(); c.translate(216,y); c.scale(dir,1);
    const line=c.createLinearGradient(span/2,0,204,0);
    line.addColorStop(0,'#edc68d'); line.addColorStop(1,'#88615216');
    c.fillStyle=line; c.fillRect(span/2+4,-.78,gap-16,1.56);
    stone(c,span/2,0,3.8,'#ce9e58'); c.restore();
  }
  label(c,title,216,y,17,span-16,gilt);
}
function border(c,x,y,w,h,hot) {
  box(c,x-1,y-1,w+2,h+2,null,'#0e0716',3,8);
  box(c,x,y,w,h,null,hot?'#ffeb99':gradient(c,y,h,metal),hot?3.5:2,7);
  box(c,x+2,y+2,w-4,h-4,null,'#321c26',1.2,5);
}
function layout(s,u,left,scale) {
  const mx=(s.mx-left)/scale, my=s.my/scale;
  const over=(x,y,w,h)=> !s.attack38 && !s.m && !s.model && mx>=x && mx<x+w && my>=y && my<y+h;
  const hit=(x,y,w,h,name,fn)=>u.hit(left+x*scale,y*scale,w*scale,h*scale,name,fn);
  const ui={c:u.c,s,u,over,hit,largeText:scale<.76};
  ui.cardHit=(x,y,w,h,i,hero,title,fn)=>{
    hit(x,y,w,h,title,fn);
    if (!over(x,y,w,h)) return false;
    s.hover37={id:i,hero};
    ui.preview={y:(y+h/2)*scale,dx:2*(mx-x)/w-1,dy:2*(my-y)/h-1};
    return true;
  };
  return ui;
}
function preview({c,s,u,preview},left) {
  if (!preview) return;
  const {id,hero}=s.hover37, gap=Math.min(14,left*.04,u.H*.03);
  const w=Math.floor(Math.min(512,(u.H-gap*2)*512/720,left-gap*2));
  if (w<1) return;
  const h=w*720/512, x=left-gap-w, y=Math.max(gap,Math.min(preview.y-h/2,u.H-gap-h));
  c.save();
  c.shadowBlur=22*Math.abs(c.getTransform().a); c.shadowColor='#080514ed';
  box(c,x,y,w,h,'#120d19',null,0,w*.052);
  c.restore();
  u.face(id,hero,x,y,w,preview);
  s.tip='';
}
function backing(c,w,h) {
  const g=c.createLinearGradient(0,0,w,0);
  for(const [t,color] of [[0,'#100d17'],[.11,'#211b29'],[.5,'#292032'],[.89,'#211b29'],[1,'#110e18']])g.addColorStop(t,color);
  c.fillStyle=g; c.fillRect(0,0,w,h);
  const frame=image('sidebar36-frame');
  for(const i of [0,1]) {
    const dx=i*(w-9);
    if(frame)c.drawImage(frame,i*423,342,9,6,dx,0,9,h);
    else { c.fillStyle='#906e43'; c.fillRect(dx,0,9,h); }
  }
  c.fillStyle=gradient(c,0,6,metal); c.fillRect(1,0,w-2,6);
  c.fillStyle=gradient(c,h-6,6,metal); c.fillRect(1,h-6,w-2,6);
}
// Prefer strongholds, then known settlements and mine sites. Unseen towns never receive hits.
import {fort39} from './fort39.mjs';
const townCache = new WeakMap();
function towns(g) {
  const cached=townCache.get(g);
  if(cached?.at===g.at)return cached.list;
  const [x,y]=coords(g.at), home=g.home||'0,0';
  const places=new Map();
  for (const id of [home,...g.cleared,...g.mines]) {
    const [a,b]=coords(id);
    if(known(g,a,b)) places.set(id,site(a,b,g.seed));
  }
  for(const p of around(x,y,16,16,g.seed)) if(known(g,p.x,p.y)) places.set(p.id,p);
  const order={castle:0,fort:1,town:2,ore:3,shards:3,cave:3};
  const score=p=>order[p.kind]*1000+(g.owners?.[p.id]==='player'?0:300)+Math.hypot(p.x-x,p.y-y);
  const list=[...places.values()].filter(p=>p && p.kind in order).sort((a,b)=>score(a)-score(b)).slice(0,3);
  townCache.set(g,{at:g.at,list});
  return list;
}
function paintTowns({c,s,over,hit,largeText}) {
  const g=s.walk?.sight||s.g, list=towns(g), step=402/list.length;
  heading(c,'KAUPUNGIT',354,128);
  hit(18,338,396,30,'Kaupungit',()=>s.open('places'));
  list.forEach((p,j)=>{
    const x=20+j*step, w=step-10, y=371, h=72, mid=x+w/2;
    const castle=p.kind==='castle', mine=['ore','shards','cave'].includes(p.kind), own=g.owners?.[p.id]==='player';
    const fort=castle||p.kind==='fort'?fort39(g,p):null;
    const active=over(x,y,w,h), culture=fort?.people||g.people||'vale';
    c.save(); box(c,x,y,w,h,'#52483e'); c.clip();
    const bg=townPlate40(culture);
    if(bg) c.drawImage(bg,(j*.21)*bg.width,0,bg.width*.55,bg.height*.55,x,y,w,h);
    if(fort) {
      houseArt36(c,culture,'castle',fort.level,x,y,w,82);
    } else {
      const im=image('land'+(mine?12:p.kind==='fort'?10:9));
      if(im)c.drawImage(im,mid-33,y+2,66,69);
      if(mine){const gem=image(p.kind==='ore'?'millOre':'millShards');if(gem)c.drawImage(gem,x+w-35,y+19,30,30);}
    }
    c.fillStyle=gradient(c,y+29,42,['#0d091300','#120c13e5','#090610']); c.fillRect(x,y+29,w,43);
    if(fort || own) {
      const badge=fort?'T'+fort.level+' · M'+fort.walls:'Oma',bw=fort?68:42;
      box(c,x+4,y+4,bw,20,'#1b1421ee',gilt,1.2,5);
      label(c,badge,x+4+bw/2,y+14,15,bw-6,gilt);
      if(fort) {box(c,x+w-24,y+4,20,20,'#100d17',gilt,1.2,5); label(c,own?'✓':'⚔',x+w-14,y+14,14,18,own?'#9df4cd':'#ffb398');}
      if(fort?.building){c.fillStyle='#ffdc84';c.fillRect(x+4,y+26,(w-8)*fort.progress,4)}
    }
    label(c,p.name,mid,y+59,largeText?18:16,w-9); c.restore();
    border(c,x,y,w,h,active || s.target===p.id);
    hit(x-2,y-2,w+4,h+4,p.name,()=>{s.sideOpen=false; if(castle&&own)s.swap();else s.select(p.id);});
  });
}
// All three prints share the menu's assembled frame. Never cover the type,
// portrait, stats or serial with the selection highlight or an adjacent card.
function heroTile({c,s,u,cardHit},i,x,y,w,h,font,detail=false) {
  const leader=hero43(s.g,i);
  if(!leader){
    if(s.g.heroIds42)label(c,'Ei korttia',x+w/2,y+h/2,font*.83,w-5,gilt);
    return;
  }
  const current=i===s.g.leader, job=role(s.g,i);
  const hot=cardHit(x,y,w,h,i,true,leader.name,()=>{
    const live=hero43(s.g,i);
    if(!live || live.instance!==leader.instance)return;
    if(s.g.realm42 && job==='Vapaa')s.open('heroes');
    else if(job==='Vapaa'||job==='Kartalla') s.send(job==='Vapaa'?'leader':'hero',i);
    else s.open('hero',i);
  });
  const line=font*1.14, bottom=y+h-line*(detail?2:1);
  const width=Math.min(w-6,(bottom-y-6)*512/720), height=width*720/512;
  const mid=x+w/2, a=mid-width/2, b=bottom-height-3;
  if (current || hot) {
    c.save(); c.shadowBlur=9*Math.abs(c.getTransform().a);
    c.shadowColor=hot?'#ffcd72':'#e19b46';
    box(c,a-1,b-1,width+2,height+2,'#170f19',hot?'#fff8cd':gradient(c,b,height,metal),2.3,width*.058);
    c.restore();
  }
  u.face(i,true,a,b,width,null);
  label(c,leader.name,mid,bottom+line*.52,font,w-3,current?gilt:ivory,true);
  if(detail) label(c,current?leader.stats.role:job,mid,bottom+line*1.46,font*.8,w-5,current?ivory:gilt);
}
function otherHeroes(g){
  return leaders.map((_,i)=>i).filter(i=>i!==g.leader && hero43(g,i))
    .sort((a,b)=>Number(role(g,b)==='Kartalla')-Number(role(g,a)==='Kartalla')).slice(0,2);
}
function hand(ui) {
  const {c,s,hit}=ui, active=s.g.leader, others=otherHeroes(s.g);
  heading(c,'SANKARIT',465,117);
  hit(20,448,392,32,'Sankarit ja tehtävät',()=>s.open('heroes'));
  heroTile(ui,others[0],13,518,122,222,21,true);
  heroTile(ui,active,136,480,160,260,21,true);
  heroTile(ui,others[1],297,518,122,222,21,true);
}
function emblem(c,id,x,y,color) {
  const paths={
    attack:'M-8 7 L-4 3 -8 0 -7 -2 -3 0 5 -9 10 -10 8 -4 0 3 2 7 0 8 -3 5 -6 9 Z',
    shield:'M-9 -7 L0 -10 9 -7 Q10 6 0 10 Q-10 6 -9 -7Z M0 -6 L0 6 Q6 3 6 -5Z',
    vitality:'M0 9 C-19 -3 -5 -14 0 -6 C5 -14 19 -3 0 9Z',
    speed:'M1 -10 L-8 2 -1 2 -4 10 9 -3 2 -3 6 -10 Z',
    critical:'M0 -10 L3 -3 9 -6 6 0 10 4 3 4 0 10 -3 4 -9 6 -5 0 -10 -4 -3 -3Z',
    dodge:'M-10 7 Q-9 -12 10 -9 Q11 8 -6 6 L6 -5 Z',
    hour:'M-9 -12 H9 V-9 H-9Z M-9 12 H9 V9 H-9Z M-7 -8 H7 Q6 -2 2 0 Q7 4 7 8 H-7 Q-7 4 -2 0 Q-6 -2 -7 -8 Z M-5 -7 Q-4 -1 0 -1 Q4 -1 5 -7 Z M0 1 Q-4 3 -5 7 H5 Q4 3 0 1Z',
  };
  c.save(); c.translate(x,y); const p=new Path2D(paths[id]);
  c.lineWidth=1.6; c.strokeStyle='#150c18'; c.stroke(p); c.fillStyle=color; c.fill(p,'evenodd');c.restore();
}
function movement({c,s,hit,over,largeText}) {
  const g=s.g, max=budget(g), ap=!max?0:s.walk?Math.max(0,s.walk.ap-s.walk.spent):g.ap;
  const hot=over(305,750,111,58);
  box(c,9,746,414,133,gradient(c,746,133,patina),'#7a5a4a',1.4,2);
  const horse=new Path2D('M19 794 Q20 781 29 776 L24 777 Q26 769 39 767 L35 765 L44 764 L43 759 L48 763 L52 759 L51 765 L57 778 L53 782 L48 778 L42 776 Q39 781 49 790 L47 794 Z M45 769 L49 769 L47 771 Z M25 790 Q26 779 38 773 Q30 779 25 790');
  c.strokeStyle='#170f1b';c.lineWidth=2.8;c.stroke(horse);
  c.fillStyle=gradient(c,758,36,metal);c.fill(horse,'evenodd');
  label(c,`Liike   ${ap} / ${max} LP`,175,766,largeText?20:18,213);
  box(c,65,782,225,15,'#100c18',gradient(c,782,15,metal),2,7.5);
  if(ap) {
    const w=221*Math.min(ap/max,1);
    const fill=c.createLinearGradient(67,0,67+w,0);
    fill.addColorStop(0,'#287a54'); fill.addColorStop(.8,'#97d674'); fill.addColorStop(1,'#ffec85');
    box(c,67,784,w,11,fill,null,0,5);
    box(c,69,785,Math.max(1,w-4),3,'#fffffe5c');
  }
  box(c,304,754,111,49,'#321822',gradient(c,754,49,metal),2.6,9);
  box(c,307,757,105,43,gradient(c,757,43,hot?['#fffbd1','#ffeaa4','#ffcb63']:['#fff0b0','#eab963','#b57437']),'#ffedb2',1.8,7);
  emblem(c,'hour',323,779,'#5b2b18');
  c.fillStyle='#301317'; c.font='bold 16px "Segoe UI",sans-serif';
  c.fillText('LOPETA',370,770,67); c.fillText('VUORO',370,787,67);
  hit(300,748,118,60,'Lopeta vuoro',()=>s.send('endday'));
  const h=hero43(g,g.leader)?.stats;
  if(!h){
    label(c,'Valitse retkisankari',216,842,18,376,gilt);
    hit(16,810,400,64,'Valitse retkisankari',()=>s.open('heroes'));
    return;
  }
  const stats=[['attack','Hyökkäys','#ffda94'],['shield','Kilpi','#d6e3f6'],['vitality','HP','#ff867c'],
    ['speed','Nopeus','#ffdc72'],['critical','Kriittinen','#dd98ff'],['dodge','Väistö','#95e8ae']];
  stats.forEach(([key,name,color],j)=>{
    const x=18+(j%3)*133, y=j<3?812:843;
    box(c,x,y,129,27,'#17121f','#554354',1.4,5);
    emblem(c,key,x+14,y+14,color);
    label(c,`${name} ${h[key]}${j>3?' %':''}`,x+76,y+13,largeText?18:16,99);
  });
  hit(16,810,400,64,'Komentaja',()=>s.open('hero',g.leader));
}
function roster(s) {
  const {g}=s;
  const deployed=g.army.map(i=>({i,n:size(g,i)}));
  // Trained copies above the field cap stay at home, never in two armies.
  const reserve=cards.map((_,i)=>({i,n:g.realm42 ? reserve42(g,i) : trained(g,i)-(g.army.includes(i)?size(g,i):0)})).filter(o=>o.n>0);
  const pages=Math.max(1,Math.ceil(reserve.length/4)), page=(s.reservePage36||0)%pages;
  return {deployed,reserve:reserve.slice(page*4,page*4+4),pages,page,next:()=>{s.reservePage36=(page+1)%pages;}};
}
function troop({c,s,u,cardHit},{i,n},home,x,y,w,h,font,showName) {
  const name=cards[i].name;
  const hot=cardHit(x,y,w,h,i,false,(home?(s.g.realm42?'Reservi · ':'Varuskunta · '):'')+name,()=>s.open('card',i));
  font=Math.min(font,h*.61,w*.53);const bottom=y+h-(showName?font*1.15:0), countW=Math.min(w,font*2.15), countH=font*1.27;
  c.save(); box(c,x,y,w,h,'#16111b'); c.clip();
  u.sprite(i,x,y,w,bottom-y,true);
  c.fillStyle=gradient(c,bottom-countH,h-(bottom-y)+countH,['#130e1b00','#17121e66','#0f0b15']);
  c.fillRect(x,bottom-countH,w,y+h-bottom+countH);
  box(c,x+w-countW,bottom-countH,countW,countH,home?'#221333ec':'#0b0714da',home?'#b699cf':'#b29466',1,4);
  label(c,'×'+n,x+w-countW/2,bottom-countH/2,font,countW-3,!n?'#ff8a75':home?'#e7d4ff':ivory);
  if(showName)label(c,name,x+w/2,bottom+font*.56,font*.9,w-6);
  c.restore(); border(c,x,y,w,h,hot);
}
function army(ui) {
  const {c,s,hit,largeText}=ui,{deployed,reserve,pages,page,next}=roster(s);
  heading(c,s.g.realm42?'JOUKOT  /  RESERVI':'JOUKOT  /  VARUSKUNTA',895,225);
  hit(15,879,325,28,'Sotajoukko',()=>s.open('cards'));
  const span=400/Math.max(4,deployed.length);
  deployed.forEach((unit,j)=>troop(ui,unit,false,16+span*j+3,910,span-6,88,largeText?19:17,span>=74));
  reserve.forEach((unit,j)=>troop(ui,unit,true,21+100*j,1012,90,88,largeText?19:17,true));
  if(!reserve.length)label(c,'Ei koulutettua reserviä',216,1052,19,376,gilt);
  if(pages>1) {
    box(c,356,881,60,26,'#392c42','#95734b',1.2,5);
    label(c,`${page+1}/${pages} ›`,386,894,17,51,gilt);
    hit(349,878,70,30,'Seuraava reservi',next);
  }
}
function calendar({c,s,hit,largeText}) {
  const d=s.g.day-1, month=Math.floor(d/28)+1,week=Math.floor(d%28/7)+1,day=d%7+1;
  box(c,4,1108,424,43,gradient(c,1108,43,['#32101a','#551d29','#2e101a']),gradient(c,1108,43,metal),3,1);
  const frame=image('sidebar36-frame');
  if(frame) for(const x of [0,380])c.drawImage(frame,x,348,52,44,x,1108,52,44);
  label(c,`Kuukausi ${month}   ·   Viikko ${week}   ·   Päivä ${day}`,216,1129,largeText?20:18,344,'#ffebbf');
  hit(5,1109,422,42,'Päiväkirja',()=>s.open('report'));
}
// On a phone the rail stays docked. Reflow the hand and both ranks into
// two rows instead of shrinking the desktop text or covering the map.
function compact(ui,w,H,top,mapWidth) {
  const {c,s,u,hit}=ui, {g}=s, tall=H>4*w, short=H<510;
  const pad=Math.min(9,w*.065), inner=w-2*pad, mid=w/2;
  const font=Math.min(17,Math.max(11,w*.102),H*.034);
  const row=Math.min(43,H*.057), foot=H-row;
  const strip=(y,h,title,fn,key=title,tone=0,x=pad)=>{
    const width=w-pad-x;
    u.plate(x,y,width,h,ui.over(x,y,width,h)?2:tone);
    label(c,title,x+width/2,y+h/2,font,width-14,gilt,true);
    hit(x,y,width,h,key,fn);
  };
  const split=mapWidth<w;
  if(split) {
    strip(4,top/2-5,'Kaupungit',()=>s.open('places'),'Kaupungit',0,mapWidth+3);
    strip(top/2+1,top/2-5,'Sankarit',()=>s.open('heroes'),'Sankarit ja tehtävät',0,mapWidth+3);
  } else strip(top+2,row-3,'Kaupungit',()=>s.open('places'));
  const active=g.leader, others=otherHeroes(g);
  const start=split?top+2:top+row, handH=H*(tall ? .29 : .24);
  if(tall) {
    heroTile(ui,active,pad,start,inner,handH*.62,font*1.14);
    [others[0],others[1]].forEach((i,j)=>heroTile(ui,i,pad+inner*j/2,start+handH*.62,inner/2,handH*.38,font));
  } else {
    [others[0],active,others[1]].forEach((i,j)=>{
      const dy=j===1?0:handH*.12;
      heroTile(ui,i,pad+inner*j/3,start+dy,inner/3,handH-dy,font);
    });
  }
  const max=budget(g), ap=!max?0:s.walk?Math.max(0,s.walk.ap-s.walk.spent):g.ap;
  const move=start+handH, info=row*(short?1:1.75);
  label(c,`${ap} / ${max} LP`,mid,move+row*.36,font,inner,gilt);
  u.bar(pad,move+row*.68,inner,max?ap/max:0);
  const st=hero43(g,active)?.stats;
  if(!short && st) {
    ['attack','shield','vitality'].forEach((key,j)=>{
      const x=pad+inner*j/3, y=move+row*1.36;
      c.save(); c.translate(x+inner*.053,y); c.scale(font/22,font/22);
      emblem(c,key,0,0,['#ffda94','#d6e3f6','#ff867c'][j]); c.restore();
      label(c,st[key],x+inner*.218,y,font,inner*.205);
    });
  }
  if(st)hit(pad,move,inner,info,'Komentaja',()=>s.open('hero',active));
  else hit(pad,move,inner,info,'Valitse retkisankari',()=>s.open('heroes'));
  const end=move+info, buttonH=short?row*1.55:row;
  strip(end,buttonH,'Lopeta vuoro',()=>s.send('endday'),'Lopeta vuoro',1);
  const armyY=end+buttonH, rank=(foot-armyY)/2, head=Math.min(rank*.30,row*.86);
  const {deployed,reserve,pages,page,next}=roster(s);
  const columns=tall?2:4;
  [deployed,reserve].forEach((items,r)=>{
    const y=armyY+r*rank, title=r?'Reservi':'Joukot';
    const cols=items.length>4 ? (tall?3:inner>=260?items.length:4) : columns;
    const dx=inner/cols,dy=(rank-head)/Math.ceil(Math.max(4,items.length)/cols);
    const more=r && pages>1;
    label(c,more?`${title}  ${page+1}/${pages} ›`:title,mid,y+head*.5,font,inner,r?'#e7c5ff':gilt,true);
    hit(pad,y,inner,head,more?'Seuraava reservi':'Sotajoukko',more?next:()=>s.open('cards'));
    items.forEach((unit,j)=>{
      const x=pad+(j%cols)*dx, a=y+head+Math.floor(j/cols)*dy;
      troop(ui,unit,r,x+2.5,a+2.5,dx-5,dy-5,Math.min(font,dy*.36),dx>65 && dy>55);
    });
    if(!items.length) label(c,'—',mid,y+rank*.6,font,inner);
  });
  strip(foot+1,row-4,'Päivä '+g.day,()=>s.open('report'),'Päiväkirja');
}
export function sidebar(s,u) {
  const {W,H,c}=u, w=sidebarWidth(W,H), left=W-w, full=fullRail(W,H);
  const scale=full?H/1152:1, ui=layout(s,u,left,scale);
  s.sideOpen=false;
  s.hover37=null;
  u.hit(left,0,w,H,'',()=>{});
  c.save(); c.beginPath(); c.rect(left,0,w,H); c.clip();
  c.imageSmoothingEnabled=true; c.imageSmoothingQuality='high';
  c.save(); c.translate(left,0); c.scale(w/432,scale);
  backing(c,432,H/scale); c.restore();
  const mapWidth=!full && w>H*.415 ? Math.floor(w*.5) : w;
  const mapScale=Math.min(mapWidth/432,H/(full?1152:1640));
  compass(s,u,left+mapWidth/2,177*mapScale,mapScale,mapWidth);
  c.translate(left,0); c.scale(scale,scale);
  if(full) {
    paintTowns(ui); hand(ui); movement(ui); army(ui); calendar(ui);
  } else compact(ui,w,H,342*mapScale,mapWidth);
  c.restore();
  preview(ui,left);
}