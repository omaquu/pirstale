export const legendaryFoilShader = /* glsl */ `
vec3 lightLegendaryFoil(vec3 color, vec2 uv, float edge, float viewAngle) {
  // Fade individual grains at raid-table distances to avoid subpixel flicker.
  vec2 grainUv = uv * vec2(256.0, 360.0);
  vec2 footprint = fwidth(grainUv);
  float rim = 1.0 - smoothstep(0.019, 0.04, edge);
  float paper = max(1.0 - smoothstep(0.35, 0.39, uv.y), smoothstep(0.86, 0.95, uv.y)) * 0.23;
  float coating = max(rim, paper);
  if (coating <= 0.0) return color;

  float detail = 1.0 - smoothstep(0.7, 1.7, max(footprint.x, footprint.y));
  float grain = fract(52.9829189 * fract(dot(floor(grainUv), vec2(0.06711056, 0.00583715))));
  float phase = viewAngle * 8.0 + grain * 19.0;
  float sparkle = mix(0.12, pow(grain, 7.0) * (0.30 + 0.70 * pow(max(0.0, cos(phase)), 3.0)), detail);
  vec2 light = (uv - vec2(0.5 + viewAngle * 0.65, 0.62 - viewAngle * 0.22)) * vec2(1.8, 2.4);
  float reflection = exp(-dot(light, light));
  float strength = coating * (0.055 + 0.20 * reflection + sparkle * (0.38 + 0.42 * reflection));
  return mix(color, vec3(1.0, 0.86, 0.63), strength);
}
`
