export const foregroundCrtShader = `
// Beam: scanline thickness, edge softness, gap darkness and tilt in degrees.
// Mask: RGB triad width in output pixels, phosphor contrast and display gamma.
vec3 pirstaleCrt(vec3 color, vec2 pixel, float amount, vec4 beam, vec3 mask) {
  if (amount <= 0.0) return color;
  float beamY = pixel.y + pixel.x * tan(radians(beam.w));
  float distanceToBeam = abs(fract(beamY / 4.0) * 2.0 - 1.0);
  float edge = 1.0 - beam.x;
  float scanline = smoothstep(edge - beam.y, edge, distanceToBeam);
  float column = floor(mod(floor(pixel.x), mask.x) * (3.0 / mask.x));
  vec3 phosphor = 1.0 - step(vec3(0.5), abs(column - vec3(0.0, 1.0, 2.0)));
  vec3 corrected = mask.z == 1.0 ? color : pow(max(color, vec3(0.0)), vec3(1.0 / mask.z));
  vec3 pattern = (1.0 - mask.y * (1.0 - phosphor)) * (1.0 - beam.z * scanline);
  return mix(color, corrected * pattern, amount);
}
`
