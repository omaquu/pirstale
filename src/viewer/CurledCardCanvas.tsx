import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Group, MathUtils, ShaderMaterial, SRGBColorSpace } from 'three'
import { artPath, type Card } from '../cards/card'
import { faceSize, imageWindow, landscapeWindow, paintFace, portraitRectFor, type CardStatDeltas } from '../cards/face'
import { paintWearOverlay } from '../cards/wear'
import { paintCardBack } from '../overlay/textures'

const curlVertex = /* glsl */ `
varying vec2 vUv;
uniform float uWear;
uniform float uSeed;
void main() {
  vUv = uv;
  vec3 p = position;
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  // Identical physical 3D corner & rim curl to the tabletop HologramCard!
  float cornerLift = rimX * rimY * 0.145;
  float edgeCurl = max(rimX, rimY) * 0.036 * (0.5 + 0.5 * sin(vUv.y * 19.0 + vUv.x * 13.0 + uSeed));
  p.z += uWear * (cornerLift + edgeCurl);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const curlFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
uniform float uFoilMode;
uniform float uViewAngle;
uniform float uTime;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  float topDent = max(0.0, 1.0 - abs(uv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, wear) * 0.022 * step(0.91, uv.y);
  float rightNick = max(0.0, 1.0 - abs(uv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, wear) * 0.018 * step(0.91, uv.x);
  float micro = pow(max(0.0, sin(uv.y * 41.0 + seed) * cos(uv.x * 37.0 + seed * 0.7)), 10.0) * 0.006 * wear;
  return max(max(topDent, rightNick), micro);
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.15) discard;
  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edge = min(edgeX, edgeY);
  float notch = edgeNotch(vUv, uWear, uSeed);
  if (edge < notch) discard;

  // Curled-corner 3D light shading (upturned paper edge catches warm key light + underside crease shadow)
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  float corner = rimX * rimY;
  float creaseShadow = smoothstep(0.24, 0.38, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))) * (1.0 - corner) * 0.12 * uWear;
  c.rgb *= (1.0 - creaseShadow);
  c.rgb += vec3(0.24, 0.21, 0.18) * corner * uWear * 0.65;

  if (uFoilMode > 0.5) {
    float diag = vUv.x * 1.15 + vUv.y * 0.85;
    if (uFoilMode < 1.5) {
      float sweep = pow(max(0.0, cos((diag - uTime * 0.22 - uViewAngle * 0.45) * 6.2831)), 6.0);
      c.rgb += vec3(0.55, 0.32, 0.85) * sweep * 0.16;
    } else if (uFoilMode < 2.5) {
      float waveA = pow(max(0.0, cos((diag * 1.4 - uTime * 0.32 - uViewAngle * 0.65) * 6.2831)), 5.0);
      float goldRim = exp(-edge * 18.0);
      c.rgb += vec3(1.0, 0.82, 0.34) * (waveA * 0.36 + goldRim * 0.24);
    } else {
      float phase = diag * 5.2 + uTime * 0.55 + uViewAngle * 1.4;
      vec3 rainbow = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
      float glint = pow(max(0.0, cos((diag * 1.8 - uTime * 0.38 - uViewAngle * 0.8) * 6.2831)), 4.0);
      c.rgb += rainbow * (0.12 + glint * 0.32);
    }
  }

  float tearRim = 1.0 - smoothstep(0.0, 0.006, abs(edge - notch - 0.003));
  float fray = smoothstep(0.08, 0.90, uWear) * exp(-edge * 84.0) * (0.45 + corner * 1.15);
  c.rgb = mix(c.rgb, vec3(0.95, 0.93, 0.89), clamp(max(tearRim * 0.68, fray * 0.72) * uWear, 0.0, 0.86));
  gl_FragColor = vec4(c.rgb, 1.0);
}
`

const imgCache = new Map<string, HTMLImageElement>()
function loadImg(url: string, onLoad: () => void): HTMLImageElement | null {
  const existing = imgCache.get(url)
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing
    existing.addEventListener('load', onLoad, { once: true })
    return null
  }
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  imgCache.set(url, img)
  img.addEventListener('load', onLoad, { once: true })
  return null
}

function CurledMesh({
  card,
  deltas,
  cardWear,
  wearSeed,
  showBack,
  tiltRef,
}: {
  card: Card
  deltas?: CardStatDeltas
  cardWear: number
  wearSeed: number
  showBack: boolean
  tiltRef: React.RefObject<{ x: number; y: number }>
}) {
  const grp = useRef<Group>(null)
  const texCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = faceSize.width
    c.height = faceSize.height
    return c
  }, [])
  const faceCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = faceSize.width
    c.height = faceSize.height
    return c
  }, [])
  const wearCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = faceSize.width
    c.height = faceSize.height
    return c
  }, [])

  const texture = useMemo(() => {
    const t = new CanvasTexture(texCanvas)
    t.colorSpace = SRGBColorSpace
    return t
  }, [texCanvas])
  useEffect(() => () => texture.dispose(), [texture])

  const shadowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 180
    const ctx = c.getContext('2d')!
    ctx.filter = 'blur(8px)'
    ctx.fillStyle = 'rgba(4, 2, 10, 0.90)'
    ctx.beginPath()
    ctx.roundRect(14, 14, 100, 152, 14)
    ctx.fill()
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => shadowTex.dispose(), [shadowTex])

  useEffect(() => {
    let alive = true
    const repaint = () => {
      if (!alive) return
      const ctx = texCanvas.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, faceSize.width, faceSize.height)
      if (showBack) {
        paintCardBack(ctx, card, cardWear, wearSeed)
      } else {
        // 1. Opaque backdrop + background + portrait inside imageWindow
        ctx.save()
        ctx.beginPath()
        ctx.rect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
        ctx.clip()
        ctx.fillStyle = '#120b1f'
        ctx.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
        const bgImg = loadImg(`${artPath}/bg-${card.background}.png`, repaint)
        if (bgImg) ctx.drawImage(bgImg, landscapeWindow.x, landscapeWindow.y, landscapeWindow.width, landscapeWindow.height)
        const portImg = loadImg(card.art.portrait, repaint)
        if (portImg) {
          const pr = portraitRectFor(card.name)
          ctx.drawImage(portImg, pr.x, pr.y, pr.width, pr.height)
        }
        ctx.restore()
        // 2. Printed card frame
        const fctx = faceCanvas.getContext('2d')
        if (fctx) {
          paintFace(fctx, card, 0, cardWear, deltas, wearSeed)
          ctx.drawImage(faceCanvas, 0, 0)
        }
        // 3. Wear overlay (scratches, smudges, scuffs)
        const wctx = wearCanvas.getContext('2d')
        if (wctx) {
          paintWearOverlay(wctx, cardWear, wearSeed, true, 0, true)
          ctx.drawImage(wearCanvas, 0, 0)
        }
      }
      texture.needsUpdate = true
    }
    repaint()
    return () => {
      alive = false
    }
  }, [card, deltas, cardWear, wearSeed, showBack, texCanvas, faceCanvas, wearCanvas, texture])

  const foilMode = showBack ? 0 : card.grade === 'unique' ? 3 : card.grade === 'legendary' ? 2 : card.tierId === 'epic' ? 1 : 0
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        vertexShader: curlVertex,
        fragmentShader: curlFragment,
        uniforms: {
          uMap: { value: texture },
          uWear: { value: cardWear },
          uSeed: { value: wearSeed * 1.17 },
          uFoilMode: { value: foilMode },
          uViewAngle: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [texture, foilMode],
  )
  useEffect(() => () => mat.dispose(), [mat])

  useFrame(({ clock }, dt) => {
    mat.uniforms.uWear.value = cardWear
    mat.uniforms.uSeed.value = wearSeed * 1.17
    mat.uniforms.uTime.value = clock.elapsedTime
    const tx = tiltRef.current?.x ?? 0
    const ty = tiltRef.current?.y ?? 0
    mat.uniforms.uViewAngle.value = tx * 1.5 - ty * 0.7
    if (grp.current) {
      // Subtle angled perspective so the upward-curled 3D corners stand out immediately just like on the tabletop!
      const targetRx = -ty * 0.28 + 0.14 * cardWear
      const targetRy = tx * 0.34 - 0.10 * cardWear
      grp.current.rotation.x = MathUtils.damp(grp.current.rotation.x, targetRx, 9, dt)
      grp.current.rotation.y = MathUtils.damp(grp.current.rotation.y, targetRy, 9, dt)
    }
  })

  const aspect = faceSize.height / faceSize.width
  return (
    <group ref={grp}>
      {/* Soft dark shadow plane behind the curled card (never flat purple!) */}
      <mesh position={[0.02, -0.025, -0.06]}>
        <planeGeometry args={[1.05, aspect * 1.05]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <mesh material={mat}>
        <planeGeometry args={[1, aspect, 26, 36]} />
      </mesh>
    </group>
  )
}

export default function CurledCardCanvas({
  card,
  deltas,
  cardWear,
  wearSeed,
  showBack,
  tiltRef,
}: {
  card: Card
  deltas?: CardStatDeltas
  cardWear: number
  wearSeed: number
  showBack: boolean
  tiltRef: React.RefObject<{ x: number; y: number }>
}) {
  return (
    <div className="curled-3d-wrap">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 2.02], fov: 42, near: 0.1, far: 12 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
        }}
      >
        <CurledMesh
          card={card}
          deltas={deltas}
          cardWear={cardWear}
          wearSeed={wearSeed}
          showBack={showBack}
          tiltRef={tiltRef}
        />
      </Canvas>
    </div>
  )
}
