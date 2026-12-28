import * as T from 'three';
import {closeSheet} from './map36-keeps.mjs';
import {atlas} from './wet37-atlas.mjs';
import {fineSites} from './map39-sites.mjs';
import {rainSheet} from './map40-rain.mjs';
import {air} from './traces.mjs';

// Rectangles are in projected CSS pixels, with the same root as hitArt.
const vertexShader=`
 attribute vec4 rect,frame;
 attribute vec4 sheet;
 varying float ember;
 uniform highp sampler2DArray paintMap;
 uniform vec2 viewport,sunOffset;
 uniform float sway,windPhase;
 varying vec3 coord;
 varying vec2 face;
 varying vec3 detail;
 void main(){
  ember=sheet.w;
  face=vec2(uv.x,1.-uv.y);
  coord=vec3(face*frame.xy,frame.z);
  vec2 p=rect.xy+vec2((uv.x-.5)*rect.z,0.);
  #ifdef CAST_SHADOW
   // One padded footprint holds both the contact and the projected canopy.
   vec2 slant=sunOffset*vec2(rect.w/rect.z,1.);
   vec2 low=vec2(-.61,-.37)+min(slant,vec2(0.));
   vec2 high=vec2(.61,.16)+max(slant,vec2(0.));
   face=mix(low,high,uv);
   p=rect.xy+face*rect.zw;
   coord=frame.xyz;
   detail=vec3(slant,sheet.z);
  #else
   float lean=frame.w<0.?0.:sway*sin(windPhase+frame.w);
   p-=vec2(lean,1.)*rect.w*uv.y;
   detail=vec3((sheet.xy+coord.xy*vec2(textureSize(paintMap,0).xy))/vec2(1600.,1068.),sheet.z);
  #endif
  gl_Position=vec4((p/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
 }`;
const fragmentShader=`
 varying float ember;
 uniform highp sampler2DArray paintMap,reliefMap;
 uniform sampler2D fineKeep,fineSite;
 uniform vec3 mapKey,mapFill,lightView;
 uniform float tide,rainfall,standingWater,packSnow;
 varying vec3 coord;
 varying vec2 face;
 varying vec3 detail;
 void main(){
  #ifdef CAST_SHADOW
   // A narrow, alpha-derived contact follows the painted footing. The wider
   // occlusion fades into the soil rather than terminating on the root row.
   vec2 root=face+vec2(.5,.971);
   float foot=textureLod(paintMap,vec3(root*coord.xy,coord.z),3.12).a;
   float contact=foot*(1.-smoothstep(.0,.075,face.y))
       *smoothstep(-.36,-.14,face.y)*(1.-smoothstep(.46,.555,abs(face.x)));
   float radial=max(0.,1.-length((face+vec2(0.,.079))*vec2(1.7,4.52)));
   // Invert the projected quad locally. Feather every edge, including the
   // near edge when the sun is behind the camera. Grow softness with height.
   vec2 slant=detail.xy;
   float run=max(.078,abs(slant.y));
   float reach=(face.y+.055)*(slant.y<0.?-1.:1.)/run;
   vec2 uv=vec2(face.x+.5-slant.x*reach,1.-reach);
   float blur=clamp(reach,0.,1.);
   float penumbra=textureLod(paintMap,vec3(uv*coord.xy,coord.z),3.22+1.78*blur).a;
   float falloff=smoothstep(-.08,.32,reach)*(1.-smoothstep(.72,1.03,reach))
       *(1.-smoothstep(.39,.55,abs(uv.x-.5)));
   float shade=.56*radial*radial+.31*contact+min(.245,mapKey.g*.49)*penumbra*falloff*smoothstep(.0,.078,abs(slant.y));
   gl_FragColor=vec4(.055,.041,.067,min(.74,shade));
  #else
   vec4 pigment=texture(paintMap,coord,-.42);
   if(detail.z>0.)pigment=mix(pigment,textureLod(fineKeep,detail.xy,0.),detail.z);
   if(detail.z<0.)pigment=mix(pigment,textureLod(fineSite,detail.xy*vec2(3200.,2136.)/vec2(textureSize(fineSite,0)),0.),-detail.z);
   vec4 m=texture(reliefMap,coord,-.34);
   if(pigment.a<.004)discard;
   vec3 base=sRGBTransferEOTF(vec4(pigment.rgb/pigment.a,1.)).rgb;
   // Copper tile on dark basalt. Remap the blue roofs of the iron relief
   // before lighting, so rain, snow, specular and night still apply.
   if(ember>.5){
    float roof=smoothstep(.005,.065,base.b-base.r);
    float value=dot(base,vec3(.24,.54,.22));
    vec3 coal=mix(base,vec3(value),.52)*vec3(.96,.64,.54);
    base=mix(coal,vec3(2.42,.51,.095)*value+vec3(.13,.009,.002),roof);
   }
   // View-space tangent basis: right, up, toward the eye. A broad crown
   // normal survives minification even when fine relief averages to zero.
   vec2 xy=m.rg*2.-1.;
   vec3 n=normalize(vec3(xy+vec2((face.x-.5)*.81,.38-.43*face.y),sqrt(max(.035,1.-dot(xy,xy)))));
   float skyward=smoothstep(-.19,.56,n.y);
   float water=max(rainfall*.82,standingWater)*(.54+.46*skyward);
   float snow=packSnow*smoothstep(.22,.62,n.y);
   float rough=mix(clamp(m.b,.52,.94),.21,water);
   vec3 albedo=mix(base*(1.-.41*water),vec3(.69,.78,.9),snow);
   float nl=max(0.,dot(n,lightView));
   vec3 halfV=normalize(lightView+vec3(0.,0.,1.));
   float nh=clamp(dot(n,halfV),0.,1.);
   // GGX distribution with Schlick Fresnel, bounded for subpixel leaves.
   float a2=rough*rough*rough*rough;
   float denom=1.+(a2-1.)*nh*nh;
   float D=a2/max(.00001,3.14159*denom*denom);
   float fres=.04+.96*pow(1.-clamp(halfV.z,0.,1.),5.);
   float spec=min(.28,D*fres/(.46+3.54*n.z))*nl;
   // Wet facets pick up the sky, with small glints flowing down the art,
   // not the screen. The coat is absent when dry.
   float glint=0.;
   if(rainfall>0.){
    float rivulet=sin(coord.x*173.+coord.z*13.+sin(coord.y*35.-tide*3.));
    glint=pow(max(0.,rivulet),12.)*rainfall;
   }
   vec3 coat=mapFill*vec3(.62,.85,1.)*water*skyward*(.019+.12*glint+.12*(1.-n.z)+.058*skyward*skyward);
   vec3 diffuse=mapFill*(.79+.24*skyward)*(.59+.41*m.a)+mapKey*(.09+.72*nl);
   // Timber paintings have lit amber panes and lanterns. Recover their
   // radiance from the same sample at both zooms, never from empty pixels.
   vec3 color=albedo*diffuse+spec*mapKey+coat;
   if(ember<-.5){
    float glass=smoothstep(.48,.84,base.r)*smoothstep(.085,.29,base.g-base.b)
               *(1.-smoothstep(.13,.25,base.b));
    color+=base*glass*(1.-smoothstep(.03,.35,mapKey.g));
   }
   gl_FragColor=vec4(color,pigment.a);
   #include <colorspace_fragment>
  #endif
 }`;

// The terrain is already composited onto the destination. Reuse its WebGL2
// context and physical drawing buffer for the two ordered instanced draws.
export function propPass(renderer,cam,lighting,time,wet){
 const {layers,paintMap,reliefMap}=atlas(),scene=new T.Scene();
 // The original array remains authoritative for hit masks and relief. Only
 // magnified keeps sample the reconstructed painting at identical anchors.
 const close=new T.Texture(closeSheet);
 close.flipY=false;close.premultiplyAlpha=true;close.generateMipmaps=false;
 close.minFilter=close.magFilter=T.LinearFilter;close.needsUpdate=true;
 const mines=close.clone();mines.source=new T.Source(fineSites);mines.needsUpdate=true;
 const uniforms={...lighting,paintMap,reliefMap,fineSite:{value:mines},fineKeep:{value:close},tide:time,rainfall:wet,
  standingWater:air.standingWater,packSnow:air.packSnow,sway:{value:0},windPhase:{value:0},
  viewport:{value:new T.Vector2()},lightView:{value:new T.Vector3()}};
 const quad=new T.PlaneGeometry(1,1);
 function pass(shadow){
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:shadow?{CAST_SHADOW:1}:{},
   side:shadow?T.DoubleSide:T.FrontSide,transparent:true,forceSinglePass:true,depthTest:false,depthWrite:false});
  const mesh=new T.Mesh(quad,mat);mesh.renderOrder=shadow?0:1;mesh.frustumCulled=false;scene.add(mesh);return mesh;
 }
 const shade=pass(true),props=pass(false);
 const rain=rainSheet(uniforms.viewport,time);scene.add(rain.mesh);
 let geometry,stream,rect,frame,sheet,previous,pixelRatio;
 return function drawProps(c,items,w,h,wind,t,stats,joined=false){
  if(!items.length){if(joined)c.drawImage(renderer.domElement,0,0,w,h);return}
  if(!geometry||items.length>rect.count){
   geometry?.dispose();geometry=new T.InstancedBufferGeometry();
   geometry.setIndex(quad.index);geometry.setAttribute('position',quad.attributes.position);geometry.setAttribute('uv',quad.attributes.uv);
   const n=T.MathUtils.ceilPowerOfTwo(Math.max(256,items.length));
   stream=new T.InstancedInterleavedBuffer(new Float32Array(12*n),12).setUsage(T.DynamicDrawUsage);
   geometry.setAttribute('rect',rect=new T.InterleavedBufferAttribute(stream,4,0));
   geometry.setAttribute('frame',frame=new T.InterleavedBufferAttribute(stream,4,4));
   geometry.setAttribute('sheet',sheet=new T.InterleavedBufferAttribute(stream,4,8));
   shade.geometry=props.geometry=geometry;
  }
  rain.update(w,h,wet.value===1&&joined);
  geometry.instanceCount=items.length;
  const ratio=c.canvas.width/w,dirty=previous!==items||pixelRatio!==ratio;
  previous=items;pixelRatio=ratio;
  // Only projection and magnification change the instance data. Wind
  // advances on the GPU; the CPU keeps the same ordered hit-test list.
  if(dirty){
   for(let i=0;i<items.length;i++){
    const q=items[i],{layer,u,v}=layers.get(q.im);
    rect.setXYZW(i,q.x,q.y,q.w,q.h);
    frame.setXYZW(i,u,v,layer,q.tree?q.phase:-1);
    const fine=q.im.key?T.MathUtils.smoothstep(q.w*ratio/q.im.width,.91,1.4):0;
    sheet.setXYZW(i,q.im.sheetX||0,q.im.sheetY||0,q.im.fine?-fine:fine,q.im.timber?-1:q.ember?1:0);
   }
   stream.clearUpdateRanges();stream.addUpdateRange(0,items.length*12);stream.needsUpdate=true;
  }
  uniforms.sway.value=wind*.014;uniforms.windPhase.value=t*1.8;
  uniforms.viewport.value.set(w,h);
  uniforms.lightView.value.copy(lighting.mapSun.value).transformDirection(cam.matrixWorldInverse);
  renderer.autoClear=!joined;
  renderer.render(scene,cam);
  renderer.autoClear=true;
  c.drawImage(renderer.domElement,0,0,w,h);
  stats.rainCalls=Number(rain.mesh.visible);
  stats.props=items.length;stats.propCalls=renderer.info.render.calls-stats.rainCalls;
  stats.calls+=renderer.info.render.calls;stats.tris+=renderer.info.render.triangles;
  Object.assign(stats,renderer.info.memory);
 };
}