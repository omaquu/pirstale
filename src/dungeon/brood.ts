import { Matrix4 } from 'three'
import parts from '../../public/cards/actors/parts.json'
import { Surface, lerp, type Vec } from '../overlay/minotaur/geometry'
import { poseMinotaur } from '../overlay/minotaur/studioMotion'
import { getSandwormDioramaCloud, WORM_PIVOTS } from '../overlay/sandworm/sandwormSceneData'
import type { Run } from './terrain'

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

// Repack only the above-ground part of the raid worm. The dungeon floor is a
// painted surface and cannot occlude the long tail buried beneath the raid table.
function wormModel() {
  const b=getSandwormDioramaCloud().boss
  const points=[],skin=[],normals=[],rotations=[],shapes=[]
  for(let i=0;i<b.count;i++) {
    const j=i*3,k=i*4
    if(b.pos[j+1]<0) continue
    points.push(...b.pos.subarray(j,j+3),...b.scale.subarray(j,j+3),...b.color.subarray(k,k+3),.98)
    normals.push(...b.normal.subarray(j,j+3))
    rotations.push(...b.quat.subarray(k,k+4))
    skin.push(b.group[i]); shapes.push(b.shape[i])
  }
  return {points:Float32Array.from(points),skin:Float32Array.from(skin),normals:Float32Array.from(normals),
    rotations:Float32Array.from(rotations),shapes:Uint8Array.from(shapes),jointCount:6}
}

function woodland(kind:'swarm'|'mite') {
  const s=new Surface()
  if(kind==='mite') {
    s.oval([0,.31,0],[.236,.29,.2],0xffdc9e)
    s.oval([0,.585,0],[.51,.27,.46],0xd82e35)
    s.oval([0,.487,0],[.486,.12,.438],0xff9f58)
    for(let i=0;i<8;i++) {
      const a=i*2.4,r=i%2?.37:.21
      s.oval([Math.sin(a)*r,r>.3?.755:.82,Math.cos(a)*r*.9],[.071,.042,.071],0xfff1bf,.025)
    }
    for(const side of [-1,1]) {
      s.oval([side*.09,.31,.173],[.038,.073,.03],0x371829,.02)
      s.joint=side<0?1:2
      s.oval([side*.17,.089,.056],[.12,.09,.16],0x843e34)
    }
  } else {
    s.oval([0,.3,0],[.24,.24,.41],0x332332,.049)
    for(const z of [-.24,0]) s.oval([0,.3,z],[.26,.25,.085],0xffaa11)
    s.oval([0,.31,.31],[.252,.22,.21],0x693331)
    s.rod([0,.32,-.22],[0,.26,-.64],.045,0xffd164)
    for(const side of [-1,1]) {
      s.oval([side*.148,.366,.458],[.086,.1,.049],0x92ffdc)
      s.joint=side<0?1:2
      s.oval([side*.38,.526,-.126],[.33,.049,.186],0xb8efff,.044)
    }
  }
  return s.finish(3)
}

export function broodModel(kind: Breed,buffer:ArrayBuffer,biome:Run['biome']) {
  if(kind==='boss') return biome==='desert'?wormModel():spiderModel(buffer)
  if(biome==='forest' && kind!=='bat') return woodland(kind)
  const s=new Surface(), bat=kind==='bat'
  const sand=biome==='desert'
  const shell=sand?(kind==='mite'?0x922739:0x194783):bat?0x492f78:kind==='swarm'?0x126b6c:0x9b304b
  const highlight=sand?0xffbe40:bat?0xe591ee:kind==='swarm'?0x75ffd0:0xffae56
  const step=bat?.038:.056
  const dark=0x21172e
  s.oval([0,.31,-.18],[.29,.29,.34],shell,step)
  s.oval([0,.29,.18],[.25,.214,.23],dark,step)
  if(sand && kind==='mite') {
    for(let i=0;i<8;i++) {
      const t=i*Math.PI/7
      s.oval([0,.31+.64*Math.sin(t*.73),-.29-.465*Math.sin(t+.46)],[.095,.132,.122],i%2?shell:0x4f1733)
    }
    s.tube(t=>[0,.8-.19*t,-.11+.17*t],t=>.09*(1-t)+.008,highlight)
  }
  for(const side of [-1,1]) {
    if(sand && kind==='mite') {
      s.rod([side*.13,.26,.16],[side*.41,.24,.53],.063,shell)
      s.oval([side*.41,.24,.53],[.135,.121,.19],shell)
      for(const sign of [-1,1])s.tube(t=>[side*.41+sign*.09*(1-t*t),.24,.58+.23*t],t=>.075*(1-t)+.01,highlight)
    }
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
      if(biome==='forest') {
        s.oval([side*.551,.51,.01],[.424,.349,.067],0x41bdb4)
        s.oval([side*.53,.22,0],[.23,.235,.047],0x4f7bd4)
        s.oval([side*.653,.605,.083],[.129,.129,.03],0xfff4a8)
        s.oval([side*.653,.605,.115],[.078,.078,.018],0x3a1744)
      } else for (let i=0;i<=30;i++) {
        const u=i/30, x=.17+.84*u, y=.38+.27*u+.116*Math.sin(u*3.1)
        const depth=(.32+.25*Math.sin(u*3.14)-.09*Math.abs(Math.sin(u*9.42)))*(1-u**6)
        for (let j=0;j<=depth/.026;j++) s.dot([side*x,y-j*.026,.035-.28*u+j*.004],[0,.24,1],.025,j===0?highlight:i%10===0?dark:sand?0x385885:0x923b96)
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

export function rigSampler(kind:Breed,biome:Run['biome']) {
  const pose=new Matrix4(), parent=new Matrix4(), bat=kind==='bat'||biome==='forest'
  return (bones:Float32Array,phase:number,fold:number,leap:number,age:number) => {
    pose.identity().toArray(bones,0)
    if(kind==='boss' && biome==='forest') {
      poseMinotaur(bones,phase/11,Number.isFinite(age)?'strike':'idle',.85+age*.002,phase===0,0,leap*.62)
      return
    }
    if(kind==='boss' && biome==='desert') {
      pose.toArray(bones,16)
      const {MID,HEAD,MAW}=WORM_PIVOTS
      for(let j=2;j<=5;j++) {
        const [x,y,z]=j===2?MID:j===3?HEAD:MAW
        const angle=j<4?.044*Math.sin(phase*.35)+leap*.14:(j===4?1:-1)*(.21*Math.sin(phase*.56)+leap*.36)
        if(j<4) pose.makeRotationX(angle)
        else pose.makeRotationZ(angle)
        const m=pose.elements
        pose.setPosition(x-m[0]*x-m[4]*y-m[8]*z,y-m[1]*x-m[5]*y-m[9]*z,z-m[2]*x-m[6]*y-m[10]*z)
        if(j>2) pose.premultiply(parent.fromArray(bones,Math.min(j-1,3)*16))
        pose.toArray(bones,j*16)
      }
      return
    }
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
