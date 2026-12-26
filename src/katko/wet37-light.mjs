import * as T from 'three';

// One world-space key and hemisphere for the terrain, meadow and cutouts.
// Azimuth is clockwise from map north (-Z), independent of camera yaw.
export function mapLight(sun,sky){
 const key=new T.Color(),fill=new T.Color(),direction=new T.Vector3(),shadow=new T.Vector2();
 const uniforms={mapKey:{value:key},mapFill:{value:fill},mapSun:{value:direction},sunOffset:{value:shadow}};
 const {clamp,smoothstep,degToRad}=T.MathUtils;
 const warm=new T.Color(0xffa45a),white=new T.Color(0xfff8ef),cool=new T.Color(0xc5ddff);
 const tint=new T.Color(),dawn=new T.Color(0xffbf89),noon=new T.Color(0xe4eeff);
 function update(opts,wet){
  const hour=clamp(opts.hour??15,0,24),day=Math.max(0,Math.sin((hour-6)*Math.PI/12));
  const k=clamp(opts.kelvin??5600,2500,9500),power=clamp(opts.intensity??1,0,2);
  const az=degToRad(opts.azimuth??(90+15*(hour-6))),alt=.24+day*.81;
  direction.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt));
  sun.position.copy(direction).multiplyScalar(40);
  if(k<=6500)sun.color.copy(warm).lerp(white,(k-2500)/4000);
  else sun.color.copy(white).lerp(cool,(k-6500)/3000);
  sun.color.multiply(tint.setHex(0x779efa).lerp(dawn,smoothstep(day,0,.24)).lerp(white,smoothstep(day,.14,.67)));
  sun.intensity=power*(.35+day*2.15)*(1-.43*wet);
  sky.color.setHex(0x86a9f6).lerp(noon,smoothstep(day,0,.68)).lerp(sun.color,.22).lerp(cool,wet*.28);
  sky.intensity=.26+(.48+day*1.35)*(.2+.8*power)*(1-.18*wet);
  key.copy(sun.color).multiplyScalar(sun.intensity/Math.PI);
  fill.copy(sky.color).multiplyScalar(sky.intensity/Math.PI);
  const angle=az+opts.yaw;
  shadow.set(-Math.sin(angle),Math.cos(angle)*Math.sin(opts.pitch)).multiplyScalar(.29/Math.tan(alt));
  return day;
 }
 return {update,uniforms};
}
