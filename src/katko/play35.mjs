import {setBackdrop60,syncShade67} from './backdrop60.mjs';
import {cue59,feedback59,unlock59} from './sound59.mjs';
import {guide59} from './questGuide59.mjs';
import {amount59} from './amount59.mjs';
import {dock59,feed59} from './cityDock59.mjs';
import {preview59} from './hand41.mjs';
import {begin53,dialog53} from './layout53.mjs';
import {bindLayout53,overlay53} from './layoutInput53.mjs';
import {deck53,drop53} from './layoutDeck53.mjs';
import {phase47} from './daily47.mjs';
import {loadUnits43} from './units43.mjs';
import {townReady} from './town35.mjs';
import {castlesReady} from './map35-paint.mjs';
import {account43,route43} from './live43.mjs';
import {enlist43,prepareEnlist43} from './enlist43.mjs';
import {seats42} from './roster42.mjs';
import { timeFrame41 } from './cycle41.mjs';
import { forecast63 } from './forecast63.mjs';
import {formationHeight40} from './formation40.mjs';
import { promenade40 as walkers40 } from './streets40.mjs';
import { send as transact, demo } from './client.mjs';
import { sidebarWidth } from './sidebar36.mjs';
import { trafficStats } from './rail36.mjs';
import { ink, surface, gold, mute } from './ink35.mjs';
import { inspect, byPlot, menu } from './menus35.mjs';
import { receipt38 } from './recap38.mjs';
import { town, hud, attackButton } from './hud35.mjs';
import { arena, gallery, replay, prewarm41 } from './arena35.mjs';
import { bindRealm } from './realm.mjs';
import { track, sample, marchClock40 } from './motion37.mjs';
import { defaults37 } from './dev37.mjs';
import { attackable, inReach, waypoint } from './intent35.mjs';
import { trail } from './travel35.mjs';
import { coords } from './land.mjs';
import { reveal } from './vision.mjs';
import { plans } from './plant.mjs';
import { active,leaders,cards } from './combat.mjs';
const canvas = document.querySelector('#hud'),
  game = canvas.parentElement,
  cv = surface(1, 1),
  camera = { x: 0, y: 0, z: innerWidth < 740 ? 0.78 : 1.03 };
cv.id = 'mapview';
cv.gameHUD = true;
canvas.tabIndex = -1;
cv.options = { ...defaults37, wind: 1, weather: 'auto', yaw: 0.22, pitch: 0.76, grid: false };
const s = {
  g: null,account43,route43,
  demo,
  dev: false,
  ride(id) {
    if (!id || s.attack38 || s.busy || s.anim || s.m || !s.map || s.model || s.g.battle || s.sideOpen) return;
    if(phase47(s.g)!=='open')return s.open(s.g.pending.length?'defend':'day47');
    s.select(id);
    if (inReach(s.g, id)) {
      const kind = waypoint(s.g, id).p?.kind;
      if (['chest', 'well', 'wreck', 'castle', 'fort', 'town'].includes(kind) && !attackable(s.g, id))
        return send('travel', id);
      return;
    }
    if (s.g.at === id) return;
    const path = trail(s.g, s.g.at, id);
    if (!path.length) return tell('Kohteeseen ei ole kulkukelpoista reittiä.');
    const end = path.filter((p) => p.n <= s.g.ap).at(-1);
    if (!end && s.g.strategy46)return s.open('day47');
    if (!end) return tell('Liikepisteet eivät riitä.');
    return send('travel', end === path.at(-1) ? id : end.id);
  },
  cv,
  build40() {
    const free = s.plots.filter((a) => !byPlot(s.g, a.plot));
    const slot = free.find((a) => a.x > 25 && a.x < innerWidth - 25) || free[0];
    if (slot) inspect(s, slot.plot);
    else s.open('production');
  },
  pan: 0,
  map: !!document.querySelector('[name=atlas-start]'),
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  log: [],
  stack: [],
  price: 10,
  mx: -500,
  my: -500,
  areas: [],
  choice: 0,
  focus: -1,
  auto: false,
  open(tab, key, plot) {
    s.reserveOpen43=false;
    s.sideOpen = false;
    s.dev = false;
    if (s.m) s.stack.push(s.m);
    s.m = { tab, key, plot, page: 0 };
    s.focus = -1;
    s.pages = 1;
  },
  back() {
    if (!s.stack.length) return s.close();
    s.m = s.stack.pop();
    s.focus = -1;
  },
  close() {
    s.reserveOpen43=false;
    // A dismissed inspector may cover a reserve card. Require fresh pointer
    // movement before showing the underlying card over the new worksite.
    if (s.m) {
      s.overCard41=null;
      s.mx = s.my = -500;
      s.hover37 = null;
    }
    s.m = null;
    s.stack = [];
    s.focus = -1;
  },
  async gallery(id) {
    if(account43){
      if(s.busy||s.loading43)return;
      const menu=s.m,model=s.model;
      s.loading43=true;
      try{await loadUnits43([id])}catch{tell('Mallin lataus katkesi. Yritä uudelleen.');return}
      finally{s.loading43=false;dirty=true}
      if(menu!==s.m||model!==s.model||s.g.battle)return;
    }
    s.sideOpen = false;
    s.model = { id, yaw: 0.14, spin: true, pitch: 0.13, hit: -10 };
  },
  center() {
    [camera.x, camera.y] = coords(s.g.at);
    s.target = null;
    cv.hover63=null;
  },
  swap() {
    if (s.busy || s.g.battle) return;
    s.close();
    s.sideOpen = false;
    s.dev = false;
    s.map = !s.map;
    s.center();
    mount();
  },
  select(id) {
    if (s.attack38 || s.busy || s.m || !s.map || s.model || s.g.battle) return;
    if (s.dev && attackable(s.g, id)) s.dev = false;
    s.target = id;
    dirty = true;
    s.sideOpen = false;
  },
  send,
  warmField41(field) {
    if (!field || !s.map || s.g.battle || s.model) return;
    prewarm41(s.g, field)?.catch(e => console.warn('Taistelun esilataus:', e.message));
  },
};
let warmKey41, warmPending41=false;
function prepareRoster41(){
  if (warmPending41 || document.hidden || !s.map || !s.g || s.g.battle || !cv.stats || !cv.isConnected || s.walk || s.target || s.busy || s.m || s.model || s.dev) return;
  const key=[s.g.leader,...s.g.army].join(':');
  if(key===warmKey41)return;
  warmPending41=true;
  const run=()=>{
    warmPending41=false;
    if (!cv.isConnected || document.hidden || s.walk || s.target || s.busy || s.g.battle || !s.map || s.model || s.m || s.dev) return;
    warmKey41=key;
    prewarm41(s.g)?.catch(e=>console.warn('Joukkojen esilataus:',e.message));
  };
  if(window.requestIdleCallback)requestIdleCallback(run,{timeout:600});else setTimeout(run,120);
}
function mount() {
  if (s.map && !s.g.battle && !s.g.lost && !s.model) {
    if (!cv.isConnected) {
      cv.style.width = (s.g?.strategy46?innerWidth:innerWidth-sidebarWidth(innerWidth,innerHeight))+'px';
      game.prepend(cv);
      bindRealm(
        cv,
        () => s.g,
        camera,
        () => s.target,
        () => s.walk,
        s.select,
        s.ride,
        (x, y) => !!(s.attack38 || s.m || s.model || s.g.battle || s.sideOpen || s.walk || pick(x, y)),
      );
    }
  } else cv.remove();
}
async function march(g, path, reduce) {
  const p = track(coords(g.at), path);
  if (!p.duration || reduce || document.hidden) return;
  const sight = { ...g, chart: structuredClone(g.chart) };
  const tick = marchClock40(performance.now());
  let revealed = 0;
  while (!document.hidden) {
    const now = await new Promise(requestAnimationFrame);
    const q = sample(p, tick(now));
    while (revealed < q.passed) {
      const a = path[revealed++];
      sight.at = a.id;
      reveal(sight, a.x, a.y);
    }
    if (q.passed === p.edges.length) break;
    s.walk = Object.assign([q.x, q.y], q, { sight, ap: g.ap });
    [camera.x, camera.y] = s.walk;
  }
  s.walk = null;
}
let nextSync = 0,
  nextAuto = 0;
function tell(msg) {
  s.msg = String(msg);
  s.until = performance.now() + 2950;
  s.log.unshift(s.msg);
  s.log.length = Math.min(25, s.log.length);
}
async function send(k, a, b, after) {
  if(['endday','dawn47','campday','day'].includes(k) && s.g?.pending?.length && !s.g.battle){s.open('defend');dirty=true;return}
  if (s.busy || s.anim) return;
  s.busy = true;
  if (k === 'assault') {
    s.launch40 = true;
    s.attack38 = null;
    dirty = true;
  }
  s.error = null;
  try {
    const old = s.g,
      route = k === 'travel' || k === 'assault' ? trail(old, old.at, a) : null,
      requested = s.target,
      { g, elapsed, reply, market,reset42,trade42,packOffer,patrolEndsAt,vault43,selectionOwner43,season,surrender44,strategyMode51,unavailable59 } = await transact({ k, a, b, rev: old?.rev, ...(k==='enlist43'?{flag51:s.enrolling?.flag51}:{}) });
    s.unavailable59=unavailable59??[];
    if(!g){
      s.amount59=s.engine59=null;
      prepareEnlist43(s,selectionOwner43,season,vault43,patrolEndsAt,false);
      s.enrolling.classic51=!strategyMode51;
      s.map=false;s.auto=false;s.model=null;s.attack38=null;s.target=null;s.walk=null;
      if(cv.isConnected)cv.remove();
      s.g=null;s.close();
      if(Number.isInteger(vault43?.unit))s.vaultUnit43=vault43.unit;
      return;
    }
    if(!old)prepareEnlist43(s,selectionOwner43,season,null,null,true);
    s.enrolling=null;
    if(account43&&g.battle&&!old?.battle){
      s.loading43=true;
      try{await loadUnits43(g.battle.units.map(unit=>unit.type))}
      catch{ s.g=null;s.map=false;s.close();throw Error('Taistelu tallennettu. Ladataan joukkoja uudelleen…') }
      finally{s.loading43=false}
    }
    if (route && !reset42 && g.at !== old.at) await march(old, route, s.reduce);
    s.g = g;
    if(trade42)s.trade42=trade42;
    if(packOffer)s.packOffer42=packOffer;
    s.canSurrender44=account43 ? surrender44===true : !demo;
    s.seats42=g.realm42?seats42(g):null;
    if(reset42){s.close();s.model=null;s.attack38=null;s.target=null;s.auto=false;s.map=false;s.log=[];
      s.engine59=null;s.pan=0;s.sideOpen=false;s.cityLog40=undefined;s.amount59=null;s.drag40=null;s.exchange40=null;s.walk=null;
      s.center();
      if(k==='resetWorld44')s.open('guide40');
    }
    s.synced38 = performance.now();
    if (g.battle?.result) {
      s.close();
      s.until = 0;
    }
    if (old && route && !reset42 && old.at !== g.at) {
      const dest = waypoint(g, g.at).title;
      s.log.unshift(`${dest} · ${g.at}  /  ${route.at(-1)?.n ?? 0} LP`);
    }
    const completions = [];
    if (old && !g.battle && !reset42) {
      const notices = [];
      if(g.supply42?.missing&&!old.supply42?.missing)notices.push('Linnaväeltä puuttuu eväitä · Tuotanto → Huolto');
      if(g.terms42?.unpaid&&!old.terms42?.unpaid)notices.push('Verot maksamatta · kaivokset hidastuvat');
      for (const j of old.construction)
        if (!g.construction.some((a) => a.k === j.k))
          completions.push('Valmistui · ' + (j.k === 'walls' ? 'Muuri' : plans[j.k][0]) + ' T' + j.to);
      s.log.unshift(...notices, ...completions);
    }
    s.log.length = Math.min(25, s.log.length);
    s.market = market || [];
    if (k === 'assault' && g.battle) s.target = null;
    if (k === 'restart') {
      s.close();
      s.map = true;
      s.tile = null;
      s.log = [];
    }
    if (!old || g.at !== old.at || g.leader !== old.leader || k === 'return' || k === 'retreat') s.center();
    if (k === 'travel')
      s.target = requested && requested !== g.at && !g.treasures.includes(requested) ? requested : null;
    if (g.battle) {
      s.attack38 = null;
      s.timers38 = [];
      s.log38 = s.nav38 = null;
      s.dev = false;
      s.map = true;
      s.sideOpen = false;
      if (!old?.battle) {
        s.close();
        s.model = null;
        s.auto = false;
      }
      s.anim = s.reduce ? null : replay(old?.battle, g.battle, k, a, b);
      nextAuto = performance.now() + 350;
      if (g.battle.result) s.auto = false;
    } else {
      s.anim = null;
      s.auto = false;
    }
    if(k==='collect'||k==='collector'||k==='transfer43'){
      // A receipt belongs to the town ledger, not the centre of the scene.
      if(typeof reply==='string'&&reply)s.log.unshift(reply);
      s.log.length=Math.min(25,s.log.length);s.until=0;s.msg='';
    } else if (typeof reply === 'string' && reply) tell(reply);

    feedback59(old,g,k,completions.length > 0);
    if (reply?.picks) s.open('picks', reply.picks);
    if (after&&!reset42) after();
    if(!old&&!demo&&!g.battle&&!g.lost&&g.realm42&&!s.map&&(!g.rev||k==='enlist43'))s.open('guide40');
    if (k === 'sync' && elapsed >= 60000 && !g.battle && !s.m) s.open('report');
    if (g.battle && !old?.battle) {s.close();s.until=0;s.msg=''}
    // A move into range is still the same unit's turn. Keep the chosen order.
    const walking=k==='act'&&g.battle?.field50&&g.battle.moved&&g.battle.events?.length===1&&g.battle.events[0].op==='walk';
    if (!walking && !['power', 'potion', 'sync'].includes(k)) s.choice = 0;
    const unit=vault43?.unit??s.vaultUnit43;
    if(vault43||unit!=null){
      s.vaultUnit43=null;
      if(g.battle||g.lost)tell('Päätä taistelu tai aloita valtakunta ennen kortin siirtoa.');
      else if(vault43?.heroId)s.open('vaultHero43',vault43.heroId,vault43.name);
      else if(Number.isInteger(unit)&&cards[unit]&&g.bag[unit]>0)s.open('train41',unit);
      else tell('Kortti ei ole enää käytettävissä.');
    }
    mount();
    s.error = null;
  } catch (e) {
    if(k!=='sync' && s.g?.strategy46)cue59('error');
    tell(e.message);
    s.error = e.message;
    s.auto = false;
    if (s.g && /Tilanne muuttui/.test(e.message)) s.close();
    if (!s.g&&!s.enrolling) console.warn(e.message);
  } finally {
    s.busy = false;
    s.launch40 = false;
    const until = s.g?.construction.map((j) => j.end - s.g.last) ?? [];
    if(s.g?.drills?.length)until.push(s.g.drills[0].next-s.g.last);
    for(const job of s.g?.revival51??[])if(job.end>s.g.last)until.push(job.end-s.g.last);
    for(const wing of s.g?.strategy46?.wings??[])if(wing.end>0)until.push(wing.end-s.g.last);
    const dawn=s.g?.strategy46?.daily47?.next;
    if(dawn>s.g?.last)until.push(dawn-s.g.last);
    nextSync = performance.now() + Math.max(s.error?1500:100, Math.min(account43?5000:1500, ...until));
    dirty = true;
  }
}
function resize() {
  if(s.drag40)game.style.cursor='default';
  down = null;
  s.drag40 = null;
  s.mx = s.my = -500;
  s.overCard41=null;
  cv.style.width = (s.g?.strategy46?innerWidth:innerWidth-sidebarWidth(innerWidth,innerHeight))+'px';
  s.sideOpen = false;
  sizeHud();
  dirty = true;
}
// The host can briefly collapse the iframe to 0px while moving/docking it.
// Do not allocate a zero-sized HUD or sample its empty sidebar on that frame.
const hiddenStage63=()=>innerWidth<64 || innerHeight<64;
function sizeHud() {
  if(hiddenStage63())return;
  const dpr =
    !s.map && !s.g?.battle && !s.model
      ? 1
      : Math.max(1, Math.min(devicePixelRatio || 1, Math.sqrt(12e6 / (innerWidth * innerHeight))));
  const w = Math.round(innerWidth * dpr),
    h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.logicalWidth = innerWidth;
  canvas.logicalHeight = innerHeight;
  canvas.getContext('2d').setTransform(w / innerWidth, 0, 0, h / innerHeight, 0, 0);
}
const pick = (x, y) => {
    const has=(o)=>x>=o.x && x<=o.x+o.w && y>=o.y && y<=o.y+o.h && (!o.contains||o.contains(x,y));
    const lifted=s.raisedHit41;
    if(lifted&&!s.m&&!s.map&&!s.model&&!s.g?.lost&&!s.drag40){
      if(has(lifted.info))return lifted.info;
      if(has(lifted))return lifted;
    }
    const picked=s.areas.findLast(has);
    // A moved command band can cover playable hexes. Do not select through it.
    if(picked&&!picked.panel53&&!s.m&&s.g?.battle&&s.layout53?.panels.some(p=>(p.dx||p.dy)&&has(p))&&
       /^(Hyökkää|Hoida|Liiku) \d+$/.test(picked.title))return null;
    return picked;
  },
  block = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
let down,
  ignoreUntil = 0,
  dirty = true,
  last = 0;
bindLayout53(s,game,()=>{
  down=null;s.mx=s.my=-500;s.focus=-1;
  s.raisedHit41=s.overCard41=s.drag40=s.exchange40=s.amount59=null;
  dirty=true;
});
addEventListener('resize', resize);
addEventListener(
  'pointermove',
  (e) => {
    if (down?.area?.slider && down.pointer === e.pointerId) {
      down.area.slider.set(e.clientX);
      dirty = true;
      block(e);
      return;
    }
    if (s.map && !s.g?.battle) {
      const next = pick(e.clientX, e.clientY),
        prior = pick(s.mx, s.my);
      if (s.m || s.hover37 || next !== prior) dirty = true;
    }
    s.mx = e.clientX;
    s.my = e.clientY;
    if(!s.map && !s.m && s.deck43 && (s.hover37 || s.my>=s.deck43.previewBottom))dirty=true;
    if (
      down?.area?.drag40 &&
      down.pointer === e.pointerId &&
      !s.map &&
      !s.m &&
      (s.drag40 || Math.hypot(s.mx - down.x, s.my - down.y) > 7)
    ) {
      s.drag40 = { data: down.area.drag40, startX:down.x, startY:down.y, x:s.mx, y:s.my };
      game.style.cursor='grabbing';
      dirty = true;
      block(e);
      return;
    }
    s.focus = -1;
    game.style.cursor = pick(s.mx, s.my)?.title ? 'pointer' : 'default';
    if (down && s.model && !down.area) {
      s.model.yaw += e.movementX * 0.012;
      s.model.pitch = Math.max(-1.5, Math.min(1.5, s.model.pitch + e.movementY * 0.012));
    }
    if (
      down &&
      !s.map &&
      !s.model &&
      !s.m &&
      s.city40?.span > 0 &&
      !down.area?.panel53 && (!down.area ||
        s.plots?.some((q) => Math.abs(q.x - down.x) < q.w * 0.5 && down.y <= q.y && down.y > q.y - q.h))
    )
      s.pan = Math.min(1, Math.max(-1, down.pan + ((down.x - s.mx) * 2) / Math.max(1, s.city40.span)));
  },
  true,
);
addEventListener(
  'pointerdown',
  (e) => {
    if (e.button) {
      if (s.m || s.sideOpen || pick(e.clientX, e.clientY)) block(e);
      return;
    }
    const x = e.clientX,
      y = e.clientY,
      area = pick(x, y);
    if (area || s.model || !s.map || s.busy || s.g?.battle) {
      // Cancelling pointerdown also cancels the browser's iframe focus change.
      if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
      block(e);
      unlock59();
      s.shift59=!!e.shiftKey;
      down = { x, y, area, pan: s.pan, pointer: e.pointerId, at:performance.now(), touch:e.pointerType==='touch' };
      if (area?.drag40) {
        // Freeze the print at the exact moment of contact, even mid-lift.
        down.area={...area,drag40:{...area.drag40}};
        game.setPointerCapture(e.pointerId);
      }
      if (area?.slider) {
        area.slider.set(x);
        dirty = true;
        game.setPointerCapture(e.pointerId);
      }
    }
  },
  true,
);
addEventListener('blur', () => {
  if(s.drag40)game.style.cursor='default';
  s.mx = s.my = -500;
  down = null;
  s.drag40 = null;
  dirty = true;
});
document.addEventListener('pointerleave', () => {
  s.mx = s.my = -500;
  dirty = true;
});
addEventListener(
  'pointercancel',
  () => {
    if(s.drag40)game.style.cursor='default';
    down = null;
    s.drag40 = null;
    dirty = true;
  },
  true,
);
addEventListener(
  'pointerup',
  (e) => {
    if (!down || down.pointer !== e.pointerId) return;
    block(e);
    ignoreUntil = performance.now() + 280;
    const { area, x, y } = down;
    s.shift59=!!(s.shift59 || e.shiftKey || (area?.drag40 && down.touch && performance.now()-down.at>=480));
    down = null;
    if (s.drag40) {
      try {
        if (!s.map && !s.m && !s.g?.battle) drop53(s, e.clientX, e.clientY);
      } finally {
        s.drag40 = null;
        game.style.cursor=pick(e.clientX,e.clientY)?.title?'pointer':'default';
        dirty = true;
      }
      return;
    }
    if (area?.slider) {
      area.slider.set(e.clientX);
      dirty = true;
      return;
    }
    if (
      area &&
      Math.hypot(x - e.clientX, y - e.clientY) < 16 &&
      pick(e.clientX, e.clientY)?.title === area.title
    ) {
      if (s.g?.strategy46 && area.title && !area.title.startsWith('Peliäänet'))cue59('tap');
      area.fn(e.clientX, e.clientY);
      dirty = true;
      draw(performance.now());
    }
  },
  true,
);
addEventListener(
  'click',
  (e) => {
    if (performance.now() < ignoreUntil) block(e);
  },
  true,
);
addEventListener(
  'wheel',
  (e) => {
    if (
      s.sideOpen ||
      s.attack38 ||
      (s.dev && pick(e.clientX, e.clientY)) ||
      (s.map && !s.g?.battle && (s.g?.strategy46 ? !s.m && pick(e.clientX,e.clientY) : e.clientX > innerWidth - sidebarWidth(innerWidth, innerHeight)))
    ) {
      block(e);
      return;
    }
    if (s.m) {
      dirty = true;
      block(e);
      s.m.page = Math.min(Math.max(0, s.pages - 1), Math.max(0, s.m.page + Math.sign(e.deltaY)));
    }
  },
  { capture: true, passive: false },
);
addEventListener('keydown', (e) => {
  if (s.layout53?.editing || !s.g || s.g.lost || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key.toLowerCase();
  s.shift59=e.shiftKey;
  if(k==='enter')unlock59();
  dirty = true;
  if(s.amount59){
    if(k==='escape'){s.amount59=null;s.focus=-1;down=null;block(e);return}
    if(!['tab','enter','arrowleft','arrowright'].includes(k))return;
  }
  if (s.drag40) {
    if (k === 'escape') {
      s.drag40 = null;
      game.style.cursor='default';
      down = null;
    }
    return;
  }
  if (s.attack38 && s.map && !s.g.battle) {
    const op = s.attack38;
    if (k === 'escape') {
      s.target = null;
      s.attack38 = null;
      s.focus = -1;
    }
    if (k === 'tab') s.focus = s.focus === 1 && op.ready ? 2 : 1;
    if (k === 'enter' && !e.repeat) {
      if (s.focus === 1) {
        s.target = null;
        s.attack38 = null;
      } else if (op.ready) s.send(op.march ? 'assault' : 'fight', op.id);
      s.focus = -1;
    }
    e.preventDefault();
    return;
  }
  if (s.g.battle?.result) {
    if (k === 'enter' && !e.repeat && !s.anim) {
      block(e);
      send('return');
    }
    return;
  }
  if (k === 'escape') {
    if (s.dev) s.dev = false;
    else if (s.sideOpen) s.sideOpen = false;
    else if (s.model) s.model = null;
    else if (s.m) s.back();
    else if(s.reserveOpen43){s.reserveOpen43=false;s.focus=-1;s.overCard41=null;s.mx=s.my=-500;}
    else if (s.target) s.target = null;
    else if (s.map && !s.g.battle) s.swap();
    else if (!s.g.battle) s.open('realm');
    return;
  }
  if(['train41','album46'].includes(s.m?.tab)&&['arrowleft','arrowright'].includes(k)){
    block(e);s.m.page=(s.m.page+(k==='arrowleft'?-1:1)+s.pages)%s.pages;s.focus=-1;return;
  }
  const slider = s.areas[s.focus]?.slider;
  if (slider && ['arrowleft', 'arrowright'].includes(k)) {
    block(e);
    const { key, step, min, max } = slider,
      o = slider.target ?? cv.options;
    o[key] = Math.max(min, Math.min(max, o[key] + (k === 'arrowleft' ? -step : step)));
    dirty = true;
    return;
  }
  if (k === 'tab') {
    block(e);
    s.focus = (s.focus + (e.shiftKey ? -1 : 1) + s.areas.length) % s.areas.length;
    return;
  }
  if (k === 'enter' && s.areas[s.focus]) {
    block(e);
    if (!e.repeat) s.areas[s.focus].fn();
    return;
  }
  if (s.amount59 || s.m || s.g.battle || s.model || s.busy || s.sideOpen) return;
  if (s.map) {
    const v = {
      w: [0, -1],
      a: [-1, 0],
      s: [0, 1],
      d: [1, 0],
      arrowup: [0, -1],
      arrowdown: [0, 1],
      arrowleft: [-1, 0],
      arrowright: [1, 0],
    }[k];
    if (v) {
      block(e);
      s.ride(
        coords(s.g.at)
          .map((a, i) => a + v[i])
          .join(','),
      );
    }
    if (k === 'enter' && s.target) s.ride(s.target);
    if (k === ' ') { block(e);s.center();dirty=true; }
  }
  if (k === 'm') s.swap();
  if (k === 'k') s.open('cards');
  if (k === 'h') s.open('heroes');
});
function draw(now) {
  const shades=[];
  paintHud67(now,shades);
  syncShade67(shades);
}
function paintHud67(now,shades) {
  if(hiddenStage63())return;
  dirty = false;
  last = now;
  sizeHud();
  s.preview59=null;
  s.forecast63=null;
  s.hover37 = null;
  const u = ink(canvas, s),
    { W, H, rect, txt, plate, c } = u;
  const t = now / 1000;
  s.tip = '';
  s.menuHint = '';
  const scene=s.g?.battle?'field':s.map?'chart':s.g?'town':'enroll';
  if(s.backdrop60!==scene){setBackdrop60(scene);s.backdrop60=scene;s.nextSky45=0}
  u.shades67=shades;
  begin53(s,u);
  c.clearRect(0, 0, W, H);
  if (!s.g) {
    if(s.enrolling)return enlist43(s,u);
    if(s.error&&s.account43)u.button(W/2-90,H/2+40,180,40,'Palaa taisteluun',()=>route43('battle'));
    txt(s.error || 'Pirstale   /   Kätkö', W / 2, H / 2, 24, gold, 'center', W - 28, true);
    return;
  }
  const b = s.g.battle;
  if (s.model) {
    s.focus = Math.min(s.focus, 5);
    if (cv.isConnected) cv.remove();
    gallery(s, u, t);
  } else {
    if (s.g.lost) {
      s.sideOpen = false;
      rect(0, 0, W, H, '#15141e');
      u.sprite('siege', 0, 0, W, H, true);
      rect(0, 0, W, H, '#191020b0');
      txt('Viimeinen linna on menetetty', W / 2, H * 0.37, 26, gold, 'center', W - 24, true);
      txt('Korttisi säilyvät. Uusi linna, kartta ja varuskunta.', W / 2, H * 0.46, 15, mute, 'center', W - 28);
      u.button(W / 2 - 127, H * 0.56, 254, 51, 'Aloita uusi kampanja', () => send('restart'), true);
      return;
    }
    if (b) {
      arena(s, u, t);
      if (b.result) {
        if (!s.anim) receipt38(s, u);
        else s.areas.length = 0;
        return;
      }
    } else {
      // When the tray floats, project the village all the way to the bottom.
      // Paint, paths and plot picking must use exactly the same viewport.
      if(s.g.strategy46 && s.reserveOpen43)s.fold40=false;
      const floating=s.g.strategy46 && (s.layout53?.saved.deck || s.layout53?.drag?.box.key==='deck');
      if (!s.map) town(s, u, t, floating?0:formationHeight40(W, H, !!s.fold40, !!s.g.strategy46), walkers40);
      else if (!cv.isConnected) mount();
      hud(s, u);
      if(s.g.strategy46 && s.map && !s.m && !s.sideOpen)forecast63(s,u);
      if (!s.map) {
        const [mx, my] = [s.mx, s.my];
        if (s.m) s.mx = s.my = -500;
        if(s.reserveOpen43 && !s.m){
          // Modal drawer: don't let a miss activate a building through it.
          s.areas.length=0;s.tip='';
          u.hit(0,0,W,H,'Sulje reservi',()=>{s.reserveOpen43=false;s.focus=-1});
        }
        deck53(s, u);
        if(s.g.strategy46 && !s.m){
          dock59(s,u);
          if(!s.reserveOpen43 && !s.drag40){feed59(s,u);preview59(s,u)}
          else if(s.reserveOpen43 && !s.drag40)preview59(s,u);
        }
        s.mx = mx;
        s.my = my;
      }
      if (s.g.pending?.length && !s.m && !s.sideOpen && !s.dev && !s.reserveOpen43)
        u.button(
          (W - (s.map ? sidebarWidth(W, H, s.g.strategy46) : 0)) / 2 - 100,
          W < 740 ? 160 : 120,
          200,
          39,
          'Puolusta · ' + s.g.pending.length,
          () => s.open('defend'),
          true,
        );
    }
    if (s.m) {
      s.areas.length = 0;
      const aw = W - (s.map && !b && !(s.g.strategy46&&W<740) ? sidebarWidth(W, H, s.g.strategy46) : 0);
      c.save();
      c.beginPath();
      c.rect(0, 0, s.g.strategy46?W:aw, H);
      c.clip();
      dialog53(s,{...u,W:aw},v=>menu(s,{...v,rect(x,y,w,h,color){
        if(x===0&&y===0&&w>=aw&&h>=H&&typeof color==='string')shades.push(color);
        v.rect(x,y,w,h,color);
      }}));
      c.restore();
    }
  }
  attackButton(s, u);
  if(s.layout53?.editing)return overlay53(s,u);
  if(s.amount59)amount59(s,u);
  else if((!s.hover37 || s.exchange40 || s.reserveOpen43) && !s.engine59 && !s.error)guide59(s,u);
  const f = s.areas[s.focus];
  if (f) {
    c.lineWidth = 2;
    c.strokeStyle = gold;
    c.strokeRect(f.x, f.y, f.w, f.h);
    c.lineWidth = 1;
  }
  const msg = s.loading43?'Ladataan joukkoja…':s.m ? (s.error && now<s.until ? s.error : s.menuHint) : now < s.until ? s.msg : s.hover37 ? null : s.tip;
  if (msg && !s.attack38 && !s.hover37) {
    const w = Math.min(W - 16, Math.max(145, msg.length * 7 + 30)),
      y = now < s.until ? Math.min(H - 42, b ? 79 : H * 0.22) : Math.max(0, s.my - 48),
      x = now < s.until ? (W - w) / 2 : Math.min(W - w, Math.max(0, s.mx - w / 2));
    plate(x, y, w, 34);
    txt(msg, x + w / 2, y + 17, 14, gold, 'center', w - 19);
  }
}
function frame(now) {
  if (!canvas.isConnected) return;
  if(document.hidden||hiddenStage63()){requestAnimationFrame(frame);return}
  if (s.anim && now >= s.anim.start + s.anim.duration) {
    s.anim = null;
    nextAuto = now + 180;
  }
  const b = s.g?.battle;
  timeFrame41(s, now);
  if (s.map && !b) prepareRoster41();
  if (!s.busy && !s.anim && !document.hidden) {
    const rollover=account43 && s.synced38!=null && now-s.synced38>=30000;
    const pending=s.enrolling;
    const refreshHeroes=account43 && pending && (pending.short || (pending.patrolEndsAt && Date.now() >= pending.patrolEndsAt));
    if ((!pending||refreshHeroes) && (!b||rollover) && !down && !s.amount59 && now >= nextSync) send('sync');
    else if (b && !b.result && !s.m && !s.model && now >= nextAuto && (s.auto || (!b.command && active(b)?.side)))
      send('auto');
  }
  // The world has its own animation clock. Do not constantly rebuild the
  // expensive static card hand and HUD during camera movement and travel.
  const stamp =
    s.map && !b && !s.model
      ? [s.walk?.sight.at, s.walk?.spent, s.target, s.cv.stats?.weather, now < s.until, s.m?.tab].join('|')
      : null;
  if(s.map && !b && s.hoverStamp63!==cv.hover63){
    s.hoverStamp63=cv.hover63;dirty=true;
  }
  if (stamp !== s.hudStamp) {
    s.hudStamp = stamp;
    dirty = true;
  }
  // Refresh only the UI while the map draws independently. During combat
  // never quantize moving actors or card targeting to the old 32 ms interval.
  const interval =
    stamp != null && !s.m && !s.dev
      ? s.walk
        ? 80
        : 240
      : (b && !b.result && !s.m && !s.reduce) || s.drag40 || (!s.map && s.lifting41)
        ? 0
        : s.m && !b && !s.map && !s.model ? 64 : 32;
  if (dirty || now - last >= interval) draw(now);
  requestAnimationFrame(frame);
}
if (location.hash === '#qa')
  window.read35 = () => ({
    layout53:s.layout53?.panels, editing53:!!s.layout53?.editing,
    g: s.g,
    seats42:s.seats42,trade42:s.trade42,packOffer42:s.packOffer42,
    areas: s.areas.map(({ title, x, y, w, h }) => [title, x + w / 2, y + h / 2]),
    plots: s.plots,
    city40: s.city40,
    lifts41: s.cardLifts41,
    sun41: s.sun41,
    workers41: s.workers41,
    drag40: !!s.drag40,
    fold40: !!s.fold40, reserveOpen43:!!s.reserveOpen43,
    map: s.map,
    stats: cv.stats,
    hover63:cv.hover63,
    forecast63:s.forecast63,
    markers: cv.combat38,
    timers: s.timers38,
    log: s.log38, ledger42:s.log,toast42:performance.now()<s.until?s.msg:null,
    nav: s.nav38,
    attack: s.attack38,
    raised41: s.overCard41,
    boxes: s.areas.map(({ title, x, y, w, h, drag40 }) => ({ title, x, y, w, h, drag40 })),
    hover: s.hover37,
    dev: s.dev,
    light: cv.options,
    walk: s.walk?.phase,
    target: s.target,
    route: s.target ? waypoint(s.g, s.target) : null,
    freight: trafficStats(),
    railWidth: sidebarWidth(innerWidth, innerHeight, s.g?.strategy46),
    sideOpen: !!s.sideOpen,
    menu: s.m,
    model: s.model?.id,
    busy: !!(s.busy || s.anim),
    error: s.error,
    fx: s.anim?.skill,
  });
resize();
if(account43){
  draw(performance.now());
  Promise.all([townReady,castlesReady]).then(()=>requestAnimationFrame(frame)).catch(()=>{
    s.error='Kaupungin lataus keskeytyi. Avaa Kätkö uudelleen.';
    draw(performance.now());
  });
}else requestAnimationFrame(frame);
