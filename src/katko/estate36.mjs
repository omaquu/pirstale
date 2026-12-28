import { buildList45 } from './buildList45.mjs';
import { building45 } from './building45.mjs';
import { plans } from './plant.mjs';
import { remaining, collectorCost } from './depot.mjs';
import {weekly46} from './weekly46.mjs';
import { items, lines } from './data.mjs';
import { docket, panelBounds } from './ledger36.mjs';
import { frame, bevel, resource, icon, rule } from './ornament36.mjs';
import { gold, mint, light, mute, surface } from './ink35.mjs';
import { houseArt36, townPlate40 } from './town35.mjs';
import { command, silk, walnut, now42, clock42 } from './fort42trim.mjs';
import { can, defense } from './idle.mjs';
import { free } from './recruit.mjs';
import { cards, leaders } from './combat.mjs';
import { stone as masonry } from './town39Stone.mjs';
const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'V ✦'];
// Only immutable illustrations are cached; prices, jobs and hit areas stay live.
const prints61=new Map();
function inspection61(race,key,level,w,h,inset){
  if(w<=10||h<=6+inset)return;
  const id=[race,key,level,w,h,inset].join(':');
  let print=prints61.get(id);
  if(!print){
    const scale=Math.min(2,768/Math.max(w,h));
    print=surface(Math.ceil(w*scale),Math.ceil(h*scale));
    const art=surface(print.width,print.height),ink=art.getContext('2d');
    ink.scale(print.width/w,print.height/h);
    if(!houseArt36(ink,race,key,level,5,2+inset,w-10,h-6-inset))return;
    const c=print.getContext('2d');
    c.shadowColor='#080509ad';c.shadowBlur=6*scale;c.shadowOffsetY=3*scale;
    c.drawImage(art,0,0);
    if(prints61.size>=12)prints61.delete(prints61.keys().next().value);
  }else prints61.delete(id);
  prints61.set(id,print);
  return print;
}
// Figure and background are independent so the production atlas remains authoritative.
function landscape(u, g, key, level, x, y, w, h, marked, inset = 0) {
  const { c, rect } = u;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const scenery = townPlate40(g.people);
  const gradient = c.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, '#677f95');
  gradient.addColorStop(1, '#464633');
  rect(x, y, w, h, gradient);
  if (scenery) {
    const ratio = Math.max(w / scenery.width, h / scenery.height),
      dx = Math.max(0, scenery.width - w / ratio) * 0.57;
    c.drawImage(scenery, dx, Math.max(0, scenery.height - h / ratio) * 0.27, w / ratio, h / ratio, x, y, w, h);
    rect(x, y, w, h, '#17121f38');
  }
  const ground = c.createLinearGradient(0, y + h * 0.68, 0, y + h);
  ground.addColorStop(0, '#2d221200');
  ground.addColorStop(0.85, '#2e231fe8');
  ground.addColorStop(1, '#1b1416');
  rect(x, y + h * 0.68, w, h * 0.32, ground);
  // Blur a tightly cropped print, not the entire high-resolution building atlas.
  const print=inspection61(g.people,key,level,w,h,inset);
  if(print)c.drawImage(print,x,y,w,h);
  c.restore();
  bevel(c, x, y, w, h, marked);
}
const symbols = {
  'Kerää erät': 'crate', 'Käynnistä': 'gear', 'Pysäytä': 'gear', 'Automaattikeruu': 'crate',
  'Valmista': 'forge', 'Kuormamestari': 'hero', 'Muurit': 'castle', 'Sankarit ja partiot': 'hero',
  'Värvää': 'sword', 'Kasarmi': 'cards', 'Puolustus': 'shield', 'Siirrä': 'compass',
  'Viimeistele työmaa': 'time',
};
// All miniature paintings use the same material, actor or keep as the action itself.
function actionArt(g, u, key, title) {
  switch (title) {
    case 'Värvää': return (x,y,d) => u.sprite('u24',x,y,d,d,true);
    case 'Kasarmi': return (x,y,d) => {
      const i = g.army[0];
      if (i != null) u.face(i,false,x + d * .14,y,d * .71,null);
      else icon(u.c,'cards',x + d / 2,y + d / 2,d * .8);
    };
    case 'Muurit': return (x,y,d) => masonry(u.c,'gate',x,y + d * .12,d,d * .76);
    case 'Sankarit ja partiot':
    case 'Kuormamestari': return (x,y,d) => {
      const id = title === 'Kuormamestari' ? g.mine : g.leader;
      if (id == null) icon(u.c,'hero',x + d / 2,y + d / 2,d * .8);
      else { u.sprite(leaders[id].id,x,y,d,d,true); bevel(u.c,x,y,d,d); }
    };
    case 'Puolustus': return (x,y,d) => masonry(u.c,'spire',x + d * .2,y,d * .6,d);
    case 'Kerää erät':
    case 'Valmista': return (x,y,d) => resource(u.c, title === 'Valmista' ? 'crystal' :
      Object.keys(g.bins[key].out)[0], x + d / 2, y + d / 2, d);
  }
}
function actionsFor(s, rows, d) {
  const actions = rows.filter(r => r.fn && !r.title.startsWith('Näytä') && !r.title.startsWith('Päivitä') &&
    !['Rakenna', 'Peru', 'Kouluta joukkoja', 'Kasarmi', 'Värvää'].includes(r.title));
  if (d.key === 'castle' && d.current) {
    const slots = s.g.strategy46?weekly46(s.g).lines.reduce((n,l)=>n+(l.rank?l.available:0),0):cards.reduce((a, _, i) => a + free(s.g, i), 0);
    actions.unshift({ title: 'Värvää', desc: `${slots} vapaana`, fn: () => s.open('train41'), on: true },
      { title: 'Kasarmi', desc: 'Joukot ja ryhmät', fn: () => s.open('cards') });
  }
  return actions;
}
function activity(s, u, d, x, y, w, h, now) {
  const { g } = s, { c, txt, bar } = u, { key, shipment: q } = d;
  if (!d.current) return;
  let symbol, caption, line, progress, color = light;
  if (q) {
    const output = g.bins[key]?.out, t = lines[key][1];
    symbol = 'crate';
    caption = q.label + '   ·   ' + (q.auto ? 'Autokeruu' : `${q.lots}/${q.slots} erää`);
    if (q.state === 'full' || q.state === 'short' || q.state === 'jam') color = '#ffb58d';
    if (q.state === 'shipping') progress = (g.phase[key] + ((g.strategy46?g.tick%60:0)+(g.partial + now - g.last) / 5000)/(g.strategy46?60:1)) / t;
    if (q.ready && output) line = Object.entries(output).map(([k,n]) => `${items[k]} × ${n}`).join('   ·   ');
    else line = plans[key][2];
  } else if (key === 'castle') {
    const j = g.drills[0];
    symbol = 'sword';
    caption = j ? `${cards[j.type].name}  ·  ${clock42(j.next - now)}` : g.strategy46?'Seuraava erä · '+remaining(weekly46(g).next-now):'Koulutusjono on tyhjä';
    if (j) progress = 1 - (j.next - now) / j.step;
    line = plans[key][2];
  } else {
    const def = defense(g);
    symbol = 'shield';
    caption = `${def.swarm ? 'Parvi' : 'Murtajat'}  ·  Torjunta ${def.power} / uhka ${def.threat}`;
    line = g.beacon ? 'Merkkituli palaa' : 'Merkkituli on sammutettu';
  }
  u.rect(x, y, w, h, '#150f1ccb');
  const product = q && (Object.keys(g.bins[key]?.out || {})[0] || Object.keys(lines[key][3])[0]);
  if (product) resource(c, product, x + 21, y + h / 2, Math.min(34, h));
  else icon(c, symbol, x + 21, y + h / 2, Math.min(24, h - 4));
  txt(caption, x + 42, y + h * (h > 40 ? .32 : .45), w > 330 ? 15 : 13, color, 'left', w - 48, true);
  if (h > 40) txt(line, x + 42, y + h * .7, 12, mute, 'left', w - 48);
  if (progress != null) bar(x, y + h - 5, w, progress);
}
function price(s, u, next, x, y, w, h, confirm) {
  const { c, txt } = u, cost = Object.entries(next.cost), step = (w - 91) / Math.max(1, cost.length);
  const missing = cost.filter(([k,v]) => s.g.stock[k] < v).map(([k,v]) => items[k] + ' ' + (v - s.g.stock[k]));
  u.rect(x, y, w, h, '#100b15bd');
  if (!cost.length) txt('Maksuton', x + 10, y + h * .32, 14, mint);
  cost.forEach(([key, n], i) => {
    const px = x + step * i;
    resource(c, key, px + 17, y + h * .32, Math.min(29, h * .58));
    txt(n, px + 32, y + h * .32, 15, s.g.stock[key] < n ? '#ff947e' : light, 'left', step - 33);
  });
  icon(c, 'time', x + w - 80, y + h * .32, 18);
  txt(remaining(next.ms), x + w - 7, y + h * .32, 13, gold, 'right', 62);
  const hint = missing.length ? 'Puuttuu: ' + missing.join(' · ') : next.reason ||
    (confirm ? 'Veloitus vasta vahvistettaessa' : 'Päivitä aloittaa työn ja veloittaa hinnan');
  txt(hint, x + w / 2, y + h * .76, 12, next.reason ? '#ffb4a0' : mute, 'center', w - 10);
}
export function estate(s, u, rows) {
  const { g, m } = s, { W, H, c, txt, hit } = u, { tab, key } = m;
  const point = s.plots.find(o => o.plot === m.plot) || { x: W / 2, y: H / 2 };
  if (tab === 'build') return buildList45(s,u,rows,landscape,point);
  const bounds = panelBounds(W, H, point), confirm = tab === 'confirm';
  const d = docket(g, key, m.plot), job = d?.site;
  const w = bounds.portrait ? bounds.w : Math.min(W - 16, 466, Math.max(298, W / 2 - 14), Math.max(324, W * .35));
  const x = bounds.portrait ? bounds.x : point.x > W / 2 ? 8 : W - w - 8;
  // On a short portrait screen, prefer the larger side of the door.
  const bottom = point.y <= H / 2;
  let h = bounds.portrait ? Math.min(H - 16, 460, Math.floor(Math.max(point.y, H - point.y)) - 16) : Math.min(H - 16, 728);
  const y = bounds.portrait ? (bottom ? H - h - 8 : 8) : Math.floor((H - h) / 2);
  const left = x + 11, tw = w - 22, mid = x + w / 2, now = now42(s);
  s.areas.length = 0;
  hit(0, 0, W, H, 'Sulje', s.close); hit(x, y, w, h, '', () => {});
  frame(u, x, y, w, h);
  walnut(u, x + 5, y + 5, w - 10, h - 10, '#150b1859');
  silk(u, x + 6, y + 6, w - 12, 48, 2);
  icon(c, key === 'castle' ? 'castle' : d.shipment ? 'forge' : 'shield', x + 30, y + 30, 25);
  txt(d.name, x + 49, y + 30, 21, gold, 'left', w - (s.stack.length ? 154 : 109), true);
  if (s.stack.length) command(s, u, x + w - 99, y + 8, 44, 44, '‹', s.back, { size: 23 });
  command(s, u, x + w - 52, y + 8, 44, 44, '×', s.close, { size: 21 });
  const { current, next } = d, actions = confirm ? [] : actionsFor(s, rows, d);
  const actionH = h >= 580 ? 59 : 48, statusH = !current || confirm || h < 352 ? 0 : h >= 500 ? 56 : 33;
  const upgradeH = job ? 43 : next ? (h >= 500 ? 110 : 98) : 27;
  let available = h - 68 - statusH - upgradeH;
  const rowsMax = Math.max(1, Math.floor((available - 89) / actionH));
  const rowCount = Math.min(rowsMax, Math.ceil(actions.length / 2));
  const paged = actions.length > rowCount * 2, perPage = Math.max(1, rowCount * 2);
  s.pages = Math.max(1, Math.ceil(actions.length / perPage));
  m.page = Math.min(s.pages - 1, m.page);
  const tiny = paged && h < 395;
  available -= rowCount * actionH + (paged && !tiny ? 48 : 0);
  const paired = current && next && !job && !bounds.portrait && available >= 115;
  const toggle = current && next && !job && !paired;
  const selected = confirm ? !!m.before : !m.next;
  let top = y + 58;
  if (confirm && !current && available > 115) {
    const info=building45(g,key,m.plot);
    txt(info.benefit,mid,top+14,14,light,'center',tw-10);
    top+=30; available-=30;
  }
  function tier(level, currentView, a, width, b, height) {
    const label = currentView ? 'Nyt' : current ? 'Kehitys' : 'Rakennussuunnitelma';
    const marked = !paired || currentView === selected;
    const caption = `${label}  ·  ${numerals[level.level]}`;
    const effect = level.effect + (level.capacity && width > 200 ? `  ·  ${level.capacity} erää` : '');
    const bh = Math.max(20, height - 27);
    landscape(u, g, key, level.level, a, b, width, bh, marked, height >= 144 ? 25 : 0);
    if (height >= 144) {
      u.rect(a + 4, b + 4, width - 8, 22, '#100b17d4');
      txt(caption, a + width / 2, b + 15, 14, marked ? gold : light, 'center', width - 14, true);
    }
    u.rect(a, b + bh, width, 23, '#170e1acf');
    txt((height < 144 ? numerals[level.level] + ' · ' : '') + effect, a + width / 2, b + bh + 12,
      width > 240 ? 14 : 12, marked ? gold : light, 'center', width - 9);
    if (toggle || paired) hit(a, b, width, height - 4,
      (paired ? currentView : !currentView) ? 'Näytä nykyinen' : 'Näytä päivitys', () => {
        const before = paired ? currentView : !currentView;
        if (confirm) m.before = before; else m.next = !before;
      });
  }
  if (job && !current) {
    icon(c, 'mine', mid, top + available * .37, Math.min(65, available * .45));
    txt('Perustustyöt', mid, top + available * .72, 18, gold, 'center', tw, true);
  } else if (paired) {
    const half = (tw - 4) / 2;
    tier(current, true, left, half, top, available);
    tier(next, false, mid + 2, half, top, available);
  } else {
    const before = !!current && (job || !next || selected);
    tier(before ? current : next, !!before, left, tw, top, available);
    if (toggle) u.rect(left + tw * .7, top + 5, tw * .29 - 2, 20, '#100b17bf');
    if (toggle) txt(before ? 'Kehitys ›' : '‹ Nykyinen', left + tw - 9, top + 15, 12, light, 'right', tw * .27);
  }
  top += available;
  if (statusH) { activity(s, u, d, left, top, tw, statusH - 4, now); top += statusH; }
  if (job) {
    txt(`Työmaa  ·  ${numerals[job.to]}  ·  ${clock42(job.end - now)}`, mid, top + 14, 16, gold, 'center', tw, true);
    u.bar(left, top + 29, tw, (now - job.start) / (job.end - job.start));
  } else if (next) {
    const main = rows.find(r => r.title.startsWith('Päivitä') || r.title === 'Rakenna');
    const name = confirm ? (current ? 'Päivitä' : 'Rakenna') : 'Päivitä  →  T' + next.level;
    price(s, u, next, left, top, tw, upgradeH - 52, confirm);
    command(s, u, left, top + upgradeH - 48, confirm ? tw * .61 : tw, 44, name,
      next.reason ? null : main?.fn, { active: true, symbol: 'mine', size: 16 });
    if (confirm) command(s, u, left + tw * .61 + 4, top + upgradeH - 48, tw * .39 - 4, 44, 'Peru', s.close);
  } else {
    rule(c, left, top + 1, tw);
    txt('Ylin taso', mid, top + 14, 15, gold, 'center', tw, true);
  }
  top += upgradeH;
  const group = actions.slice(m.page * perPage, (m.page + 1) * perPage);
  group.forEach(({ title, desc, fn, on }, j) => {
    const col = j % 2, rowWidth = tiny ? tw - 50 : tw;
    const bw = j === group.length - 1 && !col ? rowWidth : (rowWidth - 4) / 2;
    const px = left + col * (bw + 4), py = top + Math.floor(j / 2) * actionH;
    const autoCost=collectorCost(g), auto = title === 'Automaattikeruu', enabled = !auto || can(g, autoCost);
    const hint = auto && !enabled ? 'Puuttuu: ' + Object.entries(autoCost).filter(([k,n]) => g.stock[k] < n)
      .map(([k,n]) => `${items[k]} ${n - g.stock[k]}`).join(' · ') : desc;
    const note = auto || actionH > 48 && ['Värvää', 'Kasarmi', 'Kerää erät', 'Muurit', 'Puolustus', 'Valmista'].includes(title) ? hint : '';
    command(s, u, px, py, bw, actionH - 4, title, enabled ? fn : null,
      { active: on, symbol: symbols[title], illustration: bw >= 155 ? actionArt(g, u, key, title) : null, size: bw > 174 ? 15 : 13, note });
    if (hint && !note && s.mx >= px && s.mx < px + bw && s.my > py && s.my < py + actionH - 4) s.menuHint = hint;
  });
  if (tiny) {
    command(s, u, left + tw - 46, top, 46, 44, 'Lisää ›', () => { m.page = (m.page + 1) % s.pages; },
      { label: '›', note: `${m.page + 1}/${s.pages}`, size: 20 });
  } else if (paged) {
    const py = y + h - 55;
    command(s, u, left, py, 88, 44, '‹ Edellinen', m.page ? () => m.page-- : null, { size: 13 });
    txt(`${m.page + 1} / ${s.pages}`, mid, py + 22, 14, gold, 'center');
    command(s, u, left + tw - 88, py, 88, 44, 'Lisää ›', m.page + 1 < s.pages ? () => m.page++ : null, { size: 13 });
  }
}