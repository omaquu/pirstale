// Card-perimeter pixel-art flames adapted from Patch pixelfx's fire recipes
// (https://github.com/patch-gg/pixelfx) and Sprite Fusion's open-source fire
// (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez.
import { clamp, fit, hex, mix, noise, rand, rng, WHITE, wrap } from "../../core/index.js";

export const meta = {
  name: "Card Flames",
  desc: "Seamless looping pixel-art flames licking around a burning card perimeter.",
  tags: ["fire", "card", "burn", "loop"],
  size: [96, 132],
  origin: [48, 72],
  duration: 1.6,
  loop: true,
  fps: 20,
  options: {
    palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"],
    intensity: 1,
    seed: 7,
  },
};

const D = meta.duration;
const LAYERS = [
  [1, 1, 6],
  [0.76, 0.86, 4],
  [0.54, 0.68, 2],
  [0.3, 0.42, 0],
];
const BACK_LAYERS = [
  [1, 1, 7],
  [0.76, 0.86, 5],
  [0.54, 0.68, 3],
  [0.3, 0.42, 2],
];

function pnoise(x, period, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = rand(wrap(i, period), seed);
  const b = rand(wrap(i + 1, period), seed);
  return (a + (b - a) * u) * 2 - 1;
}

function nLoop(tt, rate, seed = 0, off = 0) {
  const P = Math.max(1, Math.round(rate * D));
  return pnoise((tt / D) * P + off, P, seed);
}

function flameTongue(p, x, y, h, w, sx, tt, n, H, layers = LAYERS) {
  if (h < 1) return;
  for (const [lw, lh, ri] of layers) {
    const L = h * lh;
    const c = H[ri];
    for (let r = 0; r <= L; r++) {
      const u = r / Math.max(1, L);
      const half = w * lw * Math.pow(1 - u, 0.85) * Math.min(1, (r + 1.5) / 3.5) + nLoop(tt, 9, n, r * 0.45) * 0.48;
      if (half < 0.3) continue;
      const cx = x + sx * u * u * lh + nLoop(tt, 4, n + 7, r * 0.2) * u * (1.0 + h * 0.04);
      const Y = Math.round(y - r);
      for (let px = Math.round(cx - half), x1 = Math.round(cx + half); px <= x1; px++) {
        p.px(px, Y, c);
      }
    }
  }
}

function looped(t, count, seed, make, draw) {
  for (let i = 0; i < count; i++) {
    const r = rng(seed, i);
    const born = r.next() * D;
    const q = make(r, i);
    for (let age = wrap(t - born, D); age < q.life; age += D) {
      draw(q, age, i);
    }
  }
}

export function draw(p, t, o) {
  const H = fit(o.palette, 9).reverse();
  const k = clamp(o.intensity ?? 1, 0.15, 1.35);
  const S = o.seed ?? 7;
  const fl = 0.76 + 0.14 * nLoop(t, 7.3, S + 1) + 0.1 * nLoop(t, 19, S + 2);
  const glowC = mix(mix(H[3], H[4], 0.5), WHITE, 0.2);
  const R = rng(S, 31);

  const halfW = 30;
  const topY = -42;
  const botY = 42;

  // Top edge roaring tongues
  for (let i = 0; i < 15; i++) {
    const u = i / 14;
    const x = -halfW + 1 + u * (halfW * 2 - 2) + R.range(-0.8, 0.8);
    const env = 0.68 + 0.32 * Math.sin(u * Math.PI);
    const baseH = (11 + 12 * env) * k * R.range(0.85, 1.15);
    const n = S * 17 + i * 11;
    const leap = Math.max(0, nLoop(t, 2.6, n + 70) - 0.52) * 1.35;
    const h = (baseH + 0.24 * baseH * nLoop(t, 3.3, n) + baseH * leap) * (0.9 + 0.1 * fl);
    const sx = nLoop(t, 2.2, n + 40) * (1.2 + h * 0.08) - x * 0.06;
    flameTongue(p, x, topY + 2, h, (2.2 + 1.1 * env) * Math.min(1.15, 0.7 + k * 0.4), sx, t, n, H, i % 3 === 0 ? BACK_LAYERS : LAYERS);
  }

  // Side edges: flames licking outward & upward along left and right borders
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const v = i / 9;
      const y = topY + 7 + v * (botY - topY - 10);
      const x = side * (halfW + 0.5) + R.range(-0.4, 0.4);
      const n = S * 29 + (side > 0 ? 100 : 200) + i * 13;
      const baseH = (7.5 + 5.5 * (1 - v * 0.45)) * k * R.range(0.85, 1.15);
      const h = (baseH + 0.24 * baseH * nLoop(t, 3.5, n)) * (0.9 + 0.1 * fl);
      const sx = side * (1.5 + 1.4 * Math.sin(v * 2.2 + n)) + nLoop(t, 2.4, n + 20) * 1.4;
      flameTongue(p, x, y, h, 2.1 * Math.min(1.1, 0.7 + k * 0.35), sx, t, n, H, i % 2 ? BACK_LAYERS : LAYERS);
    }
  }

  // Bottom rim flicker tongues
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const x = -halfW + 3 + u * (halfW * 2 - 6);
    const n = S * 43 + i * 7;
    const h = (5.5 + 3.5 * Math.sin(u * Math.PI)) * k * (0.85 + 0.25 * nLoop(t, 4.1, n));
    flameTongue(p, x, botY + 3, h, 2.0, nLoop(t, 2.8, n + 15) * 1.3, t, n, H, BACK_LAYERS);
  }

  // Rising sparks and embers
  const embColors = [H[1], H[2], H[4], H[6]];
  looped(
    t,
    Math.round(14 * k),
    S + 500,
    (r) => ({
      x: r.range(-halfW - 3, halfW + 3),
      y: r.range(topY - 2, botY - 4),
      vx: r.range(-8, 8),
      vy: -r.range(18, 38),
      life: r.range(0.7, 1.45),
      phase: r.range(0, 6.28),
    }),
    (q, age) => {
      const lifeU = age / q.life;
      const x = q.x + q.vx * age + Math.sin(age * 5 + q.phase) * 2.4;
      const y = q.y + q.vy * age;
      const idx = Math.min(3, Math.floor(lifeU * 4));
      p.dot(x, y, embColors[idx], 1 - lifeU * 0.75);
      if (lifeU < 0.45) p.light(x, y, H[3], 0.22 * (1 - lifeU));
    },
  );

  // Subtle rim glow around top and sides
  p.glow(0, topY - 4, 34 * k, glowC, 0.22 * fl * k);
  p.glow(-halfW, 0, 18 * k, H[3], 0.15 * fl * k);
  p.glow(halfW, 0, 18 * k, H[3], 0.15 * fl * k);
}
