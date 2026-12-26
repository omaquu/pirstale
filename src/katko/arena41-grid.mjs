// Draw projected hexes in the terrain buffer, before depth-tested actors.
// A single stream preserves Canvas fill/stroke order and CSS-pixel miters;
// no gl.LINES width dependency and no upload of a full-resolution grid.
import {link41} from './arena41-gl.mjs';
const colors=new Map();
function rgba(hex){
 if(!colors.has(hex))colors.set(hex,[1,3,5,7].map(i=>i<hex.length?parseInt(hex.slice(i,i+2),16)/255:1));
 return colors.get(hex);
}
export function grid41(gl){
 const shader=link41(gl,`#version 300 es
 layout(location=0) in vec2 point;
 layout(location=1) in vec4 paint;
 uniform vec2 pixel;out vec4 ink;
 void main(){gl_Position=vec4(point*pixel+vec2(-1.,1.),0.,1.);ink=paint;}`,
 `#version 300 es
 precision highp float;in vec4 ink;out vec4 frag;
 void main(){frag=ink;}`);
 const vao=gl.createVertexArray(),bo=gl.createBuffer();
 // Up to two fill fans of 4 triangles and 6 edge quads per cell.
 const data=new Float32Array(77*20*3*6),ring=new Float32Array(24);
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,bo);
 gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 for(let k=0;k<2;k++){
  gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,k?4:2,gl.FLOAT,false,24,k?8:0);
 }
 let n=0;
 function vertex(x,y,c){
  data[n++]=x;data[n++]=y;data[n++]=c[0];data[n++]=c[1];data[n++]=c[2];data[n++]=c[3];
 }
 function fill(poly,color){
  const c=rgba(color);
  for(let i=1;i<5;i++){
   vertex(poly[0][0],poly[0][1],c);vertex(poly[i][0],poly[i][1],c);vertex(poly[i+1][0],poly[i+1][1],c);
  }
 }
 function hex(poly,bg,over,edge,width){
  fill(poly,bg);if(over)fill(poly,'#ffde9e45');
  const c=rgba(edge);
  for(let i=0;i<6;i++){
   const [x,y]=poly[i],[px,py]=poly[(i+5)%6],[qx,qy]=poly[(i+1)%6];
   const a=1/Math.hypot(x-px,y-py),b=1/Math.hypot(qx-x,qy-y);
   const ax=(y-py)*a,ay=(px-x)*a,bx=(qy-y)*b,by=(x-qx)*b;
   const k=width*.5/(1+ax*bx+ay*by),dx=(ax+bx)*k,dy=(ay+by)*k;
   ring[4*i]=x+dx;ring[4*i+1]=y+dy;ring[4*i+2]=x-dx;ring[4*i+3]=y-dy;
  }
  for(let p=0;p<24;p+=4){
   const q=(p+4)%24;
   vertex(ring[p],ring[p+1],c);vertex(ring[q],ring[q+1],c);vertex(ring[p+2],ring[p+3],c);
   vertex(ring[p+2],ring[p+3],c);vertex(ring[q],ring[q+1],c);vertex(ring[q+2],ring[q+3],c);
  }
 }
 function draw(grid,l){
  n=0;grid(hex);
  const o=shader.resolve();gl.useProgram(o.p);gl.uniform2f(o.pixel,2/l.W,-2/l.H);
  gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,bo);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);gl.drawArrays(gl.TRIANGLES,0,n/6);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 }
 return {shader,draw};
}
