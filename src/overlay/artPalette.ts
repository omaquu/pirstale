export const orderedDitherGLSL = /* glsl */ `
float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  if (x < 0) x += 4;
  if (y < 0) y += 4;
  int idx = x + y * 4;
  float m[16] = float[16](
    0.0, 8.0, 2.0, 10.0,
    12.0, 4.0, 14.0, 6.0,
    3.0, 11.0, 1.0, 9.0,
    15.0, 7.0, 13.0, 5.0
  );
  return (m[idx] + 0.5) / 16.0;
}

// All values are display-space pigment. The centred matrix changes colour only.
vec3 orderedPigment(vec3 c, vec2 cell, float strength, float peakSpan) {
  float t = clamp(strength, 0.0, 1.0);
  float span = peakSpan * t * mix(0.64, 1.0, smoothstep(0.02, 0.38, t));
  return clamp(c + (bayer(cell) - 0.5) * span, 0.0, 1.0);
}
`

export const artPaletteGLSL = /* glsl */ `
${orderedDitherGLSL}

// Dev "Rasterityyli": a look drawn inside each art pixel. c is display-space colour, f the position in the cell.
vec3 rasterLook(vec3 c, vec2 cell, vec2 f, float mode, float k) {
  if (mode < .5 || k <= 0.) return c;
  if (mode < 1.5) return c * (1. - k * .6 * min(step(f.x, .2) + step(f.y, .2), 1.));
  if (mode < 2.5) return c * (1. - k * .5 * mod(cell.y, 2.));
  if (mode < 3.5) {
    float l = dot(c, vec3(.2126, .7152, .0722));
    float ink = 1. - smoothstep(-.08, .08, length(f - .5) - sqrt(max(l, 0.)) * .66);
    return mix(c, c * ink * 1.35, k);
  }
  if (mode < 4.5) {
    float levels = mix(14., 3., k);
    return floor(c * levels + .5) / levels;
  }
  float col = mod(cell.x, 3.);
  vec3 stripe = col < .5 ? vec3(1., .3, .3) : col < 1.5 ? vec3(.3, 1., .3) : vec3(.3, .3, 1.);
  return mix(c, c * stripe * 1.8, k * .75);
}

const vec3 PAL_DF24[24] = vec3[24](
  vec3(0.06, 0.05, 0.10), vec3(0.12, 0.14, 0.24), vec3(0.20, 0.25, 0.40), vec3(0.36, 0.47, 0.68),
  vec3(0.62, 0.76, 0.90), vec3(0.95, 0.94, 0.89), vec3(0.24, 0.14, 0.36), vec3(0.49, 0.32, 0.75),
  vec3(0.78, 0.58, 0.96), vec3(0.18, 0.68, 0.62), vec3(0.34, 0.98, 0.84), vec3(0.84, 0.61, 0.51),
  vec3(0.97, 0.80, 0.71), vec3(0.88, 0.54, 0.57), vec3(0.60, 0.16, 0.24), vec3(0.96, 0.27, 0.46),
  vec3(0.96, 0.31, 0.08), vec3(1.00, 0.58, 0.14), vec3(0.98, 0.79, 0.42), vec3(1.00, 0.95, 0.68),
  vec3(0.25, 0.18, 0.20), vec3(0.44, 0.36, 0.34), vec3(0.75, 0.71, 0.60), vec3(0.95, 0.92, 0.82)
);

const vec3 PAL_SW16[16] = vec3[16](
  vec3(0.10, 0.11, 0.17), vec3(0.36, 0.17, 0.38), vec3(0.69, 0.24, 0.33), vec3(0.94, 0.49, 0.34),
  vec3(1.00, 0.80, 0.46), vec3(0.65, 0.94, 0.44), vec3(0.22, 0.72, 0.39), vec3(0.15, 0.44, 0.47),
  vec3(0.16, 0.21, 0.44), vec3(0.23, 0.36, 0.79), vec3(0.25, 0.65, 0.96), vec3(0.45, 0.94, 0.97),
  vec3(0.96, 0.96, 0.96), vec3(0.58, 0.69, 0.76), vec3(0.34, 0.42, 0.53), vec3(0.20, 0.24, 0.34)
);

const vec3 PAL_PICO8[16] = vec3[16](
  vec3(0.00, 0.00, 0.00), vec3(0.11, 0.17, 0.33), vec3(0.49, 0.15, 0.33), vec3(0.00, 0.53, 0.32),
  vec3(0.67, 0.32, 0.21), vec3(0.37, 0.34, 0.31), vec3(0.76, 0.76, 0.78), vec3(1.00, 0.95, 0.91),
  vec3(1.00, 0.00, 0.30), vec3(1.00, 0.64, 0.00), vec3(1.00, 0.93, 0.15), vec3(0.00, 0.89, 0.21),
  vec3(0.16, 0.68, 1.00), vec3(0.51, 0.46, 0.61), vec3(1.00, 0.47, 0.66), vec3(1.00, 0.80, 0.67)
);

const vec3 PAL_ENDESGA32[32] = vec3[32](
  vec3(0.75, 0.29, 0.18), vec3(0.89, 0.46, 0.22), vec3(0.99, 0.67, 0.29), vec3(0.99, 0.90, 0.52),
  vec3(0.62, 0.85, 0.35), vec3(0.32, 0.69, 0.35), vec3(0.16, 0.47, 0.38), vec3(0.11, 0.28, 0.34),
  vec3(0.09, 0.13, 0.21), vec3(0.18, 0.27, 0.45), vec3(0.24, 0.48, 0.78), vec3(0.37, 0.74, 0.96),
  vec3(0.70, 0.92, 0.99), vec3(1.00, 1.00, 1.00), vec3(0.75, 0.80, 0.86), vec3(0.54, 0.60, 0.70),
  vec3(0.35, 0.41, 0.53), vec3(0.23, 0.27, 0.36), vec3(0.15, 0.16, 0.24), vec3(0.26, 0.16, 0.29),
  vec3(0.45, 0.21, 0.42), vec3(0.71, 0.26, 0.48), vec3(0.93, 0.42, 0.56), vec3(0.99, 0.68, 0.66),
  vec3(0.92, 0.78, 0.65), vec3(0.76, 0.55, 0.44), vec3(0.56, 0.35, 0.29), vec3(0.38, 0.22, 0.20),
  vec3(0.24, 0.15, 0.19), vec3(0.46, 0.14, 0.22), vec3(0.88, 0.21, 0.27), vec3(0.64, 0.46, 0.92)
);

const vec3 PAL_BLOODMOON16[16] = vec3[16](
  vec3(0.05, 0.04, 0.08), vec3(0.13, 0.09, 0.16), vec3(0.24, 0.15, 0.25), vec3(0.40, 0.24, 0.36),
  vec3(0.32, 0.06, 0.12), vec3(0.58, 0.10, 0.18), vec3(0.86, 0.18, 0.28), vec3(0.98, 0.44, 0.42),
  vec3(0.28, 0.24, 0.30), vec3(0.50, 0.46, 0.52), vec3(0.76, 0.73, 0.74), vec3(0.96, 0.93, 0.88),
  vec3(0.54, 0.36, 0.22), vec3(0.82, 0.58, 0.34), vec3(0.96, 0.82, 0.56), vec3(0.42, 0.72, 0.86)
);

const vec3 PAL_CYBERNEON16[16] = vec3[16](
  vec3(0.05, 0.03, 0.12), vec3(0.13, 0.07, 0.26), vec3(0.24, 0.12, 0.44), vec3(0.46, 0.18, 0.74),
  vec3(0.80, 0.16, 0.62), vec3(1.00, 0.28, 0.72), vec3(1.00, 0.62, 0.84), vec3(0.98, 0.96, 1.00),
  vec3(0.08, 0.30, 0.52), vec3(0.10, 0.62, 0.84), vec3(0.24, 0.94, 0.98), vec3(0.66, 1.00, 0.96),
  vec3(0.98, 0.44, 0.16), vec3(1.00, 0.82, 0.22), vec3(0.36, 0.94, 0.48), vec3(0.36, 0.32, 0.48)
);

const vec3 PAL_FROSTBITE16[16] = vec3[16](
  vec3(0.04, 0.06, 0.13), vec3(0.09, 0.14, 0.25), vec3(0.16, 0.26, 0.42), vec3(0.25, 0.42, 0.62),
  vec3(0.38, 0.62, 0.82), vec3(0.58, 0.82, 0.94), vec3(0.80, 0.94, 1.00), vec3(0.97, 0.99, 1.00),
  vec3(0.18, 0.16, 0.32), vec3(0.36, 0.28, 0.54), vec3(0.62, 0.50, 0.80), vec3(0.22, 0.64, 0.62),
  vec3(0.46, 0.92, 0.86), vec3(0.86, 0.66, 0.58), vec3(0.96, 0.82, 0.72), vec3(0.96, 0.74, 0.38)
);

const vec3 PAL_GAMEBOY4[4] = vec3[4](
  vec3(0.06, 0.22, 0.06), vec3(0.19, 0.38, 0.19), vec3(0.54, 0.67, 0.06), vec3(0.61, 0.74, 0.06)
);

vec3 snapDarkFantasy24(vec3 c) {
  vec3 best = PAL_DF24[0];
  float bestD = 1e9;
  for (int i = 0; i < 24; i++) {
    vec3 diff = c - PAL_DF24[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_DF24[i]; }
  }
  return best;
}

vec3 snapSweetie16(vec3 c) {
  vec3 best = PAL_SW16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_SW16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_SW16[i]; }
  }
  return best;
}

vec3 snapPico8(vec3 c) {
  vec3 best = PAL_PICO8[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_PICO8[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_PICO8[i]; }
  }
  return best;
}

vec3 snapEndesga32(vec3 c) {
  vec3 best = PAL_ENDESGA32[0];
  float bestD = 1e9;
  for (int i = 0; i < 32; i++) {
    vec3 diff = c - PAL_ENDESGA32[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_ENDESGA32[i]; }
  }
  return best;
}

vec3 snapBloodmoon16(vec3 c) {
  vec3 best = PAL_BLOODMOON16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_BLOODMOON16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_BLOODMOON16[i]; }
  }
  return best;
}

vec3 snapCyberneon16(vec3 c) {
  vec3 best = PAL_CYBERNEON16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_CYBERNEON16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_CYBERNEON16[i]; }
  }
  return best;
}

vec3 snapFrostbite16(vec3 c) {
  vec3 best = PAL_FROSTBITE16[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 diff = c - PAL_FROSTBITE16[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = PAL_FROSTBITE16[i]; }
  }
  return best;
}

vec3 snapGameboy4(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  if (l < 0.25) return PAL_GAMEBOY4[0];
  if (l < 0.52) return PAL_GAMEBOY4[1];
  if (l < 0.78) return PAL_GAMEBOY4[2];
  return PAL_GAMEBOY4[3];
}

vec3 applyArtPalette(vec3 c, float uPaletteMode) {
    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) {
      c = floor(c * 128.0 + 0.5) / 128.0;
    } else if (uPaletteMode >= 1.5 && uPaletteMode < 2.5) {
      c = floor(c * 32.0 + 0.5) / 32.0;
    } else if (uPaletteMode >= 2.5 && uPaletteMode < 3.5) {
      c = snapDarkFantasy24(c);
    } else if (uPaletteMode >= 3.5 && uPaletteMode < 4.5) {
      c = snapSweetie16(c);
    } else if (uPaletteMode >= 4.5 && uPaletteMode < 5.5) {
      c = snapPico8(c);
    } else if (uPaletteMode >= 5.5 && uPaletteMode < 6.5) {
      c = snapEndesga32(c);
    } else if (uPaletteMode >= 6.5 && uPaletteMode < 7.5) {
      c = snapBloodmoon16(c);
    } else if (uPaletteMode >= 7.5 && uPaletteMode < 8.5) {
      c = snapCyberneon16(c);
    } else if (uPaletteMode >= 8.5 && uPaletteMode < 9.5) {
      c = snapFrostbite16(c);
    } else if (uPaletteMode >= 9.5) {
      c = snapGameboy4(c);
    }

  return c;
}

// Keep indexed palettes exact: displace the input, then choose the nearest swatch.
vec3 stylePigment(vec3 c, vec2 cell, float strength, float palette) {
  // Pelaajahahmo.html uses the linear, low-contrast Bayer variant on the hero.
  float amount = clamp(strength, 0.0, 1.0) * 0.037;
  return applyArtPalette(clamp(c + (bayer(cell) - 0.5) * amount, 0.0, 1.0), palette);
}
`
