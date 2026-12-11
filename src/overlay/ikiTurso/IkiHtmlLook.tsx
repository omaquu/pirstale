import { createContext, useEffect, useMemo } from 'react'
import { Uniform, Vector2, type WebGLRenderer } from 'three'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { artPaletteGLSL } from '../artPalette'
import { adaptivePixelDimensions, getDevRenderSettings, isMeripoytaRenderProfile, PALETTE_INDEX } from '../devRenderSettings'
import { createIkiReferencePalette } from './IkiReferencePalette'

export const IkiHtmlArtContext = createContext(false)

export function ikiHtmlRaster(width: number, height: number, maxTextureSize: number) {
  const cfg = getDevRenderSettings()
  const supersample = cfg.supersample2x ? 2 : 1
  const table = isMeripoytaRenderProfile()
  if (cfg.adaptivePixels && !table) return adaptivePixelDimensions(width,height,maxTextureSize,supersample,cfg.pixelSize)
  const limit = Math.floor(maxTextureSize / supersample)
  const referenceRows = Math.min(table ? 520 : 448,Math.round(height*.67))
  const targetRows=table && !cfg.adaptivePixels ? height/Math.max(1,cfg.pixelSize) : referenceRows*2/Math.max(1,cfg.pixelSize)
  const rows = Math.max(1,Math.min(limit,Math.round(targetRows)))
  const cols = Math.max(1,Math.min(1920,Math.round(rows*width/Math.max(1,height)),limit))
  return { cols, rows }
}

// Compose with the standalone tabletop's glow, Bayer dither and display-space palette.
const fragmentShader = /* glsl */ `
precision highp sampler3D;
uniform sampler3D sourcePalette;
uniform vec2 sourceGrid;
uniform vec2 sourceColorGrade;
uniform float sourceDither, paletteMode, hardPixel;
uniform bool opaqueBackground;
${artPaletteGLSL}

vec4 readSourceCell(vec2 cell) {
  vec2 sampleUv = (clamp(cell,vec2(0.),sourceGrid-1.)+.5)/sourceGrid;
  vec4 raw = texture2D(inputBuffer,sampleUv);
  vec3 c = sRGBTransferOETF(vec4(max(raw.rgb / max(raw.a,.0001),vec3(0.)),1.)).rgb;
  const vec3 background = vec3(.055,.084,.144);
  return vec4(opaqueBackground ? mix(background,c,raw.a) : c, raw.a);
}

void mainImage(const in vec4 src, const in vec2 uv, out vec4 dst) {
  vec2 raster = uv*sourceGrid;
  vec2 cell = floor(raster);
  vec4 source = readSourceCell(cell);
  if (hardPixel < .5) {
    vec2 sampleAt = raster-.5;
    vec2 base = floor(sampleAt), weight = fract(sampleAt);
    source = mix(
      mix(readSourceCell(base),readSourceCell(base+vec2(1.,0.)),weight.x),
      mix(readSourceCell(base+vec2(0.,1.)),readSourceCell(base+vec2(1.)),weight.x),weight.y);
  }
  vec3 c = source.rgb;
  float jump = max(1.,floor(sourceGrid.y/250.));
  vec3 glow = (readSourceCell(cell+vec2(-jump,-jump)).rgb+readSourceCell(cell+vec2(jump,-jump)).rgb+
    readSourceCell(cell+vec2(-jump,jump)).rgb+readSourceCell(cell+vec2(jump,jump)).rgb)*.25;
  c += max(glow-.49,0.)*.24;
  vec2 radial = uv*2.-1.;
  c *= 1.-.19*smoothstep(.34,1.52,dot(radial,radial));
  c = max(c-.021,0.)*vec3(1.03,1.01,1.05)*1.07;
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,sourceColorGrade.y)*sourceColorGrade.x;
  float noise = (bayer(cell)-.5)*pow(clamp(sourceDither,0.,1.),.68)*source.a;
  c = clamp(c+noise*.17,0.,1.);
  if (paletteMode < 0.) c = texture(sourcePalette,c*(31./32.)+(.5/32.)).rgb;
  else c = applyArtPalette(c,paletteMode);
  c = clamp(c+noise*.018,0.,1.);
  float coverage = opaqueBackground ? 1.0 : source.a;
  dst = sRGBTransferEOTF(vec4(c*coverage,coverage));
}
`

class IkiHtmlEffect extends Effect {
  private size = new Vector2()
  private lookup = createIkiReferencePalette()

  constructor(opaqueBackground: boolean) {
    super('Iki-Turso HTML', fragmentShader, {
      attributes: EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string,Uniform>([
        ['sourcePalette',new Uniform(null)], ['sourceGrid',new Uniform(new Vector2(1,1))],
        ['sourceDither',new Uniform(.34)], ['paletteMode',new Uniform(-1)],
        ['hardPixel',new Uniform(1)], ['opaqueBackground',new Uniform(opaqueBackground)],
        ['sourceColorGrade',new Uniform(new Vector2(1,1))],
      ]),
    })
    this.uniforms.get('sourcePalette')!.value = this.lookup
  }

  update(renderer: WebGLRenderer) {
    renderer.getSize(this.size)
    const {cols, rows} = ikiHtmlRaster(this.size.x,this.size.y,renderer.capabilities.maxTextureSize)
    const cfg = getDevRenderSettings()
    // The table raster style's strength fades the whole-frame look in and out.
    this.blendMode.opacity.value = cfg.tableRasterStyle === 'iki' ? cfg.tableRasterStrength : 1
    this.uniforms.get('sourceGrid')!.value.set(cols,rows)
    this.uniforms.get('sourceColorGrade')!.value.set(isMeripoytaRenderProfile()?cfg.brightness:1,isMeripoytaRenderProfile()?cfg.saturation:1)
    this.uniforms.get('sourceDither')!.value = cfg.tableDither ? cfg.tableDitherStrength : 0
    this.uniforms.get('paletteMode')!.value = cfg.paletteEnabled ? PALETTE_INDEX[cfg.palette] : -1
    this.uniforms.get('hardPixel')!.value = Number(cfg.hardPixel)
  }

  dispose() {
    this.lookup.dispose()
    super.dispose()
  }
}

export function IkiHtmlLook({ opaqueBackground = false }: { opaqueBackground?: boolean }) {
  const effect = useMemo(() => new IkiHtmlEffect(opaqueBackground), [opaqueBackground])
  useEffect(() => () => effect.dispose(), [effect])
  return <primitive object={effect} />
}
