// RustLab classicfx/src/mesh.rs and scene.wgsl → Three.js r183, WebGL2.
// One streaming triangle batch. World units are relative to one tactical hex;
// only the particle axes face the eye. No frame bake or CPU canvas effects.
import * as T from 'three';
import {context41,bitmap41} from './arena41-gl.mjs';
const vertexShader=`
attribute vec3 emission;
attribute float tile;
attribute vec4 trail;
varying vec2 local;
varying vec3 light;
flat varying float cell;
flat varying vec4 p;
void main(){
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 local=uv; light=emission; cell=tile; p=trail;
}`;
const fragmentShader=`
uniform sampler2D atlas;
uniform sampler2D living;
uniform bool masked;
uniform vec2 backing;
varying vec2 local;
varying vec3 light;
flat varying float cell;
flat varying vec4 p;
// Repacked 6 x 6 isolated masks. Keep all taps inside the current tile.
float mask(vec2 coord,float lod){
 vec2 base=vec2(mod(cell,6.),floor(cell/6.));
 float inset=.5*exp2(ceil(lod));
 vec2 uv=(base+(inset+clamp(coord,0.,1.)*(512.-2.*inset))/512.)/6.;
 float g=textureLod(atlas,uv,lod).r;
 return g*g;
}
void main(){
 vec2 footprint=max(fwidth(local),vec2(1e-6));
 float dy=footprint.y/3.;
 // Keep thin line masks crisp; prefilter patterned seals, frost and smoke.
 float lod=clamp(log2(256.*min(footprint.x,footprint.y)),0.,3.);
 float density=1.;
 if(p.w>0.){
  vec2 s=vec2(fract(local.x-p.x),local.y);
  float vis=smoothstep(p.z,p.y,local.x)*(1.-smoothstep(p.y-p.w,p.y,local.x));
  density=(mask(s-vec2(0.,dy),lod)+mask(s,lod)+mask(s+vec2(0.,dy),lod))*vis/3.;
 }else if(cell>=0.) density=mask(local,lod);
 vec3 c=light*density;
 if(p.w<0.){
  float heat=clamp(p.x-p.z*(1.-density),0.,1.);
  c*=mix(vec3(.85,.055,.006),vec3(1.,.51,.045),smoothstep(.06,.68,heat));
  c+=density*light*vec3(.11,.45,.69)*smoothstep(.63,1.,heat);
 }
 // Premultiplied emission + additive export: alpha must cover every channel
 // when the browser composites the WebGL framebuffer onto a Canvas2D HUD.
 // One coverage texel per backing pixel. IDOL's alpha-to-coverage produces
 // partially transparent cores too; attenuate before additive accumulation,
 // not once per overlapping ribbon on the already lit actor.
 if(masked){
  float coverage=texture(living,gl_FragCoord.xy/backing).a;
  c*=1.-smoothstep(.19,.62,coverage);
 }
 gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`;
const pool=[];
let ptr=0;
export const V=(x=0,y=0,z=0)=>(pool[ptr]??=new T.Vector3(),pool[ptr++].set(x,y,z));
export const add=(a,b,k=1)=>V().copy(a).addScaledVector(b,k), sub=(a,b)=>V().subVectors(a,b),
 mul=(a,k)=>V().copy(a).multiplyScalar(k), cross=(a,b)=>V().crossVectors(a,b),
 lerp=(a,b,k)=>V().lerpVectors(a,b,k);
export const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1),
 eye=new T.Vector3(0,.5,Math.sqrt(.75)),up=new T.Vector3(0,eye.z,-eye.y);
const none=[0,0,0,0], stride=13, capacity=49152;
class Batch {
 constructor(gl){
  this.renderer=new T.WebGLRenderer({context:gl,canvas:gl.canvas,alpha:true,antialias:true,premultipliedAlpha:true});
  this.renderer.setClearColor(0,0);
  this.renderer.resetState();
  this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,1000);
  this.camera.position.copy(eye).multiplyScalar(500);this.camera.lookAt(0,0,0);
  const atlas=new T.Texture();
  bitmap41('fx37-masks').then(img=>{
   atlas.image=img;atlas.needsUpdate=true;
   this.renderer.resetState();this.renderer.initTexture(atlas);this.ready=true;
  });
  atlas.flipY=false;atlas.generateMipmaps=true;atlas.minFilter=T.LinearMipmapLinearFilter;
  this.uniforms={atlas:{value:atlas},living:{value:null},masked:{value:false},backing:{value:new T.Vector2()}};
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.uniforms,
   side:T.DoubleSide,transparent:true,premultipliedAlpha:true,blending:T.AdditiveBlending,
   depthWrite:false,depthTest:false,forceSinglePass:true,toneMapped:false});
  const geo=this.geo=new T.BufferGeometry();
  // Share the two interior vertices of every ribbon segment/particle quad.
  // Index order retains winding, flat attributes and additive accumulation.
  this.indices=new T.BufferAttribute(new Uint16Array(capacity*1.5),1).setUsage(T.DynamicDrawUsage);
  geo.setIndex(this.indices);
  this.stream=new T.InterleavedBuffer(new Float32Array(stride*capacity),stride).setUsage(T.DynamicDrawUsage);
  for(const [key,n,off] of [['position',3,0],['uv',2,3],['emission',3,5],['tile',1,8],['trail',4,9]])
   geo.setAttribute(key,new T.InterleavedBufferAttribute(this.stream,n,off));
  const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;this.scene.add(mesh);
  this.renderer.compile(this.scene,this.camera);
 }
 // Capture the real coverage (walls, moving guards, splats and limb holes)
 // immediately after the alpha-to-coverage pass. The copy stays on this GPU.
 capture(source){
  const r=this.renderer,{width:w,height:h}=r.domElement;
  if(!this.mask||this.mask.image.width!==w||this.mask.image.height!==h){
   this.mask?.dispose();this.mask=new T.FramebufferTexture(w,h);
   this.mask.minFilter=this.mask.magFilter=T.LinearFilter;
  }
  r.resetState();r.copyFramebufferToTexture(this.mask);this.source=source;
 }
 begin(c,d,actors){
  this.count=this.indexCount=ptr=0;this.gain=1;
  const {width:w,height:h}=c.canvas,canvas=this.renderer.domElement;
  const field=actors&&actors===this.source;
  this.renderer.resetState();
  // Keep supersampled terrain at its own size, including while casting. FX
  // cover exactly the HUD pixels in the lower-left of the shared surface.
  if(!field&&(canvas.width!==w||canvas.height!==h))this.renderer.setSize(w,h,false);
  this.renderer.setViewport(0,0,w,h);
  this.uniforms.backing.value.set(w,h);
  this.uniforms.masked.value=!!actors;
  if(field)this.uniforms.living.value=this.mask;
  else if(actors){
   // Gallery combines a separate 2D portrait and its shadow.
   if(!this.gallery||this.maskW!==w||this.maskH!==h){
    this.gallery?.dispose();this.gallery=new T.CanvasTexture(actors);
    this.gallery.generateMipmaps=false;this.gallery.minFilter=T.LinearFilter;
    this.gallery.premultiplyAlpha=true;this.maskW=w;this.maskH=h;
   }
   this.gallery.image=actors;this.gallery.needsUpdate=true;this.uniforms.living.value=this.gallery;
  }
  // HUD coordinates are logical pixels, the framebuffer (and mask) are not.
  const cam=this.camera,transform=c.getTransform();
  this.scale=d/2.95;cam.right=w/(2*this.scale*transform.a);cam.left=-cam.right;
  cam.top=h/(2*this.scale*transform.d);cam.bottom=-cam.top;cam.updateProjectionMatrix();
 }
 // Inverse of the tilted camera. Keep both anchors exactly on their HUD pixels.
 at([x,y],height=0){return V(x/this.scale-this.camera.right,height,(y/this.scale-this.camera.top+height*eye.z)/eye.y)}
 vertex(p,u,v,c,k,tile,param){
  const a=this.stream.array;let j=this.count++*stride;
  a[j++]=p.x;a[j++]=p.y;a[j++]=p.z;a[j++]=u;a[j++]=v;
  k*=this.gain;a[j++]=c[0]*k;a[j++]=c[1]*k;a[j++]=c[2]*k;a[j++]=tile;
  a[j++]=param[0];a[j++]=param[1];a[j++]=param[2];a[j]=param[3];
 }
 strip(a,b,c,d,tile,color,k,u=0,v=1,params=none,top=0,bottom=1){
  if(k*this.gain<=.001||this.count+4>capacity)return;
  const i=this.count,a0=this.indices.array;let j=this.indexCount;
  a0[j++]=i;a0[j++]=i+1;a0[j++]=i+2;a0[j++]=i+2;a0[j++]=i+1;a0[j++]=i+3;
  this.indexCount=j;
  this.vertex(a,u,top,color,k,tile,params);this.vertex(b,v,top,color,k,tile,params);
  this.vertex(c,u,bottom,color,k,tile,params);
  this.vertex(d,v,bottom,color,k,tile,params);
 }
 tri(a,b,c,color,k,tile=-1){
  if(k*this.gain<=.001||this.count+3>capacity)return;
  const i=this.count,indices=this.indices.array;
  indices[this.indexCount++]=i;indices[this.indexCount++]=i+1;indices[this.indexCount++]=i+2;
  this.vertex(a,0,1,color,k,tile,none);this.vertex(b,.5,0,color,k,tile,none);this.vertex(c,1,1,color,k,tile,none);
 }
 sprite(tile,p,x,y,color,k,params){
  const a=add(p,y),b=sub(p,y);
  this.strip(sub(a,x),add(a,x),sub(b,x),add(b,x),tile,color,k,0,1,params);
 }
 glow(p,size,color,k,tile=2,h=size){this.sprite(tile,p,mul(X,size),mul(up,h),color,k)}
 floor(tile,p,r,color,k,a=0){
  this.sprite(tile,p,V(r*Math.cos(a),0,r*Math.sin(a)),V(r*Math.sin(a),0,-r*Math.cos(a)),color,k);
 }
 finish(c){
  if(!this.count)return 0;
  this.indices.clearUpdateRanges();this.indices.addUpdateRange(0,this.indexCount);this.indices.needsUpdate=true;
  this.geo.setDrawRange(0,this.indexCount);this.stream.clearUpdateRanges();
  this.stream.addUpdateRange(0,this.count*stride);this.stream.needsUpdate=true;
  this.renderer.render(this.scene,this.camera);
  const cv=this.renderer.domElement,{width:w,height:h}=c.canvas;
  c.save();c.resetTransform();c.globalCompositeOperation='lighter';
  c.drawImage(cv,0,cv.height-h,w,h,0,0,w,h);c.restore();
  this.renderer.resetState();
  return this.indexCount/3;
 }
}
let batch;
export function warm37(){
 if(batch===undefined){
  const gl=context41();
  batch=gl?new Batch(gl):null;
 }
 return batch;
}