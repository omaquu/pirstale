import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { KalmaDeath } from './KalmaDeath'
import { VortexDust } from './effects/vortex-dust'
import { KALMA_ORIGIN, skullCastOrigin } from './kalmaTrial'
import { GraveyardMist } from './GraveyardMist'
import { GraveyardTerrain } from './GraveyardTerrain'
import { KalmaActor } from './KalmaActor'
import { KalmaScratch } from './effects/scratch'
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
  useFrame(({camera}) => {
    if (!effect) return
    const age = performance.now() - trial.at
    effect.visible = age >= 0 && age < moveDuration[trial.move]
    if (effect.visible) {
      if (effect instanceof KalmaScratch) effect.faceCamera(camera.quaternion)
      effect.seek(age / 1000, 1, reducedMotion)
    }
  })
  return effect ? <primitive object={effect} /> : null
}

function OrbitingSkulls({ targets, castAt, hitAt, reducedMotion }: {
  targets: KalmaSlot[]; castAt: number; hitAt: number; reducedMotion: boolean
}) {
  const key = targets.map(slot => slot.position.join(',')).join('|')
  const effect = useMemo(() => new KalmaSkulls(targets.map(({position:[x,y,z]})=>[x,y+.60,z] as const),
    skullCastOrigin),[key])
  useEffect(() => () => effect.dispose(), [effect])
  useFrame(() => {
    const now = performance.now()
    effect.seek((now-castAt)/1000, 1, reducedMotion, true, (now-hitAt)/1000)
  })
  return <primitive object={effect} />
}

function WhirlingDust({at,reducedMotion}:{at:number;reducedMotion:boolean}) {
  const dust=useMemo(()=>new VortexDust(),[])
  useEffect(()=>()=>dust.dispose(),[dust])
  useFrame(()=>{
    const t=(performance.now()-at)/1000
    const force=Math.max(0,Math.min(1,t/.55,(4.1-t)/.8))
    dust.visible=force>0
    if(dust.visible)dust.seek(t,force,reducedMotion?1:4.7)
  })
  return <primitive object={dust} position={KALMA_ORIGIN} scale={1.44}/>
}

function Guard({ state, reducedMotion }: { state: KalmaCombat; reducedMotion: boolean }) {
  const guard = useMemo(() => makeKalmaEffect('shield', [])!, [])
  useEffect(() => () => guard.dispose(), [guard])
  useFrame(() => guard.seek((performance.now() - state.shieldAt) / 1000, 1, reducedMotion))
  return <primitive object={guard} />
}
function GuardHealth({state}:{state:KalmaCombat}) {
  return (
    <Html center position={[0, 1.57, -1.23]} zIndexRange={[8, 4]} style={{ pointerEvents: 'none' }}>
      <div style={{ color: '#edf2da', background: '#182421eb', border: '1px solid #879981',
        padding: '2px 6px', borderRadius: 3, whiteSpace: 'nowrap', font: 'bold 12px system-ui' }}>
        Kilpiluusto · {state.shieldHp} / {state.shieldMaxHp} HP
        <progress value={state.shieldHp} max={state.shieldMaxHp}
          style={{ display: 'block', width: '100%', height: 4, accentColor: '#a1bf88' }} />
      </div>
    </Html>
  )
}

export default function KalmaArena({ reducedMotion, trial, hitAt, defeatedAt, slots = [], kalmaCombat }: {
  reducedMotion: boolean
  trial?: KalmaTrial
  hitAt: number
  defeatedAt?: number
  slots?: readonly KalmaSlot[]
  kalmaCombat?: KalmaCombat
}) {
  const persistentMove = kalmaCombat && (trial?.move === 'shield' || trial?.move === 'skulls')
  const targets = kalmaCombat?.skullTargetIndices.map(index=>slots[index]).filter(slot=>slot && !slot.fallen) ?? []
  const alive = defeatedAt === undefined
  const guard = Boolean(kalmaCombat && kalmaCombat.shieldHp > 0)
  return <>
    <GraveyardTerrain />
    <GraveyardMist reducedMotion={reducedMotion} />
    {alive ? <KalmaActor trial={trial} hitAt={hitAt} reducedMotion={reducedMotion} /> :
      <KalmaDeath key={defeatedAt} at={defeatedAt} trial={trial} reducedMotion={reducedMotion} />}
    {alive && (trial || guard || targets.length>0) && <ArenaArtLayer kind="boss" renderOrder={5}>
      {trial && !persistentMove && <KalmaAttack key={trial.at} trial={trial} slots={slots} reducedMotion={reducedMotion} />}
      {trial?.move==='vortex' && <WhirlingDust at={trial.at} reducedMotion={reducedMotion}/>}
      {guard && kalmaCombat && <Guard state={kalmaCombat} reducedMotion={reducedMotion} />}
      {kalmaCombat && targets.length>0 && <OrbitingSkulls targets={targets} castAt={kalmaCombat.skullsAt}
        hitAt={kalmaCombat.skullHitAt} reducedMotion={reducedMotion}/>}
    </ArenaArtLayer>}
    {alive && guard && kalmaCombat && <GuardHealth state={kalmaCombat}/>}
  </>
}
