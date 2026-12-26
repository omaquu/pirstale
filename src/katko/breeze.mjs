// Shared by the projected mesh and the Gaussian layer. UVs are attached to the painting.
export const breezeCode=`
uniform sampler2D windMask,highSky;
uniform float breezeTime,realm;
uniform vec2 eyeDrift;
vec2 bent(vec2 uv,vec3 zones){
 float pulse=breezeTime*1.65+uv.x*38.+uv.y*9.;
 float gust=sin(pulse)+.29*sin(2.4*pulse+uv.x*63.);
 vec2 offset=vec2(2.25*gust,.43*cos(pulse))*zones.r;
 offset+=eyeDrift*zones.r*(uv.y<.5?3.5:1.75);
 return uv+offset/vec2(1440.,810.);
}
float cellRand(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float ripple(vec2 p){vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(cellRand(b),cellRand(b+vec2(1.,0.)),f.x),mix(cellRand(b+vec2(0.,1.)),cellRand(b+1.),f.x),f.y);}
vec3 panorama(sampler2D source,vec2 uv){
 vec3 zones=texture2D(windMask,uv).rgb;
 vec2 at=bent(uv,zones);
 vec3 ink=texture2D(source,at).rgb;
 float t=breezeTime;
 if(zones.g+zones.b>.002){
  vec2 p=uv*vec2(1440.,810.);
  vec2 stream=realm>1.5?vec2(p.x,p.y+27.*t):vec2(p.x-.16*p.y,p.y+67.*t);
  float phase=ripple(stream*vec2(.26,.061))-.5;
  float fall=2.4*phase+1.4*(ripple((stream+vec2(0.,29.*t))*vec2(.48,.11))-.5);
  vec2 flow=vec2(phase,fall*2.7)/vec2(1440.,810.);
  ink=mix(ink,texture2D(source,at+flow).rgb*(.95+.13*fall)+(realm>1.5?vec3(.27,.073,.006):vec3(.11,.15,.19))*max(0.,fall),zones.g);
  float fog=ripple(p*.055+vec2(-.28,-.85)*t);
  ink=mix(ink,vec3(.88,.96,1.),zones.b*fog*.46);
 }
 return ink;
}`;
