import { cards, runes } from './combat.mjs';
import { art42 } from './soldier42-art.mjs';
import { built } from './plant.mjs';
import { duration, free, trained, waiting } from './recruit.mjs';
import { remaining } from './depot.mjs';
import { gold, light, mint, mute, image } from './ink35.mjs';
import { bevel, frame, icon, rule } from './ornament36.mjs';
import { townPlate40 } from './town35.mjs';
import { clock42, command, now42, silk, walnut } from './fort42trim.mjs';

// Freeze order for the lifetime of the menu. Finishing an order cannot move
// a new species underneath a player's next click or change their page.
function order(g) {
  const rank = i => free(g, i) ? 0 : waiting(g, i) ? 1 : g.bag[i] ? 2 : 3;
  return [...cards.keys()].sort((a, b) => rank(a) - rank(b) ||
    Number(cards[b].kind === 'Soldier') - Number(cards[a].kind === 'Soldier') || a - b);
}
function stage(s, u, i, x, y, w, h) {
  const { c, rect } = u, scene = townPlate40(s.g.people), unit = image('u' + i) || image('fort42unit' + i);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (scene) {
    const scale = Math.min(scene.width / w, scene.height / h) * .65;
    c.drawImage(scene, (scene.width - w * scale) * ((i * 13 + 7) % 17) / 16,
      (scene.height - h * scale) * .44, w * scale, h * scale, x, y, w, h);
  }
  const tint = c.createLinearGradient(x, y, x + w, y);
  tint.addColorStop(0, '#130e1cd4'); tint.addColorStop(.63, '#24172a36'); tint.addColorStop(1, '#10091f78');
  rect(x, y, w, h, tint);
  const k = Math.min(w * .41, h * .61);
  c.save(); c.translate(x + w * .245, y + h * .51); c.rotate(-.08);
  rect(-k / 2 - 2, -k * .703 - 2, k + 4, k * 1.406 + 4, '#100819bf');
  // A new soldier may have only a named plate, with no legacy numeric art.
  // Place it behind the same 466 × 304 transparent window as the shared print.
  const plate = !ART[i] && art42(i) && image(art42(i));
  if (plate) c.drawImage(plate, -234 * k / 512, -245 * k / 512, 468 * k / 512, 306 * k / 512);
  u.face(i, false, -k / 2, -k * .703, k, null);
  c.restore();
  if (unit) {
    const fit = Math.min(w * (cards[i].kind === 'Soldier' ? .74 : .585) / unit.width, h * .96 / unit.height);
    const a = unit.width * fit, b = unit.height * fit, mid = x + w * .707, foot = y + h * .965;
    c.save(); c.translate(mid, foot - b * .036); c.scale(w * .31, h * .062);
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, '#090610eb'); shadow.addColorStop(1, '#09061000');
    rect(-1, -1, 2, 2, shadow); c.restore();
    c.imageSmoothingQuality = 'high';
    c.drawImage(unit, mid - a / 2, foot - b, a, b);
  }
  c.restore(); bevel(c, x, y, w, h);
  if (s.g.bag[i]) u.hit(x, y, w, h, 'Tiedot · ' + cards[i].name, () => s.open('card', i));
}
function panel(s, u, i, x, y, w, h, now) {
  const { g, m } = s, { c, txt, rect } = u, card = cards[i], own = g.bag[i] || 0;
  const open = free(g, i), ready = trained(g, i), queued = waiting(g, i), step = duration(i);
  const qty = Math.max(1, Math.min(m.quantity42[i] || 1, open));
  const unavailable = !built(g, 'castle') ? 'Usvalinna puuttuu' : g.battle ? 'Taistelu kesken' : '';
  const small = w < 475, width = Math.round(w * (small ? .435 : .48));
  const a = x + width, right = x + w - 12, col = right - a - 7;
  const narrow = w < 284;
  const controlH = Math.min(51, Math.max(44, h * .205)), bottom = y + h - controlH - 7;
  const contentH = bottom - y - (narrow ? 36 : 10), titleH = Math.min(37, contentH * .25);
  rect(x, y, w, h, '#130e19d6');
  stage(s, u, i, x + 6, y + 6, width - 8, contentH);
  silk(u, a, y + 6, w - width - 6, titleH, open ? 2 : 0);
  txt(card.name, a + (w - width - 6) / 2, y + 6 + titleH / 2,
    Math.min(small ? 17 : 21, titleH * .65), gold, 'center', col, true);
  const row = (contentH - titleH) / 4, font = Math.min(small ? 12 : 15, row * .74);
  // The battle model uses HP per soldier plus an optional shield per stack,
  // not a separate invented armour rating. Do not multiply a rune by quantity.
  const shield = runes[g.runes[i]]?.shield || 0;
  const stats = [
    ['sword', 'Hyökkäys', card.atk],
    ['shield', 'Puolustus', `${card.hp} HP` + (shield ? ` + ${shield} kilpi` : '')],
    ['time', 'Koulutus', remaining(step) + (small ? '' : ' / kpl')],
    ['cards', small ? 'Omia' : 'Kortteja', `${own}   ·   Valmiina ${ready}`],
  ];
  stats.forEach(([symbol, name, value], j) => {
    const b = y + 6 + titleH + row * j, mid = b + row / 2, d = Math.min(row - 2, small ? 15 : 19);
    if (j % 2 === 0) rect(a, b, w - width - 6, row, '#ddd1c20d');
    rect(a, b, w - width - 6, 1, '#c897543e');
    icon(c, symbol, a + 8 + d / 2, mid, d);
    const left = a + 12 + d, share = j === 3 ? .32 : .49;
    txt(name, left, mid, font, '#e3d4c6', 'left', (right - left) * share - 2);
    txt(value, right, mid, font, light, 'right', (right - left) * (1 - share) - 2);
  });
  const job = g.drills.find(d => d.type === i);
  const uniqueFull = g.realm42 && card.tier === 'Unique' && own >= 2;
  const cause = !own ? (g.realm42 ? 'Ei korttia · tarvitset kaksi' : 'Kortti puuttuu') :
    g.realm42 && own === 1 ? 'Ainoa kortti on albumissa' : queued ? 'Ei vapaita kortteja' : 'Kaikki koulutettu';
  const x0 = x + 7, full = w - 14;
  if (open && !unavailable) {
    const btn = Math.min(w < 345 ? 44 : 48, controlH), block = btn * 2 + Math.min(39, w * .09),
      actionW = narrow ? full - block : Math.min(165, w * .315), room = full - block - actionW,
      center = x0 + room / 2;
    const timing = queued ? `Jonossa ${queued} · ${clock42(job.next - now)}` : `Erä: ${remaining(step * qty)}`;
    if (narrow) txt(`Vapaana ${open}  ·  ${timing}`, x + w / 2, bottom - 14, 12, mint, 'center', full - 6);
    else {
      txt(`Vapaana ${open}`, center, bottom + controlH * .32, small ? 13 : 16, mint, 'center', room - 5, true);
      txt(timing, center, bottom + controlH * .73, small ? 11 : 13, mute, 'center', room - 6);
    }
    const at = x0 + full - actionW - block;
    for (const dir of [-1, 1]) {
      const n = qty + dir;
      command(s, u, at + (dir < 0 ? 0 : block - btn), bottom, btn, controlH,
        (dir < 0 ? 'Vähennä · ' : 'Lisää · ') + card.name,
        n > 0 && n <= open ? () => { m.quantity42[i] = n; } : null, { label: dir < 0 ? '−' : '+', size: 23 });
    }
    txt(qty, at + block / 2, bottom + controlH / 2, 17, gold, 'center', block - btn * 2 - 2);
    command(s, u, x0 + full - actionW + 4, bottom, actionW - 4, controlH,
      `Kouluta · ${card.name} × ${qty}`, () => {
        if (!s.busy && s.m === m && free(s.g, i) >= qty)
          s.send('recruit', i, qty, () => { m.quantity42[i] = 1; });
      }, { label: 'Kouluta', active: true, symbol: small ? null : 'hero', size: small ? 14 : 17 });
  } else {
    const actionW = Math.min(165, w * .34), space = full - actionW - 6;
    const msg = unavailable || (job ? `Jonossa ${queued} · ${clock42(job.next - now)}` : cause);
    txt(msg, x0 + space / 2, bottom + controlH * .33, small ? 13 : 15, job ? gold : '#f1c4a4', 'center', space - 5, true);
    txt(unavailable ? 'Koulutus ei ole käytössä' : `Vapaana 0   ·   ${uniqueFull ? 'Unique-raja täynnä' : job ? cause : 'Hanki lisää kortteja'}`,
      x0 + space / 2, bottom + controlH * .74, small ? 11 : 13, mute, 'center', space - 4);
    command(s, u, x0 + full - actionW, bottom, actionW, controlH, `Pakat · ${card.name}`,
      () => s.open('packs42'), { label: 'Pakat', symbol: 'cards', size: small ? 14 : 16 });
  }
  bevel(c, x, y, w, h, open > 0);
}

export function fort42(s, u) {
  const { g, m } = s, { W, H, c, rect, txt, hit } = u, now = now42(s);
  s.areas.length = 0;
  s.hover37 = s.overCard41 = s.raisedHit41 = s.menuHint = null;
  m.order42 ??= order(g); m.quantity42 ??= {};
  const mobile = W < 720, short = H < 480, pad = W < 600 || short ? 4 : 16;
  const w = Math.min(W - 2 * pad, mobile ? 690 : 1370), h = Math.min(H - 2 * pad, 1080);
  const x = Math.floor((W - w) / 2), y = Math.floor((H - h) / 2), gap = mobile || short ? 6 : 10;
  const head = short ? 61 : mobile ? 88 : 84, foot = mobile ? 105 : short ? 59 : 72;
  const cols = mobile ? 1 : 2, rows = Math.max(1, Math.min(4, Math.floor((h - head - foot + gap) / 175)));
  const count = cols * rows, dx = (w - gap) / cols, dy = (h - head - foot + gap) / rows;
  s.pages = Math.ceil(m.order42.length / count);
  m.page = Math.min(m.page, s.pages - 1);
  rect(0, 0, W, H, '#0b0611c9');
  hit(0, 0, W, H, 'Sulje', s.close); hit(x, y, w, h, '', () => {});
  frame(u, x, y, w, h);
  walnut(u, x + 5, y + 5, w - 10, h - 10, '#10091533');
  silk(u, x + 6, y + 6, w - 12, head - 11, 2);
  const hasBack = !!s.stack.length && W >= 290, left = x + 10, line = y + (short || mobile ? 9 : 12);
  if (hasBack) command(s, u, left, line, 44, 44, '‹', s.back, { size: 26 });
  const prev = s.stack.at(-1), barracks = prev?.tab === 'cards' ? s.back : () => s.open('cards');
  command(s, u, left + (hasBack ? 47 : 0), line, mobile ? 72 : 125, 44, 'Kasarmi', barracks,
    { symbol: mobile ? null : 'castle', size: mobile ? 13 : 16 });
  command(s, u, x + w - 54, line, 44, 44, '×', s.close, { size: 23 });
  const center = x + w / 2 + (mobile ? (hasBack ? 37 : 14) : 0);
  if (!mobile) {
    command(s, u, x + w - 183, line, 124, 44, 'Pakat', () => s.open('packs42'), { symbol: 'cards' });
    rule(c, x + 194, y + 31, w / 2 - 284); rule(c, x + w / 2 + 90, y + 31, w / 2 - 284);
  }
  txt('Värvää', center, line + (mobile || short ? 22 : 18), mobile ? 24 : 30, gold, 'center', mobile ? w - (hasBack ? 190 : 142) : 170, true);
  if (!short) txt(g.realm42 ? 'Ensimmäinen kortti jää albumiin. Kouluta lisäkappaleet.' : 'Valitse joukko ja koulutettava määrä.',
    x + w / 2, y + head - 20, mobile ? 12 : 15, light, 'center', w - 26);
  m.order42.slice(m.page * count, (m.page + 1) * count).forEach((i, j) =>
    panel(s, u, i, x + gap + (j % cols) * dx, y + head + Math.floor(j / cols) * dy, dx - gap, dy - gap, now));
  const base = y + h - foot + 5, fy = y + h - 54, mid = x + w / 2;
  const pageW = mobile ? w - 22 : 267, pageX = mobile ? left : x + w - pageW - 11;
  const qx = x + 12, qw = mobile ? w - 24 : pageX - qx - 8, qh = mobile ? 43 : foot - 14;
  rect(qx, base, qw, qh, '#130e1cce');
  const first = g.drills[0], queue = g.drills.reduce((sum, d) => sum + d.n, 0);
  icon(c, 'time', qx + 21, base + qh / 2, 24);
  if (first) {
    txt(`${cards[first.type].name}  ·  ${clock42(first.next - now)}`, qx + 41, base + qh * .28,
      mobile ? 13 : 16, gold, 'left', qw - 50, true);
    txt(`Jonossa ${queue}   ·   Kaikki valmiina ${clock42(g.drills.at(-1).end - now)}`, qx + 41,
      base + qh * .67, mobile ? 12 : 14, light, 'left', qw - 50);
    u.bar(qx, base + qh - 5, qw, 1 - (first.next - now) / first.step);
  } else txt('Koulutusjono on tyhjä', qx + 41, base + qh / 2, 15, mute, 'left', qw - 50);
  const bw = Math.min(98, (pageW - 65) / 2);
  command(s, u, pageX, fy, bw, 44, '‹ Edellinen', m.page ? () => m.page-- : null, { size: 14 });
  txt(`${m.page + 1} / ${s.pages}`, mobile ? mid : pageX + pageW / 2, fy + 22, 15, gold, 'center', pageW - 2 * bw);
  command(s, u, pageX + pageW - bw, fy, bw, 44, 'Lisää ›', m.page < s.pages - 1 ? () => m.page++ : null);
}