import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { ArenaArtLayer } from '../overlay/ArenaArtLayer'
import type { ActorSlot } from '../overlay/InkActors'
import { PlayerGaussian } from '../overlay/PlayerGaussian'
import type { PlayerPlayback } from '../overlay/PlayerWeapon'
import type { partyModels, partyTracks } from './partyModels.mjs'

export type PartyFrame = ReturnType<ReturnType<typeof partyTracks>> & { x:number; y:number; yaw:number; targetX:number }
export type PartyBridge = { frame: PartyFrame[]; render?: () => void }
type Props = {
  bridge: RefObject<PartyBridge>
  members: ReturnType<typeof partyModels>
  ready: () => void
}

const pitch = Math.asin(27/52)
const pixels = 99
const camera = { position: [0, Math.sin(pitch)*12, Math.cos(pitch)*12] as [number,number,number], near:.1, far:30 }
const options = { alpha:true, antialias:false, powerPreference:'high-performance' as const }

function Company({ members, bridge, ready }: Props) {
  const roots = useRef<(Group|null)[]>([])
  const advance = useThree(state => state.advance)
  const size = useThree(state => state.size)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const actors = useMemo(() => members.map(({ draft }, i) => {
    const slot: ActorSlot = { id:`dungeon-${i}`, draft, position:[0,0,0], yaw:0, scale:1 }
    const playback: PlayerPlayback = { ms:0, attackAt:-Infinity, hurtAt:-Infinity, danceAt:-Infinity, walkAge:-1, aim:[0,0,0] }
    return {slot,playback}
  }),[members])

  // Apply the very same projected feet used for shadows, damage numbers and HP bars.
  // Run before GaussianActor (-1) and the shared actor compositing pass (0).
  useFrame(({camera}) => {
    const zoom = Math.min(size.width/800,size.height/480)*pixels
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix() }
    actors.forEach(({playback},i) => {
      const root = roots.current[i], p = bridge.current.frame[i]
      if (!root) return
      root.visible = Boolean(p?.visible)
      if (!root.visible) return
      root.position.set(p.x/pixels, 0, (p.y+6)/(pixels*Math.sin(pitch)))
      root.rotation.y = p.yaw
      Object.assign(playback,p)
      playback.aim[0] = p.targetX/pixels
      playback.aim[1] = .57
      playback.aim[2] = .16
    })
  }, -2)

  useEffect(() => {
    const channel = bridge.current
    // Only the renderer's depth-sort clock must remain monotone on a backward seek.
    // All poses, including breathing, are sampled from the supplied simulation time.
    channel.render = () => advance(performance.now()/1000,false)
    channel.render()
    ready()
    return () => { delete channel.render }
  },[advance,bridge,ready,size])

  return <ArenaArtLayer kind="actors" renderOrder={4}>
    {actors.map(({slot,playback},i) => <group key={slot.id} ref={node=>{roots.current[i]=node}}>
      <PlayerGaussian slot={slot} playback={playback} reducedMotion={reduced}/>
    </group>)}
  </ArenaArtLayer>
}

export function PartyLayer(props: Props) {
  return <div className="dr-gaussian" aria-hidden="true">
    <Canvas orthographic camera={camera} gl={options} frameloop="never" dpr={[1,1.25]}>
      <Suspense fallback={null}><Company {...props}/></Suspense>
    </Canvas>
  </div>
}
