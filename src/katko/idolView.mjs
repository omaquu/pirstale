import {unitKey43,unitSkin43} from './units43.mjs';
import {soldierRig42} from './soldier42.mjs';
import {context41,link41} from './arena41-gl.mjs';
import {cast35,project35} from './rig42-shadow.mjs';
import {prepare35,load35,save35,bind35,pose35,parse35,key35} from './rig42.mjs';
import {decode42,unpackWeights42,packWeights42} from './rig42-skin.mjs';
import {socket42,strike42,yaw42} from './rig42-motion.mjs';
import {warmQuills42,shots42,drawQuills42} from './rig42-quills.mjs';
export {prepare35};
import {cards} from './combat.mjs';import {btn} from './kit.mjs';
// One GL context shared across portraits and tactical stacks. Depth-writing Gaussian cores
// with multisample alpha-to-coverage resolve soft edges without sorting on CPU. Gallery and combat focal actors use all 65,536 samples.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 point; layout(location=1) in vec4 paint;layout(location=2) in vec3 radius;
layout(location=3) in vec4 q;layout(location=4) in vec3 n;
layout(location=5) in vec4 packedSkin;uniform mat4 joints[32];
uniform mat4 fieldVP;
uniform vec4 fieldRoot; // contact xyz and world yaw; scale is lens.w
uniform vec3 fieldPose; // nose pitch, hit light, wind-up
uniform int fieldMode;
uniform vec4 lens,solar;uniform float tintJoint;
out vec4 ink;out vec3 ellipse;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 skin=vec3(packedSkin.xy,dot(packedSkin.zw,vec2(1.,256.))/65535.);
 mat4 m=joints[int(skin.x)]*skin.z+joints[int(skin.y)]*(1.-skin.z);
 mat3 deformation=mat3(m);vec3 p=(m*vec4(point,1.)).xyz;
 if(fieldMode==3){
  vec2 ground=rot(lens.x)*p.xz-solar.xy*max(0.,p.y-solar.z)*solar.w;
  gl_Position=vec4(ground.x/1.8,-ground.y/1.8,0.,1.);
  vec3 radii=exp(radius/24.-12.);
  gl_PointSize=clamp(max(radii.x,max(radii.y,radii.z))*lens.z*1.25,2.4,11.);
  ellipse=vec3(19.,19.,0.);ink=vec4(.008,.015,.045,paint.a);return;
 }
 mat3 view=mat3(1.);view[0].xz=rot(lens.x)*view[0].xz;view[2].xz=rot(lens.x)*view[2].xz;
 for(int j=0;j<3;j++)view[j].yz=rot(lens.y)*view[j].yz;
 float px=lens.z*lens.w;
 if(fieldMode!=0){
  // In combat every Gaussian goes through the *terrain* perspective and
  // depth test. Rotate the covariance frame too, not just its centre.
  mat3 tilt=mat3(1.);tilt[0].xy=rot(fieldPose.x)*tilt[0].xy;tilt[1].xy=rot(fieldPose.x)*tilt[1].xy;
  p=tilt*p;p.x-=fieldPose.z*.075;view=view*tilt;
  p.xz=rot(fieldRoot.w)*p.xz;
  gl_Position=fieldVP*vec4(fieldRoot.xyz+p*lens.w,1.);
  if(fieldMode==2){
   gl_PointSize=3.5;ink=paint;ellipse=vec3(19.,19.,0.);return;
  }
  px/=gl_Position.w;
 }else{p=view*p;gl_Position=vec4(p.xy*2.*lens.w,-p.z*.75,1.);}
 vec4 a=normalize(q);vec3 s=exp(radius/24.-12.)*px*1.12;
 mat3 R=mat3(1.);for(int j=0;j<3;j++){
  vec3 b=R[j];b+=2.*cross(a.xyz,cross(a.xyz,b)+a.w*b);R[j]=(view*(deformation*b))*s[j];
 }
 mat3 M=R*transpose(R);float pixel=fieldMode==1?.091:.24;float X=M[0].x+pixel,Y=M[1].y+pixel,Z=M[0].y;
 float extent=clamp(5.*sqrt(max(X,Y)+abs(Z)),2.,112.);gl_PointSize=extent;
 ellipse=vec3(Y,X,2.*Z)*extent*extent/max(X*Y-Z*Z,.00001);
 vec3 normal=view*(abs(determinant(deformation))>.00001?transpose(inverse(deformation)):deformation)*n;
  normal/=max(.001,length(normal));
 float light=.52+.48*dot(normal,normalize(vec3(-.6,.7,.5)));
 // Continuous lighting of the authored pigments (tint is editor bone inspection only).
 vec3 col=paint.rgb*(.84+.29*clamp(light,0.,1.))+.046*pow(1.-clamp(abs(normal.z),0.,1.),3.)*vec3(.69,.84,1.);
 if(tintJoint>0.){
  float w=(skin.x+1.==tintJoint?skin.z:0.)+(skin.y+1.==tintJoint?1.-skin.z:0.);
  col=mix(col*.35,vec3(.99,.33,.06),w);
 }
 if(fieldMode==1){
  float rim=pow(1.-clamp(abs(normal.z),0.,1.),2.);
  col=col*(.95+.19*light)+vec3(.17,.142,.08)*rim*max(0.,normal.y-normal.x*.5)+vec3(.37,.19,.09)*fieldPose.y;
 }
 ink=vec4(col,paint.a);
}`;
const fs=`#version 300 es
precision highp float;in vec4 ink;in vec3 ellipse;out vec4 outColor;
void main(){vec2 p=gl_PointCoord-.5;float r=dot(ellipse,vec3(p*p,p.x*p.y));float alpha=exp(-.5*r)*ink.a;
 if(alpha<.067)discard;alpha=smoothstep(.06,.38,alpha);outColor=vec4(ink.rgb*alpha,alpha);}`;
// Decode into the final packed VBO source. Uint8Array.from(string, fn) builds
// millions of temporary JS values and stalls the first frame of a full army.
const defaultRig42=id=>id>=24?soldierRig42(id):load35(id);
function packed35(id){
 const bytes=new Uint8Array(65536*20);
 let offset=0;
 for(const part of ['low','high']){
  const encoded=ART[unitKey43(id)+'.'+part];
  if(bytes.setFromBase64)offset+=bytes.subarray(offset).setFromBase64(encoded).written;
  else{
   const chars=atob(encoded);
   for(let j=0;j<chars.length;j++)bytes[offset++]=chars.charCodeAt(j);
  }
 }
 if(offset!==bytes.length)throw Error('Vajaa IDOL-malli: '+id);
 return bytes;
}
function binding(id,doc,bytes){
 const data=ART[unitSkin43(id)];
 let bin;
 if(data){
  if(Uint8Array.fromBase64)bin=Uint8Array.fromBase64(data);
  else{const chars=atob(data);bin=new Uint8Array(chars.length);for(let i=0;i<chars.length;i++)bin[i]=chars.charCodeAt(i)}
 }
 const compiled=decode42(bytes,doc,bin);
 // Painting changes only these slots. Keyframes, pivots and custom children
 // do not require solving the 65k nearest-limb problem during warm-up.
 if(bin)for(const [i,[a,b,w]] of Object.entries(doc.paint)){
  const k=4*i,q=Math.round(w*65535);
  compiled.skin[k]=a;compiled.skin[k+1]=b;compiled.skin[k+2]=q;compiled.skin[k+3]=q>>>8;
 }
 return compiled;
}
// After upload only Nuolasiili needs its on-CPU splats for the moving fan.
// Rehydrate a model lazily if the editor actually requests the CPU arrays.
function retained(entry){
 if(!entry.bytes){
  entry.bytes=packed35(entry.last.id);
  entry.packed=binding(entry.last.id,entry.last,entry.bytes).skin;
 }
 return entry;
}
function sample(doc,sec,motion,opt={}){
 const clip=opt.clip??motion?.clip??'idle';
 const t=opt.time??motion?.time??(sec/doc.clips[clip].duration%1);
 const source=motion?.from;
 const from=motion?.mix<1?pose35(doc,source?.clip??'idle',source?.time??sec/doc.clips.idle.duration%1):null;
 return pose35(doc,clip,t,opt.preview,opt.bind,from,motion?.mix);
}
function launch(doc,a,scale,bottom,lens){
 const [x,y,z]=socket42(doc,sample(doc,0,a.motion));
 const h=a.heading+yaw42(doc.id),c=Math.cos(h),s=Math.sin(h);
 const u=x*Math.cos(a.nod)-y*Math.sin(a.nod)-a.anticipate*.075;
 const v=x*Math.sin(a.nod)+y*Math.cos(a.nod);
 return lens.project(a.x+(c*u-s*z)*scale,a.z+(c*z+s*u)*scale,a.lift+(v-bottom)*scale);
}
let engine;
function create(){
 const gl=context41();if(!gl)return null;
 const screen=gl.canvas,shader=link41(gl,vs,fs),buffers=new Map();
 function prepare(id,opt={}){
  let entry=buffers.get(id);
  if(!entry){
   if(id===13)warmQuills42();
   entry={vao:gl.createVertexArray(),skin:gl.createBuffer()};
   gl.bindVertexArray(entry.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   entry.saved=opt.doc?null:defaultRig42(id);
   const doc=opt.doc??entry.saved,bytes=packed35(id),{bottom,skin}=binding(id,doc,bytes);
   gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
   [[3,gl.SHORT,true,0],[4,gl.UNSIGNED_BYTE,true,6],[3,gl.UNSIGNED_BYTE,false,10],[4,gl.BYTE,true,13],[3,gl.BYTE,true,17]].forEach(([n,type,norm,offset],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,20,offset)});
   gl.bindBuffer(gl.ARRAY_BUFFER,entry.skin);gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.UNSIGNED_BYTE,false,4,0);
   gl.bufferData(gl.ARRAY_BUFFER,skin,gl.STATIC_DRAW);
   Object.assign(entry,{bottom,last:doc,revision:opt.revision});
   if(id===13||opt.doc)Object.assign(entry,{bytes,packed:skin});
   buffers.set(id,entry);
  }
  const doc=opt.doc??(entry.saved??=defaultRig42(id));
  if(entry.last!==doc||entry.revision!==opt.revision){
   entry.weights=bind35(doc,retained(entry).bytes);entry.last=doc;entry.revision=opt.revision;
   entry.packed=packWeights42(entry.weights);
   gl.bindBuffer(gl.ARRAY_BUFFER,entry.skin);gl.bufferData(gl.ARRAY_BUFFER,entry.packed,gl.DYNAMIC_DRAW);
  }
  return entry;
 }
 function draw(dst,id,sec,yaw,pitch,phase,big,walk,opt={}){
  const field=opt.field,size=opt.size??(big?1024:256),N=field?.sun?8192:field?.compact?32768:65536;
  const loc=shader.resolve();gl.useProgram(loc.p);
  const entry=prepare(id,opt),scale=opt.scale??(id===1?.49:big?.72:.81);
  const doc=entry.last,a=field?.actor,offset=field?yaw42(id):0;
  const motion=field?a.motion:opt.clip?null:walk?{clip:'walk'}:phase>0&&phase<1?strike42(id,phase,false):null;
  const pose=a?.joints??sample(doc,sec,motion,opt);
  gl.bindVertexArray(entry.vao);gl.uniformMatrix4fv(loc.joints,false,pose.flat);
  gl.uniform1f(loc.tintJoint,opt.tint==null?0:opt.tint+1);
  if(field){
   a.joints=pose; // One solve, shared by shadow and camera even in mixed LODs.
   a.root=a.lift-entry.bottom*scale;
   gl.uniformMatrix4fv(loc.fieldVP,false,field.matrix);
   gl.uniform4f(loc.fieldRoot,a.x,a.root,a.z,a.heading+offset);
   gl.uniform3f(loc.fieldPose,a.nod,a.flash,a.anticipate);
  }else{
   gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
   if(screen.width!==size||screen.height!==size)screen.width=screen.height=size;
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(dst.width!==size||dst.height!==size)dst.width=dst.height=size;
   const ctx=dst.getContext('2d');ctx.clearRect(0,0,size,size);
   if(opt.shadow!==false&&pitch>.008){
    const light=(opt.light??.54)+yaw;
    gl.uniform4f(loc.solar,Math.cos(light),Math.sin(light),entry.bottom,.58);
    gl.uniform4f(loc.lens,yaw,pitch,size,scale);gl.uniform1i(loc.fieldMode,3);
    gl.viewport(0,0,size,size);gl.drawArrays(gl.POINTS,0,32768);
    cast35(ctx,screen,size,entry.bottom,pitch,scale,.65);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   }
   gl.viewport(0,0,size,size);
  }
  gl.uniform1i(loc.fieldMode,field?(field.sun?2:1):0);
  gl.uniform4f(loc.lens,yaw+offset,pitch,size,scale);
  gl.drawArrays(gl.POINTS,0,N);
  if(field){
   if(a.release&&!field.sun)a.source=launch(doc,a.release,scale,entry.bottom,field.lens);
   if(a.quills?.length&&!field.sun){
    const shots=shots42(entry,a,field.lens);
    a.source??=[a.sx,a.sy];a.source.quills42=ctx=>drawQuills42(ctx,shots);
   }
   return true;
  }
  dst.getContext('2d').drawImage(screen,0,0);if(dst.dataset&&dst.dataset.count!==String(N))dst.dataset.count=String(N);
  const project=p=>project35(p,yaw,pitch,scale);
  const release=opt.release==null?null:project(socket42(doc,sample(doc,0,strike42(id,opt.release,false))));
  return {pose,project,scale,get bytes(){return retained(entry).bytes},get weights(){return entry.weights??=unpackWeights42(retained(entry).packed)},anchor:project(socket42(doc,pose)),release};
 }
 function invalidate(id){const e=buffers.get(id);if(e)e.saved=null}
 globalThis.addEventListener?.('storage',e=>{for(const id of buffers.keys())if(!e.key||e.key===key35(id))invalidate(id)});
 return {draw,gl,invalidate,prepare,shader};
}
function start(){if(engine===undefined)engine=create();return engine}
// Reuse the gallery's GL context, VAOs, imported rigs and animation clips.
export function field39(){return start()}
export function controls(){return `<details class="idolSettings"><summary>DEV · Mallit</summary><span>IDOL · 65 536</span><label>LuuPaja 0.44<input type="file" accept=".splat35,.splat41,.splat42,.splat43,.splat44,.json" data-rig35></label><output role="status"></output></details>`}
function listen(root){
 root.querySelectorAll('[data-rig35]').forEach(input=>input.onchange=async()=>{
  const out=input.closest('.idolSettings').querySelector('output'),file=input.files[0];if(!file)return;
  try{if(file.size>6000000)throw Error('Työ on liian suuri');const id=importRig35(await file.text());out.textContent='Käytössä · '+cards[id].name}
  catch(e){out.textContent='Tuonti epäonnistui: '+e.message}finally{input.value=''}
 });
}
export function exhibit(modal,id){
 const c=cards[id];modal.innerHTML=`<div class="close">${btn('close','Sulje ×')}</div><div class="idol"><em>${c.series} · IDOL / 65 536</em><h2>${c.name}</h2><canvas width="448" height="448"></canvas><div class="flex"><button class="play">${c.skill}</button><label><input type="checkbox" checked> Kierto</label>${btn('inspect','Kortti',id)}</div><p>${c.text}</p>${controls()}</div>`;if(!modal.open)modal.showModal();modal.scrollTop=0;listen(modal);
 const dst=modal.querySelector('canvas'),rotate=modal.querySelector('[type=checkbox]');if(!start()){dst.replaceWith('3D vaatii WebGL 2:n.');return}
 let yaw=.09,pitch=.12,drag,hit=-1e5,last=performance.now();dst.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];rotate.checked=false;dst.setPointerCapture(e.pointerId)};
 dst.onpointermove=e=>{if(drag){yaw=drag[2]+(e.clientX-drag[0])*.012;pitch=Math.max(-1.56,Math.min(1.56,drag[3]+(e.clientY-drag[1])*.012))}};
 dst.onpointerup=dst.onpointercancel=()=>drag=null;modal.querySelector('.play').onclick=()=>hit=performance.now();
 function loop(now){if(!modal.open||!dst.isConnected)return;requestAnimationFrame(loop);if(rotate.checked)yaw+=Math.min(.07,(now-last)/1000)*.44;last=now;engine.draw(dst,id,now*.001,yaw,pitch,Math.min(1,(now-hit)/800),true,false)}requestAnimationFrame(loop);
}
export function pawns(b,prior){
 const arena=document.querySelector('.arena');if(!arena||!start())return;
 const list=[];listen(document.querySelector('#stage'));
 for(const u of b.units)if(u.hp){const img=arena.querySelector(`[data-key="act:${u.cell}"] .pawn img`);if(!img)continue;
  const dst=document.createElement('canvas');dst.className='idolPawn';img.replaceWith(dst);list.push([dst,u]);}
 const changed=prior&&!prior.command&&prior.serial!==b.serial,startAt=performance.now(),walker=changed&&b.events.some(e=>e.op==='walk');let last=-1e4;
 function frame(now){if(!arena.isConnected)return;requestAnimationFrame(frame);if(document.hidden||now-last<34)return;last=now;
  for(const [dst,u] of list){const actor=changed&&u===b.units[prior.turn],p=actor?Math.min(1,(now-startAt)/480):1;
   engine.draw(dst,u.type,now*.001,.31+.045*Math.sin(now*.001+u.cell),.2,walker?1:p,false,walker&&p<1)
  }
 }requestAnimationFrame(frame);
}
// Public adapter. Optional ninth parameter is for the editor and matched-camera QA.
export function draw35(dst,id,sec,yaw,pitch,phase,big,walk,...options){
 const renderer=start();return renderer?renderer.draw(dst,+id,sec,yaw,pitch,phase,big,walk,...options):false;
}
export function importRig35(text){const doc=parse35(text);save35(doc);engine?.invalidate(doc.id);return doc.id}