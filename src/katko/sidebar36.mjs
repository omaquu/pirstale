import {panel53,offset53} from './layout53.mjs';
import { image, ink, surface } from './ink35.mjs';
import { reserve42 } from './roster42.mjs';
import { cards } from './combat.mjs';
import { hero43 } from './force35.mjs';
import { registerCommanderFx43 } from './commanderFx43.mjs';
import { budget } from './travel35.mjs';
import { icon, resource } from './ornament36.mjs';
import { houseArt36, townPlate40 } from './town35.mjs';
import { compass } from './sidebar36-map.mjs';
import { rail44 } from './sidebar36-data.mjs';
import { mapHud46, paintDay51 } from './mapHud46.mjs';
import { expeditionWidth } from './sidebar60-layout.mjs';
import { paintSky60, skyHint60 } from './sidebar60-navigation.mjs';

// The hosted HUD also boots on a resumed battle, before the first map draw.
if(globalThis.document?.querySelector?.('meta[name=katko43]'))registerCommanderFx43();

// Layout units match the supplied 432 × 1152 metalwork. All hit rectangles use CSS pixels.
const fullRail = (W,H) => H>=640 && W>=1.25*H;
export function sidebarWidth(W,H,strategy=false) {
  if(strategy)return expeditionWidth(W,H);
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
function border(c,x,y,w,h,hot) {
  box(c,x-1,y-1,w+2,h+2,null,'#0e0716',3,8);
  box(c,x,y,w,h,null,hot?'#ffeb99':gradient(c,y,h,metal),hot?3.5:2,7);
  box(c,x+2,y+2,w-4,h-4,null,'#321c26',1.2,5);
}
const mint='#afe5cc', lilac='#e5cbff';

// Collect logical hits with the print, never the live pointer. The HUD clears
// its hit list each redraw, even when the underlying campaign did not change.
function layout(s,u,view) {
  const hits=[];
  const hit=(x,y,w,h,title,fn,card)=>hits.push({x,y,w,h,title,fn,card});
  return {c:u.c,s,u,view,hits,hit};
}
function pointer(s,u,layer,left,scale) {
  const mx=(s.mx-left)/scale,my=s.my/scale;
  let hot;
  for(const a of layer.hits) {
    const {x,y,w,h,title,fn}=a;
    u.hit(left+x*scale,y*scale,w*scale,h*scale,title,fn);
    if(mx>=x && mx<x+w && my>=y && my<y+h)hot=a;
  }
  if(!hot || s.attack38 || s.m || s.model)return;
  const {x,y,w,h,card}=hot;
  if(hot.title==='Vuorokaudenaika')skyHint60(s,u);
  u.c.save();
  u.c.translate(left,0);u.c.scale(scale,scale);
  box(u.c,x+1,y+1,w-2,h-2,'#ffecaa0c','#ffe59d',1.8,5);
  u.c.restore();
  if(card){
    s.hover37=card;
    preview({c:u.c,s,u,preview:{y:(y+h/2)*scale,dx:2*(mx-x)/w-1,dy:2*(my-y)/h-1}},left);
  }
}
function preview({c,s,u,preview},left) {
  if (!preview) return;
  const {dx:shift,dy}=offset53(s,'sidebar');
  const right=-shift>left+shift, space=right?-shift:left+shift;
  const {id,hero}=s.hover37, gap=Math.min(14,space*.04,u.H*.03);
  const w=Math.floor(Math.min(512,(u.H-gap*2)*512/720,space-gap*2));
  if (w<1) return;
  const h=w*720/512, x=right?u.W+gap:left-gap-w, y=Math.max(gap,Math.min(preview.y+dy-h/2,u.H-gap-h))-dy;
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
function cityStatus(seat) {
  if(seat.siege)return 'Piiritys';
  if(seat.building)return `${seat.building==='walls'?'Muuri':'Rakennustyö'} ${Math.floor(seat.progress*100)} %`;
  return seat.ward?'Suojavala':'';
}
function visit({s,view:{seat}}) {
  if(s.g.owners[seat.id]!=='player')return;
  if(seat.siege)s.open('defend');
  else if(seat.id===s.g.home)s.swap();
  else s.open('district43',seat.id);
}
function stepCity({s,view:{cities,seat}},delta) {
  const i=cities.findIndex(p=>p.id===seat.id);
  s.railCity44=cities[(i+delta+cities.length)%cities.length].id;
  s.focus=-1;
}
function city(ui) {
  const {c,s,view:{cities,seat,mines},hit}=ui;
  if(!seat)label(c,'Ei omia kaupunkeja',216,348,24,370,gilt,true);
  else {
    const many=cities.length>1, w=many?334:398, mid=17+w/2;
    c.save();box(c,17,294,w,112,'#291929');c.clip();
    const bg=townPlate40(seat.people);
    if(bg)c.drawImage(bg,0,0,bg.width,bg.width*112/398,17,294,398,112);
    houseArt36(c,seat.people,'castle',seat.level,11,296,134,115);
    const fade=c.createLinearGradient(17,0,17+w,0);
    fade.addColorStop(0,'#1c122200');fade.addColorStop(.24,'#1c132434');
    fade.addColorStop(.42,'#1e1422ec');fade.addColorStop(1,'#140e1efc');
    c.fillStyle=fade;c.fillRect(17,294,w,112);
    const x=mid+60, span=w-132, status=cityStatus(seat);
    label(c,`OMAT KAUPUNGIT${many?'   '+(1+cities.findIndex(p=>p.id===seat.id))+'/'+cities.length:''}`,x,311,16,span,gilt);
    label(c,seat.name,x,342,32,span,ivory,true);
    label(c,`${seat.type} T${seat.level}   ·   Muuri ${seat.walls}/3`,x,status?368:379,20,span,gilt);
    if(status)label(c,status,x,390,18,span,seat.siege?'#ff9b86':mint);
    if(seat.building){c.fillStyle=gilt;c.fillRect(17,401,w*seat.progress,5)}
    c.restore();border(c,17,294,w,112);
    hit(17,294,w,112,seat.name,()=>visit(ui));
    if(many)for(const d of [-1,1]){
      const y=d<0?294:353;
      ui.u.plate(358,y,57,53);
      label(c,d<0?'‹':'›',386,y+23,39,42,gilt,true);
      hit(358,y,57,53,d<0?'Edellinen kaupunki':'Seuraava kaupunki',()=>stepCity(ui,d));
    }
  }
  const count=mines.ore+mines.shards+mines.cave;
  icon(c,'mine',34,433,24,gilt);
  label(c,'Tuotantokohteet',131,432,19,161,gilt);
  if(!count)label(c,'Ei omistuksessa',311,432,18,172,'#cec3c9');
  else for(const [j,key] of ['ore','shards','cave'].entries()) {
    const x=236+61*j;
    resource(c,key==='cave'?'crystal':key,x,432,34);
    label(c,mines[key],x+27,432,19,28,mines[key]?ivory:'#c4b8be');
  }
  label(c,'›',405,431,26,16,gilt,true);
  hit(16,410,400,44,'Tuotantokohteet',()=>s.open('production'));
}
function heroTile(ui,member,x,y,w,h,font) {
  const {s,c,u,hit,view:{seat}}=ui,{id,job,leader}=member;
  const guard=job==='guard', role=guard?'Puolustaja':'Retkeläinen';
  const color=guard?gilt:mint,mid=x+w/2;
  if(!seat)return;
  const line=font*1.28;
  if(w>font*7.2)icon(c,guard?'shield':'compass',mid-font*2.88,y+line/2,font*.97,color);
  label(c,role,mid+(w>font*7.2?font*.57:0),y+line/2,font,w-3,color);
  if(!leader){
    const assign=()=>s.open('assign42',job,seat.id);
    icon(c,'hero',mid,y+h*.45,Math.min(w,h)*.35,'#b99978');
    label(c,'+ Nimeä',mid,y+h*.75,font,w-4,gilt);
    hit(x,y,w,h,'Nimeä '+role.toLowerCase(),assign);
    return;
  }
  const width=Math.min(w-6,(h-2*line-6)*512/720), height=width*720/512;
  const a=mid-width/2,b=y+(h-height)/2;
  if(id===s.g.leader)box(c,a-2,b-2,width+4,height+4,null,gradient(c,b,height,metal),2.6,width*.063);
  u.face(id,true,a,b,width,null);
  label(c,leader.name,mid,y+h-line/2,font*1.11,w-5,ivory,true);
  hit(x,y,w,h,leader.name,()=>{
    const g=s.g,live=hero43(g,id);
    if(!live||live.instance!==leader.instance||g.owners[seat.id]!=='player'||
        !g.posts42.some(p=>p.id===seat.id&&p[job]===id))return;
    if(!guard && id!==g.leader)s.send('hero',id);
    else s.open('heroSeat43',job,seat.id);
  },{id,hero:true});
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
// Movement and the day clock are live; neither belongs in the cached print.
function drawMeter(s,u,meter){
  const {c}=u,{active,max,move,info,font,pad,inner}=meter;
  const ap=active&&s.walk?Math.max(0,s.walk.ap-s.walk.spent):meter.ap;
  if(move!=null){
    if(s.g.strategy46){
      const wide=inner>=138,mid=move+info*.35;
      if(wide){
        icon(c,'compass',pad+font*.7,mid,font*1.24,gilt);
        label(c,'Keskitä',pad+font*1.7+inner*.14,mid,font*.94,inner*.28,gilt);
      }
      const value=String(ap).replace('.',',');
      label(c,`${value} / ${max} LP`,pad+inner*(wide?.745:.5),mid,font*1.05,inner*(wide?.49:1),mint);
      const y=move+info*.64,h=Math.max(5,info*.2);
      box(c,pad,y,inner,h,'#120805',gradient(c,y,h,metal),1.3,2);
      // One notch per point; fill continuously so roads can cost half a notch.
      if(ap>0)box(c,pad+1,y+1,(inner-2)*Math.min(ap/max,1),h-2,
        gradient(c,y,h,['#edffb9','#90db9a','#278463']),null,0,1);
      c.fillStyle='#160812b3';
      for(let i=1;i<max;i++)c.fillRect(pad+.5+(inner-2)*i/max,y+1,1,h-2);
    }else{
      label(c,`${active?'':'Valitse '}${ap} / ${max} LP`,pad+inner/2,move+info*.35,font,inner,mint);
      u.bar(pad,move+info*.69,inner,ap/max);
    }
  }else{
    const title=active?'Liike':'Valitse',text=`${title}   ${ap} / ${max} LP`;
    icon(c,active?'compass':'sword',41,766,38,mint);
    label(c,text,175,756,20,214,active?ivory:mint);
    box(c,65,772,225,15,'#100c18',gradient(c,772,15,metal),2,7.5);
    if(ap){
      const w=221*Math.min(ap/max,1);
      const fill=c.createLinearGradient(67,0,67+w,0);
      fill.addColorStop(0,'#287a54');fill.addColorStop(.8,'#97d674');fill.addColorStop(1,'#ffec85');
      box(c,67,774,w,11,fill,null,0,5);
      box(c,69,775,Math.max(1,w-4),3,'#fffffe5c');
    }
  }
}
function movement(ui) {
  const {c,s,hit,view:{scout,seat}}=ui;
  const {g}=s, {id,leader}=scout;
  const active=id===g.leader, max=leader?budget(g,id):0;
  box(c,9,735,414,133,gradient(c,735,133,patina),'#7a5a4a',1.4,2);
  if(leader){
    ui.meter={active,max,ap:scout.ap};
    if(!active)hit(17,738,276,60,'Valitse retkeläinen',()=>s.send('hero',id));
  }else label(c,'Ei retkeläistä',155,767,21,260,gilt);
  box(c,304,743,111,49,'#321822',gradient(c,743,49,metal),2.6,9);
  box(c,307,746,105,43,gradient(c,746,43,['#fff0b0','#eab963','#b57437']),'#ffedb2',1.8,7);
  emblem(c,'hour',323,767,'#5b2b18');
  c.fillStyle='#301317'; c.font='bold 17px "Segoe UI",sans-serif';
  c.fillText('LOPETA',370,758,67); c.fillText('VUORO',370,776,67);
  hit(300,737,118,60,'Lopeta vuoro',()=>s.send('endday'));
  if(!leader){
    if(seat){
      label(c,'Nimeä retkeläinen  ›',216,830,21,376,gilt);
      hit(16,799,400,64,'Nimeä retkeläinen',()=>s.open('assign42','scout',seat.id));
    }
    return;
  }
  const h=leader.stats;
  const stats=[['attack','Hyökkäys','#ffda94'],['shield','Kilpi','#d6e3f6'],['vitality','HP','#ff867c'],
    ['speed','Nopeus','#ffdc72'],['critical','Kriittinen','#dd98ff'],['dodge','Väistö','#95e8ae']];
  stats.forEach(([key,name,color],j)=>{
    const x=18+(j%3)*133, y=j<3?801:832;
    box(c,x,y,129,27,'#17121f','#554354',1.4,5);
    emblem(c,key,x+14,y+14,color);
    label(c,`${name} ${h[key]}${j>3?' %':''}`,x+76,y+13,18,99);
  });
  hit(16,799,400,64,'Komentaja',()=>s.open('hero',id));
}
function ranks({s,view:{guard,scout}}) {
  const reserve=[];
  for(let i=0;i<cards.length;i++){
    const n=reserve42(s.g,i);
    if(n>0)reserve.push({i,n});
  }
  return [
    {title:'Linna',units:guard.units,color:gilt},
    {title:'Retki',units:scout.units,color:mint},
    {title:'Reservi',units:reserve,color:lilac}
  ];
}
function troop({c,s,u,hit},{i,n,rank},row,x,y,w,h,font){
  const name=cards[i].name;
  hit(x,y,w,h,row.title+' · '+name,()=>s.open('card',i),{id:i,hero:false});
  const d=Math.min(font,h*.44,w*.49), cw=Math.min(w,d*2.15), ch=d*1.25;
  c.save();box(c,x,y,w,h,'#16111b');c.clip();
  u.sprite(i,x,y,w,h,true);
  if(rank>1){
    const stars='★'.repeat(rank),span=Math.min(w,d*rank+5);
    box(c,x,y,span,ch,'#1c0c06eb','#dea853',1,3);
    label(c,stars,x+span/2,y+ch/2,d*.94,span-3,'#ffde87');
  }
  box(c,x+w-cw,y+h-ch,cw,ch,'#100b15ee',row.color,1,4);
  label(c,'×'+n,x+w-cw/2,y+h-ch/2,d,cw-2,row.color);
  c.restore();border(c,x,y,w,h);
}
function rank(ui,row,j,x,y,w,h,font,compact=false){
  const {c,s,hit}=ui, {units,title,color}=row;
  const total=units.reduce((n,a)=>n+a.n,0);
  const per=compact?Math.max(2,Math.floor(w/33)):j===2?5:7;
  const pages=Math.max(1,Math.ceil(units.length/per)),page=(s.pages44?.[j]||0)%pages;
  const more=pages>1, visible=units.slice(page*per,(page+1)*per);
  const labelW=compact?w:100,labelH=compact?Math.min(h*.43,24):h;
  const action=more?()=>{(s.pages44??=[])[j]=(page+1)%pages}:()=>s.open('cards');
  hit(x,y,labelW,units.length?labelH:h,more?'Seuraava '+title.toLowerCase():'Sotajoukko',action);
  c.fillStyle='#ad886b55';c.fillRect(x,y,w,1);
  const count=more?`${page+1}/${pages} ›`:total;
  if(compact){
    label(c,`${title} · ${count}`,x+w/2,y+labelH/2,font,w-3,color,true);
  }else{
    label(c,title,x+labelW/2,y+h*.34,22,labelW-8,color,true);
    label(c,more?count:total===1?'1 yksikkö':`${total} yksikköä`,x+labelW/2,y+h*.68,17,labelW-6,ivory);
  }
  x+=compact?0:labelW;w-=compact?0:labelW;
  y+=compact?labelH:0;h-=compact?labelH:0;
  if(!units.length){
    label(c,compact?'—':j===2?'Värvää joukkoja  ›':j?'Ei retkijoukkoa':'Ei varuskuntaa',x+w/2,y+h/2,font,w-12,j===2?gilt:'#c5bcc9');
    if(!compact)hit(x,y,w,h,j===2?'Värvää':'Joukot',()=>s.open(j===2?'train41':'cards'));
    return;
  }
  const dx=Math.min(w/visible.length,h*1.18),dy=Math.min(h,dx*1.35);
  const gap=compact?1.8:3.5;
  visible.forEach((unit,i)=>troop(ui,unit,row,x+gap+dx*i,y+(h-dy)/2+gap,dx-gap*2,dy-gap*2,font));
}
function calendar({c,s,hit}) {
  const d=s.g.day-1, month=Math.floor(d/28)+1,week=Math.floor(d%28/7)+1,day=d%7+1;
  box(c,4,1108,424,43,gradient(c,1108,43,['#32101a','#551d29','#2e101a']),gradient(c,1108,43,metal),3,1);
  const frame=image('sidebar36-frame');
  if(frame) for(const x of [0,380])c.drawImage(frame,x,348,52,44,x,1108,52,44);
  label(c,`Kuukausi ${month}   ·   Viikko ${week}   ·   Päivä ${day}`,216,1129,20,344,'#ffebbf');
  hit(5,1109,422,42,'Päiväkirja',()=>s.open('report'));
}
function compact(ui,w,H,top,mapWidth,rows) {
  const {c,s,u,hit,view:{seat,cities,mines,guard,scout}}=ui;
  const pad=Math.min(8,w*.05),inner=w-2*pad,mid=w/2;
  const font=Math.min(16,Math.max(11,w*.09),H*.033);
  const split=mapWidth<w,tall=H>4*w,row=Math.min(H*.065,40);
  const x=split?mapWidth+2:pad,y=split?4:top+3,width=w-pad-x;
  const head=split?top-4:row*2.35, cityH=head*.64;
  const more=cities.length>1,cityW=width-(more?width*.27:0);
  if(seat){
    const status=cityStatus(seat),h=cityH/(status?3:2);
    box(c,x,y,cityW,cityH,'#312332','#bb9360',1,5);
    label(c,seat.name,x+cityW/2,y+h*.62,font,cityW-8,gilt,true);
    label(c,`${seat.type==='Kylä'?'Kylä':'Linna'} T${seat.level} · M${seat.walls}`,x+cityW/2,y+h*1.45,font*.92,cityW-8);
    if(status)label(c,status.replace('Rakennustyö','Työmaa'),x+cityW/2,y+h*2.34,font*.9,cityW-8,seat.siege?'#ff9b86':mint);
    hit(x,y,cityW,cityH,seat.name,()=>visit(ui));
    if(more){
      u.plate(x+cityW,y,width-cityW,cityH);
      label(c,'›',x+(width+cityW)/2,y+cityH*.45,font*2,width-cityW-5,gilt);
      hit(x+cityW,y,width-cityW,cityH,'Seuraava kaupunki',()=>stepCity(ui,1));
    }
  }else label(c,'Ei kaupunkeja',x+width/2,y+cityH/2,font,width-4,gilt);
  label(c,`Tuotanto · ${mines.ore+mines.shards+mines.cave} ›`,x+width/2,y+head*.82,font,width-2,gilt);
  hit(x,y+cityH,width,head-cityH,'Tuotantokohteet',()=>s.open('production'));
  const start=y+head,foot=H-row,moveH=row*(H<500?2.45:2.8);
  const budgetH=foot-start-moveH,handH=budgetH*(tall?.53:.43);
  [guard,scout].forEach((member,j)=>heroTile(ui,member,pad+(tall?0:j*inner/2),start+(tall?j*handH/2:0),
    tall?inner:inner/2,tall?handH/2:handH,Math.min(font,handH*.145)));
  const move=start+handH,info=moveH*.5,active=scout.id===s.g.leader;
  if(scout.leader){
    ui.meter={active,max:budget(s.g,scout.id),ap:scout.ap,move,info,font,pad,inner};
    hit(pad,move,inner,info,active?'Komentaja':'Valitse retkeläinen',()=>active?s.open('hero',scout.id):s.send('hero',scout.id));
  }else label(c,'Ei retkeläistä',mid,move+info/2,font,inner,gilt);
  u.plate(pad,move+info,inner,info,1);
  label(c,'Lopeta vuoro',mid,move+info*1.5,font,inner-17,gilt,true);
  hit(pad,move+info,inner,info,'Lopeta vuoro',()=>s.send('endday'));
  const dy=(foot-move-moveH)/3;
  rows.forEach((r,j)=>rank(ui,r,j,pad,move+moveH+dy*j,inner,dy,font,true));
  u.plate(pad,foot,inner,row-2);
  label(c,'Päivä '+s.g.day,mid,foot+row/2,font,inner-12,gilt,true);
  hit(pad,foot,inner,row-2,'Päiväkirja',()=>s.open('report'));
}

// rev alone misses passive reinforcement and in-place changes (including a
// transfer on the same square). Do not hash the chart or unrelated inventory.
function stamp(s,w,H,a,d){
  const {g}=s;
  const parts=[w,H,a,d,g.seed,g.home,g.day,g.people,g.level.castle,g.walls,g.leader,g.ready,
    s.railCity44,s.pages44,g.strategy46?.started,s.foldRail52];
  for(const p of g.posts42){
    parts.push(p.id,g.owners[p.id],g.strongholds43?.[p.id],p.ward43,p.work43?.end);
    if(g.strategy46 && p.scout===g.leader){
      parts.push(p.scoutSlots45,g.strategy46.catapults);
      for(const i of g.army)parts.push(p.scoutRanks46?.[i]);
    }
    for(const id of [p.guard,p.scout]){
      const hero=hero43(g,id);
      parts.push(id,hero?.instance,hero?.id);
    }
  }
  for(const h of [g,...g.posts42,...g.wings]){
    parts.push(h.index,h.ap,h.army);
    for(const i of h.army)parts.push(h.troops42[i]);
  }
  for(const id of g.mines)parts.push(id,g.owners[id]);
  for(const job of g.construction)parts.push(job.k,job.end);
  for(const q of g.pending)parts.push(q.at,q.hero);
  parts.push(g.rev,g.last);
  return parts.join('|');
}

// One native-resolution print per HUD. Keep chart, pointer and parallax live;
// do not cache a half-loaded print, or bind old handlers to the next snapshot.
const prints=new WeakMap();
function printRail(s,u,w,scale,top,mapWidth,full,H) {
  const {g}=s,{a,d}=u.c.getTransform();
  const prev=prints.get(s);
  if(prev && (prev.seed!==g.seed||prev.leader!==g.leader))s.railCity44=null;
  const key=stamp(s,w,H,a,d);
  if(prev?.key===key && prev.g===g && prev.loaded)return prev;
  const view=rail44(g,s.railCity44),px=Math.ceil(w*a),py=Math.ceil(H*d);
  const canvas=prev?.canvas.width===px && prev.canvas.height===py?prev.canvas:surface(px,py);
  const local=ink(canvas,{}),ui=layout(s,local,view),{c}=ui;
  const keys=['sidebar36-frame','resources36'];
  c.imageSmoothingQuality='high';
  if(g.strategy46){
    c.setTransform(px/w,0,0,py/H,0,0);
    mapHud46(ui,w,H,{cityStatus,visit,stepCity,troop,emblem});
    keys.push('fort42walnut');
  }else{
    const rows=ranks(ui);
    c.setTransform(px/432,0,0,py/H,0,0);
    backing(c,432,H);
    c.setTransform(px/w*scale,0,0,py/H*scale,0,0);
    if(full){
      city(ui);
      c.fillStyle='#bd985666';c.fillRect(216,467,1,253);
      heroTile(ui,view.guard,18,456,192,273,21);
      heroTile(ui,view.scout,222,456,192,273,21);
      movement(ui);
      rows.forEach((r,j)=>rank(ui,r,j,17,869+j*79,398,79,19));
      calendar(ui);
    }else compact(ui,w,H,top,mapWidth,rows);
  }
  for(const {card} of ui.hits)if(card){
    const leader=card.hero&&hero43(g,card.id);
    keys.push(leader?leader.art42??leader.id:card.id);
  }
  const loaded=keys.every(k=>!ART[k]||image(k));
  const layer={key,g,seed:g.seed,leader:g.leader,canvas,hits:ui.hits,meter:ui.meter,watch:ui.watch,sky:ui.sky,chart:ui.chart,loaded};
  prints.set(s,layer);
  return layer;
}
export function sidebar(s,u) {
  const {W,c}=u, H=s.g.strategy46?Math.min(u.H,1300):u.H;
  const w=sidebarWidth(W,u.H,s.g.strategy46), left=W-w, full=fullRail(W,H);
  const scale=full&&!s.g.strategy46?w/432:1, mapWidth=!full && w>H*.415?Math.floor(w*.5):w;
  const mapScale=full?scale*.84:Math.min(mapWidth/432,H/1640);
  s.sideOpen=false;s.hover37=null;
  panel53(s,u,'sidebar','Retkikunta',{x:left,y:0,w,h:H},(dx,dy)=>{
    u.hit(left,0,w,H,'',()=>{});
    const layer=printRail(s,u,w,scale,342*mapScale,mapWidth,full,H);
    c.save();c.beginPath();c.rect(left,0,w,H);c.clip();
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.drawImage(layer.canvas,left,0,w,H);
    if(s.g.strategy46){
      const {size,width,pad,links}=layer.chart;
      s.nav38={x:left+dx,y:dy,w,h:links};
      compass(s,u,left+width/2,links+size/2+pad,size/328,width);
    }else compass(s,u,left+mapWidth/2,177*mapScale,mapScale,mapWidth);
    if(layer.meter || layer.watch){
      c.translate(left,0);c.scale(scale,scale);
      if(layer.meter)drawMeter(s,u,layer.meter);
      if(layer.watch)paintDay51(s,u,layer.watch);
      if(layer.sky)paintSky60(s,u,layer.sky);
    }
    c.restore();
    pointer(s,u,layer,left,scale);
  });
}