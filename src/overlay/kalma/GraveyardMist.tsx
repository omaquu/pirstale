import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Vector2 } from 'three'
import { buildScene, mistOrigins } from './kalma.js'
import { cemeteryOrigin, cemeteryScale } from './GraveyardTerrain'

const vertex = /* glsl */ `
attribute vec3 center;
attribute vec3 radii;
attribute vec4 pigment;
attribute float bank;
uniform vec2 origins[12];
uniform vec2 bufferSize;
uniform float time;
varying vec2 offset;
varying vec4 tint;

vec2 projected(vec3 axis) {
  return (projectionMatrix * modelViewMatrix * vec4(axis,0.)).xy * bufferSize * .5;
}
void main() {
  vec3 p=center;
  float spread=1., turn=0.;
  tint=pigment;
  if(bank<11.5) {
    vec2 origin=origins[int(bank+.5)];
    float age=fract(time/(12.+1.55*mod(bank,4.))+bank*.61803399);
    float curl=sin(age*3.1+bank*1.86);
    turn=.13*curl;
    spread=.78+age*.82;
    vec2 local=(p.xz-origin)*spread;
    p.xz=origin+mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*local;
    p.x+=age*(2.35+mod(bank,3.)*.65);
    p.y=.05+(p.y-.05)*spread+.027+pow(age,1.25)*(.84+mod(bank,3.)*.27);
    p.z+=.35*age*curl;
    tint.a*=.36*smoothstep(0.,.18,age)*(1.-smoothstep(.38,1.,age));
  } else if(bank>15.5) {
    float flicker = sin(9.1*time+p.x*14.)*.085 + cos(16.*time+p.z*10.)*.061;
    spread=1.+flicker;
    p.y+=flicker*.09;
    tint.a*=1.+flicker;
  } else {
    float index=bank-12.;
    turn=time*.045+index;
    p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
    p+=vec3(.18*sin(time*.75+index),.12*cos(time*.62+index),.15*sin(time*.68+index*2.));
  }
  vec2 x=projected(vec3(cos(turn),0.,-sin(turn))*radii.x*spread);
  vec2 y=projected(vec3(0.,radii.y*spread,0.));
  vec2 z=projected(vec3(sin(turn),0.,cos(turn))*radii.z*spread);
  vec3 dx=vec3(x.x,y.x,z.x), dy=vec3(x.y,y.y,z.y);
  float aa=dot(dx,dx)+.16, bb=dot(dy,dy)+.16, ab=dot(dx,dy);
  float theta=.5*atan(2.*ab,aa-bb+1.e-7);
  float mid=.5*(aa+bb), diff=length(vec2(.5*(aa-bb),ab));
  vec2 major=vec2(cos(theta),sin(theta));
  offset=position.xy*2.75;
  vec2 screen=major*sqrt(mid+diff)*offset.x+vec2(-major.y,major.x)*sqrt(max(.16,mid-diff))*offset.y;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_Position=clip+vec4(screen*2./bufferSize,0.,0.);
}
`
const fragment=/* glsl */ `
varying vec2 offset;
varying vec4 tint;
void main(){
  float r=dot(offset,offset);
  float a=tint.a*exp(-.49*pow(r,1.13));
  if(a<.009 || r>7.56) discard;
  gl_FragColor=vec4(pow(tint.rgb,vec3(2.2)),a);
  #include <colorspace_fragment>
}
`

export function GraveyardMist({ reducedMotion }: { reducedMotion: boolean }) {
  const effects = useMemo(() => {
    const data=buildScene('mist')
    const geometry=new InstancedBufferGeometry()
    geometry.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3))
    geometry.setIndex([0,1,2,0,2,3])
    const centers=new Float32Array(data.skin.length*3)
    const radii=new Float32Array(centers.length)
    const pigment=new Float32Array(data.skin.length*4)
    for(let i=0;i<data.skin.length;i++){
      const p=i*10
      centers.set(data.points.subarray(p,p+3),i*3)
      radii.set(data.points.subarray(p+3,p+6),i*3)
      pigment.set(data.points.subarray(p+6,p+10),i*4)
    }
    geometry.setAttribute('center',new InstancedBufferAttribute(centers,3))
    geometry.setAttribute('radii',new InstancedBufferAttribute(radii,3))
    geometry.setAttribute('pigment',new InstancedBufferAttribute(pigment,4))
    geometry.setAttribute('bank',new InstancedBufferAttribute(data.skin,1))
    geometry.instanceCount=data.skin.length
    const uniforms={time:{value:0},bufferSize:{value:new Vector2(640,480)},
      origins:{value:mistOrigins.map(([x,z])=>new Vector2(x,z))}}
    return {geometry,uniforms}
  },[])
  useEffect(()=>()=>effects.geometry.dispose(),[effects])
  useFrame(({clock,gl})=>{
    effects.uniforms.time.value=reducedMotion?0:clock.elapsedTime
    gl.getDrawingBufferSize(effects.uniforms.bufferSize.value)
  })
  return <mesh name="Kalma.html · usva ja tuhka" position={cemeteryOrigin} scale={cemeteryScale}
    frustumCulled={false} renderOrder={3} geometry={effects.geometry}>
    <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={effects.uniforms} transparent depthWrite={false}/>
  </mesh>
}
