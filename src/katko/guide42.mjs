import {resourceInfo46} from './building45.mjs';
import { items, prices } from './data.mjs';
import { plotCount40, prefer40 } from './plant.mjs';
import { houseArt36 } from './town35.mjs';
import { now42 } from './fort42trim.mjs';
import { chaptersFor, rewardText40 } from './chronicle40.mjs';
import { lesson42, resourceInfo42 } from './guide42data.mjs';
import { questBook44 } from './quest44book.mjs';
import { logFrame } from './chrome38.mjs';
import { icon, resource, rule } from './ornament36.mjs';
import { gold, mint, light, mute, image } from './ink35.mjs';

const keys = Object.keys(items);
function wrap(c, text, width, size) {
  c.font = `600 ${size}px Segoe UI,sans-serif`;
  const lines = [];
  for (const word of text.split(' ')) {
    const line = lines.at(-1) + ' ' + word;
    if (!lines.length || c.measureText(line).width > width) lines.push(word);
    else lines[lines.length - 1] = line;
  }
  return lines;
}

// Both entry points use the same in-canvas frame. The map passes its usable width,
// excluding the minimap rail. Keep all hits inside it, including on portrait phones.
function frame(s, u, goods, selected) {
  const { W, H, c, txt, button, hit } = u;
  const short = H < 450,
    thin = W < 440;
  const w = Math.min(672, W - 12),
    h = Math.min(H - 12, thin || s.g.chronicle.path === 43 ? 620 : 550);
  const x = (W - w) / 2,
    y = (H - h) / 2,
    pad = thin ? 10 : 18;
  const l = x + pad,
    width = w - 2 * pad,
    mid = W / 2,
    bh = short ? 32 : 40;
  const tab = (width - bh - 10) / 2,
    foot = y + h - bh - (short ? 8 : 13);
  s.pages = 1;
  hit(0, 0, W, H, 'Sulje', s.close);
  u.rect(0, 0, W, H, '#0c06168a');
  logFrame(u, x, y, w, h);
  hit(x, y, w, h, '', () => {});
  const top = y + (short ? 7 : 12);
  const prev = s.stack?.at(-1);
  button(
    l,
    top,
    tab,
    bh,
    'Tehtävät',
    () => {
      if (!goods) s.m.key = null;
      else if (prev?.tab === 'guide40') s.back();
      else s.open('guide40');
    },
    !goods,
  );
  button(
    l + tab + 5,
    top,
    tab,
    bh,
    'Resurssit',
    () => {
      if (goods) return;
      if (prev?.tab === 'resources42' || prev?.tab === 'goods40') s.back();
      else s.open('resources42', keys[0]);
    },
    goods,
  );
  button(l + width - bh, top, bh, bh, '×', s.close, false, 20);
  const chapters = chaptersFor(s.g);
  const count = goods ? keys.length : chapters.length;
  const cols = width / count < 29 && H >= 450 ? Math.ceil(count / 2) : count;
  const dy = short ? 32 : goods && width >= 536 ? 62 : 43;
  const first = top + bh + (short ? 3 : 8);
  for (let j = 0; j < count; j++) {
    const row = Math.floor(j / cols),
      stride = width / Math.min(cols, count - row * cols);
    const X = l + (j % cols) * stride,
      Y = first + row * dy,
      cx = X + stride / 2;
    const on = j === selected;
    const hover = s.mx >= X && s.mx < X + stride && s.my >= Y && s.my < Y + dy;
    if (on || hover) u.plate(X + 1, Y + 1, stride - 2, dy - 2, on ? 1 : 2);
    if (goods) {
      resource(c, keys[j], cx, Y + (dy === 62 ? 21 : dy / 2), Math.min(stride - 5, dy - 4, 38));
      if (dy === 62) txt(items[keys[j]], cx, Y + 48, 12, on ? gold : light, 'center', stride - 8);
    } else {
      const current = j === s.g.chronicle.next,
        before = j < s.g.chronicle.next;
      txt(
        before ? '✓' : j + 1,
        cx,
        Y + dy / 2,
        short ? 14 : 16,
        before ? mint : current || on ? gold : mute,
        'center',
        stride - 6,
        true,
      );
      if (current) u.rect(X + 7, Y + dy - 5, stride - 14, 2, gold);
    }
    hit(X, Y, stride, dy, goods ? items[keys[j]] : chapters[j].name, () => {
      s.m.key = goods ? keys[j] : j;
      if (goods) s.m.tab = 'resources42';
    });
  }
  const start = first + dy * Math.ceil(count / cols) + (short ? 3 : 8);
  rule(c, l, start, width);
  return { l, mid, width, start, foot, bh, short, thin };
}

function visit(s, page, target) {
  s.close();
  const map = page === 'map' || page === 'places';
  if (map !== s.map) s.swap();
  if (page === 'map') {
    if (target) s.select(target.id);
  } else if (page === 'build') {
    // A map-first session may not have laid out the town plots yet.
    if (s.plots?.length) return s.build40();
    const used = Object.values(s.g.plots);
    for (let i = 0; i < plotCount40(s.g); i++) if (!used.includes(i)) return s.open('build', undefined, i);
    s.open('production');
  } else if (page === 'house') {
    const plots = s.g.plots;
    if (Object.hasOwn(plots,target)) return s.open('house',target,plots[target]);
    // Enter the real preview, including its normal cancel and price checks.
    const taken = Object.values(plots);
    const slot = [prefer40[target], ...Array.from({length:plotCount40(s.g)},(_,i)=>i)]
      .find(i=>!taken.includes(i));
    if (slot != null) return s.open('confirm',target,slot);
    s.open('production');
  } else if (page === 'army' || page === 'drawer43') {
    s.cityLog40=false;
    s.fold40=false;
    s.exchange40=null;
    s.reserveOpen43=page==='drawer43';
    s.reserve40=0;
  }
  else s.open(page, target);
}

// Each input links to its own sources. Nothing here issues a production command.
function formula(s, u, recipe, l, y, w, h) {
  const { c, txt } = u;
  const inputs = Object.entries(recipe.inputs),
    parts = inputs.concat(Object.entries(recipe.outputs));
  const compact = h < 102,
    step = Math.min(151, (w - 8) / parts.length),
    mid = l + w / 2;
  const d = Math.min(step * 0.72, compact ? h - 39 : h - 53, 60);
  const cy = y + (compact ? 21 : 29) + (h - (compact ? 39 : 53)) / 2;
  u.plate(l, y, w, h, 3);
  txt(recipe.title, mid, y + (compact ? 13 : 17), compact ? 12 : 15, gold, 'center', w - 18, true);
  parts.forEach(([key, n], i) => {
    const cx = mid + (i - (parts.length - 1) / 2) * step,
      output = i >= inputs.length;
    if (i) txt(output ? '→' : '+', cx - step / 2, cy, Math.min(22, step * 0.3), gold, 'center');
    if (key === 'shield') icon(c, key, cx, cy, d * 0.8);
    else {
      resource(c, key, cx, cy, d);
      u.hit(cx - step / 2, y + 19, step, h - 20, 'Tietoa · ' + items[key], () => {
        s.m.tab = 'resources42';
        s.m.key = key;
      });
    }
    txt(
      key === 'shield' ? 'Suojavala' : step < 70 ? `×${n}` : `${n} × ${items[key]}`,
      cx,
      y + h - (compact ? 11 : 16),
      compact || step < 81 ? 12 : 14,
      output ? mint : light,
      'center',
      step - 4,
    );
  });
}

export function resources42(s, u) {
  const { g, m } = s,
    { txt, c, button } = u;
  const key = Object.hasOwn(items, m.key)
    ? m.key
    : Number.isInteger(m.key)
      ? (keys[m.key] ?? keys[0])
      : keys[0];
  const { source, use, recipe, market, map } = resourceInfo46(g,key,resourceInfo42(key));
  const { l, mid, width, start, foot, bh, short, thin } = frame(s, u, true, keys.indexOf(key));
  const room = foot - start,
    head = Math.min(76, room * 0.22);
  const tall = room > 290,
    size = tall ? 15 : 13;
  txt(
    `${items[key]}   ×${g.stock[key]}`,
    mid,
    start + head * 0.36,
    tall ? 27 : 19,
    gold,
    'center',
    width,
    true,
  );
  txt(market, mid, start + head * 0.78, tall ? 14 : 12, mute, 'center', width);
  const body = room - head - (short ? 5 : 12),
    fh = Math.min(148, body * (thin ? 0.39 : 0.48));
  const lines = [source, use].map((text) => wrap(c, text, width - (thin ? 4 : 103), size));
  const row = (body - fh) / 2;
  for (let j = 0; j < 2; j++) {
    const top = start + head + j * (row + fh),
      label = j ? 'Käyttö' : 'Saat';
    const leading = Math.min(size + 5, (row - 4) / (lines[j].length + Number(thin)));
    const cy = top + row / 2;
    if (!thin) icon(c, j ? 'forge' : 'crate', l + 16, cy, 20);
    txt(
      label,
      thin ? mid : l + 33,
      thin ? cy - (leading * lines[j].length) / 2 : cy,
      size,
      gold,
      thin ? 'center' : 'left',
      63,
      true,
    );
    lines[j].forEach((line, i) =>
      txt(
        line,
        thin ? mid : l + 94,
        cy + leading * (i - (lines[j].length - 1 - Number(thin)) / 2),
        Math.min(size, leading),
        light,
        thin ? 'center' : 'left',
        width - (thin ? 0 : 99),
      ),
    );
  }
  formula(s, u, recipe, l, start + head + row, width, fh);
  const trade = prices[key] ? ['Tori', 'item', key] : ['Tori', 'market'];
  const actions = [['Tuotanto', 'production'], key === 'seal' ? ['Suojavalat', 'districts43'] : trade];
  if(['food','potion','herb','gold','crystal','ore','shards'].includes(key)&&g.supply42)actions.push(['Huolto','supplyDesk42']);
  if (map && width >= 355) actions.push(['Kartalle', 'map']);
  const unit = (width + 5) / actions.length;
  actions.forEach(([title, page, item], i) =>
    button(l + i * unit, foot, unit - 5, bh, title, () => visit(s, page, item), i === 0),
  );
}

// The same three prints as the table, map and building inspector. No duplicate art.
function illustration(u, g, part, x, y, w, h) {
  const { c } = u;
  if (typeof part === 'object') {
    const width = Math.min(w,h * 512/720), id = part.hero ?? part.unit;
    if (Number.isInteger(id)) u.face(id,part.hero!=null,x-width/2,y-width*360/512,width,null);
    return;
  }
  if (Object.hasOwn(items,part)) return resource(c,part,x,y,Math.min(w,h,64));
  if (part.startsWith('map') || part.startsWith('pack')) {
    const img = image(part);
    if (img) {
      const scale = Math.min(w/img.width,h/img.height);
      c.drawImage(img,x-img.width*scale/2,y-img.height*scale/2,img.width*scale,img.height*scale);
    }
    return;
  }
  const castle = part.startsWith('castle');
  houseArt36(c,g.people,castle ? 'castle' : part,castle ? Number(part.at(-1)) : 1,x-w/2,y-h/2,w,h);
}

export function tutorial42(s, u) {
  const { g, m } = s,
    { txt, c, button } = u,
    { next, done } = g.chronicle;
  const chapters = chaptersFor(g), n = chapters.length,
    i = Math.max(0, Math.min(n - 1, m.key ?? next));
  const q = chapters[i],
    now = now42(s), lesson = lesson42(g, q, now);
  if (g.chronicle.path === 43) return questBook44(s, u, chapters, i, lesson, now, visit);
  const { l, mid, width, start, foot, bh, thin } = frame(s, u, false, i);
  const past = i < next,
    ready = done[q.id],
    locked = i > next;
  const room = foot - start,
    tall = room > 305;
  const head = Math.min(83, room * 0.233),
    end = Math.min(105, room * 0.29);
  const size = tall ? (thin ? 14 : 16) : 13,
    artWidth = lesson.art ? Math.min(thin ? 57 : 105, width*.198, (room-head-end)*.39) : 0,
    gutter = artWidth + (thin ? lesson.art ? 9 : 30 : 36);
  const lines = lesson.steps.map((t) => wrap(c, t, width - gutter - 8, size));
  const body = room - head - end,
    rows = lines.flat().length;
  const leading = Math.min(size + 5, (body - 8) / rows),
    gap = (body - leading * rows) / 3;
  const offset = thin || lesson.art ? 0 : 35;
  if (offset) icon(c, lesson.symbol, l + 19, start + head / 2, Math.min(32, head * 0.62));
  txt(q.name, mid, start + head * 0.35, tall ? 26 : 19, gold, 'center', width - offset * 2, true);
  txt(q.step, mid, start + head * 0.76, tall ? 16 : 13, light, 'center', width - offset * 2);
  let y = start + head;
  lines.forEach((ls, j) => {
    const h = ls.length * leading + gap;
    const cx = l + artWidth + 14,
      cy = y + h / 2;
    if (lesson.art) {
      if (j) u.rect(l + gutter, y, width - gutter, 1, '#e8b46533');
      illustration(u,g,lesson.art[j],l+artWidth/2,cy,artWidth-3,h-6);
    }
    if (!thin || !lesson.art) {
      c.beginPath();
      c.arc(cx, cy, Math.min(11, h * 0.4), 0, 2 * Math.PI);
      c.fillStyle = '#553347';
      c.fill();
      c.strokeStyle = '#bd935f';
      c.lineWidth = 1;
      c.stroke();
      txt(j + 1, cx, cy, size, gold, 'center', 24, true);
    }
    ls.forEach((line, k) =>
      txt(
        line,
        l + gutter,
        cy + (k - (ls.length - 1) / 2) * leading,
        Math.min(size, leading),
        light,
        'left',
        width - gutter,
      ),
    );
    y += h;
  });
  const note = past
    ? 'Palkinto lunastettu'
    : ready
      ? locked
        ? 'Valmis · lunasta ensin edelliset'
        : 'Valmis · lunasta palkinto'
      : lesson.note;
  rule(c, l, foot - end + 3, width);
  const notes = thin && tall ? wrap(c, note, width, 14) : [note];
  notes.forEach((v, j) =>
    txt(
      v,
      mid,
      foot - end * 0.65 + (j - (notes.length - 1) / 2) * 17,
      tall ? 14 : 12,
      ready ? mint : mute,
      'center',
      width,
    ),
  );
  const prize = (width > 380 ? 'Palkinto   ·   ' : '') + rewardText40(q, g);
  txt(prize, mid, foot - end * 0.27, tall ? 16 : 13, gold, 'center', width, true);
  button(l, foot, bh, bh, '‹', i ? () => (m.key = i - 1) : null, false, 20);
  button(l + width - bh, foot, bh, bh, '›', i + 1 < n ? () => (m.key = i + 1) : null, false, 20);
  const action = (label, fn) => button(l + bh + 5, foot, width - 2 * bh - 10, bh, label, fn, true);
  if (past || locked) {
    if (next < n) action('Nykyinen tehtävä', () => (m.key = null));
    else action('Valmis', s.close);
  } else if (ready)
    action('Lunasta palkinto', () =>
      s.send('claim40', q.id, null, () => {
        m.key = null;
      }),
    );
  else if (lesson.alternative) {
    const span = (width - 2*bh - 14) / 2;
    [lesson,lesson.alternative].forEach(({cta,page,target},j) =>
      button(l+bh+5+j*(span+4),foot,span,bh,cta,()=>visit(s,page,target),!j,thin ? 12 : 14));
  } else action(lesson.cta, () => visit(s, lesson.page, lesson.target));
}