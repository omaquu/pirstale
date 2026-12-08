export const foregroundCrtShader = `
vec3 pirstaleCrt(vec3 color, vec2 pixel, float amount) {
  if (amount <= 0.0) return color;
  float scanline = smoothstep(0.18, 0.84, abs(fract(pixel.y / 4.0) * 2.0 - 1.0));
  float column = mod(floor(pixel.x), 3.0);
  vec3 phosphor = 1.0 - step(vec3(0.5), abs(column - vec3(0.0, 1.0, 2.0)));
  vec3 mask = (0.96 + 0.04 * phosphor) * (1.0 - 0.28 * scanline);
  return color * mix(vec3(1.0), mask, amount);
}
`
