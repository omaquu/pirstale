// Shared by the art layers, the actor composite and the Myrskymeri raid page (scripts/myrskymeri-render-settings.mjs).
// Modes: 0 none, 1 LCD grid, 2 scanlines, 3 halftone, 4 posterize, 5 RGB stripes.
export const rasterLookShader = `
// The raster pattern follows its own screen grid of cellPx device pixels (at least 2), not the art pixels,
// so it shows the same at any pixel size and survives a whole-frame resample.
vec3 rasterLook(vec3 c, float mode, float k, float cellPx) {
  vec2 grid = gl_FragCoord.xy / max(cellPx, 2.);
  vec2 cell = floor(grid), f = fract(grid);
  if (mode < .5 || k <= 0.) return c;
  if (mode < 1.5) return c * (1. - k * .7 * min(step(f.x, .25) + step(f.y, .25), 1.));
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
`
