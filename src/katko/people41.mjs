// Local Modly GS41 material. One indexed stream for the whole town: shadow
// proxies first, then back-to-front translucent ellipsoids. No animation loop.
const BATCH = 32, ROWS = 6, BINS = 16384, PITCH = .365, COS = Math.sqrt(1-PITCH*PITCH);
const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in uint ref;
uniform highp sampler2D cloud;
uniform vec4 rig[${BATCH*ROWS}];
uniform vec2 viewport;
out vec3 conic;
out vec4 color;
const float pitch=${PITCH}, cp=${COS};
void main(){
  int person = int((ref>>16u)&255u)*${ROWS};
  bool shade=(ref&0x1000000u)!=0u, tool=(ref&0x2000000u)!=0u;
  ivec2 uv=ivec2(int(ref&255u)*4,int((ref>>8u)&255u));
  vec4 a=texelFetch(cloud,uv,0),b=texelFetch(cloud,uv+ivec2(1,0),0),d=texelFetch(cloud,uv+ivec2(2,0),0);
  color=texelFetch(cloud,uv+ivec2(3,0),0);
  vec4 root=rig[person], pose=rig[person+1], step1=rig[person+2], step2=rig[person+3],
       pick=rig[person+4], gesture=rig[person+5];
  vec3 p=a.xyz;
  // L columns of the lower triangular factor of the original 3D covariance.
  mat3 axes=mat3(b.x,b.y,d.x, 0.,b.z,d.y, 0.,0.,d.z);
  float rot;
  if(tool){
    p.xy=mat2(pick.z,pick.w,-pick.w,pick.z)*p.xy+pick.xy;
    p.z+=gesture.w;
    axes=mat3(pick.z,pick.w,0.,-pick.w,pick.z,0.,0.,0.,1.)*axes;
    rot=0.;
  }else{
    vec4 leg=a.w<0.?step1:step2;
    float k=abs(a.w), ankle=b.w;
    p.xy+=k*mix(leg.zw,leg.xy,ankle);
    p.y+=pose.z*(1.-k*ankle);
    p.z+=gesture.x*(1.-k);
    p.x+=gesture.y*d.w;
    // Rotate shin footprints with the swing and blend at knee and ankle.
    rot=k*(leg.x-leg.z)*4.7*(1.-smoothstep(.72,1.,ankle));
    float lean=pose.w*smoothstep(.34,.55,p.y);
    vec2 h=p.xy-vec2(0.,.43);
    p.xy+=mat2(cos(lean)-1.,-sin(lean),sin(lean),cos(lean)-1.)*h;
    rot-=lean;
    if(gesture.z>.5) color.rgb*=vec3(.84,.9,1.04);
  }
  float cr=cos(rot),sr=sin(rot);
  axes=mat3(cr,sr,0.,-sr,cr,0.,0.,0.,1.)*axes;
  mat3 yaw=mat3(pose.x,0.,pose.y,0.,1.,0.,-pose.y,0.,pose.x);
  p=yaw*p; axes=yaw*axes;
  if(shade){
    mat3 ground=mat3(1.,0.,0.,.41,0.,-.47,0.,0.,1.);
    p=ground*p; axes=ground*axes;
    color.rgb=vec3(.070,.040,.085);
  }
  // Perspective projection from oblique camera at the actor's surveyed depth.
  // Project the whole ellipsoid with the Jacobian of the perspective divide.
  vec3 right=vec3(1.,0.,0.),down=vec3(0.,-cp,pitch),eye=vec3(0.,pitch,cp);
  float inv=1./(1.-root.w*dot(eye,p));
  vec2 q=vec2(p.x,dot(down,p))*inv;
  vec2 screen=root.xy+q*root.z;
  vec3 u=(right+q.x*root.w*eye)*axes*(root.z*inv);
  vec3 v=(down+q.y*root.w*eye)*axes*(root.z*inv);
  float xx=dot(u,u),xy=dot(u,v),yy=dot(v,v);
  float variance=shade ? .25+.00064*root.z*root.z : .137;
  float raw=max(0.,xx*yy-xy*xy);
  xx+=variance; yy+=variance;
  float det=xx*yy-xy*xy;
  color.a*=sqrt(max(raw/det,shade?.21:.045));
  gl_PointSize=max(2.,ceil(5.65*sqrt(max(xx,yy))));
  conic=vec3(yy,-2.*xy,xx)*(gl_PointSize*gl_PointSize/det);
  gl_Position=vec4((screen/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 conic;
in vec4 color;
out vec4 pixel;
void main(){
  vec2 q=gl_PointCoord-.5;
  float r=dot(conic,vec3(q.x*q.x,q.x*q.y,q.y*q.y));
  float alpha=color.a*exp(-.5*r);
  if(alpha<.004)discard;
  pixel=vec4(color.rgb*alpha,alpha);
}`;

function material() {
  const raw=atob(ART['people41.low']);
  if(raw.slice(0,4)!=='GS41')throw Error('Missing GS41 material');
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)), view=new DataView(bytes.buffer);
  const count=(bytes.length-32)/20, models=[];
  let start=0;
  for(let i=0;i<3;i++) {
    const n=view.getUint32(4+i*8,true), shadow=view.getUint32(8+i*8,true);
    models.push({start,n,shadow});start+=n+shadow;
  }
  if(start!==count || count>65000)throw Error('Incomplete GS41');
  const tex=new Float32Array(4096*Math.ceil((count+128)/256));
  for(let j=0;j<count;j++) {
    const k=j*16,r=32+j*20;
    for(let i=0;i<3;i++) {
      tex[k+i]=view.getInt16(r+i*2,true)/16384;
      tex[k+4+i]=view.getInt8(r+6+i)/4096;
      tex[k+8+i]=view.getInt8(r+9+i)/4096;
      tex[k+12+i]=bytes[r+12+i]/255;
    }
    tex[k+3]=view.getInt8(r+16)/127;
    tex[k+7]=bytes[r+17]/255;
    tex[k+11]=bytes[r+19]/255;
    tex[k+15]=bytes[r+15]/255;
  }
  // Tapered forged head, metal socket, oak shaft and leather wrap. These are
  // 3D Gaussians in grip space, sorted into the same stream as the hands.
  let end=count;
  function bead(x,y,w,h,r,g,b){
    tex.set([x,y,0,0,w,0,h,0,0,0,h,0,r,g,b,.98],16*end++);
  }
  for(let i=-9;i<=34;i++) {
    const leather=i<5;
    bead(i*.013,0,.012,.012,...(leather?[.28,.14,.08]:[.67,.41,.19]));
  }
  for(let j=-15;j<=15;j++) {
    const u=j/15;
    bead(.436-.061*u*u,.012*j,.021-.015*Math.abs(u),.012,.26,.30,.34);
    bead(.447-.061*u*u,.012*j,.010-.006*Math.abs(u),.011,.86,.89,.87);
  }
  return {tex,models,count,end};
}

function boot(out,i,t,weight) {
  t-=Math.floor(t);
  const v=Math.max(0,(t-.56)/.44), lift=Math.sin(Math.PI*v)**2;
  // Constant support velocity, Hermite return with matching touchdown speed.
  const x=.64*(.28-t+v*v*(3-2*v))*weight;
  out[i]=x;out[i+1]=.067*lift*weight;
  out[i+2]=.44*x+(.019+.048*lift)*weight;out[i+3]=.04*lift*weight;
}
const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
function pose(row,k,a,focal) {
  const p=a.phase-Math.floor(a.phase), theta=p*2*Math.PI;
  const gait=a.movement??+(a.action==='walk'||a.action==='haul');
  const strike=a.action==='strike';
  // Slow lift, accelerating downswing, brief contact and weighted recovery.
  const blow=strike?(p<.27 ? 1-ease((p+.44)/.68) : ease((p-.27)/.22)-ease((p-.56)/.68)):0;
  const lean=strike?.07+.69*blow:a.carry?.15+.40*(1-a.lift)+.32*a.tip:a.action==='haul'?.19:.038*gait;
  const bob=.011*Math.cos(2*theta-.45)*gait+.003*(a.breath||0)-.025*blow;
  const sway=.013*Math.sin(theta)*gait;
  row.set([a.x,a.y,a.h,Math.min(.11,a.h/focal),Math.cos(a.angle),Math.sin(a.angle),bob,lean],k);
  boot(row,k+8,p,gait);boot(row,k+12,p+.5,gait);
  // Brace front and rear feet under a stationary load, including the strike.
  const brace=(1-gait)*(a.worker?.115:.055);
  row[k+8]-=brace;row[k+10]-=brace*.46;
  row[k+12]+=brace;row[k+14]+=brace*.46;
  if(a.pivot)row[k+9]=.036*a.pivot;
  const swing=strike?1.43-2.29*blow:.85+.12*Math.sin(theta)*gait;
  const reach=strike?.09*blow:.024*Math.cos(theta)*gait;
  const x=.094+reach,y=.258+bob;
  row.set([x*Math.cos(lean)+y*Math.sin(lean),.43+y*Math.cos(lean)-x*Math.sin(lean),
    Math.cos(swing),Math.sin(swing),sway,reach,+!!a.worker,.17+sway],k+16);
}

function setup(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);

    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)+gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join('\n'));
  gl.useProgram(program);
  const rig=gl.getUniformLocation(program,'rig[0]'), viewport=gl.getUniformLocation(program,'viewport');
  const {tex,models,count,end}=material();
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,tex.length/4096,0,gl.RGBA,gl.FLOAT,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.enableVertexAttribArray(0);
  gl.vertexAttribIPointer(0,1,gl.UNSIGNED_INT,4,0);
  const capacity=BATCH*(Math.max(...models.map(m=>m.n+m.shadow))+end-count);
  const row=new Float32Array(ROWS*4*BATCH), bins=new Int32Array(BINS), next=new Int32Array(capacity),
    keys=new Uint32Array(capacity), order=new Uint32Array(capacity);
  // Stable depth bins span all actors together. Sorting only the roots makes
  // whole silhouettes swap abruptly as soon as two heels cross in screen Y.
  function batch(crew,first,last,height){
    bins.fill(-1);
    let used=0, len=0;
    const units=BINS/(height*3.1+200);
    for(let i=first;i<last;i++){
      const a=crew[i],person=i-first,k=person*24, base=person<<16;
      pose(row,k,a,height*1.35);
      const m=models[a.type];
      for(let j=m.start+m.n;j<m.start+m.n+m.shadow;j++)order[len++]=base|j|0x1000000;
      const z=units*a.h,dx=z*COS*row[k+5],dy=z*PITCH,dz=z*COS*row[k+4];
      const zero=(100+a.y*COS/PITCH)*units, lean=row[k+7];
      for(let j=m.start;j<m.start+m.n;j++){
        const r=j*16, leg=tex[r+3],ankle=tex[r+7],y=tex[r+1];
        let x=tex[r]+Math.max(0,y-.43)*lean;
        let depth=zero+y*dy+tex[r+2]*dz;
        if(leg!==0){
          const slot=k+(leg<0?8:12);
          x+=Math.abs(leg)*(row[slot+2]+ankle*(row[slot]-row[slot+2]));
          depth+=Math.abs(leg)*row[slot+1]*dy;
        }
        const bin=Math.max(0,Math.min(BINS-1,(depth+x*dx)|0));
        keys[used]=base|j;next[used]=bins[bin];bins[bin]=used++;
      }
      if(a.worker&&a.tool!==false){
        for(let j=count;j<end;j++){
          const u=tex[16*j],v=tex[16*j+1];
          const x=row[k+16]+u*row[k+18]-v*row[k+19],y=row[k+17]+u*row[k+19]+v*row[k+18];
          const bin=Math.max(0,Math.min(BINS-1,(zero+x*dx+y*dy+row[k+23]*dz)|0));
          keys[used]=base|j|0x2000000;next[used]=bins[bin];bins[bin]=used++;
        }
      }
    }
    for(let b=0;b<BINS;b++)for(let j=bins[b];j>=0;j=next[j])order[len++]=keys[j];
    gl.uniform4fv(rig,row,0,(last-first)*24);
    gl.bufferData(gl.ARRAY_BUFFER,order,gl.STREAM_DRAW,0,len);
    gl.drawArrays(gl.POINTS,0,len);
  }
  return (ctx,crew)=>{
    if(gl.isContextLost())return;
    const {width,height}=ctx.canvas;
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    gl.viewport(0,0,width,height);gl.uniform2f(viewport,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for(let i=0;i<crew.length;i+=BATCH)batch(crew,i,Math.min(i+BATCH,crew.length),height);
    ctx.save();ctx.resetTransform();ctx.drawImage(canvas,0,0);ctx.restore();
  };
}
let render;
// Optionally call once before painting the town's large image layers: on cold
// Chrome, getContext can otherwise wait for all queued town raster uploads.
export function warmPeople41(width=300,height=150){
  if(typeof document==='undefined'||typeof ART==='undefined'||!ART['people41.low'])return;
  if(render===undefined){
    const canvas=Object.assign(document.createElement('canvas'),{width,height});
    canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{render=setup(canvas)});
    render=setup(canvas);
  }
}
// A hooped ore hod is composited at the same articulated grip as the pick.
// Hold it in front of the chest, raise the far handle, then roll the heap
// over the actual lip in screen coordinates (including wide screens and pan).
function carryHod(c,a){
  const {h,angle,tip,lift,heap}=a,dir=Math.cos(angle);
  const bob=.011*Math.cos(a.phase*4*Math.PI-.45)*a.movement;
  const gripX=a.x+h*.29*dir,gripY=a.y-h*(.23+.32*lift+bob-.08*Math.sin(angle));
  const f=tip*tip, x=gripX+(a.loadX-gripX)*f, y=gripY+(a.loadY-gripY)*f-h*.23*Math.sin(tip*Math.PI);
  c.save();c.translate(x,y);c.scale(h/36,h/36);c.rotate(dir*tip*1.14);
  c.fillStyle='#241718';c.beginPath();c.moveTo(-9,-2);c.lineTo(9,-2);c.lineTo(6,7);c.lineTo(-6,7);c.fill();
  const oak=c.createLinearGradient(-8,0,8,0);
  oak.addColorStop(0,'#5d3522');oak.addColorStop(.31,'#c38a46');oak.addColorStop(.81,'#7c4426');oak.addColorStop(1,'#3b2220');
  c.fillStyle=oak;c.fillRect(-6,-1,12,7);
  c.fillStyle='#372022';for(const u of [-3,1,4])c.fillRect(u,0,.7,6);
  c.drawImage(heap,-8,-11,16,11);
  for(const [v,w] of [[-1,18],[4,14]]){
    c.fillStyle='#251e1d';c.fillRect(-w/2,v,w,2.4);
    c.fillStyle='#dab675';c.fillRect(-w/2,v,w,.85);
  }
  c.fillStyle='#deb77b';c.fillRect(-dir*6-1.6,1,3.2,2.8);
  c.restore();
}
export function drawPeople41(ctx,crew){
  if(!crew.length)return;
  if(render===undefined)warmPeople41(ctx.canvas.width,ctx.canvas.height);
  if(!render)return;
  render(ctx,crew);
  ctx.save();ctx.resetTransform();
  for(const a of crew)if(a.carry&&a.heap)carryHod(ctx,a);
  ctx.restore();
}
