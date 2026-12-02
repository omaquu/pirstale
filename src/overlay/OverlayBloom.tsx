import { wrapEffect } from '@react-three/postprocessing'
import { BlendFunction, BloomEffect } from 'postprocessing'

// Compose the glow with the scene in premultiplied sRGB for browser sources.
// The standard screen blend can produce RGB values larger than alpha outside the meshes.
const fragmentShader = `
  uniform mediump sampler2D map;
  uniform float intensity;

  void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
    float coverage = clamp(src.a, 0.0, 1.0);
    vec3 glow = max(texture2D(map, uv).rgb * intensity, vec3(0.0));
    vec3 litSurface = max(src.rgb / max(coverage, 0.0001), vec3(0.0)) + glow;
    vec3 surfaceSRGB = clamp(sRGBTransferOETF(vec4(litSurface, 1.0)).rgb, 0.0, 1.0);
    vec3 glowSRGB = clamp(sRGBTransferOETF(vec4(glow, 1.0)).rgb, 0.0, 1.0);
    float glowAlpha = min(1.0, max(glowSRGB.r, max(glowSRGB.g, glowSRGB.b)) * 1.12);
    vec3 premultiplied = mix(glowSRGB, surfaceSRGB, coverage);
    dst = vec4(sRGBTransferEOTF(vec4(premultiplied, 1.0)).rgb, mix(glowAlpha, 1.0, coverage));
  }
`

class AlphaBloomEffect extends BloomEffect {
  constructor() {
    super({
      blendFunction: BlendFunction.SRC,
      mipmapBlur: true,
      intensity: 0.53,
      luminanceThreshold: 1.06,
      luminanceSmoothing: 0.1,
      radius: 0.76,
      levels: 6,
    })
    this.setFragmentShader(fragmentShader)
  }
}

export const OverlayBloom = wrapEffect(AlphaBloomEffect)
