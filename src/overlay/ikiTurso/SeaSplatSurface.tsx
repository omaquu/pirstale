import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, type RefObject } from 'react'
import {
  CustomBlending, DataTexture, DynamicDrawUsage, Float32BufferAttribute, FloatType, GLSL3,
  InstancedBufferAttribute, InstancedBufferGeometry, NearestFilter, OneFactor, OneMinusSrcAlphaFactor,
  RawShaderMaterial, RGBAFormat, Vector2, Vector3, Vector4, type Camera,
} from 'three'
import { TABLE_SLOT_COUNT, tableSlotTransform } from '../formation'
import { IKI_ORIGIN, IKI_SCALE, introWaterContact, ikiDiveWaterContacts, seaActorTransform, type IkiTrial } from './rig'
import { beaconBearing } from './cinematic.js'
import { buildSeaBoard } from './seaBoard.js'

import { seaBuoyPositions, useSeaFloats } from './SeaFloatMotion'
import { getDevRenderSettings, SHAPE_INDEX } from '../devRenderSettings'
import { BEACON_REACH } from './beaconOcclusion.js'
import { beaconAmbientGLSL } from './beaconAmbient.js'
const dataWidth = 1024
const vertexShader = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 corner;
in float order;
uniform sampler2D uData;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform vec2 uRadii;
uniform vec2 uBuoys[2];
uniform vec3 cameraPosition;
uniform float uTime;
uniform bool uRain;
#ifdef IKI_REFERENCE_WATER
uniform bool uStillWater;
#endif
uniform mat4 uFloat[26];
uniform int uOccupiedBerths;
uniform float uShape;
out float vSquare;
uniform vec3 uBeacon;
uniform vec4 uMoon;
uniform float uBuoyGain, uBeamDistance;
uniform vec4 uWave[2];
out vec2 vOffset;
out vec4 vPigment;
${beaconAmbientGLSL}
vec4 loadData(int i) {
  return texelFetch(uData,ivec2(i%1024,i/1024),0);
}
vec3 seaSurface(vec2 position) {
  const vec2 swell=vec2(.52,.83), chop=vec2(-1.69,1.24), ripple=vec2(2.84,1.59);
  vec2 p=position*vec2(6.9,8.6)/uRadii+vec2(0.,2.1);
  float a=dot(swell,p)-uTime*1.44,b=dot(chop,p)-uTime*2.01,c=dot(ripple,p)+uTime*2.57;
  float crest=sin(a);
  float height=.235*crest+.092*crest*crest-.046+.100*sin(b)+.031*sin(c);
  vec2 slope=(.235+.184*crest)*cos(a)*swell+.100*cos(b)*chop+.031*cos(c)*ripple;
#ifdef IKI_REFERENCE_WATER
  // Keep the playable swell in sync with the floats and restore the HTML wave height beyond them.
  float scale=mix(.62,1.,smoothstep(.97,1.46,length(position/uRadii)));
  return vec3(height,slope)*scale;
#else
  return vec3(height*.62,slope*.62);
#endif
}
// Gaussian ring crests and a smaller trailing crest displace the same surface as the ambient swell.
vec4 impactWave(vec2 position, vec4 event) {
  if (event.w<=0.) return vec4(0.);
  vec2 offset=position-event.xy;
  float dist=length(offset), age=event.z;
  float front=.08+1.23*age, width=.14+.075*age;
  float d=(dist-front)/width;
  if (d>3. || d< -5.0) return vec4(0.);
  float crest=exp(-d*d), back=d+2.3, trailing=.39*exp(-back*back);
  float power=event.w*smoothstep(0.,.11,age)*(1.-smoothstep(.75,2.50,age))/(1.+.38*front);
  float height=.255*power*(crest+trailing);
  float derivative=-.51*power*(d*crest+back*trailing)/width;
  return vec4(height,derivative*offset/max(dist,.001),power*(crest+.48*trailing));
}
vec3 reflectedLamp(vec2 p,vec2 lamp,vec2 slope,float shine) {
  vec2 delta=p-lamp,reflect=(delta-vec2(slope.x*.22,.08+slope.y*.27))*vec2(1.43,.63);
  return vec3(1.,.61,.27)*(.19*exp(-dot(delta,delta)*2.8)+(.35+.39*shine)*exp(-dot(reflect,reflect)*16.));
}
void main() {
  int idx=int(order+.5)*4;
  vec4 a=loadData(idx),shape=loadData(idx+1);
  vec3 p=a.xyz,sigma=shape.xyz;
  vec4 tint=loadData(idx+2);
  int floatIndex=int(loadData(idx+3).z+.5);
  float mode=a.w;
  const vec2 rockCentre=vec2(0.,${IKI_ORIGIN[2].toFixed(5)});
  vSquare=uShape<.5 ? float(mode==0. || mode==6. || mode==7.) : float(uShape<1.5);
  if ((mode>=9. && !uRain) || (mode==6. && (uOccupiedBerths & (1 << floatIndex))!=0)) {
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  mat3 basis=mat3(1.);
#ifdef IKI_REFERENCE_WATER
  bool openWater = mode == 3.;
#else
  bool openWater = false;
#endif
  if (mode==1. || mode==4. || mode==5. || openWater) {
    vec2 local=(p.xz-rockCentre)/.37;
    if (mode==5.) {
      float surge=uTime*1.8-dot(local,vec2(1.3,.76));
      p.xz=rockCentre+(p.xz-rockCentre)*(1.+.062*sin(surge));
      tint.a*=.68+.25*sin(surge+.75);
    }
    vec3 surface=seaSurface(p.xz);
    vec4 wave=impactWave(p.xz,uWave[0])+impactWave(p.xz,uWave[1]);
    surface+=wave.xyz;
    p.y+=surface.x*mix(.63,1.,smoothstep(1.9,3.9,length(local)));
    basis[0].y=surface.y;
    basis[2].y=surface.z;
    if (mode==1. || openWater) {
      vec3 normal=normalize(vec3(-surface.y,1.,-surface.z));
      vec3 eye=normalize(cameraPosition-p);
      float glint=pow(max(0.,dot(normal,normalize(normalize(uMoon.xyz)+eye))),14.);
      float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      tint.rgb*=.81+.35*smoothstep(-.23,.38,surface.x);
#ifdef IKI_REFERENCE_WATER
      tint.rgb+=vec3(.044,.095,.122)*(glint*.9*uMoon.w+fresnel*.36);
#else
      tint.rgb+=vec3(.044,.095,.122)*(glint*.9*uMoon.w+fresnel*.36);
#endif
      vec3 lantern=vec3(rockCentre.x,.045+5.62*.37,rockCentre.y)-p;
      vec2 fromLamp=p.xz-rockCentre;
      float range=length(fromLamp);
      float beam=max(0.,dot(fromLamp/max(range,.001),uBeacon.xy));
      float sheen=pow(beam,31.)*smoothstep(.41,1.30,range)*(1.-smoothstep(3.2,5.3,range));
      float visibleBeam=1.-smoothstep(uBeamDistance-.08,uBeamDistance+.08,range);
      tint.rgb+=vec3(.39,.24,.086)*sheen*(.40+.60*glint)*uBeacon.z*visibleBeam;
      tint.rgb+=beaconAmbient(local,uBeacon.z);
      tint.rgb=mix(tint.rgb,vec3(.71,.91,.94),min(.88,wave.w*.88));
      float warm=uBeacon.z*pow(max(0.,dot(normal,normalize(normalize(lantern)+eye))),72.);
      tint.rgb+=vec3(.26,.14,.049)*warm*smoothstep(1.9,3.9,length(local))*
        (1.-smoothstep(28.,178.,dot(lantern,lantern)/(.37*.37)));
      tint.rgb+=(reflectedLamp(p.xz,uBuoys[0],surface.yz,glint)+reflectedLamp(p.xz,uBuoys[1],surface.yz,glint))*uBuoyGain;
#ifdef IKI_REFERENCE_WATER
      if (openWater) {
        float fog = .68*smoothstep(5.8,23.,length(p.xz));
        tint.rgb=mix(tint.rgb,vec3(.062,.099,.156),fog);
      }
#endif
    } else if (mode==4.) tint.a*=smoothstep(.14,.36,surface.x+.09*surface.y);

  }
#ifdef IKI_REFERENCE_WATER
  if (mode==2.) {
    const float sceneScale=${IKI_SCALE.toFixed(2)};
    vec2 local=(p.xz-rockCentre)/sceneScale;
    float phase=fract(fract(local.x*53.1+local.y*37.3)+uTime*.78);
    float crest=sin(phase*3.14159265);
    p.xz=rockCentre+(p.xz-rockCentre)*(.95+phase*.16);
    p.y+=seaSurface(p.xz).x+.63*sceneScale*crest;
    tint.a*=uStillWater ? 0. : crest;
  }
#endif
  if (mode>=6. && mode<=8.) {
    mat4 motion=uFloat[floatIndex];
    p=(motion*vec4(p,1.)).xyz;
    basis=mat3(motion);
    float emitter=loadData(idx+3).x;
    if (emitter==1.) tint.rgb=mix(vec3(.12,.15,.15),tint.rgb,uBuoyGain);
    else if (emitter==2.) tint.a*=uBuoyGain;
  }
  if (mode==0. || mode==6. || mode==7.) {
    tint.rgb+=beaconAmbient((p.xz-rockCentre)/${IKI_SCALE.toFixed(2)},uBeacon.z)*.65;
  }
  if (mode>=10.) {
    const float sceneScale=${IKI_SCALE.toFixed(2)};
    vec2 samplePosition=p.xz*vec2(6.9,8.6)/uRadii+vec2(0.,2.1);
    float phase=fract(uTime*(.95+.48*fract(samplePosition.x*17.83))+
      fract(sin(dot(samplePosition,vec2(32.27,86.93)))*17241.17));
    if (mode==23.) {
      if (phase>.24) { gl_Position=vec4(2.,2.,2.,1.); return; }
      p.y=-.088+seaSurface(p.xz).x+sin(phase*13.09)*.12*sceneScale;
      tint.a*=1.-phase*3.8;
    } else {
      float angle=(mode-10.)*.48332195;
      float radius=(.035+phase*(.17+.16*fract(samplePosition.y*13.63)))*sceneScale;
      p.xz+=radius*vec2(cos(angle),sin(angle));
      float surfaceHeight=seaSurface(p.xz).x+impactWave(p.xz,uWave[0]).x+impactWave(p.xz,uWave[1]).x;
      p.y=-.063+surfaceHeight;
      tint.a*=smoothstep(0.,.12,phase)*(1.-smoothstep(.26,.98,phase));
    }
  } else if (mode==9.) {
    const float sceneScale=${IKI_SCALE.toFixed(2)};
    p.y=mod(a.y-uTime*(5.+2.*fract(a.x*9.16))*sceneScale,8.*sceneScale);
    p.x+=(p.y-4.*sceneScale)*.07;
  }
  vec4 view=viewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*view;
  if (clip.w<=0.) { gl_Position=vec4(2.,2.,2.,1.); return; }
  vOffset=corner*2.75;
  vPigment=tint;
  vec2 axes=vec2(abs(projectionMatrix[0][0]),abs(projectionMatrix[1][1]))*uBuffer*.5/clip.w;
  vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
  vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
  vec3 back=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  vec2 perspective=-projectionMatrix[2][3]*view.xy/clip.w;
  right+=perspective.x*back;
  up+=perspective.y*back;
  vec3 dx=(right*basis)*sigma*axes.x,dy=(up*basis)*sigma*axes.y;
  float xx=dot(dx,dx),yy=dot(dy,dy),xy=dot(dx,dy),mean=(xx+yy)*.5;
  vec2 delta=vec2((xx-yy)*.5,xy);
  float span=length(delta),angle=.5*atan(delta.y,delta.x+1e-8);
  vec2 major=vec2(cos(angle),sin(angle)),minor=vec2(-major.y,major.x);
  vec2 variance=sqrt(max(vec2(mean+span,mean-span),vec2(0.))+.11);
  vec2 screen=major*variance.x*vOffset.x+minor*variance.y*vOffset.y;
  gl_Position=clip+vec4(screen*2./uBuffer*clip.w,0.,0.);
}
`
const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vOffset;
in vec4 vPigment;
in float vSquare;

uniform vec2 uBuffer;
out vec4 outColor;

void main() {
  float r2=dot(vOffset,vOffset);
  float edge=max(abs(vOffset.x),abs(vOffset.y));
  r2=mix(r2,edge*edge,vSquare*.80);
  if (r2>7.56) discard;
  float alpha=min(.985,vPigment.a*exp(-.51*pow(r2,1.09)));
  if (alpha<.014) discard;
  outColor=vec4(pow(clamp(vPigment.rgb,0.,1.),vec3(2.2))*alpha,alpha);
}
`

export type SeaBoardData = ReturnType<typeof buildSeaBoard>
type ReferenceWater = (board: SeaBoardData, width: number, length: number) => SeaBoardData
export type SeaSurfaceProps = {
  radii: [number, number]; reducedMotion: boolean; trial?: IkiTrial; defeatedAt?: number; rain?: boolean
  beamReach?: RefObject<number>
  occupiedBerths?: number
}

function makeSurface(width: number, length: number, referenceWater?: ReferenceWater) {
  const rafts = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => {
    const { position: [x, , z], yaw } = seaActorTransform(index)
    return [x, z, yaw]
  })
  const berths = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => {
    const { position: [x, , z], rotation } = tableSlotTransform(index)
    return [x, z, rotation[2]]
  })
  const board = buildSeaBoard([width, length], rafts, seaBuoyPositions, IKI_ORIGIN, berths)
  const data = referenceWater ? referenceWater(board,width,length) : board
  const count = data.centers.length / 3
  const height = Math.ceil(count * 4 / dataWidth)
  const texels = new Float32Array(dataWidth * height * 4)
  for (let i = 0; i < count; i++) {
    texels.set(data.centers.subarray(i * 3, i * 3 + 3), i * 16)
    texels[i * 16 + 3] = data.modes[i]
    texels.set(data.radii.subarray(i * 3, i * 3 + 3), i * 16 + 4)
    texels.set(data.pigments.subarray(i * 4, i * 4 + 4), i * 16 + 8)
    texels.set(data.anchors.subarray(i * 3, i * 3 + 3), i * 16 + 12)
  }
  const texture = new DataTexture(texels, dataWidth, height, RGBAFormat, FloatType)
  texture.minFilter = texture.magFilter = NearestFilter
  texture.needsUpdate = true
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const solidIndices: number[] = [], rainIndices: number[] = []
  for (let i=0;i<count;i++) (data.modes[i] < 9 ? solidIndices : rainIndices).push(i)
  const order = new InstancedBufferAttribute(Float32Array.from(solidIndices), 1)
  order.setUsage(DynamicDrawUsage)
  geometry.setAttribute('order', order)
  geometry.instanceCount = solidIndices.length
  const rainGeometry = new InstancedBufferGeometry()
  rainGeometry.index = geometry.index
  rainGeometry.setAttribute('corner',geometry.getAttribute('corner'))
  rainGeometry.setAttribute('order',new InstancedBufferAttribute(Float32Array.from(rainIndices),1))
  rainGeometry.instanceCount = rainIndices.length
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, transparent: true, depthWrite: true,
    ...(referenceWater && { defines: { IKI_REFERENCE_WATER: 1 } }),
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uData: { value: texture }, uBuffer: { value: new Vector2(640, 480) }, uTime: { value: 0 },
      uRadii: { value: new Vector2(width, length) },
      uFloat: { value: [] }, uShape: { value: 0 }, uRain: { value: false }, ...(referenceWater && { uStillWater: { value: false } }), uWave: { value: [new Vector4(), new Vector4()] }, uBeacon: { value: new Vector3(1, 0, 1) },
      uBuoys: { value: seaBuoyPositions.map(([x, z]) => new Vector2(x, z)) },
      uBuoyGain: { value: 1 }, uBeamDistance: { value: BEACON_REACH * IKI_SCALE }, uOccupiedBerths: { value: 0 },
      uMoon: { value: new Vector4(-.49,.32,.81,1) },
    },
  })
  const rainMaterial=material.clone()
  rainMaterial.depthWrite=false
  rainMaterial.uniforms=material.uniforms
  const sizes = new Uint32Array(4096), keys = new Uint16Array(count)
  const direction = new Vector3(), last = new Vector3(2, 2, 2)
  function sort(camera: Camera) {
    camera.getWorldDirection(direction)
    if (last.distanceToSquared(direction) < .00004) return
    last.copy(direction)
    sizes.fill(0)
    for (const i of solidIndices) {
      const at = i * 3
      const depth = direction.x * data.centers[at] + direction.y * data.centers[at + 1] + direction.z * data.centers[at + 2]
      const key = Math.min(4095, Math.max(0, 2048 + Math.floor(depth * 240)))
      keys[i] = key
      sizes[key]++
    }
    let start = 0
    for (let i = sizes.length - 1; i >= 0; i--) {
      const size = sizes[i]
      sizes[i] = start
      start += size
    }
    for (const i of solidIndices) order.array[sizes[keys[i]]++] = i
    order.needsUpdate = true
  }
  return { geometry, material, texture, sort, rainMaterial, rainGeometry }
}

export function SeaSplatSurface({ radii, reducedMotion, trial, defeatedAt, rain = false, referenceWater, beamReach, occupiedBerths = 0 }: SeaSurfaceProps & {
  referenceWater?: ReferenceWater
}) {
  const [width, length] = radii
  const surface = useMemo(() => makeSurface(width, length, referenceWater), [width, length, referenceWater])
  const floats = useSeaFloats()
  const viewport = useMemo(() => new Vector4(), [])
  const contacts = useMemo(() => trial?.move === 'dive' ? ikiDiveWaterContacts() : trial?.move === 'intro' ? [introWaterContact] : [], [trial?.move])
  useFrame(({ clock, camera }) => {
    const uniforms = surface.material.uniforms
    uniforms.uFloat.value = floats
    const cfg=getDevRenderSettings()
    uniforms.uShape.value = SHAPE_INDEX[cfg.splatShape]
    uniforms.uOccupiedBerths.value = occupiedBerths
    uniforms.uRain.value = rain && !reducedMotion
    if (referenceWater) uniforms.uStillWater.value = reducedMotion
    uniforms.uTime.value = reducedMotion ? 0 : clock.elapsedTime
    const bearing = beaconBearing(uniforms.uTime.value)
    const now = performance.now()
    const light = defeatedAt === undefined ? 1 : Math.max(0, Math.min(1, (2.08 - (now - defeatedAt) / 1000) / .21))
    uniforms.uBeacon.value.set(Math.cos(bearing), Math.sin(bearing), light*cfg.beacon)
    uniforms.uBuoyGain.value = cfg.buoyLights
    const azimuth=cfg.lightAzimuth*Math.PI/180,elevation=cfg.lightElevation*Math.PI/180
    const spread=Math.cos(elevation),neutralSpread=Math.cos(44*Math.PI/180),neutralAzimuth=-28*Math.PI/180
    uniforms.uMoon.value.set(-.49+spread*Math.sin(azimuth)-neutralSpread*Math.sin(neutralAzimuth),
      .32+Math.sin(elevation)-Math.sin(44*Math.PI/180),.81+spread*Math.cos(azimuth)-neutralSpread*Math.cos(neutralAzimuth),
      cfg.keyIntensity/1.14)
    const waves: Vector4[] = uniforms.uWave.value
    let used = 0
    if (trial && !reducedMotion) {
      const elapsed = (now - trial.at) / 1000
      for (const contact of contacts) {
        const age = elapsed - contact.at
        if (age >= 0 && age < 2.5 && used < waves.length)
          waves[used++].set(contact.x, contact.z, age, contact.strength)
      }
    }
    while (used < waves.length) waves[used++].w = 0
    surface.sort(camera)
  }, -2)
  useFrame(() => { surface.material.uniforms.uBeamDistance.value=(beamReach?.current ?? BEACON_REACH)*IKI_SCALE })
  useEffect(() => () => {
    surface.geometry.dispose()
    surface.material.dispose()
    surface.texture.dispose()
    surface.rainGeometry.dispose()
    surface.rainMaterial.dispose()
  }, [surface])
  return (<>
    <mesh name={referenceWater ? "Iki-Turso.html – vesiefektin koeversio" : "Myrskymeren gaussiset aallot ja poijut"} frustumCulled={false}
      geometry={surface.geometry} material={surface.material}
      onBeforeRender={(gl) => {
        gl.getCurrentViewport(viewport)
        surface.material.uniforms.uBuffer.value.set(viewport.z, viewport.w)
      }} />
    {rain && !reducedMotion && <mesh name="Sade ja pisararenkaat" geometry={surface.rainGeometry} material={surface.rainMaterial} renderOrder={2} frustumCulled={false} />}
  </>)
}
