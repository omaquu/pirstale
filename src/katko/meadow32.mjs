import * as T from 'three';import {air} from './traces.mjs';import {hash} from './land.mjs';
export function meadow(locations,time){
 const geo=new T.BufferGeometry(),pts=[],tints=[];
 for(let j=0;j<4;j++){
  const a=j*2.399,x=.022*Math.cos(a),z=.022*Math.sin(a),w=.005+.003*hash(j,3),dx=w*Math.cos(a+.75),dz=w*Math.sin(a+.75);
  pts.push(x-dx,0,z-dz,x*2,.031+.024*hash(j,7),z*1.68,x+dx,0,z+dz);
  tints.push(.44,.55,.49,1.28,1.24,1.03,.54,.56,.45);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 // Tilt normals towards sky to keep the meadow luminous from every heading.
 const normals=pts.map((v,i)=>i%3===1?1:v*3);geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x0b1206});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{windClock:time});
  s.vertexShader='uniform float windClock,packSnow;uniform vec2 riderPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec2 base=instanceMatrix[3].xz,away=base-riderPoint;
   float push=1.-smoothstep(.06,.43,length(away));
   float gust=.24*sin(windClock*1.83+base.x*2.43+base.y)+.11*sin(windClock*3.1+base.y*5.2);
   transformed.xz+=position.y*(vec2(gust,.12)+away*push*12.);
   transformed.y*=max(.02,(1.-push*.87)*(1.-packSnow*.99));`);
  s.fragmentShader='uniform float standingWater;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.-.34*standingWater;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
 };mat.customProgramCacheKey=()=>'meadow32';
 const mesh=new T.InstancedMesh(geo,mat,locations.length),o=new T.Object3D(),color=new T.Color();mesh.receiveShadow=false;
 locations.forEach(([x,h,y,v],i)=>{o.position.set(x,h-.009,y);o.rotation.y=v*6.28;o.scale.setScalar(.41+v*.78);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,color.setHex(v>.993?0xb5a6bf:v>.89?0xacaf60:v<.33?0x52713f:0x829c49))});return mesh;
}