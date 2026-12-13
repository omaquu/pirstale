import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Vector4, type Group } from 'three'
import { GaussianActor, type GaussianModel } from '../GaussianActor'
import { beaconBearing, chestRiseEnd, clips, fallTiming, seaChestLid } from './cinematic.js'
import { BEACON_REACH } from './beaconOcclusion.js'
import { getDevRenderSettings } from '../devRenderSettings'
import { getIkiRig, IKI_ORIGIN, IKI_SCALE } from './rig'

type ModeLayer = 'weather' | 'fracture' | 'treasure'
const identity = (pose: Float32Array) => {
  pose[0] = pose[5] = pose[10] = pose[15] = 1
}
const ageOf = (start?: number) => start !== undefined && Number.isFinite(start)
  ? Math.max(0, (performance.now() - start) / 1000) : -1

export function selectCloud(mode: number): GaussianModel {
  const rig = getIkiRig()
  const points: number[] = [], bones: number[] = [], normals: number[] = []
  const shapes: number[]=[]
  for (let i = 0; i < rig.skin.length; i++) {
    if (rig.modes[i] !== mode) continue
    points.push(...rig.points.subarray(i * 10, i * 10 + 10))
    bones.push(rig.skin[i])
    shapes.push(rig.shapes[i])
    normals.push(...rig.normals.subarray(i * 3, i * 3 + 3))
  }
  return { points: Float32Array.from(points), skin: Float32Array.from(bones),
    shapes: Uint8Array.from(shapes), normals: Float32Array.from(normals), jointCount: mode === 10 ? 1 : rig.jointCount }
}

function makeLayer(layer: ModeLayer) {
  const rig = getIkiRig()
  const seed: number[] = [], shape: number[] = [], tint: number[] = []
  const modes = layer === 'weather' ? [2,3,15] : layer === 'treasure' ? [12] : [8, 11, 13]
  for (let i = 0; i < rig.modes.length; i++) {
    const mode = rig.modes[i]
    if (!modes.includes(mode)) continue
    const base = i * 10
    seed.push(...rig.points.subarray(base, base + 3), mode)
    shape.push(...rig.points.subarray(base + 3, base + 6))
    tint.push(...rig.points.subarray(base + 6, base + 10))
  }
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from(seed), 4))
  geometry.setAttribute('sigma', new InstancedBufferAttribute(Float32Array.from(shape), 3))
  geometry.setAttribute('pigment', new InstancedBufferAttribute(Float32Array.from(tint), 4))
  geometry.instanceCount = seed.length / 4
  return geometry
}

const vertex = /* glsl */ `
attribute vec2 corner;
attribute vec4 seed;
attribute vec3 sigma;
attribute vec4 pigment;
uniform vec4 viewport;
uniform float time;
uniform float film;
uniform vec4 impact;
uniform float beamReach, beamAngle, lampGain;
varying vec2 offset;
varying vec4 tint;

float seaHeight(vec2 p) {
  float crest=sin(dot(vec2(.52,.83),p)-time*1.44);
  return .62*(.235*crest+.092*crest*crest-.046+
    .10*sin(dot(vec2(-1.69,1.24),p)-time*2.01)+.031*sin(dot(vec2(2.84,1.59),p)+time*2.57));
}
void main() {
  vec3 p=seed.xyz;
  float mode=seed.w;
  tint=pigment;
  offset=corner*2.75;
  gl_Position=vec4(2.,2.,2.,1.);
  if(mode==2.) {
    float phase=fract(fract(p.x*53.1+p.z*37.3)+time*.78);
    p.y+=.63*sin(phase*3.14159);
    p.xz*=.95+phase*.16;
    tint.a*=sin(phase*3.14159);
  } else if (mode==3.) {
    tint.a*=lampGain*(1.-smoothstep(beamReach-.23,beamReach+.06,p.x));
    float c=cos(beamAngle),s=sin(beamAngle);
    p.xz=mat2(c,s,-s,c)*p.xz;
  } else if (mode==15.) {
    tint.a*=lampGain;
  } else if(mode==8.) {
    float age=film-impact.z-p.y;
    if(age<0. || age>1.23) return;
    float power=2.2+fract(sin(dot(p,vec3(63.18,46.32,93.17)))*34718.9)*2.95;
    p=vec3(impact.x,0.,impact.y)+vec3(p.x,0.,p.z)*(.28+2.42*age)*impact.w;
    p.y+=max(.025,power*age-4.9*age*age)*impact.w+seaHeight(p.xz);
    tint.a*=(1.-smoothstep(.63,1.19,age))*smoothstep(0.,.075,age);
  } else if(mode==11.) {
    float age=film-1.87-p.y;
    if(age<0. || age>1.58) return;
    float force=fract(sin(dot(p,vec3(57.34,88.76,32.04)))*41727.09);
    p=vec3(p.x*(.76+age*(.86+force*3.1)),3.12+sin(p.x*6.2)*.14+
      age*(1.2+force*2.45)-4.8*age*age,p.z*(.76+age*(.86+force*3.1)));
    if(p.y<seaHeight(p.xz)-.18) return;
    tint.a*=(1.-smoothstep(.91,1.58,age))*smoothstep(0.,.07,age);
  } else if(mode==12.) {
    float glint=fract(film*.65+fract(dot(p,vec3(17.48,22.67,9.51))));
    p.y+=glint*.26;
    tint.a*=smoothstep(5.65,6.32,film)*pow(sin(glint*3.14159),4.)*.67;
  } else if(mode==13.) {
    tint.a*=smoothstep(1.03,1.73,film)*(1.-smoothstep(1.87,2.04,film));
  }
  if(tint.a<.014) return;
  vec4 view=modelViewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*view;
  if(clip.w<=0.) return;
  vec3 right=vec3(modelViewMatrix[0].x,modelViewMatrix[1].x,modelViewMatrix[2].x);
  vec3 up=vec3(modelViewMatrix[0].y,modelViewMatrix[1].y,modelViewMatrix[2].y);
  vec3 back=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
  vec2 perspective=-projectionMatrix[2][3]*view.xy/clip.w;
  vec3 dx=(right+perspective.x*back)*sigma*projectionMatrix[0][0]*viewport.z*.5/clip.w;
  vec3 dy=(up+perspective.y*back)*sigma*projectionMatrix[1][1]*viewport.w*.5/clip.w;
  float xx=dot(dx,dx), yy=dot(dy,dy), xy=dot(dx,dy);
  float mean=.5*(xx+yy), diff=.5*(xx-yy), span=length(vec2(diff,xy));
  float angle=.5*atan(xy,diff+1e-8);
  vec2 major=vec2(cos(angle),sin(angle)), minor=vec2(-major.y,major.x);
  vec2 radii=sqrt(max(vec2(mean+span,mean-span),vec2(0.))+.12);
  gl_Position=clip+vec4(2.*(major*radii.x*offset.x+minor*radii.y*offset.y)/viewport.zw*clip.w,0.,0.);
}
`
const fragment = /* glsl */ `
varying vec2 offset;
varying vec4 tint;
void main() {
  float r2=dot(offset,offset);
  if(r2>7.5625) discard;
  float alpha=min(.985,tint.a*exp(-.49*pow(r2,1.13)));
  if(alpha<.014) discard;
  gl_FragColor=vec4(pow(tint.rgb,vec3(2.2)),alpha);
}
`

export function IkiReferenceEffects({ layer, startedAt, reducedMotion = false, beam }: {
  layer: ModeLayer; startedAt?: number; reducedMotion?: boolean; beam?: RefObject<number>
}) {
  const geometry = useMemo(() => makeLayer(layer), [layer])
  const uniforms = useMemo(() => ({
    viewport: { value: new Vector4() }, time: { value: 0 }, film: { value: -1 }, impact: { value: new Vector4() },
    beamReach: { value: BEACON_REACH }, beamAngle: { value: .7 }, lampGain: { value: 1 },
  }), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(({ clock }) => {
    uniforms.time.value = reducedMotion ? 0 : clock.elapsedTime
    const age = ageOf(startedAt)
    uniforms.film.value = age
    uniforms.beamReach.value=beam?.current ?? BEACON_REACH
    uniforms.beamAngle.value=beaconBearing(uniforms.time.value)
    uniforms.lampGain.value=getDevRenderSettings().beacon*(age<0?1:Math.max(0,Math.min(1,(2.08-age)/.21)))
    const hits = clips.death.impacts
    const impact = age >= hits[1].time ? hits[1] : hits[0]
    uniforms.impact.value.set(impact.x, impact.z, impact.time, impact.strength)
  })
  return <mesh geometry={geometry} name={`Iki-Turso ${layer}`} frustumCulled={false}
    renderOrder={layer === 'weather' ? 6 : 5}
    onBeforeRender={gl => gl.getCurrentViewport(uniforms.viewport.value)}>
    <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms}
      transparent depthWrite={false} />
  </mesh>
}

const chestHingeY = 1.506
const chestHingeZ = -.198
let articulatedChest: GaussianModel | undefined

function getArticulatedChest() {
  if (articulatedChest) return articulatedChest
  const data = selectCloud(10)
  for (let i = 0; i < data.skin.length; i++) {
    const y = data.points[i * 10 + 1]
    const z = data.points[i * 10 + 2]
    const archedRoof = (data.normals?.[i * 3 + 1] ?? 0) > .01
    if (z < .564 && (archedRoof || y > 1.511)) data.skin[i] = 1
  }
  return articulatedChest = { ...data, jointCount: 2 }
}

export function IkiTreasureChest({ position = [0, 0, 0], scale = 1, lidAngle }: {
  position?: readonly [number, number, number]; scale?: number; lidAngle?: () => number
}) {
  const articulated = Boolean(lidAngle)
  const data = useMemo(() => articulated ? getArticulatedChest() : selectCloud(10), [articulated])
  const hinge = useMemo(() => new Matrix4(), [])
  const sample = (pose: Float32Array) => {
    identity(pose)
    if (!lidAngle) return
    const angle = -lidAngle()
    const s = Math.sin(angle), c = Math.cos(angle)
    hinge.makeRotationX(angle).setPosition(0, chestHingeY * (1 - c) + chestHingeZ * s,
      chestHingeZ * (1 - c) - chestHingeY * s).toArray(pose, 16)
  }
  return <GaussianActor name="Kullattu meripöydän arkku" data={data} position={position} scale={scale} sample={sample} />
}

export function IkiTreasure({ startedAt, position = IKI_ORIGIN, scale = IKI_SCALE }: {
  startedAt: number; position?: readonly [number, number, number]; scale?: number
}) {
  const group = useRef<Group>(null)
  const chest = useRef<Group>(null)
  useFrame(() => {
    if (!group.current || !chest.current) return
    const age = ageOf(startedAt)
    const f = Math.max(0, Math.min(1, (age - fallTiming.treasure) / (chestRiseEnd - fallTiming.treasure)))
    const bloom = f * f * (3 - 2 * f)
    group.current.visible = bloom > .002
    chest.current.position.y = -.47 * (1 - bloom)
  })
  return <group ref={group} visible={false} position={position} scale={scale} name="Myrskymeren aarrearkku">
    <group ref={chest}>
      <IkiTreasureChest lidAngle={() => seaChestLid(ageOf(startedAt))} />
    </group>
    <IkiReferenceEffects layer="treasure" startedAt={startedAt} />
  </group>
}
