import { useEffect, useMemo } from 'react'
import { BlendFunction, Effect } from 'postprocessing'
import { Uniform, Vector3, Vector4 } from 'three'
import { getDevRenderSettings } from './devRenderSettings'
import { foregroundCrtShader } from './foregroundCrtShader.mjs'

const fragmentShader = `
  uniform float strength;
  uniform vec4 crtBeam;
  uniform vec3 crtMask;
  ${foregroundCrtShader}

  void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
    float amount = strength * clamp(src.a, 0.0, 1.0);
    dst = src;
    if (amount > 0.0) {
      vec3 display = clamp(sRGBTransferOETF(src).rgb / src.a, 0.0, 1.0);
      vec3 filtered = pirstaleCrt(display, gl_FragCoord.xy, amount, crtBeam, crtMask);
      dst = sRGBTransferEOTF(vec4(filtered * src.a, src.a));
    }
  }
`

class ForegroundCrtEffect extends Effect {
  private strength = new Uniform(0)
  private beam = new Uniform(new Vector4())
  private mask = new Uniform(new Vector3())

  constructor() {
    super('ForegroundCrt', fragmentShader, { blendFunction: BlendFunction.SRC })
    this.uniforms.set('strength', this.strength)
    this.uniforms.set('crtBeam', this.beam)
    this.uniforms.set('crtMask', this.mask)
  }

  update() {
    const settings = getDevRenderSettings()
    this.strength.value = settings.crtStrength
    this.beam.value.set(settings.crtScanlineThickness, settings.crtBeamSoftness, settings.crtBeamIntensity, settings.crtBeamTangent)
    this.mask.value.set(settings.crtMaskWidth, settings.crtMaskStrength, settings.crtGamma)
  }
}

export function ForegroundCrt() {
  const effect = useMemo(() => new ForegroundCrtEffect(), [])
  useEffect(() => () => effect.dispose(), [effect])

  return <primitive object={effect} />
}
