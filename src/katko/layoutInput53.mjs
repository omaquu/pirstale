import {layoutKey53,read53,move53} from './layout53.mjs';

// The parent owns the one edit toggle. Capture before the existing map, arena
// and card handlers so a layout gesture can never become a game command.
export function bindLayout53(s,game,refresh){
  const frame=window.frameElement;
  if(!frame)return;
  const l=s.layout53={saved:{},panels:[],editing:false};
  try{l.saved=read53(localStorage.getItem(layoutKey53))}catch{}
  function store(){
    try{
      if(Object.keys(l.saved).length)localStorage.setItem(layoutKey53,JSON.stringify(l.saved));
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
    stop();l.saved={};store();
  });
  window.addEventListener('storage',e=>{
    if(e.key===layoutKey53){stop();l.saved=read53(e.newValue)}
  });
  for(const name of ['blur','resize','lostpointercapture'])window.addEventListener(name,e=>{
    if(l.drag&&(e.pointerId==null||l.drag.pointer===e.pointerId))stop();
  });
  const inside=(p,x,y)=>x>=p.x&&y>=p.y&&x<p.x+p.w&&y<p.y+p.h;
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
        if(d.position){l.saved[d.box.key]=d.position;store()}
        stop();
      }else refresh();
      return;
    }
    const box=l.panels.findLast(p=>inside(p,x,y));
    game.style.cursor=box?'grab':'default';
    if(!box)return;
    if(e.type==='dblclick'){delete l.saved[box.key];store();refresh()}
    if(e.type!=='pointerdown'||e.button!==0||!e.isPrimary)return;
    game.setPointerCapture(e.pointerId);
    game.style.cursor='grabbing';l.drag={box,x,y,pointer:e.pointerId};refresh();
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
    const label='✥  '+p.label,tw=Math.min(w-6,Math.ceil(c.measureText(label).width+18));
    if(tw<28)continue;
    c.fillStyle='#211323f5';c.fillRect(x+3,y+3,tw,21);
    c.fillStyle=ink;c.fillText(label,x+10,y+14,tw-12);
  }
  c.restore();
}
