import {pan63,chartVisible63} from './chart63.mjs';
import {mapQuality60} from './mapQuality60.mjs';
import { combatMarks } from './perf38-marks.mjs';
import { trail } from './travel35.mjs';
import { coords } from './land.mjs';
import { heroList, biome } from './expedition.mjs';
import { ready, dim } from './relief.mjs';
import { riders } from './rider.mjs';
import { localWeather, storm } from './front33.mjs';
import { landscape, fog } from './map35-scene.mjs';
import { paint, hitArt, castlesReady } from './map35-paint.mjs';
import { attackable } from './intent35.mjs';
import { swords } from './pointer37.mjs';
import { defaults37, lockView } from './dev37.mjs';
let render, clouds, active;
const prefs = { ...defaults37, weather: 'auto', wind: 1, grid: false, quality: 'high' };
export function bindRealm(cv, getState, view, focus, getWalk, select, ride, blocked = () => false) {
  active?.();
  const c = cv.getContext('2d', { alpha: false }),
    opts = (cv.options = { ...prefs, ...cv.options });
  let frameId,
    zoom,
    w,
    h,
    drag,
    pick,
    hits = [],
    lastPath,
    path = [],
    pattern;
  const pointers = new Map(), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  cv.combat38 = [];
  cv.style.touchAction = 'none';
  let idleId, warmKey;
  function prepareNearby(seed, x, y) {
    if (!window.requestIdleCallback) return;
    const key = `${seed}:${x},${y}`;
    if (key === warmKey) return;
    warmKey = key;
    if (idleId != null) cancelIdleCallback(idleId);
    const queue = render.prepare(seed, x, y);
    function next(deadline) {
      idleId = null;
      if (active !== stop || !cv.isConnected || document.hidden || getWalk()) {
        warmKey = null;
        return;
      }
      if (deadline.timeRemaining() > 3 && !drag) render.warm(seed, queue.pop());
      if (queue.length) idleId = requestIdleCallback(next);
    }
    idleId = queue.length ? requestIdleCallback(next) : null;
  }
  function stop() {
    if (idleId != null) cancelIdleCallback(idleId);
    cancelAnimationFrame(frameId);
    cv.onpointerdown =
      cv.onpointermove =
      cv.onpointerup =
      cv.onpointercancel =
      cv.oncontextmenu =
      cv.onwheel =
        null;
    cv.removeEventListener('dblclick', double);
    cv.onpointerleave = null;
    cv.style.cursor = '';
    pointers.clear();
    cv.combat38 = [];
    cv.hover63 = null;
    if (cv.stats) cv.stats.stopped = true;
    if (active === stop) active = null;
  }
  active = stop;
  cv.oncontextmenu = (e) => e.preventDefault();
  let hover = null,
    recent = null;
  function targetAt(e, local = false) {
    if (!pick || blocked(e.clientX, e.clientY)) return null;
    // Hover coordinates are already canvas-local CSS pixels. Avoid a layout
    // read after issuing WebGL draws, especially on high-rate pointer input.
    const r = local ? null : cv.getBoundingClientRect(),
      x = local ? e.x : ((e.clientX - r.left) * w) / r.width,
      y = local ? e.y : ((e.clientY - r.top) * h) / r.height;
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    const marker = cv.combat38.find((q) => Math.hypot(x - q.x, y - q.y) < (w < 520 || h < 510 ? 16 : 21));
    if (marker) return marker.id;
    const poi = hits.findLast((q) => hitArt(q, x, y));
    if (poi) return poi.id;
    // The projected ray is cached by pointer coordinates and camera in map35-scene.
    if (local && !getState().strategy46) return null;
    const [u, v] = pick(x, y);
    return Math.round(u) + ',' + Math.round(v);
  }
  function double(e) {
    if (e.button || e.shiftKey || getWalk() || !ride || !recent) return;
    const id = targetAt(e);
    if (!id || recent !== id) return;
    e.preventDefault();
    recent = null;
    ride(id);
  }
  function cursor() {
    const id = hover && !drag && !getWalk() ? targetAt(hover, true) : null;
    const old=cv.hover63;
    if (!id || !getState().strategy46) cv.hover63=null;
    else if(old?.id!==id || old.x!==hover.x || old.y!==hover.y)
      cv.hover63={id,x:hover.x,y:hover.y};
    const next = drag ? 'grabbing' : id && attackable(getState(), id) ? swords : '';
    if (cv.style.cursor !== next) cv.style.cursor = next;
  }
  cv.addEventListener('dblclick', double);
  cv.onpointerleave = () => {
    cv.hover63=hover=null;
    cv.style.cursor = '';
  };
  cv.onwheel = (e) => {
    e.preventDefault();
    if (blocked(e.clientX, e.clientY)) return;
    view.z = dim(view.z * Math.pow(1.15, -Math.sign(e.deltaY)), 0.7, 3.4);
  };
  cv.onpointerdown = (e) => {
    if (!zoom || e.button !== 0 || e.shiftKey || blocked(e.clientX, e.clientY)) return;
    recent = null;
    cv.hover63=null;
    if(e.pointerType==='touch')hover=null;
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    drag = {
      x: e.clientX,
      y: e.clientY,
      a: view.x,
      b: view.y,
      z: view.z,
    };
    if (pointers.size === 2) {
      const [a, b] = pointers.values();
      drag.pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
    }
  };
  cv.onpointermove = (e) => {
    if (e.pointerType !== 'touch') hover = { x: e.offsetX, y: e.offsetY, clientX: e.clientX, clientY: e.clientY };
    if (!drag || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, e);
    if (drag.pinch) {
      const [a, b] = pointers.values();
      if (!b) return;
      view.z = dim((drag.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) / drag.pinch, 0.7, 3.4);
      return;
    }
    const dx = (drag.x - e.clientX) / zoom,
      dy = (drag.y - e.clientY) / zoom / Math.sin(opts.pitch);
    if (!drag.moved && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5) return;
    drag.moved = true;
    const a = opts.yaw;
    pan63(getState(),view,
      dim(drag.a + dx * Math.cos(a) + dy * Math.sin(a), -999999900, 999999900),
      dim(drag.b - dx * Math.sin(a) + dy * Math.cos(a), -999999900, 999999900));
  };
  cv.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    drag = null;
  };
  cv.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    const d = drag;
    drag = null;
    if (!d || d.pinch || d.moved || !pick || Math.hypot(d.x - e.clientX, d.y - e.clientY) > 6) return;
    recent = targetAt(e);
    if (recent) select(recent);
  };
  const quality=mapQuality60();
  let drawnAt=-Infinity,previousFrame=0,previousX,previousY,previousZ,previousState,previousTarget,activeUntil=0;
  function frame(now) {
    if (active !== stop || !cv.isConnected) return stop();
    frameId = requestAnimationFrame(frame);
    if (document.hidden) return;
    w = cv.clientWidth;
    h = cv.clientHeight;
    if (!w || !h) return;
    const walk=getWalk(),g=walk?.sight||getState(),id=focus();
    const delta=now-previousFrame;previousFrame=now;
    const moving=!!(drag||walk||view.x!==previousX||view.y!==previousY||view.z!==previousZ);
    if(moving||previousState!==g||previousTarget!==id)activeUntil=now+180;
    // While stationary, update weather at 30 Hz; never throttle travel, pan,
    // zoom or a new selection. The separate HUD continues to receive input.
    if(g.strategy46 && now>activeUntil && now-drawnAt<32 && !opts.wire)return;
    drawnAt=now;previousX=view.x;previousY=view.y;previousZ=view.z;previousState=g;previousTarget=id;
    render ??= landscape();
    clouds ??= fog();
    pattern ??= c.createPattern(clouds, 'repeat');
    const dpr = g.strategy46 ? quality(w,h,devicePixelRatio,delta,moving) :
      Math.max(1, Math.min(devicePixelRatio || 1, Math.sqrt(12e6 / (w * h))));
    const W = Math.round(w * dpr),
      H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) {
      cv.hover63=hover=null;
      cv.style.cursor = '';
      cv.width = W;
      cv.height = H;
    }
    c.setTransform(W / w, 0, 0, H / h, 0, 0);
    c.imageSmoothingEnabled = true;
    const [rx, ry] = walk || coords(g.at);
    const zone = biome(Math.round(rx), Math.round(ry), g.seed),
      rain = (opts.liveWeather =
        g.devWeather ??
        localWeather(g.campaign ? 'auto' : opts.weather, zone.id, g.seed, g.day, g.campaign ? 15 : opts.hour));
    opts.headroom = !!cv.gameHUD;
    lockView(cv);
    zoom = Math.max(opts.headroom ? Math.min(w / 13.5, h / 7.9) : w / 13.5, h / 8.1) * view.z;
    const t = now * 0.001;
    c.save();
    c.translate((t * 6 - view.x * 25) % 384, (-t * 2 - view.y * 19) % 384);
    c.fillStyle = pattern;
    c.fillRect(-384, -384, w + 768, h + 768);
    c.restore();
    const plot = render(c, g, walk, view, opts, w, h, zoom, t, rain, rx, ry);
    pick = plot.pick;
    const target = typeof id === 'string' ? id : null,
      routeKey = `${g.seed}/${g.day}/${g.at}/${target}/${g.devWeather}/${g.rev}`;
    if (!walk && routeKey !== lastPath) {
      path = target && target !== g.at ? trail(g, g.at, target) : [];
      lastPath = routeKey;
    }
    let arrival = g.at;
    if (walk && walk.spent + walk.cost === walk.total) {
      const [i,j] = coords(g.at);
      arrival = `${i+walk.dx},${j+walk.dy}`;
    }
    plot.project.hour63=opts.hour;
    hits = paint(c, g, plot, opts, w, h, zoom, t, walk ? [] : path, walk ? null : target, rx, ry, target, arrival);
    const mounted = riders(c, g, heroList(g), walk, plot.project, zoom, t, opts.wind, hits, target);
    if (!plot.stats.rainCalls) storm(c, w, h, now, rain);
    cv.combat38 = combatMarks(c, g, hits, target, w, h, reduced.matches ? 0 : t, opts.headroom);
    const castle = hits.find((q) => q.kind === 'castle'),
      cart = hits.find((q) => q.kind === 'ore');
    cv.stats = {
      ...plot.stats,
      zoom,
      yaw: opts.yaw,
      pitch: opts.pitch,
      weather: rain,
      zone: zone.id,
      walking: !!walk,
      mounted,
      people: g.people,
      roadCount: plot.roads.length,
      enemies: plot.invaders.length,
      castle: castle && [castle.x, castle.y - castle.h * 0.19],
      cart: cart && [cart.x + cart.w * .31, cart.y - cart.h * .18],
      castleOwner: castle?.owner,
      castleArt: castle?.ember ? castle.im.key.replace('iron:', 'ember:') : castle?.im.key,
    };
    if (hover) cursor();
    if (location.hash === '#qa') {
      cv.stats.chartVisible63=chartVisible63(g,view.x,view.y);
      cv.stats.targets = hits.map(({ id, x, y, w, h, kind, owner, im, ember }) => ({
        owner, art: ember ? im.key.replace('iron:', 'ember:') : im.key,
        id,
        x,
        y,
        w,
        h,
        kind,
        hostile: attackable(g, id),
      }));
    }
    if (!walk) prepareNearby(g.seed, rx, ry);
    /* map35:present */
    if (location.hash === '#qa' && walk) {
      const now = performance.now();
      if (cv.lastPaint) (cv.times ??= []).push(now - cv.lastPaint);
      cv.lastPaint = now;
    } else cv.lastPaint = 0;
  }
  Promise.all([ready, castlesReady]).then(() => {
    if (active === stop) frameId = requestAnimationFrame(frame);
  });
  return stop;
}
