import * as T from 'three';
import {hash} from './land.mjs';

// Same seeds, density, slope and speed as the expedition front. Keep the
// streaks in the world's existing MSAA buffer; labels, cursor and mounted
// parties stay in front. No per-drop canvas paths or per-frame buffer upload.
export function rainSheet(viewport, tide) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, 1,0,0, 1,1,0, -1,1,0,
  ],3));
  geometry.setIndex([0,1,2,0,2,3]);
  const material = new T.ShaderMaterial({
    uniforms:{viewport,tide}, transparent:true, depthTest:false, depthWrite:false,
    side:T.DoubleSide, forceSinglePass:true,
    vertexShader:`
      uniform vec2 viewport;
      uniform float tide;
      attribute vec3 drop;
      void main(){
        vec2 p=mod(drop.xy*viewport+tide*drop.z*vec2(79.,522.),viewport);
        vec2 axis=vec2(2.,11.);
        p+=axis*position.y*drop.z+normalize(vec2(-axis.y,axis.x))*.43*position.x;
        gl_Position=vec4((p/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
      }`,
    fragmentShader:`void main(){gl_FragColor=vec4(198.,229.,255.,90.)/255.;}`,
  });
  const mesh = new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  mesh.visible=false;
  return {mesh, update(w,h,enabled){
    mesh.visible=enabled;
    if(!enabled)return;
    const n=Math.ceil(w*h/1540);
    if(!geometry.attributes.drop || geometry.attributes.drop.count<n){
      // InstancedBufferGeometry remembers its first capacity. Recreate only
      // when a larger physical display actually exceeds that budget.
      const cap=T.MathUtils.ceilPowerOfTwo(Math.max(2048,n));
      geometry.dispose();
      const drops=new T.InstancedBufferAttribute(new Float32Array(3*cap),3);
      for(let i=0;i<cap;i++)drops.setXYZ(i,hash(i,2,57),hash(i,2,7),hash(i,1,15)+.4);
      geometry.setAttribute('drop',drops);
    }
    geometry.instanceCount=n;
  }};
}
