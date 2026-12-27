import {siegeDetail51} from './siege51View.mjs';
import { wallShield39 } from './siege39.mjs';
import { gold, light, mint, mute } from './ink35.mjs';
import { leaders } from './combat.mjs';
import { rule, icon } from './ornament36.mjs';
import { logFrame } from './chrome38.mjs';
import { siteLabel39 } from './fort39.mjs';
import { scout39 } from './game.mjs';
import { mapTarget } from './intent35.mjs';
import { houseArt36 } from './town35.mjs';

// Snapshot the real defenders, never a second approximation of the combat table.
let cache;
export function challenge39(s, u, op) {
  const { g } = s,
    { W, H, c, txt, plate, button, sprite, hit, rect } = u;
  if (cache?.g !== g || cache?.id !== op.id) {
    cache = { g, id: op.id, field: scout39(g, op.id), p: mapTarget(g, op.id) };
    s.warmField41?.(cache.field);
  }
  const { p, field } = cache,
    f = field?.siege;
  const w = Math.min(488, W - 18),
    h = Math.min(308, H - 16),
    x = (W - w) / 2,
    y = (H - h) / 2,
    mid = W / 2,
    end = y + h,
    body = y + Math.round(h * 0.398),
    hero = leaders[g.leader];
  const army = field?.units.filter((o) => o.side) || [],
    allies = field?.units.filter((o) => !o.side) || [];
  const sum = (units) => units.reduce((a, b) => a + b.deployed, 0);
  const tied = g.pending?.some((d) => d.hero === g.leader);
  const ready = !!field && !tied,
    detail = f?.engines51 ? siegeDetail51(field) : f?.cover!=null ? (f.breach!=null?'Katapultti avaa aukon':'Muuri T'+f.walls+' · Vain portti')+` · +${f.cover} kilpeä / ryhmä` : siteLabel39(g, p) + (f?.walls ? ` · Kilpi +${wallShield39(f.walls)} / ryhmä` : '');
  s.areas.length = 0;
  s.hover37 = null;
  hit(0, 0, W, H, '', () => {});
  rect(0, 0, W, H, '#0e071c77');
  c.save();
  for (let pad = 20; pad > 0; pad -= 4) {
    c.fillStyle = `rgba(8,6,17,${.025 + (20 - pad) * .012})`;
    c.beginPath();
    c.roundRect(x - pad, y - pad, w + 2 * pad, h + 2 * pad, 9 + pad);
    c.fill();
  }
  c.restore();
  if(s.layout53)s.layout53.dialog={x,y,w,h};
  logFrame(u, x, y, w, h);
  const heading = f ? 'LINNAN PIIRITYS' : op.title === 'Valloita' ? 'ALUEEN VALTAUS' : 'KOHTAAMINEN';
  txt(heading, mid, y + 21, 13, gold, 'center', w - 50, true);
  txt(p.name, mid, y + 48, 24, light, 'center', w - 40, true);
  rule(c, x + 15, y + 69, w - 30);
  const d = Math.min(76, (h - 170) * 0.52, w * 0.192),
    a = x + w * 0.18,
    b = x + w * 0.82;
  const portrait = (cx, id) => {
    plate(cx - d / 2 - 3, body - d / 2 - 3, d + 6, d + 6);
    sprite(id, cx - d / 2, body - d / 2, d, d, true);
  };
  portrait(a, hero.id);
  if (f) houseArt36(c, f.people, 'castle', f.level, b - d * 0.7, body - d * 0.57, d * 1.4, d * 1.12);
  else if (army.length) portrait(b, army[0].type);
  else icon(c, 'shield', b, body, d * 0.76, gold);
  icon(c, 'sword', mid, body - 15, 32, gold);
  txt(field?.biome.name || 'Retkikartta', mid, body + 13, 14, mute, 'center', w * 0.32);
  if (op.march)
    txt(
      op.price == null ? 'Sumu · hinta avoin' : `−${op.price} LP · jää ${g.ap-op.price}`,
      mid,
      body + 32,
      13,
      gold,
      'center',
      w * 0.32,
    );
  txt(`${hero.name} · ${sum(allies)}`, a, body + d / 2 + 17, 14, mint, 'center', w * 0.32, true);
  txt(`Vartio · ${sum(army)}`, b, body + d / 2 + 17, 14, '#ffc29a', 'center', w * 0.34, true);
  txt(
    ready
      ? detail || (op.march ? 'Ratsasta ja hyökkää samalla käskyllä' : 'Vihollinen on iskuetäisyydellä')
      : tied
        ? 'Puolusta ensin omaa sankaria.'
        : 'Ei valmiita joukkoja. Palaa värväämään.',
    mid,
    end - 96,
    15,
    gold,
    'center',
    w - 30,
    true,
  );
  if (ready) {
    const step = Math.min(99, (w - 26) / army.length);
    army.forEach(({ type, deployed }, i) => {
      const cx = mid + step * (i - (army.length - 1) / 2);
      sprite(type, cx - 28, end - 84, 24, 24, true);
      txt('×' + deployed, cx + 2, end - 72, 14, light, 'left', step * 0.45);
    });
  }
  const left = x + 14,
    cancel = Math.floor((w - 38) * 0.36),
    Y = end - 55;
  button(left, Y, cancel, 43, 'Peru', () => {
    s.target = null;
    s.attack38 = null;
    s.focus = -1;
  });
  Object.assign(op, { x: left + cancel + 10, y: Y, w: w - 38 - cancel, h: 43, ready });
  if (!ready) button(op.x, Y, op.w, 43, op.title, null);
  return ready;
}