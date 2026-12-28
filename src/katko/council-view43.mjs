import {choices59,compare59,unavailableCard59} from './heroStatus59.mjs';
import {heroTag47} from './city47.mjs';
import {fallen51,revivalLocks51} from './revival51-state.mjs';
import {cards,commanderMoves} from './combat.mjs';
import {force42} from './roster42.mjs';
import {leaders} from './pirstale.mjs';
import {gold,mint,light,mute} from './ink35.mjs';
import {sheet} from './court42.mjs';
import {budget} from './travel35.mjs';
import {choices43,grid43} from './council43.mjs';
import {rule} from './ornament36.mjs';
const aspect=720/512;
const inBox=(s,x,y,w,h)=>s.mx>=x && s.my>=y && s.mx<x+w && s.my<y+h;
const duties={guard:'Linna',scout:'Retki'};
const roleTitle={guard:'puolustaja',scout:'retkijohtaja'};
const memo=new WeakMap();
function options(g,castle,job){
 let v=memo.get(g);
 if(!v||v.castle!==castle||v.job!==job||v.rev!==g.rev||v.jobs!==g.revival51){
   // choices43 shares one gate/pending check across all spare cards. Apply
   // physical reservations per print, not to the entire class of spares.
   const locks=revivalLocks51(g);
   const list=choices43(locks.length?{...g,revival51:[]}:g,castle,job);
   if(locks.length){
     const dead=fallen51(g,g.posts42.find(p=>p.id===castle)?.[job]);
     for(const q of list)if(dead||locks.includes(q.id)){
       q.allowed=false;
       q.reason=fallen51(g,q.id)?'Kaatunut · Majatalo':dead?'Paikka odottaa herätystä':'Majatalo · Varattu';
     }
     list.sort((a,b)=>Number(b.allowed)-Number(a.allowed));
   }
   v={castle,job,rev:g.rev,jobs:g.revival51,list};memo.set(g,v);
 }
 return v.list;
}
function drawPrint(s,u,id,x,y,w){
 const over=inBox(s,x,y,w,w*aspect);
 u.face(id,true,x,y,w,over?undefined:null);
}
function grid(s,u,seat,job){
 const {m,g}=s,{button,hit,txt,plate}=u;
 const eligible=options(g,seat.id,job),free=eligible.filter(q=>q.allowed).length;
 const list=choices59(eligible.slice(),s).sort((a,b)=>Number(!!b.allowed)-Number(!!a.allowed)||Number(!!a.swap)-Number(!!b.swap)||compare59(a,b));
 const d=sheet(s,u,'Vaihda sankarikortti',seat.name+'  /  '+duties[job]+'   ·   '+free+' valittavissa');
 const {per,slots}=grid43(d.w,d.h),pages=Math.max(1,Math.ceil(list.length/per));
 s.pages=pages;m.page=Math.max(0,Math.min(m.page,pages-1));
 const start=m.page*per;
 for(const [j,q] of list.slice(start,start+per).entries()){
  const r=slots[j],x=d.x+r.x,y=d.y+r.y,mx=x+r.w/2,h=leaders[q.id];
  if(q.blocked){unavailableCard59(u,q.blocked,x,y,r.w,r.h);continue}
  const short=r.h<200,hot=inBox(s,x,y,r.w,r.h);
  plate(x,y,r.w,r.h,hot?1:q.allowed?2:0);
  const cw=Math.min(r.w*.90,(r.h-(short?45:72))/aspect),ch=cw*aspect,top=y+(r.h-ch-(short?37:60))/2;
  drawPrint(s,u,q.id,mx-cw/2,top,cw);
  const label=h.name+(g.strategy46?' '+heroTag47(g,q.id):h.instance?' · #'+(q.id+1):'');
  const status=q.reason||(q.swap?'Vaihda roolit':job==='guard'?`Kilpi ${h.stats.shield}  ·  HP ${h.stats.vitality}`:`${budget(g,q.id)} LP  ·  Isku ${h.stats.attack}`);
  txt(label,mx,y+r.h-(short?28:41),short?13:17,q.current?gold:light,'center',r.w-8,true);
  txt(status,mx,y+r.h-(short?12:19),short?11:13,q.allowed?mint:q.current?gold:mute,'center',r.w-10);
  hit(x,y,r.w,r.h,(q.allowed?'Valitse · ':'Tiedot · ')+label,()=>{
    s.open('candidate43',job,seat.id);s.m.identity=q.instance;
  });
 }
 const y=d.y+d.h-42,w=Math.min(145,d.w*.32);
 button(d.x,y,w,42,'‹ Edellinen',m.page>0?()=>{m.page--;s.focus=-1}:null);
 txt(`${m.page+1} / ${pages}`,d.x+d.w/2,y+21,16,gold,'center',d.w-2*w);
 button(d.x+d.w-w,y,w,42,'Lisää ›',m.page<pages-1?()=>{m.page++;s.focus=-1}:null);
}
export function council43(s,u,embedded){
 const {m,g}=s,{txt,button,plate,c}=u,job=m.key;
 const seat=s.seats42.find(t=>t.id===m.plot);
 if(!seat||!duties[job])return s.close();
 const dead=fallen51(g,seat[job]);
 if(!dead&&(m.tab==='assign42'||seat[job]==null&&m.tab==='heroSeat43'))return grid(s,u,seat,job);
 const choice=m.tab==='candidate43',forge=m.tab==='workshop43';
 const list=options(g,seat.id,job);
 const q=list.find(v=>m.identity?v.instance===m.identity:v.current);
 if(!q)return s.back();
 const {id,allowed,swap,instance}=q,hero=leaders[id],stats=hero.stats,guard=job==='guard';
 const named=hero.name+(g.strategy46?' '+heroTag47(g,id):'');
 const title=forge?'Korttipaja':named+' · '+duties[job]+(fallen51(g,id)?' · Kaatunut':'');
 const caption=forge?named+'   /   Valmistus':seat.name+'   /   '+roleTitle[job]+(choice?'   ·   '+(q.reason||(swap?'Roolinvaihto':'Vapaa')):'');
 const d=sheet(s,u,title,caption),{x,y,w,h}=d;
 const tall=w<520&&h>390,actionH=44,bottom=y+h-actionH;
 const printZone=tall?h*.53:h-4;
 const cw=Math.min(tall?w*.78:w*.414,printZone/aspect),ch=cw*aspect;
 const split=tall?0:Math.min(w*.45,cw+22),cx=tall?x+w/2:x+split/2;
 const cy=tall?y+ch/2:y+h/2;
 drawPrint(s,u,id,cx-cw/2,cy-ch/2,cw);
 const a=x+split+2,b=tall?y+ch+6:y+3,width=w-split-5,mid=a+width/2;
 const space=bottom-b-9,small=space<156,roomy=space>=265;
 const workshop=()=>{s.open('workshop43',job,seat.id);s.m.identity=instance};
 const change=()=>s.open('assign42',job,seat.id);
 const accept=()=>{
   if(s.busy||s.m!==m||instance!==(leaders[id]?.instance??leaders[id]?.id))return;
   s.send(job+'42',seat.id,id,()=>{if(s.m===m)s.close()});
 };
 if(forge){
   const guide=['Vapauta tehtävään sidottu Hero vaihtamalla tilalle toinen.',
    'Valitse Valmistus ja aseta oma sankari pohjakortiksi.',
    'Toinen samanniminen ja saman harvinaisuuden kortti kuluu.',
    'Tarkista hinta, onnistumismahdollisuus ja taonta-aika.',
    'Lunasta tulos Korttipajasta, kun taonta valmistuu.'];
   const line=space/(guide.length+1);
   for(const [j,text] of guide.entries())txt(text,mid,b+(j+.5)*line,small?12:15,light,'center',width-5);
   txt(embedded?'Korttipaja käyttää pääpelin omia kortteja.':'Esikatselu ei muuta pelitiliä. Päivitä pääpelin Korttipajassa.',mid,b+space-.43*line,13,gold,'center',width-5,true);
   if(embedded){
     button(a,bottom,width*.31,actionH,'Takaisin',s.back);
     button(a+width*.31+5,bottom,width*.69-5,actionH,'Avaa Valmistus',()=>{
       window.parent.postMessage({type:'pirstale:forge43'},location.origin);
     },true);
   }else button(a,bottom,width,actionH,'Takaisin',s.back,true);
   return;
 }
 const infoH=space-(small?0:40);
 plate(a,b,width,infoH,2);
 const fields=[['Hyökkäys',stats.attack],['Kilpi',stats.shield],['Elinvoima',stats.vitality],['LP / päivä',budget(g,id)]];
 const heading=Math.min(38,infoH*.21),line=Math.min(49,(infoH-heading)/2.3);
 txt(named+'   ·   '+stats.role,mid,b+heading*.5,small?14:20,gold,'center',width-18,true);
 rule(c,a+8,b+heading,width-16);
 for(const [j,[name,value]] of fields.entries()){
   const col=a+width*.5*(j%2),row=b+heading+(Math.floor(j/2)+.55)*line;
   txt(name,col+10,row,small?11:15,mute,'left',width*.32);
   txt(value,col+width*.5-10,row,small?14:19,light,'right',width*.13,true);
 }
 const sy=b+heading+line*2;
 if(infoH-heading-2*line>=51){
   rule(c,a+8,sy,width-16);
   const msg=dead?'Herätä sankari tai värvää tilalle toinen Majatalossa.':choice?(q.reason|| (swap?'Sankarit vaihtavat tehtäviä.':'Joukot pysyvät nykyisillä paikoillaan.')):guard?'Puolustaa linnaa ja sen kaivoksia.':'Johtaa retkijoukkoa maailmankartalla.';
   txt(msg,mid,sy+22,16,mint,'center',width-18);
   const available=b+infoH-sy;
   if(roomy&&available>=86){
    const moves=commanderMoves(id);
    if(available>=138){
     moves.forEach((v,j)=>{
      const x=a+width*(j%2)*.5+10,y=sy+43+Math.floor(j/2)*31;
      txt(v.name,x+width*.25-10,y+12,15,light,'center',width*.47-6,true);
     });
     rule(c,a+8,sy+110,width-16);
    }else txt(moves.map(v=>v.name).join(' · '),mid,sy+57,14,light,'center',width-16);
   }
   if(available>=216){
    const troop=force42(g,seat[job]);
    const ids=troop?.army.filter(i=>troop.troops42[i]>0)??[];
    const count=ids.reduce((sum,i)=>sum+troop.troops42[i],0);
    const name=guard?'Linnan puolustus':'Retkijoukko';
    txt(`${name}    ·    ${ids.length}/7 ryhmää    ·    ${count} yksikköä`,mid,sy+137,16,gold,'center',width-14,true);
    const cardW=Math.min((available-178)/aspect,(width-30)/7.84,91),gap=Math.min(9,cardW*.14),stride=cardW+gap;
    for(let i=0;i<7;i++){
     const x=mid+(i-3)*stride,y=sy+157,k=ids[i];
     if(k==null){u.rect(x-cardW/2,y,cardW,cardW*aspect,'#0d071055');txt('·',x,y+cardW*.68,22,mute,'center');continue}
     u.face(k,false,x-cardW/2,y,cardW,null);
     txt('×'+troop.troops42[k],x,y+cardW*aspect+11,14,light,'center',cardW,true);
     u.hit(x-cardW/2,y,cardW,cardW*aspect+19,'Ryhmä · '+cards[k].name,()=>s.open('card',k));
    }
    if(available>=324)txt(hero.gear,mid,b+infoH-20,14,mute,'center',width-16);
   }else if(available>=165)txt(hero.gear,mid,sy+137,15,gold,'center',width-16,true);
 }
 if(dead||revivalLocks51(g).includes(id)){
   button(a,bottom,width,actionH,'Majatalo',()=>s.open('revive51'),true);
   return;
 }
 if(!small)button(a,bottom-43,width,35,'Kortin tiedot ja tehtävät',()=>s.open('hero',id));
 const primary=choice?(allowed?(swap?'Vaihda roolit':guard?'Aseta puolustajaksi':'Aseta retkelle'):'Takaisin'):'Vaihda sankarikortti';
 const mainW=width*.585;
 button(a,bottom,mainW-3,actionH,primary,choice?(allowed?accept:s.back):change,true);
 button(a+mainW+3,bottom,width-mainW-3,actionH,'Korttipaja',workshop);
}
