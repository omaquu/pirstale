export const foregroundVhsShader = `
float vhsHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 vhsSignal(vec2 uv, vec3 fallback) {
  vec4 sampleColor = sampleVhsSource(clamp(uv, 0.0, 1.0));
  return mix(fallback, sampleColor.rgb, smoothstep(.08, .68, sampleColor.a));
}

vec3 pirstaleVhs(vec3 color, vec2 uv, vec2 pixel, float texelWidth, float seconds, float amount) {
  float frame = floor(seconds * 24.0);
  float row = floor(pixel.y);
  float tracking = pow(.5 + .5 * sin(uv.y * 8.0 + seconds * .85), 18.0);
  float jitter = vhsHash(vec2(floor(row / 3.0), frame)) - .5;
  float wobble = sin(uv.y * 27.0 + seconds * 2.8) * .7 + jitter * (.55 + tracking * 4.0);
  float split = 1.0 + 4.0 * amount;
  vec2 shifted = uv + vec2(wobble * texelWidth * amount, 0.0);
  vec2 fringe = vec2(split * texelWidth, 0.0);
  vec3 reference = vhsSignal(uv, color);
  vec3 signal = vec3(vhsSignal(shifted - fringe, reference).r,
                     vhsSignal(shifted, reference).g,
                     vhsSignal(shifted + fringe, reference).b);
  float grain = vhsHash(vec2(floor(pixel.x * .5), row + frame * 71.0)) - .5;
  float lineNoise = jitter * tracking * .024;
  float luma = dot(color, vec3(.299, .587, .114));
  vec3 tape = (signal - reference) * .82 + (vec3(luma) - color) * .08;
  tape += grain * (.038 + tracking * .028) + lineNoise;
  return clamp(color + tape * amount, 0.0, 1.0);
}
`
