// WebGL 2 Instanced Gaussian Splat Materials for Godzilla (Kaiju-Kuningas) Ruined City Raid Arena
// Features sequential electric cyan-blue Cherenkov atomic glow traveling up Godzilla's dorsal spines (`uAtomicCharge`)!

import {
  AdditiveBlending,
  Color,
  DataTexture,
  Float32BufferAttribute,
  FloatType,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  NearestFilter,
  RawShaderMaterial,
  RGBAFormat,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import type { KittDioramaCloud, SoftBucket, SolidBucket } from '../kitt/kittSurface'
import { CITY_LIGHT_POSITIONS } from './godzillaSceneData'

const DATA_WIDTH = 1024
export const MAX_GODZILLA_GROUPS = 13

const solidVertexShader = /* glsl */ `
precision highp float;
precision highp sampler2D;

in vec2 corner;
in float instanceId;

uniform sampler2D uData;
uniform mat4 modelViewMatrix;
uniform mat4 modelMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform int uShapeMode;
uniform mat4 uGroupMat[${MAX_GODZILLA_GROUPS}];

uniform vec3 uKeyDir;
uniform vec3 uLightLevels;
uniform vec3 uLocalPos[2];
uniform vec3 uLocalColor[2];
uniform float uLocalRange[2];

uniform vec3 uPulseCenter;
uniform float uPulseRadius;
uniform float uPulsePower;
uniform vec3 uPulseColor;

uniform float uTime;
uniform float uSideLight;
uniform float uAtomicCharge;
uniform float uHitFlash;
uniform float uShatter;

out vec2 vOffset;
out vec3 vColor;
flat out float vSquare;

vec4 loadTexel(int i) {
  return texelFetch(uData, ivec2(i % ${DATA_WIDTH}, i / ${DATA_WIDTH}), 0);
}

mat3 quatToMat3(vec4 q) {
  vec3 x = vec3(1.0, 0.0, 0.0);
  vec3 y = vec3(0.0, 1.0, 0.0);
  vec3 z = vec3(0.0, 0.0, 1.0);
  return mat3(
    x + 2.0 * cross(q.xyz, cross(q.xyz, x) + q.w * x),
    y + 2.0 * cross(q.xyz, cross(q.xyz, y) + q.w * y),
    z + 2.0 * cross(q.xyz, cross(q.xyz, z) + q.w * z)
  );
}

vec2 projectAxis(vec4 clip, vec3 axis) {
  vec4 delta = projectionMatrix * modelViewMatrix * vec4(axis, 0.0);
  return (delta.xy - clip.xy / clip.w * delta.w) / clip.w * uBuffer * 0.5;
}

void main() {
  int idx = int(instanceId + 0.5) * 4;
  vec4 a = loadTexel(idx);
  vec4 shape = loadTexel(idx + 1);
  vec4 pigment = loadTexel(idx + 2);
  vec4 quat = loadTexel(idx + 3);

  bool authoredSquare = a.w < 0.0;
  vSquare = (uShapeMode == 1 || (uShapeMode == 0 && authoredSquare)) ? 1.0 : 0.0;

  float packedN = authoredSquare ? (-a.w - 1.0) : a.w;
  vec3 pLocal = a.xyz;
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_GODZILLA_GROUPS - 1});
  bool isBoss = (grp >= 1 && grp <= 6) || grp == 8 || grp == 9 || grp == 10;
  bool isDorsal = (grp == 8);
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  vec3 p = (gMat * vec4(pLocal, 1.0)).xyz;
  float shatterScale = 1.0;
  if (isBoss && uShatter > 0.005) {
    // Fracture Godzilla into flying spatial chunks as he retreats off the arena edge!
    vec3 chunkId = floor(pLocal * 3.4);
    float h1 = fract(sin(dot(chunkId, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float h2 = fract(sin(dot(chunkId, vec3(39.346, 11.135, 83.155))) * 24634.6345);
    float h3 = fract(sin(dot(chunkId, vec3(73.156, 52.235, 9.151))) * 19541.9123);
    float burst = clamp((uShatter - h1 * 0.28) / 0.72, 0.0, 1.0);
    vec3 scatterDir = normalize(vec3(h1 - 0.5, 0.25 + h2 * 0.85, h3 - 0.65));
    p += scatterDir * (burst * burst * 2.45);
    p.y -= burst * burst * 0.95;
    shatterScale = max(0.0, 1.0 - smoothstep(0.55, 1.0, burst));
    if (shatterScale < 0.01) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
  }

  float pVal = packedN - 1.0;
  vec2 f = vec2(mod(pVal, 256.0), floor(pVal / 256.0)) / 255.0 * 2.0 - 1.0;
  vec3 nLocal = vec3(f, 1.0 - abs(f.x) - abs(f.y));
  nLocal.xy += mix(vec2(max(-nLocal.z, 0.0)), vec2(-max(-nLocal.z, 0.0)), step(vec2(0.0), nLocal.xy));
  vec3 normal = normalize(mat3(modelMatrix) * gRot * normalize(nLocal));

  vec3 worldPos = (modelMatrix * vec4(p, 1.0)).xyz;
  vec3 viewDir = normalize(transpose(mat3(modelViewMatrix)) * vec3(0.0, 0.0, 1.0));
  vec3 worldView = normalize(mat3(modelMatrix) * viewDir);

  float emissive = pigment.a;
  if (grp == 7) {
    emissive *= (0.90 + 0.14 * sin(uTime * 8.0 + worldPos.x * 3.1)) * uSideLight;
  }

  // Sequential Cherenkov cyan charge wave traveling from tail upward to neck across Godzilla's dorsal spines!
  float atomicFlash = 0.0;
  if (isDorsal && uAtomicCharge > 0.01) {
    float spineHeightFrac = clamp((pLocal.y - 0.5) / 1.75, 0.0, 1.0);
    float waveFront = smoothstep(spineHeightFrac - 0.25, spineHeightFrac + 0.12, uAtomicCharge * 1.25);
    float pulse = 0.85 + 0.25 * sin(uTime * 22.0 - spineHeightFrac * 8.0);
    atomicFlash = waveFront * uAtomicCharge * pulse;
    emissive = max(emissive, atomicFlash * 1.85);
  }

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), 2.2);
  float rim = fresnel * (0.45 + 0.55 * max(0.0, dot(normal, vec3(-0.4, 0.65, -0.6))));

  vec3 halfVec = normalize(keyDir + worldView);
  float spec = pow(max(0.0, dot(normal, halfVec)), isBoss ? 24.0 : 12.0) * (isBoss ? 0.30 : 0.08);

  vec3 keyColor = vec3(0.84, 0.92, 1.0) * (0.86 * uLightLevels.x);
  vec3 ambColor = vec3(0.22, 0.27, 0.34) * (0.72 + 0.78 * uLightLevels.y);
  vec3 rimColor = mix(vec3(0.45, 0.82, 1.0), vec3(0.32, 0.95, 1.0), clamp(uAtomicCharge, 0.0, 1.0)) * (0.78 * uLightLevels.z);

  vec3 lit = ambColor + keyColor * (0.24 + 0.76 * diff) + rimColor * rim * (isBoss ? 0.95 : 0.42);

  for (int i = 0; i < 2; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    float ndl = max(0.0, dot(normal, ray / max(0.02, d)));
    lit += uLocalColor[i] * att * (0.32 + 0.68 * ndl);
  }

  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.30, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 1.25, abs(worldPos.y - 0.1));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.85;
  }

  vec3 baseCol = pigment.rgb;
  vec3 finalCol = baseCol * lit + keyColor * spec;
  if (atomicFlash > 0.02) {
    finalCol = mix(finalCol, vec3(0.42, 0.95, 1.0) * (1.35 + atomicFlash * 0.95), clamp(atomicFlash, 0.0, 1.0));
  } else if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.08 + emissive * 0.55), clamp(emissive, 0.0, 1.0));
  }
  if (isBoss && uHitFlash > 0.005) {
    finalCol = mix(finalCol, vec3(0.88, 0.96, 1.0), uHitFlash * 0.62);
  }

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  if (clip.w <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  mat3 basis = gRot * quatToMat3(quat);
  vec2 ax = projectAxis(clip, basis[0] * shape.x * shatterScale);
  vec2 ay = projectAxis(clip, basis[1] * shape.y * shatterScale);
  vec2 az = projectAxis(clip, basis[2] * shape.z * shatterScale);

  float cxx = dot(vec3(ax.x, ay.x, az.x), vec3(ax.x, ay.x, az.x)) + 0.35;
  float cxy = dot(vec3(ax.x, ay.x, az.x), vec3(ax.y, ay.y, az.y));
  float cyy = dot(vec3(ax.y, ay.y, az.y), vec3(ax.y, ay.y, az.y)) + 0.35;

  float tr = cxx + cyy;
  float det = max(0.0001, cxx * cyy - cxy * cxy);
  float gap = sqrt(max(0.0, 0.25 * tr * tr - det));
  float l1 = max(0.18, 0.5 * tr + gap);
  float l2 = max(0.18, 0.5 * tr - gap);

  vec2 major = abs(cxy) > 1e-5 ? normalize(vec2(l1 - cyy, cxy)) : (cxx >= cyy ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec2 minor = vec2(-major.y, major.x);

  float r1 = min(220.0, 2.25 * sqrt(l1));
  float r2 = min(220.0, 2.25 * sqrt(l2));
  vec2 pxOffset = major * (corner.x * r1) + minor * (corner.y * r2);

  gl_Position = clip + vec4((pxOffset / (uBuffer * 0.5)) * clip.w, 0.0, 0.0);
  vOffset = corner * 2.25;
  vColor = finalCol;
}
`

const solidFragmentShader = /* glsl */ `
precision highp float;

in vec2 vOffset;
in vec3 vColor;
flat in float vSquare;

out vec4 outColor;

void main() {
  float r2 = dot(vOffset, vOffset);
  if (vSquare > 0.5) {
    vec2 a = abs(vOffset);
    if (max(a.x, a.y) > 1.38) discard;
  } else {
    if (r2 > 2.35) discard;
  }
  vec3 lin = pow(max(vColor, vec3(0.0)), vec3(2.2));
  outColor = vec4(lin, 1.0);
}
`

const softVertexShader = /* glsl */ `
precision highp float;
precision highp sampler2D;

in vec2 corner;
in float instanceId;

uniform sampler2D uData;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uBuffer;
uniform mat4 uGroupMat[${MAX_GODZILLA_GROUPS}];
uniform float uTime;
uniform float uSideLight;

out vec2 vOffset;
out vec4 vColor;

vec4 loadTexel(int i) {
  return texelFetch(uData, ivec2(i % ${DATA_WIDTH}, i / ${DATA_WIDTH}), 0);
}

vec2 projectAxis(vec4 clip, vec3 axis) {
  vec4 delta = projectionMatrix * modelViewMatrix * vec4(axis, 0.0);
  return (delta.xy - clip.xy / clip.w * delta.w) / clip.w * uBuffer * 0.5;
}

void main() {
  int idx = int(instanceId + 0.5) * 4;
  vec4 a = loadTexel(idx);
  vec4 shape = loadTexel(idx + 1);
  vec4 col = loadTexel(idx + 2);

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_GODZILLA_GROUPS - 1});
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);
  vec3 p = (gMat * vec4(a.xyz, 1.0)).xyz;

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  if (clip.w <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 ax = projectAxis(clip, gRot[0] * shape.x);
  vec2 ay = projectAxis(clip, gRot[1] * shape.y);
  vec2 az = projectAxis(clip, gRot[2] * shape.z);

  float cxx = dot(vec3(ax.x, ay.x, az.x), vec3(ax.x, ay.x, az.x)) + 1.0;
  float cxy = dot(vec3(ax.x, ay.x, az.x), vec3(ax.y, ay.y, az.y));
  float cyy = dot(vec3(ax.y, ay.y, az.y), vec3(ax.y, ay.y, az.y)) + 1.0;
  float tr = cxx + cyy;
  float det = max(0.0001, cxx * cyy - cxy * cxy);
  float gap = sqrt(max(0.0, 0.25 * tr * tr - det));
  float l1 = max(0.4, 0.5 * tr + gap);
  float l2 = max(0.4, 0.5 * tr - gap);

  vec2 major = abs(cxy) > 1e-5 ? normalize(vec2(l1 - cyy, cxy)) : vec2(1.0, 0.0);
  vec2 minor = vec2(-major.y, major.x);
  float r1 = min(380.0, 2.6 * sqrt(l1));
  float r2 = min(380.0, 2.6 * sqrt(l2));
  vec2 pxOffset = major * (corner.x * r1) + minor * (corner.y * r2);

  float flicker = grp == 7 ? (0.90 + 0.14 * sin(uTime * 8.0 + p.x * 3.2)) * uSideLight : 1.0;
  gl_Position = clip + vec4((pxOffset / (uBuffer * 0.5)) * clip.w, 0.0, 0.0);
  vOffset = corner * 2.6;
  vColor = vec4(col.rgb, col.a * flicker);
}
`

const softFragmentShader = /* glsl */ `
precision highp float;

in vec2 vOffset;
in vec4 vColor;

out vec4 outColor;

void main() {
  float r2 = dot(vOffset, vOffset);
  if (r2 > 6.76) discard;
  float g = exp(-0.55 * r2);
  float a = vColor.a * g;
  if (a < 0.006) discard;
  outColor = vec4(pow(vColor.rgb, vec3(2.2)) * a, a);
}
`

function packOctaNormal(x: number, y: number, z: number) {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1
  const ox = z >= 0 ? x / sum : (1 - Math.abs(y / sum)) * (x < 0 ? -1 : 1)
  const oy = z >= 0 ? y / sum : (1 - Math.abs(x / sum)) * (y < 0 ? -1 : 1)
  return 1 + Math.round((ox + 1) * 127.5) + 256 * Math.round((oy + 1) * 127.5)
}

function buildSolidLayer(bucket: SolidBucket, groupMats: Matrix4[]) {
  const height = Math.max(1, Math.ceil((Math.max(1, bucket.count) * 4) / DATA_WIDTH))
  const texels = new Float32Array(DATA_WIDTH * height * 4)
  for (let i = 0; i < bucket.count; i++) {
    const t = i * 16
    const p3 = i * 3
    const p4 = i * 4
    texels[t] = bucket.pos[p3]
    texels[t + 1] = bucket.pos[p3 + 1]
    texels[t + 2] = bucket.pos[p3 + 2]
    let packed = packOctaNormal(bucket.normal[p3], bucket.normal[p3 + 1], bucket.normal[p3 + 2])
    if (bucket.shape[i]) packed = -1 - packed
    texels[t + 3] = packed

    texels[t + 4] = bucket.scale[p3]
    texels[t + 5] = bucket.scale[p3 + 1]
    texels[t + 6] = bucket.scale[p3 + 2]
    texels[t + 7] = bucket.group[i]

    texels[t + 8] = bucket.color[p4]
    texels[t + 9] = bucket.color[p4 + 1]
    texels[t + 10] = bucket.color[p4 + 2]
    texels[t + 11] = bucket.color[p4 + 3]

    texels[t + 12] = bucket.quat[p4]
    texels[t + 13] = bucket.quat[p4 + 1]
    texels[t + 14] = bucket.quat[p4 + 2]
    texels[t + 15] = bucket.quat[p4 + 3]
  }
  const tex = new DataTexture(texels, DATA_WIDTH, height, RGBAFormat, FloatType)
  tex.minFilter = tex.magFilter = NearestFilter
  tex.needsUpdate = true

  const geo = new InstancedBufferGeometry()
  geo.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('instanceId', new InstancedBufferAttribute(Float32Array.from({ length: bucket.count }, (_, i) => i), 1))
  geo.instanceCount = bucket.count

  const mat = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: solidVertexShader,
    fragmentShader: solidFragmentShader,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    uniforms: {
      uData: { value: tex },
      uBuffer: { value: new Vector2(640, 480) },
      uShapeMode: { value: 0 },
      uGroupMat: { value: groupMats },
      uKeyDir: { value: new Vector3(-0.35, 0.78, 0.45).normalize() },
      uLightLevels: { value: new Vector3(1.12, 0.76, 0.72) },
      uLocalPos: {
        value: [
          new Vector3(...CITY_LIGHT_POSITIONS[0]),
          new Vector3(...CITY_LIGHT_POSITIONS[1]),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#5ce2ff').multiplyScalar(1.25),
          new Color('#5ce2ff').multiplyScalar(1.25),
        ],
      },
      uLocalRange: { value: [3.6, 3.6] },
      uPulseCenter: { value: new Vector3(0, 0.1, -1.92) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#4ef2ff') },
      uTime: { value: 0.0 },
      uSideLight: { value: 1.0 },
      uAtomicCharge: { value: 0.0 },
      uHitFlash: { value: 0.0 },
      uShatter: { value: 0.0 },
    },
  })

  const mesh = new Mesh(geo, mat)
  mesh.frustumCulled = false
  const vp = new Vector4()
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(vp)
    mat.uniforms.uBuffer.value.set(Math.max(1, vp.z), Math.max(1, vp.w))
  }
  return { mesh, mat, geo, tex }
}

function buildSoftLayer(bucket: SoftBucket, groupMats: Matrix4[]) {
  const height = Math.max(1, Math.ceil((Math.max(1, bucket.count) * 4) / DATA_WIDTH))
  const texels = new Float32Array(DATA_WIDTH * height * 4)
  for (let i = 0; i < bucket.count; i++) {
    const t = i * 16
    const p3 = i * 3
    const p4 = i * 4
    texels[t] = bucket.pos[p3]
    texels[t + 1] = bucket.pos[p3 + 1]
    texels[t + 2] = bucket.pos[p3 + 2]
    texels[t + 3] = bucket.additive[i]
    texels[t + 4] = bucket.scale[p3]
    texels[t + 5] = bucket.scale[p3 + 1]
    texels[t + 6] = bucket.scale[p3 + 2]
    texels[t + 7] = bucket.group[i]
    texels[t + 8] = bucket.color[p4]
    texels[t + 9] = bucket.color[p4 + 1]
    texels[t + 10] = bucket.color[p4 + 2]
    texels[t + 11] = bucket.color[p4 + 3]
    texels[t + 12] = bucket.quat[p4]
    texels[t + 13] = bucket.quat[p4 + 1]
    texels[t + 14] = bucket.quat[p4 + 2]
    texels[t + 15] = bucket.quat[p4 + 3]
  }
  const tex = new DataTexture(texels, DATA_WIDTH, height, RGBAFormat, FloatType)
  tex.minFilter = tex.magFilter = NearestFilter
  tex.needsUpdate = true

  const geo = new InstancedBufferGeometry()
  geo.setAttribute('corner', new Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('instanceId', new InstancedBufferAttribute(Float32Array.from({ length: bucket.count }, (_, i) => i), 1))
  geo.instanceCount = bucket.count

  const mat = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: softVertexShader,
    fragmentShader: softFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    uniforms: {
      uData: { value: tex },
      uBuffer: { value: new Vector2(640, 480) },
      uGroupMat: { value: groupMats },
      uTime: { value: 0 },
      uSideLight: { value: 1.0 },
    },
  })

  const mesh = new Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  const vp = new Vector4()
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(vp)
    mat.uniforms.uBuffer.value.set(Math.max(1, vp.z), Math.max(1, vp.w))
  }
  return { mesh, mat, geo, tex }
}

export function createGodzillaCloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_GODZILLA_GROUPS }, () => new Matrix4())
  const table = buildSolidLayer(cloud.table, groupMats)
  const boss = buildSolidLayer(cloud.boss, groupMats)
  const soft = buildSoftLayer(cloud.soft, groupMats)
  function dispose() {
    for (const part of [table, boss, soft]) {
      part.geo.dispose()
      part.mat.dispose()
      part.tex.dispose()
    }
  }
  return { groupMats, table, boss, soft, dispose }
}
