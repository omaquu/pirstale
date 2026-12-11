// Dev setting "Rasterityyli": a screen-space raster look over the finished frame, before VHS and CRT.
// It works on every view (raid arenas including Iki-Turso, the Casino and the halls), whatever
// pipeline drew the scene. The cell size is in screen pixels.
import { useEffect, useMemo } from 'react'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { Uniform } from 'three'
import { getDevRenderSettings, RASTER_STYLE_INDEX, useRenderSetting } from './devRenderSettings'

const fragmentShader = /* glsl */ `
uniform float styleMode, strength, cellSize;

vec3 displayAt(vec2 uv) {
  vec4 s = texture2D(inputBuffer, uv);
  return clamp(sRGBTransferOETF(vec4(s.rgb / max(s.a, .0001), 1.)).rgb, 0., 1.);
}

void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
  dst = src;
  if (src.a <= .001) return;
  vec2 px = uv * resolution;
  vec2 cell = floor(px / cellSize);
  vec2 f = fract(px / cellSize);
  vec3 c = clamp(sRGBTransferOETF(vec4(src.rgb / src.a, 1.)).rgb, 0., 1.);
  float k = strength;
  if (styleMode < 1.5) {
    // LCD: a dark gap between the cells.
    float gap = min(step(f.x, .2) + step(f.y, .2), 1.);
    c *= 1. - k * .6 * gap;
  } else if (styleMode < 2.5) {
    c *= 1. - k * .5 * mod(cell.y, 2.);
  } else if (styleMode < 3.5) {
    // Halftone: one round ink dot per cell, sized by the cell's brightness.
    vec3 cellColor = displayAt((cell + .5) * cellSize / resolution);
    float l = dot(cellColor, vec3(.2126, .7152, .0722));
    float ink = 1. - smoothstep(-.08, .08, length(f - .5) - sqrt(l) * .66);
    c = mix(c, cellColor * ink * 1.35, k);
  } else if (styleMode < 4.5) {
    float levels = mix(14., 3., k);
    c = floor(c * levels + .5) / levels;
  } else {
    // RGB stripes, like an old monitor's phosphor columns.
    float col = mod(floor(px.x / max(1., cellSize / 3.)), 3.);
    vec3 stripe = col < .5 ? vec3(1., .3, .3) : col < 1.5 ? vec3(.3, 1., .3) : vec3(.3, .3, 1.);
    c = mix(c, c * stripe * 1.8, k * .75);
  }
  dst = sRGBTransferEOTF(vec4(clamp(c, 0., 1.) * src.a, src.a));
}
`

class RasterStyleEffect extends Effect {
  private mode = new Uniform(0)
  private amount = new Uniform(.5)
  private cell = new Uniform(4)

  constructor() {
    super('RasterStyle', fragmentShader, { blendFunction: BlendFunction.SRC, attributes: EffectAttribute.CONVOLUTION })
    this.uniforms.set('styleMode', this.mode)
    this.uniforms.set('strength', this.amount)
    this.uniforms.set('cellSize', this.cell)
  }

  update() {
    const cfg = getDevRenderSettings()
    this.mode.value = RASTER_STYLE_INDEX[cfg.rasterStyle] ?? 0
    this.amount.value = cfg.rasterStrength
    this.cell.value = Math.max(2, cfg.rasterCellSize * (window.devicePixelRatio || 1))
  }
}

/** Add inside an EffectComposer, before VHS and CRT. Renders nothing while the style is off. */
export function RasterStyle() {
  const style = useRenderSetting('rasterStyle')
  const effect = useMemo(() => new RasterStyleEffect(), [])
  useEffect(() => () => effect.dispose(), [effect])
  return style === 'none' ? <></> : <primitive object={effect} />
}
