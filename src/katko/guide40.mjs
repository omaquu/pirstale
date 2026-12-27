import {panel53} from './layout53.mjs';
import { leaders } from './combat.mjs';
import { now42, clock42 } from './fort42trim.mjs';
import { timer44, goal44 } from './quest44data.mjs';
import { items } from './data.mjs';
import { tutorial42, resources42 } from './guide42.mjs';
import { chapters40, chaptersFor, uses40, rewardText40 } from './chronicle40.mjs';
import { logFrame } from './chrome38.mjs';
import { icon, resource, rule } from './ornament36.mjs';
import { gold, mint, light, mute } from './ink35.mjs';

// The current task is a signpost, not a blocking introductory dialog.
export function signpost40(s, u, top) {
  const book = s.g.chronicle;
  if (!book || s.m || s.drag40) return;
  const chapters = chaptersFor(s.g),
    q = chapters[book.next],
    ready = q && book.done[q.id],
    small = u.W < 760 || u.H < 530;
  const w = Math.min(small ? 160 : 263, u.W - 18 - (s.nav38?.w || 0)),
    x = small ? 6 : 14,
    y = top,
    h = small ? 40 : 54;
  if (w < 88) return;
  panel53(s,u,'guide','Tehtävät',{x,y,w,h},()=>{
    let clock;
    if (book.path === 43 && q && !ready) {
      const due = timer44(s.g, q.id);
      if (due) clock = clock42(due-now42(s));
    }
    logFrame(u, x, y, w, h);
    icon(u.c, ready ? 'castle' : clock ? 'time' : 'log', x + 21, y + h / 2, 19, ready ? mint : gold);
    const cap = q ? `${book.next + 1}/${chapters.length}  ·  ${q.name}` : 'Kaupungin kirja';
    u.txt(
      small ? (ready ? 'Lunasta palkinto' : clock ? `Opas · ${clock}` : 'Opas · Tehtävät') : cap,
      x + 39,
      y + (small ? h / 2 : 17),
      small ? 13 : 15,
      ready ? mint : gold,
      'left',
      w - 49,
      true,
    );
    if (!small)
      u.txt(
        ready ? 'Valmis  ·  Lunasta palkinto' : clock ? `Jäljellä · ${clock}` : q && book.path === 43 ? (s.g.strategy46&&q.id==='recruit'?'Kasarmi → Värvää':goal44(q)) : q?.step || 'Tehtäväketju valmis',
        x + 39,
        y + 36,
        13,
        light,
        'left',
        w - 47,
      );
    u.hit(x, y, w, h, 'Tehtäväopas', () => s.open('guide40'));
    s.guideBox40 = { x, y, w, h };
  });
}
function wrap(c, value, max) {
  c.font = '600 14px Segoe UI,sans-serif';
  const out = [];
  for (const word of value.split(' ')) {
    const prev = out.at(-1),
      line = prev ? prev + ' ' + word : word;
    if (!prev || c.measureText(line).width > max) out.push(word);
    else out[out.length - 1] = line;
  }
  return out;
}
function visit(s, q) {
  s.close();
  const map = q.page === 'map' || q.page === 'places';
  if (map !== s.map) s.swap();
  switch (q.page) {
    case 'map':
      return;
    case 'build':
      return s.build40();
    case 'army':
      s.fold40 = false;
      return;
    default:
      s.open(q.page);
  }
}
export function guide40(s, u) {
  const { W, H, c, button, txt, hit, rect } = u,
    { m, g } = s,
    book = g.chronicle;
  if (!book) return;
  if (g.realm42) return m.tab === 'guide40' ? tutorial42(s,u) : resources42(s,u);
  const goods = m.tab === 'goods40',
    keys = Object.keys(items),
    count = goods ? keys.length : chapters40.length;
  const i = Math.min(count - 1, Math.max(0, m.key ?? (goods ? 0 : book.next))),
    key = keys[i],
    q = chapters40[i];
  const short = H < 465,
    w = Math.min(W - 16, 578),
    h = Math.min(H - 12, goods ? 410 : 470),
    x = (W - w) / 2,
    y = (H - h) / 2,
    mid = W / 2,
    left = x + 18,
    inner = w - 36,
    foot = y + h - 52,
    ready = book.done[q.id],
    past = book.next > i,
    locked = book.next < i;
  s.pages = 1;
  hit(0, 0, W, H, 'Sulje', s.close);
  rect(0, 0, W, H, '#0c061681');
  logFrame(u, x, y, w, h);
  hit(x, y, w, h, '', () => {});
  button(x + w - 50, y + 9, 40, 36, '×', s.close, false, 20);
  const tw = (w - 77) / 2;
  button(
    x + 12,
    y + 10,
    tw,
    34,
    'Tehtävät',
    () => {
      m.tab = 'guide40';
      m.key = null;
    },
    !goods,
  );
  button(
    x + 17 + tw,
    y + 10,
    tw,
    34,
    'Resurssit',
    () => {
      m.tab = 'goods40';
      m.key = 0;
    },
    goods,
  );
  const gap = inner / count,
    top = y + 50,
    unit = Math.min(gap - 2, short ? 28 : 40);
  for (let j = 0; j < count; j++) {
    const cx = left + (j + 0.5) * gap,
      cy = top + unit / 2;
    if (j === i) u.plate(cx - unit / 2, top, unit, unit, 2);
    if (goods) resource(c, keys[j], cx, cy, unit * 0.8);
    else
      txt(
        j < book.next ? '✓' : j + 1,
        cx,
        cy,
        15,
        j < book.next ? mint : j === book.next ? gold : mute,
        'center',
        gap - 2,
        true,
      );
    hit(left + j * gap, top, gap, unit + 6, goods ? items[keys[j]] : chapters40[j].name, () => (m.key = j));
  }
  const line = top + unit + 9;
  rule(c, left, line, inner);
  const title = goods ? `${items[key]}   ×${g.stock[key]}` : q.name;
  txt(title, mid, line + (short ? 16 : 31), short ? 19 : 26, gold, 'center', inner, true);
  const sub = goods ? uses40[key][0] : q.step;
  txt(sub, mid, line + (short ? 37 : 63), 15, light, 'center', inner);
  const desc = wrap(c, goods ? uses40[key][1] : q.help, inner - 9);
  const start = line + (short ? 60 : 102),
    bottom = foot - (goods ? 13 : short ? 27 : 74);
  const leading = Math.max(11, Math.min(23, (bottom - start) / Math.max(1, desc.length - 1)));
  desc.forEach((v, j) => txt(v, mid, start + j * leading, Math.min(14, leading), mute, 'center', inner - 4));
  const artTop = start + (desc.length - 1) * leading + 17,
    artEnd = foot - (goods ? 13 : short ? 38 : 61),
    size = Math.min(64, artEnd - artTop);
  if (size >= 31) {
    const cy = (artTop + artEnd) * 0.5,
      dx = Math.min(87, inner * 0.274);
    const duties = {
      market: ['gold', 'scale', 'herb'],
      build: ['ore', 'mine', 'castle'],
      army: [0, 'cards', leaders[g.leader].id],
      ride: ['food', 'compass', leaders[g.leader].id],
      win: [leaders[g.leader].id, 'sword', 6],
      mine: ['map39Cave', 'mine', 'crystal'],
      freight: ['map39Ore', 'crate', 'ore'],
      walls: ['ingots', 'shield', 'castle'],
      fort: ['castle', 'sword', 'seal'],
    };
    const usage = {
      ore: ['ore', 'forge', 'ingots'],
      ingots: ['ingots', 'forge', 'crystal'],
      shards: ['shards', 'forge', 'crystal'],
      crystal: ['crystal', 'shield', 'castle'],
      herb: ['herb', 'crate', 'potion'],
      potion: ['potion', 'hero', leaders[g.leader].id],
      food: ['food', 'compass', leaders[g.leader].id],
      gold: ['gold', 'scale', 'ore'],
      seal: ['seal', 'shield', 'castle'],
    };
    (goods ? usage[key] : duties[q.id]).forEach((part, j) => {
      const cx = mid + dx * (j - 1),
        d = Math.min(dx * 0.7, size);
      if (j) txt('›', cx - dx / 2, cy, 22, gold, 'center');
      if (Object.hasOwn(items, part)) resource(c, part, cx, cy, d);
      else if (
        ['forge', 'hero', 'shield', 'castle', 'compass', 'sword', 'scale', 'crate', 'cards', 'mine'].includes(part)
      )
        icon(c, part, cx, cy, d * 0.73);
      else {
        u.plate(cx - d / 2 - 2, cy - d / 2 - 2, d + 4, d + 4);
        u.sprite(part, cx - d / 2, cy - d / 2, d, d, true);
      }
    });
  }
  if (!goods) {
    if (!short)
      txt(
        past ? 'PALKINTO LUNASTETTU' : locked ? 'SUORITA EDELLISET TEHTÄVÄT' : ready ? 'VALMIS' : 'PALKINTO',
        mid,
        foot - 46,
        12,
        past || ready ? mint : mute,
        'center',
        inner,
        true,
      );
    txt(rewardText40(q), mid, foot - 19, short ? 12 : 15, gold, 'center', inner, true);
  }
  button(left, foot, 41, 38, '‹', i ? () => (m.key = i - 1) : null, false, 20);
  button(left + inner - 41, foot, 41, 38, '›', i + 1 < count ? () => (m.key = i + 1) : null, false, 20);
  const center = (label, fn) => button(left + 48, foot, inner - 96, 38, label, fn, true);
  if (goods) center('Varasto', () => s.open('report'));
  else if (past || locked)
    center(
      book.next < count ? 'Nykyinen tehtävä' : 'Valmis',
      book.next < count ? () => (m.key = book.next) : s.close,
    );
  else if (ready)
    center('Lunasta palkinto', () =>
      s.send('claim40', q.id, null, () => {
        m.key = null;
      }),
    );
  else center(q.cta, () => visit(s, q));
}