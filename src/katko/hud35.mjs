import {panel53,dialog53} from './layout53.mjs';
import {routeRail52} from './routeRail52.mjs';
import {phase47} from './daily47.mjs';
import {trainingHud44} from './trainingHud44.mjs';
import { twilight41 } from './lighting41.mjs';
import { warmPeople41 } from './people41.mjs';
import { signpost40 } from './guide40.mjs';
import { surface } from './ink35.mjs';
import { plotCount40 } from './plant.mjs';
import { challenge39 } from './challenge39.mjs';
import { siteLabel39 } from './fort39.mjs';
import { gold, mint, mute, light } from './ink35.mjs';
import { keepName45, plans, lvl, activeSite } from './plant.mjs';
import { lots } from './depot.mjs';
import { byPlot, inspect } from './menus35.mjs';
import { budget, trail } from './travel35.mjs';
import { names } from './front33.mjs';
import { devPanel } from './dev37.mjs';
import { waypoint, attackable, inReach } from './intent35.mjs';
import { coords } from './land.mjs';
import { biome } from './expedition.mjs';
import { paintTown, townLayout } from './town35.mjs';
import { imageRect, townArt } from './town35layout.mjs';
import { sidebar, sidebarWidth } from './sidebar36.mjs';
import { icon, resource, strip, bevel } from './ornament36.mjs';
import { shipment } from './ledger36.mjs';
import { logFrame, crown, navigation, journal, siteTimers } from './chrome38.mjs';
// Keep world pixels independent of the tray and translate alpha tests with the crop.
export function town(s, u, t, tray, walkers) {
  const { g, m } = s,
    { W, c, plate, txt, hit, button, rect } = u;
  // The clock and navigation float over the sky. The resource rail is part of the table.
  const top = g.realm42 ? 0 : u.H < 510 ? 48 : W < 680 ? 57 : 78;
  const h = Math.max(1, Math.floor(u.H - tray - top)),
    H = top + h;
  const width = Math.max(W, Math.round(h * 1.94)),
    span = width - W;
  s.city40 = { top, width, h, span, tray };
  if (m?.plot != null && span > 0) {
    const origin = townLayout(width, h, g, null, 0).find((a) => a.plot === m.plot);
    if (origin) s.pan = Math.max(-1, Math.min(1, (2 * (origin.x - width / 2)) / span));
  }
  const scroll = Math.round(((s.pan + 1) * span) / 2);
  const layer = (s.townSurface ??= surface(width, h));
  if (layer.width !== width || layer.height !== h) {
    layer.width = width;
    layer.height = h;
  }
  // Keep the layer and its hit geometry together. Hover and card drag can
  // update every display frame without re-rendering the entire background.
  const saved=s.townFrame44, period=m || s.reserveOpen43 ? 0.125 : 0.031;
  const reuse=saved && saved.g===g && saved.width===width && saved.h===h && saved.pan===s.pan &&
    saved.reduce===s.reduce && saved.tab===m?.tab && !s.dev && t>=saved.at && t-saved.at<period;
  let boxes;
  if(reuse)boxes=saved.boxes;
  else {
    const ctx = layer.getContext('2d');
    warmPeople41(width,h);
    boxes = paintTown(ctx, g, s.reduce ? 0 : t, null, s.pan, s.sun41);
    if (walkers) walkers(ctx, boxes, g, s.reduce ? 0 : t);
    twilight41(ctx, boxes, g, s.reduce ? 0 : t, s.sun41);
    s.workers41=boxes.workers41?.length;
    s.townFrame44={g,width,h,pan:s.pan,reduce:s.reduce,tab:m?.tab,at:t,boxes};
  }
  rect(0, 0, W, u.H, '#100d15');
  c.drawImage(layer, scroll, 0, W, h, 0, top, W, h);
  s.plots = boxes
    .filter((o) => o.plot < plotCount40(g))
    .map((o) => {
      const box = { ...o, x: o.x - scroll, y: o.y + top };
      if (o.contains) Object.defineProperty(box, 'contains', { value: (x, y) => o.contains(x + scroll, y - top) });
      return box;
    });
  if (boxes.market40 && !m) {
    const { x, y, w, h } = boxes.market40;
    hit(x - scroll, y + top, w, h, 'Tori', () => s.open('market'));
    if (s.mx >= x - scroll && s.mx < x - scroll + w && s.my >= y + top && s.my < y + top + h)
      s.tip = 'Tori  ·  Osta ja myy';
  }
  for (const a of [...s.plots].sort((a, b) => a.y - b.y || a.plot - b.plot)) {
    const { x, y, w, h, plot: p } = a,
      k = byPlot(g, p);
    if (k) {
      const stage = Math.min(5, lvl(g, k) || 1);
      const title = k==='castle' ? keepName45(stage) : plans[k][0];
      const [left, top] = imageRect(a, (townArt[g.people] || townArt.iron)[k][stage - 1]);
      if (a.contains) hit(left, top, w, h, title, () => inspect(s, p), a.contains);
      else hit(x - 36, y - 58, 72, 65, title, () => inspect(s, p));
      if (m?.plot === p) {
        c.save();
        c.shadowColor = '#502913';
        c.shadowBlur = 9;
        const Y = Math.min(H - 21, y + 12);
        c.beginPath();
        c.moveTo(x - 11, Y + 13);
        c.lineTo(x, Y + 2);
        c.lineTo(x + 11, Y + 13);
        c.lineWidth = 3;
        c.strokeStyle = '#ffdb88';
        c.stroke();
        c.restore();
      }
      if (lvl(g, k) > 5) txt('✦', x, y - h * 0.85, 20, gold, 'center');
      if (
        (!a.contains || a.contains(s.mx, s.my)) &&
        s.mx >= x - w * 0.4 &&
        s.mx <= x + w * 0.4 &&
        s.my > y - h * 0.75 &&
        s.my < y + 6 &&
        !m
      ) {
        s.tip = title + '  ·  T' + lvl(g, k);
      }
    } else if (x >= -25 && x < W + 25) {
      if (m?.tab === 'move') button(x - 19, y - 27, 38, 38, String(p + 1), null);
      else if (!m) {
        const selected = s.mx >= x - 27 && s.mx <= x + 27 && Math.abs(s.my - y) < 27;
        const Y = Math.min(H - 32, y - 9);
        c.save();
        c.translate(x, Y);
        c.rotate(Math.PI / 4);
        c.shadowBlur = 6;
        c.shadowColor = '#070413';
        rect(-19, -19, 38, 38, selected ? '#694830' : '#21191ee0');
        bevel(c, -20, -20, 40, 40);
        c.restore();
        txt('＋', x, Y, 29, gold, 'center');
        hit(x - 28, Y - 28, 56, 56, 'Tontti ' + (p + 1), () => inspect(s, p));
        if (selected) s.tip = 'Tontti ' + (p + 1) + ' · Rakenna';
      }
    }
  }
  const markers = [];
  for (const { x, y, plot: p } of s.plots) {
    const k = byPlot(g, p);
    if (!k || m || !lots(g, k) || x < 0 || x > W) continue;
    const q = shipment(g, k),
      w = W < 600 ? 82 : 96,
      X = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, x));
    let Y = Math.min(H - 27, y + 4);
    while (Y > top + 80 && markers.some((o) => Math.abs(X - o.X) < w + 2 && Math.abs(Y - o.Y) < 47)) Y -= 48;
    markers.push({ X, Y });
    plate(X - w / 2, Y - 21, w, 42, q.state === 'full' ? 1 : 0);
    resource(c, Object.keys(g.bins[k].out)[0], X - w / 2 + 18, Y, 27);
    txt(`${q.lots}/${q.slots}`, X + 13, Y, 16, q.state === 'full' ? gold : light, 'center', w - 38, true);
    u.bar(X - w / 2 + 7, Y + 14, w - 14, q.lots / q.slots, gold);
    hit(X - w / 2, Y - 23, w, 46, `↓ ${q.lots}/${q.slots} · ${plans[k][0]}`, () => s.send('collect', k));
    if (Math.abs(s.mx - X) < w / 2 && Math.abs(s.my - Y) < 23)
      s.tip = `${plans[k][0]} · Kerää ${q.lots}/${q.slots} erää`;
  }
  if (span > 0 && !m) {
    for (const k of [-1, 1])
      button(
        k < 0 ? 6 : W - 45 - (g.strategy46&&W>=735?168:0),
        top + h * 0.48,
        39,
        47,
        k < 0 ? '‹' : '›',
        () => (s.pan = Math.max(-1, Math.min(1, s.pan + k * 0.5))),
        false,
        22,
      );
  }
}

function commandBar(s, u, W, edge) {
  const { H, c, txt, plate, hit } = u,
    { map, open, g, send } = s;
  const go = (k) => () => open(k);
  const commands = [
    g.strategy46 ? ['time', 'Päivän matkat', go('day47')] : ['time', 'Lepää · 1 eväs', g.ap < budget(g) && g.stock.food ? () => send('rest') : null],
    ['log', 'Valat', go('oath')],
    ['gear', 'Näkymä', go('settings')],
    ...(s.demo ? [['gear', 'Dev', () => (s.dev = !s.dev)]] : []),
  ];
  const compact = W < 600,
    width = Math.min(W - 12, W - edge - 7, commands.length * (map ? 124 : 118)),
    height = compact ? 58 : 48,
    left = Math.max(edge, (W - width) / 2),
    top = H - height - 10;
  logFrame(u, left, top, width, height);
  hit(left, top, width, height, '', () => {});
  const unit = (width - 10) / commands.length;
  commands.forEach(([symbol, title, fn], i) => {
    const x = left + 5 + i * unit,
      hover = s.mx > x && s.mx < x + unit && s.my > top && s.my < top + height;
    if ((hover && fn) || (!map && !i)) plate(x, top + 4, unit - 1, height - 8, hover ? 2 : 1);
    icon(c, symbol, x + (compact ? unit / 2 : 20), top + (compact ? 18 : height / 2), 19, fn ? gold : '#9f947c');
    txt(
      title,
      x + unit / 2 + (compact ? 0 : 12),
      top + (compact ? 41 : height / 2),
      compact ? 12 : 14,
      fn ? light : mute,
      'center',
      unit - (compact ? 7 : 38),
      !compact,
    );
    hit(x, top, unit, height, title, fn);
  });
}
export function hud(s, u) {
  const { H, plate, button, txt } = u,
    { map, g, send } = s,
    side = map ? sidebarWidth(u.W, H) : 0,
    W = u.W - side;
  s.timers38 = [];
  s.log38 = s.nav38 = s.attack38 = null;
  s.guideBox40 = null;
  const top = map ? strip(s, u, W, (...p) => logFrame(u, ...p)) : crown(s, u, W);
  if (map && H > 525 && W >= (g.strategy46?735:590)) {
    const x = g.strategy46 ? 514 : W >= 1090 ? 15 : W >= 800 ? W - 183 : 9,
      Y = g.strategy46 ? 22 : W >= 800 && W < 1090 ? top - 46 : top;
    panel53(s,u,'weather','Sää',{x,y:Y,w:172,h:29},()=>{
      plate(x, Y, 172, 29);
      txt(
        `${names[s.cv.stats?.weather] || 'Retkikartta'}   ·   ${g.ap} / ${budget(g)} LP`,
        x + 86,
        Y + 15,
        13,
        gold,
        'center',
        157,
        true,
      );
    });
  }
  if (!map) {
    const city = { ...u, H: s.city40.top + s.city40.h };
    if (!s.m) {
      if(g.strategy46)routeRail52(s,u,W,top);else navigation(s, u, W, top);
      signpost40(s, u, top);
      if (s.cityLog40) {
        const was = s.fold38,
          expanded = s.expand38;
        s.fold38 = false;
        s.expand38 = true;
        journal(s, city, W);
        s.cityLog40 = !s.fold38;
        s.fold38 = was;
        s.expand38 = expanded;
      } else if (s.fold40 || H < 360) {
        if(W>780)button(W/2-48,top+3,96,32,'Retkiloki',()=>{s.cityLog40=true});
      }
    }
    siteTimers(s, city, top);
    trainingHud44(s,city);
    return;
  }
  let edge = 0;
  if (!s.m) {
    edge = journal(s, u, W);
    if(!g.strategy46)commandBar(s, u, W, edge);
  }
  if (s.demo && s.dev && !s.m && !s.sideOpen) devPanel(s, u, W);
  if (phase47(g)==='open' && !s.walk && !s.m && !s.sideOpen && !s.dev && !s.launch40) {
    const id = s.target || g.at,
      q = cachedWaypoint(g, id),
      here = id === g.at,
      k = q.p?.kind,
      ours = g.owners?.[id] === 'player' || (!g.owners?.[id] && (g.cleared.includes(id) || g.mines.includes(id))),
      war = attackable(g, id) && inReach(g, id),
      nearby = inReach(g, id),
      pickup = nearby && ['well', 'chest', 'wreck'].includes(k),
      shrine = nearby && k === 'shrine' && !g.shrines.includes(id) && !g.boon;
    if ((war || (g.realm40 && q.march)) && s.target) {
      const title = ['fort', 'ore', 'shards', 'cave', 'castle'].includes(k) ? 'Valloita' : 'Hyökkää';
      s.attack38 = { id, title, march: !nearby, price: q.price };
    } else if (!here || shrine) {
      const [x, y] = coords(id),
        l = Math.min(432, W - edge - 10),
        a = Math.max(edge, (W - l) / 2),
        b = H - 138;
      panel53(s,u,'target','Matka',{x:a,y:b,w:l,h:62},()=>{
        logFrame(u, a, b, l, 62);
        u.hit(a, b, l, 62, '', () => {});
        txt(
          q.title + (siteLabel39(g, q.p) ? '  ·  ' + siteLabel39(g, q.p) : ''),
          a + 13,
          b + 18,
          16,
          gold,
          'left',
          l - 142,
          true,
        );
        txt(
          q.price == null
            ? 'Sotahumu · hinta ei tiedossa'
            : `${biome(x, y, g.seed).name} · ${q.price} LP${q.extra ? ` (sää +${q.extra})` : ``}${q.estimate?.days ? ' · +' + q.estimate.days + ' pv' : ''}${ours ? ' · Oma' : ''}`,
          a + 13,
          b + 42,
          13,
          mute,
          'left',
          l - 149,
        );
        if (shrine) {
          button(a + l - 138, b + 9, 65, 41, 'Suoja', () => send('bless', 'armor'));
          button(a + l - 71, b + 9, 65, 41, 'Voima', () => send('bless', 'focus'));
        } else {
          const to = q.reachable;
          button(
            a + l - 132,
            b + 10,
            122,
            42,
            pickup
              ? 'Kerää'
              : nearby && ours && ['castle', 'fort'].includes(k)
                ? 'Kaupunki'
                : nearby
                  ? 'Perillä'
                  : id !== to
                    ? 'Etene'
                    : 'Ratsasta',
            pickup
              ? () => s.ride(id)
              : nearby
                ? ours && ['castle', 'fort'].includes(k)
                  ? s.swap
                  : null
                : to && g.ap
                  ? () => s.ride(id)
                  : null,
            true,
          );
        }
      });
    }
  }
  if(g.strategy46 && !s.m && !s.dev && !s.walk && !s.attack38 && !(s.target&&s.target!==g.at&&H<590))routeRail52(s,u,W,top);
  sidebar(s, u);
}
// Compute path prices only on selection or a new committed snapshot, never per HUD tick.
let prev;
function cachedWaypoint(g, id) {
  if (prev?.game !== g || prev.id !== id) {
    const value = waypoint(g, id);
    value.reachable =
      value.price != null && value.price > g.ap ? trail(g, g.at, id).findLast((p) => p.n <= g.ap)?.id : id;
    if (g.realm40 && attackable(g, id) && !inReach(g, id)) {
      const last = trail(g, g.at, id).at(-1);
      value.march = !!last && last.n <= g.ap;
      if (!value.march && last && last.n > g.ap)
        value.reachable = trail(g, g.at, id).findLast((p) => p.n <= g.ap)?.id;
    }
    prev = { game: g, id, value };
  }
  return prev.value;
}
// Last HUD pass: even a card tooltip must not cover an available attack.
export function attackButton(s, u) {
  const op = s.attack38;
  if (!op || !s.map || s.model || s.m || s.walk || s.g.battle || s.g.lost || s.dev || s.target !== op.id) return;
  s.areas.length=0;
  dialog53(s,u,v=>attackDialog53(s,v,op),'attack');
}
function attackDialog53(s,u,op){
  if (!challenge39(s, u, op)) return;
  const { x, y, w, h, title, id } = op,
    { c } = u;
  const hover = s.mx >= x && s.mx < x + w && s.my >= y && s.my < y + h;
  c.save();
  c.shadowColor = '#ffae3d';
  c.shadowBlur = hover ? 18 : 8;
  const fill = c.createLinearGradient(0, y, 0, y + h);
  ['#fff0af', hover ? '#ffdc62' : '#efb94c', '#cd7629'].forEach((col, i) => fill.addColorStop(i * 0.5, col));
  c.beginPath();
  c.roundRect(x, y, w, h, 7);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = '#ffebae';
  c.lineWidth = 2;
  c.stroke();
  c.shadowBlur = 0;
  c.beginPath();
  c.roundRect(x + 3, y + 3, w - 6, h - 6, 5);
  c.strokeStyle = '#744220';
  c.lineWidth = 1;
  c.stroke();
  icon(c, 'sword', x + 21, y + h / 2, 20, '#492516');
  c.fillStyle = '#321604';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 17px Georgia';
  c.fillText(title, x + w / 2 + 12, y + h / 2, w - 43);
  c.restore();
  u.hit(x, y, w, h, title, () => s.send(op.march ? 'assault' : 'fight', id));
}