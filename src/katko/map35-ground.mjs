import {fieldMaps} from './map36-fields.mjs';
import * as T from 'three';
import {art} from './relief.mjs';import {air} from './traces.mjs';
const cache={};
export function tex(id,srgb=false){
 if(!cache[id]){
  const t=new T.Texture(art[id]);if(srgb)t.colorSpace=T.SRGBColorSpace;
  if(id.startsWith('soil'))t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;t.needsUpdate=true;cache[id]=t;
 }return cache[id];
}
const common=`
varying vec2 groundUV,localXZ;
varying vec4 soilMix;
uniform float tide,rainfall,packSnow,standingWater;
uniform vec3 mapSun,mapKey,mapFill;
uniform vec2 mapCenter,riderPoint;
uniform float stride36,hasPrints,hasPools;
uniform vec4 hoofBounds;
uniform sampler2D trackField,poolField,sight,s0,s1,s2,s3,n0,n1,n2,n3,hoofMask;
float random31(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float fb(vec2 p){vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(random31(q),random31(q+vec2(1,0)),u.x),mix(random31(q+vec2(0,1)),random31(q+1.),u.x),u.y);}
float hoof(vec2 p){return textureLod(hoofMask,p,0.).r;}
`;
const color=`
 vec2 g=groundUV;
 vec3 eye31=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
 float grit=fb(g*12.);
 float salt=grit*.65+.35*fb(g*31.);
 float h=soilMix.x+.024*(salt-.5),sea=1.-smoothstep(-.009,.008,h);
 float sand=max(soilMix.y,1.-smoothstep(.043,.115,h));
 float snow=max(soilMix.w,smoothstep(.03,.93,packSnow+.38*(fb(g*2.)-.5)+.28*(salt-.5)))*(1.-sea);
 float rock=soilMix.z*(1.-sand);
 vec4 weights=vec4((1.-sand-rock),sand,rock,0.)*(1.-snow);weights.w=snow;
 vec2 uv0=g*vec2(.75,-.75)+vec2(.08,-.13)*(fb(g*1.95)-.5);
 // Lookup at cell centers only; the procedural lip supplies the shore.
 vec2 patch36=floor(localXZ+.5);
 float basin=hasPools>0.?textureLod(poolField,(patch36+32.5)/64.,0.).r:0.;
 vec2 lip=localXZ-patch36;
 float puddle=0.,bank=0.;
 if(basin>0.){
  vec2 low=lip+vec2(fb(g*5.7)-.5,fb(g*6.4+3.)-.5)*.23;
  low.y+=(basin-.5)*low.x;
  float wetEdge=length(low*vec2(.86,1.22+.46*basin))+.22*(salt-.5)+.19*(fb(g*9.)-.5);
  float level=.25+.072*basin;
  float bound=(1.-smoothstep(.38,.48,max(abs(lip.x),abs(lip.y))))*(1.-sea);
  bank=(1.-smoothstep(level-.02,level+.07,wetEdge))*bound;
  puddle=(1.-smoothstep(level-.025,level+.012,wetEdge))*bound;
 }
 float wet31=max(sea,puddle);
 // Reject the whole hoof path on hard soil, then bound the first fetch
 // to actual contacts. The base terrain's parallax remains independent.
 float carve=0.,track=0.;vec2 edge=vec2(0.);
 if(hasPrints>0.&&weights.y+weights.w>.25&&wet31<1.){
  vec2 rel=localXZ-mapCenter;
  if(all(greaterThanEqual(rel,hoofBounds.xy))&&all(lessThanEqual(rel,hoofBounds.zw))){
   vec2 printUV=rel/16.+.5;
   float cover=(1.-wet31)*smoothstep(.25,.75,weights.y+weights.w)*(1.-smoothstep(7.36,8.,max(abs(rel.x),abs(rel.y))));
   carve=hoof(printUV)*cover;
   if(carve>0.){
    vec2 cut=printUV-eye31.xz*carve*.00114/max(.35,eye31.y);
    track=hoof(cut)*cover;
    vec2 d=1./vec2(textureSize(hoofMask,0));
    edge=vec2(hoof(cut+vec2(d.x,0))-hoof(cut-vec2(d.x,0)),hoof(cut+vec2(0,d.y))-hoof(cut-vec2(0,d.y)))*cover;
   }
  }
 }
 uv0+=eye31.xz*(.018*(texture2D(s0,uv0).g-.5)-.027*track);
 // Avoid fetching six unused anisotropic maps on single-material ground.
 // Explicit derivatives keep mip selection continuous at blend boundaries.
 vec2 gx=dFdx(uv0),gy=dFdy(uv0);
 vec4 soil=vec4(0.);vec2 bump=vec2(0.);
 if(weights.x!=0.){soil+=textureGrad(s0,uv0,gx,gy)*weights.x;bump+=textureGrad(n0,uv0,gx,gy).rg*weights.x;}
 if(weights.y!=0.){soil+=textureGrad(s1,uv0,gx,gy)*weights.y;bump+=textureGrad(n1,uv0,gx,gy).rg*weights.y;}
 if(weights.z!=0.){soil+=textureGrad(s2,uv0,gx,gy)*weights.z;bump+=textureGrad(n2,uv0,gx,gy).rg*weights.z;}
 if(weights.w!=0.){soil+=textureGrad(s3,uv0,gx,gy)*weights.w;bump+=textureGrad(n3,uv0,gx,gy).rg*weights.w;}
 bump=bump*2.-1.;
 float field=.55*fb(g*1.65)+.26*fb(g*4.2)+.19*salt;
 vec3 soilColor=mix(diffuseColor.rgb,vec3(.74,.82,.92),snow);
 float grassMix=weights.x*(1.-sea);
 float grove=fb(g*.67)*.58+field*.42;
 vec3 terrainTint=mix(vec3(.58,.8,.86),vec3(1.23,1.12,.78),smoothstep(.2,.82,grove));
 soilColor*=mix(vec3(1.),terrainTint,grassMix);
 float grain31=clamp(soil.r*1.68,.46,1.67)*mix(.58,1.,soil.b);
 soilColor*=mix(grain31,1.,.36*grassMix)*(.64+.67*field);
 // Golden and violet flower heads concentrated in sheltered patches of grass.
 if(field>.72&&grassMix>0.){
  float bloom=smoothstep(.72,.79,field)*smoothstep(.72,.94,fb(g*57.))*grassMix;
  soilColor=mix(soilColor,mix(vec3(.48,.29,.62),vec3(.88,.77,.36),step(.58,grove)),bloom);
 }
 // Break up a continuous, terrain-conforming footpath with turf, grit and fieldstone.
 float wear=texture2D(trackField,localXZ/64.+.5).r;
 if(wear>.04){
  float fleck=fb(g*68.);
  float cut36=wear+.43*(salt-.5)+.31*(fb(g*4.8)-.5)+.18*(fleck-.5);
  float trampled=smoothstep(.31,.64,cut36)*(1.-sea)*(1.-snow*.74);
  vec3 clay=mix(vec3(.216,.119,.054),vec3(.503,.344,.186),field);
  clay*=.47+.62*salt+.37*fleck+.16*soil.r;
  vec2 cob=g*vec2(12.,15.)+vec2(.41,.37)*grit;
  vec2 cell36=floor(cob);
  float kind=random31(cell36+71.);
  vec2 d36=fract(cob)-.5+.32*(vec2(random31(cell36),random31(cell36+7.))-.5);
  float dist36=length(d36)+.18*(fleck-.5);
  float radius36=.105+kind*.26;
  float stone=(1.-smoothstep(radius36-.075,radius36,dist36))*smoothstep(.35,.68,kind+.48*(grove-.45));
  vec3 granite=mix(vec3(.21,.158,.104),vec3(.56,.482,.37),random31(cell36+14.));
  granite*=clamp(.94-d36.x-1.6*d36.y,.35,1.64);
  clay*=1.-.38*(1.-smoothstep(radius36,radius36+.1,dist36))*step(.46,kind);
  clay=mix(clay,granite,stone);
  soilColor=mix(soilColor,clay,trampled);
  bump+=d36*stone*trampled;
 }
 soilColor*=1.-bank*.38;
 soilColor*=1.-.81*(.56*track+.44*carve);
 float film=max(rainfall*.82,standingWater)*(1.-snow)*(.69+.31*field);
 soilColor*=1.-.42*film;
 vec3 deep=mix(vec3(.045,.31,.29),vec3(.009,.051,.124),smoothstep(.0,.32,-h));
 diffuseColor.rgb=mix(soilColor,deep,sea);
 vec2 flow=g*vec2(1.,1.65);
 vec2 chop=vec2(0.),fx=dFdx(flow),fy=dFdy(flow);
 if(wet31>0.){
 chop=textureGrad(n2,flow*.24+vec2(.028,-.049)*tide,fx*.24,fy*.24).rg+textureGrad(n2,flow.yx*.39+vec2(.055,.014)*tide,fx.yx*.39,fy.yx*.39).gr-1.;
 chop+=.11*vec2(sin(g.x*17.+tide*2.7+salt*4.),cos(g.y*31.-tide*3.+4.*field));
 }
 // Individual short-lived rain strikes, seeded within each basin. No full-field grid.
 float drop=0.;
 if(puddle>.01&&rainfall>0.){
  float tick=tide*(1.21+basin*.86)+37.*basin;
  vec2 impact=vec2(random31(patch36+floor(tick)+basin),random31(patch36-floor(tick)+basin))-.5;
  vec2 delta=lip-impact*vec2(.42,.24);
  float phase=fract(tick),ring=length(delta)-phase*.125;
  drop=(1.-smoothstep(.001,.014,abs(ring)))*(1.-phase)*rainfall*puddle;
  // A mounted wake stays inside the same priced depression as the rider.
  if(stride36>=0.&&all(equal(floor(riderPoint+.5),patch36))){
   vec2 wake=localXZ-riderPoint;
   float pulse=fract(stride36*4.);
   float edge36=length(wake)+.04*(salt-.5)-(.082+.24*pulse);
   drop+=(1.-smoothstep(.0,.026,abs(edge36)))*(1.-pulse)*puddle*.85;
  }
  chop+=drop*delta*5.;
 }
`;
const finish=`
 if(wet31>0.||abs(h+.018)<.046){
 vec3 rippleN=normalize(vec3(chop.x*.55,1.,chop.y*.55));
 float foam=(1.-smoothstep(.0,.032,abs(h+.018+.013*sin(30.*h+tide*2.7+salt*6.))))*smoothstep(.26,.64,salt);
 vec3 reflected=reflect(-eye31,rippleN);
 float clouds=fb(g*.87+reflected.xz*1.5+vec2(tide*.027,0.));
 float fresnel=pow(1.-clamp(dot(eye31,rippleN),0.,1.),3.);
 float sparkle=pow(max(0.,dot(reflected,mapSun)),85.)*smoothstep(.56,.94,clouds)*smoothstep(.38,.76,salt);
 vec3 sky31=vec3(.34,.52,.78)*mapFill*(.08+.4*clouds+fresnel)+mapKey*sparkle;
 outgoingLight=mix(outgoingLight,outgoingLight*.51+sky31,sea);
 vec3 sheen=vec3(.133,.243,.325)*(.2+1.04*clouds+.89*fresnel+.31*chop.x);
 outgoingLight=mix(outgoingLight,outgoingLight*.57+(sheen*1.6+drop*.28)*mapFill+mapKey*sparkle*.28,puddle);
 outgoingLight+=foam*vec3(.54,.77,.72)*mapFill;
 }
 float seen=texture2D(sight,(localXZ+32.5)/64.).r;
 float mist=fb(g*1.1+vec2(tide*.08,0.))*.65+salt*.35;
 diffuseColor.a=smoothstep(.13,.96,seen+.4*(mist-.45));
 outgoingLight=mix(vec3(.127,.22,.235)*mapFill,outgoingLight,smoothstep(.4,.99,seen+.35*(mist-.45)));
`;
export function ground(origin,sight,time,wet,light){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,transparent:true});
 const fields=fieldMaps();
 const pools=fields.uniforms.hasPools={value:0};
 m.userData.paintFields=(...args)=>pools.value=fields.refresh(...args);
 m.userData.prints=fields.uniforms.hasPrints={value:0};
 m.userData.step=fields.uniforms.stride36={value:-1};
 m.customProgramCacheKey=()=>'coast37';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,light,fields.uniforms,{origin,sight,tide:time,rainfall:wet});
  for(let i=0;i<4;i++){s.uniforms['s'+i]={value:tex(`soil${i}base`)};s.uniforms['n'+i]={value:tex(`soil${i}norm`)}}
  s.vertexShader='uniform vec2 origin; attribute vec4 blend31; varying vec4 soilMix; varying vec2 groundUV,localXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  localXZ=position.xz+modelMatrix[3].xz;groundUV=localXZ+origin;soilMix=blend31;`);
  s.fragmentShader=common+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+color)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(mix(clamp(soil.a,.62,.94),.27,film),.21,wet31);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 slope=mix(bump*(.39-.22*grassMix)+edge*.94,chop*.59,wet31);
   normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));`)
  .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
 };return m;
}