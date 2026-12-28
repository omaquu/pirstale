import * as T from 'three';
import {noise} from './land.mjs';
import {surveyWindow,clipSurvey} from './map40-survey.mjs';
import {known} from './vision.mjs';
import {altitude,districts,chartScene,partiesInView,span} from './province.mjs';
import {ground} from './map35-ground.mjs';
import {meadow} from './meadow32.mjs';
import {mapLight} from './wet37-light.mjs';
import {workItems44} from './village44.mjs';
import {works44} from './map39-sites.mjs';
import {propPass} from './wet37-props.mjs';
import {climate} from './traces.mjs';
import {mount63} from './mount63.mjs';

// A repeating hand-tinted cloud field under the translucent edge of the chart.
export function fog(){
 const c=document.createElement('canvas');c.width=c.height=384;const ctx=c.getContext('2d'),im=ctx.createImageData(384,384);
 for(let j=0;j<384;j++)for(let i=0;i<384;i++){
  const x=i/384,y=j/384;let a=0;
  for(let n=4;n<=128;n*=2){
   const u=x*n,v=y*n,f=(a,b)=>noise(a,b,95+n);
   a+=((1-y)*((1-x)*f(u,v)+x*f(u-n,v))+y*((1-x)*f(u,v-n)+x*f(u-n,v-n)))/Math.sqrt(n);
  }
  const l=Math.max(0,.35+a*.72),o=(i+j*384)*4;
  im.data[o]=9+l*54;im.data[o+1]=20+l*66;im.data[o+2]=29+l*67;im.data[o+3]=255;
 }ctx.putImageData(im,0,0);return c;
}
export function landscape(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,120),ray=new T.Raycaster();
 const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(0xcce3ff,0xb59683,1.5);
 const time={value:0},wet={value:0},origin={value:new T.Vector2()},light=mapLight(sun,sky);
 const chart=new T.DataTexture(new Uint8Array(4096),64,64,T.RedFormat);
 chart.magFilter=chart.minFilter=T.LinearFilter;
 const surface=ground(origin,{value:chart},time,wet,light.uniforms),cache=districts();
 const renderProps=propPass(renderer,cam,light.uniforms,time,wet);
 const floors=new T.Group();scene.add(sun,sky,floors);
 let grass,key,local,puddles,sightKey,ox,oy,projectionKey,projection;
 // A tile step can change live sightings without changing the persistent
 // chart. Keep the terrain, fields and grass resident in that case.
 const data=chart.image.data, survey=surveyWindow(data), roadCache={};
 function revealed(a,b){
  const i=Math.floor(a),j=Math.floor(b),k=i+32+64*(j+32),u=a-i,v=b-j;
  if(i< -32||i>=31||j< -32||j>=31)return false;
  return (data[k]*(1-u)+data[k+1]*u)*(1-v)+(data[k+64]*(1-u)+data[k+65]*u)*v>255*.94;
 }
 const meadows=[],stems=[];
 let grassView,clearMeadow;
 function updateGrass(view,yaw,pitch,rw,rh,shift){
  // Keep a two-unit pan reserve and a quarter unit for blade height,
  // wind and the rider's push. Only the meadow stream is clipped: the
  // chart, terrain, ray targets and projected props stay resident.
  const {x,y}=view,old=grassView;
  if(old&&old.yaw===yaw&&old.pitch===pitch&&old.rw===rw&&old.rh===rh&&old.shift===shift&&
     (x-old.x)**2+(y-old.y)**2<=4)return;
  grassView={x,y,yaw,pitch,rw,rh,shift};stems.length=0;
  const cx=Math.cos(yaw),sx=Math.sin(yaw),cy=Math.cos(pitch),sy=Math.sin(pitch);
  for(const meadow of meadows)for(const p of meadow){
   const dx=p[0]-x,dz=p[2]-y;
   if(Math.abs(dx*cx-dz*sx)>rw+2.25||Math.abs((p[1]-.35)*cy-(dx*sx+dz*cx)*sy-shift)>rh+2.25)continue;
   if(clearMeadow(p[0],p[2]))stems.push(p);
  }
  if(!stems.length){if(grass)grass.visible=false;return}
  // Retain the material (and the driver's compiled program) even on growth.
  if(!grass||stems.length>grass.instanceMatrix.count){
   const cap=T.MathUtils.ceilPowerOfTwo(Math.max(4096,stems.length));
   const model=grass||meadow([[0,0,0,0]],time);
   if(grass)scene.remove(grass);
   grass=new T.InstancedMesh(model.geometry,model.material,cap);
   model.dispose();scene.add(grass);
  }
  grass.visible=true;grass.count=stems.length;
  const color=new T.Color(),m=grass.instanceMatrix.array;
  for(let i=0;i<stems.length;i++){
   const [x,h,y,v]=stems[i],s=.41+v*.78,a=Math.cos(v*6.28)*s,b=Math.sin(v*6.28)*s,k=i*16;
   m[k]=m[k+10]=a;m[k+2]=-b;m[k+8]=b;m[k+5]=s;
   m[k+12]=x-ox;m[k+13]=h-.009;m[k+14]=y-oy;
   grass.setColorAt(i,color.setHex(v>.993?0xb5a6bf:v>.89?0xacaf60:v<.33?0x52713f:0x829c49));
  }
  for(const attr of [grass.instanceMatrix,grass.instanceColor]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,stems.length*attr.itemSize);attr.needsUpdate=true;
  }
  // The resident meadow spans the camera; don't recompute thousands of
  // instance bounds on every new strip of revealed ground.
  grass.frustumCulled=false;
 }
 function refresh(g,x,y,r){
  origin.value.set(x%4096,y%4096);
  chart.needsUpdate=true;
  const {points,roads,invaders}=chartScene(g,x,y,r+5,roadCache),flora=[];
  puddles=surface.userData.paintFields(g,x,y,roads,data);
  const roadCells=new Set();for(const line of roads)for(const [a,b] of line){
   const i=Math.round((a-x)*5),j=Math.round((b-y)*5);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)roadCells.add(i+dx+512*(j+dy));
  }
  const clear=(a,b)=>revealed(a-x,b-y)&&!roadCells.has(Math.round((a-x)*5)+512*Math.round((b-y)*5));
  floors.clear();meadows.length=0;grassView=null;clearMeadow=clear;
  for(const tile of cache.window(g,x,y,r,'high',data)){
   clipSurvey(tile,data,tile.x-x,tile.y-y,span);
   const mesh=tile.mesh??=new T.Mesh(tile.geometry,surface);mesh.position.set(tile.x-x,0,tile.y-y);floors.add(mesh);
   // In 0.37 the province has already reserved the gate and lanes. Dropping
   // a tree here would leave an invisible obstacle in the route solver.
   for(const q of tile.flora){
    if(g.nav37){if(revealed(q.x-x,q.y-y))flora.push(q);continue}
    if(clear(q.x,q.y)&&!points.some(a=>(q.x-a.x)**2+(q.y-a.y)**2<(a.kind==='castle'?2.9:a.kind==='fort'?1.85:.68)))flora.push(q);
   }
   meadows.push(tile.meadow);
  }
  local={points,roads,invaders,flora};
 }
 function draw(c,g,walk,view,opts,w,h,zoom,t,weather,rx,ry){
  const {yaw,pitch}=opts,rw=w/zoom/2,rh=h/zoom/2;
  // Reserve the entire normal zoom range. Rebase by whole districts only
  // when the outer margin is consumed, not on both sides of every seam.
  const r=29,margin=Math.max(3,Math.min(9,r-3-Math.hypot(rw,rh/Math.sin(pitch))));
  if(ox==null||Math.abs(view.x-ox)>margin)ox=Math.round(view.x/span)*span;
  if(oy==null||Math.abs(view.y-oy)>margin)oy=Math.round(view.y/span)*span;
  const x=ox,y=oy;
  const k=[x,y,g.seed,g.day,g.devWeather,g.nav37,!!g.campaign,g.people,g.treasures,g.mines,g.cleared,JSON.stringify(g.owners)].join(':');
  const mobile=[g.at,g.leader,JSON.stringify(g.wings),JSON.stringify(g.invaders)].join(':');
  if(survey(g,x,y)||k!==key){refresh(g,x,y,r);key=k}
  else if(mobile!==sightKey)local.invaders=partiesInView(g,x,y,r+5);
  sightKey=mobile;
  const cameraKey=[view.x,view.y,yaw,pitch,w,h,zoom,opts.headroom,g.level?.castle,g.walls,JSON.stringify(g.strongholds43)].join(':');
  // Leave headroom for the upper HUD. Project and ray-pick in the same frustum.
  const shift=opts.headroom?Math.min(.24*rh,96/zoom):0;
  if(cameraKey!==projectionKey||projection?.points!==local.points){
   projectionKey=cameraKey;projection={points:local.points};
   const sx=view.x-x,sz=view.y-y;
   Object.assign(cam,{left:-rw,right:rw,top:rh+shift,bottom:-rh+shift});cam.updateProjectionMatrix();
   cam.position.set(sx+48*Math.sin(yaw)*Math.cos(pitch),.35+48*Math.sin(pitch),sz+48*Math.cos(yaw)*Math.cos(pitch));cam.lookAt(sx,.35,sz);
   updateGrass(view,yaw,pitch,rw,rh,shift);
  }
  weather=opts.liveWeather??weather;
  const grounded=walk && mount63(g).dragon ? null : walk;
  const state=climate(t,weather,grounded,rx,ry,g.seed,x,y,g.devWeather);
  surface.userData.prints.value=state.prints;
  surface.userData.step.value=grounded?.phase??-1;
  time.value=t;wet.value=weather==='rain'?1:weather==='sleet'?.72:0;
  const day=light.update(opts,wet.value);
  surface.wireframe=!!opts.wire;
  const cv=renderer.domElement;if(cv.width!==c.canvas.width||cv.height!==c.canvas.height)renderer.setSize(c.canvas.width,c.canvas.height,false);
  // Keep the MSAA color buffer through the sprite pass; resolve/copy once.
  // Grid and standalone soil probes still need the intermediate composite.
  const joined=!!opts.headroom&&!opts.grid;
  renderer.render(scene,cam);if(!joined)c.drawImage(cv,0,0,w,h);
  const v=new T.Vector3(),project=(a,b,H=altitude(a,b,g.seed))=>{v.set(a-x,H,b-y).project(cam);return [(1+v.x)*w/2,(1-v.y)*h/2]};
  project.sunOffset=light.uniforms.sunOffset.value;
  const pick=(u,v)=>{
   if(projection.u===u&&projection.v===v)return projection.last;
   projection.u=u;projection.v=v;
   ray.setFromCamera(new T.Vector2(2*u/w-1,1-2*v/h),cam);
   const p=ray.intersectObjects(floors.children,false)[0]?.point;
   if(p&&known(g,Math.round(p.x+x),Math.round(p.z+y)))return projection.last=[p.x+x,p.z+y];
   const flat=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.35),new T.Vector3());return projection.last=[flat.x+x,flat.z+y];
  };
  // Only permanent tier changes invalidate projection. Temporary work shares
  // the terrain light and weather without changing selection or pathfinding.
  const drawProps=(ctx,items,...args)=>renderProps(ctx,workItems44(g,items,works44,t),...args);
  return {...local,project,pick,day,drawProps,projection,joined,stats:{...state,puddles,bufferWidth:cv.width,bufferHeight:cv.height,propCalls:0,props:0,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,...renderer.info.memory,cache:cache.size}};
 }
 // Only geometry, never sight, pricing, ownership, or GPU draws.
 draw.prepare=cache.prepare;
 draw.warm=cache.warm;
 return draw;
}