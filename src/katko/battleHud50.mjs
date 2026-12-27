import * as C from './combat.mjs';
import {gold,mint,light} from './ink35.mjs';
// Strategy battles only. Keep the HUD and spell anchors in CSS pixels;
// lens39 receives the remaining rectangle, not the HUD's outer bounds.
const {min,max,round}=Math, ratio=720/512;
const fit=(v,lo,hi)=>round(min(hi,max(lo,v)));
export function layout50(W,H){
  const portrait=W<H, rail=!portrait&&(W<955||H<545), desktop=!portrait&&!rail;
  const gap=desktop?7:4, head=desktop?53:43;
  const dock=portrait?fit(H*.132,88,135):rail?fit(H*.238,89,116):fit(H*.16,125,159);
  const controlW=portrait?W-gap*2:rail?fit(W*.2,124,159):fit(W*.158,168,213);
  const actionH=portrait?fit(H*.055,42,49):dock;
  const actions={x:W-controlW-gap,y:H-actionH-gap,w:controlW,h:actionH};
  const queue={x:gap,y:portrait?actions.y-gap-dock:actions.y,w:portrait?controlW:actions.x-gap*2,h:dock};
  const band=portrait?fit(H*.18,130,172):rail?41:fit(H*.06,48,60);
  const left=portrait?fit(W*.255,82,135):rail?fit(W*.162,93,145):fit(W*.14,148,210);
  const available=W-left-gap*3, mid=left+gap*2+available/2;
  const hw=portrait?W-gap*2:min(856,available);
  const header50={x:portrait?gap:mid-hw/2,y:4,w:hw,h:head-6};
  const width=min(1040,available);
  const skills50={x:mid-width/2,y:head+gap,w:width,h:band};
  const h=portrait?band:min(queue.y-gap*2,left*ratio+(rail?44:53));
  const hero={x:gap,y:portrait?skills50.y:gap,w:left,h};
  const pad=portrait||rail?4:9, cap=portrait?40:rail?53:78;
  const cardW=min(left-pad*2,(h-cap)/ratio),cardX=gap+(left-cardW)/2;
  const cardY=hero.y+(portrait?19:rail?23:31);
  const start=skills50.y+band+gap, end=queue.y-gap;
  const d=portrait?fit((end-start)*.118,32,78):fit(min(available*.071,(end-start)*.29),32,122);
  const edge=d+2*gap;
  const top=portrait?start+edge:start, bottom=portrait?end-edge:end;
  const x=portrait?0:left+gap*2+edge, field=portrait?W:available-2*edge;
  const commanders50=[0,1].map(side=>portrait?
    {x:W/2,y:side?start+edge/2:end-edge/2,d}:
    {x:side?x+field+edge/2:x-edge/2,y:(top+bottom)/2,d});
  const portraitXY=[commanders50[0].x,commanders50[0].y];
  return {hero,queue,actions,portrait,rail,desktop,top,bottom,x,field,head,cardW,cardX,cardY,
    portraitXY,upright:portrait,commanders50,header50,skills50};
}
const coral='#ffac94';
const cover='Ylämaalla ampumasuoja −25 % / korkeustaso, enintään 50 %.';
export const moves50=b=>b.command?C.commanderMoves(b.leader):
  C.unitMoves50(b);

// Use exactly the initiative snapshot shown in the bottom queue. The index
// is into the original unit array; -1 is the commander's next round.
export function next50(u,l,turn,inspect){
  const id=C.turnOrder38(turn,2)[1];
  if(id==null)return;
  const {hero:{x,y,w,h},cardX,cardY,cardW,desktop}=l;
  const hero=id===-1,v=turn.units[id],type=hero?turn.leader:v.type;
  const name=hero?C.leaders[type].name:C.cards[type].name;
  const side=v?.side?'Vihollinen':hero?'Oma sankari':'Oma',n=hero?1:C.count(v);
  const tone=v?.side?coral:mint,mid=x+w/2,bottom=cardY+cardW*ratio;
  u.plate(x,y,w,h);
  u.txt('SEURAAVANA',mid,(y+cardY)/2,desktop?14:11,gold,'center',w-13);
  u.face(type,hero,cardX,cardY,cardW,null);
  u.rect(cardX,bottom,cardW,2,tone);
  if(desktop)u.txt(name,mid,bottom+18,17,light,'center',w-16,true);
  u.txt(`${side} ×${n}`,mid,(bottom+y+h)/2+(desktop?11:1),desktop?14:12,tone,'center',w-10);
  inspect(id,x,y,w,h,`Seuraavana · ${side} ×${n} · ${name}`);
}

export function skills50(s,u,l,b,can,ability,inside,attack){
  const {skills50:{x,y,w,h},portrait,desktop,hero}=l;
  const actor=b.command?null:C.active(b),moves=moves50(b);
  const name=actor?`${C.cards[actor.type].name} ×${C.count(actor)}`:C.leaders[b.leader].name;
  const status=actor?.side?'Vihollisen vuoro':actor?'Oma vuoro':`Isku ${attack}${b.spark?' +'+b.spark:''}`;
  const terrain=b.field50.name;
  const badge=desktop?min(188,w*.19):0;
  if(portrait||badge){
    const bw=portrait?w:badge-4,bh=portrait?28:h,cx=x+bw/2;
    u.plate(x,y,bw,bh);
    const tone=actor?.side?coral:gold;
    if(portrait)u.txt(`${name}  ·  ${status}`,cx,y+14,14,tone,'center',bw-18,true);
    else {
      u.txt(name,cx,y+bh*.33,16,tone,'center',bw-20,true);
      u.txt(status,cx,y+bh*.7,13,light,'center',bw-20);
    }
  }
  const cols=portrait?min(2,moves.length):moves.length;
  const rows=Math.ceil(moves.length/cols),dx=(w-badge)/cols;
  const dy=portrait?(h-56)/rows:h,top=portrait?y+30:y;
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
  const long=!portrait&&l.queue.y-hero.y-hero.h>70;
  const a=portrait?x:hero.x,z=portrait?y+h-24:hero.y+hero.h+4;
  const width=portrait?w:hero.w,height=long?59:24;
  if(!portrait&&z+height>l.queue.y-3)return;
  u.plate(a,z,width,height);
  const title=portrait?`${terrain} · ${b.siege?'Muuri +'+(b.siege.cover??0)+' kilpeä':'Ampumasuoja −25 % / taso (max. 50 %)'}`:terrain;
  u.txt(title,a+width/2,z+(long?14:12),long?15:12,gold,'center',width-15,true);
  if(long&&b.siege){
    u.txt(b.siege.breach!=null?'Muuri murrettu':b.siege.walls?'Kulku portista':'Ei muuria',a+width/2,z+31,12,light,'center',width-15);
    u.txt(`+${b.siege.cover??0} kilpeä / ryhmä`,a+width/2,z+46,12,light,'center',width-15);
  }else if(long){
    u.txt('Ampumasuoja ylämaalla',a+width/2,z+31,12,light,'center',width-15);
    u.txt('−25 % / taso, enintään 50 %',a+width/2,z+46,12,light,'center',width-15);
  }
  if(inside(s,a,z,width,height)&&!s.m)s.tip=b.siege?b.siege.name:cover;
}
