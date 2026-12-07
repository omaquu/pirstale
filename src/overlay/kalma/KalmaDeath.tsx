import { useCallback, useEffect, useMemo, useState } from 'react'
import { Euler, Matrix4, Vector3 } from 'three'
import { GaussianActor } from '../GaussianActor'
import { getKalmaRig } from './KalmaActor'
import { KALMA_ORIGIN, KALMA_SCALE, type KalmaTrial } from './kalmaTrial'

const duration = 4650
const tau = Math.PI * 2
const fract = (x: number) => x - Math.floor(x)
const bound = (x: number) => Math.min(1, Math.max(0, x))

function Fragments({ at, trial, reducedMotion }: Props) {
  const cloud = useMemo(() => {
    const source = getKalmaRig()
    const skin = source.skin.slice()
    const basePose = new Float32Array(source.jointCount * 16)
    const clip = trial ? ({skulls:'bite',vortex:'attack',scratch:'sweep',shield:'sweep',intro:'intro'} as const)[trial.move] : 'intro'
    source.animate(trial ? Math.max(0,(at-trial.at)/1000) : 4.2,basePose,0,undefined,clip,0,reducedMotion?0:1)
    const matrices = Array.from({length:source.jointCount},(_,i)=>new Matrix4().fromArray(basePose,i*16))
    const pieces = source.fragments.map(({ start, end, joint }: {start:number;end:number;joint:number}, i: number) => {
      const center = new Vector3()
      for (let k=start;k<end;k++) {
        center.x+=source.points[k*10];center.y+=source.points[k*10+1];center.z+=source.points[k*10+2]
      }
      center.divideScalar(end-start).applyMatrix4(matrices[joint])
      skin.fill(source.jointCount+i,start,end)
      const angle=i*2.399963, spread=(.20+.80*Math.sqrt(fract(i*.618034+.36)))*(reducedMotion?.56:1)
      // Landing points form an ellipse in table space in front of the boss.
      const landing=new Vector3(3.20*spread*Math.cos(angle)/KALMA_SCALE,.09+(end-start>10000?.27:0),
        (1.55+3.45*spread*Math.sin(angle))/KALMA_SCALE)
      return { center, landing, bind:matrices[joint], delay:.14+fract(i*.381966)*.28,
        flight:.68+fract(i*.70711)*.72, apex:(.95+fract(i*.41421)*1.75)*(reducedMotion?.5:1),
        angle, roll:(fract(i*.27183)*2-1)*tau*(reducedMotion?.35:1) }
    })
    return { data:{...source,skin,jointCount:source.jointCount+pieces.length}, matrices,pieces }
  },[at,trial?.at,trial?.move,reducedMotion])
  const temp=useMemo(()=>({rotation:new Euler(),m:new Matrix4(),p:new Vector3(),s:new Vector3()}),[])
  const sample=useCallback((out: Float32Array)=>{
    const t=Math.max(0,(performance.now()-at)/1000)
    const {m,p,s,rotation}=temp
    const ash=1-bound((t-.12)/.68)
    for (let j=0;j<cloud.matrices.length;j++) {
      m.makeScale(Math.max(.001,ash),Math.max(.001,ash),Math.max(.001,ash))
      m.multiply(cloud.matrices[j]).toArray(out,j*16)
    }
    for (let i=0;i<cloud.pieces.length;i++) {
      const piece=cloud.pieces[i]
      const raw=(t-piece.delay)/piece.flight, u=bound(raw), bounce=bound((raw-1)/.32)
      const lift=4*u*(1-u)*piece.apex+4*bounce*(1-bounce)*piece.apex*.13
      const shrink=1-bound((t-3.1)/1.45)
      p.copy(piece.center).lerp(piece.landing,u); p.y+=lift
      rotation.set(u*piece.roll,u*(piece.angle%tau-Math.PI),Math.sin(u*Math.PI/2)*piece.roll*.62)
      m.makeRotationFromEuler(rotation).scale(s.setScalar(Math.max(.001,shrink)))
      s.copy(piece.center).applyMatrix4(m)
      m.setPosition(p.sub(s)).multiply(piece.bind).toArray(out,(cloud.matrices.length+i)*16)
    }
  },[at,cloud,temp])
  return <GaussianActor name="Kalman hajoavat luut" data={cloud.data} sample={sample} position={KALMA_ORIGIN} scale={KALMA_SCALE} />
}

type Props = {at:number;trial?:KalmaTrial;reducedMotion:boolean}
export function KalmaDeath(props: Props) {
  const [visible,setVisible]=useState(()=>performance.now()-props.at<duration)
  useEffect(()=>{
    const remain=duration-(performance.now()-props.at)
    if(remain<=0){setVisible(false);return}
    const timer=setTimeout(()=>setVisible(false),remain)
    return ()=>clearTimeout(timer)
  },[props.at])
  return visible?<Fragments {...props}/>:null
}
