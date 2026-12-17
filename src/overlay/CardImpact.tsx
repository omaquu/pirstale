import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, Mesh, ShaderMaterial, SRGBColorSpace, type Texture } from 'three'
import { faceSize, imageWindow, portraitWindow } from '../cards/face'
import { cardTearShader } from '../cards/cardTear'

const tearVertex = /* glsl */ `
varying vec2 v;
uniform float wear;
uniform float seed;
void main() {
  v = uv;
  vec3 p = position;
  float rim = smoothstep(0.32, 0.5, abs(v.x - 0.5));
  p.z += wear * rim * 0.068 * sin(v.y * 44.0 + seed + v.x * 22.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const tearFragment = /* glsl */ `
uniform sampler2D face;
uniform float side;
uniform float wear;
uniform float seed;
uniform float fade;
uniform float heat;
uniform float time;
varying vec2 v;

${cardTearShader}

void main() {
  float d = v.x - seam(v.y);
  if (side * d < 0.0) discard;
  vec4 c = texture2D(face, v);
  if (c.a < 0.1) discard;
  float edge = min(min(v.x, 1.0 - v.x), min(v.y, 1.0 - v.y));
  float notch = pow(max(0.0, sin(v.y * 69.0 + seed) * cos(v.y * 23.0)), 8.0) * 0.05 * wear;
  if (min(v.x, 1.0 - v.x) < notch) discard;
  if (abs(d) < 0.016) c.rgb = mix(c.rgb, vec3(0.95, 0.91, 0.83), 0.92);
  float seamGlow = exp(-abs(d) * 30.0) * heat;
  c.rgb += vec3(2.8, 0.95, 0.18) * seamGlow;
  c.rgb += vec3(2.4, 0.52, 0.04) * heat * exp(-edge * (22.0 + 9.0 * sin(v.y * 24.0 + time * 9.0)));
  gl_FragColor = vec4(c.rgb, c.a * fade);
  #include <colorspace_fragment>
}
`

const ripFlashFragment = /* glsl */ `
uniform float progress;
uniform float seed;
varying vec2 v;

${cardTearShader}

void main() {
  float d = abs(v.x - seam(v.y));
  float seamFlash = exp(-d * 24.0) * (1.0 - smoothstep(0.0, 1.0, progress));
  float r = length((v - vec2(0.5)) * vec2(1.0, 1.35));
  float ringR = 0.08 + progress * 0.72;
  float ring = exp(-abs(r - ringR) * 28.0) * (1.0 - progress);
  float burst = max(seamFlash * 1.4, ring * 1.15);
  vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.92, 0.55), clamp(seamFlash, 0.0, 1.0));
  if (burst < 0.02) discard;
  gl_FragColor = vec4(col * 1.8, clamp(burst, 0.0, 1.0));
}
`

export function CardImpact({
  textures,
  portraitRect = portraitWindow,
  destroyAt = -Infinity,
  torn = false,
  ultAt = -Infinity,
  fireAt = -Infinity,
  seed,
  wear,
  color,
  reducedMotion,
}: {
  textures: (Texture | null)[]
  portraitRect?: { x: number; y: number; width: number; height: number }
  destroyAt?: number
  torn?: boolean
  ultAt?: number
  fireAt?: number
  seed: number
  wear: number
  color: string
  reducedMotion: boolean
}) {
  const shards = useRef<Group>(null)
  const particles = useRef<Group>(null)
  const beam = useRef<Mesh>(null)
  const tearFlash = useRef<Mesh>(null)

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = faceSize.width
    canvas.height = faceSize.height
    const ctx = canvas.getContext('2d')!
    const [frame, bg, ...layers] = textures
    ctx.save()
    ctx.beginPath()
    ctx.rect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    ctx.clip()
    ctx.fillStyle = '#120b1f'
    ctx.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    if (bg?.image) {
      ctx.drawImage(bg.image as CanvasImageSource, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    }
    for (const map of layers) {
      if (map?.image) {
        ctx.drawImage(map.image as CanvasImageSource, portraitRect.x, portraitRect.y, portraitRect.width, portraitRect.height)
      }
    }
    ctx.restore()
    if (frame?.image) {
      ctx.drawImage(frame.image as CanvasImageSource, 0, 0)
    }
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    return result
  }, [...textures, portraitRect.x, portraitRect.y, portraitRect.width, portraitRect.height])

  const mats = useMemo(
    () =>
      [-1, 1].map(
        (side) =>
          new ShaderMaterial({
            transparent: true,
            side: DoubleSide,
            vertexShader: tearVertex,
            fragmentShader: tearFragment,
            uniforms: {
              face: { value: texture },
              side: { value: side },
              wear: { value: 0 },
              seed: { value: 0 },
              fade: { value: 1 },
              heat: { value: 0 },
              time: { value: 0 },
            },
          }),
      ),
    [texture],
  )

  const shaft = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { light: { value: new Color(color) }, strength: { value: 0 }, time: { value: 0 } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform vec3 light;uniform float strength;uniform float time;
          void main(){float ray=pow(max(0.,cos(v.x*50.265+sin(v.y*4.+time)*.33)),9.);
          float intensity=(.14+.62*ray)*pow(1.-v.y,1.35)*smoothstep(0.,.07,v.y)*strength;
          gl_FragColor=vec4(light*1.9,intensity);}`,
      }),
    [color],
  )

  const ripFlashMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { progress: { value: 1 }, seed: { value: seed } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: ripFlashFragment,
      }),
    [seed],
  )

  useEffect(() => () => {
    shaft.dispose()
    ripFlashMat.dispose()
  }, [shaft, ripFlashMat])
  useEffect(() => () => {
    texture.dispose()
    mats.forEach((m) => m.dispose())
  }, [texture, mats])

  useFrame(({ clock }) => {
    if (!shards.current || !particles.current || !beam.current) return
    const now = performance.now()
    const tearAge = Number.isFinite(destroyAt) ? (now - destroyAt) / 1000 : -1
    const ultAge = Number.isFinite(ultAt) ? (now - ultAt) / 1000 : -1
    const fireAge = Number.isFinite(fireAt) ? (now - fireAt) / 1000 : -1

    const isTorn = tearAge >= 0 || torn
    const freshTear = tearAge >= 0 && tearAge < 2.2
    const ult = ultAge >= 0 && ultAge < 2.6
    const firing = fireAge >= 0 && fireAge < 2.2

    // Keep torn card RESTING FLAT IN TWO HALVES right on the tabletop (never vanishing!)
    shards.current.visible = isTorn
    if (isTorn) {
      const progress = tearAge >= 0 ? Math.min(1, Math.max(0, tearAge) / (reducedMotion ? 0.05 : 0.78)) : 1
      const ease = 1 - (1 - progress) ** 3
      const ripPop = tearAge >= 0 && progress < 1 ? Math.sin(progress * Math.PI) * 0.14 : 0
      const coolHeat = tearAge >= 0 ? Math.max(0, 1 - tearAge / 2.1) * 1.25 : 0
      for (let i = 0; i < 2; i++) {
        const obj = shards.current.children[i]
        const m = mats[i].uniforms
        const dir = i * 2 - 1
        obj.position.set(dir * 0.28 * ease, dir * 0.08 * ease, 0.014 + ripPop)
        obj.rotation.set(0, 0, -dir * 0.18 * ease)
        m.wear.value = Math.max(0.65, wear)
        m.seed.value = seed
        m.fade.value = 1.0
        m.heat.value = coolHeat
        m.time.value = Math.max(0, tearAge)
      }
    }

    if (tearFlash.current) {
      const flashActive = tearAge >= 0 && tearAge < 0.95
      tearFlash.current.visible = flashActive
      if (flashActive) {
        ripFlashMat.uniforms.progress.value = Math.min(1, tearAge / 0.95)
        ripFlashMat.uniforms.seed.value = seed
      }
    }

    const level = ult ? Math.min(1, ultAge * 3, (2.6 - ultAge) * 2) : 0
    beam.current.visible = level > 0
    shaft.uniforms.strength.value = level
    shaft.uniforms.time.value = clock.elapsedTime

    particles.current.visible = ult || firing || freshTear
    if (particles.current.visible) {
      const t = ult ? ultAge : firing ? fireAge : Math.max(0, tearAge)
      particles.current.children.forEach((p, i) => {
        if (freshTear && !ult && !firing) {
          const cycle = (Math.max(0, t) * 1.25 + i * 0.17) % 1
          const sideDir = i % 2 === 0 ? 1 : -1
          const spreadX = sideDir * (0.04 + cycle * (0.45 + (i % 5) * 0.14))
          const startY = -0.92 + (i / 20) * 1.84
          p.position.set(spreadX, startY + cycle * 0.42, 0.08 + Math.sin(cycle * Math.PI) * 0.55)
          p.rotation.set(t * 5 + i, t * 4 + i * 0.7, i)
          p.scale.setScalar((1 - cycle) * 0.085)
        } else {
          const cycle = (Math.max(0, t) * 1.4 + i * 0.618) % 1
          const angle = i * 2.4 + t * 1.5
          p.position.set(Math.cos(angle) * (0.72 + cycle * 0.28), -0.85 + cycle * 2.75, 0.1 + Math.sin(angle) * 0.18)
          p.scale.setScalar((1 - cycle) * 0.052)
        }
      })
    }
  })

  return (
    <>
      <group ref={shards} position-z={0.012} visible={false}>
        {mats.map((mat, i) => (
          <mesh key={i} material={mat}>
            <planeGeometry args={[1.62, 2.29, 12, 30]} />
          </mesh>
        ))}
      </group>
      <mesh ref={tearFlash} position-z={0.05} visible={false} material={ripFlashMat} renderOrder={26}>
        <planeGeometry args={[2.1, 2.7]} />
      </mesh>
      <mesh ref={beam} position-y={2.1} rotation-x={0.24} visible={false} material={shaft}>
        <cylinderGeometry args={[0.16, 0.56, 3.8, 40, 1, true]} />
      </mesh>
      <group ref={particles} visible={false}>
        {Array.from({ length: 20 }, (_, i) => (
          <mesh key={i}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={ultAt > fireAt ? color : i % 2 ? '#ff8a24' : '#ffe6a3'} />
          </mesh>
        ))}
      </group>
    </>
  )
}
