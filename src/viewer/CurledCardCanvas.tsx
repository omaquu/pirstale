import { OrthographicCamera } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Group, MathUtils, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three'
import { artPath, type Card } from '../cards/card'
import { cardSlotRect, faceSize, imageWindow, landscapeWindow, paintFace, portraitRectFor, type CardStatDeltas } from '../cards/face'
import { paintWearOverlay } from '../cards/wear'
import { paintCardBack } from '../overlay/textures'

const curlVertex = /* glsl */ `
varying vec2 vUv;
uniform float uCurl;
uniform float uSeed;
uniform float uFlipSign;
void main() {
  vUv = uv;
  vec3 p = position;
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  // Front corners curl toward viewer (+Z); flipping card over (uFlipSign = -1) curls back corners away (-Z) physically accurately!
  float cornerLift = rimX * rimY * 0.135;
  float edgeCurl = max(rimX, rimY) * 0.032 * (0.5 + 0.5 * sin(vUv.y * 19.0 + vUv.x * 13.0 + uSeed));
  p.z += uCurl * uFlipSign * (cornerLift + edgeCurl);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const curlFragment = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uWearMap;
uniform float uScratch;
uniform float uCurl;
uniform float uSeed;
uniform float uFlipSign;
uniform float uBroken;
uniform float uFoilMode;
uniform float uViewAngle;
uniform float uTime;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  vec2 muv = uFlipSign < 0.0 ? vec2(1.0 - uv.x, uv.y) : uv;
  float topDent = max(0.0, 1.0 - abs(muv.x - 0.36) * 20.0) * smoothstep(0.08, 0.88, wear) * 0.022 * step(0.91, muv.y);
  float rightNick = max(0.0, 1.0 - abs(muv.y - 0.50) * 28.0) * smoothstep(0.18, 0.92, wear) * 0.018 * step(0.91, muv.x);
  float micro = pow(max(0.0, sin(muv.y * 41.0 + seed) * cos(muv.x * 37.0 + seed * 0.7)), 10.0) * 0.006 * wear;
  return max(max(topDent, rightNick), micro);
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.15) discard;
  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edge = min(edgeX, edgeY);
  float notch = edgeNotch(vUv, uScratch, uSeed);
  if (edge < notch) discard;

  // Curled-corner 3D light shading (flips highlight vs shadow naturally on front vs back!)
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  float corner = rimX * rimY;
  if (uFlipSign > 0.0) {
    float creaseShadow = smoothstep(0.24, 0.38, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))) * (1.0 - corner) * 0.14 * uCurl;
    c.rgb *= (1.0 - creaseShadow);
    c.rgb += vec3(0.26, 0.23, 0.20) * corner * uCurl * 0.72;
  } else {
    // Back face bends away -> corners dip into deeper shadow while center catches light!
    c.rgb *= (1.0 - corner * uCurl * 0.32);
    c.rgb += vec3(0.08, 0.07, 0.09) * (1.0 - max(rimX, rimY)) * uCurl * 0.45;
  }

  // Dynamic light-reactive micro-scratch reflections on the front face!
  if (uFlipSign > 0.0 && uScratch > 0.04) {
    vec4 w = texture2D(uWearMap, vUv);
    if (w.a > 0.01) {
      float glint = 0.72 + 0.68 * pow(abs(sin(vUv.x * 11.0 + vUv.y * 7.5 + uViewAngle * 3.4)), 3.0);
      vec3 scratchRgb = clamp(w.rgb * glint, 0.0, 1.0);
      c.rgb = mix(c.rgb, scratchRgb, w.a);
    }
  }

  if (uFoilMode > 0.5 && uBroken < 0.5) {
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

  if (uScratch > 0.04) {
    float tearRim = 1.0 - smoothstep(0.0, 0.006, abs(edge - notch - 0.003));
    float fray = smoothstep(0.08, 0.90, uScratch) * exp(-edge * 84.0) * (0.45 + corner * 1.15);
    c.rgb = mix(c.rgb, vec3(0.95, 0.93, 0.89), clamp(max(tearRim * 0.68, fray * 0.72) * uScratch, 0.0, 0.86));
  }

  if (uBroken > 0.5) {
    float x = uFlipSign > 0.0 ? vUv.x : 1.0 - vUv.x;
    float tear = 0.49 + 0.042 * (x - 0.5) + 0.018 * sin(x * 29.0) + 0.011 * sin(x * 91.0);
    float gap = abs(vUv.y - tear);
    if (gap < 0.008) discard;
    c.rgb = mix(c.rgb, vec3(0.94, 0.86, 0.72), 1.0 - smoothstep(0.009, 0.014, gap));
  }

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

function FittedOrthoCamera({ aspect }: { aspect: number }) {
  const { width, height } = useThree((s) => s.size)
  // Exact 1:1 framing inside .hero-face so card NEVER overflows and top-right slot hover squares stay pixel-aligned!
  const zoom = Math.min(width / 1.03, height / (aspect * 1.03))
  return <OrthographicCamera makeDefault position={[0, 0, 4]} zoom={zoom} near={0.1} far={12} />
}

function CurledMesh({
  card,
  deltas,
  scratchWear,
  curlWear,
  isBroken,
  wearSeed,
  showBack,
  tiltRef,
  hotspots,
}: {
  card: Card
  deltas?: CardStatDeltas
  scratchWear: number
  curlWear: number
  isBroken: boolean
  wearSeed: number
  showBack: boolean
  tiltRef: React.RefObject<{ x: number; y: number }>
  hotspots: React.RefObject<HTMLDivElement | null>
}) {
  const grp = useRef<Group>(null)
  const point = useMemo(() => new Vector3(), [])
  const aspect = faceSize.height / faceSize.width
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
  const wearTexture = useMemo(() => {
    const t = new CanvasTexture(wearCanvas)
    t.colorSpace = SRGBColorSpace
    return t
  }, [wearCanvas])
  useEffect(() => () => { texture.dispose(); wearTexture.dispose() }, [texture, wearTexture])

  const shadowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 180
    const ctx = c.getContext('2d')!
    ctx.filter = 'blur(7px)'
    ctx.fillStyle = 'rgba(4, 2, 10, 0.88)'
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
        paintCardBack(ctx, card, scratchWear, wearSeed)
      } else {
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
        const fctx = faceCanvas.getContext('2d')
        if (fctx) {
          paintFace(fctx, card, 0, scratchWear, deltas, wearSeed)
          ctx.drawImage(faceCanvas, 0, 0)
        }
        const wctx = wearCanvas.getContext('2d')
        if (wctx) {
          paintWearOverlay(wctx, scratchWear, wearSeed, true, 0, true)
          wearTexture.needsUpdate = true
        }
      }
      texture.needsUpdate = true
    }
    repaint()
    return () => {
      alive = false
    }
  }, [card, deltas, scratchWear, wearSeed, showBack, texCanvas, faceCanvas, wearCanvas, texture, wearTexture])

  const foilMode = showBack ? 0 : card.grade === 'unique' ? 3 : card.grade === 'legendary' ? 2 : card.tierId === 'epic' ? 1 : 0
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        vertexShader: curlVertex,
        fragmentShader: curlFragment,
        uniforms: {
          uMap: { value: texture },
          uWearMap: { value: wearTexture },
          uScratch: { value: scratchWear },
          uCurl: { value: curlWear },
          uSeed: { value: wearSeed * 1.17 },
          uFlipSign: { value: showBack ? -1.0 : 1.0 },
          uBroken: { value: isBroken ? 1.0 : 0.0 },
          uFoilMode: { value: foilMode },
          uViewAngle: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [texture, wearTexture, foilMode],
  )
  useEffect(() => () => mat.dispose(), [mat])

  useFrame(({ clock, camera, size }, dt) => {
    mat.uniforms.uScratch.value = scratchWear
    mat.uniforms.uCurl.value = curlWear
    mat.uniforms.uSeed.value = wearSeed * 1.17
    mat.uniforms.uFlipSign.value = showBack ? -1.0 : 1.0
    mat.uniforms.uBroken.value = isBroken ? 1.0 : 0.0
    mat.uniforms.uTime.value = clock.elapsedTime
    const tx = tiltRef.current?.x ?? 0
    const ty = tiltRef.current?.y ?? 0
    mat.uniforms.uViewAngle.value = tx * 1.6 - ty * 0.7
    if (grp.current) {
      // Gentle interactive tilt keeping the 6 top-right hover squares tightly aligned!
      const targetRx = -ty * 0.22 + 0.06 * curlWear
      const targetRy = tx * 0.26 - 0.04 * curlWear
      grp.current.rotation.x = MathUtils.damp(grp.current.rotation.x, targetRx, 9, dt)
      grp.current.rotation.y = MathUtils.damp(grp.current.rotation.y, targetRy, 9, dt)
      if (!showBack && hotspots.current) {
        grp.current.updateMatrixWorld()
        const project = (x: number, y: number) => {
          const u = x / faceSize.width
          const v = 1 - y / faceSize.height
          const rimX = MathUtils.smoothstep(Math.abs(u - 0.5), 0.30, 0.50)
          const rimY = MathUtils.smoothstep(Math.abs(v - 0.5), 0.32, 0.50)
          const edge = Math.max(rimX, rimY) * 0.032 * (0.5 + 0.5 * Math.sin(v * 19 + u * 13 + wearSeed * 1.17))
          point.set(u - 0.5, (v - 0.5) * aspect, curlWear * (rimX * rimY * 0.135 + edge))
          grp.current!.localToWorld(point).project(camera)
          return [(point.x + 1) * size.width / 2, (1 - point.y) * size.height / 2]
        }
        Array.from(hotspots.current.children).forEach((element, index) => {
          const { x, y, size: width } = cardSlotRect(index)
          const corners = [project(x, y), project(x + width, y), project(x + width, y + width), project(x, y + width)]
          const left = Math.min(...corners.map(([px]) => px))
          const top = Math.min(...corners.map(([, py]) => py))
          const right = Math.max(...corners.map(([px]) => px))
          const bottom = Math.max(...corners.map(([, py]) => py))
          const button = element as HTMLButtonElement
          button.style.left = `${left}px`
          button.style.top = `${top}px`
          button.style.width = `${right - left}px`
          button.style.height = `${bottom - top}px`
          button.style.clipPath = `polygon(${corners.map(([px, py]) => `${px - left}px ${py - top}px`).join(',')})`
        })
      }
    }
  })

  return (
    <group ref={grp}>
      <mesh position={[0.014, -0.018, -0.18]}>
        <planeGeometry args={[1.01, aspect * 1.01]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.72} depthWrite={false} />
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
  scratchWear,
  curlWear,
  isBroken,
  wearSeed,
  showBack,
  tiltRef,
  hotspots,
}: {
  card: Card
  deltas?: CardStatDeltas
  scratchWear: number
  curlWear: number
  isBroken: boolean
  wearSeed: number
  showBack: boolean
  tiltRef: React.RefObject<{ x: number; y: number }>
  hotspots: React.RefObject<HTMLDivElement | null>
}) {
  const aspect = faceSize.height / faceSize.width
  return (
    <div className="curled-3d-wrap">
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
        }}
      >
        <FittedOrthoCamera aspect={aspect} />
        <CurledMesh
          card={card}
          deltas={deltas}
          scratchWear={scratchWear}
          curlWear={curlWear}
          isBroken={isBroken}
          wearSeed={wearSeed}
          showBack={showBack}
          tiltRef={tiltRef}
          hotspots={hotspots}
        />
      </Canvas>
    </div>
  )
}
