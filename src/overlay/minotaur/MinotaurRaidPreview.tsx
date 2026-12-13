import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Group, Matrix4, Vector3 } from 'three'
import { assembleCard } from '../../cards/card'
import { starterDraft } from '../../cards/equipment.mjs'
import { minotaurCombat } from '../../cards/minotaurCombat.mjs'
import { ArenaArtLayer } from '../ArenaArtLayer'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { HologramCard } from '../HologramCard'
import { InkActors, type ActorSlot } from '../InkActors'
import { PlayerGaussian, usesPlayerGaussian } from '../PlayerGaussian'
import { SplatFxList } from '../SplatFx'
import { actorTransform, tableSlotTransform } from '../formation'
import { buildDesert } from './arena'
import { studyPoint } from './sculpt'
import { loadBullKing as loadMinotaur } from './regalia'
import { poseMinotaur } from './studioMotion'
import { stonePainter } from '../scenes/scenes'
import { DioramaFraming } from '../scenes/DioramaFraming'
import '../scenes/diorama.css'

const roster = Array.from({length: 12}, (_,index) => {
  const weapons = ['blade','wand','bow','shield','relic','trident']
  const draft = {...starterDraft, player: 'Pelaaja ' + (index + 1), weapon: weapons[index % weapons.length]}
  return { draft, card: assembleCard(draft), player: actorTransform(index,12), seat: tableSlotTransform(index) }
})
const origin = [0,0,0] as const
const home = [0,-.045,-2.36] as const
const stand = .81
const restYaw = .38
const lights = [
  {position:[-2.2,1.9,-1.62],color:'#ff9957',power:3.1,radius:4.9},
  {position:[2.4,3.8,-1.8],color:'#c5d6ff',power:2.6,radius:5.8},
] as const
const still = () => {}
const bossMax = 360
const playerMax = 100
const hornTip = studyPoint(220+71*1.52,-18,18*1.18)
const fist = studyPoint(220+106*1.24,243,9*1.12)
const sole = studyPoint(220+68*1.24,436,13*1.12)
type Attack = keyof typeof minotaurCombat
type Move = {attack: Attack; seat: number; at: number}
export type MinotaurSceneMove = { attack: Attack; target: [number, number, number]; at: number }

function smooth(t: number) {
  const n = Math.min(1,Math.max(0,t))
  return n*n*(3-2*n)
}

let scenery: {sand: GaussianModel; ruins: GaussianModel} | undefined
function arenaScenery() {
  if (scenery) return scenery
  const sand = buildDesert(roster.map(entry=>entry.seat))
  const {s,block,arch,random} = stonePainter(677,.068)
  const strata: [number,number] = [0x21172e,0x776081]
  s.shape = 1
  for (const [x,z,height,tilt] of [[-2.67,-2.49,1.66,-.16],[-1.88,-3.18,1.91,.19],[2.12,-3.04,1.88,-.09],[2.79,-2.08,1.41,.2]]) {
    const levels = Math.floor(height/.24)
    for (let i=0;i<levels;i++) {
      const ratio = i / levels
      block([x + tilt*ratio, .01 + i*.247,z - .13*ratio],
        [.61 - .24*ratio,.28,.63 - .22*ratio],strata, tilt + (random()-.5)*.24)
    }
  }
  arch(0,-3.79,.02,.69,.97,strata,false)
  for (let i=0;i<4;i++) block([0,.006+i*.026,-3.3-i*.12],[1.69,.13,.32],strata)
  scenery = {sand,ruins:s.finish(1)}
  return scenery
}

function Boss({model,move,recoil,reduced,defeatedAt}: {
  model: GaussianModel; move?: MinotaurSceneMove; recoil: number; reduced: boolean; defeatedAt?: number
}) {
  const group = useRef<Group>(null)
  const socket = useMemo(() => ({point:new Vector3(),matrix:new Matrix4()}),[])
  const sample = useCallback((pose:Float32Array,time:number) => {
    const now = performance.now()
    const age = move ? (now-move.at)/1000 : Infinity
    const attack = move && age >= 0 && age <= minotaurCombat[move.attack].durationMs/1000 ? move.attack : undefined
    const crouch = attack==='gore' && !reduced ? smooth((age-.27)/.59)*(1-smooth((age-.94)/.53)) : 0
    const reach = attack==='strike' && !reduced ? smooth((age-.58)/.27)*(1-smooth((age-.93)/.53)) : 0
    poseMinotaur(pose,time,attack ?? (now-recoil<850 ? 'recoil' : 'idle'),attack ? age : (now-recoil)/1000,reduced,crouch,reach)
    if (!group.current) return
    const node = group.current
    node.position.set(...home)
    node.rotation.set(0,restYaw,0)
    if (defeatedAt !== undefined) {
      const fall = reduced ? 1 : smooth((now - defeatedAt) / 1400)
      node.rotation.x = -fall * 1.37
      node.position.y -= fall * 2.6
      node.updateMatrixWorld(true)
      return
    }
    if (!move || !attack || reduced) return
    const [x,,z] = move.target
    const strikeAt = minotaurCombat[attack].impactMs/1000
    const progress = smooth((age-.25)/(strikeAt-.25))*(1-smooth((age-strikeAt-.08)/.65))
    const yaw = Math.atan2(x-home[0],z-home[2])
    const turn = smooth(age/.36)*(1-smooth((age-1.10)/.63))
    const angle = restYaw + (yaw-restYaw)*turn
    node.rotation.y = angle
    const footY = crouch && socket.point.fromArray(sole).applyMatrix4(socket.matrix.fromArray(pose,12*16)).y
    const tip = attack === 'gore' ? hornTip : fist
    const bone = attack === 'gore' ? 2 : 6
    socket.point.fromArray(tip).applyMatrix4(socket.matrix.fromArray(pose,bone*16)).multiplyScalar(stand)
    const tipX = socket.point.x*Math.cos(angle)+socket.point.z*Math.sin(angle)
    const tipZ = socket.point.z*Math.cos(angle)-socket.point.x*Math.sin(angle)
    node.position.set(home[0]+(x-home[0]-tipX-.12*Math.sin(yaw))*progress, home[1]-footY*stand,
      home[2]+(z-home[2]-tipZ-.12*Math.cos(yaw))*progress)
    node.updateMatrixWorld(true)
  },[move,recoil,reduced,socket,defeatedAt])
  return <group ref={group} position={home} scale={stand}>
    <GaussianActor data={model} name="Minotaurus" lights={lights} position={origin} scale={1} sample={sample} />
  </group>
}

function Dust({move,reduced}: {move?:MinotaurSceneMove;reduced:boolean}) {
  const root = useRef<Group>(null)
  useFrame(() => {
    if (!root.current) return
    const age = move ? (performance.now()-move.at-minotaurCombat[move.attack].impactMs)/1000 : Infinity
    root.current.visible = age >= -.64 && age < .28
    root.current.scale.setScalar(reduced ? .55 : age<0 ? .8-.35*smooth(1+age/.64) : .45+.62*smooth(age/.28))
  })
  return <group ref={root} position={[move?.target[0]??0,.009,move?.target[2]??0]}>
    <mesh rotation-x={-Math.PI/2} renderOrder={8}>
      <ringGeometry args={[.53,.59,42]}/>
      <meshBasicMaterial color="#ffb44a" transparent opacity={.85} depthWrite={false} />
    </mesh>
  </group>
}

function Hiekkaportti({world}: {world: ReturnType<typeof arenaScenery>}) {
  return <ArenaArtLayer kind="table" solidSurface renderOrder={1}>
    <GaussianActor data={world.sand} name="Basalttilabyrintti" scale={1} position={origin} sample={still} solidSurface lights={lights} artLayer="table" />
    <GaussianActor data={world.ruins} name="Holvit" scale={1} position={origin} sample={still} solidSurface lights={lights} artLayer="table" />
  </ArenaArtLayer>
}

export function MinotaurLiveArena({move, recoil, defeatedAt, reduced}: {
  move?: MinotaurSceneMove; recoil: number; defeatedAt?: number; reduced: boolean
}) {
  const world = useMemo(arenaScenery, [])
  const [model, setModel] = useState<GaussianModel>()
  useEffect(() => {
    let active = true
    loadMinotaur().then(data => { if (active) setModel(data) }, () => console.error('Minotauruksen malli ei latautunut.'))
    return () => { active = false }
  }, [])
  return <>
    <Hiekkaportti world={world} />
    {model && <ArenaArtLayer kind="boss" renderOrder={4}>
      <Boss model={model} move={move} recoil={recoil} defeatedAt={defeatedAt} reduced={reduced} />
    </ArenaArtLayer>}
    <Dust move={defeatedAt===undefined?move:undefined} reduced={reduced} />
  </>
}

export default function MinotaurRaidPreview() {
  const world = useMemo(arenaScenery,[])
  const [model,setModel] = useState<GaussianModel>()
  const [failed,setFailed] = useState(false)
  const [move,setMove] = useState<Move|null>(null)
  const [attackAt,setAttackAt] = useState(-Infinity)
  const [hurtAt,setHurtAt] = useState(-Infinity)
  const [bossHp,setBossHp] = useState(bossMax)
  const [players,setPlayers] = useState(() => roster.map(() => playerMax))
  const [seat,setSeat] = useState(5)
  const [log,setLog] = useState('')
  const [locked,setLocked] = useState(false)
  const [flipped,setFlipped] = useState(-1)
  const timeouts = useRef<number[]>([])
  const reduced = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches).current
  const clear = () => { timeouts.current.forEach(clearTimeout); timeouts.current = [] }
  useEffect(() => {
    let active = true
    loadMinotaur().then(data=>{if(active)setModel(data)},()=>{if(active)setFailed(true)})
    return () => {active=false;clear()}
  },[])

  function bossAttack(attack: Attack) {
    if (locked || bossHp <= 0 || !players[seat]) return
    setLocked(true)
    setMove({attack,seat,at:performance.now()})
    const damage = attack === 'gore' ? 16 : 22
    timeouts.current = [
      window.setTimeout(() => {
        setPlayers(current=>current.map((hp,i)=>i===seat ? Math.max(0,hp-damage) : hp))
        setHurtAt(performance.now())
        setLog(`Minotaurus osui pelaajaan ${seat+1}. Vahinko ${damage}.`)
      },minotaurCombat[attack].impactMs),
      window.setTimeout(()=>{setMove(null);setLocked(false)},minotaurCombat[attack].durationMs),
    ]
  }

  function counter() {
    if (locked || bossHp <= 0 || !players[seat]) return
    setMove(null)
    setLocked(true)
    setAttackAt(performance.now())
    const damage = Math.min(30,bossHp)
    timeouts.current = [
      window.setTimeout(() => {
        setBossHp(hp=>hp-damage)
        setHurtAt(performance.now())
        setLog(bossHp<=damage ? 'Minotaurus kaatui.' : `Pelaaja ${seat+1} osui Minotaurukseen. Vahinko ${damage}.`)
      },580),
      window.setTimeout(()=>setLocked(false),1150),
    ]
  }
  function reset() {
    clear()
    setBossHp(bossMax);setPlayers(roster.map(()=>playerMax));setMove(null);setLocked(false)
    setAttackAt(-Infinity);setHurtAt(-Infinity);setLog('')
  }
  const actors = useMemo<ActorSlot[]>(() => roster.map((entry,i)=>({
    ...entry.player, draft:entry.draft, id:'arena-player-'+i, fallen:players[i]<=0,
    aimAt:[0,1.75,-1.97], attackAt: !move && i===seat ? attackAt : undefined,
    hurtAt: move?.seat===i ? hurtAt : undefined,
  })),[attackAt,hurtAt,move,players,seat])
  const contact = move && Number.isFinite(hurtAt) && hurtAt>=move.at ? roster[move.seat].player.position : null
  const active = !locked && bossHp>0 && players[seat]>0
  return <main className="diorama-page" style={{backgroundColor:'#110e19'}}>
    <header>
      <a href="?preview=1&arena=minotaurus">Minotauruksen hahmo</a>
      <h1>Tulilabyrintti</h1>
      <p>Minotauruksen 12-paikkainen testiareena</p>
      <div className="arena-status"><meter min={0} max={bossMax} value={bossHp} aria-label="Minotauruksen HP" /> {bossHp} / {bossMax} HP</div>
    </header>
    <div className="diorama-canvas">
      {failed && <p role="alert">Minotauruksen malli ei latautunut.</p>}
      <Canvas camera={{position:[2.7,7.15,10.8],fov:42,near:.08,far:43}} dpr={[1,1.25]}
        gl={{alpha:true,antialias:false,powerPreference:'high-performance'}}>
        <OrbitControls makeDefault enablePan={false} minDistance={7} maxDistance={18} target={[0,.95,.09]}
          minPolarAngle={.26} maxPolarAngle={Math.PI*.465} />
        <DioramaFraming />
        <ambientLight intensity={1.5} color="#ffdec0" />
        <directionalLight position={[4,8,2]} intensity={3} color="#fff4e2" />
        <Hiekkaportti world={world} />
        <Suspense fallback={null}>
          <ArenaArtLayer kind="actors" renderOrder={4}>
            {actors.filter(usesPlayerGaussian).map(slot=><PlayerGaussian key={slot.id} slot={slot} reducedMotion={reduced}/>)}
          </ArenaArtLayer>
          <InkActors actors={actors} showBoss={false} reducedMotion={reduced} pixelRows={500}/>
          {model && bossHp>0 && <Boss model={model} move={move ? {...move, target: roster[move.seat].player.position} : undefined}
            recoil={move ? -Infinity : hurtAt} reduced={reduced}/>}
          {roster.map(({card,draft,seat: tf},i) => <HologramCard key={i} {...tf} card={card} weapon={draft.weapon}
            flipped={flipped===i} onFlip={()=>setFlipped(flipped===i ? -1 : i)} reducedMotion={reduced} keepVisible
            activeTurn={i===seat} hp={players[i]} maxHp={playerMax} hitAt={contact&&move?.seat===i ? hurtAt : -Infinity}/>)}
        </Suspense>
        <Dust move={move?{...move,target:roster[move.seat].player.position}:undefined} reduced={reduced}/>
        {contact && <SplatFxList effects={[{id:'minotaur-'+hurtAt,effect:'melee/punch',palette:'gold',size:'small',
          position:[contact[0], .7,contact[2]],loop:false,travelDuration:.52}]} reducedMotion={reduced} />}
      </Canvas>
    </div>
    <footer>
      <label>Kohde <select value={seat} disabled={locked} onChange={event=>setSeat(+event.currentTarget.value)}>
        {players.map((hp,i)=><option key={i} value={i}>Pelaaja {i+1} · {hp} HP</option>)}
      </select></label>
      <button disabled={!active || !model} onClick={()=>bossAttack('gore')}>Sarvirynnäkkö</button>
      <button disabled={!active || !model} onClick={()=>bossAttack('strike')}>Nyrkinisku</button>
      <button disabled={!active || !model} onClick={counter}>Pelaajan isku</button>
      <button onClick={reset}>Palauta</button>
      <a href="?preview=1&scene=lahderauniot">Kohtausgalleria</a>
      {log && <p className="arena-action-log" role="status">{log}</p>}
    </footer>
  </main>
}
