// Coordinates in the cropped town40Towers plates: centre of the glowing lip,
// height from the top and inner half-width. The threshold is *not* this pivot.
import {imageRect,townArt} from './town35layout.mjs';
const iron=[[80,55,47],[61,48,30],[91,47,28],[118,53,31],[101,47,28]];
const bowls={
  vale:[[78,62,47],[55,44,28],[80,51,36],[128,57,38],[102,48,35]],
  elf:[[89,64,49],[57,49,34],[74,51,37],[124,57,37],[109,48,40]],
  iron,ember:iron,
};
export function socket43(box,race,level){
  if(!box||!(level>0)||!bowls[race])return;
  const i=Math.min(5,level)-1,frame=townArt[race].flame[i];
  const [u,v,r]=bowls[race][i],[l,top,w,h]=imageRect(box,frame);
  // On the highest eastern cliff, keep the cinders below the top of the sky.
  const y=top+h*v/frame[3];
  return {x:l+w*u/frame[2],y,radius:w*r/frame[2],height:Math.min(h*v/frame[3],y/2.2)};
}

const vertex=`#version 300 es
out vec2 p;
void main(){
  vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
  p=uv*vec2(3.6,2.4)-vec2(1.8,.24);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 p;
out vec4 color;
uniform float seconds;
uniform float wind;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float field(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y)-.5;
}
void main(){
  float t=seconds, h=max(0.,p.y);
  // Upward advection with a slower cross-wind. Curl tapers to zero at the lip.
  float sway=.14*sin(2.5*t-3.*h)+.095*sin(4.4*t-6.*h)+.09*wind;
  float x=p.x-h*sway;
  vec2 q=vec2(3.2*x,2.6*h-t*3.1);
  float curl=field(q*.78);
  q.x+=curl*1.12;
  float fold=field(q*vec2(2.35,1.3)+vec2(8.,-.65*t));
  float fine=field(q*vec2(5.,3.2)+fold*1.65);
  float tongue=abs(x+(.28*curl+.12*fold)*h);
  float heat=1.13-.72*h-.83*pow(tongue,1.38)
    +(.65*curl+.62*fold+.32*fine)*(.52+.53*h);
  heat+=.085*sin(t*4.8-3.*h)+.045*sin(t*8.6+1.);
  float aa=clamp(.65*fwidth(heat),.025,.12);
  float rim=smoothstep(-.032,.012,p.y+.055*p.x*p.x);
  float edge=(1.-smoothstep(.88,1.07,abs(p.x)-.24*h))*(1.-smoothstep(1.73,2.,h));
  float a=smoothstep(-.1-aa,.18+aa,heat)*rim*edge;
  vec3 rgb=mix(vec3(.82,.105,.012),vec3(1.,.46,.025),smoothstep(.0,.32,heat));
  rgb=mix(rgb,vec3(1.,.88,.18),smoothstep(.24,.62,heat));
  rgb=mix(rgb,vec3(1.,.998,.84),smoothstep(.49,1.02,heat));
  // Individual soft cinders, fading before the tile boundary.
  float spark=0.;
  for(int j=0;j<7;j++){
    float i=float(j), age=fract(t*(.62+.043*i)+.378*i);
    vec2 d=p-vec2(.82*sin(5.1*i)+.21*sin(age*7.+i)+.25*wind*age,.29+age*1.78);
    d.x+=.23*d.y;
    spark+=sin(age*3.141593)*(1.-smoothstep(.004,.032,length(d*vec2(1.,.48))));
  }
  spark=clamp(spark,0.,1.)*(1.-a);
  color=vec4(rgb*a+vec3(1.,.68,.17)*spark,a+spark);
}`;

// One premultiplied offscreen pass per visible brazier. No readback, image
// transfers through JS or second animation clock. Keep the painted coals and
// their reflected light if WebGL is unavailable or being restored.
let tile,gl,program,clock,windScale;
function compile(kind,source){
  const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);
  gl.attachShader(program,s);gl.deleteShader(s);
}
function prepare(){
  program=gl.createProgram();
  compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    if(!gl.isContextLost())console.warn('Liekkitorni:',gl.getProgramInfoLog(program));
    gl.deleteProgram(program);program=null;return;
  }
  gl.useProgram(program);
  clock=gl.getUniformLocation(program,'seconds');windScale=gl.getUniformLocation(program,'wind');
}
function init(){
  tile=document.createElement('canvas');tile.width=256;tile.height=320;
  gl=tile.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});
  if(!gl)return;
  tile.addEventListener('webglcontextlost',e=>{e.preventDefault();program=null});
  tile.addEventListener('webglcontextrestored',prepare);
  prepare();
}
export function flame43(c,{x,y,radius:r,height:h},t,wind=1){
  const w=r*3.6,b=h*2.4;
  if(!(b>0&&w>0)||x+w*.5<0||x-w*.5>c.canvas.width||y+h*.24<0||y-2.16*h>c.canvas.height)return;
  if(!tile)init();
  if(!program)return;
  if(w>tile.width||b>tile.height){
    tile.width=Math.max(tile.width,Math.ceil(w));tile.height=Math.max(tile.height,Math.ceil(b));
  }
  gl.viewport(0,0,tile.width,tile.height);
  gl.uniform1f(clock,t);gl.uniform1f(windScale,Math.min(1,Math.max(-1,wind)));
  gl.drawArrays(gl.TRIANGLES,0,3);
  c.drawImage(tile,x-w*.5,y-2.16*h,w,b);
}
