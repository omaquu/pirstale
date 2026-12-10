// The roulette dealer: a depth-mapped portrait from Depth Studio ("Vampire E-Goth Roulette Dealer",
// Depth V2 Base map). The view settings match the owner's Depth Studio screenshot.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Color, MathUtils, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3, type Group } from 'three'

/** Depth Studio view settings: Depth V2 Base, invert off. */
export const DEALER_VIEW = {
  depthIntensity: 0.2,
  invertDepth: false,
  rotationSensitivity: 1,
  followPointer: false,
  /** Depth Studio camera zoom; the hall frames the dealer with its own camera shots. */
  zoom: 3,
  ambient: 0.41,
  directional: 0.35,
  ambientColor: '#ffffff',
  directionalColor: '#ffffff',
  edgeSoftening: 1,
} as const

const columns = 120
const rows = 180

function displacedGeometry(depth: HTMLImageElement, width: number, height: number, intensity: number, invert: boolean) {
  const geometry = new PlaneGeometry(width, height, columns, rows)
  const canvas = document.createElement('canvas')
  canvas.width = columns + 1
  canvas.height = rows + 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return geometry
  ctx.drawImage(depth, 0, 0, canvas.width, canvas.height)
  const levels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const vertices = geometry.attributes.position
  // Depth intensity is a share of the portrait width, as in Depth Studio. Brighter is nearer.
  for (let i = 0; i < vertices.count; i++) {
    const value = levels[i * 4] / 255
    vertices.setZ(i, ((invert ? 1 - value : value) - 0.5) * intensity * width)
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uAmbient;
uniform vec3 uDirectional;
uniform vec3 uLightDir;
uniform float uEdge;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec4 texel = texture2D(uMap, vUv);
  // Edge softening feathers the cut-out instead of a hard alpha step.
  float alpha = smoothstep(0.5 - 0.42 * uEdge, 0.5 + 0.08 * uEdge, texel.a);
  if (alpha < 0.02) discard;
  float ndl = max(dot(normalize(vNormal), normalize(uLightDir)), 0.0);
  vec3 lit = texel.rgb * (uAmbient + uDirectional * ndl);
  gl_FragColor = vec4(lit * alpha, alpha);
}
`

export function CasinoDealer({ position, height = 3.1, view = DEALER_VIEW }: {
  position: [number, number, number]; height?: number; view?: typeof DEALER_VIEW
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const [texture, depth] = useTexture([art + 'casino-dealer.webp', art + 'casino-dealer-depth.webp'])
  const image = texture.image as HTMLImageElement
  const width = height * image.width / image.height
  const geometry = useMemo(() => displacedGeometry(depth.image as HTMLImageElement, width, height, view.depthIntensity, view.invertDepth),
    [depth, width, height, view.depthIntensity, view.invertDepth])
  useEffect(() => () => geometry.dispose(), [geometry])
  const material = useMemo(() => new ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: true,
    // The fragment output is premultiplied for the game layer.
    premultipliedAlpha: true,
    uniforms: {
      uMap: { value: null },
      uAmbient: { value: new Color() },
      uDirectional: { value: new Color() },
      uLightDir: { value: new Vector3(-0.35, 0.55, 1).normalize() },
      uEdge: { value: 1 },
    },
  }), [])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    texture.colorSpace = SRGBColorSpace
    texture.needsUpdate = true
    material.uniforms.uMap.value = texture
    material.uniforms.uAmbient.value.set(view.ambientColor).multiplyScalar(view.ambient)
    material.uniforms.uDirectional.value.set(view.directionalColor).multiplyScalar(view.directional)
    material.uniforms.uEdge.value = view.edgeSoftening
  }, [material, texture, view])

  const pivot = useRef<Group>(null)
  const turn = useRef({ yaw: 0, pitch: 0 })
  useFrame(({ pointer, clock, invalidate }, delta) => {
    if (!pivot.current) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const follow = view.followPointer && !still
    // Rotation sensitivity 1.00 turns the figure about 17 degrees toward the pointer at the edge.
    const yaw = follow ? pointer.x * 0.3 * view.rotationSensitivity : 0
    const pitch = follow ? -pointer.y * 0.12 * view.rotationSensitivity : 0
    turn.current.yaw = MathUtils.damp(turn.current.yaw, yaw, 4, Math.min(delta, 0.05))
    turn.current.pitch = MathUtils.damp(turn.current.pitch, pitch, 4, Math.min(delta, 0.05))
    pivot.current.rotation.set(turn.current.pitch, turn.current.yaw, 0)
    pivot.current.position.y = position[1] + (still ? 0 : Math.sin(clock.elapsedTime * 1.3) * 0.006)
    if (Math.abs(turn.current.yaw - yaw) + Math.abs(turn.current.pitch - pitch) > 0.001) invalidate()
  })
  return <group ref={pivot} position={position}>
    <mesh geometry={geometry} material={material} renderOrder={3} />
  </group>
}
