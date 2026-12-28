// Town only. The client previews commands, never edits a formation locally.
import {cards} from './combat.mjs';
import {armyLimit,fieldSize,trained,waiting} from './recruit.mjs';
import {reserve42,atGate} from './roster42.mjs';
import {slots45} from './slots45.mjs';
import {plan43} from './muster43.mjs';
import {offset53} from './layout53.mjs';
import {gold,mint} from './ink35.mjs';
import {deckPlan41,deckHeight41,slotHit43,fan42} from './deck41.mjs';
import {table41,hand41} from './table41.mjs';
import {over,bind} from './table42.mjs';
export const formationHeight40 = deckHeight41;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const inside=(x,y,r)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
function roster(g){
  const post=g.posts42?.find(p=>p.scout===g.leader);
  const groups=[post,g].map(h=>(h?.army??[]).map(id=>({id,n:h.troops42?.[id]??(post?0:fieldSize(g,id)),rune:h.runes?.[id]})).filter(p=>p.n>0));
  const placed=post?[post,g].map((h,j)=>slots45(h,j?post.scoutSlots45:post.slots45)
    .map(id=>groups[j].find(unit=>unit.id===id))):groups;
  const reserve=[];
  let home=0,queue=0;
  for(let id=0;id<cards.length;id++){
    const n=g.realm42?reserve42(g,id):trained(g,id)-(g.army.includes(id)?fieldSize(g,id):0);
    queue+=waiting(g,id);
    if(n>0){reserve.push({id,n});home+=n}
  }
  return {post,castleId:post?.id,groups,placed,reserve,home,queue};
}
function target(v,open,x,y){
  if(inside(x,y,v.reserve)||open&&inside(x,y,v.reserveArea))return {to:-1,index:0};
  for(const [to,row] of v.rows.entries()){
    if(row.hidden)continue;
    const index=row.slots.findIndex((_,i)=>inside(x,y,slotHit43(row,i)));
    if(index>=0)return {to,index};
  }
}
function proposal(s,data,dest){
  if(!data||!dest)return;
  const {id,from,castleId}=data,{to,index}=dest;
  if(s.deck43?.away47&&(from===1||to===1))return;
  if(from===to&&(from===-1||index===data.i))return;
  const a=[from,to,id,index];
  if(s.g.realm42)return {...plan43(s.g,a,castleId,true),a};
  // Pre-castle saves still issue their original expedition-only order.
  if(!to||!from)return {error:'Tämä tallennus ei tue linnan joukkoja.'};
  const ids=s.g.army.filter(i=>i!==id&&fieldSize(s.g,i));
  if(to===1)ids.splice(index,Number(ids.length===armyLimit),id);
  if(!ids.length)return {error:'Jätä vähintään yksi ryhmä retkelle.'};
  return {ids,label:to<0?'Siirrä reserviin':'Siirrä retkelle'};
}
function commit(s,data,dest){
  if(s.amount59)return;
  const plan=proposal(s,data,dest),selected=s.exchange40;
  const choose=s.shift59 || (selected?.choose59 && selected.id===data.id && selected.from===data.from);
  s.exchange40=null;s.notice40=null;s.overCard41=null;
  if(plan?.error){s.notice40={msg:plan.error,until:performance.now()+2400};return}
  if(plan?.ids)return s.send('formation40',plan.ids);
  if(!plan?.label)return;
  if(plan.amount!=null){
    if(choose){
      s.amount59={...plan,castleId:data.castleId,rev:s.g.rev};
      s.focus=1;s.mx=s.my=-500;s.raisedHit41=null;s.until=0;
      s.areas.length=0;
      return;
    }
    plan.a.push(plan.amount);
  }
  return s.send('transfer43',plan.a,data.castleId);
}
export function drop40(s,x,y){
  if(!s.drag40||s.fold40||s.map||s.m||s.g.battle||!s.deck43)return;
  // Touch has no subsequent mouseout. Do not lift the newly exposed target
  // across the header, notice or drawer before fresh pointer movement.
  s.mx=s.my=-500;s.raisedHit41=null;
  return commit(s,s.drag40.data,target(s.deck43,s.reserveOpen43,x,y));
}
function hint(u,label,ok,cx,y){
  const width=Math.min(u.W-8,Math.max(145,label.length*7+27));
  const a=clamp(cx-width/2,4,u.W-width-4);
  u.plate(a,y,width,29,ok?2:0);
  u.txt(label,a+width/2,y+14,13,ok?mint:gold,'center',width-16);
}
function ghost(s,u,plan){
  const {data,x,y,startX,startY}=s.drag40,{c}=u;
  // Frozen at pointerdown, including a partially lifted print. Only clamp the hint.
  const p=data.print,w=p.w,h=w*720/512,cx=p.x+x-startX,cy=p.y+y-startY;
  c.save();c.translate(cx,cy);c.rotate(p.angle);c.globalAlpha=.88;
  u.face(data.id,false,-w/2,-h/2,w,null);c.restore();
  const edge=(Math.abs(Math.cos(p.angle))*h+Math.abs(Math.sin(p.angle))*w)/2;
  const help=plan?.amount!=null?' · Shift: määrä':'';
  hint(u,plan?.label?plan.label+help:plan?.error||'Peru siirto',!!plan?.label,cx,clamp(cy-edge>=36?cy-edge-34:cy+edge+5,2,u.H-31));
}
function slot(s,u,table,list,from,i,r,unit){
  const {castleId}=list,zone=from<0?'Reservi':from?'Retki':'Linna';
  const dest={to:from,index:from<0?0:i};
  const data=unit?{from,id:unit.id,i,castleId,deployed:from===1}:null;
  const name=unit&&cards[unit.id].name;
  const title=name?`${zone} · ${name} · ${unit.n}`:from<0?'Koulutus '+(i+1):`${zone} · Vapaa paikka ${i+1}`;
  const detail=()=>{s.exchange40=null;s.open('card',unit.id)};
  const use=()=>{
    const source=s.exchange40;
    if(source&&(from>=0||source.from>=0))return commit(s,source,dest);
    s.notice40=null;
    if(data){s.exchange40=source?.id===data.id?null:{...data,choose59:!!s.shift59};return}
    s.exchange40=null;
    if(from<0||!list.home)return s.open('train41');
    if(!s.g.strategy46)s.cityLog40=false;
    s.reserveOpen43=true;s.focus=-1;
  };
  const bounds=from<0?r:slotHit43(s.deck43.rows[from],i);
  bind(u,bounds,title,use);
  const hit=s.areas.at(-1);
  if(data)hit.drag40=data;
  const active=s.drag40?.data??s.exchange40;
  const selected=!!unit&&active?.from===from&&active.id===unit.id;
  table.prints.push({...unit,empty:!unit,r,from,i,selected,use,detail,title,drag:data,
    key:from+'-'+(unit?.id??'empty'+i),hot:over(s,bounds),hit});
}
export function formation40(s,u){
  const {W,H,c}=u,v=deckPlan41(W,H,!!s.fold40,!!s.g.strategy46);
  if(s.m||s.fold40||s.reduce||performance.now()-s.swapStart44>=460)s.swapStart44=null;
  s.hover37=null;s.cardLifts41=[];s.lifting41=false;s.raisedHit41=null;
  if(s.fold40||s.m||s.drag40)s.overCard41=null;
  if(s.drawerWasOpen43&&!s.reserveOpen43)s.exchange40=null;
  s.drawerWasOpen43=!!s.reserveOpen43;
  if(s.fold40||s.m){s.exchange40=null;s.reserveOpen43=false}
  if(s.my>=v.y||s.drag40||s.reserveOpen43&&over(s,v.drawer))s.tip='';
  u.hit(0,v.y,W,v.h,'',(x,y)=>{
    if(v.away47&&[v.heroes[1],v.swap,v.rows[1].area].some(r=>inside(x,y,r)))return;
    s.exchange40=null;s.reserveOpen43=false;
  });
  if(s.fold40){
    s.rows40=s.deck43=null;s.lift41?.clear();
    c.save();table41(s,u,v);c.restore();return;
  }
  v.drawerOpen=!!s.reserveOpen43;
  s.deck43=v;s.rows40=v.rows;
  const list=roster(s.g),pages=Math.max(1,Math.ceil(list.reserve.length/armyLimit));
  const page=s.reserve40=clamp(s.reserve40||0,0,pages-1);
  // Visibility belongs to this frame, never to the saved detachment. Keep the
  // full roster for reserve42 and transfer validation even when the scout is away.
  if(s.g.strategy46&&list.post&&!atGate(s.g,s.g,list.post.id)){
    v.away47=v.rows[1].hidden=true;
    s.swapStart44=null;
    if(s.exchange40?.from===1)s.exchange40=null;
    if(s.drag40?.data.from===1)s.drag40=null;
  }
  const selected=s.exchange40;
  if(selected){
    const group=selected.from<0?s.reserveOpen43&&list.reserve:list.groups[selected.from];
    if(selected.castleId!==list.castleId||!group||!group.some(p=>p.id===selected.id)||
      (selected.from>=0&&list.placed[selected.from][selected.i]?.id!==selected.id))s.exchange40=null;
  }
  c.save();
  const table=table41(s,u,v,list,page,pages);
  const rows=v.rows.filter(row=>!row.hidden);
  for(const [j,row] of rows.entries())for(const [i,r] of row.slots.entries())slot(s,u,table,list,j,i,r,list.placed[j][i]);
  if(list.post)for(const [j,{header:r}] of rows.entries()){
    const title='Lähtöpaikat · '+(j?'Retki':'Linna');
    const hot=over(s,r);
    if(hot)s.tip=title;
    if(r.w>155)u.txt('✥',r.x+14,r.y+r.h/2,Math.min(20,r.h*.8),hot?mint:gold,'center');
    bind(u,r,title,()=>{s.exchange40=null;s.open('position45',j)});
  }
  if(s.reserveOpen43){
    for(const [i,r] of v.reserveSlots.entries())slot(s,u,table,list,-1,i,r,list.reserve[page*armyLimit+i]);
  }
  const {x,y,data}=s.drag40??{x:s.mx,y:s.my,data:s.exchange40};
  // Once a deployed card is selected the reserve tab is itself a destination,
  // including when the drawer has no free cell or is folded shut.
  const returnToReserve=v.city46 && s.exchange40?.from>=0;
  if(returnToReserve){
    const tab=s.areas.findLast(a=>a.title==='Reservi');
    if(tab)tab.fn=()=>commit(s,data,{to:-1,index:0});
  }
  const dest=!s.drag40&&!returnToReserve&&over(s,v.reserve)?null:target(v,s.reserveOpen43,x,y);
  const plan=proposal(s,data,dest);
  hand41(s,u,v,table);
  // The screen-space card loupe can otherwise hide the tap controls and
  // the entire destination row on a phone. Keep ordinary hover previews.
  if(v.city46 && s.exchange40)s.preview59=null;
  if(s.swapStart44!=null){
    s.raisedHit41=s.overCard41=null;
    const top=v.previewBottom??v.y-55;
    u.hit(0,top,W,H-top,'',()=>{});
    s.lifting41=true;
  }
  if(dest&&plan){
    // Merging always lands on the existing species, even if a gap was targeted.
    if(plan.index!=null)dest.index=plan.index;
    const r=dest.to<0?(inside(x,y,v.reserve)?v.reserve:v.reserveArea):v.rows[dest.to].slots[dest.index];
    if(dest.to>=0){
      const a=v.city46?{...r,angle:0}:fan42(v,dest.to,dest.index,0);
      c.save();c.translate(a.x+a.w/2,a.y+a.h/2);c.rotate(a.angle);
      c.strokeStyle=plan.error?'#ff8b67':mint;c.lineWidth=3;c.strokeRect(-a.w/2,-a.h/2,a.w,a.h);c.restore();
    }else{
    c.strokeStyle=plan.error?'#ff8b67':mint;c.lineWidth=2;c.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);
    }
  }
  if(s.drag40)ghost(s,u,plan);
  else if(!s.m){
    const note=s.notice40?.until>performance.now()?s.notice40.msg:null;
    const label=note||(data&&(plan?.label||plan?.error||'Valitse kohde · peru napauttamalla uudelleen'));
    if(label){
      const side=s.reserveOpen43&&v.sideNote;
      const width=side?v.drawer.x:W;
      const top=s.reserveOpen43&&!side?v.drawer.y:Math.min(v.previewBottom??v.y,v.rows[0].header.y);
      if(data&&v.city46&&!note){
        // Tap a source, arm quantity choice, then tap a destination. On a short
        // phone the drawer reaches the top, so use the space beside its tab.
        const {dy,scale}=offset53(s,'deck');
        const below=top+dy/scale<38 && (H-dy)/scale-H>=38;
        const tight=!below && top+dy/scale<38,span=tight?v.reserve.x:width;
        const h=tight?v.reserve.h:34,y=below?H+2:tight?v.reserve.y:top-h-2;
        const w=Math.min(132,span-8),cx=span/2;
        const prompt=plan?.error || (data.choose59?'Valitse kohde':plan?.label||'Valitse kohde');
        if(span>=275)hint({...u,W:cx+6},prompt,!plan?.error,cx-68,y+(h-29)/2);
        u.button(span>=275?cx+5:cx-w/2,y,w,h,data.choose59?'✓ Valitse määrä':'Valitse määrä',()=>{
          data.choose59=!data.choose59;
        },data.choose59);
      }else hint(side?{...u,W:width}:u,label,!note&&!plan?.error,width/2,Math.max(2,top-33));
    }
  }
  c.restore();
}
