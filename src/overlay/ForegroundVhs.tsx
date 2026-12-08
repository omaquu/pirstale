import { useEffect, useMemo } from 'react'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { Uniform } from 'three'
import { getDevRenderSettings } from './devRenderSettings'
import { foregroundVhsShader } from './foregroundVhsShader.mjs'

const fragmentShader = `
  uniform float vhsStrength;
  uniform bool vhsStill;

  vec4 sampleVhsSource(vec2 uv) {
    vec4 raw = texture2D(inputBuffer, uv);
    return vec4(clamp(sRGBTransferOETF(raw).rgb / max(raw.a, .0001), 0.0, 1.0), raw.a);
  }

  ${foregroundVhsShader}

  void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
    float amount = vhsStrength * clamp(src.a, 0.0, 1.0);
    dst = src;
    if (amount > 0.0) {
      vec3 display = clamp(sRGBTransferOETF(src).rgb / src.a, 0.0, 1.0);
      vec3 tape = pirstaleVhs(display, uv, gl_FragCoord.xy, texelSize.x, vhsStill ? 0.0 : time, amount);
      dst = sRGBTransferEOTF(vec4(tape * src.a, src.a));
    }
  }
`

class ForegroundVhsEffect extends Effect {
  private strength = new Uniform(0)

  constructor(reducedMotion: boolean) {
    super('ForegroundVhs', fragmentShader, {
      // Sample the arena after bloom, in its own composer pass.
      attributes: EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.SRC,
    })
    this.uniforms.set('vhsStrength', this.strength)
    this.uniforms.set('vhsStill', new Uniform(reducedMotion))
  }

  update() {
    const settings = getDevRenderSettings()
    this.strength.value = settings.vhsEnabled ? settings.vhsStrength : 0
  }
}

export function ForegroundVhs({ reducedMotion }: { reducedMotion: boolean }) {
  const effect = useMemo(() => new ForegroundVhsEffect(reducedMotion), [reducedMotion])
  useEffect(() => () => effect.dispose(), [effect])
  return <primitive object={effect} />
}
