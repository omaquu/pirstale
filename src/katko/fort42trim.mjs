// Shared inlaid walnut and brocade for the town inspectors and the recruiting table.
import { image, light, gold, mute } from './ink35.mjs';
import { bevel, icon } from './ornament36.mjs';

export function walnut(u, x, y, w, h, shade = '#170f1b66') {
  const grain = image('fort42walnut');
  if (grain) u.c.drawImage(grain, x, y, w, h);
  else u.rect(x, y, w, h, '#442429');
  u.rect(x, y, w, h, shade);
}
export function silk(u, x, y, w, h, tone = 1) {
  const cloth = image('formation40');
  if (cloth) u.c.drawImage(cloth, 794, 192 * tone + 28, 140, 136, x, y, w, h);
  else u.rect(x, y, w, h, tone === 2 ? '#522033' : '#312039');
  const g = u.c.createLinearGradient(0, y, 0, y + h);
  ['#ffd09219','#260f1b22','#0f0918aa'].forEach((v, i) => g.addColorStop(i / 2, v));
  u.rect(x, y, w, h, g);
}
export function command(s, u, x, y, w, h, title, fn, options = {}) {
  const { active, symbol, illustration, label = title, size = 15, note } = options;
  const over = fn && s.mx >= x && s.mx < x + w && s.my >= y && s.my < y + h;
  silk(u, x, y, w, h, active ? 2 : 1);
  if (!fn || over) u.rect(x, y, w, h, fn ? '#ffe09526' : '#15111acf');
  bevel(u.c, x, y, w, h, over || active);
  const offset = illustration ? Math.min(h - 10, w * .28) : symbol ? Math.min(h * .55, w * .23, 30) : 0;
  if (illustration) illustration(x + 7, y + (h - offset) / 2, offset);
  else if (symbol) icon(u.c, symbol, x + offset / 2 + 9, y + h / 2, offset, fn ? gold : mute);
  const mid = x + (w + offset) / 2, width = w - offset - 15;
  u.txt(label, mid, y + h * (note ? .34 : .5), size, !fn ? mute : active ? gold : light, 'center', width, true);
  if (note) u.txt(note, mid, y + h * .71, 12, mute, 'center', width);
  u.hit(x, y, w, h, title, fn);
}
// Count down from an authoritative snapshot, not from local wall time or the day/night clock.
export function now42(s) {
  return s.g.last + (s.synced38 == null ? 0 : Math.max(0, performance.now() - s.synced38));
}
export function clock42(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000)), pad = v => String(v).padStart(2, '0');
  return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
}