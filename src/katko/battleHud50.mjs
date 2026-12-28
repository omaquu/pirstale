import * as C from './combat.mjs';
import {gold,mint,light} from './ink35.mjs';
// Strategy battles only. Keep the HUD and spell anchors in CSS pixels;
// lens39 receives the remaining rectangle, not the HUD's outer bounds.
const {min,max,round}=Math, ratio=720/512;
const fit=(v,lo,hi)=>round(min(hi,max(lo,v)));
export function layout50(W,H){
  const portrait=W<H, rail=!portrait&&(W<955||H<545), desktop=!portrait&&!rail;
  const gap=desktop?7:4, head=desktop?53:43;
  const controlW=portrait?W-gap*2:rail?fit(W*.2,124,159):fit(W*.158,168,213);
  const queueW=portrait?controlW:W-controlW-gap*3, compact=queueW<530;
  const dock=portrait?fit(H*.18,114,156):rail?fit(H*.238,compact?112:89,116):fit(H*.16,125,159);
  const actionH=portrait?fit(H*.055,42,49):dock;
  const actions={x:W-controlW-gap,y:H-actionH-gap,w:controlW,h:actionH};
  const queue={x:gap,y:portrait?actions.y-gap-dock:actions.y,w:queueW,h:dock};
  // A short portrait iframe needs one row of skills rather than a second
  // actor caption. Leave the terrain line and both commander lanes clear.
  const stacked=portrait&&H>=560;
  const band=stacked?fit(H*.18,130,172):portrait?65:rail?41:59;
  const available=W-gap*2,hw=min(856,available),width=min(1240,available);
  const header50={x:(W-hw)/2,y:4,w:hw,h:head-6};
  const skills50={x:(W-width)/2,y:head+gap,w:width,h:band};
  const terrain50=portrait?{...skills50,y:skills50.y+band-24,h:24}:
    {...skills50,w:rail?fit(width*.17,76,145):fit(width*.18,168,205)};
  const start=skills50.y+band+gap, end=queue.y-gap;
  const d=portrait?fit((end-start)*.118,32,78):fit(min(available*.071,(end-start)*.29),32,122);
  const edge=d+2*gap;
  const top=portrait?start+edge:start, bottom=portrait?end-edge:end;
  const x=portrait?0:edge, field=W-2*x;
  const commanders50=[0,1].map(side=>portrait?
    {x:W/2,y:side?start+edge/2:end-edge/2,d}:
    {x:side?x+field+edge/2:x-edge/2,y:(top+bottom)/2,d});
  const portraitXY=[commanders50[0].x,commanders50[0].y];
  return {queue,compact,actions,portrait,stacked,rail,desktop,top,bottom,x,field,head,
    portraitXY,upright:portrait,commanders50,header50,skills50,terrain50};
}
const coral='#ffac94';
const cover='Ylämaalla ampumasuoja −25 % / korkeustaso, enintään 50 %.';
export const moves50=b=>b.command?C.commanderMoves(b.leader):
  C.unitMoves50(b);

// The first two entries belong to the same movable panel as the rest of
// the queue. Keep titles outside the small print, including on phones.
export function turnCards50(u,l,turn,order,inspect,head,footer){
  const {queue,compact}=l, gap=4;
  const y=queue.y+(compact?head:0),h=queue.h-(compact?head+footer:0);
  const slot=compact?(queue.w-8)/2:min(266,round(queue.w*.31),h+126);
  order.slice(0,2).forEach((id,j)=>{
    const hero=id===-1,v=turn.units[id],type=hero?turn.leader:v.type;
    const name=hero?C.leaders[type].name:C.cards[type].name;
    const side=v?.side?'Vihollinen':hero?'Oma sankari':'Oma',n=hero?1:C.count(v);
    const title=j?'Seuraavana':'Nyt',tone=v?.side?coral:mint;
    const x=queue.x+(compact?gap:0)+j*slot,w=slot-gap,big=w>=210&&h>=100;
    const pad=big?10:7,cw=min((h-2*pad)/ratio,w*.39),cy=y+(h-cw*ratio)/2;
    const tw=w-cw-pad*3,cx=x+pad*2+cw+tw/2;
    u.plate(x,y,w,h,j?0:1);
    u.face(type,hero,x+pad,cy,cw,null);
    u.rect(x+pad,cy+cw*ratio,cw,2,tone);
    u.txt(title.toUpperCase(),cx,y+h*.22,big?15:12,gold,'center',tw);
    u.txt(name,cx,y+h*.51,big?18:14,light,'center',tw,true);
    u.txt(`${side} ×${n}`,cx,y+h*.78,big?15:12,tone,'center',tw);
    inspect(id,x,y,w,h,`${title} · ${side} ×${n} · ${name}`);
  });
  return compact?0:slot*min(2,order.length);
}

export function skills50(s,u,l,b,can,ability,inside,attack){
  const {skills50,terrain50,portrait,stacked,desktop}=l,{y,h}=skills50;
  const inset=portrait?0:terrain50.w+4,x=skills50.x+inset,w=skills50.w-inset;
  const actor=b.command?null:C.active(b),moves=moves50(b);
  const name=actor?`${C.cards[actor.type].name} ×${C.count(actor)}`:C.leaders[b.leader].name;
  const status=actor?.side?'Vihollisen vuoro':actor?'Oma vuoro':`Isku ${attack}${b.spark?' +'+b.spark:''}`;
  const terrain=b.field50.name;
  const badge=desktop?min(188,w*.19):0;
  if(stacked||badge){
    const bw=portrait?w:badge-4,bh=portrait?28:h,cx=x+bw/2;
    u.plate(x,y,bw,bh);
    const tone=actor?.side?coral:gold;
    if(portrait)u.txt(`${name}  ·  ${status}`,cx,y+14,14,tone,'center',bw-18,true);
    else {
      u.txt(name,cx,y+bh*.33,16,tone,'center',bw-20,true);
      u.txt(status,cx,y+bh*.7,13,light,'center',bw-20);
    }
  }
  const cols=stacked?min(2,moves.length):moves.length;
  const rows=Math.ceil(moves.length/cols),dx=(w-badge)/cols;
  const top=stacked?y+30:y,dy=portrait?(terrain50.y-2-top)/rows:h;
  moves.forEach((m,j)=>{
    const valid=can&&!actor?.side&&(!b.command||C.targets(b,j).length>0);
    const selected=valid&&j===s.choice;
    const a=x+badge+j%cols*dx+2,z=top+Math.floor(j/cols)*dy+2;
    const width=dx-4,height=dy-4,over=inside(s,a,z,width,height);
    const tint=valid?m.color??mint:'#b9b1c0';
    u.cache(['move50',j,m.name,tint,valid,selected,over].join(':'),a,z,width,height,
      tile=>ability(tile,a,z,width,height,j,m.name,tint,valid,selected,over,true));
    u.hit(a,z,width,height,m.name,valid?()=>{s.choice=j}:null);
    if(over&&!s.m&&!s.anim)s.tip=m.desc||m.text||m.ops?.map(([op,k])=>({hit:`Isku ${round(100*k)} %`,burst:`Alue ${round(100*k)} %`,sunder:`Kilven murto ${k}`})[op]||op).join(' · ')||m.name;
  });
  // The terrain note stays out of both edge portraits and the playable grid.
  const {x:a,y:z,w:width,h:height}=terrain50,long=desktop;
  u.plate(a,z,width,height);
  const title=portrait?`${terrain} · ${b.siege?'Muuri +'+(b.siege.cover??0)+' kilpeä':'Ampumasuoja −25 % / taso (max. 50 %)'}`:terrain;
  u.txt(title,a+width/2,z+(long?14:height/2),long?15:12,gold,'center',width-15,true);
  if(long&&b.siege){
    u.txt(b.siege.breach!=null?'Muuri murrettu':b.siege.walls?'Kulku portista':'Ei muuria',a+width/2,z+31,12,light,'center',width-15);
    u.txt(`+${b.siege.cover??0} kilpeä / ryhmä`,a+width/2,z+46,12,light,'center',width-15);
  }else if(long){
    u.txt('Ampumasuoja ylämaalla',a+width/2,z+31,12,light,'center',width-15);
    u.txt('−25 % / taso, enintään 50 %',a+width/2,z+46,12,light,'center',width-15);
  }
  if(inside(s,a,z,width,height)&&!s.m)s.tip=b.siege?b.siege.name:cover;
}
