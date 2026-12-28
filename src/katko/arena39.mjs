// A single terrain/grid/actor buffer. Split only when FX need actor coverage.
import {horizon60} from './backdrop60.mjs';
import {grid41} from './arena41-grid.mjs';
import {link41,bitmap41} from './arena41-gl.mjs';
import {warm37} from './fx37-mesh.mjs';
import {field39} from './idolView.mjs';
import {image} from './ink35.mjs';
import {quarry39,palette39,rgb39,zone39} from './arena39-stone.mjs';
import {wallColumn} from './arena39-camera.mjs';
const sunVP=new Float32Array([1/8,0,0,0,.68/8,.42/8,-.25,0,0,1/8,0,0,0,0,0,1]);
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 color;
layout(location=2) in float kind;
layout(location=3) in vec2 uv;
uniform mat4 vp;
uniform vec3 root;uniform vec2 facing;
uniform float time;
out vec3 pos,albedo;flat out int surface;out vec2 st;
void main(){
 pos=point;pos.xz=mat2(facing.x,facing.y,-facing.y,facing.x)*point.xz;pos+=root;surface=int(kind);albedo=color;st=uv;
 if(surface==8)pos.x+=.014*point.y*sin(time*1.6+point.x*4.+point.z);
 if(surface==5)pos.z+=.045*uv.x*sin(time*4.+uv.x*7.+point.z);
 gl_Position=vp*vec4(pos,1.);
}`;
const fs=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 pos,albedo;flat in int surface;in vec2 st;
uniform vec3 lo,hi,earth;
uniform sampler2D ground,blocks;
uniform sampler2DShadow shade;
uniform float time;
uniform int zone;
uniform vec3 board;
uniform vec2 landscape; // terrain texture offset and tidal bank
uniform vec4 cut[16];uniform int cuts;
uniform bool wall;
out vec4 frag;
float sun(vec3 p){
 vec2 uv=(p.xz+p.y*vec2(.68,.42))/16.+.5;
 float q=.5-p.y*.125-.004;
 vec2 d=vec2(.0006,.00029);
 return .25*(texture(shade,vec3(uv+d,q))+texture(shade,vec3(uv-d,q))+texture(shade,vec3(uv+vec2(d.y,-d.x),q))+texture(shade,vec3(uv-vec2(d.y,-d.x),q)));
}
void main(){
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec3 a=albedo;
 vec2 xz=pos.xz;
 vec3 brush=texture(ground,xz*.092+.5+landscape.x*vec2(.73,.41)).rgb;
 float fleck=brush.g-.5;
 float key=sun(pos);
 vec3 ray=normalize(vec3(-.68,1.,-.42));
 float intensity=max(0.,dot(n,ray));
 float alpha=1.;
 gl_FragDepth=gl_FragCoord.z;
 if(surface==0){
   vec2 path=board.x>0.?vec2(-pos.z,pos.x):xz;
   float wear=abs(path.y+.12*sin(path.x*1.3)+.21*(brush.b-.5));
   float rut=1.-smoothstep(.055,.185,abs(wear-.22));
   float dust=1.-smoothstep(.1,.69,wear+fleck*.7);
   float grain=smoothstep(.285,.7,brush.r*.58+brush.b*.42+.069*sin(xz.x*3.+xz.y));
   a=mix(lo,hi,.17+grain*.64);
   a=mix(a,earth,clamp(.65*dust+.27*rut+max(.0,.32-brush.b)*1.76,0.,1.));
   if(board.y>0.){
     float gate=1.-smoothstep(.32,.54,abs(path.y)+fleck*.15);
     float pave=gate*(1.-smoothstep(.77,1.65,abs(path.x-board.z)+fleck));
     a=mix(a,texture(blocks,path*.61).rrr*vec3(1.,.89,.76),pave);
   }
   if(zone==2&&brush.b>.61)a=mix(a,vec3(.18,.32,.36)+.07*sin(pos.x*8.+pos.z*29.+time),smoothstep(.61,.71,brush.b));
   float shadePatch=.878+.11*sin(pos.x*.99-pos.z*.69+brush.r*.67)+.07*cos(pos.x*1.32+pos.z*1.48);
   a*=shadePatch*(.938+fleck*.77);
   // The centre-to-junction faces catch the same key as the scenery.
   float crest=smoothstep(.03,.44,pos.y);
   a*=mix(vec3(1.),vec3(1.17,1.14,1.04),crest);
   intensity=clamp(.84+1.6*(dot(n,ray)-ray.y),.16,1.13);
   if(landscape.y>0.){
     float bank=-path.y+.33*fleck+.09*sin(path.x*2.7+landscape.x*6.);
     float surf=sin(31.*bank+3.*brush.r+time*1.3);
     vec3 pool=mix(vec3(.18,.48,.51),vec3(.055,.185,.27),smoothstep(3.64,4.87,bank));
     pool+=vec3(.36,.43,.39)*smoothstep(.72,1.,surf)*(1.-smoothstep(3.63,4.44,bank));
     a=mix(a,vec3(.76,.67,.47),.52*smoothstep(2.84,3.54,bank));
     a=mix(a,pool,smoothstep(3.52,3.76,bank));
   }
 }else{
   if(surface==2)a*=.12+texture(blocks,vec2(st.x,-st.y)*.86).r*1.55;
   else if(surface==3)a*=.65+.37*fract(st.y*47.)+.14*fract(st.x*37.);
   else a*=1.+fleck*.48;
   if(surface==6){
     float facet=clamp(dot(n,normalize(vec3(.39,.8,.29))),0.,1.);
     float glint=pow(.5+.5*sin(5.*pos.y+pos.x*3.+time*1.4),6.);
     a*=.68+.46*facet+.35*brush.b;
     a+=vec3(.39,.42,.49)*pow(facet,4.)*glint;
     intensity=.8;key=1.;
   }
   if(surface==7){
     vec3 stone=texture(ground,xz*.256+vec2(.13,.21)*pos.y).rgb;
     a*=.62+.58*stone.g+.34*stone.b;
     a*=.74+.26*smoothstep(-.05,.17,pos.y);
   }
   if(surface==4){a*=1.24+.095*sin(time*8.+pos.x*3.);key=1.;intensity=1.;}
   if(surface==5){intensity=.8;key=1.;}
   if(wall){
     // Keep the architecture whole. Recess just the depth under a nearby
     // actor, so that its true silhouette, not a circular hole, reveals it.
     // Reveal a selectable gate on the ground until a unit occupies it.
     for(int i=0;i<16;i++){
       if(i>=cuts)break;
       vec4 circle=cut[i];
       if(gl_FragCoord.z<circle.w){
         float mask=length((gl_FragCoord.xy-circle.xy)*vec2(1.,.87))/abs(circle.z);
         if(circle.z<0.)alpha=min(alpha,smoothstep(.65,1.,mask));
         else gl_FragDepth=max(gl_FragDepth,mix(circle.w+.001,gl_FragCoord.z,smoothstep(.87,1.,mask)));
       }
     }
     if(alpha<.03)discard;
   }
 }
 vec3 lit=a*(vec3(.56,.59,.69)+vec3(.74,.665,.517)*key*intensity);
 if(surface==0)lit*=.96+.04*cos(time*.36+xz.x*.4);
 float border=smoothstep(board.x>0.?3.45:5.82,board.x>0.?6.:8.,abs(pos.x));
 lit*=1.-.2*border;
 if(zone==1)lit*=vec3(.88,1.,.907);
 if(zone==3)lit*=vec3(1.,.88,.8);
 if(zone==4){
   float fire=pow(max(0.,sin(pos.x*1.04+pos.z*.92+time*.5+brush.r*.68)),5.);
   lit=lit*vec3(.81,.83,1.)+vec3(.141,.049,.008)*fire;
 }
 if(zone==7){
   float seam=abs(brush.b-.46+.028*sin(xz.x*3.+xz.y));
   float heat=(1.-smoothstep(.0,.018,seam))*smoothstep(2.3,4.,abs(pos.z))*(.8+.2*sin(time*2.+pos.x*3.));
   lit=lit*vec3(1.09,.86,.81)+vec3(.99,.23,.015)*heat;
 }
 if(zone==6)lit*=vec3(1.,.98,.91);
 float fog=smoothstep(board.x>0.?4.5:2.58,board.x>0.?8.4:6.4,-xz.y);
 lit=mix(lit,zone==7?vec3(.94,.28,.105):zone==4?vec3(.18,.29,.45):zone==6?vec3(.98,.77,.59):zone==3?vec3(.56,.28,.19):vec3(.54,.65,.76),fog*.41);
 frag=vec4(lit*alpha,alpha);
}`;
const depth=`#version 300 es
precision highp float;
out vec4 frag;void main(){frag=vec4(1.);}`;
function make(gl){
 const material=link41(gl,vs,fs),shadow=link41(gl,vs,depth),lines=grid41(gl);
 function batch(){
  const vao=gl.createVertexArray(),bo=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,bo);
  for(const [i,n,j] of [[0,3,0],[1,3,3],[2,1,6],[3,2,7]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,4*j);
  }
  return {set(data,dynamic=false){gl.bindBuffer(gl.ARRAY_BUFFER,bo);gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)},
   draw(start,end){gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,start,end-start)}};
 }
 // Submit all links before the CPU begins terrain generation and skinning.
 gl.flush();
 const stone=batch(),size=1536,texture=gl.createTexture(),fbo=gl.createFramebuffer(),T=gl.TEXTURE_2D;
 gl.bindTexture(T,texture);gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,size,size);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(T,k,v);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,T,texture,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const images=new Map();
 for(const key of ['arena39-ground','arena39-stone']){
  const item={tex:gl.createTexture()};images.set(key,item);
  if(ART[key])bitmap41(key).then(img=>{item.img=img});
 }
 function bind(key,i){
  gl.activeTexture(gl.TEXTURE0+i);
  const item=images.get(key);gl.bindTexture(T,item.tex);
  if(item.ready)return;
  const img=item.img;
  if(img){
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);item.ready=true;
   img.close?.();item.img=null;
  }else{
   if(item.placeholder)return;
   gl.texImage2D(T,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
   item.placeholder=true;
  }
  gl.generateMipmap(T);
 }
 const resolved=document.createElement('canvas');
 let cache,model;
 function prepare(b,l){
  const key=[l.upright,zone39(b),b.siteKind,b.blocks,b.field50?.kind,b.field50?.seed,l.hills?.key,b.siege?.breach,b.siege?.defender,b.siege?.walls,b.siege?.people,b.siege?.level].join(':');
  if(cache!==key){cache=key;model=quarry39(b,l);stone.set(model.data);model.data=null}
 }
 function draw(engine,u,l,b,poses,t,grid,legal){
  // All first-use model uploads and rig bindings are independent of program
  // reflection. Overlap them with the driver compile instead of serializing.
  prepare(b,l);
  for(const a of poses)engine.prepare(a.v.type);
  gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);
  const {land,scenery,count}=model;
  const {width,height}=u.c.canvas,screen=gl.canvas;
  // Full HUD backing or higher, plus the context’s multisample coverage.
  const aa=Math.max(1,Math.min(1.5*l.W/width,Math.sqrt(3200000/(width*height))));
  const w=Math.round(width*aa),h=Math.round(height*aa),ratio=w/l.W;
  if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
  // Keep the nearest silhouette on each side at gallery density too.
  const front=[];
  for(const a of poses)if(a.d>(front[a.v.side]?.d??0))front[a.v.side]=a;
  const actors=(sun)=>{
    const matrix=sun?sunVP:l.matrix;
    for(const a of poses){
      // Use the authored low half of the same 3D cloud for small, passive
      // stacks. No impostors, screen textures, resampling, or VBO reloads.
      const compact=poses.length>5&&front[a.v.side]!==a&&!a.acting&&!l.contacts?.has(a.v.cell)&&a.d*ratio<168;
      engine.draw(null,a.v.type,t+a.idx*.37,a.heading+l.angle,l.tilt,a.phase,false,a.walking,
       {scale:a.scale,size:l.focal*ratio,field:{actor:a,lens:l,matrix,sun,compact}});
    }
  };
  function use(o,vp){gl.useProgram(o.p);gl.uniformMatrix4fv(o.vp,false,vp);gl.uniform1f(o.time,t);gl.uniform3f(o.root,0,0,0);gl.uniform2f(o.facing,1,0)}
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);use(shadow.resolve(),sunVP);
  stone.draw(land,count);actors(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const o=material.resolve();use(o,l.matrix);
  bind('arena39-ground',0);bind('arena39-stone',1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(T,texture);
  gl.uniform1i(o.ground,0);gl.uniform1i(o.blocks,1);gl.uniform1i(o.shade,2);
  const pal=palette39(b);
  [o.lo,o.hi,o.earth].forEach((loc,j)=>gl.uniform3fv(loc,rgb39(pal[j])));
  gl.uniform1i(o.zone,['grass','forest','swamp','ash','cave','snow','desert','ember'].indexOf(zone39(b)));
  gl.uniform3f(o.board,+l.upright,+(wallColumn(b)>=0),wallColumn(b)-5);
  const terrain=b.siege||b.field50?.kind==='siege'?null:b.field50;
  gl.uniform2f(o.landscape,((terrain?.seed??0)%65536)/65536,+(terrain?.kind==='shore'));
  gl.uniform1i(o.wall,0);stone.draw(0,scenery);
  const blit=()=>{u.c.save();u.c.resetTransform();u.c.drawImage(screen,0,0,width,height);u.c.restore()};
  lines.draw(grid,l);gl.useProgram(o.p);
  if(l.casting){blit();gl.clear(gl.COLOR_BUFFER_BIT)}
  else{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const cut=[];
  function aperture(x,z,y,d){
    const [u,v,scale]=l.project(x,z,y),m=l.matrix;
    const depth=m[3]*x+m[7]*y+m[11]*z+m[15];
    cut.push(u*ratio,h-v*h/l.H,d*scale*ratio,1.04-2/(depth+.27));
  }
  for(const a of poses)aperture(a.x,a.z,a.root??(a.lift+.32),.56);
  if(wallColumn(b)>=0){
    const gate=33+wallColumn(b);
    if(legal.has(gate))aperture(...l.cell(gate),0,-.41);
  }
  gl.uniform1i(o.cuts,Math.min(16,cut.length/4));if(cut.length)gl.uniform4fv(o.cut,cut.slice(0,64));
  gl.uniform1i(o.wall,1);stone.draw(scenery,count);gl.uniform1i(o.wall,0);
  actors(false);gl.disable(gl.BLEND);
  if(!l.casting||w===width){
   blit();if(l.casting)warm37()?.capture(screen);return screen;
  }
  // FX samples one alpha value per HUD backing pixel, including fractional DPR.
  if(resolved.width!==width||resolved.height!==height){resolved.width=width;resolved.height=height}
  const m=resolved.getContext('2d');m.clearRect(0,0,width,height);m.drawImage(screen,0,0,width,height);
  u.c.save();u.c.resetTransform();u.c.drawImage(resolved,0,0);u.c.restore();
  warm37()?.capture(resolved);return resolved;
 }
 return {draw,prepare,material,shadow,bind,lines};
}
const cache=new WeakMap();
function renderer(engine){
 if(!cache.has(engine))cache.set(engine,make(engine.gl));
 return cache.get(engine);
}
export function primeField41(){
 const engine=field39();
 if(!engine)return null;
 const field=renderer(engine);
 return {engine,field,programs:[engine.shader,field.material,field.shadow,field.lines.shader]};
}
export function fieldPass39(u,l,b,poses,t,grid,legal){
 const {W,H,c}=u,sky=palette39(b)[5],img=image(sky),engine=field39();
 u.rect(0,0,W,H,'#19212d');
 if(img){
  const shift=Math.sin(l.angle)*.12, y=l.project(0,l.upright?-6.65:-4.7)[1];
  horizon60(u,img,W,Math.max(124,y+H*.08),img.width*(.055+shift),img.width*.89,
    img.height*(sky==='highSky'?1:.39),zone39(b)==='ember'?'#a82a0b72':sky==='highSky'?'#fda55172':null);
 }
 if(sky==='highSky')u.rect(0,0,W,H,'#fda55172');
 if(zone39(b)==='ember')u.rect(0,0,W,H,'#a82a0b72');
 if(!engine){grid();return null}
 return renderer(engine).draw(engine,u,l,b,poses,t,grid,legal);
}
