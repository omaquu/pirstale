import { useEffect, useMemo } from 'react'
import { BlendFunction, Effect } from 'postprocessing'
import { Uniform } from 'three'
import { useRenderSetting } from './devRenderSettings'
import { foregroundCrtShader } from './foregroundCrtShader.mjs'

const fragmentShader = `
  uniform float strength;
  ${foregroundCrtShader}

  void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
    float amount = strength * clamp(src.a, 0.0, 1.0);
    dst = src;
    if (amount > 0.0) {
      vec3 display = sRGBTransferOETF(src).rgb;
      dst = sRGBTransferEOTF(vec4(pirstaleCrt(display, gl_FragCoord.xy, amount), src.a));
    }
  }
`

export function ForegroundCrt() {
  const strength = useRenderSetting('crtStrength')
  const amount = useMemo(() => new Uniform(0), [])
  const effect = useMemo(() => new Effect('ForegroundCrt', fragmentShader, {
    blendFunction: BlendFunction.SRC,
    uniforms: new Map([['strength', amount]]),
  }), [amount])

  useEffect(() => { amount.value = strength }, [amount, strength])
  useEffect(() => () => effect.dispose(), [effect])

  return <primitive object={effect} />
}
