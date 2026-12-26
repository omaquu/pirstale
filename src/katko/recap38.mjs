import { cards, leaders } from './combat.mjs';
import { items } from './data.mjs';
import { gold, light, mute } from './ink35.mjs';
import { icon, rule, frame, resource } from './ornament36.mjs';
import { losses38 } from './outcome38.mjs';

// A read-only receipt. Neither showing it, reloading it nor closing it computes loot.
export function receipt38(s, u) {
  const { c, W, H, txt, plate, sprite, hit } = u,
    b = s.g.battle,
    win = b.result === 'Voitto';
  const q = b.summary38 ?? { title: 'Taistelu', losses: losses38(b), xp: 0, loot: {}, packs: 0, ap: 0 };
  const enemy = b.units.find((v) => v.side),
    hero = leaders[b.leader];
  const margin = H < 480 ? 4 : 10,
    h = Math.min(670, H - margin * 2),
    w = Math.min(W - margin * 2, 610),
    x = (W - w) / 2,
    y = (H - h) / 2;
  const mid = W / 2,
    compact = h < 485,
    narrow = w < 395;
  const head = Math.min(h * 0.267, 164),
    pad = Math.min(21, w * 0.048),
    art = Math.min(head * 0.65, w * 0.193);
  const portraitY = y + pad,
    centerW = w - 2 * art - 4 * pad;
  s.areas.length = 0;
  if (s.focus > 0) s.focus = -1;
  u.rect(0, 0, W, H, '#07040ebe');
  frame(u, x, y, w, h);
  const cameo = (id, name, verdict, at, success) => {
    plate(at, portraitY, art, art);
    c.save();
    c.beginPath();
    c.roundRect(at + 4, portraitY + 4, art - 8, art - 8, 4);
    c.clip();
    sprite(id, at + 4, portraitY + 4, art - 8, art - 8, true);
    c.restore();
    txt(
      name,
      at + art / 2,
      portraitY + art + (compact ? 6 : 11),
      compact ? 10 : 13,
      light,
      'center',
      art + 9,
      true,
    );
    if (!compact)
      txt(verdict, at + art / 2, portraitY + art + 29, 12, success ? '#9aeac1' : '#ffb0a5', 'center', art + 6);
  };
  const rightName = leaders[q.enemyHero]?.name ?? q.opponent ?? cards[enemy?.type]?.name ?? 'Vartio';
  const tie = b.result === 'Tasapeli';
  cameo(hero.id, hero.name, tie ? 'Tasapeli' : win ? 'Voittaja' : 'Hävinnyt', x + pad, win);
  cameo(
    leaders[q.enemyHero]?.id ?? enemy?.type,
    rightName,
    tie ? 'Tasapeli' : win ? 'Hävinnyt' : 'Voittaja',
    x + w - pad - art,
    !win && !tie,
  );
  const sy = y + pad,
    picH = head - pad - 4;
  c.save();
  c.beginPath();
  c.roundRect(mid - centerW / 2, sy, centerW, picH, 5);
  c.clip();
  sprite('siege', mid - centerW / 2, sy, centerW, picH, true);
  u.rect(mid - centerW / 2, sy, centerW, picH, '#160d2560');
  const ride = picH * 0.76;
  sprite(`ride${b.leader}_0`, mid - ride * 0.45, sy + 1, ride * 0.9, ride);
  const shade = c.createLinearGradient(0, sy, 0, sy + picH);
  shade.addColorStop(0.36, '#13091800');
  shade.addColorStop(1, '#0e0716fa');
  u.rect(mid - centerW / 2, sy, centerW, picH, shade);
  c.restore();
  txt(
    b.result,
    mid,
    sy + picH * 0.8,
    Math.min(32, picH * 0.32),
    win ? '#ffde84' : '#ffbaab',
    'center',
    centerW - 8,
    true,
  );
  const rowTop = y + head + 3,
    footer = compact ? 43 : 66,
    lootH = Math.min(101, h * 0.176),
    lootY = y + h - footer - lootH;
  const descH = compact ? 24 : 47,
    rowsY = rowTop + descH,
    rowH = (lootY - rowsY) / 2;
  txt(
    `${q.title}   ·   ${b.round}. kierros`,
    mid,
    rowTop + (compact ? 10 : 15),
    compact ? 12 : 16,
    gold,
    'center',
    w - pad * 2,
    true,
  );
  if (!compact) {
    rule(c, x + pad, rowTop + 35, w / 2 - pad - 62);
    rule(c, mid + 62, rowTop + 35, w / 2 - pad - 62);
  }
  let casualtyHint = '';
  const groups = q.defending ? [1, 0] : [0, 1];
  groups.forEach((side, j) => {
    const list = q.losses[side],
      top = rowsY + j * rowH;
    const title = (j ? 'Puolustaja' : 'Hyökkääjä') + (side ? '' : '  ·  sinä');
    const labelW = compact ? Math.min(w * 0.27, 118) : 0;
    txt(
      title,
      compact ? x + pad + labelW / 2 : mid,
      top + (compact ? rowH / 2 : 10),
      compact ? 11 : 14,
      side ? '#f4bca3' : '#bde5f6',
      'center',
      compact ? labelW - 5 : w - pad * 2,
      true,
    );
    const rowWidth = w - 2 * pad - labelW,
      unit = Math.min(rowWidth / Math.max(list.length, 1), 88),
      size = Math.min(unit - 4, rowH - (compact ? 6 : 43));
    const cx = mid + labelW / 2,
      cy = top + (compact ? rowH / 2 : rowH / 2 + 2);
    if (!list.length) txt('Ei tappioita', cx, cy + (compact ? 0 : 7), 13, mute, 'center', rowWidth);
    list.forEach(({ type, n }, i) => {
      const a = cx + (i - (list.length - 1) / 2) * unit;
      plate(a - size / 2, cy - size / 2, size, size);
      sprite(type, a - size / 2 + 3, cy - size / 2 + 3, size - 6, size - 6, true);
      const p = Math.min(size, 38);
      u.rect(a + size / 2 - p, cy + size / 2 - 15, p, 15, '#120b18ef');
      txt(`×${n}`, a + (size - p) / 2, cy + size / 2 - 7, 12, '#fff3c9', 'center', p - 2);
      if (!compact) txt(cards[type].name, a, cy + size / 2 + 10, narrow ? 10 : 12, light, 'center', unit - 2);
      if (Math.abs(s.mx - a) < size / 2 && Math.abs(s.my - cy) < size / 2)
        casualtyHint = cards[type].name + ' ×' + n;
    });
  });
  if (!compact || casualtyHint) {
    if (compact) u.rect(x + pad, rowTop, w - 2 * pad, 22, '#1c1125');
    txt(
      casualtyHint || 'KAATUNEET',
      mid,
      rowTop + (compact ? 10 : 35),
      12,
      light,
      'center',
      compact ? w - 38 : 120,
      true,
    );
  }
  const rewards = Object.entries(q.loot);
  if (q.packs) rewards.push(['packs', q.packs,q.pack42]);
  if (q.ap) rewards.push(['ap', q.ap]);
  for (const [key, n] of Object.entries(q.cargo || {})) rewards.push([key, n, 'kuormaan']);
  for (const [key, n] of Object.entries(q.rates || {})) rewards.push([key, n, key==='crystal'?'/ min':'/ 10 s']);
  const gap = w - 2 * pad,
    cell = gap / Math.max(1, rewards.length);
  u.rect(x + pad, lootY, gap, lootH, '#100818bc');
  rule(c, x + pad, lootY, gap);
  txt(`Saaliit   ·   +${q.xp} XP`, mid, lootY + lootH * 0.21, compact ? 13 : 17, gold, 'center', gap - 10, true);
  if (!rewards.length)
    txt(
      win ? 'Alue turvattu · ei lisäsaalista' : 'Ei saalista',
      mid,
      lootY + lootH * 0.66,
      13,
      mute,
      'center',
      gap,
    );
  rewards.forEach(([key, n, note], i) => {
    const cx = x + pad + cell * (i + 0.5),
      cy = lootY + lootH * 0.52,
      d = Math.min(30, cell - 4, lootH * 0.35);
    if (items[key]) resource(c, key, cx, cy, d);
    else icon(c, key === 'packs' ? 'cards' : 'compass', cx, cy, d);
    txt(
      `+${n} ${note ?? items[key] ?? (key === 'packs' ? 'Pakka' : 'LP')}`,
      cx,
      lootY + lootH * 0.82,
      compact ? 10 : 13,
      light,
      'center',
      cell - 3,
    );
  });
  const buttonW = Math.min(300, gap),
    buttonH = compact ? 32 : 44;
  u.button(
    mid - buttonW / 2,
    y + h - footer + (footer - buttonH) / 2,
    buttonW,
    buttonH,
    'Palaa kartalle · ' + b.result,
    () => s.send('return'),
    true,
    compact ? 13 : 16,
  );
}