// The auction emperor (huutokauppakeisari): a Depth Studio video character standing behind the podium.
// Three videos play in step: colour, a per-frame depth map (brighter is nearer) and a figure mask.
// The depth pushes a dense plane forward in the vertex shader, so the figure has real relief as the
// camera moves, and the mask cuts it out of the grey studio background.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { LinearFilter, MathUtils, ShaderMaterial, Vector3, SRGBColorSpace, VideoTexture, type Mesh } from 'three'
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
varying vec3 vWorld;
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
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragment = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uMask;
uniform vec3 uLightDir;
uniform float uAmbient;
uniform float uKey;
uniform float uKeyOut;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  float mask = texture2D(uMask, vUv).r;
  if (mask < 0.5) discard;
  vec3 color = texture2D(uColor, vUv).rgb;
  // Key out the studio grey (#808080) the mask left behind, such as the gaps under the arms.
  vec3 srgb = pow(max(color, vec3(0.0)), vec3(1.0 / 2.2));
  float spread = max(max(srgb.r, srgb.g), srgb.b) - min(min(srgb.r, srgb.g), srgb.b);
  if (distance(srgb, vec3(0.502)) < uKeyOut && spread < uKeyOut * 0.8) discard;
  // Facet normal from the displaced surface, for a little modelling light on the relief.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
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
      uLightDir: { value: new Vector3(0.35, 0.5, 0.8) },
      uAmbient: { value: 0.72 },
      uKey: { value: 0.42 },
      uKeyOut: { value: 0.07 },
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

  useFrame(({ camera }, delta) => {
    // Keep depth and mask on the colour video's frame; they drift apart after a loop or a stall.
    const t = videos.color.currentTime
    for (const video of [videos.depth, videos.mask]) {
      if (video.readyState >= 2 && Math.abs(video.currentTime - t) > 0.06) video.currentTime = t
    }
    const cfg = getDevRenderSettings()
    const u = material.uniforms
    u.uRelief.value = 0.32 * (cfg.dealerDepth / 0.2)
    u.uKeyOut.value = cfg.emperorKey
    const azimuth = MathUtils.degToRad(cfg.dealerLightAzimuth), elevation = MathUtils.degToRad(cfg.dealerLightElevation)
    u.uLightDir.value.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth))
    u.uKey.value = cfg.dealerLightIntensity
    u.uAmbient.value = cfg.dealerAmbient + 0.15
    // Turn gently toward the camera, so the depth relief is never seen edge-on.
    if (mesh.current) {
      const toward = Math.atan2(camera.position.x - position[0], camera.position.z - position[2])
      const target = MathUtils.clamp(toward, -0.9, 0.9) * cfg.emperorFacing
      mesh.current.rotation.y = MathUtils.damp(mesh.current.rotation.y, target, 2.5, Math.min(delta, 0.1))
    }
  })

  const width = height * 408 / 720
  return <mesh ref={mesh} position={[position[0], position[1] + height / 2, position[2]]}>
    <planeGeometry args={[width, height, 136, 240]} />
    <primitive object={material} attach="material" />
  </mesh>
}
