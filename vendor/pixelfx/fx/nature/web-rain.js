import { fit, clamp, TAU, WHITE, rng } from "../../core/index.js";

export const meta = {
  name: "Web rain",
  desc: "Sticky silver-white spiderwebs and trailing gossamer silk strands raining down from the sky onto the arena floor.",
  tags: ["web", "spider", "rain", "falling", "silk", "aoe"],
  size: [152, 168],
  origin: [76, 152],
  duration: 1.55,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#243154", "#465e8a", "#7aa6cc", "#a8d4f0", "#d4eeff", "#eef9ff", "#ffffff"],
    seed: 19,
  },
};

function drawMiniWeb(p, cx, cy, r, C, alpha) {
  const spokes = 6;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    p.line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, C[5], alpha * 0.9);
  }
  for (const ring of [0.48, 0.88]) {
    const rr = r * ring;
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * TAU;
      const a1 = ((i + 1) / spokes) * TAU;
      p.line(
        cx + Math.cos(a0) * rr,
        cy + Math.sin(a0) * rr,
        cx + Math.cos(a1) * rr,
        cy + Math.sin(a1) * rr,
        WHITE,
        alpha * 0.78,
      );
    }
  }
  p.glow(cx, cy, r * 1.4, C[3], alpha * 0.25);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const D = meta.duration;
  const r = rng((o.seed || 19) * 31 + 7);
  const count = 15;

  for (let i = 0; i < count; i++) {
    const startT = r.range(0, 0.58);
    const fallDur = r.range(0.46, 0.72);
    const xBase = r.range(-64, 64);
    const swayFreq = r.range(4, 8);
    const swayAmp = r.range(2.5, 6.5);
    const swayPh = r.range(0, TAU);
    const webRad = r.range(5.5, 9.5);
    const tailLen = r.range(20, 38);
    const endY = r.range(-10, 8);

    const age = t - startT;
    if (age < 0) continue;

    if (age < fallDur) {
      const u = age / fallDur;
      // Accelerating gravity drop from high above the arena (-148) down to ground (endY)
      const ease = u * u * 0.55 + u * 0.45;
      const y = -148 + (endY - -148) * ease;
      const x = xBase + Math.sin(age * swayFreq + swayPh) * swayAmp * (1 - u * 0.5);
      const fadeIn = clamp(age / 0.08, 0, 1);

      // Long trailing silvery-white silk strand stretching upward into the sky
      p.line(
        x - swayAmp * 0.15,
        Math.max(-150, y - tailLen),
        x,
        y,
        (k) => (k > 0.7 ? WHITE : k > 0.35 ? C[5] : C[3]),
        (k) => k * fadeIn * 0.92,
      );
      // Secondary wavy gossamer filament
      p.line(
        x + 2.5,
        Math.max(-150, y - tailLen * 0.72),
        x + 1,
        y - 2,
        C[4],
        fadeIn * 0.55,
      );
      // Mini spiderweb parachute net dropping down
      drawMiniWeb(p, x, y, webRad * (0.75 + 0.3 * u), C, fadeIn);
      p.disc(x, y, 2.2, WHITE, fadeIn * 0.95);
    } else {
      // Sticky web splat spreading across the floor on impact!
      const sAge = age - fallDur;
      const sDur = 0.52;
      if (sAge < sDur) {
        const k = sAge / sDur;
        const alpha = (1 - k) * (1 - k * 0.35);
        const splatR = webRad * (1.1 + k * 0.95);
        // Squashed 45-deg perspective ground web splatter
        const spokes = 6;
        for (let s = 0; s < spokes; s++) {
          const a = (s / spokes) * TAU + swayPh * 0.2;
          p.line(xBase, endY, xBase + Math.cos(a) * splatR, endY + Math.sin(a) * splatR * 0.46, WHITE, alpha * 0.9);
        }
        p.ellipse(xBase, endY, splatR * 0.78, splatR * 0.34, C[5], alpha * 0.42);
        p.glow(xBase, endY, splatR * 1.15, C[3], alpha * 0.28);
      }
    }
  }

  // Soft misty silver cobweb shimmer high in the sky during the rain
  if (t < D * 0.72) {
    const skyA = Math.sin(clamp(t / (D * 0.72), 0, 1) * Math.PI) * 0.22;
    p.glow(0, -130, 56, C[4], skyA);
  }
}
