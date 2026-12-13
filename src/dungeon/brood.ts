import { Matrix4 } from 'three'
import parts from '../../public/cards/actors/parts.json'
import { Surface, lerp, type Vec } from '../overlay/minotaur/geometry'

// Y up, Z forward. The same compact, articulated rig is sampled in every camera direction.
export type Breed = 'swarm'|'mite'|'bat'|'boss'
// Read the same packed, joint-local point clouds and pivots as the raid's InkActors.
const spiderParts = ['spider','spider_legs_a','spider_legs_b','spider_fang_l','spider_fang_r'] as const
const pivots:Vec[]=[[0,0,0],[0,.96,.04],[0,.96,.04],[-.14,.88,.44],[.14,.88,.44]]
function spiderModel(buffer:ArrayBuffer) {
  const count=spiderParts.reduce((sum,id)=>sum+parts[id][1],0)
  const points=new Float32Array(count*10), skin=new Float32Array(count)
  const normals=new Float32Array(count*3), shapes=new Uint8Array(count)
  let index=0
  spiderParts.forEach((id,joint)=>{
    const [offset,length]=parts[id], view=new DataView(buffer,offset,length*16)
    for(let i=0;i<length;i++,index++) {
      const p=i*16,k=index*10
      for(let j=0;j<3;j++) {
        points[k+j]=view.getInt16(p+2*j,true)/4096
        points[k+j+3]=view.getUint16(p+10,true)/16384*.79
        points[k+j+6]=view.getUint8(p+6+j)/255
        normals[index*3+j]=view.getUint8(p+13+j)/127.5-1
      }
      points[k+9]=.98; skin[index]=joint; shapes[index]=(view.getUint8(p+12)&2)?1:0
    }
  })
  return {points,skin,normals,shapes,jointCount:spiderParts.length}
}

export function broodModel(kind: Breed,buffer:ArrayBuffer) {
  if(kind==='boss') return spiderModel(buffer)
  const s=new Surface(), bat=kind==='bat'
  const shell=bat?0x492f78:kind==='swarm'?0x126b6c:0x9b304b
  const highlight=bat?0xe591ee:kind==='swarm'?0x75ffd0:0xffae56
  const step=bat?.038:.056
  const dark=0x21172e
  s.oval([0,.31,-.18],[.29,.29,.34],shell,step)
  s.oval([0,.29,.18],[.25,.214,.23],dark,step)
  for(const side of [-1,1]) {
    // Domed wing cases, enamel stripe, luminous eyes, mandibles.
    s.oval([side*.125,.42,-.19],[.15,.18,.305],shell,step)
    s.tube(t=>[side*(.064+.132*t),.602-.086*t,-.26+.2*t],()=>.022,highlight,step*.63)
    s.oval([side*.092,.36,.38],[.06,.062,.047],highlight,.022)
    s.oval([side*.09,.382,.415],[.024,.022,.023],0xffefa0,.014)
    if (!bat) s.oval([side*.183,.39,.298],[.035,.035,.038],highlight,.02)
    s.tube(t=>[side*(.104+.06*Math.sin(t*Math.PI)-.069*t),.257-.16*t,.32+.148*Math.sin(t*2.35)],t=>.048*(1-t)+.004,0xffdca2,.02)
    if(bat) {
      s.tube(t=>[side*(.159+t*.085),.413+t*.254,.212-.08*t],t=>.088*(1-t)+.006,shell,.028)
      s.joint=side<0?1:2
      for (let i=0;i<=30;i++) {
        const u=i/30, x=.17+.84*u, y=.38+.27*u+.116*Math.sin(u*3.1)
        const depth=(.32+.25*Math.sin(u*3.14)-.09*Math.abs(Math.sin(u*9.42)))*(1-u**6)
        for (let j=0;j<=depth/.026;j++) s.dot([side*x,y-j*.026,.035-.28*u+j*.004],[0,.24,1],.025,j===0?highlight:i%10===0?dark:0x923b96)
      }
    } else for(let k=0;k<4;k++) {
      s.joint=1+k+(side<0?0:4)
      const a:Vec=[side*.159,.286,-.24+k*.16], b:Vec=[side*(.46+.085*Math.sin(k)),.40+.047*k,(k-1.5)*.303]
      const foot:Vec=[side*(.59+.1*Math.sin(k)),.012,(k-1.46)*.401]
      s.tube(t=>lerp(a,b,t),t=>.042+.015*t,shell,step)
      s.oval(b,[.064,.065,.063],highlight,step)
      s.tube(t=>lerp(b,foot,t),t=>.055*(1-t)+.009,t=>t<.22?shell:dark,step*.83)
    }
    s.joint=0
  }
  return s.finish(bat?3:9)
}

export function rigSampler(kind:Breed) {
  const pose=new Matrix4(), bat=kind==='bat'
  return (bones:Float32Array,phase:number,fold:number) => {
    pose.identity().toArray(bones,0)
    if(kind==='boss') {
      for(let i=1;i<5;i++) {
        const sign=i%2?1:-1
        if(i<3) pose.makeRotationX(sign*.105*Math.sin(phase*.55)+fold*.5)
        else pose.makeRotationY(sign*(.15+.17*Math.sin(phase*.43)))
        pose.setPosition(...pivots[i]).toArray(bones,i*16)
      }
      return
    }
    for(let i=0;i<(bat?2:8);i++) {
      const side=i<(bat?1:4)?-1:1
      const angle=side*(bat?.73*Math.sin(phase):.18*Math.sin(phase+i*Math.PI*1.25)) + side*fold*.92
      const x=side*.16,y=.29,c=Math.cos(angle),s=Math.sin(angle)
      pose.makeRotationZ(angle).setPosition(x-x*c+y*s,y-y*c-x*s,0).toArray(bones,(i+1)*16)
    }
  }
}
