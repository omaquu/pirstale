import cards from './beasts.json' with { type: 'json' };
export const W = 11,
  H = 7,
  base = 33;
export const rng = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1_013_904_223) >>> 0;
  return seed / 2 ** 32;
};
export const at = (i, w = W) => [i % w, Math.floor(i / w)];
export function neighbors(i, w = W, h = H, hex = false) {
  const [x, y] = at(i, w),
    s = y & 1 ? 1 : -1;
  return [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    ...(hex
      ? [
          [s, 1],
          [s, -1]
        ]
      : [])
  ]
    .map(([a, b]) => [x + a, y + b])
    .filter(([a, b]) => a >= 0 && a < w && b >= 0 && b < h)
    .map(([a, b]) => a + w * b);
}
// Breadth-first routing; special encounters can only be destinations, never shortcuts.
export function flood(i, adj, blocked, stop = () => false, max = Infinity) {
  const paths = new Map([[i, []]]);
  for (const [p, via] of paths) {
    if (via.length >= max || (p !== i && stop(p))) continue;
    for (const to of adj(p)) if (!paths.has(to) && !blocked(to)) paths.set(to, [...via, to]);
  }
  return paths;
}
export function path(m, from, to) {
  return (
    flood(
      from,
      (i) => neighbors(i),
      (i) => !m.cells[i],
      (i) => i === m.fight
    ).get(to) ?? []
  );
}
export function region(n) {
  const r = rng(Math.imul(17171, n) + 175);
  const theme = n % 4,
    exit = 43,
    home = 51,
    fight = 38,
    loot = n ? 12 + Math.floor(r() * 8) : 14,
    cache = n ? 56 + Math.floor(r() * 9) : 63;
  const fixed = [44, 45, 54, base, exit, home, fight, loot, cache, 0];
  const cells = Array.from({ length: W * H }, (_, i) => (fixed.includes(i) || r() > 0.29 ? 1 : 0));
  // Carve connecting corridors to all landmarks (and keep one route around the guard).
  for (const a of fixed) {
    let [x, y] = at(a);
    while (y !== 3) {
      cells[x + W * y] = 1;
      y += Math.sign(3 - y);
    }
    cells[x + W * 3] = 1;
  }
  for (let x = 0; x < W; x++) {
    cells[base + x] = 1;
    if (x >= 4 && x <= 6) cells[base + W + x] = 1;
  }
  const seen = flood(
    base,
    (i) => neighbors(i),
    (i) => !cells[i]
  );
  cells.forEach((v, i) => {
    if (!seen.has(i)) cells[i] = 0;
  });
  return {
    cells,
    theme,
    exit,
    home,
    fight,
    loot,
    cache,
    name: ['Usvametsä', 'Kupariharju', 'Kuuraonni', 'Yölehto'][theme] + ' · ' + (n + 1)
  };
}
export function start(day) {
  return {
    version: 2,
    day,
    ap: 12,
    area: 0,
    at: base,
    furthest: 0,
    cleared: [],
    treasures: [],
    packs: 4,
    bag: cards.map((c) => c.initial),
    runes: {},
    army: [0, 1, 2, 3],
    battle: null,
    seed: 891
  };
}
export function walk(g, id) {
  if (g.battle || g.at === id) return false;
  const m = region(g.area),
    route = path({ ...m, fight: g.cleared.includes(g.area) ? -1 : m.fight }, g.at, id);
  if (!route.length || route.length > g.ap) return false;
  g.ap -= route.length;
  g.at = id;
  return true;
}
export function jump(g, mode) {
  if (g.battle) return false;
  const m = region(g.area);
  if (mode === 'home' && g.at === m.home) {
    g.area = 0;
    g.at = base;
  } else if (mode === 'forward' && g.at === m.exit) {
    g.area++;
    g.furthest = Math.max(g.area, g.furthest);
    g.at = base;
  } else if (mode === 'back' && g.area > 0 && g.at === base) {
    g.area--;
    g.at = region(g.area).exit;
  } else if (mode === 'resume' && !g.area && g.furthest > 0 && g.at === base) {
    g.area = g.furthest;
    g.at = base;
  } else return false;
  return true;
}
export function sunrise(g, day) {
  if (day > g.day) {
    g.ap = 12;
    g.day = day;
    return true;
  }
  return false;
}
