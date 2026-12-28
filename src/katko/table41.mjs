import {woodenAction62,inlay62} from './inlay62.mjs';
import {armsArt49} from './armsArt49.mjs';
import {engineSlot59} from './engineSlot59.mjs';
import {fallen51} from './revival51-state.mjs';
import {commander49} from './artillery49.mjs';
import {leaders} from './combat.mjs';
import {role} from './idle.mjs';
import {gold,light,mint,mute} from './ink35.mjs';
import {icon,rule} from './ornament36.mjs';
import {surface42,plate,over,bind,center,mid,emboss,gradient,metal} from './table42.mjs';
import {tools45} from './tools45.mjs';
import {cityLayout46} from './city46layout.mjs';
import {rankBar46,away47} from './city46.mjs';
export {hand41} from './hand41.mjs';
function journal(s,u,v){
 const {log}=v,{c,txt}=u;
 if(v.city46){
   // The shared journal normally folds the map panel. The town restores
   // that flag each frame, so close its own popup instead.
   if(s.cityLog40&&s.log38){
     const close=s.areas.findLast(a=>a.title==='Pienennä loki');
     if(close)close.fn=()=>{s.cityLog40=false};
   }
   const mark=log.w>=68?21:0;
   emboss(c,log,over(s,log)||s.cityLog40);
   if(mark)icon(c,'log',log.x+16,mid(log),16);
   txt('Loki',center(log)+mark/2,mid(log),Math.min(17,log.h*.54),gold,'center',log.w-mark-7,true);
   return;
 }
 const q=[...new Set([...(s.log||[]),...(s.g.news||[])])];
 if(!q.length)q.push(`Päivä ${s.g.day}   ·   ${s.g.mines.length} kaivosta`);
 const f=Math.min(18,Math.max(12,log.w*.054)),line=f*1.35;
 const n=Math.min(q.length,Math.floor((log.h-7)/line)-1);
 plate(c,log,over(s,log)?'#40232cec':'#1c0d12df',metal(c,log.y,log.h));
 const titleY=log.y+(n>0?line*.77:log.h/2);
 icon(c,'log',log.x+16,titleY,16);
 txt('Tapahtumaloki',log.x+29,titleY,f*1.19,gold,'left',log.w-51,true);
 txt('›',log.x+log.w-13,titleY-1,19,gold,'center');
 if(n>0)rule(c,log.x+8,titleY+line*.58,log.w-16);
 for(let i=0;i<n;i++){
   const max=Math.floor((log.w-24)/(f*.52)), msg=String(q[i]);
   txt('·  '+(msg.length>max?msg.slice(0,max-1)+'…':msg),log.x+9,titleY+line*(i+1.23),f,i?mute:light,'left',log.w-18);
 }
}
function captains(s,u,v,list){
 const {c,txt}=u,{heroes,swap,fold,phone,short,reserve}=v;
 const {post,castleId,groups}=list, prints=[];
 const g=s.g,castle=s.seats42?.find(t=>t.id===castleId)?.name;
 const ids=[post?.guard??g.gate,g.leader];
 if(!v.city46&&!post&&ids[0]==null)ids[0]=leaders.findIndex((h,i)=>h&&i!==g.leader&&role(g,i)==='Vapaa');
 for(const [j,id] of ids.entries()){
  if(v.rows[j].hidden){away47(s,u,v);continue}
  const r=heroes[j],name=leaders[id]?.id!=='vacant'&&leaders[id]?.name,angle=phone?-.084:j?.09:-.09;
  const header=v.rows[j].header,roleName=j?'Retki':'Linna',key=j?'scout':'guard';
  const f=Math.min(24,header.h*.73),color=j?mint:gold;
  const amount=groups[j].reduce((n,p)=>n+p.n,0);
  const count=groups[j].length+'/7 · '+amount+(header.w>=215?' yksikköä':'');
  const cx=center(header),cy=mid(header);
  if(v.city46)rankBar46(s,u,header,roleName,groups[j].length,amount);
  else if(!phone){
    const x=Math.min(header.x,r.x);
    plate(c,{x:x+2,y:header.y,w:r.w+header.w-4,h:header.h-1},gradient(c,header.y,header.h,'#4e291c','#271318'),'#e8b36a',7);
  }
  if(!v.city46){
    txt(roleName,cx-7,cy,f,color,'right',header.w*.35,true);
    txt('◆',cx,cy,f*.43,color,'center');
    txt(count,cx+8,cy,f*.75,light,'left',header.w*.47);
    txt(name||'Valitse',center(r),cy,f*.89,gold,'center',r.w-6,true);
  }
  const use=()=>{
    s.exchange40=null;s.reserveOpen43=false;
    if(g.strategy46&&fallen51(g,id))return s.open('revive51');
    if(post)s.open('heroSeat43',key,castleId);
    else if(name)s.open('hero',id);else s.open('heroes');
  };
  const title=name||'Valitse sankari · '+roleName;
  const hit=v.city46?r:{...r,y:header.y,h:r.y+r.h-header.y};
  if(v.city46)u.hit(hit.x,hit.y,hit.w,hit.h,title,use,r.contains);
  else bind(u,hit,title,use);
  prints.push({r,id,hero:true,empty:!name,angle,hot:v.city46?r.contains(s.mx,s.my):over(s,hit),key:'hero'+j+'-'+id,title,use,role:roleName,castle,hit:s.areas.at(-1)});
 }
 const allowSwap=!v.away47&&!(g.strategy46&&ids.some(i=>i!=null&&fallen51(g,i)));
 const swapHot=allowSwap&&over(s,swap);
 if(allowSwap)bind(u,swap,'Vaihda sankareita',()=>{
   if(s.busy||s.swapStart44!=null)return;
   s.exchange40=s.overCard41=null;s.reserveOpen43=false;
   if(!post||post.guard==null||post.scout==null)return s.open('heroes',castleId);
   s.send('swap43',castleId,null,()=>{if(!s.reduce)s.swapStart44=performance.now()});
 });
 if(swapHot)s.tip=(castle?castle+' · ':'')+'Vaihda sankarit joukkoineen';
 if(fold){
   plate(c,fold,over(s,fold)?'#59384c':'#211017ec',metal(c,fold.y,fold.h),7);
   txt(phone||short?'⌄ Kutista':'⌄  Kutista kortit',center(fold),mid(fold),Math.min(16,fold.h*.57),light,'center',fold.w-7);
   bind(u,fold,'Pienennä',()=>{s.fold40=true;s.exchange40=null;s.reserveOpen43=false});
 }
 const open=s.reserveOpen43,hot=over(s,reserve);
 if(v.city46&&hot)s.tip='';
 if(v.city46)inlay62(c,reserve,hot||open,'wine');else emboss(c,reserve,hot||open);
 if(v.city46){
   const f=Math.min(18,reserve.h*.51),cy=mid(reserve);
   // Two brass sockets beside the reserve, clear of the fanned Hero faces.
   const edge=Math.max(...heroes.map(r=>r.x+r.w));
   const w=Math.min(172,reserve.x-edge-12);
   if(w>=90&&!v.away47&&post&&!fallen51(g,g.leader)){
     const tab={...reserve,w,x:reserve.x-w-5};
     const id=commander49(g),n=g.strategy46?.catapults?.filter(k=>k===id).length??0;
     const d=Math.min(tab.h*.50,w*.117);
     inlay62(c,tab,over(s,tab));
     const picture=w>=131?tab.h*.85:0;
     if(picture)armsArt49(c,tab.x+picture/2+5,cy,picture,'engine49');
     txt('Katapultit',tab.x+picture+7,cy,f,gold,'left',w-2*d-22-picture,true);
     for(let slot=0;slot<2;slot++){
       const x=tab.x+w-8-d-(1-slot)*(d+4);
       plate(c,{x,y:cy-d/2,w:d,h:d},n>slot?'#aa4425':'#130e10',metal(c,cy-d/2,d),2);
       txt(n>slot?'◆':'+',x+d/2,cy,d*.85,n>slot?light:gold,'center',d-1,true);
     }
     bind(u,tab,'Katapultit · '+n+'/2',()=>{
       s.exchange40=s.overCard41=null;s.reserveOpen43=false;s.open('engine49',id,castleId);
     });
   }
   txt(open?'Reservi ↓':'Reservi ↑',reserve.x+reserve.w*.39,cy,f,open?mint:gold,'center',reserve.w*.66,true);
   txt(list.home,reserve.x+reserve.w*.84,cy,f,light,'center',reserve.w*.22);
 }else{
   const label=(open?'▾ ':'▴ ')+'Reservi · '+list.home;
   txt(label,center(reserve),mid(reserve),Math.min(21,reserve.h*.47,reserve.w*.16),open?mint:gold,'center',reserve.w-9,true);
 }
 bind(u,reserve,'Reservi',()=>{
   s.reserveOpen43=!s.reserveOpen43;s.overCard41=null;s.focus=-1;
   if(s.exchange40?.from===-1)s.exchange40=null;
   if(s.reserveOpen43&&!v.city46)s.cityLog40=false;
 });
 return {prints,swapHot,allowSwap};
}
function drawer43(s,u,v,list,page,pages){
 const {drawer:r,dHead:h}=v,{c,txt}=u;
 const y=r.y+h/2;
 c.save();c.shadowColor='#120712d9';c.shadowBlur=14;
 plate(c,r,gradient(c,r.y,r.h,'#4c2b31','#22121d','#30171f'),metal(c,r.y,r.h),9);c.restore();
 plate(c,{x:r.x+3,y:r.y+3,w:r.w-6,h:r.h-6},null,'#e1ae6645',6);
 // The whole drawer consumes input, including spaces between the prints.
 bind(u,r,'',()=>{s.exchange40=null});
 const right=r.x+r.w-5,btn=Math.min(44,h,r.w*.1);
 const close=()=>{s.reserveOpen43=false;s.exchange40=null;s.overCard41=null;s.focus=-1};
 function control(x,title,glyph,fn){
   const a={x,y:r.y,w:btn,h};
   if(over(s,a))plate(c,a,'#ffd07229');
   txt(glyph,center(a),y,Math.min(27,h*.75),gold,'center');bind(u,a,title,fn);
 }
 control(right-btn,'Sulje reservi','×',close);
 if(pages>1){
   txt(`${page+1}/${pages}`,right-btn*2.6,y,15,light,'center',btn*1.1);
   for(const dir of [-1,1])control(right-btn*(dir<0?4.2:2),dir<0?'Edellinen reservi':'Seuraava reservi',dir<0?'‹':'›',()=>{
     s.reserve40=(page+dir+pages)%pages;s.overCard41=null;
     if(s.exchange40?.from===-1)s.exchange40=null;
   });
 }
 const text=(list.home?`Reservi · ${list.home} valmista`:'Tyhjä reservi · + Värvää')+(list.queue?` · ${list.queue} jonossa`:'');
 txt(text,r.x+13,y,Math.min(20,h*.5),gold,'left',r.w-22-btn*(pages>1?4.2:1),true);
 rule(c,r.x+12,r.y+h-2,r.w-24);
}
export function table41(s,u,v,list,page,pages){
 if(s.g.strategy46){v.logOpen=false;cityLayout46(v)}
 surface42(s,u,v);
 if(v.folded){
   const {x,y,w,h}=v.fold;
   const show=()=>{s.fold40=false};
   if(s.g.strategy46)woodenAction62(s,u,v.fold,'Avaa kokoonpano',show);
   else u.button(x,y,w,h,'Avaa kokoonpano',show);
   return;
 }
 journal(s,u,v);
 bind(u,v.log,'Retkiloki',()=>{s.exchange40=null;s.reserveOpen43=false;s.cityLog40=!v.city46||!(s.cityLog40??(u.W>=1050&&u.H>=490))});
 if(!v.city46||!s.layout53||s.reserveOpen43||s.m)tools45(s,u,v);
 const table=captains(s,u,v,list);
 if(v.city46)engineSlot59(s,u,v,list);
 if(s.reserveOpen43)drawer43(s,u,v,list,page,pages);
 return table;
}
