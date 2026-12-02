import { useCursor, useTexture } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Color, Group, MathUtils, Path, ShaderMaterial, Shape, SRGBColorSpace, type Texture } from 'three'
import { artPath } from '../cards/card'
import { faceSize, imageWindow, landscapeWindow, paintFace, portraitWindow } from '../cards/face'
import { maxUses } from '../cards/equipment.mjs'
import type { Card, PracticeHit } from '../cards/card'
import { CardFlames } from './CardFlames'
import { CardImpact } from './CardImpact'
import { cardBack, cardFront, cardFrostOverlay, cardWearOverlay } from './textures'

const width = 1.65
const height = 2.32

function roundedCard(w: number, h: number, radius: number) {
  const shape = new Shape()
  const x = w / 2
  const y = h / 2
  shape.moveTo(-x + radius, -y)
  shape.lineTo(x - radius, -y)
  shape.quadraticCurveTo(x, -y, x, -y + radius)
  shape.lineTo(x, y - radius)
  shape.quadraticCurveTo(x, y, x - radius, y)
  shape.lineTo(-x + radius, y)
  shape.quadraticCurveTo(-x, y, -x, y - radius)
  shape.lineTo(-x, -y + radius)
  shape.quadraticCurveTo(-x, -y, -x + radius, -y)
  return shape
}

const cardShape = roundedCard(width - 0.017, height - 0.017, 0.087)
const sx = (width - 0.034) / faceSize.width
const sy = (height - 0.034) / faceSize.height
const left = (imageWindow.x - faceSize.width / 2) * sx
const top = (faceSize.height / 2 - imageWindow.y) * sy
const right = left + imageWindow.width * sx
const bottom = top - imageWindow.height * sy
const windowHole = new Path()
windowHole.moveTo(left, top)
windowHole.lineTo(right, top)
windowHole.lineTo(right, bottom)
windowHole.lineTo(left, bottom)
windowHole.closePath()
cardShape.holes.push(windowHole)
const extrusion = { depth: 0.096, bevelEnabled: false, curveSegments: 7 }

const wearFrontVertex = /* glsl */ `
varying vec2 vUv;
uniform float uWear;
uniform float uSeed;
void main() {
  vUv = uv;
  vec3 p = position;
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  float corner = rimX * rimY;
  float bend = sin(vUv.y * 42.0 + uSeed) * rimX * 0.068
             + cos(vUv.x * 29.0 + uSeed * 1.7) * corner * 0.075
             + sin(vUv.x * 13.0 + vUv.y * 19.0 + uSeed) * 0.016;
  p.z += uWear * bend;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const wearFrontFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
uniform float uFlash;
uniform float uHeat;
uniform float uFrozen;
uniform float uTime;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  float nx = pow(max(0.0, sin(uv.y * 57.0 + seed) * cos(uv.y * 21.0 + seed * 0.5)), 7.0);
  float ny = pow(max(0.0, sin(uv.x * 49.0 + seed * 1.3) * cos(uv.x * 17.0)), 7.0);
  // Prominent top V-rip & bottom-left tear at heavy damage (Image 2!)
  float topRip = max(0.0, 1.0 - abs(uv.x - 0.48) * 16.0) * smoothstep(0.42, 0.92, wear) * 0.068 * step(0.85, uv.y);
  float cornerRip = smoothstep(0.44, 0.94, wear) * max(0.0, 0.14 - length(uv - vec2(0.0, 0.0))) * 0.55;
  return max(max(nx, ny) * 0.036 * wear, max(topRip, cornerRip));
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;

  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edge = min(edgeX, edgeY);
  float notch = edgeNotch(vUv, uWear, uSeed);
  if (edge < notch) discard;

  if (uWear > 0.06) {
    // Bright white exposed cardstock fibers right along torn edges & frayed rim (Images 2 & 3!)
    float tearRim = 1.0 - smoothstep(0.0, 0.011, abs(edge - notch - 0.005));
    float fray = smoothstep(0.25, 0.9, uWear) * exp(-edge * 52.0);
    c.rgb = mix(c.rgb, vec3(0.95, 0.93, 0.89), clamp(max(tearRim * 0.92, fray * 0.55) * uWear, 0.0, 0.92));
  }

  // Frozen crystalline ice tint across card face when frozen by Boss Frost Breath!
  if (uFrozen > 0.01) {
    float frostRim = exp(-edge * 16.0);
    float glint = 0.5 + 0.5 * sin(vUv.x * 18.0 + vUv.y * 24.0 + uTime * 3.0);
    c.rgb = mix(c.rgb, vec3(0.68, 0.93, 1.0), uFrozen * (0.36 + frostRim * 0.45));
    c.rgb += vec3(0.35, 0.72, 1.0) * uFrozen * frostRim * (0.55 + 0.35 * glint);
  }

  c.rgb = mix(c.rgb, vec3(1.0, 0.08, 0.04), uFlash * 0.68);
  c.rgb += vec3(2.2, 0.52, 0.04) * uHeat * exp(-edge * (26.0 + 8.0 * sin(vUv.y * 24.0 + uTime * 9.0)));
  gl_FragColor = vec4(c.rgb, c.a);
  #include <colorspace_fragment>
}
`

const wearOverlayFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uWear;
uniform float uSeed;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  float nx = pow(max(0.0, sin(uv.y * 57.0 + seed) * cos(uv.y * 21.0 + seed * 0.5)), 7.0);
  float ny = pow(max(0.0, sin(uv.x * 49.0 + seed * 1.3) * cos(uv.x * 17.0)), 7.0);
  float topRip = max(0.0, 1.0 - abs(uv.x - 0.48) * 16.0) * smoothstep(0.42, 0.92, wear) * 0.068 * step(0.85, uv.y);
  float cornerRip = smoothstep(0.44, 0.94, wear) * max(0.0, 0.14 - length(uv - vec2(0.0, 0.0))) * 0.55;
  return max(max(nx, ny) * 0.036 * wear, max(topRip, cornerRip));
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.02) discard;
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  if (edge < edgeNotch(vUv, uWear, uSeed)) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}
`

const wearEdgeVertex = /* glsl */ `
varying vec2 vUv;
uniform float uWear;
uniform float uSeed;
uniform vec2 uSize;
void main() {
  vUv = position.xy / uSize + 0.5;
  vec3 p = position;
  float rimX = smoothstep(0.30, 0.50, abs(vUv.x - 0.5));
  float rimY = smoothstep(0.32, 0.50, abs(vUv.y - 0.5));
  p.z += uWear * rimX * rimY * 0.052 * sin(vUv.y * 42.0 + uSeed);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

const wearEdgeFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uWear;
uniform float uSeed;
varying vec2 vUv;

void main() {
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float nx = pow(max(0.0, sin(vUv.y * 63.0 + uSeed) * cos(vUv.y * 23.0 + uSeed * 0.5)), 6.0);
  float ny = pow(max(0.0, sin(vUv.x * 51.0 + uSeed * 1.3) * cos(vUv.x * 19.0)), 6.0);
  float notch = max(nx, ny) * 0.052 * uWear;
  if (edge < notch) discard;
  vec3 c = mix(uColor, vec3(0.09, 0.04, 0.05), smoothstep(0.42, 0.9, uWear) * 0.65);
  gl_FragColor = vec4(c, 1.0);
}
`

export function HologramCard({
  card,
  hit,
  strikeClock,
  onStrike,
  flipped,
  onFlip,
  reducedMotion,
  wear = 0,
  position = [0, 0.52, 2.68],
  rotation = [-0.48, 0, 0],
  scale = 0.84,
  faceDown = false,
  ultCharge = 0,
  burning = false,
  charging = false,
  frozen = false,
  activeTurn = false,
  hitAt = -Infinity,
  ultAt = -Infinity,
  fireAt = -Infinity,
  destroyAt = -Infinity,
  seed = 1,
  flyIn = false,
  keepVisible = false,
}: {
  card: Card
  hit?: PracticeHit
  strikeClock?: RefObject<number>
  onStrike?: (hit: PracticeHit) => void
  flipped: boolean
  onFlip: () => void
  reducedMotion: boolean
  wear?: number
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
  faceDown?: boolean
  ultCharge?: number
  burning?: boolean
  charging?: boolean
  frozen?: boolean
  activeTurn?: boolean
  hitAt?: number
  ultAt?: number
  fireAt?: number
  destroyAt?: number
  seed?: number
  flyIn?: boolean
  keepVisible?: boolean
}) {
  const float = useRef<Group>(null)
  const intact = useRef<Group>(null)
  const face = useRef<Group>(null)
  const lastReflection = useRef(0)
  const character = useRef<Group>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const mountAt = useRef(performance.now())
  const [hovered, setHovered] = useState(false)
  useCursor(hovered, 'pointer', 'auto')

  const effectiveWear = Math.max(
    wear,
    1 - card.condition.hp / Math.max(1, card.condition.maximum),
    ((maxUses - card.condition.uses) / maxUses) * 0.5,
  )
  const wearBucket = Math.round(effectiveWear * 10) / 10

  const panel = useMemo(() => cardFront(card, effectiveWear), [card, effectiveWear])
  const wearOverlay = useMemo(() => cardWearOverlay(wearBucket, seed), [wearBucket, seed])
  const frostOverlay = useMemo(() => cardFrostOverlay(seed), [seed])
  const back = useMemo(() => cardBack(card), [card])
  const edge = useMemo(() => new Color(card.tint).multiplyScalar(card.grade === 'regular' ? 0.5 : 0.86), [card.grade, card.tint])

  const [backgroundMap, portraitMap] = useTexture([
    `${artPath}/bg-${card.background}.png`,
    card.art.portrait,
  ])

  const strikeId = useRef<string>(null)
  const scenery = useMemo(() => {
    const texture = backgroundMap.clone()
    texture.colorSpace = SRGBColorSpace
    texture.repeat.set(imageWindow.width / landscapeWindow.width, imageWindow.height / landscapeWindow.height)
    texture.needsUpdate = true
    return texture
  }, [backgroundMap])
  useEffect(() => () => scenery.dispose(), [scenery])

  const frontMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        vertexShader: wearFrontVertex,
        fragmentShader: wearFrontFragment,
        uniforms: {
          uMap: { value: panel },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
          uFlash: { value: 0 },
          uHeat: { value: 0 },
          uFrozen: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [panel, seed],
  )

  const wearMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: wearFrontVertex,
        fragmentShader: wearOverlayFragment,
        uniforms: {
          uMap: { value: wearOverlay },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
        },
      }),
    [wearOverlay, seed],
  )

  const edgeMat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: wearEdgeVertex,
        fragmentShader: wearEdgeFragment,
        uniforms: {
          uColor: { value: edge },
          uWear: { value: effectiveWear },
          uSeed: { value: seed * 17.3 },
          uSize: { value: [width, height] },
        },
      }),
    [edge, seed],
  )

  useEffect(() => () => frontMat.dispose(), [frontMat])
  useEffect(() => () => wearMat.dispose(), [wearMat])
  useEffect(() => () => edgeMat.dispose(), [edgeMat])
  useEffect(() => () => { wearOverlay.dispose(); frostOverlay.dispose() }, [wearOverlay, frostOverlay])

  useLayoutEffect(() => {
    if (!hit || strikeId.current === hit.id) return
    strikeId.current = hit.id
    if (strikeClock) strikeClock.current = performance.now()
    onStrike?.(hit)
  }, [hit, strikeClock, onStrike])

  useEffect(() => {
    for (const texture of [backgroundMap, portraitMap]) {
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 4
      texture.needsUpdate = true
    }
  }, [backgroundMap, portraitMap])

  useEffect(() => () => {
    panel.dispose()
    back.dispose()
  }, [panel, back])

  useFrame(({ clock }, dt) => {
    if (!float.current || !face.current || !character.current) return
    const time = clock.elapsedTime
    const now = performance.now()
    const tiltX = hovered && !reducedMotion ? pointer.current.y * -0.21 : 0
    const tiltY = hovered && !reducedMotion ? pointer.current.x * 0.28 : 0

    const hurtAge = (now - hitAt) / 1000
    const ultAge = (now - ultAt) / 1000
    const fireAge = (now - fireAt) / 1000
    const tearAge = (now - destroyAt) / 1000

    const shock = hurtAge >= 0 && hurtAge < 0.75
    const tearing = tearAge >= 0 && tearAge < 2.6
    const firing = fireAge >= 0 && fireAge < 1.15
    const ultLift = ultAge >= 0 && ultAge < 2.2 ? Math.sin(Math.min(1, ultAge / 2.2) * Math.PI) * 0.14 : 0
    const chargeLift = charging || activeTurn ? 0.045 : 0

    const entry = flyIn && !reducedMotion ? Math.min(1, (now - mountAt.current) / 480) : 1
    const entryEase = 1 - (1 - entry) ** 3

    const retired = card.condition.hp === 0 || card.condition.uses === 0
    float.current.visible = keepVisible || !retired || tearing || shock || (!!hit && strikeClock !== undefined && (now - strikeClock.current) / 1000 < 2.4)
    if (intact.current) intact.current.visible = !tearing

    const targetFlip = flipped || faceDown ? Math.PI : 0
    face.current.rotation.y = reducedMotion ? targetFlip : MathUtils.damp(face.current.rotation.y, targetFlip, 7, dt)
    // Lift gently ONLY while flipping so the flat card never clips into the tabletop!
    const flipArc = Math.sin(face.current.rotation.y) * 0.44 * scale

    const shakeX = shock && !reducedMotion ? 0.09 * Math.sin(hurtAge * 78) * Math.exp(-hurtAge * 5) : 0
    // Resting flush ON the table (zero idle floating bob!)
    float.current.position.set(
      position[0] + shakeX,
      position[1] + flipArc + ultLift + chargeLift + (1 - entryEase) * 0.85,
      position[2] + (1 - entryEase) * 1.15,
    )
    float.current.scale.setScalar(scale * (0.88 + 0.12 * entryEase + (charging || activeTurn ? 0.04 : 0) + (ultLift > 0 ? 0.06 : 0)))
    float.current.rotation.order = 'YXZ'
    float.current.rotation.x = MathUtils.damp(float.current.rotation.x, rotation[0] + tiltX * 0.45, hovered ? 8 : 5, dt)
    float.current.rotation.y = MathUtils.damp(float.current.rotation.y, rotation[1] + tiltY * 0.45, hovered ? 8 : 5, dt)
    float.current.rotation.z = rotation[2]

    frontMat.uniforms.uWear.value = effectiveWear
    frontMat.uniforms.uFlash.value = shock ? Math.exp(-hurtAge * 5) : 0
    frontMat.uniforms.uHeat.value = !frozen && (firing || burning || charging) ? 0.95 : ultLift > 0 ? 0.7 : 0
    frontMat.uniforms.uFrozen.value = frozen ? 1.0 : 0.0
    frontMat.uniforms.uTime.value = time
    wearMat.uniforms.uWear.value = effectiveWear
    edgeMat.uniforms.uWear.value = effectiveWear

    const yaw = float.current.rotation.y + face.current.rotation.y
    const viewX = Math.sin(yaw)
    const viewY = Math.sin(float.current.rotation.x + Math.PI / 2)
    scenery.offset.set((1 - scenery.repeat.x) * (0.5 + 0.42 * viewX), (1 - scenery.repeat.y) * (0.5 + 0.42 * viewY))
    character.current.position.set(-viewX * 0.022, -viewY * 0.016, 0)

    if (card.grade !== 'regular' && !reducedMotion && !faceDown) {
      const reflection = Math.round(MathUtils.clamp(viewX * 2.4 - viewY * 0.6, -1, 1) * 12)
      if (reflection !== lastReflection.current) {
        const ctx = (panel.image as HTMLCanvasElement).getContext('2d')
        if (ctx) paintFace(ctx, card, reflection / 12, effectiveWear)
        panel.needsUpdate = true
        lastReflection.current = reflection
      }
    }
  })

  function moveCard(event: ThreeEvent<PointerEvent>) {
    if (!event.uv) return
    pointer.current.x = event.uv.x * 2 - 1
    pointer.current.y = event.uv.y * 2 - 1
  }

  const now = performance.now()
  const ultReady = ultCharge >= 100
  const ultActive = now - ultAt >= 0 && now - ultAt < 2200
  const fireActive = now - fireAt >= 0 && now - fireAt < 1150
  const tearActive = now - destroyAt >= 0 && now - destroyAt < 2600
  // Flames ignite while charging / burning / ult-ready, and extinguish cleanly once the fireball fires!
  const flameActive = !faceDown && !tearActive && !frozen && (burning || charging || ultReady || ultActive || fireActive)
  const flameIntensity = ultActive ? 1.15 : burning || charging || fireActive ? 1.05 : ultReady ? 0.85 : 0

  return (
    <group ref={float} position={position} rotation={rotation} scale={scale}>
      <group ref={face}>
        <group ref={intact}>
          <mesh position-z={-0.049} material={edgeMat}>
            <extrudeGeometry args={[cardShape, extrusion]} />
          </mesh>
          <mesh position-z={0.049} material={frontMat}>
            <planeGeometry args={[width - 0.034, height - 0.034, 16, 24]} />
          </mesh>
          <ArtLayer map={scenery} depth={-0.042} rect={imageWindow} />
          <group ref={character}>
            <ArtLayer map={portraitMap} depth={0.002} />
          </group>
          {wearBucket > 0.05 && (
            <mesh position-z={0.053} material={wearMat} renderOrder={18}>
              <planeGeometry args={[width - 0.034, height - 0.034, 16, 24]} />
            </mesh>
          )}
          {frozen && !faceDown && (
            <mesh position-z={0.062} renderOrder={22}>
              <planeGeometry args={[width + 0.04, height + 0.04]} />
              <meshBasicMaterial map={frostOverlay} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          )}
          <mesh rotation-y={Math.PI} position-z={-0.051}>
            <planeGeometry args={[width - 0.034, height - 0.034]} />
            <meshBasicMaterial map={back} alphaTest={0.5} toneMapped={false} />
          </mesh>
        </group>

        <CardFlames
          active={flameActive}
          intensity={flameIntensity}
          tint={ultReady || ultActive ? card.tint : undefined}
          seed={Math.round(seed * 97) + 3}
          reducedMotion={reducedMotion}
        />

        <CardImpact
          textures={[panel, backgroundMap, portraitMap]}
          destroyAt={destroyAt}
          ultAt={ultAt}
          fireAt={fireAt}
          seed={seed}
          wear={effectiveWear}
          color={card.tint}
          reducedMotion={reducedMotion}
        />

        <mesh
          visible={false}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onPointerMove={moveCard}
          onClick={(event) => {
            event.stopPropagation()
            onFlip()
          }}
        >
          <boxGeometry args={[width, height, 0.13]} />
        </mesh>
      </group>
    </group>
  )
}

function ArtLayer({ map, depth, rect = portraitWindow }: { map: Texture; depth: number; rect?: typeof portraitWindow }) {
  return (
    <mesh position={[(rect.x + rect.width / 2 - faceSize.width / 2) * sx, (faceSize.height / 2 - rect.y - rect.height / 2) * sy, depth]} renderOrder={depth * 40}>
      <planeGeometry args={[rect.width * sx, rect.height * sy]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.025} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
