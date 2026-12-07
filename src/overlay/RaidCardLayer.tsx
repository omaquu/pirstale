import { createPortal, useThree } from '@react-three/fiber'
import { useEffect, useMemo, type ReactNode } from 'react'
import { Pass } from 'postprocessing'
import {
  AlwaysDepth, HalfFloatType, NoBlending, Scene, ShaderMaterial, Vector2, WebGLRenderTarget,
  type Camera, type Texture, type WebGLRenderer,
} from 'three'
import { getDevRenderSettings } from './devRenderSettings'

const fullscreenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`

const compositeFragment = /* glsl */ `
uniform sampler2D arenaColor, cardColor;
uniform vec2 cardGrid;
uniform float cardPixelSize, cardDither;
varying vec2 vUv;

float bayer2(vec2 cell) {
  return 2. * cell.x + 3. * cell.y - 4. * cell.x * cell.y;
}

void main() {
  vec4 arena = texture2D(arenaColor, vUv);
  vec4 card = texture2D(cardColor, vUv);
  if (card.a > .001 && (cardPixelSize > 1. || cardDither > 0.)) {
    vec2 cell = floor(vUv * cardGrid);
    vec4 sampleCard = texture2D(cardColor, (cell + .5) / cardGrid);
    vec3 color = card.rgb / card.a;
    if (cardPixelSize > 1. && sampleCard.a > .1) color = sampleCard.rgb / sampleCard.a;
    if (cardDither > 0.) {
      vec3 displayColor = pow(clamp(color, 0., 1.), vec3(1. / 2.2));
      float bayer = (4. * bayer2(mod(cell, 2.)) + bayer2(mod(floor(cell / 2.), 2.)) + .5) / 16.;
      vec3 orderedColor = clamp(floor(displayColor * 15. + bayer) / 15., 0., 1.);
      color = mix(color, pow(orderedColor, vec3(2.2)), cardDither);
    }
    card.rgb = color * card.a;
  }
  vec4 arenaDisplay = sRGBTransferOETF(arena);
  vec3 cardDisplay = clamp(sRGBTransferOETF(vec4(max(card.rgb / max(card.a, .001), vec3(0.)), 1.)).rgb, 0., 1.);
  gl_FragColor = sRGBTransferEOTF(vec4(
    cardDisplay * card.a + arenaDisplay.rgb * (1. - card.a),
    card.a + arena.a * (1. - card.a)
  ));
  #include <colorspace_fragment>
}
`

class RaidCardPass extends Pass {
  private target = new WebGLRenderTarget(1, 1, { type: HalfFloatType })
  private depthCopy = new ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D arenaDepth;
      varying vec2 vUv;
      void main() {
        gl_FragDepth = texture2D(arenaDepth, vUv).r;
        gl_FragColor = vec4(0.);
      }
    `,
    colorWrite: false, depthFunc: AlwaysDepth, blending: NoBlending,
    uniforms: { arenaDepth: { value: null } },
  })
  private composite = new ShaderMaterial({
    vertexShader: fullscreenVertex, fragmentShader: compositeFragment,
    depthTest: false, depthWrite: false, blending: NoBlending,
    uniforms: {
      arenaColor: { value: null }, cardColor: { value: null },
      cardGrid: { value: new Vector2() }, cardPixelSize: { value: 1 }, cardDither: { value: 0 },
    },
  })
  private size = new Vector2()

  constructor(private cards: Scene, private cardCamera: Camera) {
    super('Pelikortit')
    this.needsDepthTexture = true
    this.fullscreenMaterial = this.composite
    this.composite.uniforms.cardColor.value = this.target.texture
  }

  override setDepthTexture(texture: Texture | null) {
    this.depthCopy.uniforms.arenaDepth.value = texture
  }

  override setSize(width: number, height: number) {
    this.target.setSize(width, height)
  }

  override render(renderer: WebGLRenderer, inputBuffer: WebGLRenderTarget, outputBuffer: WebGLRenderTarget) {
    const savedAutoClear = renderer.autoClear
    const savedShadows = renderer.shadowMap.enabled
    try {
      renderer.autoClear = false
      renderer.shadowMap.enabled = false
      renderer.setRenderTarget(this.target)
      renderer.clear(true, true, false)
      // Cards, HUD and their own effects still test against the arena's original depth.
      if (this.depthCopy.uniforms.arenaDepth.value) {
        this.fullscreenMaterial = this.depthCopy
        renderer.render(this.scene, this.camera)
      }
      renderer.render(this.cards, this.cardCamera)
      const { cardPixelSize, cardDither } = getDevRenderSettings()
      renderer.getSize(this.size)
      this.composite.uniforms.arenaColor.value = inputBuffer.texture
      this.composite.uniforms.cardGrid.value.set(
        Math.max(1, Math.round(this.size.x / cardPixelSize)),
        Math.max(1, Math.round(this.size.y / cardPixelSize)),
      )
      this.composite.uniforms.cardPixelSize.value = cardPixelSize
      this.composite.uniforms.cardDither.value = cardDither
      this.fullscreenMaterial = this.composite
      renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer)
      renderer.render(this.scene, this.camera)
    } finally {
      renderer.autoClear = savedAutoClear
      renderer.shadowMap.enabled = savedShadows
    }
  }

}

export function RaidCardLayer({ scene, children }: { scene: Scene; children: ReactNode }) {
  return createPortal(children, scene)
}

export function RaidCardComposite({ scene }: { scene: Scene }) {
  const camera = useThree((state) => state.camera)
  const pass = useMemo(() => new RaidCardPass(scene, camera), [scene, camera])
  useEffect(() => () => pass.dispose(), [pass])
  return <primitive object={pass} />
}
