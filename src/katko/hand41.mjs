import {offset53} from './layout53.mjs';
import {leaders,cards,runes,speedOf} from './combat.mjs';
import {waiting,free} from './recruit.mjs';
import {budget} from './travel35.mjs';
import {gold,light,mint} from './ink35.mjs';
import {heroTag47} from './city47.mjs';
import {tile46} from './city46.mjs';
import {lift41,fan42} from './deck41.mjs';
import {icon,rule} from './ornament36.mjs';
import {plate,over,bind,center,mid,gradient,metal} from './table42.mjs';
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const aspect=720/512;

// Labels come from the same assembled commanders and rune-aware movement as
// combat. A species' HP and attack are per individual, not a damage forecast.
export function stats42(g,p){
 const {id,n}=p;
 if(p.hero){
   const {name,stats:t}=leaders[id];
   return {title:name+(g.strategy46?' '+heroTag47(g,id):'')+' · '+t.role,lines:[['Hyökkäys',t.attack,'Kilpi',t.shield],
    ['Elinvoima',t.vitality,'Nopeus',t.speed],['Kriittinen',t.critical+' %','LP / päivä',budget(g,id)]],
    foot:[p.castle,p.role].filter(Boolean).join(' · ')};
 }
 const b=cards[id],rune=p.from==null?g.runes[id]:p.rune,q=waiting(g,id);
 const foot=q?`Jonossa ${q} · ${b.skill}`:!n?`Värvättävissä ${free(g,id)}`:b.skill+(runes[rune]?' · '+runes[rune].name:'');
 return {title:b.name+(n?' × '+n:''),lines:[['Hyökkäys',b.atk,'HP / yks.',b.hp],
   ['Liike',speedOf({type:id,rune}),'Kantama',b.range],['Ryhmäraja',b.cap,'Kilpi',runes[rune]?.shield||0]],foot};
}
function ledger(s,u,p,r){
 const {c,txt}=u,{title,lines,foot}=stats42(s.g,p);
 const span=s.reserveOpen43&&s.deck43.sideNote?s.deck43.drawer.x:u.W;
 const f=clamp(u.H*.017,13,19),w=Math.min(span-8,20*f),h=8.5*f;
 const x=clamp(center(r)-w/2,4,span-w-4),y=Math.max(2,r.y-h-4);
 const edge=x+w/2;
 c.save();c.globalAlpha=clamp((p.z-.4)/.6,0,1);
 plate(c,{x,y,w,h},gradient(c,y,h,'#44262a','#1c111c','#29191c'),metal(c,y,h),9);
 plate(c,{x:x+3,y:y+3,w:w-6,h:h-6},null,'#e1ae6645',6);
 txt(title,edge,y+1.2*f,1.22*f,gold,'center',w-20,true);
 rule(c,x+9,y+2.13*f,w-18);
 for(const [j,row] of lines.entries())for(const i of [0,1]){
   const a=x+i*w/2,b=y+f*(3.12+j*1.35);
   txt(row[i*2],a+f,b,f,'#ecd6c0','left',w/2-4.1*f);
   txt(row[i*2+1],a+w/2-f,b,f*1.1,light,'right',2.92*f,true);
 }
 rule(c,x+9,y+6.6*f,w-18);
 txt(foot,edge,y+7.5*f,f,mint,'center',w-15);
 c.restore();
}
function restWidth(p){
 const {r,hero}=p;
 return Math.min(r.w*(hero?.96:.9),r.h*(hero?.774:.648));
}
function blank(u,p,v){
 const {r,hot,hero}=p,{c,txt}=u;
 const base=hero?null:fan42(v,p.from,p.i,0);
 const w=hero?restWidth(p):base.w,h=w*aspect;
 c.save();c.translate(center(r),hero?r.y+r.h*.96-h/2:mid(base));c.rotate(hero?p.angle:base.angle);
 plate(c,{x:-w/2,y:-h/2,w,h},hot?'#684327ed':'#26131b8a',hot?gold:'#efbd77b5',Math.max(4,w*.055));
 plate(c,{x:-w/2+3,y:-h/2+3,w:w-6,h:h-6},null,'#1b080a9e',3);
 if(hero||p.from<0)txt('+',0,hero?-h*.15:0,Math.min(w*.61,39),hot?light:'#e5b477','center');
 if(hero){
   txt('Valitse',0,h*.115,Math.min(17,w*.19),light,'center',w-6,true);
   txt('sankari',0,h*.27,Math.min(17,w*.19),light,'center',w-6,true);
 }
 c.restore();
}
function number(u,p,v){
 const {r,i}=p,base=fan42(v,p.from,i,0),d=Math.min(r.h*.158,r.w*.65,32);
 const cx=center(r),cy=Math.max(r.y-v.rows[p.from].bleed+d/2,base.y+1);
 if(p.empty){
   const k=Math.min(r.w*.91,30);
   plate(u.c,{x:cx-k/2,y:mid(base)-k/2,w:k,h:k},'#321b19dc',p.hot?light:'#c18c52',k);
   u.txt('+',cx,mid(base),k*.85,p.hot?light:'#e5b477','center');
 }
 plate(u.c,{x:cx-d/2,y:cy-d/2,w:d,h:d},p.selected?'#12685d':'#26131b',p.selected?mint:'#e3ae67',d);
 u.txt(i+1,cx,cy,Math.max(10,d*.73),p.selected?light:gold,'center',d-2,true);
}
function badge(p,v){
 if(v.city46){
   // Leave the centre available for tap-to-move on short embedded phones.
   const {r}=p,h=Math.min(29,r.h/2-4,Math.max(18,r.h*.32));
   const w=Math.min(r.w-5,Math.max(h*1.25,String(p.n).length*h*.64+6));
   return {x:r.x+r.w-w-2,y:r.y+r.h-h-2,w,h,title:'Tiedot · '+cards[p.id].name,fn:p.detail,drag40:p.drag};
 }
 const {r}=p,h=Math.min(34,r.h*.2,r.w*.56);
 const w=Math.min(r.w*.91,Math.max(h*1.35,String(p.n).length*h*.62+6));
 return {x:center(r)-w/2,y:r.y+r.h*.96-h,w,h,title:'Tiedot · '+cards[p.id].name,fn:p.detail,drag40:p.drag};
}
function count(u,p,b){
 plate(u.c,b,p.selected?'#165248':p.from===1?'#711d21':'#261831',p.selected?mint:'#efbe74',4);
 u.txt(p.n,center(b),mid(b),Math.min(b.h*.78,23),light,'center',b.w-3,true);
}
function captain(u,p,compact){
 const {r,z}=p,base=restWidth(p);
 const room=(mid(r)+base*aspect*.5-17-8.5*clamp(u.H*.017,13,19))/aspect;
 const peak=Math.max(base,Math.min(r.w*(compact?1.03:1.35),room,u.H*.285,324));
 const w=base+(peak-base)*z,h=w*aspect;
 const x=clamp(center(r),w*.52+2,u.W-w*.52-2);
 const bottom=r.y+r.h*.96-Math.min(11,r.h*.075)*z;
 return {x:x-w/2,y:bottom-h,w,h,angle:p.angle*(1-z)};
}
function print(s,u,p,v){
 const {id,r,hero,z}=p,{c}=u;
 const raised=hero?captain(u,p,v.phone||s.reserveOpen43):fan42(v,p.from,p.i,z);
 const {w,h,angle}=raised,x=center(raised),y=mid(raised);
 if(p.drag)p.drag.print={x,y,w,angle};
 if(p.hot){
   const info=hero?{...raised,title:p.title,fn:p.use}:{...p.badge};
   if(!hero&&!p.pin){
     info.x+=(Math.min(r.x+r.w-1,raised.x+w)-info.w-info.x)*z;
     info.y+=(raised.y+h-info.h-info.y)*z;
   }
   p.info=info;
   if(z>.05){
     if(!hero)Object.assign(p.infoHit,info);
     // A raised card can be grabbed above its old cell, but never steals
     // an adjacent row, its controls or the open drawer behind the lift.
     const contains=(mx,my)=>{
       if(s.reserveOpen43&&p.from!==-1&&my<v.y)return false;
       if(hero&&mx>=v.swap.x&&mx<=v.swap.x+v.swap.w&&my>=v.swap.y&&my<=v.swap.y+v.swap.h)return false;
       // A lifted print never steals the other fan, its numbered lanes, the
       // reserve button or a Hero. Keep just the overhang above its own lane.
       if(!hero&&p.from>=0){
         const head=v.rows[p.from].header;
         if(my>=head.y&&my<head.y+head.h)return false;
         if(v.phone&&my<head.y)return false;
       }
       if(hero&&v.phone&&my<p.hit.y)return false;
       if(!hero&&p.from<0&&my<v.reserveArea.y)return false;
       if(mx<p.hit.x||mx>=p.hit.x+p.hit.w)return false;
       return true;
     };
     s.overCard41={...raised,key:p.key,pin:p.pin,contains};
     if(hero)info.contains=contains;
     s.raisedHit41={...s.overCard41,title:p.title,fn:p.use,drag40:p.drag,info};
   }
 }
 c.save();c.translate(x,y);c.rotate(angle);
 if(p.selected&&s.drag40)c.globalAlpha=.4;
 const rad=Math.min(9,w*.074);
 for(const d of [5,3,1]){
   plate(c,{x:-w/2-d+1,y:-h/2-d+3+z*4,w:w+d*2,h:h+d*2},'#0f040943',null,rad+d);
 }
 if(p.selected){c.shadowColor=mint;c.shadowBlur=12}
 plate(c,{x:-w/2-1.3,y:-h/2-1,w:w+2.6,h:h+3},'#120b14',p.selected?mint:z>.02?'#ffe196':metal(c,-h/2,h),rad);
 c.shadowBlur=0;
 u.face(id,!!hero,-w/2,-h/2,w,null);
 if(!hero&&waiting(s.g,id))icon(c,'time',-w*.31,-h*.35,Math.min(21,w*.36));
 c.restore();
 p.raised=raised;
}
function swapSeal(u,r,hot){
 const {c,txt}=u,d=r.w;
 plate(c,{...r,y:r.y+2},'#160815',null,d);
 plate(c,r,gradient(c,r.y,d,'#ffdea1','#8c542c','#ffdd8e'),'#432315',d);
 plate(c,{x:r.x+3,y:r.y+3,w:d-6,h:d-6},hot?'#8a4352':'#331823','#562c12',d);
 txt('⇄',center(r),mid(r)-1,d*.67,gold,'center',d-6);
}
function presentation({id,hero,r,n,rune,from}){
 return {id,hero:!!hero,r,n,rune,from};
}
export function hand41(s,u,v,table){
 const {prints,swapHot}=table,now=performance.now(),memory=s.lift41??=new Map();
 const alive=new Set();s.lifting41=false;
 if(s.tableWidth42!==u.W||s.tableHeight42!==u.H){
   s.tableWidth42=u.W;s.tableHeight42=u.H;
   memory.clear();s.overCard41=null;
 }
 const held=s.overCard41;
 const time=s.swapStart44==null?1:clamp((now-s.swapStart44)/460,0,1);
 const moving=time<1;
 if(moving){memory.clear();s.overCard41=null}
 function render(p){
   if(moving){
     const j=p.hero?Number(p.role==='Retki'):p.from;
     const old=p.hero?v.heroes[1-j]:v.rows[1-j].slots[p.i];
     const f=1-time*time*(3-2*time),arc=Math.sin(Math.PI*time);
     u.c.save();u.c.translate((center(old)-center(p.r))*f,(mid(old)-mid(p.r))*f-arc*(j?12:Math.min(112,v.h*.38)));
   }
   if(v.city46)tile46(s,u,p);else print(s,u,p,v);
   if(moving)u.c.restore();
 }
 const pointer=!moving&&prints.findLast(p=>p.hot);
 const focus=!moving&&((held&&over(s,held)&&held.contains(s.mx,s.my)&&prints.find(p=>p.key===held.key))||pointer);
 s.overCard41=null;
 for(const p of prints){
   p.hot=p===focus;
   if(p.hero&&v.city46&&p.empty)continue;
   if(p.empty){if(v.city46)tile46(s,u,p);else blank(u,p,v);continue}
   if(!p.hero){
     const b=p.badge=badge(p,v);
     if(s.exchange40&&!p.selected)b.fn=p.use;
     p.pin=over(s,b)&&(held?.key!==p.key||held.pin);
     bind(u,b,b.title,b.fn);
     p.infoHit=s.areas.at(-1);
     p.infoHit.drag40=p.drag;
   }
   alive.add(p.key);p.z=lift41(memory,p.key,p.hot,now,s.reduce||!!s.drag40||!!s.m);
   if(p.z!==Number(p.hot))s.lifting41=true;
   if(p.hot)s.hover37=presentation(p);
 }
 for(const k of memory.keys())if(!alive.has(k))memory.delete(k);

 // Keep the scout foremost at the gate, even when inspecting the guard.
 if(v.city46)for(const p of prints)if(p.hero)render(p);
 const stack=prints.filter(p=>!p.empty&&p!==focus&&!(v.city46&&p.hero));
 stack.sort((a,b)=>a.z-b.z||Math.abs((b.i??3)-3)-Math.abs((a.i??3)-3));
 for(const p of stack)render(p);
 if(focus?.empty&&!v.city46)blank(u,focus,v);
 for(const p of prints){
   if(p.hero||moving)continue;
   if(!v.city46&&p.from>=0)number(u,p,v);
   if(!p.empty&&!p.hot)count(u,p,p.badge);
 }
 if(focus&&!focus.empty){
   if(!v.city46||!focus.hero)render(focus);
   if(!focus.hero)count(u,focus,focus.info);
 }
 if(!v.away47&&table.allowSwap!==false)swapSeal(u,v.swap,swapHot);
 const inspect=focus&&!focus.empty?focus:prints.find(p=>p.selected||!p.empty&&(p.hit&&p.hit===s.areas[s.focus]||p.infoHit&&p.infoHit===s.areas[s.focus]));
 if(inspect&&!s.drag40&&!s.m&&!(s.notice40?.until>now)&&(inspect.z>.4||inspect!==focus)){
   // Touch and keyboard previews get the same protection from old receipts
   // as a hovered print, notably alongside the drawer on a short screen.
   s.hover37=presentation(inspect);
   const side=s.reserveOpen43&&v.sideNote;
   const ceiling=v.previewBottom??v.y;
   const top=(s.reserveOpen43&&!side?v.drawer.y:Math.min(ceiling,v.rows[0].header.y))-(s.exchange40?34:0);
   // A detached full print preserves every face and stat without covering
   // either rank or taking pointer events away from its neighbours.
   if(v.city46){
     s.preview59={p:inspect,top};
   }else ledger(s,u,inspect===focus?inspect:{...inspect,z:1},{...inspect.raised,y:side?top:Math.min(inspect.raised.y,top)});
 }
 s.cardLifts41=prints.filter(p=>p.z>0).map(p=>[p.key,p.z]);
}

// A print is a screen-space loupe, not a child of the scaled hand. It never
// intercepts input, and can move beside the hand on short or shifted screens.
export function preview59(s,u){
 if(!s.preview59||s.layout53?.editing||s.amount59||s.drag40||s.m)return;
 const {p,top}=s.preview59,{dx,dy,scale}=offset53(s,'deck');
 const {W,H,c}=u,cx=center(p.r)*scale+dx;
 const right=s.mx<W/2,free=right?W-s.mx:s.mx;
 const ceiling=top*scale+dy-6,notes=8.5*clamp(H*.017,13,19)+10;
 const ideal=Math.min(430,Math.max(260,W*.201));
 let w=Math.min(W-12,ideal,(ceiling-notes)/aspect),y=ceiling-notes-w*aspect;
 let x=clamp(cx-w/2,6,W-w-6),info=true;
 if(w<ideal*.85 && free>210){
   // A narrow viewport can trade the statistics panel for a readable print.
   info=H>550&&free>330;
   w=Math.min(ideal,free-36,(H-(info?notes:0)-20)/aspect);
   x=right?W-w-10:10;y=(H-w*aspect-(info?notes:0))/2;
 }
 if(w<86)return;
 c.save();c.shadowColor='#080509c9';c.shadowBlur=14;
 plate(c,{x:x-2,y:y-2,w:w+4,h:w*aspect+4},'#211424',gold,9);c.restore();
 u.face(p.id,!!p.hero,x,y,w,null);
 if(info)ledger(s,u,{...p,z:1},{x,y:y+w*aspect+notes,w});
}
