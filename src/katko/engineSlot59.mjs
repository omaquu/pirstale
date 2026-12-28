import {enginePlan49,guardShot59,price49} from './artillery49.mjs';
import {armsArt49} from './armsArt49.mjs';
import {bind,center,mid,over,plate,metal,gradient} from './table42.mjs';
import {gold,light,mint,mute} from './ink35.mjs';
import {offset53} from './layout53.mjs';

// Resolve both the physical card and its duty again at click time. No troop
// index, drag handle or client-side inventory is associated with this socket.
function current(s,j){
  const g=s.g,post=g.posts42?.find(p=>p.scout===g.leader);
  const i=j?g.leader:post?.guard;
  if(!g.strategy46||!post||i==null||s.m||s.busy||s.drag40||s.swapStart44!=null)return;
  return enginePlan49(g,i);
}
const same=(a,b)=>a&&b&&a.id===b.id&&a.seat===b.seat;
function controls(s,u,v,j,plan,title){
  const {c,txt}=u,{dy,scale=1}=offset53(s,'deck');
  // Stay in the deck's coordinate system even when moved to the top edge.
  const above=v.previewBottom+dy/scale,below=(u.H-dy)/scale-v.H;
  const h=Math.min(79,Math.max(52,Math.max(above,below)-6)),w=Math.min(v.W-8,426);
  const y=above>=below?v.previewBottom-h-3:v.H+3,x=v.W-w-4;
  const r={x,y,w,h},close=()=>{s.engine59=null;s.focus=-1};
  plate(c,r,gradient(c,y,h,'#552a2b','#1d0d16'),metal(c,y,h));
  bind(u,r,'',()=>{});
  txt(`${title} · Reservissä ${plan.reserve}`,x+9,y+h*.21,15,gold,'left',w-49,true);
  const cancel={x:x+w-34,y,w:34,h:h*.42};
  txt('×',center(cancel),mid(cancel),21,light,'center');bind(u,cancel,'Sulje katapultit',close);
  const actions=[['buy',`Osta · ${price49.gold} kuparia, ${price49.ore} malmia`,.48],['load','Kuormaa',.28],['unload','Pura',.24]];
  let left=x+3;
  for(const [op,label,fraction] of actions){
    const width=(w-6)*fraction,button={x:left+1,y:y+h*.42,w:width-2,h:h*.58-4};
    const hot=over(s,button),lock=plan[op];left+=width;
    plate(c,button,lock?'#241318':hot?'#854339':'#583034',lock?'#795644':gold,3);
    txt(label,center(button),mid(button),14,lock?mute:light,'center',button.w-6,true);
    if(hot)s.tip=lock||label;
    if(!lock)bind(u,button,label,()=>{
      const fresh=current(s,j);
      if(!same(s.engine59,plan)||!same(fresh,plan)||fresh[op]||fresh.loaded!==plan.loaded||fresh.reserve!==plan.reserve)return;
      s.send(op+'51',fresh.id,fresh.seat);
    });
  }
}
export function engineSlot59(s,u,v,list){
  if(!v.city46||v.folded||!s.g.strategy46||!list.post)return;
  const {c,txt}=u;
  if(s.m||s.reserveOpen43||s.exchange40||s.drag40||s.swapStart44!=null)s.engine59=null;
  let active=false;
  for(const [j,row] of v.rows.entries()){
    const r=row.engine59,i=j?s.g.leader:list.post.guard;
    if(!r||row.hidden||i==null)continue;
    const plan=enginePlan49(s.g,i),title=`Katapultit · ${j?'Retki':'Linna'} ${plan.loaded}/2`;
    const selected=same(s.engine59,plan),hot=over(s,r),color=j?mint:gold;
    const d=Math.min(r.w-4,r.h*.67,60);
    c.save();
    plate(c,{x:r.x+1.5,y:r.y+1.5,w:r.w-3,h:r.h-3},gradient(c,r.y,r.h,hot||selected?'#894531':'#452725','#190d15'),hot?light:color,3);
    if(!plan.loaded&&!hot)c.globalAlpha=.6;
    armsArt49(c,center(r),r.y+r.h*.37,d,'engine49');
    c.restore();
    txt(`${plan.loaded}/2`,center(r),r.y+r.h*.82,Math.min(18,r.h*.29),light,'center',r.w-3,true);
    if(hot)s.tip=title+(j?' · Murtaa muuria. Vihollisen vastatuli voi tuhota katapultin.':` · Avausisku piirittäjiin: ${guardShot59} / katapultti`);
    bind(u,r,title,()=>{
      if(!same(current(s,j),plan))return;
      s.exchange40=s.overCard41=null;s.reserveOpen43=false;
      s.engine59=same(s.engine59,plan)?null:{id:plan.id,seat:plan.seat};
    });
    if(selected){active=true;controls(s,u,v,j,plan,title)}
  }
  if(!active)s.engine59=null;
}
