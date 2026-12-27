// The campaign tray, courtyard projection and pointer picking use deckHeight41.
const rect=(x,y,w,h)=>({x,y,w,h});
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const slots=r=>Array.from({length:7},(_,i)=>rect(r.x+i*(r.w/7),r.y,r.w/7,r.h));
// Only the two paper prints extend beyond the table. The holder, labels,
// seal and both troop lanes remain fixed even when a party is travelling.
function fan48(v,x,top,width,height){
  const seal=limit(Math.round(width*.132),Math.min(26,width*.21),42);
  const band=Math.min(seal,Math.max(20,height*.16));
  const line=top+height-band, mid=x+width/2;
  const rise=v.drawerOpen||v.logOpen?0:Math.min(v.y*.27,Math.max(44,height*.45),135);
  const cap=top-rise;
  const angle=.112, cos=Math.cos(angle), sin=Math.sin(angle), aspect=720/512;
  const w=Math.min((width-4)/(cos+aspect*sin+.65),(line-cap-3)/(aspect*cos+sin));
  const h=w*aspect, bw=w*cos+h*sin,bh=h*cos+w*sin;
  const labelW=(width-seal-6)/2;
  v.swap=rect(mid-seal/2,top+height-seal,seal,seal);
  for(const [j,dir] of [-1,1].entries()){
    const cx=mid+dir*w*.325,cy=line-bh/2-2-(j?0:Math.min(height*.06,line-cap-bh-2));
    const label=rect(j?mid+seal/2+3:x,line,labelW,band);
    const left=Math.min(cx-bw/2,label.x),right=Math.max(cx+bw/2,label.x+label.w);
    const contains=(px,py)=>{
      if(py>=line)return py<=line+band&&px>=label.x&&px<=label.x+label.w;
      if(py>=v.swap.y&&Math.abs(px-mid)<=seal/2)return false;
      const dx=px-cx,dy=py-cy;
      return Math.abs(dx*cos+dy*dir*sin)<=w/2&&Math.abs(dy*cos-dx*dir*sin)<=h/2;
    };
    v.heroes[j]={...rect(left,cy-bh/2,right-left,line+band-cy+bh/2),
      angle:dir*angle,cx,cy,printW:w,printH:h,label,contains};
  }
}
export function cityLayout46(v){
  const {W,H,y,h,folded}=v;
  v.city46=true;
  if(folded)return;
  const phone=v.phone=v.phone&&h>=200;
  const tiny=phone&&h<220;
  const pad=v.pad=tiny?4:Math.round(limit(h*.026,4,phone?7:12));
  const gap=tiny?2:3,top=y+pad,rail=tiny?24:Math.round(limit(h*.145,26,54));
  const body=h-pad-rail-gap,bottom=top+body,edge=W-pad;
  // Keep the five store hits separate from the small journal tab.
  v.fold=undefined;
  const logW=Math.round(limit(W*.12,44,106));
  v.log=rect(pad,H-rail+1,logW,Math.max(22,rail-pad-1));
  v.shelf=rect(pad+logW,H-rail,W-pad-logW,rail);
  let x=pad,start=top,right=edge,heroH=body,pair;
  if(phone){
    heroH=Math.max(40,Math.min(Math.round(body*.41),body-108));
    pair=Math.floor((W-2*pad)*.55);
    const left=pad+pair+gap;
    v.nav=rect(left,top,edge-left,heroH/2);
    v.tools=rect(left,top+heroH/2,edge-left,heroH/2);
    start=top+heroH+gap;
  }else{
    const compact=W<1000;
    const tools=Math.round(W*(compact?.252:.225));
    const bank=body/2;
    v.nav=rect(edge-tools,top,tools,bank);
    v.tools=rect(edge-tools,top+bank,tools,bank);
    right=edge-tools-gap;
    pair=Math.round(Math.max(100,Math.min(W*.31,body*1.59,right-pad-(W<500?175:238)-gap)));
    x=pad+pair+gap;
  }
  fan48(v,pad,top,pair,heroH);
  const rowH=(bottom-start-gap)/2,head=Math.round(limit(rowH*.204,15,30));
  for(const [j,row] of v.rows.entries()){
    const Y=start+j*(rowH+gap),area=rect(x,Y+head,right-x,rowH-head);
    Object.assign(row,{area,header:rect(x,Y,area.w,head),slots:slots(area),bleed:0,
      cardW:Math.min(area.w/7-3,area.h*.65)});
  }
  // Leave the tab exposed when the drawer opens, even on a short phone.
  const tabH=Math.round(limit(h*.115,25,34)),tabW=Math.min(184,v.nav.w);
  v.reserve=rect(edge-tabW,y-tabH-2,tabW,tabH);
  v.previewBottom=Math.min(v.reserve.y,v.heroes[0].y,v.heroes[1].y);
  v.drawer.h=Math.min(v.drawer.h,v.reserve.y-6);
  v.drawer.y=v.reserve.y-v.drawer.h-2;
  v.dHead=Math.min(48,v.drawer.h*.28);
  v.reserveArea.y=v.drawer.y+v.dHead;
  v.reserveArea.h=v.drawer.h-v.dHead-8;
  v.reserveSlots=slots(v.reserveArea);
}