// Logical pixels. Card transforms are independent of the fixed drop cells.
const rect=(x,y,w,h)=>({x,y,w,h});
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const portrait=(W,H)=>W<740 && H>W*.8 || W<540;
export function deckHeight41(W,H,folded=false,strategy46=false) {
  if(folded)return W<580?79:H<510?44:54;
  return Math.round(portrait(W,H) ? Math.min(H*.5,Math.max(320,W*1.07))
    : Math.min(H*.48,Math.max(172,Math.min(W*.201,H*.34))));
}
function slots(area){
  const w=area.w/7;
  return Array.from({length:7},(_,i)=>rect(area.x+i*w,area.y,w,area.h));
}
export function deckPlan41(W,H,folded=false,strategy46=false) {
  const h=deckHeight41(W,H,folded,strategy46),y=H-h;
  const phone=portrait(W,H), short=h<218;
  const pad=Math.round(clamp(h*.035,5,phone?10:14));
  if(folded){
    const across=W>=580, w=across?clamp(W*.19,126,205):W;
    return {W,H,h,y,phone,short,pad,folded,
      shelf:rect(0,y,across?W-w:W,across?h:44),
      fold:rect(W-w,across?y:y+44,w,across?h:h-44)};
  }
  const shelfH=phone?42:Math.round(clamp(h*.177,32,65));
  const shelf=rect(0,H-shelfH,W,shelfH),top=y+pad,body=shelf.y-top-3;
  const left=W*.18,right=W*.112;
  const buttonH=phone?clamp(body*.125,32,54):body*.315;
  const logH=phone?clamp(body*.155,33,78):body-buttonH-3;
  const log=rect(pad,top,phone?W*.49-pad:left-pad,logH);
  const nav=rect(pad,top+logH+3,phone?W/2-pad:log.w,buttonH);
  const foldH=phone?logH:body*.175;
  const reserveH=phone?logH:body*.225;
  const fold=rect(phone?W*.84:W-right,phone?top:shelf.y-foldH-3,phone?W*.16-pad:right-pad,foldH);
  const reserve=rect(phone?W*.49+3:W-right,top,phone?W*.24-3:right-pad,reserveH);
  const tools=phone?rect(W/2,nav.y,nav.w,buttonH):rect(reserve.x,top+reserveH+3,reserve.w,body-reserveH-foldH-6);
  const seal=phone?Math.min(logH,W*.1):Math.min(body*.235,W*.033);
  const swap=phone?rect(.785*W-seal/2,top+(logH-seal)/2,seal,seal)
    :rect((left+W-right-seal)/2,top+(body-seal)/2,seal,seal);
  const start=phone?nav.y+nav.h+2:top;
  const height=(shelf.y-start-2)/(phone?2:1),width=phone?W-2*pad:swap.x-left-pad;
  const head=clamp(height*.15,16,40),hw=Math.min(width*.332,(height-head)*(phone?.74:.89));
  const bleed=phone?0:Math.min(height*.21,51);
  const heroes=[];
  const rows=[0,1].map(j=>{
    const x=phone?pad:j?swap.x+seal:left+pad,Y=start+(phone?height*j:0);
    const heroLeft=phone||j===1;
    const header=rect(x+(heroLeft?hw:0),Y-bleed,width-hw,head);
    heroes.push(rect(x+(heroLeft?0:width-hw),Y+head,hw,height-head));
    // Leave room for tilted corners on both ends of each fan.
    const cardW=Math.min((height-head+bleed)*.632,header.w*.433);
    // A negative lip used to shift the edge badges over the Hero on short,
    // narrow screens. Keep the centre of every badge inside its hit lane.
    const lip=Math.max(cardW*.36,Math.min((header.w-7*19)/2,cardW*.51));
    const area=rect(header.x+lip,Y+head,header.w-2*lip,height-head);
    return {header,area,cardW,bleed,slots:slots(area)};
  });
  const sideNote=y<345&&W>=540;
  const drawerW=Math.min(W-2*pad,sideNote?Math.max(292,W*.55):Math.max(492,W*.48),1020);
  const drawerH=Math.min(y-bleed-8,clamp(drawerW*.255+46,125,302));
  const drawer=rect(W-pad-drawerW,y-bleed-drawerH+1,drawerW,drawerH);
  const dHead=Math.min(48,drawerH*.28);
  const reserveArea=rect(drawer.x+8,drawer.y+dHead,drawer.w-16,drawerH-dHead-8);
  return {W,H,h,y,nav,tools,log,heroes,swap,fold,rows,pad,phone,short,shelf,reserve,
    drawer,sideNote,dHead,reserveArea,reserveSlots:slots(reserveArea)};
}
// Include each fan's exposed outer edges in the first and last hit.
// Never let an interior slot shift while a print lifts or is dragged.
export function slotHit43(row,i){
  const r=row.slots[i],lip=row.area.x-row.header.x;
  return {...r,x:r.x-(i===0?lip:0),w:r.w+(i===0||i===6?lip:0),y:r.y-row.bleed,h:r.h+row.bleed};
}
export function fan42(view,j,i,z){
  const r=j<0?view.reserveSlots[i]:view.rows[j].slots[i],aspect=720/512;
  const t=(i-3)/3,tilt=t*.146+(i%2?.005:-.005),angle=tilt*(1-z);
  const base=j<0?Math.min(r.w*1.04,r.h*.95/aspect):view.rows[j].cardW;
  const arch=j<0?0:Math.min(.068*r.h,Math.max(0,.94*(r.h+view.rows[j].bleed)-base*aspect));
  const bottom=r.y+r.h*.945-arch*(1-t*t)-Math.abs(tilt)*base/2-Math.min(11,r.h*(j<0?.04:.085))*z;
  const top=j<0?view.reserveArea.y:view.phone||view.drawerOpen?view.rows[j].header.y+2:0;
  const peak=Math.max(base,Math.min(base*1.38,view.H*.29,(bottom-top)/aspect));
  const w=base+z*(peak-base),h=w*aspect;
  const x=clamp(r.x+(r.w-w)/2,2,view.W-w-2);
  return {x,y:bottom-h,w,h,angle};
}
export function lift41(memory,id,on,now,reduce){
  const v=memory.get(id)??{t:now,level:0};
  const dt=Math.max(0,now-v.t);v.t=now;
  v.level=reduce?Number(on):Math.max(0,Math.min(1,v.level+(on?dt/130:-dt/105)));
  if(!on&&!v.level)memory.delete(id);else memory.set(id,v);
  return v.level*v.level*(3-2*v.level);
}