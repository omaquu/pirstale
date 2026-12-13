
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Vector3 } from 'three'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { loadBullKing as loadMinotaur } from './regalia'
import { poseMinotaur, type StudioAction } from './studioMotion'
import './trial.css'

type Framing='full'|'portrait'|'side'
type Performance={action:StudioAction; started:number}
function Studio({model,framing,orbit,performance:move,reduced}:{model:GaussianModel;framing:Framing;orbit:boolean;performance:Performance;reduced:boolean}){
 const {camera,gl,scene,size}=useThree()
 const controls=useRef<OrbitControls|null>(null)
 const destination=useRef<{camera:Vector3;target:Vector3}|null>(null)
 const compositor=useMemo(()=>{
  const pipeline=new EffectComposer(gl)
  const scenePass=new RenderPass(scene,camera),display=new OutputPass()
  pipeline.addPass(scenePass);pipeline.addPass(display)
  return pipeline
 },[gl,camera,scene])
 useEffect(()=>()=>{compositor.passes.forEach(p=>p.dispose());compositor.dispose()},[compositor])
 useEffect(()=>{compositor.setSize(size.width,size.height)},[size.width,size.height,compositor])
 useEffect(()=>{
  const controller=new OrbitControls(camera,gl.domElement);controls.current=controller
  controller.enableDamping=true;controller.enablePan=false;controller.minDistance=1.1;controller.maxDistance=10
  controller.minPolarAngle=.22;controller.maxPolarAngle=Math.PI*.7;controller.autoRotateSpeed=1.15
  const stop=()=>{destination.current=null}
  controller.addEventListener('start',stop)
  return ()=>{controller.removeEventListener('start',stop);controller.dispose()}
 },[camera,gl])
 useEffect(()=>{
  const portrait=framing==='portrait', y=portrait?3.24:2.01
  const aspect=size.width/size.height
  const distance=portrait?2.85*Math.max(1,1.18/aspect):6.7*Math.max(1,.70/aspect)
  const target=new Vector3(0,y,portrait?.12:0)
  const to=(framing==='side'?new Vector3(.98,.055,.18):new Vector3(.38,portrait?.025:.065,.93)).normalize().multiplyScalar(distance).add(target)
  destination.current={target,camera:to}
 },[framing,size.width,size.height])
 const sample=useCallback((pose:Float32Array,time:number)=>poseMinotaur(pose,time,move.action,(window.performance.now()-move.started)/1000,reduced),[move,reduced])
 useFrame((_,dt)=>{
  const controller=controls.current
  if(!controller)return
  const step=Math.min(.11,dt),next=destination.current
  if(next){
   const f=reduced?1:1-Math.exp(-11*step)
   controller.target.lerp(next.target,f);camera.position.lerp(next.camera,f)
   if(camera.position.distanceToSquared(next.camera)<.000001)destination.current=null
  }
  controller.autoRotate=orbit&&!destination.current
  controller.update(step)
 },-2)
 useFrame(()=>compositor.render(),1)
 return <>
  <mesh position={[0,-.015,0]} rotation-x={-Math.PI/2} scale={[1.16,.54,1]} renderOrder={-1}>
   <planeGeometry args={[2,2]}/>
   <shaderMaterial transparent depthWrite={false}
    vertexShader="varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
    fragmentShader="varying vec2 vUv;void main(){float d=length((vUv-.5)*2.);gl_FragColor=vec4(.02,.016,.013,.26*(1.-smoothstep(.0,1.,d)));}"/>
  </mesh>
  <GaussianActor name="Minotaurus" artLayer={false} dither={0} data={model} scale={1} position={[0,0,0]} sample={sample}/>
 </>
}

const actions:Record<StudioAction,string>={idle:'Lepo',gore:'Sarvipusku',strike:'Nyrkinisku',recoil:'Osuma'}
export default function MinotaurTrial(){
 const [model,setModel]=useState<GaussianModel>(),[error,setError]=useState('')
 const [framing,setFraming]=useState<Framing>('full'),[orbit,setOrbit]=useState(false)
 const [move,setMove]=useState<Performance>({action:'idle',started:0})
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 useEffect(()=>{
  let active=true;loadMinotaur().then(data=>{if(active)setModel(data)}).catch(e=>{if(active)setError(String(e.message))})
  return ()=>{active=false}
 },[])
 useEffect(()=>{
  if(move.action==='idle')return
  const timer=window.setTimeout(()=>setMove({action:'idle',started:0}),1800)
  return ()=>window.clearTimeout(timer)
 },[move])
 return <main className="minotaur-study">
  <header><span>Pirstale / Bossit</span><h1>Minotaurus</h1>
   <a className="minotaur-arena-link" href="?preview=1&arena=minotaurus&view=raid">Avaa testiareena</a>
  </header>
  <div className="minotaur-stage">
   {model?<Canvas dpr={[1,1.5]} camera={{position:[1.19,2.27,5.83],fov:42,near:.04,far:35}} gl={{alpha:true,antialias:false,powerPreference:'high-performance'}}>
    <Studio model={model} framing={framing} orbit={orbit} performance={move} reduced={reduced}/>
   </Canvas>:<p role="status">{error||'Ladataan Minotaurusta…'}</p>}
  </div>
  <footer>
   <div role="group" aria-label="Kuvakulma">{([['full','Koko hahmo'],['portrait','Pää'],['side','Sivu']] as const).map(([v,label])=><button key={v} aria-pressed={framing===v} onClick={()=>setFraming(v)}>{label}</button>)}
   <button aria-pressed={orbit} onClick={()=>setOrbit(v=>!v)}>Kierrä</button></div>
   <div role="group" aria-label="Animaatio">{(Object.keys(actions) as StudioAction[]).map(action=><button key={action} aria-pressed={move.action===action} onClick={()=>setMove({action,started:window.performance.now()})}>{actions[action]}</button>)}</div>
  </footer>
 </main>
}

