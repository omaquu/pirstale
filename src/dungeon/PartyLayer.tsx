import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber'
import { raidSplatUrl } from '../overlay/playerWeaponParts'
import { FileLoader, Vector3, type Group } from 'three'
import { IkiTreasureChest } from '../overlay/ikiTurso/IkiReferenceEffects'
import { GaussianActor } from '../overlay/GaussianActor'
import { broodModel, rigSampler, type Breed } from './brood'
import type { World } from './encounters'
import { packs } from './simulation.mjs'
import { ArenaArtLayer } from '../overlay/ArenaArtLayer'
import type { ActorSlot } from '../overlay/InkActors'
import { PlayerGaussian } from '../overlay/PlayerGaussian'
import type { PlayerPlayback } from '../overlay/PlayerWeapon'
import type { partyModels, partyTracks } from './partyModels.mjs'

export type PartyFrame = ReturnType<ReturnType<typeof partyTracks>> & { x:number; y:number; yaw:number; bank:number; targetX:number; targetY:number }
export type PartyBridge = { frame: PartyFrame[]; world?:World; lamps:Vector3[]; tags:(HTMLDivElement|null)[]; render?: () => void }
type Props = {
  bridge: RefObject<PartyBridge>
  members: ReturnType<typeof partyModels>
  ready: () => void
}

const pitch = Math.asin(27/52)
const pixels = 99
const camera = { position: [0, Math.sin(pitch)*12, Math.cos(pitch)*12] as [number,number,number], near:.1, far:30 }
const options = { alpha:true, antialias:false, powerPreference:'high-performance' as const }

const toZ=(y:number)=>(y+6)/(pixels*Math.sin(pitch))
function Enemy({bridge,kind,index}: Pick<Props,'bridge'> & {kind:Breed;index:number}) {
  const root=useRef<Group>(null)
  const buffer=useLoader(FileLoader,raidSplatUrl,loader=>loader.setResponseType('arraybuffer')) as ArrayBuffer
  const data=useMemo(()=>broodModel(kind,buffer),[kind,buffer])
  const animate=useMemo(()=>rigSampler(kind),[kind])
  useFrame(()=>{
    const world=bridge.current.world, p=world?.units[index], node=root.current!
    node.visible=world?.kind===kind && !!p?.show
    if (!node.visible || !p) return
    node.position.set(p.x/pixels,(p.lift+p.leap*12)/pixels,toZ(p.y))
    node.rotation.set(p.leap*.22,p.yaw,0,'YXZ')
    node.scale.setScalar(p.scale)
  },-2)
  return <group ref={root} visible={false}>
    <GaussianActor name={packs[kind].name} data={data} position={[0,0,0]} scale={kind==='boss'?.50:1} solidSurface={kind!=='boss'}
      sample={pose=>{const p=bridge.current.world?.units[index]; if(p) animate(pose,p.phase,p.fold)}} />
  </group>
}

function Vault({bridge}:Pick<Props,'bridge'>) {
  const chest=useRef<Group>(null)
  useFrame(()=>{
    const item=bridge.current.world?.chest,node=chest.current!
    node.visible=!!item && item.show>.01
    if(!item || !node.visible) return
    node.position.set(item.x/pixels,0,toZ(item.y))
    node.scale.setScalar(item.show*.74)
  },-2)
  return <group ref={chest} rotation-y={-.41} visible={false}>
    <IkiTreasureChest position={[0,-1.132,-.18]} lidAngle={()=>bridge.current.world?.chest?.lid??0}/>
  </group>
}

function Company({ members, bridge, ready }: Props) {
  const roots = useRef<(Group|null)[]>([])
  const advance = useThree(state => state.advance)
  const size = useThree(state => state.size)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const actors = useMemo(() => members.map(({ draft }, i) => {
    const slot: ActorSlot = { id:`dungeon-${i}`, draft, position:[0,0,0], yaw:0, scale:.69 }
    const playback: PlayerPlayback = { ms:0, attackAt:-Infinity, hurtAt:-Infinity, danceAt:-Infinity, walkAge:-1, aim:[0,0,0], lamp:bridge.current.lamps[i]??=new Vector3() }
    return {slot,playback}
  }),[members,bridge])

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
      root.rotation.set(0,p.yaw,p.bank,'YXZ')
      Object.assign(playback,p)
      playback.aim[0] = p.targetX/pixels
      playback.aim[1] = .27
      playback.aim[2] = toZ(p.targetY)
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
    {(Object.keys(packs) as Breed[]).flatMap(kind=>Array.from({length:packs[kind].count},(_,index)=>
      <Enemy key={`${kind}-${index}`} kind={kind} index={index} bridge={bridge}/>))}
    <Vault bridge={bridge}/>
  </ArenaArtLayer>
}

export function PartyLayer(props: Props) {
  return <div className="dr-gaussian" aria-hidden="true">
    <Canvas orthographic camera={camera} gl={options} frameloop="never" dpr={[1,1.25]}>
      <Suspense fallback={null}><Company {...props}/></Suspense>
    </Canvas>
  </div>
}
