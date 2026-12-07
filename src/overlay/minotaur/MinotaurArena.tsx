import { useCallback, useMemo, useRef } from 'react'
import { Group, Matrix4 } from 'three'
import { GaussianActor } from '../GaussianActor'
import { TABLE_SLOT_COUNT, tableSlotTransform } from '../formation'
import { buildLabyrinth, floorX, floorZ } from './arena'
import { buildMinotaur } from './model'
import { minotaurHome, minotaurScale, samplePose, type Trial } from './motion'

const pads=Array.from({length:TABLE_SLOT_COUNT},(_,i)=>tableSlotTransform(i))
const zero=[0,0,0] as const
const still=()=>{}
let floor:ReturnType<typeof buildLabyrinth>|undefined
let actor:ReturnType<typeof buildMinotaur>|undefined
const shadows=[
  {joint:0,p:[-.38,.58,.02],s:[.21,.56,.17]},
  {joint:0,p:[.38,.58,.02],s:[.21,.56,.17]},
  {joint:1,p:[0,1.66,-.02],s:[.55,.61,.32]},
  {joint:2,p:[0,2.4,.15],s:[.32,.30,.34]},
  {joint:3,p:[-.73,1.61,.12],s:[.18,.39,.17]},
  {joint:4,p:[.78,1.63,.13],s:[.19,.39,.17]},
] as const

export function MinotaurArena({trial,defeated,reducedMotion}:{trial?:Trial;defeated:boolean;reducedMotion:boolean}){
  const models=useMemo(()=>({floor:floor??=buildLabyrinth(pads),actor:actor??=buildMinotaur()}),[])
  const root=useRef<Group>(null),shadow=useRef<Group>(null)
  const matrix=useMemo(()=>new Matrix4(),[])
  const sample=useCallback((pose:Float32Array,time:number)=>{
    const age=trial?(performance.now()-trial.at)/1000:0
    const location=samplePose(pose,time,trial,age,reducedMotion)
    if(root.current){
      root.current.position.set(location.x,location.y,location.z)
      root.current.rotation.y=location.yaw
      root.current.updateMatrixWorld(true)
    }
    shadow.current?.children.forEach((g,i)=>{
      g.matrix.copy(matrix.fromArray(pose,shadows[i].joint*16))
      g.matrixWorldNeedsUpdate=true
    })
  },[matrix,reducedMotion,trial])
  return <>
    <GaussianActor data={models.floor} name="Minotauruksen basalttilabyrintti" scale={1} position={zero} sample={still} artLayer="table"/>
    <mesh rotation-x={-Math.PI/2} position-y={-.032} scale={[floorX,floorZ,1]} receiveShadow renderOrder={2}>
      <circleGeometry args={[1,64]}/><shadowMaterial transparent opacity={.46} depthWrite={false}/>
    </mesh>
    {!defeated && <group ref={root} position={minotaurHome} scale={minotaurScale}>
      <GaussianActor data={models.actor} name="Minotaurus" scale={1} position={zero} sample={sample} artLayer="boss"/>
      <group ref={shadow}>{shadows.map((piece,i)=><group key={i} matrixAutoUpdate={false}>
        <mesh position={piece.p} scale={piece.s} castShadow>
          <sphereGeometry args={[1,8,6]}/><meshBasicMaterial colorWrite={false} depthWrite={false}/>
        </mesh>
      </group>)}</group>
    </group>}
  </>
}
