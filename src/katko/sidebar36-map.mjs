// North-up expedition chart. Only paint surveyed ground, never scenery from the camera.
import { image, surface } from './ink35.mjs';
import { coords, terrain, noise, hash } from './land.mjs';
import { known, visibility } from './vision.mjs';
import { chartScene } from './province.mjs';
import { visibleInvaders } from './rival35.mjs';
import { heroList } from './expedition.mjs';
import { fort39 } from './fort39.mjs';
import { keeps } from './map36-keeps.mjs';

const radius = 6.5;
const palette = {
  sea: [32, 99, 125],
  plain: [125, 141, 65],
  wood: [50, 93, 49],
  peak: [130, 116, 95],
  ash: [141, 66, 45],
  sand: [218, 188, 127],
  snow: [202, 220, 227],
  dune: [180, 134, 73],
};
const marks = {
  castle: 8,
  town: 9,
  fort: 10,
  shrine: 11,
  ore: 12,
  shards: 12,
  cave: 12,
  chest: 13,
  wreck: 14,
  well: 15,
};
const cache = new WeakMap();
// A one-cell step reuses the overlapping 12 × 13 world patches. Local chart
// bits are part of the key, so cached pixels cannot uncover new territory.
const tiles = new Map();
function patch38(g, x, y, ctx) {
  let mask = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mask = mask * 2 + Number(known(g, x + i, y + j));
  const key = `${g.seed}/${x}/${y}/${mask}`;
  let patch = tiles.get(key);
  if (patch) return patch;
  patch = ctx.createImageData(10, 10);
  const data = patch.data;
  for (let j = 0, k = 0; j < 10; j++)
    for (let i = 0; i < 10; i++, k += 4) {
      const a = x + (i - 4.5) / 10,
        b = y + (j - 4.5) / 10;
      const ink = noise(2 * a, 2 * b, g.seed ^ 451) * 0.16 + noise(5 * a, 5 * b, g.seed ^ 826) * 0.12;
      const v = mask & 16 ? Math.min(1, (visibility(g, a, b) - 0.5) * 2.4 + ink * 0.54) : 0;
      const light = 1 + ink + (v > 0 ? 0.14 * noise(a, b, g.seed ^ 541) : 0),
        mist = 16 + 38 * ink;
      const color = v > 0 ? palette[terrain(a, b, g.seed)] : null;
      for (let z = 0; z < 3; z++) {
        const fog = mist + z * 9;
        data[k + z] = color ? fog + (color[z] * light - fog) * v : fog;
      }
      data[k + 3] = 255;
    }
  if (tiles.size >= 768) tiles.delete(tiles.keys().next().value);
  tiles.set(key, patch);
  return patch;
}
function relief(g, x, y, sprites) {
  const size = 130,
    raster = surface(size, size),
    ctx = raster.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  for (let y0 = -6; y0 <= 6; y0++)
    for (let x0 = -6; x0 <= 6; x0++) {
      const src = patch38(g, x + x0, y + y0, ctx).data;
      for (let row = 0; row < 10; row++)
        pixels.data.set(src.subarray(row * 40, row * 40 + 40), ((y0 + 6) * 10 + row) * 520 + (x0 + 6) * 40);
    }
  ctx.putImageData(pixels, 0, 0);
  // Cache the chart detail at 2×; leave the survey and click grid unchanged.
  const map = surface(624, 624),
    c = map.getContext('2d');
  c.scale(2, 2);
  c.imageSmoothingQuality = 'high';
  c.drawImage(raster, 0, 0, 312, 312);
  c.translate(156, 156);
  const { points, roads } = chartScene(g, x, y, 9);
  // Scatter the same types of painted trees and outcrops as on the field.
  for (let j = 2 * y - 12; j <= 2 * y + 12; j++)
    for (let i = 2 * x - 12; i <= 2 * x + 12; i++) {
      const a = i / 2 + hash(i, j, g.seed ^ 22) * 0.45,
        b = j / 2 + hash(i, j, g.seed ^ 23) * 0.45;
      if (visibility(g, a, b) < 0.99) continue;
      const ground = terrain(a, b, g.seed),
        t = hash(i, j, g.seed ^ 8);
      const id =
        ground === 'wood'
          ? t > 0.68
            ? 1
            : 0
          : ground === 'peak'
            ? 5
            : ground === 'ash'
              ? 7
              : ground === 'snow'
                ? t > 0.8
                  ? 6
                  : 3
                : ground === 'plain' && t < 0.09
                  ? 1
                  : null;
      if (id == null || !sprites[id]) continue;
      const h = 11 + 12 * t;
      c.drawImage(sprites[id], (a - x) * 24 - h / 2, (b - y) * 24 - h * 0.77, h, h);
    }
  c.lineJoin = c.lineCap = 'round';
  for (const road of roads) {
    c.beginPath();
    for (const [a, b] of road) c.lineTo((a - x) * 24, (b - y) * 24);
    for (const [width, color] of [
      [6, '#44291486'],
      [4, '#c59864'],
      [1.6, '#f3d298aa'],
    ]) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
  }
  for (const p of points) {
    const a = (p.x - x) * 24,
      b = (p.y - y) * 24,
      fort = g.strategy46 && (p.kind==='castle' || p.kind==='fort') && fort39(g,p);
    // Use the surveyed world silhouette, not a stone keep at every tier.
    const keep = fort && (keeps.get(fort.people+':'+fort.level) ?? keeps.get('iron:'+fort.level));
    const im = keep || sprites[marks[p.kind]];
    const d = p.kind === 'castle' ? 42 : p.kind === 'fort' ? 33 : 25;
    if (im) c.drawImage(im, a - d / 2, b - d * 0.72, d, d);
    c.beginPath();
    if (p.kind === 'cave') {
      c.arc(a, b - 2, 9, Math.PI, Math.PI * 2);
      c.lineTo(a + 9, b + 3);
      c.lineTo(a - 9, b + 3);
      c.closePath();
      c.fillStyle = '#25162c';
      c.fill();
      c.strokeStyle = '#c087e9';
      c.lineWidth = 3;
      c.stroke();
      c.beginPath();
    }
    if (p.kind === 'shards' || p.kind === 'cave') {
      c.moveTo(a, b - 8);
      c.lineTo(a + 5, b - 2);
      c.lineTo(a, b + 5);
      c.lineTo(a - 5, b - 2);
      c.closePath();
    } else c.arc(a, b, 4.1, 0, 7);
    c.strokeStyle = '#281c19';
    c.lineWidth = 2.8;
    c.stroke();
    c.fillStyle =
      p.kind === 'cave'
        ? '#f7baff'
        : p.owner === 'player'
          ? '#88ffc2'
          : p.kind === 'shards'
            ? '#80e7ff'
            : '#ffcc66';
    c.fill();
    if (p.owner === 'player') {
      c.beginPath();
      c.moveTo(a + 6, b - 4);
      c.lineTo(a + 6, b - 23);
      c.lineTo(a + 19, b - 19);
      c.lineTo(a + 6, b - 14);
      c.strokeStyle = '#241506';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#7affa7';
      c.fill();
    }
  }
  return map;
}
function parchment(state, g, x, y) {
  // Include local signed chunk contents: walking reveals bits in place, while sync replaces g.
  const parts = [g.seed, g.at, g.treasures, g.mines, g.cleared, g.rev];
  if(g.strategy46){
    parts.push(keeps.size,g.people,g.level.castle);
    for(const post of g.posts42)parts.push(post.id,g.owners[post.id],g.strongholds43?.[post.id]);
  }
  for (let j = (y - 10) >> 4; j <= (y + 10) >> 4; j++)
    for (let i = (x - 10) >> 4; i <= (x + 10) >> 4; i++) parts.push(g.chart?.[`${i},${j}`]);
  const previous = cache.get(state),
    key = parts.join('|');
  if (previous?.key === key && previous.loaded) return previous.map;
  const sprites = Array.from({ length: 16 }, (_, i) => image('land' + i));
  const loaded = sprites.every(Boolean);
  if (previous?.key === key && !loaded) return previous.map;
  const map = relief(g, x, y, sprites);
  cache.set(state, { key, loaded, map, x, y, seed: g.seed });
  return map;
}
export function compass(s, u, X, Y, scale, width) {
  const { c } = u,
    g = s.walk?.sight || s.g,
    [rx, ry] = coords(g.at),
    last = cache.get(s),
    // During a march move the marker on the surveyed sheet rather than
    // generating a new relief per step. Recenter before the marker leaves it.
    reuse = s.walk && last?.loaded && last.seed === g.seed && Math.hypot(rx - last.x, ry - last.y) < 4,
    x = reuse ? last.x : rx,
    y = reuse ? last.y : ry,
    step = 125 / radius;
  const enemies = visibleInvaders(g);
  c.save();
  c.translate(X, Y);
  c.scale(scale, scale);
  c.beginPath();
  c.arc(0, 0, 128, 0, 7);
  c.clip();
  c.drawImage(reuse ? last.map : parchment(s, g, x, y), -125, -125, 250, 250);
  const rim = c.createRadialGradient(0, 0, 90, 0, 0, 125);
  rim.addColorStop(0, '#100b1900');
  rim.addColorStop(1, '#080409a0');
  c.fillStyle = rim;
  c.fillRect(-125, -125, 250, 250);
  const marker = (id, kind, current = false) => {
    const [a, b] = coords(id);
    if (kind !== 'target' && !known(g, a, b)) return;
    c.save();
    if (current && s.walk) c.translate((s.walk[0] - x) * step, (s.walk[1] - y) * step);
    else c.translate((a - x) * step, (b - y) * step);
    c.lineJoin = 'round';
    if (kind === 'target') {
      c.beginPath();
      c.arc(0, 0, 11, 0, 7);
      c.strokeStyle = '#31180f';
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = '#ffdb69';
      c.lineWidth = 2;
      c.stroke();
    } else {
      c.beginPath();
      if (kind === 'enemy') {
        c.moveTo(-9, -7);
        c.lineTo(9, -7);
        c.lineTo(0, 10);
        c.closePath();
      } else c.arc(0, 0, current ? 7.5 : 6, 0, 7);
      c.strokeStyle = '#151125';
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = kind === 'enemy' ? '#ffbe9f' : '#f6f7ce';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = kind === 'enemy' ? '#ed3023' : current ? '#2771f6' : '#3ebe81';
      c.fill();
      c.fillStyle = '#fffcde';
      c.beginPath();
      c.arc(-1, -2, 2.4, 0, 7);
      c.fill();
    }
    c.restore();
  };
  for (const h of heroList(g)) marker(h.at, 'hero', h.index === g.leader);
  for (const e of enemies) marker(e.at, 'enemy');
  if (s.target && !s.walk) marker(s.target, 'target');
  c.restore();
  c.save();
  c.translate(X, Y);
  c.scale(scale, scale);
  const frame = image('sidebar36-frame');
  if (s.g.strategy46) {
    // Keep the original inlaid ring at a fixed aspect, without stretching
    // its rectangular wings over the wood. Each tick is 7.5 degrees.
    if(frame){
      c.save();c.beginPath();c.arc(0,0,162,0,Math.PI*2);c.clip();
      c.drawImage(frame,52,13,328,328,-164,-164,328,328);c.restore();
    }
    c.beginPath();c.arc(0,0,162,0,Math.PI*2);
    c.strokeStyle='#e3b777';c.lineWidth=2;c.stroke();
    c.save();
    for(let i=0;i<48;i++){
      c.rotate(Math.PI/24);
      if((i+1)%6===0)continue;
      c.fillStyle=(i+1)%3?'#eec985a6':'#fff0ac';
      c.fillRect(-1,-158,2,(i+1)%3?4:8);
    }
    c.restore();
  } else if (frame) {
    // Let only the filigree expand at the edges. The compass and its hit stay circular.
    const half = width / (2 * scale),
      wing = half - 164;
    c.drawImage(frame, 0, 0, 52, 342, -half, -177, wing + 0.5, 342);
    c.drawImage(frame, 380, 0, 52, 342, 163.5, -177, wing + 0.5, 342);
    c.drawImage(frame, 52, 0, 328, 342, -164, -177, 328, 342);
  }
  for (const [r, color, width] of [
    [124, '#301c12', 4],
    [124, '#f3cd87', 1.5],
    [122, '#816037', 1],
  ]) {
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  c.fillStyle = '#ffe4ad';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 19px Georgia, serif';
  for (const [name, a, b] of [
    ['N', 0, -136],
    ['E', 137, 2],
    ['S', 0, 139],
    ['W', -138, 2],
  ])
    c.fillText(s.g.strategy46?{N:'P',E:'I',S:'E',W:'L'}[name]:name, a, b);
  c.restore();
  const R = 122 * scale;
  u.hit(X - R, Y - R, R * 2, R * 2, 'Pienoiskartta', (a = X, b = Y) => {
    if (Math.hypot(a - X, b - Y) > R || s.walk) return;
    const id = `${x + Math.round((a - X) / (step * scale))},${y + Math.round((b - Y) / (step * scale))}`;
    s.sideOpen = false;
    s.select(id);
  });
  if (!s.m && Math.hypot(s.mx - X, s.my - Y) < R) {
    const id = `${x + Math.round((s.mx - X) / (step * scale))},${y + Math.round((s.my - Y) / (step * scale))}`;
    const enemy = enemies.find((e) => e.at === id);
    if (enemy) s.tip = 'Vihollinen · ' + enemy.name;
  }
}