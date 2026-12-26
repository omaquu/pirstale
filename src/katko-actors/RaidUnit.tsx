import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { Matrix4, Vector3, Vector4, type Group, type Points } from 'three'
import { useArtHostScene } from '../overlay/ArenaArtLayer'
import type { ActorSlot } from '../overlay/InkActors'
import { PlayerGaussian, StunBirdsHalo, usesPlayerGaussian } from '../overlay/PlayerGaussian'
import { registerPlayerSocket } from '../overlay/playerSockets'
import { releaseMs } from '../overlay/playerBattlePose.js'
import { SpiderSilkBinding, spiderVenomStrength } from '../overlay/scenes/SpiderPlayerEffects'
import { socket42 } from '../katko/rig42-motion.mjs'
import { makeMaterials } from './material'
import { acquire, type RaidModel } from './model'
import { castStart, poseAt } from './motion.mjs'

type Props = { slot: ActorSlot; reducedMotion: boolean; partySize: number }

export default function RaidUnit({ id, slot, reducedMotion, partySize }: Props & { id: number }) {
  const [attackAt, setAttackAt] = useState(slot.attackAt ?? -Infinity)
  useLayoutEffect(() => {
    setAttackAt(previous => castStart(id, previous, slot.attackAt ?? -Infinity))
  }, [id, slot.attackAt])
  // Heal-only soldiers emit charge → heal (no attack). The overlay exposes
  // the charge on the caster, but only HP/FX on the patient, not a heal clock.
  useLayoutEffect(() => {
    if (slot.charging && (id === 26 || id === 29)) setAttackAt(performance.now())
  }, [id, slot.charging])
  const [model, setModel] = useState<RaidModel | null>()
  useEffect(() => {
    let mounted = true
    const lease = acquire(id)
    void lease.ready.then(value => { if (mounted) setModel(value) })
    return () => { mounted = false; lease.release() }
  }, [id])
  if (model === null && usesPlayerGaussian(slot)) return <PlayerGaussian slot={slot} reducedMotion={reducedMotion} castShadow />
  if (!model || model.doc.id !== id) return null
  return <Rig model={model} partySize={partySize} slot={{ ...slot, attackAt }} reducedMotion={reducedMotion} />
}

function Rig({ model, slot, reducedMotion, partySize }: Props & { model: RaidModel }) {
  const scene = useArtHostScene()
  const body = useRef<Points>(null)
  const shadow = useRef<Points>(null)
  const silk = useRef<Group>(null)
  const { doc, bottom } = model
  const { joints, depth, body: material } = useMemo(makeMaterials, [])
  const tmp = useMemo(() => ({ viewport: new Vector4(), shot: new Matrix4(), scale: new Vector3(),
    socket: { muzzle: new Vector3(), release: new Vector3(), releaseReady: false }, last: -Infinity }), [])
  const phase = useMemo(() => Array.from(slot.id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 997 / 97, [slot.id])
  useLayoutEffect(() => registerPlayerSocket(scene, slot.id, tmp.socket), [scene, slot.id, tmp])
  useEffect(() => () => { material.dispose(); depth.dispose() }, [material, depth])
  // Keep the Kätkö relative sizes, leaving room between adjacent raid seats.
  const size = doc.id === 1 ? .79 : [8, 15, 16, 23].includes(doc.id) ? .82 : 1.02
  const scale = slot.scale * size * (partySize === 1 ? 1.14 : partySize > 6 ? .88 : .91)
  const [x, y, z] = slot.position
  function transform(target: Matrix4, state: ReturnType<typeof poseAt>) {
    return target.makeRotationY(state.yaw).scale(tmp.scale.setScalar(scale))
      .setPosition(x + state.x, y + state.lift - bottom * scale, z + state.z)
  }
  useFrame(() => {
    const actor = body.current
    if (!actor) return
    const now = performance.now()
    const state = poseAt(doc, slot, now, reducedMotion, phase)
    joints.value.set(state.pose.flat)
    material.uniforms.hit.value = state.flash
    material.uniforms.frost.value = Number(!!slot.frozen)
    material.uniforms.venom.value = slot.spiderStatus ? spiderVenomStrength(slot.poisoned, slot.poisonTickAt, reducedMotion) : 0
    transform(actor.matrix, state)
    actor.matrixWorldNeedsUpdate = true
    actor.updateWorldMatrix(true, false)
    for (const proxy of [shadow.current, silk.current]) {
      if (!proxy) continue
      proxy.matrix.copy(actor.matrixWorld)
      proxy.matrixWorldNeedsUpdate = true
    }
    const { socket } = tmp
    socket.muzzle.fromArray(socket42(doc, state.pose)).applyMatrix4(actor.matrixWorld)
    const at = slot.attackAt ?? -Infinity
    if (tmp.last !== at) { tmp.last = at; socket.releaseReady = false }
    if (!socket.releaseReady && Number.isFinite(at) && now >= at + releaseMs) {
      const shot = poseAt(doc, slot, at + releaseMs, reducedMotion, phase)
      transform(tmp.shot, shot)
      if (actor.parent) tmp.shot.premultiply(actor.parent.matrixWorld)
      socket.release.fromArray(socket42(doc, shot.pose)).applyMatrix4(tmp.shot)
      socket.releaseReady = true
    }
  }, -1)
  return <>
    <points ref={body} name={`Kätkö ${doc.id} · ${slot.id}`} matrixAutoUpdate={false} frustumCulled={false}
      geometry={model.geometry} material={material} dispose={null} onBeforeRender={gl => {
        material.uniforms.height.value = gl.getCurrentViewport(tmp.viewport).w
      }} />
    {createPortal(<points ref={shadow} geometry={model.shadow} matrixAutoUpdate={false} frustumCulled={false}
      castShadow customDepthMaterial={depth}>
      <pointsMaterial colorWrite={false} depthWrite={false} />
    </points>, scene)}
    {slot.spiderStatus && slot.webbed && createPortal(<group ref={silk} matrixAutoUpdate={false}>
      <SpiderSilkBinding reducedMotion={reducedMotion} />
    </group>, scene)}
    {slot.stunned && <StunBirdsHalo position={slot.position} height={1.08 * scale} reducedMotion={reducedMotion} />}
  </>
}
