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
import { cardBack, cardFront } from './textures'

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
uniform float uTime;
varying vec2 vUv;

float edgeNotch(vec2 uv, float wear, float seed) {
  float nx = pow(max(0.0, sin(uv.y * 63.0 + seed) * cos(uv.y * 23.0 + seed * 0.5)), 6.0);
  float ny = pow(max(0.0, sin(uv.x * 51.0 + seed * 1.3) * cos(uv.x * 19.0)), 6.0);
  return max(nx, ny) * 0.052 * wear;
}

void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;

  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edge = min(edgeX, edgeY);
  float notch = edgeNotch(vUv, uWear, uSeed);
  if (edge < notch) discard;

  if (uWear > 0.02) {
    // Persistent paper-fiber tears & diagonal crease lines across corners and rims
    float tearRim = 1.0 - smoothstep(0.0, 0.008, abs(edge - notch - 0.007));
    float creaseA = 1.0 - smoothstep(0.0, 0.005, abs(sin(vUv.x * 15.0 + vUv.y * 21.0 + uSeed) * 0.04 - (edge - 0.045)));
    float corner = smoothstep(0.32, 0.50, abs(vUv.x - 0.5)) * smoothstep(0.34, 0.50, abs(vUv.y - 0.5));
    float crease = max(tearRim, creaseA * (0.35 + corner * 0.9));
    c.rgb = mix(c.rgb, vec3(0.76, 0.55, 0.36), clamp(crease * uWear * 1.1, 0.0, 0.78));

    // Progressive soot / char creeping inward at moderate to heavy damage
    float charMask = smoothstep(0.42, 0.85, uWear) * exp(-edge * 22.0);
    c.rgb = mix(c.rgb, vec3(0.06, 0.03, 0.04), clamp(charMask * 0.82, 0.0, 0.82));

    // Glowing ember fissures along heavily damaged borders
    float emberZone = smoothstep(0.62, 0.95, uWear) * exp(-edge * 34.0);
    float emberPulse = 0.55 + 0.45 * sin(vUv.y * 28.0 + uTime * 7.0 + uSeed);
    c.rgb += vec3(1.9, 0.46, 0.05) * emberZone * tearRim * emberPulse;
  }

  c.rgb = mix(c.rgb, vec3(1.0, 0.08, 0.04), uFlash * 0.68);
  c.rgb += vec3(2.2, 0.52, 0.04) * uHeat * exp(-edge * (26.0 + 8.0 * sin(vUv.y * 24.0 + uTime * 9.0)));
  gl_FragColor = vec4(c.rgb, c.a);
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
  activeTurn = false,
  hitAt = -Infinity,
  ultAt = -Infinity,
  fireAt = -Infinity,
  destroyAt = -Infinity,
  seed = 1,
  flyIn = false,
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
  activeTurn?: boolean
  hitAt?: number
  ultAt?: number
  fireAt?: number
  destroyAt?: number
  seed?: number
  flyIn?: boolean
}) {
  const float = useRef<Group>(null)
  const intact = useRef<Group>(null)
  const face = useRef<Group>(null)
  const lastReflection = useRef(0)
  const wings = useRef<Group>(null)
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

  const panel = useMemo(() => cardFront(card, effectiveWear), [card, effectiveWear])
  const back = useMemo(() => cardBack(card), [card])
  const edge = useMemo(() => new Color(card.tint).multiplyScalar(card.grade === 'regular' ? 0.5 : 0.86), [card.grade, card.tint])

  const [backgroundMap, tailMap, wingsMap, portraitMap, clothingMap, earsMap, glassesMap, weaponMap] = useTexture([
    `${artPath}/bg-${card.background}.png`,
    card.art.tail,
    card.art.wings,
    card.art.portrait,
    card.art.clothing,
    card.art.ears,
    card.art.glasses,
    card.art.weapon,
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
          uTime: { value: 0 },
        },
      }),
    [panel, seed],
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
  useEffect(() => () => edgeMat.dispose(), [edgeMat])

  useLayoutEffect(() => {
    if (!hit || strikeId.current === hit.id) return
    strikeId.current = hit.id
    if (strikeClock) strikeClock.current = performance.now()
    onStrike?.(hit)
  }, [hit, strikeClock, onStrike])

  useEffect(() => {
    for (const texture of [backgroundMap, tailMap, wingsMap, portraitMap, clothingMap, earsMap, glassesMap, weaponMap]) {
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 4
      texture.needsUpdate = true
    }
  }, [backgroundMap, tailMap, wingsMap, portraitMap, clothingMap, earsMap, glassesMap, weaponMap])

  useEffect(() => () => {
    panel.dispose()
    back.dispose()
  }, [panel, back])

  useFrame(({ clock }, dt) => {
    if (!float.current || !face.current || !wings.current || !character.current) return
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
    const firing = fireAge >= 0 && fireAge < 2.2
    const ultLift = ultAge >= 0 && ultAge < 2.4 ? Math.sin(Math.min(1, ultAge / 2.4) * Math.PI) * 0.34 : 0
    const turnLift = activeTurn ? 0.16 : 0

    const entry = flyIn && !reducedMotion ? Math.min(1, (now - mountAt.current) / 480) : 1
    const entryEase = 1 - (1 - entry) ** 3

    const retired = card.condition.hp === 0 || card.condition.uses === 0
    float.current.visible = !retired || tearing || shock || (!!hit && strikeClock !== undefined && (now - strikeClock.current) / 1000 < 2.4)
    if (intact.current) intact.current.visible = !tearing

    const shakeX = shock && !reducedMotion ? 0.12 * Math.sin(hurtAge * 78) * Math.exp(-hurtAge * 5) : 0
    const bob = reducedMotion ? 0 : Math.sin(time * 1.65 + seed) * 0.025
    float.current.position.set(
      position[0] + shakeX,
      position[1] + bob + ultLift + turnLift + (1 - entryEase) * 0.9,
      position[2] + (1 - entryEase) * 1.35 - (activeTurn ? 0.18 : 0),
    )
    float.current.scale.setScalar(scale * (0.85 + 0.15 * entryEase + (activeTurn ? 0.06 : 0) + (ultLift > 0 ? 0.1 : 0)))
    float.current.rotation.order = 'YXZ'
    float.current.rotation.x = MathUtils.damp(float.current.rotation.x, rotation[0] + tiltX, hovered ? 8 : 4, dt)
    float.current.rotation.y = MathUtils.damp(
      float.current.rotation.y,
      rotation[1] + (reducedMotion ? 0 : Math.sin(time * 0.62 + seed) * 0.03) + tiltY,
      hovered ? 8 : 4,
      dt,
    )
    float.current.rotation.z = rotation[2]

    const targetFlip = flipped || faceDown ? Math.PI : 0
    face.current.rotation.y = reducedMotion ? targetFlip : MathUtils.damp(face.current.rotation.y, targetFlip, 7, dt)

    frontMat.uniforms.uWear.value = effectiveWear
    frontMat.uniforms.uFlash.value = shock ? Math.exp(-hurtAge * 5) : 0
    frontMat.uniforms.uHeat.value = firing || burning ? 0.95 : ultLift > 0 ? 0.7 : effectiveWear >= 0.65 ? 0.35 : 0
    frontMat.uniforms.uTime.value = time
    edgeMat.uniforms.uWear.value = effectiveWear

    const yaw = float.current.rotation.y + face.current.rotation.y
    const viewX = Math.sin(yaw)
    const viewY = Math.sin(float.current.rotation.x + 0.46)
    scenery.offset.set((1 - scenery.repeat.x) * (0.5 + 0.48 * viewX), (1 - scenery.repeat.y) * (0.5 + 0.48 * viewY))
    wings.current.position.set(-viewX * 0.085, -viewY * 0.06 + (reducedMotion ? 0 : Math.sin(time * 2.3) * 0.008), 0)
    character.current.position.set(-viewX * 0.025, -viewY * 0.018 + (reducedMotion ? 0 : Math.sin(time * 1.65) * 0.004), 0)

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
  const ultActive = now - ultAt >= 0 && now - ultAt < 2400
  const fireActive = now - fireAt >= 0 && now - fireAt < 2200
  const tearActive = now - destroyAt >= 0 && now - destroyAt < 2600
  const flameActive = !faceDown && !tearActive && (burning || ultReady || ultActive || fireActive || effectiveWear >= 0.65)
  const flameIntensity = ultActive ? 1.15 : burning || fireActive ? 1.0 : ultReady ? 0.88 : effectiveWear >= 0.65 ? Math.min(0.95, 0.45 + (effectiveWear - 0.65) * 1.4) : 0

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
          <group ref={wings}>
            <ArtLayer map={tailMap} depth={-0.025} />
            <ArtLayer map={wingsMap} depth={-0.021} />
          </group>
          <group ref={character}>
            <ArtLayer map={portraitMap} depth={0.002} />
            <ArtLayer map={clothingMap} depth={0.004} />
            <ArtLayer map={earsMap} depth={0.006} />
            <ArtLayer map={glassesMap} depth={0.008} />
            <ArtLayer map={weaponMap} depth={0.011} />
          </group>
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
          textures={[panel, backgroundMap, tailMap, wingsMap, portraitMap, clothingMap, earsMap, glassesMap, weaponMap]}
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
