// The auction host (huutokaupan pitäjä): a Depth Studio transparent WebM video character standing behind the podium.
// Colour (with alpha) and per-frame depth WebM videos play in lockstep; static PNGs display immediately until
// video frames are ready. The depth map displaces a dense plane in the vertex shader for real 3D parallax relief.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { DoubleSide, LinearFilter, MathUtils, ShaderMaterial, SRGBColorSpace, Vector3, VideoTexture, type Mesh, type Texture } from 'three'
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
// Soft cross-tap depth sampling evens out compression noise while preserving 3D relief.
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
uniform vec3 uLightDir;
uniform float uAmbient;
uniform float uKey;
uniform float uIsVideo;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec4 rgba = texture2D(uColor, vUv);
  if (rgba.a < 0.42) discard;
  vec3 lin = uIsVideo > 0.5 ? pow(max(rgba.rgb, vec3(0.0)), vec3(2.2)) : rgba.rgb;
  // Facet normal from the displaced surface, for subtle directional lighting across the 3D relief.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float lambert = max(dot(n, normalize(uLightDir)), 0.0);
  gl_FragColor = vec4(lin * (uAmbient + uKey * lambert), 1.0);
}`

export const EMPEROR_POSITION: [number, number, number] = [0, 0.32, -2.25]

export function AuctionEmperor({ position = EMPEROR_POSITION, height = 2.38 }: { position?: [number, number, number]; height?: number }) {
  const mesh = useRef<Mesh>(null)
  const [fallbackColor, fallbackDepth] = useTexture([base + 'auction-host.png', base + 'auction-host-depth.png']) as Texture[]
  useMemo(() => {
    fallbackColor.colorSpace = SRGBColorSpace
    fallbackColor.needsUpdate = true
  }, [fallbackColor])

  const videos = useMemo(() => ({
    color: makeVideo('auction-host.webm'),
    depth: makeVideo('auction-host-depth.webm'),
  }), [])

  const videoTextures = useMemo(() => {
    const make = (video: HTMLVideoElement) => {
      const texture = new VideoTexture(video)
      texture.minFilter = LinearFilter
      texture.magFilter = LinearFilter
      texture.generateMipmaps = false
      return texture
    }
    return { color: make(videos.color), depth: make(videos.depth) }
  }, [videos])

  const material = useMemo(() => new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
    uniforms: {
      uColor: { value: fallbackColor },
      uDepth: { value: fallbackDepth },
      uRelief: { value: 0.32 },
      uTexel: { value: [1 / 1088, 1 / 1920] },
      uLightDir: { value: new Vector3(0.35, 0.5, 0.8) },
      uAmbient: { value: 0.72 },
      uKey: { value: 0.42 },
      uIsVideo: { value: 0 },
    },
  }), [fallbackColor, fallbackDepth])

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const all = Object.values(videos)
    const start = () => {
      if (reduced) return
      for (const video of all) void video.play().catch(() => undefined)
    }
    start()
    window.addEventListener('pointerdown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      for (const video of all) { video.pause(); video.removeAttribute('src'); video.load() }
      Object.values(videoTextures).forEach(texture => texture.dispose())
      material.dispose()
    }
  }, [videos, videoTextures, material])

  useFrame(({ camera }, delta) => {
    const u = material.uniforms
    if (videos.color.readyState >= 2 && !videos.color.paused && u.uColor.value !== videoTextures.color) {
      u.uColor.value = videoTextures.color
      u.uIsVideo.value = 1
    }
    if (videos.depth.readyState >= 2 && !videos.depth.paused && u.uDepth.value !== videoTextures.depth) {
      u.uDepth.value = videoTextures.depth
    }
    // Keep depth video locked to the colour video's frame across loops or stalls.
    if (videos.color.readyState >= 2 && videos.depth.readyState >= 2 && Math.abs(videos.depth.currentTime - videos.color.currentTime) > 0.06) {
      videos.depth.currentTime = videos.color.currentTime
    }
    const cfg = getDevRenderSettings()
    u.uRelief.value = 0.32 * (cfg.dealerDepth / 0.2)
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

  const img = fallbackColor.image as HTMLImageElement | undefined
  const aspect = img && img.height > 0 ? img.width / img.height : 1088 / 1920
  const width = height * aspect
  return <mesh ref={mesh} position={[position[0], position[1] + height / 2, position[2]]}>
    <planeGeometry args={[width, height, 136, 240]} />
    <primitive object={material} attach="material" />
  </mesh>
}
