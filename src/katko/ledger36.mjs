import { keepName45, plans, activeSite, lvl, lacking } from './plant.mjs';
import { lines, items, towers } from './data.mjs';
import { proposal } from './intent35.mjs';
import { buildingCost46, income46 } from './economy46.mjs';
import { can } from './idle.mjs';
export { wallPlan46 } from './idle.mjs';
import { buildTime, cycleTime, full, capacity, lots } from './depot.mjs';
// Pure projections. Never reserve stock, speed a clock or grant loot from a HUD frame.
export function shipment(g, key) {
  if (!lines[key]) return null;
  const missing = lacking(g, lines[key][2]);
  const state = !g.on[key]
    ? 'off'
    : key === 'dock' && g.jam
      ? 'jam'
      : full(g, key)
        ? 'full'
        : g.jobs[key]
          ? 'shipping'
          : missing
            ? 'short'
            : 'waiting';
  return {
    state,
    ready: lots(g, key) > 0,
    slots: capacity(g, key),
    lots: lots(g, key),
    auto: !!g.collectors[key],
    label: {
      off: 'Pysäytetty',
      jam: 'Rata vaurioitunut',
      full: 'Varasto täynnä',
      shipping: 'Kuljetus käynnissä',
      short: 'Puuttuu: ' + (items[missing] || 'raaka-aine'),
      waiting: key === 'dock' ? 'Odottaa louhoskuormaa' : 'Odottaa erää',
    }[state],
  };
}
// The original proposal supplies all siting and prerequisite checks. For an
// empty plot its fixed 0.45 material check is replaced by the strategy price.
export function proposal46(g, plot, key) {
  if (!g.strategy46 || lvl(g,key)) return proposal(g,plot,key);
  const q = proposal({...g,stock:plans[key][1]},plot,key);
  q.cost = buildingCost46(key,1);
  if (!q.reason && !can(g,q.cost)) q.reason='Raaka-aineita puuttuu';
  return q;
}
export function docket(g, key, plot) {
  const n = lvl(g, key),
    site = activeSite(g, key),
    line = lines[key],
    base = plans[key];
  const detail = (level) => {
    const cap = level * 2 + 4;
    let effect = 'Portin torjunta  +' + level;
    if (g.strategy46 && key==='castle') {
      const p=income46(g,level);
      effect=`+${p.gold} kuparia, +${p.ore} malmia, +${p.food} evästä / h · +${p.crystal} ${level===1?'voimakide':'voimakidettä'} / 6 h`;
    }
    if (key in towers)
      effect = `Parvi +${level * (3 + towers[key][2])}  ·  Murtajat +${level * (3 + towers[key][3])}`;
    if (line)
      effect =
        (key === 'dock'
          ? `${4 * level} / laji`
          : Object.entries(line[3])
              .map(([id, count]) => `${count * level} × ${items[id]}`)
              .join(' + ')) + ` / ${cycleTime(g,line[1])}`;
    return { level, effect, capacity: line ? cap : null };
  };
  const next = n >= 5 ? null : { ...detail(n + 1), ...proposal46(g, plot, key), ms: buildTime(key, n + 1, g) };
  return { key, plot, name: key==='castle' ? keepName45(n) : base[0], current: n ? detail(n) : null, next, site, shipment: shipment(g, key) };
}
export function panelBounds(W, H, point) {
  const pad = 8,
    portrait = W < 640 && H > W * 0.95,
    w = Math.min(
      W - 16,
      portrait ? 430 : Math.min(W / 2 - 12, Math.max(276, Math.min(W * 0.375, H * 0.424, 392))),
    ),
    left = point.x > W / 2;
  if (portrait) {
    const bottom = point.y <= H * 0.55;
    const avail = bottom ? H - point.y : point.y;
    const h = Math.min(Math.floor(avail) - 26, 460);
    return { x: Math.floor((W - w) / 2), y: bottom ? H - h - pad : pad, w, h, portrait: true };
  }
  const h = Math.min(H - 16, Math.max(410, Math.round(w * 2.03)));
  return { x: left ? pad : W - pad - w, y: Math.floor((H - h) / 2), w, h, portrait: false };
}