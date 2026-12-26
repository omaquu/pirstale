import {breezeCode} from './breeze.mjs';
import * as T from 'three';
import {art} from './relief.mjs';
import {texture} from './quarry.mjs';
const rad=Math.PI/180,clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
// Local solar time, stylised late spring at 60°N. The camera looks south; east is screen left.
export function sunlight(hour){
 const H=(hour-12)*Math.PI/12,lat=60*rad,dec=13*rad;
 const east=-Math.cos(dec)*Math.sin(H),up=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H);
 const north=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(H);
 const day=smooth(-.075,.435,up),warm=smooth(-.12,.025,up)*(1-smooth(.06,.48,up));
 return {dir:new T.Vector3(-east,up,north),day,warm,up,night:1-smooth(-.13,.14,up),height:Math.asin(up)/rad};
}
export function skyUniforms(race='vale'){
 const theme=race==='iron'?2:race==='elf'?1:0;
 return {realm:{value:theme},windMask:{value:texture(theme?art['wind'+race+'Court']:art.windMask,false)},highSky:{value:texture(art.highSky)},eyeDrift:{value:new T.Vector2()},breezeTime:{value:0},cel:{value:.55},bands:{value:4},profileShape:{value:0},sunDir:{value:new T.Vector3()},lightMix:{value:new T.Vector3()},
 shadowDir:{value:new T.Vector3()},keyColor:{value:new T.Color()},fillColor:{value:new T.Color()},
 horizon:{value:texture(art.horizon,false)},lantern:{value:texture(theme?art['glow'+race+'Court']:art.lantern,false)}}}
export function illuminate(stage,hour,t){
 const {moon:key,lights,fill}=stage,u=stage.data.sky,s=sunlight(hour);
 const {day,warm,night,dir,up}=s;
 u.sunDir.value.copy(dir);u.lightMix.value.set(day,warm,night);
 // At twilight fade out direct sunlight before the moon takes over. Never point light through the soil.
 const nocturnal=up<=0;
 const L=nocturnal?new T.Vector3(.33,.56,-.58).normalize():dir.clone();
 key.position.copy(L).multiplyScalar(980);key.color.setHex(nocturnal?0x9abbff:0xfff5e1);if(!nocturnal)key.color.lerp(new T.Color(0xff9f50),warm);
 key.intensity=nocturnal?1.22*smooth(.0,.19,-up):2.32*smooth(0,.29,up);
 fill.color.setHex(0x7796d6).lerp(new T.Color(0xf4f8ff),day);
 fill.groundColor.setHex(0x4c5284).lerp(new T.Color(0xe4c79e),day);
 fill.intensity=.35+1.29*day+.24*warm;
 if(u.realm.value===2){
  L.set(.48,.78,.28).normalize();key.position.copy(L).multiplyScalar(980);
  key.color.setHex(0xffc28d);key.intensity=1.56+day*.45;
  fill.color.setHex(0xc0d9ff);fill.groundColor.setHex(0xca7255);fill.intensity=1.12+.27*day;
 }else if(u.realm.value===1){fill.groundColor.setHex(0x788743);if(day>.25)key.color.lerp(new T.Color(0xffecad),.38)}
 u.shadowDir.value.copy(L);u.keyColor.value.copy(key.color).multiplyScalar(key.intensity);u.fillColor.value.copy(fill.color).multiplyScalar(fill.intensity);
 for(const [i,l] of lights.entries())l.intensity=(1-day)*3900*(1+.07*Math.sin(t*7+i));
 for(const m of stage.data.groundMaterials)m.emissiveIntensity=.018+.115*day;
 for(const m of stage.data.houseMaterials)m.emissiveIntensity=.07+.30*day;
 return s;
}
export const skyCode=`
${breezeCode}
uniform vec3 sunDir,lightMix;
uniform sampler2D horizon,lantern;
float hashStar(vec2 q){return fract(sin(dot(q,vec2(56.383,26.83)))*14876.3);}
vec3 atmosphere(vec3 ink,vec2 uv){
 float day=lightMix.x,warm=lightMix.y,night=lightMix.z;
 vec3 result=ink;
 if(realm>.5){
  float bright=texture2D(lantern,uv).r;
  float flicker=.90+.075*sin(breezeTime*3.8+uv.x*96.)+.025*sin(breezeTime*9.);
  if(realm>1.5){
   vec3 rock=ink*mix(vec3(.48,.55,.72),vec3(.87,.86,.92),day);
   result=rock+bright*ink*(.76+.55*night)*flicker;
  }else{
  vec3 grove=ink*mix(vec3(.062,.12,.24),vec3(.96,.98,.89),day);
  grove+=ink*vec3(.32,.08,.008)*warm;
  result=grove+bright*vec3(1.,.51,.08)*(.19+night*1.35)*flicker;
  }
 }else{
 float mask=texture2D(horizon,uv).r;
 vec2 p=vec2(uv.x,1.-uv.y);
 // Project the solar azimuth onto the painted southern panorama. The ridge hides the disk.
 vec2 sun=vec2(.54+atan(sunDir.x,-sunDir.z)*.199,.158-asin(clamp(sunDir.y,-1.,1.))*.15);
 float d=length((p-sun)*vec2(1.7778,1.));
 float visible=smoothstep(-.05,.05,sunDir.y);
 vec2 skyUV=vec2(uv.x-breezeTime*.005+eyeDrift.x*.005,1.-(1.-uv.y)*810./166.+eyeDrift.y*.012);
 vec3 moving=texture2D(highSky,skyUV).rgb;
 vec3 cirrus=texture2D(highSky,skyUV*vec2(.78,.89)+vec2(.19+breezeTime*.002,0.)).rgb;
 vec3 bank=mix(moving,cirrus,.16);
 float cloud=smoothstep(.15,.80,bank.r);
 vec3 sky=mix(vec3(.006,.014,.047)+cloud*.024,bank,day);
 float haze=exp(-5.*d);
 sky=mix(sky, mix(vec3(.465,.148,.085),vec3(1.,.47,.12),clamp(haze+.22,0.,1.)),warm*(.62+.3*cloud));
 sky+=visible*(vec3(1.,.69,.32)*(.64*exp(-21.*d)+.21*exp(-6.*d))+vec3(1.,.89,.62)*(1.-smoothstep(.012,.015,d)));
 vec2 stars=p*vec2(540.,295.);sky+=vec3(.69,.85,1.)*night*step(.987,hashStar(floor(stars)))*(1.-smoothstep(.08,.38,length(fract(stars)-.5)));
 vec2 q=(p-vec2(.527,.068))*vec2(1.7778,1.);
 sky+=night*vec3(.53,.73,1.)*((1.-smoothstep(.014,.015,length(q)))*smoothstep(.012,.014,length(q-vec2(.006,-.003)))+.28*exp(-23.*length(q)));
 vec3 mountains=ink*mix(vec3(.062,.11,.21),vec3(.93,1.,1.),day)+ink*warm*vec3(.56,.115,.014);
 mountains+=vec3(.23,.092,.03)*haze*visible;
 mountains+=texture2D(lantern,uv).r*night*vec3(2.,.84,.18);
 result=mix(mountains,sky,mask);
 }
 return result;
}`;
export function dome(map,u){return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...u,base:{value:map}},vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 st;uniform sampler2D base;${skyCode}
 void main(){gl_FragColor=vec4(atmosphere(panorama(base,st),st),1.);
 #include <colorspace_fragment>
 }`})}
export function lampPatch(mat,u){mat.onBeforeCompile=shader=>{Object.assign(shader.uniforms,u);shader.fragmentShader=breezeCode+'uniform sampler2D lantern;uniform vec3 lightMix;\n'+shader.fragmentShader.replace('#include <map_fragment>',`diffuseColor*=texture2D(map,bent(vMapUv,texture2D(windMask,vMapUv).rgb));`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 totalEmissiveRadiance+=texture2D(lantern,vMapUv).r*vec3(1.65,.58,.09)*lightMix.z;`)};}