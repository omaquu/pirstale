import {panel53} from './layout53.mjs';
import {layout50,turnCards50,skills50,moves50} from './battleHud50.mjs';
import {trim40} from './arena40-trim.mjs';
import { lens39 } from './arena39-camera.mjs';
// The combat model owns initiative, damage, movement and command eligibility.
// This pass reads snapshots only, including during a multi-contact replay.
import * as C from './combat.mjs';
import { icon, rule } from './ornament36.mjs';
import { gold, mint, light, mute, amethyst, image } from './ink35.mjs';
const {min,max,round}=Math, ratio=720/512, coral='#ffac94';
const inside=(s,x,y,w,h)=>s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h;
const hue=v=>v?.side?coral:mint;
const power=v=>C.count(v)*C.cards[v.type].atk;
export const capacity=(v,b)=>v.side||b.practice?v.max:max(v.max,(v.deployed??0)*C.cards[v.type].hp);
const baseAttack=b=>(b.hero??C.leaders[b.leader].stats).attack+(b.bonus??0);
const details=new WeakMap();
function total(units,side,b){
  const t={hp:0,max:0,shield:0,attack:0,n:0,stacks:0};
  for(const v of units)if(v.side===side){
    t.max+=capacity(v,b);
    if(v.hp<=0)continue;
    t.hp+=v.hp;t.shield+=v.shield;t.attack+=power(v);t.n+=C.count(v);t.stacks++;
  }
  return t;
}
// All geometry, including the spell source and hit map, is in CSS pixels.
export function arenaLayout(W,H,replay=null,p=1,b=null,folded=false){
  if(b?.field50){
    const layout=layout50(W,H);
    return Object.assign(layout,lens39(W,H,layout,replay,p,b));
  }
  const rail=W>=430&&(H<545||W<955&&H<W*.82), portrait=!rail&&W<955;
  const desktop=!rail&&!portrait, gap=desktop?8:4;
  const head=rail?45:portrait?53:63;
  const dock=rail?min(112,max(83,H*.26)):portrait?min(145,max(96,H*.17)):min(194,max(142,H*.205));
  const left=rail?folded?min(136,max(118,W*.155)):min(208,max(137,W*.218)):portrait?W-2*gap:folded?205:min(311,W*.304);
  const right=rail?min(133,W*.145):portrait?W-2*gap:min(238,W*.19);
  const h=portrait?folded?108:min(192,max(139,H*.205)):desktop?min(folded?562:819,H-2*gap):H-2*gap;
  const hero={x:gap,y:portrait?head+gap:(H-h)/2,w:left,h};
  const actionH=portrait?min(53,max(46,H*.06)):dock;
  const actions={x:W-right-gap,y:H-actionH-gap,w:right,h:actionH};
  const top=portrait?hero.y+h+gap:head+gap, bottom=(portrait?actions.y-gap:H-gap)-dock;
  const x=portrait?0:left+gap*2;
  const qx=portrait?gap:x;
  const queue={x:qx,y:bottom,w:(portrait?W:actions.x)-qx-gap,h:dock};
  const field=W-x,room=max(50,bottom-top);
  const upright=portrait&&room>field*.83;
  const cardW=desktop?folded?min(110,(h-270)/ratio):min(285,left-20,(h-298)/ratio):
    portrait?folded?46:min((h-14)/ratio,left*.272):folded?40:min(left*.46,max(42,(h-246)/ratio));
  const cardX=hero.x+(desktop?(left-cardW)/2:7);
  const cardY=hero.y+(desktop?min(52,max(36,h*.056)):portrait&&!folded?(h-cardW*ratio)/2:7);
  const portraitXY=[cardX+cardW*.5,cardY+cardW*.526];
  const layout={hero,queue,actions,portrait,rail,desktop,folded,top,bottom,x,field,head,cardW,cardX,cardY,portraitXY,upright};
  return Object.assign(layout,lens39(W,H,layout,replay,p,b));
}
function trim(u,x,y,w,h,color,thickness=1){
  const {c}=u;c.save();c.beginPath();c.roundRect(x,y,w,h,4);
  c.strokeStyle=color;c.lineWidth=thickness;c.stroke();c.restore();
}
function metal(c,y,h){
  const g=c.createLinearGradient(0,y,0,y+h);
  ['#fff0bd','#b88349','#6c4026','#fbd890','#9a6532'].forEach((a,i)=>g.addColorStop(i/4,a));
  return g;
}
export function stackLabel(u,v,x,y,w,font,color){
  const d=min(font,w*.26),slot=(w-d)/2;
  u.txt('×'+C.count(v),x-d*.64,y,font,color,'right',slot-2);
  icon(u.c,'sword',x,y,d+1,v.side?coral:gold);
  u.txt(power(v),x+d*.64,y,font,color,'left',slot-2);
}
function header(u,l,b,units){
  const {txt,plate,rect,c}=u, {head,x,field}=l;
  const w=l.header50?.w??min(856,field-10), mid=l.header50?l.header50.x+w/2:x+field/2, h=head-6;
  const side=(w-min(106,w*.19))/2, small=side<216;
  plate(mid-w/2,4,w,h);
  for(const id of [0,1]){
    const t=total(units,id,b),tone=id?coral:mint,dx=mid+(id?1:-1)*(w-side)/2;
    const barW=side-18,barX=dx-barW/2;
    const name=id?'Vihollinen':'Omat';
    const line=small?`${name}  ${t.n}  ·  ${t.hp} HP`:`${name}   ${t.stacks} ${t.stacks===1?'ryhmä':'ryhmää'}   ·   ${t.n} ${t.n===1?'yksikkö':'yksikköä'}`;
    txt(line,dx,4+h*.27,small?12:15,tone,'center',barW,true);
    rect(barX,4+h*.48,barW,4,'#080710');
    const len=barW*t.hp/max(1,t.max);
    rect(id?barX+barW-len:barX,4+h*.48,len,3,tone);
    txt(`${small?'':`${t.hp} HP    ·    `}Voima ${t.attack}   ·   Kilpi ${t.shield}`,dx,4+h*.75,small?11:13,light,'center',barW);
  }
  const rw=w-side*2;
  for(const sign of [-1,1]){
    const dx=mid+sign*rw/2;rect(dx,9,1,h-10,metal(c,9,h-10));amethyst(c,dx,4+h/2,3);
  }
  txt('KIERROS',mid,4+h*.28,11,gold,'center',rw-13);
  txt(b.round,mid,4+h*.69,h*.46,light,'center',rw-12,true);
}
// Icons are paths, so the four tactical roles also read without a colour cue.
const signs=[
 'M4 20L19 5M13 5L20 4L19 11M5 14L10 19M3 16L8 21',
 'M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10ZM4 4L7 7M17 17L20 20M4 20L7 17M17 7L20 4',
 'M12 21L4 13C-2 6 7 0 12 7C17 0 26 6 20 13ZM9 12H15M12 9V15',
 'M3 5L12 2L21 5L19 14L12 22L5 14ZM15 4L10 10L14 12L9 18',
];
const paths=[];
function ability(u,x,y,w,h,j,title,tone,valid,selected,over,compact=false){
  const {c,txt}=u,small=w<200, d=min(h*.48,small?17:23), k=min(w*.065,12),mid=y+h/2;
  c.save();c.beginPath();c.moveTo(x+k,y);c.lineTo(x+w-k,y);c.lineTo(x+w,mid);
  c.lineTo(x+w-k,y+h);c.lineTo(x+k,y+h);c.lineTo(x,mid);c.closePath();
  const fill=c.createLinearGradient(0,y,0,y+h);
  fill.addColorStop(0,selected?'#895439':over&&valid?'#67476e':valid?'#44344f':'#342f39');
  fill.addColorStop(1,selected?'#441e30':valid?'#1a1025':'#1a1820');
  c.fillStyle=fill;c.fill();c.strokeStyle=selected?'#ffe098':valid?metal(c,y,h):'#716678';c.lineWidth=selected?2.3:1.55;c.stroke();
  if(compact&&w<152){
    const words=title.split(' '),lines=words.length>1&&h>=32?[words[0],words.slice(1).join(' ')]:[title];
    lines.forEach((line,i)=>txt(line,x+w/2,mid+(i-(lines.length-1)/2)*14,13,valid?light:'#b9b1c0','center',w-2*k-6,true));
    if(selected)amethyst(c,x+k,mid,3);
    c.restore();return;
  }
  const ix=x+k+d*.8;
  c.save();c.translate(ix-d/2,mid-d/2);c.scale(d/24,d/24);
  c.lineWidth=2;c.lineCap='round';c.lineJoin='round';c.strokeStyle=tone;
  c.stroke(paths[j%signs.length]??=new Path2D(signs[j%signs.length]));c.restore();
  const tx=ix+d*.5+(small?5:12),limit=x+w-tx-k-(selected?(compact?22:16):6);
  const lines=!compact&&limit<96&&h>=38?title.split(' '):[title];
  lines.forEach((line,i)=>txt(line,tx,mid+(i-(lines.length-1)/2)*15,small?min(14,h*.36):min(18,h*.37),valid?light:'#b9b1c0','left',limit,true));
  if(selected)txt('✓',x+w-k-8,mid,15,gold,'center',14);
  c.restore();
}
function heroPanel(s,u,l,b,can,inspect){
  const {c,plate,txt,hit}=u,{hero:{x,y,w,h},rail,desktop,portrait,folded,cardW,cardX,cardY}=l;
  const leader=C.leaders[b.leader];if(!leader)return;
  const bottom=cardY+cardW*ratio;
  plate(x,y,w,h);
  // The actual assembled hero and printed gear. No enlarged portrait thumbnail.
  // At 2x the main card needs a different print scale than the initiative
  // strip. Keep the assembled large face, otherwise both caches thrash.
  const face=tile=>tile.face(b.leader,true,cardX,cardY,cardW,null);
  if(cardW*c.getTransform().a>512&&image(leader.art42??leader.id))
    u.cache('hero:'+(leader.instance??leader.id),cardX,cardY,cardW,cardW*ratio,face);
  else face(u);
  inspect(-1,cardX-2,cardY-2,cardW+4,cardW*ratio+4,'Komentaja · '+leader.name);
  const attack=`Isku ${baseAttack(b)}${b.spark?' +'+b.spark:''}`;
  const bx=desktop?x+12:cardX+cardW+7, bw=x+w-bx-(desktop?12:7);
  const toggle=()=>{s.fold40=!folded;s.focus=-1};
  if(desktop){
    const mid=x+w/2,ty=(y+cardY)/2;
    c.save();c.beginPath();c.roundRect(mid-53,ty-11,106,22,11);
    const band=c.createLinearGradient(0,ty-11,0,ty+11);band.addColorStop(0,'#ffe693');band.addColorStop(1,'#c38b36');
    c.fillStyle=band;c.fill();c.fillStyle='#211323';c.font='bold 12px Segoe UI';c.textAlign='center';c.textBaseline='middle';c.fillText('OMA KORTTI',mid,ty);c.restore();
    const name=folded?'Näytä kortti':'Kutista kortti';
    const by=bottom+5;
    const short=h<738&&!folded;
    u.button(bx,by,short?bw*.61:bw,36,(folded?'▴  ':'▾  ')+name,toggle,false,14);
    if(short)txt(attack,bx+bw*.8,by+18,14,gold,'center',bw*.36);
    else txt((b.command?'Sankarin vuoro':'Sankarin kyvyt')+'   ·   '+attack,mid,by+54,14,gold,'center',bw);
  }else if(rail){
    const cy=(cardY+bottom-30)/2;
    if(cardW>52)txt(leader.name,bx+bw/2,cy-9,15,gold,'center',bw,true);
    txt(attack,bx+bw/2,cy+(cardW>52?10:0),12,light,'center',bw);
    u.button(bx,bottom-30,bw,30,folded?'▴ Avaa':'▾ Pienennä',toggle,false,12);
  }else if(folded)u.button(cardX,bottom+1,cardW,31,'▴',toggle);
  else {
    txt(leader.name+'   ·   '+attack,bx+(bw-47)/2,y+19,15,gold,'center',bw-55,true);
    u.button(bx+bw-44,y+4,44,31,'▾',toggle);
  }
  const cols=portrait?2:1, left=rail?x+7:bx;
  const top=desktop?bottom+(h<738&&!folded?47:76):rail?bottom+5:y+(folded?6:36);
  const avail=y+h-top-(rail?min(55,h*.146)+11:7);
  const dx=(rail?w-14:bw)/cols,dy=min(68,avail/(4/cols));
  const pad=desktop?7:4;
  C.commanderMoves(b.leader).forEach((m,j)=>{
    const valid=can&&b.command&&C.targets(b,j).length>0,selected=valid&&j===s.choice;
    const a=left+j%cols*dx+2,z=top+Math.floor(j/cols)*dy+pad*.5;
    const over=inside(s,a,z,dx-4,dy-pad);
    u.cache([m.name,valid,selected,over].join(':'),a,z,dx-4,dy-pad,
      tile=>ability(tile,a,z,dx-4,dy-pad,j,m.name,valid?m.color:'#b9b1c0',valid,selected,over));
    hit(a,z,dx-4,dy-pad,m.name,valid?()=>{s.choice=j}:null);
    if(over&&!s.m&&!s.anim)s.tip=m.text||m.ops.map(([op,k])=>({hit:`Isku ${round(100*k)} %`,burst:`Alue ${round(100*k)} %`,sunder:`Kilven murto ${k}`})[op]||op).join(' · ');
  });
}
function controls(s,u,l,b,can){
  const {button}=u,{portrait,hero,actions:{x,y,w,h}}=l,rail=l.rail&&!b.field50;
  const pot=s.g.stock?.potion??0,live=!b.result;
  const pair=[
    [s.auto?'Pysäytä':'Automaatti',live?()=>{s.auto=!s.auto}:null,!!s.auto],
    ['Vetäydy',live?()=>{s.auto=false;s.open('retreat')}:null],
  ];
  const actions=b.command?[
    ['Voimat',can&&b.hand?.length&&b.played!==b.round?()=>s.open('oath'):null],
    ['Juoma · '+pot,can&&!b.drank&&pot&&b.units.some(v=>!v.side&&v.hp>0&&v.hp<v.max)?()=>s.send('potion'):null],
  ]:[['Puolusta',can?()=>s.send('act',-1):null,true]];
  function row(a,z,width,height,list){
    const d=width/list.length;
    list.forEach(([name,fn,on],i)=>button(a+i*d,z,d-3,height-3,name,fn,on,d<96?12:14));
  }
  if(portrait)row(x,y,w+3,h,[...actions,...pair]);
  else {
    if(rail)row(hero.x+7,hero.y+hero.h-min(55,hero.h*.146)-7,hero.w-11,min(55,hero.h*.146),actions);
    else row(x,y,w+3,h/3,actions);
    const dy=h/(rail?2:3);
    pair.forEach((v,j)=>row(x,y+h-(2-j)*dy,w+3,dy,[v]));
  }
}
export function eventText(e){
  if(e.miss)return 'Ohi';if(e.dodge)return 'Väistö';
  if(e.op==='hit'||e.op==='charge')return (e.critical?'Kriittinen! ':'')+(e.n?'−'+e.n:'')+(e.absorb?(e.n?' · ':'')+'Kilpi −'+e.absorb:'');
  if(e.op==='sunder')return (e.weaken?'Isku ':'Kilpi ')+'−'+e.n;
  if(e.op==='heal')return '+'+e.n+' HP';
  return 'Kilpi +'+e.n;
}
function logLines(b,r,p){
  const lines=b.log??[];
  if(!r?.fx)return lines;
  const contact=r.events.filter(e=>e.n!=null&&p>=e.at);
  if(!contact.length)return r.old.log??[];
  const groups=new Map();
  for(const e of contact){const key=eventText(e);groups.set(key,(groups.get(key)??0)+1)}
  const entries=[...groups].map(([key,n])=>n===1?key:`${n} × ${key}`);
  return [r.skill+' · '+entries.join('   '),...(r.old.log??[])].slice(0,5);
}
function upcoming(s,u,l,b,visible,p,inspect){
  const {c,plate,txt,rect}=u,{queue,rail,compact}=l,{y,h}=queue,r=s.anim;
  const current=r?.old??b, actor=current.command?null:C.active(current);
  const tight=h<112||compact, rows=h>=153&&!compact?2:1, head=tight?17:24, footer=rows*17+9;
  const turn={...current,units:visible};
  const initiative=C.turnOrder38(turn,8);
  if(compact)plate(queue.x,y,queue.w,h);
  const inset=b.field50?turnCards50(u,l,turn,initiative,inspect,head,footer):0;
  const x=queue.x+inset,w=queue.w-inset,mid=x+w/2;
  // Don't restart the same lineup when the simulation wraps into a new round.
  const order=!b.field50?initiative:compact?[]:[...new Set(initiative)].slice(2,2+Math.floor((w-18)/42));
  let label=(r?.split&&p<r.split?C.cards[r.actor.type].name+' liikkuu':r?.skill)||b.result;
  if(!label){
    const name=actor?`${C.cards[actor.type].name} × ${C.count(actor)}`:C.leaders[b.leader].name;
    const action=actor&&current.field50?moves50(current)[s.choice]?.name:null;
    const parts=actor?[action??C.cards[actor.type].skill,`Voima ${power(actor)}`,`Nopeus ${C.speedOf(actor)}`]:
      [C.commanderMoves(b.leader)[s.choice].name,'Valitse kohde'];
    if(!b.field50)parts.unshift(name);
    label=parts.join(b.field50&&w<425?' · ':'   ·   ');
  }
  if(!compact)plate(x,y,w,h);
  txt(label,mid,y+head*.59,tight?12:15,actor?.side?coral:gold,'center',w-24,true);
  const space=(w-c.measureText(label).width)/2-27;
  if(space>44){rule(c,x+12,y+head*.59,space);rule(c,x+w-12-space,y+head*.59,space)}
  const ribbon=h>=123?14:0;
  const room=h-footer-head-5-ribbon,unit=min((w-18)/max(1,order.length),(room+ribbon)*.98), cw=min(unit-6,room/ratio);
  order.forEach((idx,j)=>{
    const v=visible[idx], hero=idx===-1,id=hero?current.leader:v.type;
    const active=!b.field50&&!j;
    const cx=mid+(j-(order.length-1)*.5)*unit,width=cw*(active?1:.88),height=width*ratio;
    const a=cx-width/2,z=y+head+room-height+1;
    const tint=hero?gold:hue(v);
    const hot=inside(s,cx-unit/2,y+head,unit,room+5);
    c.save();
    if(active||hot){c.shadowColor=gold;c.shadowBlur=9;rect(a,z,width,height,'#edc167')}
    trim(u,a-1,z-1,width+2,height+2,active||hot?gold:hue(v),active?2.4:1.3);c.restore();
    if(hero||s.g.bag)u.face(id,hero,a,z,width,null);
    rect(a,z+height+1,width,2,hero?gold:hue(v));
    if(active)amethyst(c,a,z+height*.5,min(4,width*.12));
    if(ribbon){
      if(active||hero)txt(active?'NYT':C.leaders[id].name,cx,z+height+11,11,tint,'center',unit-4);
      else stackLabel(u,v,cx,z+height+11,min(unit-4,63),11,tint);
    }
    inspect(idx,cx-unit/2,y+head,unit,room+5+ribbon,`Vuoro ${j+(b.field50?3:1)} · ${hero?C.leaders[id].name:C.cards[id].name}`);
  });
  const logs=logLines(b,r,p),start=y+h-footer;
  rect(x+10,start+1,w-20,1,'#946d5085');
  const fallback=b.biome?.detail||'Valitse korostettu ruutu';
  const title=w>425?'Taisteluloki':'Loki',offset=w>425?89:43;
  rect(x+offset,start+6,1,footer-12,'#946d50');
  if(rows>1)icon(c,'log',x+offset/2+2,start+12,15);
  txt(title,x+offset/2+2,start+footer*.5+(rows>1?7:0),12,gold,'center',offset-14,true);
  const count=min(rows,max(1,logs.length));
  for(let i=0;i<count;i++)txt(logs[i]||fallback,x+offset+8,start+footer*.5+(i-(count-1)*.5)*17,rail?11:13,i?mute:light,'left',w-offset-18);
  if(logs.length)inspect('log',x+3,start,w-6,footer,'Taisteluloki');
}
function preview(s,u,b,id){
  const {W,H,plate,txt}=u;
  u.rect(0,0,W,H,'#0e0716b8');
  if(id==='log'){
    const w=min(W-12,620),h=min(H-8,238),x=(W-w)/2,y=(H-h)/2;
    plate(x,y,w,h);txt('Taisteluloki',W/2,y+25,20,gold,'center',w-45,true);
    b.log.slice(0,5).forEach((line,i)=>txt(line,x+18,y+59+i*29,14,i?mute:light,'left',w-36));
    txt('Sulje',W/2,y+h-22,14,gold,'center');
  }else{
    const hero=id===-1,v=b.units[id],leader=C.leaders[b.leader];
    const width=min(348,W-32,(H-92)/ratio),y=(H-width*ratio-76)/2;
    const a=hero?leader.name+' · '+leader.stats.role:`${C.cards[v.type].name} × ${C.count(v)}  ·  ${v.hp}/${capacity(v,b)} HP  ·  Kilpi ${v.shield}`;
    const stats=hero?`Isku ${baseAttack(b)}   ·   Kriittinen ${leader.stats.critical} %   ·   Väistö ${leader.stats.dodge} %`:
      `Voima ${power(v)}   ·   Nopeus ${C.speedOf(v)}   ·   Liike ${C.steps(v)}   ·   Kantama ${C.cards[v.type].range}`;
    const motion=inside(s,(W-width)/2,y,width,width*ratio)?undefined:null;
    u.face(hero?b.leader:v.type,hero,(W-width)/2,y,width,motion);
    const bottom=y+width*ratio+4,w=min(W-10,390);
    plate((W-w)/2,bottom,w,68);
    txt(a,W/2,bottom+15,15,hero?gold:hue(v),'center',w-20,true);
    txt(stats,W/2,bottom+34,14,light,'center',w-20);txt('Sulje',W/2,bottom+53,12,gold,'center');
  }
  s.tip='';s.areas.length=0;u.hit(0,0,W,H,'Sulje',()=>{details.delete(b);s.focus=-1});
}
export function arenaHud(s,u,l,b,visible,p,can){
  if(b.result&&!s.anim)return;
  const readable=can||b.field50&&!s.anim&&!s.busy&&!s.auto;
  const inspect=(id,x,y,w,h,title)=>{
    if(!readable)return;
    u.hit(x,y,w,h,title,()=>{details.set(b,id);s.focus=-1});
    if(inside(s,x,y,w,h)&&!s.m){
      const v=visible[id];
      s.tip=v?`${C.cards[v.type].name} × ${C.count(v)} · Voima ${power(v)} · ${v.hp} HP · Nopeus ${C.speedOf(v)}`:id==='log'?'Avaa taisteluloki':'Näytä sankarikortti';
    }
  };
  u=trim40(u,s);
  const shown=s.anim?.old??b;
  const w=l.header50?.w??min(856,l.field-10);
  const stamp=visible.map(v=>[v.type,v.side,v.hp,v.shield,capacity(v,shown)].join(',')).join('|');
  panel53(s,u,'status','Tilanne',b.field50?l.header50:null,()=>u.cache(shown.round+'|'+stamp,l.header50?.x??l.x+(l.field-w)/2,4,w,l.head-6,tile=>header(tile,l,shown,visible)));
  if(b.field50){
    const own=l.commanders50[0];
    inspect(-1,own.x-own.d/2,own.y-own.d/2,own.d,own.d,'Komentaja · '+C.leaders[b.leader].name);
    panel53(s,u,'skills','Iskut',l.skills50,()=>skills50(s,u,l,shown,can,ability,inside,shown.command?baseAttack(shown):0));
  }else heroPanel(s,u,l,b,can,inspect);
  panel53(s,u,'actions','Komennot',b.field50?l.actions:null,()=>controls(s,u,l,b,can));
  panel53(s,u,'turns','Vuorot',b.field50?l.queue:null,()=>upcoming(s,u,l,b,visible,p,inspect));
  if(readable&&details.has(b)&&!s.m)preview(s,u,b,details.get(b));
}