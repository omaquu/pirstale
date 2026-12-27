import {panel53} from './layout53.mjs';
import { rim46 } from './city46.mjs';
import { gold, light, mute } from './ink35.mjs';
import { icon, rule } from './ornament36.mjs';
import { activeSite, plans, lvl } from './plant.mjs';
import { imageRect, townArt } from './town35layout.mjs';
import { links } from './routing.mjs';
import { shipment } from './ledger36.mjs';
import { remaining } from './depot.mjs';
import { budget } from './travel35.mjs';
import { names } from './front33.mjs';

// The demo's original expedition log uses ink.plate, not a CSS border.
// Share its complete rim, filigree and gemstones across all three panels.
export function logFrame(u, x, y, w, h) {
  const { c } = u;
  u.plate(x, y, w, h);
  c.save();
  c.strokeStyle = '#ffda80';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 7);
  c.stroke();
  for (const a of [x + 6, x + w - 6])
    for (const b of [y + 6, y + h - 6]) {
      c.beginPath();
      c.moveTo(a, b - 6);
      c.quadraticCurveTo(a + 1, b - 1, a + 6, b);
      c.quadraticCurveTo(a + 1, b + 1, a, b + 6);
      c.quadraticCurveTo(a - 1, b + 1, a - 6, b);
      c.quadraticCurveTo(a - 1, b - 1, a, b - 6);
      c.fillStyle = '#ffdc87';
      c.fill();
      c.strokeStyle = '#6c4223';
      c.lineWidth = 0.85;
      c.stroke();
      c.fillStyle = '#fff4c4';
      c.fillRect(a - 1, b - 1, 2, 2);
    }
  c.restore();
}
// Extend the live sky through the transparent parent dock, before any HUD
// is painted. Keep the iframe's own origin and pointer coordinates intact.
function paintSky(s, canvas) {
  const now = performance.now();
  if (!canvas || (s.skyWidth45 === canvas.width && now < s.nextSky45)) return;
  s.skyWidth45 = canvas.width;
  s.nextSky45 = now + 250;
  const sky = globalThis.frameElement?.closest('[data-v2-tab="hideout"]')?.querySelector('.katko43-sky');
  if (!sky) return;
  // Match the visible dock in CSS pixels, never sample down into the town or tray.
  const scale=canvas.width/Math.max(1,canvas.clientWidth);
  const height = Math.max(1,Math.min(Math.round(sky.clientHeight*scale),Math.floor(canvas.height*.055)));
  if (sky.width !== canvas.width) sky.width = canvas.width;
  if (sky.height !== height) sky.height = height;
  sky.getContext('2d')?.drawImage(canvas, 0, 0, canvas.width, height, 0, 0, canvas.width, height);
}
export function crown(s, u, W) {
  paintSky(s, u.c?.canvas);
  const { c, H, txt, hit } = u,
    g = s.g,
    narrow = W < 680,
    short = H < 510;
  const edge = narrow ? 5 : 12,
    y = short ? 4 : 9,
    h = short ? 40 : narrow ? 48 : 62;
  if (g.strategy46 && !s.map) {
    rim46(c, W, s.city40.h);
    // The calendar and journal live beside the four stores. Keep clock and
    // settings in the same row as the other town actions, above the skyline.
    return Math.max(6, y);
  }
  const tools = W >= 1120 ? 196 : W >= 740 ? 116 : 0;
  if (tools) {
    const x = W - edge - tools;
    logFrame(u, x, y, tools, h);
    const title = s.map ? names[s.cv.stats?.weather] || 'Retki' : 'Päivä ' + g.day;
    txt(
      title,
      x + (tools > 150 ? 42 : tools / 2),
      y + h * 0.35,
      14,
      gold,
      'center',
      tools > 150 ? 72 : tools - 16,
      true,
    );
    txt(
      s.map ? `${g.ap} / ${budget(g)} LP` : g.xp + ' XP',
      x + (tools > 150 ? 42 : tools / 2),
      y + h * 0.68,
      12,
      light,
      'center',
      tools > 150 ? 70 : tools - 15,
    );
    hit(x, y, tools, h, 'Päiväkirja', () => s.open('report'));
    if (tools > 150)
      for (const [i, [symbol, title, page]] of [
        ['time', s.sun41?.time||'Kello', 'cycle41'],
        ['gear', 'Asetukset', 'settings'],
      ].entries()) {
        const left = x + 84 + i * 51;
        icon(c, symbol, left + 25, y + h * 0.35, 18);
        txt(title, left + 25, y + h * 0.71, 11, light, 'center', 48);
        hit(left, y + 4, 50, h - 8, page==='cycle41'?'Vuorokaudenaika':title, () => s.open(page));
      }
  }
  return y + h + 7;
}
export function navigation(s, u, W, top) {
  const { c, H, hit, txt } = u;
  const actions = [
    ['compass', 'Retkikartta', s.swap],
    W>=1120?['castle', 'Kaupunki', ()=>s.open('production')]:['time',s.sun41?.time||'Kello',()=>s.open('cycle41')],
    ['hero', 'Sankarit', () => s.open('heroes')],
    ['cards', 'Kortit', () => s.open('cards')],
    ['mine', 'Kohteet', () => s.open('places')],
    ['gear', 'Valikko', () => s.open('realm')],
  ];
  const city = s.g.strategy46 && !s.map;
  if (city && W >= 1120) actions.push(
    ['time', s.sun41?.time || 'Kello', () => s.open('cycle41')],
    ['gear', 'Asetukset', () => s.open('settings')],
  );
  const short = H < 510,
    tiny = W < 490,
    cols = city ? (W >= 590 ? actions.length : 3) : W >= 820 ? 6 : short || tiny ? 3 : 2,
    rows = actions.length / cols;
  const cw = short ? 55 : tiny ? 56 : W < 850 ? 66 : 76,
    ch = short ? 34 : tiny ? 40 : W < 850 ? 43 : 47;
  const w = cols * cw + 10,
    h = rows * ch + 10,
    x = W - w - (tiny ? 5 : 12),
    y = top;
  s.nav38 = { x, y, w, h };
  logFrame(u, x, y, w, h);
  hit(x, y, w, h, '', () => {});
  actions.forEach(([symbol, title, fn], i) => {
    const a = x + 5 + (i % cols) * cw,
      b = y + 5 + Math.floor(i / cols) * ch,
      selected = i === (s.map ? 0 : 1) && W>=1120;
    const over = s.mx >= a && s.mx < a + cw && s.my >= b && s.my < b + ch;
    if (over || selected) u.plate(a + 1, b + 1, cw - 2, ch - 2, 2);
    icon(c, symbol, a + cw / 2, b + ch * 0.335, Math.min(23, ch * 0.46), selected ? '#fff5b7' : gold);
    txt(title, a + cw / 2, b + ch * 0.77, Math.min(13, ch * 0.26), selected ? gold : light, 'center', cw - 6);
    hit(a, b, cw, ch, symbol==='time'?'Vuorokaudenaika':title, selected ? () => (s.map ? s.center() : (s.pan = 0)) : fn);
  });
}
export function journal(s, u, W) {
  const { g, map } = s,
    { H, c, txt } = u;
  const narrow = W < 845,
    flat = H < 550;
  const width = narrow || flat ? Math.min(W - 24, 328) : Math.min(410, Math.round(W * 0.32), W - 530);
  if (((narrow || flat) && !s.expand38) || s.fold38) {
    if (s.target || s.dev || H < 330) return 0;
    const y = H - (W < 600 ? 109 : 98);
    panel53(s,u,'mapLog','Loki',{x:7,y,w:112,h:33},()=>{
      logFrame(u, 7, y, 112, 33);
      icon(c, 'log', 25, y + 16, 16);
      txt('Retkiloki', 72, y + 17, 13, gold, 'center', 78, true);
      u.hit(7, y, 112, 33, 'Retkiloki', () => {
        s.fold38 = false;
        s.expand38 = true;
      });
    });
    return 0;
  }
  if ((narrow || flat) && (s.target || s.dev)) return 0;
  const lines = Math.min(8, Math.max(5, Math.floor((H * 0.225 - 39) / 18))),
    h = lines * 18 + 45,
    x = 12,
    y = H - h - (narrow || flat ? 76 : 10);
  const events = [...new Set([...(g.news || []), ...s.log])];
  if (!map) {
    const flow = links(g),
      rolling = flow.filter((o) => o.active).length;
    const full = Object.keys(g.plots).filter((k) => shipment(g, k)?.state === 'full');
    if (full.length) events.unshift('Kerää erät: ' + full.map((k) => plans[k][0]).join(', '));
    if (flow.length) events.unshift(`Kuljetuksessa ${rolling} / ${flow.length} linjaa`);
    if (g.mines.length)
      events.push(
        `Hallussa ${g.mines.length} kaivoskohdetta  ·  Malmi +${g.rates.ore}  ·  Sirpale +${g.rates.shards} / 10 s`,
      );
    if (g.report.xp) events.push(`Kertynyt kokemus · +${g.report.xp} XP`);
    if (g.lastTrip) events.push(g.lastTrip);
    if (g.drills.length) events.unshift('Koulutus · ' + remaining(g.drills[0].next - g.last));
    if (g.construction.length)
      events.unshift(
        'Työmaat · ' + g.construction.map((j) => (j.k === 'walls' ? 'Muuri' : plans[j.k][0])).join(', '),
      );
  } else {
    if (!events.length) events.push('Valitse kohde tai ratsasta kaksoisnapsauttamalla.');
    if (g.pending?.length) events.unshift('Puolustusta odottaa ' + g.pending.length + ' kohdetta');
  }
  if (g.rates.crystal)
    events.unshift(
      `Kideluolat  ·  +${g.rates.crystal} ${g.rates.crystal === 1 ? 'voimakide' : 'voimakidettä'} / min varastoon`,
    );
  panel53(s,u,map?'mapLog':'cityLog','Loki',{x,y,w:width,h},()=>{
    logFrame(u, x, y, width, h);
    icon(c, 'log', x + 23, y + 19, 17);
    txt('RETKILOKI', x + 40, y + 19, 14, gold, 'left', width - 120, true);
    txt('Päivä ' + g.day, x + width - 44, y + 19, 12, mute, 'right', 75);
    txt('−', x + width - 21, y + 19, 19, gold, 'center', 22);
    rule(c, x + 12, y + 34, width - 24);
    events.slice(0, lines).forEach((a, i) => {
      txt('·', x + 14, y + 48 + i * 18, 16, gold);
      txt(a, x + 23, y + 48 + i * 18, 13, i ? light : gold, 'left', width - 39);
    });
    u.hit(x, y, width, h, 'Retkiloki', () => s.open('report'));
    u.hit(x + width - 40, y, 40, 36, 'Pienennä loki', () => {
      s.fold38 = true;
      s.expand38 = false;
    });
    s.log38 = { x, y, width, h, lines };
  });
  return narrow || flat ? 0 : x + width + 9;
}
export function siteTimers(s, u, top) {
  const { g } = s,
    { W, H, c, txt } = u;
  // Use only the elapsed monotonic time since the last authoritative snapshot.
  const now = g.last + Math.max(0, performance.now() - s.synced38);
  const markers = (s.timers38 = []);
  for (const job of g.construction) {
    const wall = job.k === 'walls',
      key = wall ? 'castle' : job.k,
      name = wall ? 'Muuri' : plans[key][0];
    const p = s.plots.find((o) => o.plot === g.plots[key]);
    if (!p) continue;
    const a = (townArt[g.people] || townArt.iron)[key][Math.min(4, Math.max(0, lvl(g, key) - 1))];
    const [left, roof, width, height] = imageRect(p, a),
      cx = left + width / 2;
    if (key !== 'castle' && (left > W || left + width < 0)) continue;
    const w = Math.min(W - 16, job.k === 'castle' ? 188 : 158),
      h = 46;
    const x = Math.max(6, Math.min(W - w - 6, cx - w / 2));
    let y = Math.min(H - h - 7, Math.max(top + 2, roof - h + height * 0.14));
    // A compact rail or an earlier timer may occupy the rooftop. Stack in the
    // closest free lane, keeping the timer physically attached to this plot.
    const rail = s.nav38,
      log = s.log38;
    const avoid = [...markers];
    if (rail) avoid.push(rail);
    if (s.guideBox40) avoid.push(s.guideBox40);
    if (log) avoid.push({ ...log, w: log.width });
    const options = [y, ...avoid.flatMap((m) => [m.y + m.h + 3, m.y - h - 3])];
    y =
      options
        .filter(
          (a) =>
            a >= top &&
            a + h < H - 5 &&
            !avoid.some((m) => x + w + 2 > m.x && x < m.x + m.w + 2 && a + h + 2 > m.y && a < m.y + m.h + 2),
        )
        .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0] ?? y;
    markers.push({ k: job.k, x, y, w, h, end: job.end });
    const sec = Math.max(0, Math.ceil((job.end - now) / 1000)),
      two = (n) => String(n).padStart(2, '0');
    const clock = [two(Math.floor(sec / 3600)), two(Math.floor(sec / 60) % 60), two(sec % 60)].join(':');
    markers.at(-1).clock = clock;
    if (!s.m)
      u.hit(x, y, w, h, name + ' · työmaa', () => (wall ? s.open('walls') : s.open('house', job.k, p.plot)));
    u.plate(x, y, w, h);
    icon(c, 'time', x + 20, y + 20, 19, gold);
    txt(name + '  ·  T' + job.to, x + w / 2 + 12, y + 12, 12, light, 'center', w - 44);
    txt(clock, x + w / 2 + 12, y + 28, 16, gold, 'center', w - 44, true);
    u.bar(x + 9, y + 37, w - 18, (now - job.start) / Math.max(1, job.end - job.start));
  }
}