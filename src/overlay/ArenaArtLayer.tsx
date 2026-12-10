import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  Color, DepthTexture, GLSL3, Group, HalfFloatType, LinearFilter, NearestFilter, Scene,
  ShaderMaterial, UnsignedIntType, Vector2, WebGLRenderTarget, type Object3D,
} from 'three'
import { artPaletteGLSL } from './artPalette'
import { adaptivePixelDimensions, getDevRenderSettings, isMeripoytaRenderProfile, PALETTE_INDEX, RASTER_STYLE_INDEX } from './devRenderSettings'
import { IkiHtmlArtContext, ikiHtmlRaster } from './ikiTurso/IkiHtmlLook'

const vertexShader = /* glsl */ `
out vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`
const fragmentShader = /* glsl */ `
precision highp float;
uniform sampler2D tColor, tDepth;
uniform bool uSolidSurface;
uniform vec2 uArtRes, uRenderRes;
uniform float uDepthRange, uPixel, uDither, uPalette, uBrightness, uSaturation, uOutline, uCrease, uSupersample, uRasterStyle, uRasterStrength;
in vec2 vUv;
out vec4 fragColor;
${artPaletteGLSL}

// The colour sample at the cell centre is the exact box average of its 2x2 subpixels.
float surfaceDepth(vec2 uv) {
  if (uSupersample < 1.5) return texture(tDepth,uv).r;
  vec2 h = .5/uRenderRes;
  return min(min(texture(tDepth,uv-h).r,texture(tDepth,uv+h).r),
             min(texture(tDepth,uv+vec2(h.x,-h.y)).r,texture(tDepth,uv+vec2(-h.x,h.y)).r));
}
vec4 sampleColor(vec2 uv) {
  if (uPixel > .5 || uSupersample < 1.5) return texture(tColor,uv);
  vec2 h = .5/uRenderRes;
  return .25*(texture(tColor,uv-h)+texture(tColor,uv+h)
    +texture(tColor,uv+vec2(h.x,-h.y))+texture(tColor,uv+vec2(-h.x,h.y)));
}
float crease(vec2 uv,vec2 stepUV,float centerDepth,vec3 centerColor) {
  vec4 a=texture(tColor,uv+stepUV),b=texture(tColor,uv-stepUV);
  if(min(a.a,b.a)<.5) return 0.;
  float za=surfaceDepth(uv+stepUV),zb=surfaceDepth(uv-stepUV);
  // A planar slope cancels. Curved folds, overlapping ribs and raised masonry stay visible.
  float ridge=max(0.,za+zb-2.*centerDepth)*uDepthRange;
  float mid=dot(centerColor,vec3(.2126,.7152,.0722));
  float neighbors=dot(.5*(a.rgb/a.a+b.rgb/b.a),vec3(.2126,.7152,.0722));
  float seam=smoothstep(.018,.10,neighbors-mid);
  return max(smoothstep(.016,.095,ridge),.64*seam);
}
// Optional raster looks drawn inside each art pixel.
vec3 rasterStyle(vec3 c, vec2 cell) {
  if (uRasterStyle < .5) return c;
  vec2 f = fract(vUv*uArtRes);
  float k = uRasterStrength;
  if (uRasterStyle < 1.5) {
    // LCD: a dark gap between the cells.
    float gap = step(f.x, .18) + step(f.y, .18);
    return c * (1. - k * .55 * min(gap, 1.));
  }
  if (uRasterStyle < 2.5) return c * (1. - k * .45 * mod(cell.y, 2.));
  if (uRasterStyle < 3.5) {
    // Halftone: a round ink dot per cell whose size follows brightness.
    float l = dot(c, vec3(.2126,.7152,.0722));
    float dotMask = 1. - smoothstep(-.06, .06, length(f - .5) - sqrt(l) * .62);
    return mix(c, c * dotMask * 1.35, k);
  }
  if (uRasterStyle < 4.5) {
    float levels = mix(12., 3., k);
    return floor(c * levels + .5) / levels;
  }
  // RGB stripes, like an old monitor's phosphor columns.
  float col = mod(cell.x, 3.);
  vec3 stripe = col < .5 ? vec3(1.,.35,.35) : col < 1.5 ? vec3(.35,1.,.35) : vec3(.35,.35,1.);
  return mix(c, c * stripe * 1.7, k * .7);
}

void main(){
  vec2 cell=floor(vUv*uArtRes);
  vec2 uv=uPixel>.5 ? (cell+.5)/uArtRes : vUv;
  vec4 pigment=sampleColor(uv);
  if(pigment.a<.025) discard;
  float depth=surfaceDepth(uv);
  vec3 linearColor=pigment.rgb/max(pigment.a,.001);
  vec3 c=pow(max(linearColor*uBrightness,vec3(0.)),vec3(1./2.2));
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uSaturation);
  c=stylePigment(c,cell,uDither*pigment.a,uPalette);
  c=rasterStyle(c,cell);
  if(uOutline>0. || uCrease>0.) {
    vec2 dx=vec2(1./uArtRes.x,0.),dy=vec2(0.,1./uArtRes.y);
    float cover=min(min(texture(tColor,uv+dx).a,texture(tColor,uv-dx).a),
                    min(texture(tColor,uv+dy).a,texture(tColor,uv-dy).a));
    float edge=pigment.a*smoothstep(.15,.80,pigment.a-cover);
    float fold=0.;
    if (uCrease>0.) fold=max(crease(uv,dx,depth,linearColor),crease(uv,dy,depth,linearColor));
    c*=1.-.94*max(edge*uOutline,fold*uCrease);
  }
  float coverage=uSolidSurface ? mix(pigment.a,1.,smoothstep(.48,.82,pigment.a)) : pigment.a;
  fragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),coverage);
  gl_FragDepth=depth;
}
`

/** 'dealer' is the Casino dealer: a boss-style layer with its own pixel size and dither. */
export type ArenaLayer = 'boss' | 'table' | 'actors' | 'dealer'
const ArtContents = createContext<Scene | null>(null)
export const useArtContents = () => useContext(ArtContents) !== null
export function useArtHostScene() {
  const parent = useContext(ArtContents)
  const scene = useThree(state => state.scene)
  return parent ?? scene
}

export function isVisibleInScene(object: Object3D | null) {
  for (let node = object; node; node = node.parent) {
    if (!node.visible) return false
  }
  return object !== null
}

/** Resolve colors after Gaussian blending so palette colors and ink lines belong to the visible surface. */
export function ArenaArtLayer({ children, kind, renderOrder, solidSurface = kind === 'actors' }: {
  children: ReactNode
  kind: ArenaLayer
  renderOrder: number
  solidSurface?: boolean
}) {
  const hostScene = useArtHostScene()
  const htmlLook = useContext(IkiHtmlArtContext)
  const anchor = useRef<Group>(null)
  const contents = useRef<Group>(null)
  const scene = useMemo(() => new Scene(), [])
  const previousClear = useMemo(() => new Color(), [])
  const buffer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter,
      depthTexture: new DepthTexture(1, 1, UnsignedIntType),
    })
    target.depthTexture!.minFilter = target.depthTexture!.magFilter = NearestFilter
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, glslVersion: GLSL3, transparent: true, depthTest: true, depthWrite: true,
      uniforms: {
        tColor: { value: target.texture }, tDepth: { value: target.depthTexture },
        uSolidSurface: { value: false }, uDepthRange: { value: 1 }, uArtRes: { value: new Vector2() }, uRenderRes: { value: new Vector2() },
        uPixel: { value: 1 }, uSupersample: { value: 1 }, uPalette: { value: 0 }, uDither: { value: 0 },
        uBrightness: { value: 1 }, uSaturation: { value: 1 }, uOutline: { value: 0 }, uCrease: { value: 0 }, uRasterStyle: { value: 0 }, uRasterStrength: { value: .5 },
      },
    })
    return { target, material }
  }, [])

  useEffect(() => () => {
    buffer.target.dispose()
    buffer.material.dispose()
  }, [buffer])

  useFrame(({ gl, camera, size }) => {
    if (!anchor.current || !contents.current || !isVisibleInScene(anchor.current)) return
    anchor.current.updateWorldMatrix(true, false)
    contents.current.matrix.copy(anchor.current.matrixWorld)
    contents.current.matrixWorldNeedsUpdate = true
    const cfg = getDevRenderSettings()
    const table = kind === 'table'
    const dealer = kind === 'dealer'
    const pixelSize = table ? cfg.tablePixelate ? cfg.tablePixelSize : 1 : dealer ? cfg.dealerPixelate ? cfg.dealerPixelSize : 1 : cfg.pixelSize
    const supersample = cfg.supersample2x ? 2 : 1
    const ratio = gl.getPixelRatio()
    // Native table detail follows the actual drawing buffer, including adaptive resolution.
    const native = (table && !cfg.tablePixelate) || (dealer && !cfg.dealerPixelate) ? ratio : Math.min(1,ratio)
    const limit = gl.capabilities.maxTextureSize / supersample
    const scale = Math.min(native / pixelSize,limit/Math.max(1,size.width,size.height))
    const {cols,rows} = htmlLook
      ? ikiHtmlRaster(size.width,size.height,gl.capabilities.maxTextureSize)
      : (table ? cfg.tablePixelate && cfg.tableAdaptivePixels : dealer ? false : cfg.adaptivePixels)
        ? adaptivePixelDimensions(size.width,size.height,gl.capabilities.maxTextureSize,supersample,pixelSize)
        : {cols:Math.max(1,Math.round(size.width*scale)),rows:Math.max(1,Math.round(size.height*scale))}
    const w = cols * supersample, h = rows * supersample
    const { target, material } = buffer
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    const uniforms = material.uniforms
    uniforms.uSolidSurface.value = solidSurface
    uniforms.uDepthRange.value = camera.far - camera.near
    uniforms.uArtRes.value.set(cols, rows)
    uniforms.uRenderRes.value.set(w, h)
    uniforms.uPixel.value = Number(cfg.hardPixel && (htmlLook || (table ? cfg.tablePixelate : dealer ? cfg.dealerPixelate : true)))
    uniforms.uSupersample.value = supersample
    uniforms.uRasterStyle.value = RASTER_STYLE_INDEX[cfg.rasterStyle] ?? 0
    uniforms.uRasterStrength.value = cfg.rasterStrength
    uniforms.uPalette.value = !htmlLook && cfg.paletteEnabled ? PALETTE_INDEX[cfg.palette] : 0
    uniforms.uDither.value = htmlLook ? 0 : table ? cfg.tableDither ? cfg.tableDitherStrength : 0 : dealer ? cfg.dealerDither : cfg.dither
    const tableLook=htmlLook && isMeripoytaRenderProfile()
    uniforms.uBrightness.value = tableLook ? 1 : htmlLook ? cfg.brightness / 1.16 : cfg.brightness
    uniforms.uSaturation.value = tableLook ? 1 : htmlLook ? cfg.saturation / 1.16 : cfg.saturation
    uniforms.uOutline.value = cfg.outline ? cfg.outlineStrength : 0
    // The dealer gets no inner crease lines: on her depth-stepped skin they drew black hatching.
    uniforms.uCrease.value = table ? cfg.tableCreaseStrength : dealer ? 0 : cfg.outline ? cfg.creaseStrength : 0

    const previousTarget = gl.getRenderTarget()
    const previousShadow = gl.shadowMap.enabled
    const previousAutoClear = gl.autoClear
    const previousAlpha = gl.getClearAlpha()
    gl.getClearColor(previousClear)
    try {
      gl.shadowMap.enabled = false
      gl.autoClear = true
      gl.setClearColor(0, 0)
      gl.setRenderTarget(target)
      gl.render(scene, camera)
    } finally {
      gl.setRenderTarget(previousTarget)
      gl.setClearColor(previousClear, previousAlpha)
      gl.autoClear = previousAutoClear
      gl.shadowMap.enabled = previousShadow
    }
  })

  return <group ref={anchor}>
    {createPortal(<ArtContents.Provider value={hostScene}><group ref={contents} matrixAutoUpdate={false}>{children}</group></ArtContents.Provider>, scene)}
    <mesh material={buffer.material} renderOrder={renderOrder} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  </group>
}
