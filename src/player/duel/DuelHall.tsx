// The duel hall: the Gaussian splat room and table, with the duelling cards lying in their slots.
// Three slots on each side: the challenger (haastaja) nearest the camera, the challenged player
// (haastettava) across the table. Cards are drawn sharp, outside the pixel layers, like the Casino's
// pay table, and are tuned with the duel hall's own Dev settings.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  AdditiveBlending, CanvasTexture, Color, MathUtils, ShaderMaterial, SRGBColorSpace, type Group, type Mesh, type MeshBasicMaterial,
} from 'three'
import type { Card } from '../../cards/card'
import { faceSize, paintFace } from '../../cards/face'
import { getDevRenderSettings } from '../../overlay/devRenderSettings'
import { paintPrintedArtwork } from '../../viewer/printedArtwork'
import { SplatInterior } from '../rooms/SplatInterior'
import { DUEL_CARD, DUEL_LIGHTS, DUEL_SLOTS, getDuelHallCloud } from './duelHallSceneData'

/** What happens to a card at this moment of the duel. */
export type DuelCardMoment = 'active' | 'hit' | 'critical' | 'dodge' | 'heal' | 'miss'
export type DuelSeat = { card: Card; hp: number; maxHp: number; moment?: DuelCardMoment }
/** Up to three seats a side; side 0 is the challenger. A missing seat leaves the slot empty. */
export type DuelTableState = { sides: [(DuelSeat | undefined)[], (DuelSeat | undefined)[]] }

const cardVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const cardFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uGray, uDim;
uniform vec3 uFlash;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.06) discard;
  float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 rgb = mix(c.rgb, vec3(l), uGray) * uDim + uFlash;
  gl_FragColor = vec4(rgb, 1.0);
  #include <colorspace_fragment>
}`

function useCardTexture(card: Card) {
  const invalidate = useThree(state => state.invalidate)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = faceSize.width
    canvas.height = faceSize.height
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    return map
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => {
    const context = (texture.image as HTMLCanvasElement).getContext('2d')
    const frame = document.createElement('canvas')
    frame.width = faceSize.width
    frame.height = faceSize.height
    const face = frame.getContext('2d')
    if (!context || !face) return
    paintFace(face, card)
    let active = true
    // The printed artwork loads asynchronously and calls back to repaint.
    function render() {
      if (!active || !context) return
      context.clearRect(0, 0, faceSize.width, faceSize.height)
      paintPrintedArtwork(context, card, render)
      context.drawImage(frame, 0, 0)
      texture.needsUpdate = true
      invalidate()
    }
    render()
    return () => { active = false }
  }, [card, invalidate, texture])
  return texture
}

const HIT = new Color('#ff3020'), CRIT = new Color('#ffb020'), HEAL = new Color('#40ff90'), NONE = new Color(0, 0, 0)

function DuelCard({ seat, side, index }: { seat: DuelSeat; side: 0 | 1; index: number }) {
  const slot = DUEL_SLOTS.find(entry => entry.side === side && entry.index === index)!
  const texture = useCardTexture(seat.card)
  const pivot = useRef<Group>(null)
  const fill = useRef<Mesh>(null)
  const flashTime = useRef(0)
  const lastMoment = useRef<DuelCardMoment | undefined>(undefined)
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: cardVertex, fragmentShader: cardFragment,
    uniforms: { uMap: { value: texture }, uGray: { value: 0 }, uDim: { value: 1 }, uFlash: { value: new Color() } },
  }), [texture])
  useEffect(() => () => material.dispose(), [material])
  const fallen = seat.hp <= 0
  const ratio = MathUtils.clamp(seat.hp / Math.max(1, seat.maxHp), 0, 1)

  useFrame(({ clock }, delta) => {
    const cfg = getDevRenderSettings()
    const step = Math.min(delta, 0.1)
    if (seat.moment !== lastMoment.current) {
      lastMoment.current = seat.moment
      flashTime.current = 0
    }
    flashTime.current += step
    const group = pivot.current
    if (group) {
      const moment = seat.moment
      // Fallen cards lie flat; the others lean up toward the camera from their near edge.
      const tilt = fallen ? 0 : MathUtils.degToRad(cfg.duelCardTilt)
      group.rotation.x = MathUtils.damp(group.rotation.x, -Math.PI / 2 + tilt, 8, step)
      const lift = moment === 'active' ? cfg.duelCardLift : 0
      group.position.y = MathUtils.damp(group.position.y, slot.position[1] + lift, 10, step)
      // A dodge slides the card aside, a hit shakes it.
      const shake = (moment === 'hit' || moment === 'critical') && flashTime.current < 0.35 ? Math.sin(clock.elapsedTime * 70) * 0.012 * (1 - flashTime.current / 0.35) : 0
      const aside = moment === 'dodge' && flashTime.current < 0.5 ? 0.14 * Math.sin(flashTime.current / 0.5 * Math.PI) : 0
      group.position.x = slot.position[0] + shake + aside
      // Push the active card a little toward the opponent.
      const lunge = moment === 'active' ? (side === 0 ? -0.08 : 0.08) : 0
      group.position.z = MathUtils.damp(group.position.z, slot.position[2] + DUEL_CARD.height / 2 + lunge, 10, step)
      const scale = cfg.duelCardScale
      group.scale.setScalar(scale)
    }
    const u = material.uniforms
    u.uGray.value = MathUtils.damp(u.uGray.value, fallen ? 1 : 0, 6, step)
    u.uDim.value = MathUtils.damp(u.uDim.value, fallen ? 0.5 : 1, 6, step)
    const color = seat.moment === 'hit' ? HIT : seat.moment === 'critical' ? CRIT : seat.moment === 'heal' ? HEAL : NONE
    const fade = Math.max(0, 1 - flashTime.current / 0.45) * cfg.duelHitFlash
    ;(u.uFlash.value as Color).copy(color).multiplyScalar(fade * 0.6)
    if (fill.current) {
      fill.current.scale.x = MathUtils.damp(fill.current.scale.x, Math.max(0.0001, ratio), 8, step)
      fill.current.position.x = -DUEL_CARD.width / 2 + DUEL_CARD.width * fill.current.scale.x / 2
      ;(fill.current.material as MeshBasicMaterial).color.setHSL(ratio * 0.33, 0.8, 0.45)
    }
  })

  // The group pivots on the card's near edge, so it leans up instead of sinking into the felt.
  return <group ref={pivot} position={[slot.position[0], slot.position[1], slot.position[2] + DUEL_CARD.height / 2]} rotation={[-Math.PI / 2, 0, 0]}>
    <mesh position={[0, DUEL_CARD.height / 2, 0.004]} material={material} renderOrder={12}>
      <planeGeometry args={[DUEL_CARD.width, DUEL_CARD.height]} />
    </mesh>
    <mesh position={[0, DUEL_CARD.height / 2, 0]} renderOrder={11}>
      <planeGeometry args={[DUEL_CARD.width + 0.012, DUEL_CARD.height + 0.012]} />
      <meshBasicMaterial color="#120c10" />
    </mesh>
    {/* HP bar below the card's near edge. */}
    <group position={[0, -0.035, 0.006]}>
      <mesh renderOrder={12}><planeGeometry args={[DUEL_CARD.width, 0.032]} /><meshBasicMaterial color="#1a1014" toneMapped={false} /></mesh>
      <mesh ref={fill} position={[0, 0, 0.002]} renderOrder={13}><planeGeometry args={[DUEL_CARD.width, 0.022]} /><meshBasicMaterial color="#5c5" toneMapped={false} /></mesh>
    </group>
  </group>
}

/** A soft glow in each empty slot, so a free slot reads as a place for a card. */
function SlotGlow({ side, index }: { side: 0 | 1; index: number }) {
  const slot = DUEL_SLOTS.find(entry => entry.side === side && entry.index === index)!
  const mesh = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const material = mesh.current?.material as MeshBasicMaterial | undefined
    if (material) material.opacity = getDevRenderSettings().duelSlotGlow * (0.22 + 0.1 * Math.sin(clock.elapsedTime * 2 + index + side * 2))
  })
  return <mesh ref={mesh} position={[slot.position[0], slot.position[1] + 0.006, slot.position[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
    <planeGeometry args={[DUEL_CARD.width + 0.06, DUEL_CARD.height + 0.06]} />
    <meshBasicMaterial color={side === 0 ? '#6a8cff' : '#ff6a5a'} transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
  </mesh>
}

export function DuelHall({ duel }: { duel?: DuelTableState }) {
  return <SplatInterior profile="duel" cloud={getDuelHallCloud} lights={DUEL_LIGHTS} background="#09070c">
    {([0, 1] as const).map(side => [0, 1, 2].map(index => {
      const seat = duel?.sides[side][index]
      return seat ? <DuelCard key={`${side}-${index}`} seat={seat} side={side} index={index} />
        : <SlotGlow key={`${side}-${index}-empty`} side={side} index={index} />
    }))}
  </SplatInterior>
}
