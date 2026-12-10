// The auction emperor (huutokauppakeisari): a Depth Studio video character standing behind the podium.
// Three videos play in step: colour, a per-frame depth map (brighter is nearer) and a figure mask.
// The depth pushes a dense plane forward in the vertex shader, so the figure has real relief as the
// camera moves, and the mask cuts it out of the grey studio background.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { LinearFilter, ShaderMaterial, SRGBColorSpace, VideoTexture, type Mesh } from 'three'
import { getDevRenderSettings } from '../../overlay/devRenderSettings'

const base = `${import.meta.env.BASE_URL}cards/market/auction-emperor/`

function makeVideo(name: string) {
  const video = document.createElement('video')
  video.src = base + name
  video.muted = true
  video.loop = true
  video.playsInline = true
  video.crossOrigin = 'anonymous'
  video.preload = 'auto'
  return video
}

const vertex = /* glsl */ `
uniform sampler2D uDepth;
uniform float uRelief;
uniform vec2 uTexel;
varying vec2 vUv;
varying vec3 vView;
// A soft depth: a small cross of taps evens out the video's compression noise at the edges.
float depthAt(vec2 uv) {
  float d = texture2D(uDepth, uv).r * 0.4;
  d += texture2D(uDepth, uv + vec2(uTexel.x * 2.0, 0.0)).r * 0.15;
  d += texture2D(uDepth, uv - vec2(uTexel.x * 2.0, 0.0)).r * 0.15;
  d += texture2D(uDepth, uv + vec2(0.0, uTexel.y * 2.0)).r * 0.15;
  d += texture2D(uDepth, uv - vec2(0.0, uTexel.y * 2.0)).r * 0.15;
  return d;
}
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += (depthAt(uv) - 0.5) * uRelief;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}`

const fragment = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uMask;
uniform vec3 uLightDir;
uniform float uAmbient;
uniform float uKey;
varying vec2 vUv;
varying vec3 vView;
void main() {
  float mask = texture2D(uMask, vUv).r;
  if (mask < 0.5) discard;
  vec3 color = texture2D(uColor, vUv).rgb;
  // Facet normal from the displaced surface, for a little modelling light on the relief.
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  float lambert = max(dot(n, normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(color * (uAmbient + uKey * lambert), 1.0);
  #include <colorspace_fragment>
}`

export const EMPEROR_POSITION: [number, number, number] = [0, 0.32, -2.25]

export function AuctionEmperor({ position = EMPEROR_POSITION, height = 2.25 }: { position?: [number, number, number]; height?: number }) {
  const mesh = useRef<Mesh>(null)
  const videos = useMemo(() => ({ color: makeVideo('emperor-color.mp4'), depth: makeVideo('emperor-depth.mp4'), mask: makeVideo('emperor-mask.mp4') }), [])
  const textures = useMemo(() => {
    const make = (video: HTMLVideoElement, srgb: boolean) => {
      const texture = new VideoTexture(video)
      texture.minFilter = LinearFilter
      texture.magFilter = LinearFilter
      texture.generateMipmaps = false
      if (srgb) texture.colorSpace = SRGBColorSpace
      return texture
    }
    return { color: make(videos.color, true), depth: make(videos.depth, false), mask: make(videos.mask, false) }
  }, [videos])
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uColor: { value: textures.color },
      uDepth: { value: textures.depth },
      uMask: { value: textures.mask },
      uRelief: { value: 0.32 },
      uTexel: { value: [1 / 408, 1 / 720] },
      uLightDir: { value: [0.35, 0.5, 0.8] },
      uAmbient: { value: 0.72 },
      uKey: { value: 0.42 },
    },
  }), [textures])

  useEffect(() => {
    const all = Object.values(videos)
    const start = () => { for (const video of all) void video.play().catch(() => undefined) }
    start()
    // Autoplay may wait for the first click.
    window.addEventListener('pointerdown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      for (const video of all) { video.pause(); video.removeAttribute('src'); video.load() }
      Object.values(textures).forEach(texture => texture.dispose())
      material.dispose()
    }
  }, [videos, textures, material])

  useFrame(() => {
    // Keep depth and mask on the colour video's frame; they drift apart after a loop or a stall.
    const t = videos.color.currentTime
    for (const video of [videos.depth, videos.mask]) {
      if (video.readyState >= 2 && Math.abs(video.currentTime - t) > 0.06) video.currentTime = t
    }
    const cfg = getDevRenderSettings()
    material.uniforms.uRelief.value = 0.32 * (cfg.dealerDepth / 0.2)
  })

  const width = height * 408 / 720
  return <mesh ref={mesh} position={[position[0], position[1] + height / 2, position[2]]}>
    <planeGeometry args={[width, height, 136, 240]} />
    <primitive object={material} attach="material" />
  </mesh>
}
