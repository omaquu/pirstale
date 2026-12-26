// Limit visual catch-up after a missed frame. The game has already settled AP;
// this clock drives just the projection, camera and the horse's foot phase.
export function marchClock40(start) {
  let elapsed = 0;
  return now => {
    elapsed += Math.min(34, Math.max(0, now - start));
    start = Math.max(start, now);
    return elapsed;
  };
}
// Render-only path. Never interpolate across a blocked corner or use wall time for AP.
export function track([x, y], path) {
  let phase = 0,
    duration = 0,
    spent = 0;
  const edges = [];
  for (const p of path) {
    const dx = p.x - x,
      dy = p.y - y,
      len = Math.hypot(dx, dy),
      cost = p.n - spent;
    if (!len) continue;
    const ms = len * (cost > 1 ? 490 : 380);
    edges.push({ x, y, dx, dy, len, phase, spent, cost, ms, start: duration, end: duration + ms });
    x = p.x;
    y = p.y;
    spent = p.n;
    duration += ms;
    phase += len;
  }
  return { edges, duration, total: spent };
}
const ease = (x) => x * x * (3 - 2 * x);
export function sample({ edges, duration, total }, ms) {
  const time = Math.max(0, Math.min(ms, duration));
  let index = edges.findIndex((e) => time < e.end);
  if (index < 0) index = edges.length - 1;
  const e = edges[index];
  if (!e) return null;
  const u = (time - e.start) / e.ms,
    done = time >= duration;
  return {
    x: e.x + e.dx * u,
    y: e.y + e.dy * u,
    dx: e.dx,
    dy: e.dy,
    phase: e.phase + u * e.len,
    cost: e.cost,
    spent: done ? total : e.spent,
    total,
    passed: done ? edges.length : index,
    weight: ease(Math.min(1, time / 105, (duration - time) / 135)),
  };
}
