import {layoutKey53,load53,remember53,move53,resize53} from './layout53.mjs';

// The parent owns the one edit toggle. Capture before the existing map, arena
// and card handlers so a layout gesture can never become a game command.
export function bindLayout53(s,game,refresh){
  const frame=window.frameElement;
  if(!frame)return;
  const l=s.layout53={saved:{},panels:[],editing:false};
  let raw;
  try{raw=localStorage.getItem(layoutKey53)}catch{}
  load53(l,raw);
  function store(){
    try{
      if(Object.keys(l.records).length)localStorage.setItem(layoutKey53,JSON.stringify(l.records));
      else localStorage.removeItem(layoutKey53);
    }catch{ /* Private browsing: retain the session position. */ }
  }
  function stop(){
    const d=l.drag;l.drag=null;
    if(d&&game.hasPointerCapture(d.pointer))game.releasePointerCapture(d.pointer);
    game.style.cursor='';refresh();
  }
  function sync(){
    l.editing=frame.dataset.layoutEdit==='1';stop();
  }
  new MutationObserver(sync).observe(frame,{attributes:true,attributeFilter:['data-layout-edit']});
  sync();
  window.addEventListener('message',e=>{
    if(e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='katko-layout-reset')return;
    load53(l,null);stop();store();
  });
  window.addEventListener('storage',e=>{
    if(e.key===layoutKey53){load53(l,e.newValue);stop()}
  });
  for(const name of ['blur','resize','lostpointercapture'])window.addEventListener(name,e=>{
    if(l.drag&&(e.pointerId==null||l.drag.pointer===e.pointerId))stop();
  });
  const inside=(p,x,y)=>x>=p.x&&y>=p.y&&x<p.x+p.w&&y<p.y+p.h;
  const corner=(p,x,y)=>p.resize&&inside(p,x,y)&&x>=p.x+p.w-34&&y>=p.y+p.h-34;
  const handle=e=>{
    if(!l.editing)return;
    if(e.type==='keydown'&&(e.key==='Tab'||e.ctrlKey||e.metaKey))return;
    e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
    const x=e.clientX,y=e.clientY,d=l.drag;
    if(e.type==='keydown'){if(e.key==='Escape')stop();return}
    if(d){
      if(e.pointerId!==d.pointer)return;
      if(e.type==='pointercancel'){stop();return}
      if(e.type!=='pointermove'&&e.type!=='pointerup')return;
      if(d.position||Math.hypot(x-d.x,y-d.y)>3)move53(l,x,y);
      if(e.type==='pointerup'){
        if(d.position){remember53(l,d.box.key,d.position);store()}
        stop();
      }else refresh();
      return;
    }
    // The corner stays usable even where the bank overlaps the deck edge.
    const grip=l.panels.findLast(p=>corner(p,x,y));
    const box=grip??l.panels.findLast(p=>inside(p,x,y));
    game.style.cursor=grip?'nwse-resize':box?'grab':'default';
    if(!box)return;
    if(e.type==='wheel'&&e.deltaY){
      const target=box.parentKey?l.panels.find(p=>p.key===box.parentKey):box;
      if(!target?.resize)return;
      const scale=l.saved[target.key]?.[2]??target.scale;
      const pos=resize53(l,target,scale-Math.sign(e.deltaY)*.05,x,y);
      if(pos[2]!==scale){
        remember53(l,target.key,pos);store();refresh();
      }
      return;
    }
    if(e.type==='dblclick'){remember53(l,box.key,null);store();refresh()}
    if(e.type!=='pointerdown'||e.button!==0||!e.isPrimary)return;
    game.setPointerCapture(e.pointerId);
    game.style.cursor=grip?'nwse-resize':'grabbing';l.drag={box,x,y,resize:!!grip,pointer:e.pointerId};refresh();
  };
  for(const name of ['pointermove','pointerdown','pointerup','pointercancel','dblclick','click','contextmenu','wheel','keydown','touchstart','touchmove','touchend'])
    window.addEventListener(name,handle,{capture:true,passive:false});
}
export function overlay53(s,u){
  const l=s.layout53;if(!l?.editing)return;
  const {c}=u;c.save();c.font='bold 13px Georgia';c.textBaseline='middle';c.textAlign='left';
  for(const p of l.panels){
    const active=p.key===l.drag?.box.key,ink=active?'#a6ffdb':'#ffdc8d';
    const {x,y,w,h}=p;
    c.fillStyle=active?'#37775b55':'#f1bb440d';c.fillRect(x,y,w,h);
    c.strokeStyle=ink;c.lineWidth=2;c.setLineDash(active?[]:[7,4]);
    c.strokeRect(x+1,y+1,w-2,h-2);
    if(p.resize){
      const a=x+w-3,b=y+h-3;
      c.fillStyle='#211323f5';c.fillRect(a-30,b-30,30,30);
      c.setLineDash([]);c.strokeStyle=ink;c.lineWidth=2.5;
      c.beginPath();
      for(const size of [8,15,22]){c.moveTo(a-size,b-4);c.lineTo(a-4,b-size)}
      c.stroke();
    }
    const hint=p.resize?` · ${Math.round(p.scale*100)} % · Rulla tai kulma`:'';
    const label='✥  '+p.label+hint,tw=Math.min(w-6,Math.ceil(c.measureText(label).width+18));
    if(tw<28)continue;
    c.fillStyle='#211323f5';c.fillRect(x+3,y+3,tw,21);
    c.fillStyle=ink;c.fillText(label,x+10,y+14,tw-12);
  }
  c.restore();
}