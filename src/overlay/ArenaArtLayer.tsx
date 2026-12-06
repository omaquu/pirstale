import { createPortal, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  Color, DepthTexture, GLSL3, Group, HalfFloatType, LinearFilter, NearestFilter, Scene,
  ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type Object3D,
} from 'three'
import { artPaletteGLSL } from './artPalette'
import { getDevRenderSettings, PALETTE_INDEX } from './devRenderSettings'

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
uniform vec2 uArtRes, uRenderRes, uAnchor;
uniform float uPixel, uDither, uPalette, uBrightness, uSaturation, uOutline, uCrease, uSupersample;
in vec2 vUv;
out vec4 fragColor;
${artPaletteGLSL}

vec4 sampleColor(vec2 uv) {
  if (uSupersample < 1.5) return texture(tColor, uv);
  vec2 h = .5 / uRenderRes;
  return .25 * (texture(tColor, uv+h) + texture(tColor, uv-h)
    + texture(tColor, uv+vec2(h.x,-h.y)) + texture(tColor, uv+vec2(-h.x,h.y)));
}

void main(){
  vec2 cell=floor(vUv*uArtRes);
  vec2 uv=uPixel>.5 ? (cell+.5)/uArtRes : vUv;
  vec4 pigment=sampleColor(uv);
  if(pigment.a<.025) discard;
  float depth=texture(tDepth,uv).r;
  vec3 linearColor=pigment.rgb/max(pigment.a,.001);
  vec3 c=pow(max(linearColor*uBrightness,vec3(0.)),vec3(1./2.2));
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uSaturation);
  float dAmp=uPalette<.5 ? .045 : uPalette<1.5 ? .04 : .14;
  c=applyArtPalette(clamp(c+(bayer(cell-uAnchor)-.5)*dAmp*uDither,0.,1.),uPalette);
  if(uOutline>0. || uCrease>0.) {
    vec2 dirs[4]=vec2[4](vec2(1.,0.),vec2(-1.,0.),vec2(0.,1.),vec2(0.,-1.));
    float edge=0.,fold=0.;
    for(int k=0;k<4;k++){
      vec2 n=uv+dirs[k]/uArtRes;
      float coverage=texture(tColor,n).a;
      edge=max(edge,pigment.a*smoothstep(.15,.80,pigment.a-coverage));
      if(coverage>.42) fold=max(fold,smoothstep(.0018,.005,texture(tDepth,n).r-depth));
    }
    c*=1.-.94*max(edge*uOutline,fold*uCrease);
  }
  fragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),pigment.a);
  gl_FragDepth=depth;
}
`

export type ArenaLayer = 'boss' | 'table'

export function isVisibleInScene(object: Object3D | null) {
  for (let node = object; node; node = node.parent) {
    if (!node.visible) return false
  }
  return object !== null
}

/** Resolve colors after Gaussian blending so palette colors and ink lines belong to the visible surface. */
export function ArenaArtLayer({ children, kind, renderOrder }: {
  children: ReactNode
  kind: ArenaLayer
  renderOrder: number
}) {
  const anchor = useRef<Group>(null)
  const contents = useRef<Group>(null)
  const scene = useMemo(() => new Scene(), [])
  const projected = useMemo(() => new Vector3(), [])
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
        uArtRes: { value: new Vector2() }, uRenderRes: { value: new Vector2() }, uAnchor: { value: new Vector2() },
        uPixel: { value: 1 }, uSupersample: { value: 1 }, uPalette: { value: 0 }, uDither: { value: 0 },
        uBrightness: { value: 1 }, uSaturation: { value: 1 }, uOutline: { value: 0 }, uCrease: { value: 0 },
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
    const pixelSize = table ? cfg.tablePixelate ? cfg.tablePixelSize : 1 : cfg.pixelSize
    const cols = Math.max(1, Math.round(size.width / pixelSize))
    const rows = Math.max(1, Math.round(size.height / pixelSize))
    const supersample = cfg.supersample2x && pixelSize >= 2 ? 2 : 1
    const w = cols * supersample, h = rows * supersample
    const { target, material } = buffer
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    const uniforms = material.uniforms
    uniforms.uArtRes.value.set(cols, rows)
    uniforms.uRenderRes.value.set(w, h)
    projected.setFromMatrixPosition(anchor.current.matrixWorld).project(camera)
    uniforms.uAnchor.value.set(Math.floor((projected.x * .5 + .5) * cols), Math.floor((projected.y * .5 + .5) * rows))
    uniforms.uPixel.value = table ? Number(cfg.tablePixelate) : Number(cfg.hardPixel)
    uniforms.uSupersample.value = supersample
    uniforms.uPalette.value = cfg.paletteEnabled ? PALETTE_INDEX[cfg.palette] : 0
    uniforms.uDither.value = table ? cfg.tableDither ? cfg.tableDitherStrength : 0 : cfg.dither
    uniforms.uBrightness.value = cfg.brightness
    uniforms.uSaturation.value = cfg.saturation
    uniforms.uOutline.value = cfg.outline ? cfg.outlineStrength : 0
    uniforms.uCrease.value = cfg.outline ? cfg.creaseStrength : 0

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
    {createPortal(<group ref={contents} matrixAutoUpdate={false}>{children}</group>, scene)}
    <mesh material={buffer.material} renderOrder={renderOrder} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  </group>
}
