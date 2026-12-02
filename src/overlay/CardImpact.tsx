import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, Mesh, ShaderMaterial, SRGBColorSpace, type Texture } from 'three'
import { faceSize, imageWindow, portraitWindow } from '../cards/face'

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

float seam(float y) {
  return 0.49 + 0.11 * (y - 0.5) + 0.028 * sin(y * 31.0 + seed) + 0.012 * sin(y * 117.0 + seed) + 0.006 * sin(y * 275.0);
}

void main() {
  float d = v.x - seam(v.y);
  if (side * d < 0.0) discard;
  vec4 c = texture2D(face, v);
  if (c.a < 0.1) discard;
  float edge = min(min(v.x, 1.0 - v.x), min(v.y, 1.0 - v.y));
  float notch = pow(max(0.0, sin(v.y * 69.0 + seed) * cos(v.y * 23.0)), 8.0) * 0.05 * wear;
  if (min(v.x, 1.0 - v.x) < notch) discard;
  if (abs(d) < 0.008) c.rgb = vec3(0.92, 0.72, 0.45);
  c.rgb += vec3(2.4, 0.52, 0.04) * heat * exp(-edge * (26.0 + 9.0 * sin(v.y * 24.0 + time * 9.0)));
  gl_FragColor = vec4(c.rgb, c.a * fade);
  #include <colorspace_fragment>
}
`

export function CardImpact({
  textures,
  destroyAt = -Infinity,
  ultAt = -Infinity,
  fireAt = -Infinity,
  seed = 0.5,
  wear,
  color,
  reducedMotion,
}: {
  textures: Texture[]
  destroyAt?: number
  ultAt?: number
  fireAt?: number
  seed?: number
  wear: number
  color: string
  reducedMotion: boolean
}) {
  const shards = useRef<Group>(null)
  const particles = useRef<Group>(null)
  const beam = useRef<Mesh>(null)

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
    ctx.drawImage(bg.image as CanvasImageSource, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    for (const map of layers) {
      ctx.drawImage(map.image as CanvasImageSource, portraitWindow.x, portraitWindow.y, portraitWindow.width, portraitWindow.height)
    }
    ctx.restore()
    ctx.drawImage(frame.image as CanvasImageSource, 0, 0)
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    return result
  }, textures)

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

  useEffect(() => () => shaft.dispose(), [shaft])
  useEffect(() => () => {
    texture.dispose()
    mats.forEach((m) => m.dispose())
  }, [texture, mats])

  useFrame(({ clock }) => {
    if (!shards.current || !particles.current || !beam.current) return
    const now = performance.now()
    const tearAge = (now - destroyAt) / 1000
    const ultAge = (now - ultAt) / 1000
    const fireAge = (now - fireAt) / 1000

    const tearing = tearAge >= 0 && tearAge < 2.6
    const ult = ultAge >= 0 && ultAge < 2.6
    const firing = fireAge >= 0 && fireAge < 2.2

    shards.current.visible = tearing
    if (tearing) {
      for (let i = 0; i < 2; i++) {
        const obj = shards.current.children[i]
        const m = mats[i].uniforms
        const dir = i * 2 - 1
        const separation = Math.max(0, tearAge - 0.1)
        obj.position.set(dir * separation * (reducedMotion ? 0.13 : 0.48), -0.33 * separation ** 2, 0)
        obj.rotation.z = -dir * separation * 0.44
        obj.rotation.y = dir * separation * 0.3
        m.wear.value = Math.max(0.4, wear)
        m.seed.value = seed * 31
        m.fade.value = Math.max(0, 1 - separation / 1.65)
        m.heat.value = 0.85
        m.time.value = tearAge
      }
    }

    const level = ult ? Math.min(1, ultAge * 3, (2.6 - ultAge) * 2) : 0
    beam.current.visible = level > 0
    shaft.uniforms.strength.value = level
    shaft.uniforms.time.value = clock.elapsedTime

    particles.current.visible = ult || firing || tearing
    if (particles.current.visible) {
      const t = ult ? ultAge : firing ? fireAge : tearAge
      particles.current.children.forEach((p, i) => {
        const cycle = (Math.max(0, t) * 1.4 + i * 0.618) % 1
        const angle = i * 2.4 + t * 1.5
        p.position.set(Math.cos(angle) * (0.72 + cycle * 0.28), -0.85 + cycle * 2.75, 0.1 + Math.sin(angle) * 0.18)
        p.scale.setScalar((1 - cycle) * 0.052)
      })
    }
  })

  return (
    <>
      <group ref={shards} position-z={0.065} visible={false}>
        {mats.map((mat, i) => (
          <mesh key={i} material={mat}>
            <planeGeometry args={[1.62, 2.29, 12, 30]} />
          </mesh>
        ))}
      </group>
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
