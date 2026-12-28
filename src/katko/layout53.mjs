// All geometry here is in HUD CSS pixels. Store only ratios of free space,
// never screen coordinates, campaign state or another PlayerHub panel's data.
export const layoutKey53='pirstale:katko:layout53:v1';
const clamp=n=>Math.min(1,Math.max(0,n));
const valid=p=>Array.isArray(p)&&(p.length===2||p.length===3)&&p.every(Number.isFinite);
const zoom53=n=>Math.max(.5,Math.round(clamp(n)*1000)/1000);
const scalable=key=>key==='deck'||key==='menu:report';
const scoped=['deck','tools','guide','cityNav','menu:report'];
const storageId=(l,key)=>scoped.includes(key)?`${key}:${l.W}x${l.H}`:key;
// Keep old ratios as defaults. Only an intentional edit creates a record for
// the current logical viewport. A resize never writes a clamped position back.
export function load53(l,raw){
  l.records=read53(raw);
  select53(l);
}
function select53(l){
  l.saved={...l.records};
  for(const key of scoped){
    const pos=l.records[storageId(l,key)];
    if(pos)l.saved[key]=pos;
  }
}
export function remember53(l,key,position){
  const id=storageId(l,key);
  if(position)l.saved[key]=l.records[id]=position;
  else {delete l.saved[key];delete l.records[id];delete l.records[key]}
}
export function read53(raw){
  try {
    return Object.fromEntries(Object.entries(JSON.parse(raw)).filter(([k,p])=>
      /^[a-z][a-z0-9:-]{0,62}$/i.test(k)&&valid(p)&&
      (p.length===2||scalable(k.replace(/:\d+x\d+$/,'')))).map(([k,[x,y,z]])=>
      [k,z==null?[clamp(x),clamp(y)]:[clamp(x),clamp(y),zoom53(z)]]));
  }catch{return {}}
}
export function place53(r,W,H,p){
  if(!valid(p))return {x:r.x,y:r.y};
  const at=(base,free,t)=>free<=0?base:Math.min(free,Math.round(free*clamp(t)));
  return {x:at(r.x,W-r.w,p[0]),y:at(r.y,H-r.h,p[1])};
}
export function begin53(s,u){
  const l=s.layout53;if(!l)return;
  if(l.W!==u.W||l.H!==u.H){
    l.W=u.W;l.H=u.H;
    if(l.records)select53(l);
  }
  l.panels=[];l.dialog=null;
  if(!s.g?.strategy46)l.drag=null;
}
export const offset53=(s,key)=>s.layout53?.panels.find(p=>p.key===key)??{dx:0,dy:0,scale:1};
function relative(l,box,x,y,factor=1){
  const ratio=(n,total)=>total>0?clamp(n/total):0;
  const above=(box.above??0)*factor;
  const pos=[ratio(x,l.W-box.w*factor),ratio(y+above,l.H-box.h*factor+above)];
  if(scalable(box.key))pos.push(zoom53(box.scale*factor));
  return pos;
}
export function resize53(l,box,scale,x,y){
  const factor=zoom53(scale)/box.scale;
  return relative(l,box,x+(box.x-x)*factor,y+(box.y-y)*factor,factor);
}
export function move53(l,x,y){
  const d=l.drag,{box}=d,dx=x-d.x,dy=y-d.y;
  if(d.resize){
    // Project the pointer delta onto the diagonal, preserving aspect ratio.
    const factor=1+(dx*box.w+dy*box.h)/(box.w**2+box.h**2);
    d.position=resize53(l,box,box.scale*factor,box.x,box.y);
  }else d.position=relative(l,box,box.x+dx,box.y+dy);
}
export function hit53(a,dx,dy,scale=1){
  const out={...a,x:a.x*scale+dx,y:a.y*scale+dy,w:a.w*scale,h:a.h*scale};
  const local=f=>(...args)=>{
    if(Number.isFinite(args[0]))args[0]=(args[0]-dx)/scale;
    if(Number.isFinite(args[1]))args[1]=(args[1]-dy)/scale;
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
  const pos=position(key),scale=scalable(key)?zoom53(pos?.[2]??1):r.parent?.scale??1;
  const w=r.w*scale,h=r.h*scale;
  const baseX=r.x*scale+(r.parent?.dx??0),baseY=r.y*scale+(r.parent?.dy??0);
  const above=(r.above??0)*scale;
  const point=place53({x:baseX,y:baseY,w,h},l.W,l.H,pos);
  if(above)point.y=Math.max(point.y,above);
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
  const {x,y}=point,dx=x-r.x*scale,dy=y-r.y*scale;
  l.panels.push({key,label,x,y:y-above,w,h:h+above,above,scale,resize:scalable(key),parentKey:r.parent?.key,
    dx:dx-(r.parent?.dx??0),dy:dy-(r.parent?.dy??0)});
  if(!dx&&!dy&&scale===1)return draw(0,0);
  const {mx,my,drag40}=s,{c}=u,start=s.areas.length;
  c.save();c.translate(dx,dy);
  if(scale!==1)c.scale(scale,scale);
  s.mx=(mx-dx)/scale;s.my=(my-dy)/scale;
  // The print is captured in native deck units; only the two pointer
  // samples arrive in viewport pixels. Their delta drives the drag ghost.
  if(key==='deck'&&drag40)s.drag40={...drag40,
    x:(drag40.x-dx)/scale,y:(drag40.y-dy)/scale,
    startX:(drag40.startX-dx)/scale,startY:(drag40.startY-dy)/scale};
  try{return draw(dx,dy,scale)}finally{
    c.restore();s.mx=mx;s.my=my;
    if(key==='deck'){
      if(s.drag40)s.drag40=drag40;
      if(s.raisedHit41){const a=s.raisedHit41;s.raisedHit41={...hit53(a,dx,dy,scale),info:hit53(a.info,dx,dy,scale)}}
    }
    for(let i=start;i<s.areas.length;i++){
      const a=s.areas[i],b=hit53(a,dx,dy,scale);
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
  l.panels=[];const key='menu:'+name,label=name==='report'?'Päiväkirja':'Ikkuna';
  const prev=l.last?.key===key&&l.last.W===u.W&&l.last.H===u.H?l.last.r:null;
  return panel53(s,u,key,label,prev,(dx,dy,scale=1)=>{
    const result=draw({...u,rect:(x,y,w,h,...a)=>{
      if(x===0&&y===0&&w>=u.W&&h>=u.H)u.rect(-dx/scale,-dy/scale,l.W/scale,l.H/scale,...a);
      else u.rect(x,y,w,h,...a);
    }});
    const cells=s.areas.filter(a=>a.w>0&&a.h>0&&!(a.w>=u.W&&a.h>=u.H));
    if(l.dialog)cells.push(l.dialog);
    if(cells.length){
      const x=Math.min(...cells.map(a=>a.x)),y=Math.min(...cells.map(a=>a.y));
      const w=Math.max(...cells.map(a=>a.x+a.w))-x,h=Math.max(...cells.map(a=>a.y+a.h))-y;
      l.last={key,W:u.W,H:u.H,r:{x,y,w,h}};
      // On the measuring frame the window is still at its native location.
      // Register it immediately, never the underlying deck or dimmer.
      if(!prev)l.panels.push({key,label,x,y,w,h,dx:0,dy:0,scale:1,resize:scalable(key)});
    }
    return result;
  });
}