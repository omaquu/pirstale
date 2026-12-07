// Distance is measured in the authored Meripoyta scene's units.
export const beaconAmbientGLSL = `
vec3 beaconAmbient(vec2 offset, float lampGain) {
  float falloff = 1. - smoothstep(1.6, 8.0, length(offset));
  return vec3(.064, .034, .012) * falloff * lampGain;
}
`
