import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { GraveyardMist } from './GraveyardMist'
import { GraveyardTerrain } from './GraveyardTerrain'
import { KalmaActor } from './KalmaActor'
import { KalmaSkulls } from './effects/skulls'
import { makeKalmaEffect, moveDuration, type KalmaCombat, type KalmaSlot, type KalmaTrial } from './kalmaTrial'

export { kalmaMoves, type KalmaMove, type KalmaCombat, type KalmaTrial } from './kalmaTrial'

function KalmaAttack({ trial, slots, reducedMotion }: {
  trial: KalmaTrial
  slots: readonly KalmaSlot[]
  reducedMotion: boolean
}) {
  // Capture the formation once for this attack so damage and loot updates cannot move its targets.
  const targets = useRef(slots).current
  const effect = useMemo(() => makeKalmaEffect(trial.move, targets, trial.targetIndex), [targets, trial.move, trial.targetIndex])
  useEffect(() => () => effect?.dispose(), [effect])
  useFrame(() => {
    if (!effect) return
    const age = performance.now() - trial.at
    effect.visible = age >= 0 && age < moveDuration[trial.move]
    if (effect.visible) effect.seek(age / 1000, 1, reducedMotion)
  })
  return effect ? <primitive object={effect} /> : null
}

function OrbitingSkulls({ target, castAt, hitAt, reducedMotion }: {
  target: KalmaSlot
  castAt: number
  hitAt: number
  reducedMotion: boolean
}) {
  const [x, y, z] = target.position
  const effect = useMemo(() => new KalmaSkulls([[x, y + .60, z]], [-.88, 2.45, -1.90]), [x, y, z])
  useEffect(() => () => effect.dispose(), [effect])
  useFrame(() => {
    const now = performance.now()
    effect.seek((now - castAt) / 1000, 1, reducedMotion, true, (now - hitAt) / 1000)
  })
  return <primitive object={effect} />
}

function Guard({ state, reducedMotion }: { state: KalmaCombat; reducedMotion: boolean }) {
  const guard = useMemo(() => makeKalmaEffect('shield', [])!, [])
  useEffect(() => () => guard.dispose(), [guard])
  useFrame(() => guard.seek((performance.now() - state.shieldAt) / 1000, 1, reducedMotion))
  return <>
    <primitive object={guard} />
    <Html center position={[0, 1.57, -1.23]} zIndexRange={[8, 4]} style={{ pointerEvents: 'none' }}>
      <div style={{ color: '#edf2da', background: '#182421eb', border: '1px solid #879981',
        padding: '2px 6px', borderRadius: 3, whiteSpace: 'nowrap', font: 'bold 12px system-ui' }}>
        Kilpiluusto · {state.shieldHp} / {state.shieldMaxHp} HP
        <progress value={state.shieldHp} max={state.shieldMaxHp}
          style={{ display: 'block', width: '100%', height: 4, accentColor: '#a1bf88' }} />
      </div>
    </Html>
  </>
}

export default function KalmaArena({ reducedMotion, trial, defeated = false, slots = [], kalmaCombat }: {
  reducedMotion: boolean
  trial?: KalmaTrial
  defeated?: boolean
  slots?: readonly KalmaSlot[]
  kalmaCombat?: KalmaCombat
}) {
  const persistentMove = kalmaCombat && (trial?.move === 'shield' || trial?.move === 'skulls')
  const target = kalmaCombat ? slots[kalmaCombat.skullTargetIndex] : undefined
  return <>
    <GraveyardTerrain />
    <GraveyardMist reducedMotion={reducedMotion} />
    {!defeated && <KalmaActor trial={trial} reducedMotion={reducedMotion} />}
    {!defeated && trial && !persistentMove &&
      <KalmaAttack key={trial.at} trial={trial} slots={slots} reducedMotion={reducedMotion} />}
    {!defeated && kalmaCombat && kalmaCombat.shieldHp > 0 &&
      <Guard state={kalmaCombat} reducedMotion={reducedMotion} />}
    {!defeated && kalmaCombat && target && Number.isFinite(kalmaCombat.skullsAt) &&
      <OrbitingSkulls castAt={kalmaCombat.skullsAt} hitAt={kalmaCombat.skullHitAt}
        target={target} reducedMotion={reducedMotion} />}
  </>
}

