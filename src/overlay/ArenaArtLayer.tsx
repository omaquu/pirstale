import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  Color, DepthTexture, GLSL3, Group, HalfFloatType, LinearFilter, NearestFilter, Scene,
  ShaderMaterial, UnsignedIntType, Vector2, WebGLRenderTarget, type Object3D,
} from 'three'
import { artPaletteGLSL } from './artPalette'
import { adaptivePixelDimensions, getDevRenderSettings, PALETTE_INDEX, RASTER_STYLE_INDEX } from './devRenderSettings'
import { createIkiReferencePalette } from './ikiTurso/IkiReferencePalette'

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
uniform highp sampler3D uIkiPalette;
uniform bool uSolidSurface;
uniform vec2 uArtRes, uRenderRes;
uniform float uDepthRange, uPixel, uDither, uPalette, uBrightness, uSaturation, uOutline, uCrease, uSupersample, uRasterStyle, uRasterStrength, uRasterCell;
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
vec3 displayPigment(vec4 sampleValue) {
  vec3 c = pow(max(sampleValue.rgb * uBrightness / max(sampleValue.a, .001), vec3(0.)), vec3(1./2.2));
  return mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, uSaturation);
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
void main(){
  vec2 cell=floor(vUv*uArtRes);
  vec2 uv=uPixel>.5 ? (cell+.5)/uArtRes : vUv;
  vec4 pigment=sampleColor(uv);
  if(pigment.a<.025) discard;
  float depth=surfaceDepth(uv);
  vec3 linearColor=pigment.rgb/max(pigment.a,.001);
  vec3 source = displayPigment(pigment);
  float dither = uDither * pigment.a;
  vec3 c = stylePigment(source,cell,dither,uPalette);
  if (usesIkiRaster(uRasterStyle, uRasterStrength)) {
    vec2 hop = max(1., floor(uArtRes.y / 250.)) / uArtRes;
    vec2 crossHop = vec2(hop.x, -hop.y);
    vec3 glow = .25 * (displayPigment(sampleColor(uv - hop)) + displayPigment(sampleColor(uv + hop))
      + displayPigment(sampleColor(uv - crossHop)) + displayPigment(sampleColor(uv + crossHop)));
    c = mix(c, styleIkiPigment(source, glow, vUv, cell, dither, uIkiPalette), uRasterStrength);
  }
  c=rasterLook(c,uRasterStyle,uRasterStrength,uRasterCell);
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
    const ikiPalette = createIkiReferencePalette()
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, glslVersion: GLSL3, transparent: true, depthTest: true, depthWrite: true,
      uniforms: {
        tColor: { value: target.texture }, tDepth: { value: target.depthTexture },
        uIkiPalette: { value: ikiPalette },
        uSolidSurface: { value: false }, uDepthRange: { value: 1 }, uArtRes: { value: new Vector2() }, uRenderRes: { value: new Vector2() },
        uPixel: { value: 1 }, uSupersample: { value: 1 }, uPalette: { value: 0 }, uDither: { value: 0 },
        uBrightness: { value: 1 }, uSaturation: { value: 1 }, uOutline: { value: 0 }, uCrease: { value: 0 }, uRasterStyle: { value: 0 }, uRasterStrength: { value: 0 }, uRasterCell: { value: 4 },
      },
    })
    return { target, material, ikiPalette }
  }, [])

  useEffect(() => () => {
    buffer.target.dispose()
    buffer.material.dispose()
    buffer.ikiPalette.dispose()
  }, [buffer])

  useFrame(({ gl, camera, size }) => {
    if (!anchor.current || !contents.current || !isVisibleInScene(anchor.current)) return
    anchor.current.updateWorldMatrix(true, false)
    contents.current.matrix.copy(anchor.current.matrixWorld)
    contents.current.matrixWorldNeedsUpdate = true
    const cfg = getDevRenderSettings()
    const table = kind === 'table'
    const actors = kind === 'actors'
    const dealer = kind === 'dealer'
    const pixelSize = table
      ? cfg.tablePixelate ? cfg.tablePixelSize : 1
      : actors
        ? cfg.playerPixelSize
        : dealer
          ? cfg.dealerPixelate ? cfg.dealerPixelSize : 1
          : cfg.pixelSize
    const supersample = (table ? cfg.tableSupersample2x : actors ? cfg.playerSupersample2x : cfg.supersample2x) ? 2 : 1
    const ratio = gl.getPixelRatio()
    // Native table detail follows the actual drawing buffer, including adaptive resolution.
    const native = (table && !cfg.tablePixelate) || (dealer && !cfg.dealerPixelate) ? ratio : Math.min(1, ratio)
    const limit = gl.capabilities.maxTextureSize / supersample
    const scale = Math.min(native / pixelSize, limit / Math.max(1, size.width, size.height))
    const adaptive = table
      ? cfg.tablePixelate && cfg.tableAdaptivePixels
      : actors
        ? cfg.playerAdaptivePixels
        : dealer
          ? false
          : cfg.adaptivePixels
    const { cols, rows } = adaptive
      ? adaptivePixelDimensions(size.width, size.height, gl.capabilities.maxTextureSize, supersample, pixelSize)
      : { cols: Math.max(1, Math.round(size.width * scale)), rows: Math.max(1, Math.round(size.height * scale)) }
    const w = cols * supersample, h = rows * supersample
    const { target, material } = buffer
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    const uniforms = material.uniforms
    uniforms.uSolidSurface.value = solidSurface
    uniforms.uDepthRange.value = camera.far - camera.near
    uniforms.uArtRes.value.set(cols, rows)
    uniforms.uRenderRes.value.set(w, h)
    uniforms.uPixel.value = Number(
      table
        ? cfg.tableHardPixel && cfg.tablePixelate
        : actors
          ? cfg.playerHardPixel
          : dealer
            ? cfg.hardPixel && cfg.dealerPixelate
            : cfg.hardPixel,
    )
    uniforms.uSupersample.value = supersample
    // Table/room, player heroes, and boss/machines/dealer each use their own raster style & palette settings.
    const rasterStyle = table ? cfg.tableRasterStyle : actors ? cfg.playerRasterStyle : cfg.actorRasterStyle
    const rasterStrength = table ? cfg.tableRasterStrength : actors ? cfg.playerRasterStrength : cfg.actorRasterStrength
    const rasterSize = table ? cfg.tableRasterSize : actors ? cfg.playerRasterSize : cfg.actorRasterSize
    uniforms.uRasterStyle.value = RASTER_STYLE_INDEX[rasterStyle] ?? 0
    uniforms.uRasterStrength.value = rasterStrength
    uniforms.uRasterCell.value = rasterSize * ratio
    const palEnabled = table ? cfg.tablePaletteEnabled : actors ? cfg.playerPaletteEnabled : cfg.paletteEnabled
    const palMode = table ? cfg.tablePalette : actors ? cfg.playerPalette : cfg.palette
    uniforms.uPalette.value = palEnabled ? PALETTE_INDEX[palMode] : 0
    uniforms.uDither.value = table
      ? cfg.tableDither ? cfg.tableDitherStrength : 0
      : actors
        ? cfg.playerDither
        : dealer
          ? cfg.dealerDither
          : cfg.dither
    uniforms.uBrightness.value = cfg.brightness
    uniforms.uSaturation.value = cfg.saturation
    uniforms.uOutline.value = table
      ? cfg.tableOutline ? cfg.tableOutlineStrength : 0
      : actors
        ? cfg.playerOutline ? cfg.playerOutlineStrength : 0
        : cfg.outline ? cfg.outlineStrength : 0
    // The dealer gets no inner crease lines: on her depth-stepped skin they drew black hatching.
    uniforms.uCrease.value = table
      ? cfg.tableCreaseStrength
      : actors
        ? cfg.playerOutline ? cfg.playerCreaseStrength : 0
        : dealer
          ? 0
          : cfg.outline ? cfg.creaseStrength : 0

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
