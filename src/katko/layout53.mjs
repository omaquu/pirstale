// All geometry here is in HUD CSS pixels. Store only ratios of free space,
// never screen coordinates, campaign state or another PlayerHub panel's data.
export const layoutKey53='pirstale:katko:layout53:v1';
const clamp=n=>Math.min(1,Math.max(0,n));
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function read53(raw){
  try {
    return Object.fromEntries(Object.entries(JSON.parse(raw)).filter(([k,p])=>
      /^[a-z][a-z0-9:-]{0,62}$/i.test(k)&&valid(p)).map(([k,p])=>[k,p.map(clamp)]));
  }catch{return {}}
}
export function place53(r,W,H,p){
  if(!valid(p))return {x:r.x,y:r.y};
  const at=(base,free,t)=>free<=0?base:Math.round(free*clamp(t));
  return {x:at(r.x,W-r.w,p[0]),y:at(r.y,H-r.h,p[1])};
}
export function begin53(s,u){
  const l=s.layout53;if(!l)return;
  l.panels=[];l.W=u.W;l.H=u.H;l.dialog=null;
  if(!s.g?.strategy46)l.drag=null;
}
export const offset53=(s,key)=>s.layout53?.panels.find(p=>p.key===key)??{dx:0,dy:0};
export function move53(l,x,y){
  const d=l.drag, {box}=d;
  const ratio=(n,total)=>total>0?clamp(n/total):0;
  d.position=[ratio(box.x+x-d.x,l.W-box.w),ratio(box.y+y-d.y,l.H-box.h)];
}
export function hit53(a,dx,dy){
  const out={...a,x:a.x+dx,y:a.y+dy};
  const local=f=>(...args)=>{
    if(Number.isFinite(args[0]))args[0]-=dx;
    if(Number.isFinite(args[1]))args[1]-=dy;
    return f(...args);
  };
  if(a.contains)out.contains=local(a.contains);
  if(a.fn)out.fn=local(a.fn);
  if(a.slider)out.slider={...a.slider,set:local(a.slider.set)};
  return out;
}
export function panel53(s,u,key,label,r,draw){
  const l=s.layout53;
  if(!l||!s.g?.strategy46||!r||!(r.w>0&&r.h>0))return draw(0,0);
  const position=id=>(l.drag?.box.key===id?l.drag.position:null)??l.saved[id];
  const pos=position(key),point=place53(r,l.W,l.H,pos);
  // Only the unsaved map menu docks beside a repositioned roster. Do not
  // rewrite a deliberate player placement or change the camera dimensions.
  const rail=position('sidebar');
  if(key==='mapNav'&&!pos&&rail&&r.railWidth>0){
    const left=Math.round((l.W-r.railWidth)*clamp(rail[0])),right=left+r.railWidth;
    if(point.x<right&&point.x+r.w>left){
      if(left>=r.w)point.x=Math.max(0,left-r.w-8);
      else if(l.W-right>=r.w)point.x=Math.min(l.W-r.w,right+8);
    }
  }
  const {x,y}=point,dx=x-r.x,dy=y-r.y;
  l.panels.push({key,label,x,y,w:r.w,h:r.h,dx,dy});
  if(!dx&&!dy)return draw(0,0);
  const {mx,my,drag40}=s,{c}=u,start=s.areas.length;
  c.save();c.translate(dx,dy);s.mx-=dx;s.my-=dy;
  if(key==='deck'&&drag40)s.drag40={...drag40,x:drag40.x-dx,y:drag40.y-dy,startX:drag40.startX-dx,startY:drag40.startY-dy};
  try{return draw(dx,dy)}finally{
    c.restore();s.mx=mx;s.my=my;
    if(key==='deck'){
      if(s.drag40)s.drag40=drag40;
      if(s.raisedHit41){const a=s.raisedHit41;s.raisedHit41={...hit53(a,dx,dy),info:hit53(a.info,dx,dy)}}
    }
    for(let i=start;i<s.areas.length;i++){
      const a=s.areas[i],b=hit53(a,dx,dy);
      if(key.startsWith('menu:')&&a.x===0&&a.y===0&&a.w>=u.W&&a.h>=u.H)
        Object.assign(b,{x:0,y:0,w:l.W,h:l.H});
      b.panel53=key;s.areas[i]=b;
    }
  }
}
// Special books have their own sizes. Measure the live controls once per view;
// the shared menu renderer also supplies its exact decorative frame.
export function dialog53(s,u,draw,name=s.m?.tab){
  const l=s.layout53;if(!l||!s.g?.strategy46)return draw(u);
  l.panels=[];const key='menu:'+name;
  const prev=l.last?.key===key&&l.last.W===u.W&&l.last.H===u.H?l.last.r:null;
  return panel53(s,u,key,'Ikkuna',prev,(dx,dy)=>{
    const result=draw({...u,rect:(x,y,w,h,...a)=>{
      if(x===0&&y===0&&w>=u.W&&h>=u.H)u.rect(-dx,-dy,l.W,l.H,...a);
      else u.rect(x,y,w,h,...a);
    }});
    const cells=s.areas.filter(a=>a.w>0&&a.h>0&&!(a.w>=u.W&&a.h>=u.H));
    if(l.dialog)cells.push(l.dialog);
    if(cells.length){
      const x=Math.min(...cells.map(a=>a.x)),y=Math.min(...cells.map(a=>a.y));
      const w=Math.max(...cells.map(a=>a.x+a.w))-x,h=Math.max(...cells.map(a=>a.y+a.h))-y;
      l.last={key,W:u.W,H:u.H,r:{x,y,w,h}};
    }
    return result;
  });
}
