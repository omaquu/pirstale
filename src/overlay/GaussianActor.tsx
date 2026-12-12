import { orderedDitherGLSL } from './artPalette'
import { ArenaArtLayer, isVisibleInScene, useArtContents, type ArenaLayer } from './ArenaArtLayer'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { getDevRenderSettings, SHAPE_INDEX } from './devRenderSettings'
import {
  Color, CustomBlending, DataTexture, DynamicDrawUsage, Float32BufferAttribute, FloatType, GLSL3,
  InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, NearestFilter, OneFactor,
  OneMinusSrcAlphaFactor, RawShaderMaterial, RGBAFormat, Vector2, Vector3, Vector4,
  type Group, type Mesh,
} from 'three'

export type GaussianModel = {
  points: Float32Array
  skin: Float32Array
  jointCount: number
  rotations?: Float32Array
  normals?: Float32Array
  shapes?: Uint8Array
}
type PoseSampler = (pose: Float32Array, time: number) => void
export type SplatLight = { position: readonly [number,number,number]; color: string; power: number; radius: number }
type LightPair = readonly [SplatLight,SplatLight]
const dataWidth = 1024
const vertexShader = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 corner;
in float order;
uniform sampler2D uData;
uniform sampler2D uPose;
uniform mat4 modelViewMatrix;
uniform mat4 modelMatrix;
uniform vec3 uLightDirection;
uniform vec3 uLightLevels;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform bool uSea;
out vec2 vOffset;
out vec4 vPigment;
out float vLight;
flat out float vSquare;
uniform int uShapeMode;
#ifdef SCENE_LIGHTS
uniform vec3 uLocalPosition[2];
uniform vec3 uLocalColor[2];
uniform vec2 uLocalRange;
out vec3 vLocalLight;
#endif
vec4 loadData(int i) {
  return texelFetch(uData,ivec2(i%1024,i/1024),0);
}
vec3 bone(int column,int j,float w) {
  vec3 first=texelFetch(uPose,ivec2(column,j),0).xyz;
  if (w<.00001) return first;
  return mix(first,texelFetch(uPose,ivec2(column,j+1),0).xyz,w);
}
mat3 rotation(vec4 q) {
  vec3 x=vec3(1.,0.,0.),y=vec3(0.,1.,0.),z=vec3(0.,0.,1.);
  return mat3(x+2.*cross(q.xyz,cross(q.xyz,x)+q.w*x),
              y+2.*cross(q.xyz,cross(q.xyz,y)+q.w*y),
              z+2.*cross(q.xyz,cross(q.xyz,z)+q.w*z));
}
vec2 projectAxis(vec4 clip,vec3 axis) {
  vec4 delta=projectionMatrix*modelViewMatrix*vec4(axis,0.);
  return (delta.xy-clip.xy/clip.w*delta.w)/clip.w*uBuffer*.5;
}
void main() {
  int idx=int(order+.5)*4;
  vec4 a=loadData(idx),shape=loadData(idx+1);
  bool authoredSquare=a.w<0.;
  vSquare=(uShapeMode==1 || (uShapeMode==0 && authoredSquare)) ? 1. : 0.;
  if (authoredSquare) a.w=-a.w-1.;
  vec3 p=a.xyz;
  mat3 basis=mat3(1.);
  int j=int(shape.w);
  if (j>0) {
    float w=fract(shape.w);
    basis=mat3(bone(0,j,w),bone(1,j,w),bone(2,j,w));
    p=basis*p+bone(3,j,w);
  }
  mat3 jointBasis=basis;
  basis*=rotation(loadData(idx+3));
  vPigment=loadData(idx+2);
  vLight=1.;
  {
    float packed=a.w-1.;
    vec2 f=vec2(mod(packed,256.),floor(packed/256.))/255.*2.-1.;
    vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));
    n.xy+=mix(vec2(max(-n.z,0.)),vec2(-max(-n.z,0.)),step(vec2(0.),n.xy));
    vec3 surfaceNormal;
    if (a.w>0.) {
      surfaceNormal=jointBasis*n;
    } else {
      vec3 axis=shape.x<=min(shape.y,shape.z) ? basis[0] : shape.y<=shape.z ? basis[1] : basis[2];
      surfaceNormal=dot(mat3(modelViewMatrix)*axis,vec3(0.,0.,1.))<0. ? -axis : axis;
    }
    vec3 normal=normalize(mat3(modelMatrix)*surfaceNormal);
    vec3 toView=normalize(transpose(mat3(modelViewMatrix))*vec3(0.,0.,1.));
    float diffuse=max(0.,dot(normal,uLightDirection));
    float rim=pow(1.-abs(dot(normal,normalize(mat3(modelMatrix)*toView))),2.)*
      max(0.,dot(normal,vec3(.52,.38,-.76)));
    vLight=.37+.46*uLightLevels.y+(.19+.58*diffuse)*uLightLevels.x+.82*rim*uLightLevels.z;
#ifdef SCENE_LIGHTS
    vec3 worldPos=(modelMatrix*vec4(p,1.)).xyz;
    vLocalLight=vec3(0.);
    for (int i=0;i<2;++i) {
      vec3 ray=uLocalPosition[i]-worldPos;
      float distanceToLight=length(ray);
      float falloff=1.-smoothstep(.06,uLocalRange[i],distanceToLight);
      float facing=max(0.,dot(normal,ray/max(.04,distanceToLight)));
      vLocalLight += uLocalColor[i]*falloff*(.19+.81*facing);
    }
#endif
  }
  if (uSea && j>0) vPigment.a*=smoothstep(-.30,-.025,p.y);
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
#ifdef SOLID_SURFACE
  vOffset=corner*1.25;
#else
  vOffset=corner*2.75;
#endif
  if (clip.w<=0. || vPigment.a<.012) { gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 x=projectAxis(clip,basis[0]*shape.x);
  vec2 y=projectAxis(clip,basis[1]*shape.y);
  vec2 z=projectAxis(clip,basis[2]*shape.z);
  vec3 dx=vec3(x.x,y.x,z.x),dy=vec3(x.y,y.y,z.y);
  float xx=dot(dx,dx),yy=dot(dy,dy),xy=dot(dx,dy),mean=(xx+yy)*.5;
  vec2 delta=vec2((xx-yy)*.5,xy);
  float span=length(delta),angle=.5*atan(delta.y,delta.x+1e-8);
  vec2 major=vec2(cos(angle),sin(angle)),minor=vec2(-major.y,major.x);
#ifdef SOLID_SURFACE
  vec2 variance=sqrt(max(vec2(mean+span,mean-span),vec2(0.))+.045);
#else
  vec2 variance=sqrt(max(vec2(mean+span,mean-span),vec2(0.))+.16);
#endif
  vec2 screen=major*variance.x*vOffset.x+minor*variance.y*vOffset.y;
  gl_Position=clip+vec4(screen*2./uBuffer*clip.w,0.,0.);
}
`
const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vOffset;
in vec4 vPigment;
in float vLight;
flat in float vSquare;
uniform float uDither;
uniform float uVenom;
uniform float uFrost;
uniform vec2 uBuffer;
uniform bool uSea;
#ifdef SCENE_LIGHTS
in vec3 vLocalLight;
#endif
out vec4 outColor;
${orderedDitherGLSL}
void main() {
  vec2 q=abs(vOffset);
  float r2=mix(dot(q,q),pow(pow(q.x,6.)+pow(q.y,6.),1./3.),vSquare);
#ifdef SOLID_SURFACE
  if (r2>1.46) discard;
  float alpha=1.;
#else
  if (r2>7.56) discard;
  float alpha=min(.985,vPigment.a*exp(-.49*pow(r2,1.13)));
  if (alpha<.014) discard;
#endif
  float raster=uSea?min(.67,520./uBuffer.y):.66;
  vec3 color=vPigment.rgb;
  if (uVenom>0.) {
    float luminance=dot(color,vec3(.2126,.7152,.0722));
    color=mix(color,vec3(.19,.91,.29)*(.62+.38*luminance),uVenom);
  }
  if (uFrost>0.) {
    float luminance=dot(color,vec3(.2126,.7152,.0722));
    vec3 iceTint=mix(vec3(.32,.78,1.0),vec3(.88,.97,1.0),clamp(luminance*1.15,0.,1.));
    color=mix(color,iceTint,uFrost);
  }
  if (uDither>0.) color=orderedPigment(color,floor(gl_FragCoord.xy*raster),uDither,.46);
  vec3 light=vec3(vLight);
#ifdef SCENE_LIGHTS
  light=light*.70+vLocalLight;
#endif
  outColor=vec4(pow(color,vec3(2.2))*alpha*light,alpha);
}
`
// Clean solid-core depth stamp drawn right AFTER soft alpha-blended splats: writes smooth depth
// to ArenaArtLayer's tDepth without ever letting faint 1% outer halos punch holes or Z-fight!
const depthStampFragmentShader = /* glsl */ `
precision highp float;
in vec2 vOffset;
in vec4 vPigment;
flat in float vSquare;
out vec4 outColor;
void main() {
  vec2 q=abs(vOffset);
  float r2=mix(dot(q,q),pow(pow(q.x,6.)+pow(q.y,6.),1./3.),vSquare);
  if (r2>1.35) discard;
  float alpha=min(.985,vPigment.a*exp(-.49*pow(r2,1.13)));
  if (alpha<.38) discard;
  outColor=vec4(0.);
}
`

function makeCloud(data: GaussianModel, sea: boolean, solidSurface: boolean, lights?: LightPair) {
  const { points, skin, rotations, normals, shapes, jointCount } = data
  const count = skin.length
  const height = Math.ceil(count * 4 / dataWidth)
  const texels = new Float32Array(dataWidth * height * 4)
  for (let i = 0; i < count; i++) {
    const p = i * 10, t = i * 16
    texels.set(points.subarray(p, p + 3), t)
    if (normals) {
      const [x, y, z] = normals.subarray(i * 3, i * 3 + 3)
      const sum = Math.abs(x) + Math.abs(y) + Math.abs(z)
      if (sum) {
        const octX = z >= 0 ? x / sum : (1 - Math.abs(y / sum)) * (x < 0 ? -1 : 1)
        const octY = z >= 0 ? y / sum : (1 - Math.abs(x / sum)) * (y < 0 ? -1 : 1)
        texels[t + 3] = 1 + Math.round((octX + 1) * 127.5) + 256 * Math.round((octY + 1) * 127.5)
      }
    }
    if (shapes?.[i]) texels[t + 3] = -1 - texels[t + 3]
    texels.set(points.subarray(p + 3, p + 6), t + 4)
    texels[t + 7] = skin[i]
    texels.set(points.subarray(p + 6, p + 10), t + 8)
    if (rotations) texels.set(rotations.subarray(i * 4, i * 4 + 4), t + 12)
    else texels[t + 15] = 1
  }
  const pose = new Float32Array(jointCount * 16)
  for (let i = 0; i < jointCount; i++) for (let k = 0; k < 4; k++) pose[i * 16 + k * 5] = 1
  const texture = new DataTexture(texels, dataWidth, height, RGBAFormat, FloatType)
  const bones = new DataTexture(pose, 4, jointCount, RGBAFormat, FloatType)
  for (const tex of [texture, bones]) {
    tex.minFilter = tex.magFilter = NearestFilter
    tex.needsUpdate = true
  }
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const order = new InstancedBufferAttribute(solidSurface ? Float32Array.from({ length: count }, (_,i) => i) : new Float32Array(count), 1)
  order.setUsage(DynamicDrawUsage)
  geometry.setAttribute('order', order)
  geometry.instanceCount = count
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, transparent: !solidSurface, depthWrite: solidSurface,
    defines: { ...(solidSurface && { SOLID_SURFACE: 1 }), ...(lights && { SCENE_LIGHTS: 1 }) },
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uData: { value: texture }, uShapeMode: { value: 0 }, uPose: { value: bones },
      uLightDirection: { value: new Vector3() }, uLightLevels: { value: new Vector3() },
      uBuffer: { value: new Vector2(640, 480) }, uSea: { value: sea }, uDither: { value: 0 }, uVenom: { value: 0 }, uFrost: { value: 0 },
      ...(lights && {
        uLocalPosition: { value: lights.map(light=>new Vector3(...light.position)) },
        uLocalColor: { value: lights.map(light=>new Color(light.color).multiplyScalar(light.power)) },
        uLocalRange: { value: new Vector2(lights[0].radius,lights[1].radius) },
      }),
    },
  })
  const depthMaterial = solidSurface ? undefined : new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader: depthStampFragmentShader,
    transparent: false, colorWrite: false, depthWrite: true, depthTest: true,
    defines: { ...(lights && { SCENE_LIGHTS: 1 }) },
    uniforms: material.uniforms,
  })
  const counts = new Uint32Array(4096), keys = new Uint16Array(count), projected = new Float32Array(jointCount * 4)
  const lastProjection = new Float32Array(jointCount * 4).fill(Infinity)
  function sort(view: Matrix4) {
    const m = view.elements, x = -m[2], y = -m[6], z = -m[10]
    for (let i = 0; i < projected.length; i++) {
      const j = i * 4
      projected[i] = x * pose[j] + y * pose[j + 1] + z * pose[j + 2]
    }
    // A common translation along the view axis cannot change the drawing order.
    // Quantize only the decision to sort; the splats themselves retain their full precision.
    const translation = projected[3]
    let changed = false
    for (let i = 0; i < projected.length; i++) {
      if (i % 4 === 3) projected[i] -= translation
      if (Math.abs(projected[i] - lastProjection[i]) > .00045) changed = true
    }
    if (!changed) return
    lastProjection.set(projected)
    counts.fill(0)
    for (let i = 0; i < count; i++) {
      const p = i * 10, joint = Math.floor(skin[i]), j = joint * 4, w = skin[i] - joint
      const px = points[p], py = points[p + 1], pz = points[p + 2]
      let depth = projected[j] * px + projected[j + 1] * py + projected[j + 2] * pz + projected[j + 3]
      if (w > .00001) depth += w * (projected[j + 4] * px + projected[j + 5] * py + projected[j + 6] * pz + projected[j + 7] - depth)
      const key = Math.min(4095, Math.max(0, 2048 + Math.floor(depth * (sea ? 144 : 410))))
      keys[i] = key
      counts[key]++
    }
    let at = 0
    for (let i = counts.length - 1; i >= 0; i--) {
      const size = counts[i]
      counts[i] = at
      at += size
    }
    for (let i = 0; i < count; i++) order.array[counts[keys[i]]++] = i
    order.needsUpdate = true
  }
  return { geometry, material, depthMaterial, texture, pose, bones, sort }
}

export function GaussianActor({ data, position, yaw = 0, scale, sample, sea = false, dither = .06, name, solidSurface = false, lights, artLayer = 'boss', renderOrder = artLayer === 'table' ? 1 : 4, venom, frost, usePlayerSettings = false }: {
  data: GaussianModel
  position: readonly [number, number, number]
  yaw?: number
  scale: number
  sample: PoseSampler
  sea?: boolean
  dither?: number | (() => number)
  name: string
  solidSurface?: boolean
  lights?: LightPair
  artLayer?: ArenaLayer | false
  renderOrder?: number
  venom?: () => number
  frost?: () => number
  usePlayerSettings?: boolean
}) {
  const batched = useArtContents()
  const root = useRef<Group>(null)
  const colorMesh = useRef<Mesh>(null)
  const depthMesh = useRef<Mesh>(null)
  const cloud = useMemo(() => makeCloud(data, sea, solidSurface, lights), [data, sea, solidSurface, lights])
  const view = useMemo(() => new Matrix4(), [])
  const worldPos = useMemo(() => new Vector3(), [])
  const viewport = useMemo(() => new Vector4(), [])
  const lastSort = useRef(-Infinity)
  const sortedView = useMemo(() => new Matrix4(), [])
  const needsDepthStamp = !solidSurface && Boolean(artLayer || batched)
  useFrame(({ camera, clock }) => {
    if (!root.current || !isVisibleInScene(root.current)) return
    root.current.updateWorldMatrix(true, false)
    camera.updateWorldMatrix(true, false)
    sample(cloud.pose, clock.elapsedTime)
    cloud.material.uniforms.uVenom.value = venom?.() ?? 0
    cloud.material.uniforms.uFrost.value = frost?.() ?? 0
    cloud.material.uniforms.uDither.value = artLayer || batched ? 0 : Math.max(0, Math.min(1, typeof dither === 'function' ? dither() : dither))
    cloud.bones.needsUpdate = true
    {
      const settings = getDevRenderSettings()
      const shape = usePlayerSettings ? settings.playerSplatShape : settings.splatShape
      cloud.material.uniforms.uShapeMode.value = SHAPE_INDEX[shape] ?? 0
      const azimuth = settings.lightAzimuth * Math.PI / 180
      const elevation = settings.lightElevation * Math.PI / 180
      const spread = Math.cos(elevation)
      cloud.material.uniforms.uLightDirection.value.set(
        spread * Math.sin(azimuth), Math.max(2.4 / 9.5, Math.sin(elevation)), spread * Math.cos(azimuth),
      ).normalize()
      cloud.material.uniforms.uLightLevels.value.set(settings.keyIntensity, settings.ambientFill, settings.rimIntensity)
    }
    if (needsDepthStamp && colorMesh.current && depthMesh.current) {
      // Back-to-front per-actor ordering: farther actors (more negative view-Z) draw first,
      // followed immediately by their solid-core depth stamp so closer actors blend cleanly in front!
      worldPos.setFromMatrixPosition(root.current.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const baseOrder = 2000 + Math.round(worldPos.z * 40) * 2
      colorMesh.current.renderOrder = baseOrder
      depthMesh.current.renderOrder = baseOrder + 1
    }
    if (!solidSurface && clock.elapsedTime - lastSort.current >= 1 / 28) {
      view.multiplyMatrices(camera.matrixWorldInverse, root.current.matrixWorld)
      if (data.jointCount > 1 || !sortedView.equals(view) || !Number.isFinite(lastSort.current)) {
        cloud.sort(view)
        sortedView.copy(view)
      }
      lastSort.current = clock.elapsedTime
    }
  }, -1)
  useEffect(() => () => {
    lastSort.current = -Infinity
    cloud.geometry.dispose()
    cloud.material.dispose()
    cloud.depthMaterial?.dispose()
    cloud.texture.dispose()
    cloud.bones.dispose()
  }, [cloud])
  const surface = <>
    <mesh ref={colorMesh} geometry={cloud.geometry} material={cloud.material} frustumCulled={false} renderOrder={renderOrder}
      material-depthWrite={solidSurface}
      onBeforeRender={(gl) => {
        gl.getCurrentViewport(viewport)
        cloud.material.uniforms.uBuffer.value.set(viewport.z, viewport.w)
      }} />
    {needsDepthStamp && cloud.depthMaterial && (
      <mesh ref={depthMesh} geometry={cloud.geometry} material={cloud.depthMaterial} frustumCulled={false} renderOrder={renderOrder + 1}
        onBeforeRender={(gl) => {
          gl.getCurrentViewport(viewport)
          cloud.material.uniforms.uBuffer.value.set(viewport.z, viewport.w)
        }} />
    )}
  </>
  return <group ref={root} name={name} position={position} rotation-y={yaw} scale={scale}>
    {artLayer && !batched ? <ArenaArtLayer kind={artLayer} renderOrder={renderOrder} solidSurface={artLayer !== 'table'}>{surface}</ArenaArtLayer> : surface}
  </group>
}
