import {artilleryView51} from './siege51View.mjs';
import {champions50} from './champions50.mjs';
import {ridgeCue50} from './ridgeCue50.mjs';
import {loadUnits43} from './units43.mjs';
import { fieldPass39, primeField41 } from './arena39.mjs';
import { palette39 } from './arena39-stone.mjs';
import { poses39 } from './arena39-motion.mjs';
import { region39, isWall } from './arena39-camera.mjs';
import * as C from './combat.mjs';
import { arenaHud, arenaLayout, eventText, capacity, stackLabel } from './arena38.mjs';

import { tactics } from './powers.mjs';
import { draw35, importRig35 } from './idolView.mjs';
import { gold, mint, light, image, surface, ink } from './ink35.mjs';
import { spell, warm37 } from './skills35.mjs';
const { cards, leaders, active, count, moves, targets } = C;
const dst = surface(256, 256),
  big = surface(1024, 1024),
  clamp = (x) => Math.min(1, Math.max(0, x));
const foreground = surface(1,1);
// Pass the scout's detached battlefield when available. Preloading a possible
// encounter must neither simulate commands nor affect the active HUD/hit list.
let previewKey,previewJob;
const nextFrame=()=>new Promise(requestAnimationFrame);
export function prewarm41(g,field=g?.battle){
 if(!g)return;
 const ids=[...new Set(field?.units?.map(u=>u.type)??g.army??[])];
 const leader=field?.leader??g.leader;
 const key=[leader,ids,field?.field50?.seed,field?.id,field?.siteKind,field?.biome?.id,field?.blocks,
  field?.siege?.defender,field?.siege?.level,field?.siege?.walls,field?.siege?.people,innerWidth,innerHeight,devicePixelRatio].join(':');
 if(previewKey===key)return previewJob;
 previewKey=key;
 return previewJob=(async()=>{
  await loadUnits43(ids);
  await nextFrame();if(key!==previewKey)return;
  warm37();
  await nextFrame();if(key!==previewKey)return;
  const stage=primeField41();if(!stage)return;
  const {engine,programs}=stage;
  const tasks=[],prints=[...ids];
  if(leaders[leader])prints.push(leaders[leader].id);
  if(field)prints.push(palette39(field)[5]);
  for(const name of prints)image(name);
  tasks.push(()=>{for(const name of prints)image(name)?.decode?.().catch(()=>{})});
  if(field){
   const layout=arenaLayout(innerWidth,innerHeight,null,1,field);
   tasks.push(()=>stage.field.prepare(field,layout));
  }
  const scratch=surface(112,156),tile=ink(scratch,{g,reduce:true});
  for(const id of ids){
   if(cards[id])tasks.push(()=>engine.prepare(id));
  }
  const print=(id,hero)=>{tile.c.clearRect(0,0,112,156);tile.face(id,hero,0,0,80,null)};
  if(leaders[leader])tasks.push(()=>print(leader,true));
  if(g.bag&&g.runes&&g.army)for(const id of ids)tasks.push(()=>print(id,false));
  tasks.push(()=>stage.field.bind('arena39-ground',0),()=>stage.field.bind('arena39-stone',1));
  for(const task of tasks){await nextFrame();if(key!==previewKey)return;task()}
  for(const shader of programs){
   while(!shader.ready()){await nextFrame();if(key!==previewKey)return}
   shader.resolve();
  }
  if(!field&&key===previewKey){
   // An early map-idle call has only the campaign roster. Trigger ANGLE's
   // first POINTS pipeline on a real model before a target has been chosen.
   const first=ids.find(i=>cards[i]);
   if(first!=null)engine.draw(dst,first,0,.2,.3,1,false,false,{shadow:false});
  }
  if(field&&key===previewKey){
   // ANGLE may defer the actual PSO until the first draw. Exercise shadow,
   // terrain, IDOL and HUD on a detached canvas with its own interaction state.
   const hud=document.getElementById('hud');
   const cv=surface(hud?.width||innerWidth,hud?.height||innerHeight);
   cv.logicalWidth=innerWidth;cv.logicalHeight=innerHeight;
   cv.getContext('2d').setTransform(cv.width/innerWidth,0,0,cv.height/innerHeight,0,0);
   const state={g:{...g,battle:field},choice:0,mx:-1,my:-1};
   paintArena(state,ink(cv,state),performance.now()/1000);
   // Submit the otherwise lazy 2D command list without a CPU readback.
   tile.c.drawImage(cv,0,0);
  }
 })();
}
// During a cast, keep one RGBA pass for the displayed poses. Its exact alpha
// (including soldier sprites and holes between limbs) is also the FX mask.
function actors(u,casting){
  if(!casting)return u;
  const {width,height}=u.c.canvas;
  if(foreground.width!==width||foreground.height!==height){
    foreground.width=width;foreground.height=height;
  }
  const c=foreground.getContext('2d');
  c.resetTransform();c.clearRect(0,0,width,height);c.setTransform(u.c.getTransform());
  return {c,sprite(id,...args){const img=image(id);if(img)c.drawImage(img,...args)}};
}
function composite(c){
  c.save();c.resetTransform();c.drawImage(foreground,0,0);c.restore();
}
function creature(u, i, t, x, y, d, yaw, pitch, phase, large, walking, release) {
  const cv = large ? big : dst;
  u.c.save();
  u.c.imageSmoothingEnabled = true;
  u.c.imageSmoothingQuality = 'high';
  {
    const result = draw35(cv, i, t, yaw, pitch, phase, large, walking, {
      size: large ? Math.max(1024, Math.min(1792, Math.ceil(d))) : Math.max(256, Math.ceil(d)),
      release: release ? 0.11 : null,
    });
    if (result !== false && cv.dataset.count) u.c.drawImage(cv, x - d / 2, y - d / 2, d, d);
    else u.sprite('u' + i, x - d * 0.4, y - d * 0.4, d * 0.8, d * 0.8);
    if (result?.anchor && phase < 1 && !walking) {
      const [ax, ay] = result.release ?? result.anchor;
      if (Number.isFinite(ax) && Number.isFinite(ay))
        u.source = [(release?.[0] ?? x) + (ax-.5)*d, (release?.[1] ?? y) + (ay-.5)*d];
    }
  }
  u.c.restore();
}
export function gallery(s, u, t) {
  const { W, H, button, txt, plate, rect } = u,
    o = s.model,
    i = o.id,
    d = Math.min(W * 0.97, H - 102),
    p = clamp((t - o.hit) / 1.2);
  if (!s.reduce) warm37();
  rect(0, 0, W, H, '#151321f5');
  const pass=actors(u,o.fx&&p<1&&!s.reduce);
  creature(pass, i, t, W / 2, H * 0.49, d, o.yaw + (o.spin ? t * 0.52 : 0), o.pitch, p, true, false, p>=.11 && p<.43 ? [W/2,H*.49] : null);
  if (o.fx && p < 1 && !s.reduce) {
    const source = pass.source ?? [W/2, H*.44];
    const x = W/2 + Math.cos(o.yaw + (o.spin ? t*.52 : 0)) * d*.22;
    const effects = [{xy:[x,H*.49+d*.2],op:cards[i].target==='ally'?'heal':'hit'}];
    if (cards[i].ops.filter(([op])=>op==='hit').length>1) effects.push({...effects[0],at:.59});
    composite(u.c);
    o.fx.draw(u.c,p,d*.48,source,effects,foreground);
  }
  txt(cards[i].name, W / 2, 36, 23, gold, 'center', Math.max(75,W - 225), true);
  button(W - 54, 12, 41, 39, '×', () => (s.model = null));
  if (cards[i].kind === 'Beast')
    button(10, 12, Math.min(107, W * 0.24), 36, 'Tuo luusto', () => {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = '.splat44';
      picker.onchange = async () => {
        try {
          const file = picker.files[0];
          if (!file) return;
          const text = await file.text();
          if (JSON.parse(text).id !== i) throw Error('Valitse tämän olennon luusto.');
          importRig35(text);
          o.notice = 'Luusto tuotu';
        } catch (err) {
          o.notice = err.message;
        }
      };
      picker.click();
    });
  if (o.notice) txt(o.notice, W / 2, 80, 14, gold, 'center', W - 22);
  const buttons = [
    ['‹', () => s.gallery((i + cards.length - 1) % cards.length)],
    [
      o.spin ? 'Pysäytä' : 'Kierrä',
      () => {
        o.yaw += o.spin ? t * 0.52 : -t * 0.52;
        o.spin = !o.spin;
      },
    ],
    [
      cards[i].skill,
      () => {
        o.hit = t;
        o.fx = spell('unit:'+i, 91);
      },
    ],
    ['Ylhäältä', () => (o.pitch = o.pitch > 1 ? 0.16 : 1.47)],
    ['›', () => s.gallery((i + 1) % cards.length)],
  ];
  const w = Math.min((W - 10) / 5, 135);
  buttons.forEach(([n, f], j) => button((W - w * 5) / 2 + j * w, H - 60, w - 2, 44, n, f, j === 2));
}
// Only derive visual cues; the FIFO simulation owns health and all command costs.
export function replay(old, b, k, a, choice) {
  if (!b) return null;
  let key, actor = null, events = b.events;
  if (!old) {
    if (!['fight','assault','defend'].includes(k) || b.oath == null) return null;
    key = 'power:'+b.oath;
    const allies = b.units.filter(v=>!v.side && v.hp>0);
    const [op,n] = tactics[b.oath].start[0];
    if (op==='front') allies.sort((x,y)=>y.cell%11-x.cell%11).splice(1);
    events = op==='aura'?[]:allies.map(v=>({op:'shield',cell:v.cell,n}));
    old = b;
  } else if (k==='potion') {
    // Potions do not advance serial. Do not replay the previous turn's events.
    const ally = b.units.find((v,i)=>!v.side && v.hp>old.units[i].hp);
    if (!ally) return null;
    key = 'potion';
    events = [{op:'heal',cell:ally.cell,n:ally.hp-old.units[b.units.indexOf(ally)].hp}];
  } else {
    if (b.serial===old.serial || !['act','auto','power'].includes(k)) return null;
    actor = old.command ? null : active(old);
    key = k==='power' ? 'power:'+a : events[0]?.op==='brace' ? 'brace' :
      actor ? 'unit:'+actor.type : 'leader:'+leaders[old.leader].id+':'+(k==='auto'?0:choice);
  }
  const walk = events.find(e=>e.op==='walk');
  if(walk)events=events.filter(e=>e!==walk);
  const fx = walk && !events.length ? null : spell(key, (old.combatSeed??0) ^ (b.serial+31)),
    chosen = actor && k==='act' && choice>0 && old.field50 && events.length && events[0]?.op!=='brace' ? C.unitMoves50(old)[choice]?.name : null,
    skill = fx ? chosen||fx.name : cards[actor.type].name+' liikkuu',
    target = events[0]?.cell ?? walk?.cell ?? null,
    travel = walk ? Math.min(1050,260+walk.route.length*130) : 0,
    duration = travel + (fx ? 890+(fx.seed%5)*31+events.length*65 : 0),
    split = walk && fx ? travel/duration : 0;
  // Single replay deadline for the controller. Cues are on the whole clock;
  // only the FX emitter and the attack clip use the local strike clock.
  const cues = (events.length ? events : [walk??{op:'spark'}]).map((e,j)=>{
    const local=.43+j*.25/Math.max(1,events.length);
    return {...e,local,at:split+(1-split)*local,
      secondary:(j>0 && ['heal','ward','shield'].includes(e.op) && !key.startsWith('power:')) ||
        (e.op==='sunder' && !e.weaken && events.length>1)};
  });
  return {start:performance.now(),duration,split,old,actor,events:cues,skill,target,walk,fx};
}
// Cache polygons only while the camera is parked. The projected contour is
// both the visual and the pick target; an orbit always computes fresh rays.
const boards40=new WeakMap();
function board40(s,l,r){
  const key=[l.W,l.H,l.x,l.top,l.bottom,l.angle,l.tilt,l.upright,l.hills?.key,s.g.battle?.field50?.seed,s.g.battle?.field50?.kind].join(':');
  const saved=boards40.get(s);
  if(!r&&saved?.key===key)return saved.cells;
  const cells=Array.from({length:77},(_,i)=>{
    const poly=l.hex(i);
    return {poly,area:r?null:region39(poly)};
  });
  if(!r)boards40.set(s,{key,cells});
  return cells;
}
export function arena(s, u, t) {
  previewKey=null;
  paintArena(s,u,t);
}
function paintArena(s,u,t){
  const { g, anim: r, send } = s,
    { W, H, c, txt, rect, hit, bar } = u,
    b = g.battle,
    p = r ? clamp((t * 1000 - r.start) / r.duration) : 1,
    layout = arenaLayout(W,H,r,p,b,!!s.fold40),
    {sw,sy,point} = layout,
    a = active(b),
    enemy = !b.command && a?.side,
    phase = r?.split ? clamp((p-r.split)/(1-r.split)) : p,
    casting = !!r?.fx && phase>0 && phase<1,
    show = r && phase < 0.43 ? r.old : b;
  if (!s.reduce) warm37();
  const allowed = !r && !b.result && !enemy && !s.auto && !s.busy,
    range = allowed ? moves(b) : new Map(),
    victims = allowed ? targets(b, s.choice).map((v) => v.cell) : [],
    assault = allowed && !b.command ? C.assaultCells40?.(b)??[] : [];
  const cells=board40(s,layout,r);
  function grid(batch){
    for (let i = 0; i < 77; i++) {
      if(isWall(b,i))continue;
      const target = victims.includes(i)||assault.includes(i),
        aid = target && b.units.some((v) => !v.side && v.hp > 0 && v.cell === i),
        blocked = b.blocks.includes(i),
        move = range.has(i) && i !== a?.cell;
      const {area,poly}=cells[i];
      const playing=!b.command&&!r&&a?.cell===i&&!b.result;
      const over=(move||target)&&!s.m&&area.contains(s.mx,s.my);
      const bg=target?(aid?'#208f6a88':'#c333407a'):move?'#297e7490':playing?'#e7ab3d70':blocked?'#1f141d68':'#14142a0d';
      const breach=b.siege?.breach===i;
      const edge=over?'#fff5bf':breach?'#ffd36a':playing?gold:target?(aid?mint:'#ff9d79'):move?'#9aeacdb5':'#fff0c93d';
      const weight=over?2.8:breach?2.2:playing?2.4:target?1.8:move?1.22:.86;
      if(batch)batch(poly,bg,over,edge,weight);
      else{
       const path=new Path2D();for(const [x,y] of poly)path.lineTo(x,y);path.closePath();
       c.fillStyle=bg;c.fill(path);
       if(over){c.fillStyle='#ffde9e45';c.fill(path)}
       c.strokeStyle=edge;c.lineWidth=weight;c.stroke(path);c.lineWidth=1;
      }
      if (target || move)hit(area.x,area.y,area.w,area.h,
        target ? (aid ? 'Hoida ' : 'Hyökkää ') + i : 'Liiku ' + i,
        () => send('act', i, s.choice),area.contains);
    }
  }
  const commandXY = layout.portraitXY;
  let actorXY;
  // Hiillos has no board victim. Its ember needs a visible anchor outside
  // the opaque command panel, unlike a projectile leaving the portrait.
  const ember=!layout.portrait?[layout.x+sw*.46,commandXY[1]]:
    [commandXY[0],layout.top+sw*.55];
  const recipient=e=>e.cell==null?ember:e.cell===(r.walk?.cell??r.actor?.cell) && actorXY ? actorXY : point(e.cell);
  // Hold a secondary victim's old state until that victim's own contact cue.
  const visible = show.units.map((unit,i)=>{
    if (!r?.fx || show===r.old) return unit;
    const cues=r.events.filter(e=>e.cell===unit.cell);
    if (!cues.length || p>=cues.at(-1).at || r.old===b) return unit;
    // Intermediate values are presentation only. Never remove the victim of
    // a combo on hit one if the lethal impact is still in the queue.
    const v={...r.old.units[i],cell:unit.cell};
    for (const e of cues) {
      if (p<e.at) break;
      if (e.op==='heal') v.hp+=e.n;
      else if (e.op==='hit'||e.op==='charge') {v.hp-=e.n;v.shield-=e.absorb??0;}
      else if (e.op==='sunder'&&!e.weaken) v.shield-=e.n;
      else if (['shield','ward','brace'].includes(e.op)) v.shield+=e.n;
    }
    return v;
  });
  const poses=poses39(layout,visible,r,s.reduce?0:t,p);
  layout.casting=casting;
  layout.contacts=casting?new Set(r.events.map(e=>e.cell)):null;
  const mask=fieldPass39(u,layout,b,poses,s.reduce?0:t,grid,range);
  const acting=poses.find(v=>v.acting);
  if(acting)actorXY=[acting.sx,acting.sy];
  if(!mask){
    // Canvas fallback for a device without WebGL2 only.
    for(const a of poses)creature(u,a.v.type,t,a.sx,a.sy-a.d*.31,a.d,a.heading,layout.tilt,a.phase,false,a.walking,null);
  }
  if (casting) {
    const [ox,oy]=r.actor ? point(r.walk?.cell??r.actor.cell) : commandXY;
    const origin=acting?.source ?? (r.actor?[ox,oy-sw*.32]:commandXY);
    const size=r.target!=null?point(r.target)[2]:sw;
    r.fx.draw(c,phase,size,origin,r.events.map(e=>({...e,at:e.local??e.at,xy:recipient(e)})),mask);
  }
  for(const {v,sx:x,sy:y,d} of poses.sort((a,b)=>a.sy-b.sy)){
    const sw=d,sy=d*Math.sin(layout.tilt);
    const n=count(v), own=!v.side, color=own?mint:'#ff997c';
    const full=capacity(v,b);
    // The health meter keeps its opening denominator after a casualty; the
    // engine's reduced healing cap is not a refill of the original stack.
    const compact=b.field50&&sw<74,wide=compact?false:sw>=62, fs=Math.max(10,Math.min(14,sw*.17));
    const guarded=v.shield>0, inline=guarded&&(compact||sw>=74);
    const w=compact&&inline?Math.min(48,Math.max(31,sw*.94)):inline?Math.min(sw*.96,100):wide?Math.min(sw*.76,85):Math.min(37,sw*.83), top=y+sy*.048;
    const shieldW=inline?Math.min(30,w*(compact?.48:.32)):0;
    c.save();c.beginPath();c.roundRect(x-w/2-1,top-1,w+2,fs+8,4);
    c.fillStyle='#100c1ae8';c.fill();c.restore();
    bar(x-w/2,top,w,v.hp/full,color);
    if(wide)stackLabel(u,v,x-shieldW*.5,top+fs*.5+5,w-shieldW,fs,own?light:'#ffc2ae');
    else txt(`×${n}`,x-shieldW*.5,top+fs*.5+5,fs,own?light:'#ffc2ae','center',w-shieldW-2);
    if(inline){
      rect(x+w/2-shieldW,top+5,shieldW,fs+1,'#19375c');
      txt('+'+v.shield,x+w/2-shieldW*.5,top+fs*.5+5,fs-1,'#b7e5ff','center',shieldW-2);
    }else if(guarded){
      const bw=Math.min(32,sw*.59),sx=x+w/2-bw/2;
      rect(sx-bw/2,top-fs-3,bw,fs+3,'#102542ed');
      txt('+'+v.shield,sx,top-fs*.5-1,fs-1,'#b7e5ff','center',bw-2);
    }
    if (!r&&!b.result&&!s.m&&cells[v.cell].area.contains(s.mx,s.my))
      s.tip=`${cards[v.type].name} × ${n} · Voima ${n*cards[v.type].atk} · ${v.hp}/${full} HP · Kilpi ${v.shield}`;
  }
  ridgeCue50(s,u,layout,cells,b,range,victims);
  champions50(s,u,layout,b,t);
  artilleryView51(s,u,layout,b);
  arenaHud(s,u,layout,b,visible,p,allowed);
  if(casting){
    const repeats=new Map();
    for(const e of r.events){
      const f=clamp((p-e.at)/.35);
      if(!f||e.n==null)continue;
      const [x,y]=recipient(e), slots=repeats.get(e.cell)??0;
      repeats.set(e.cell,slots+1);
      const text=r.events.length>3&&e.op==='shield'?'+'+e.n:eventText(e)+(e.uphill?`  ↑−${e.uphill}%`:''), damage=['hit','charge','sunder'].includes(e.op);
      const fs=Math.min(21,Math.max(14,sw*.21))*(r.events.length>3?.84:1);
      const width=Math.min(W-10,Math.max(29,text.length*fs*.58+10));
      const nx=Math.min(W-width/2-3,Math.max(width/2+3,x));
      // Share a baseline within one combo so later strikes never catch up
      // with the previous number. Reserve the entire stack above row one.
      const chain=r.events.filter(other=>other.cell===e.cell&&other.n!=null);
      const rise=clamp((phase-(chain[0].local??chain[0].at))/.35),line=fs*1.35;
      const ny=Math.max(layout.top+fs*.7+line*(chain.length-1),y-sy*(.68+rise*.62))-slots*line;
      c.save();c.globalAlpha=clamp((1-phase)/.11);
      c.beginPath();c.roundRect(nx-width/2,ny-fs*.62,width,fs*1.24,5);c.fillStyle='#120c19d9';c.fill();
      txt(text,nx,ny,fs,damage?'#ffb48c':mint,'center',width-5,true);c.restore();
    }
  }
}