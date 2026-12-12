// WebGL 2 Instanced Gaussian Splat Materials for Muumipappa (Muumitalo & Mörkö AoE Freeze) Raid Arena
// Clean eigenvector splat projection with dynamic `uDarkness` (sunny Moominvalley -> eerie freezing midnight-blue Groke gloom!)
// plus real-time icy frost trail (`uFrostSpread` + `uGrokeX`) painted directly across the grassy meadow splats behind Mörkö!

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
import { GARDEN_LANTERN_POSITIONS } from './muumipappaSceneData'

const DATA_WIDTH = 1024
export const MAX_MUUMIPAPPA_GROUPS = 12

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
uniform mat4 uGroupMat[${MAX_MUUMIPAPPA_GROUPS}];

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
uniform float uDarkness;
uniform float uFrostSpread;
uniform float uGrokeX;
uniform float uHitFlash;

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
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_MUUMIPAPPA_GROUPS - 1});
  bool isLantern = (grp == 2);
  bool isMuumipappa = (grp >= 3 && grp <= 10);
  bool isGroke = (grp == 11);
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  // Skip culled/hidden groups cleanly (e.g. Mörkö when off-stage or Muumipappa behind closed door)
  float gScaleLen = length(gRot[0]) + length(gRot[1]) + length(gRot[2]);
  if (gScaleLen < 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 p = (gMat * vec4(pLocal, 1.0)).xyz;

  float pVal = packedN - 1.0;
  vec2 f = vec2(mod(pVal, 256.0), floor(pVal / 256.0)) / 255.0 * 2.0 - 1.0;
  vec3 nLocal = vec3(f, 1.0 - abs(f.x) - abs(f.y));
  nLocal.xy += mix(vec2(max(-nLocal.z, 0.0)), vec2(-max(-nLocal.z, 0.0)), step(vec2(0.0), nLocal.xy));
  vec3 normal = normalize(mat3(modelMatrix) * gRot * normalize(nLocal));

  vec3 worldPos = (modelMatrix * vec4(p, 1.0)).xyz;
  vec3 viewDir = normalize(transpose(mat3(modelViewMatrix)) * vec3(0.0, 0.0, 1.0));
  vec3 worldView = normalize(mat3(modelMatrix) * viewDir);

  float emissive = pigment.a;
  if (isLantern) {
    emissive *= (0.90 + 0.12 * sin(uTime * 6.5 + worldPos.x * 2.9)) * uSideLight;
  }

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), 2.2);
  float rim = fresnel * (0.45 + 0.55 * max(0.0, dot(normal, vec3(-0.35, 0.72, -0.55))));

  vec3 halfVec = normalize(keyDir + worldView);
  float spec = pow(max(0.0, dot(normal, halfVec)), isMuumipappa ? 22.0 : 10.0) * (isMuumipappa ? 0.22 : 0.06);

  float dark = clamp(uDarkness, 0.0, 0.95);
  // Warm Nordic Moominvalley sunshine -> Eerie freezing midnight-blue Groke gloom!
  vec3 sunnyKey = vec3(1.0, 0.96, 0.86) * (0.86 * uLightLevels.x);
  vec3 gloomyKey = vec3(0.16, 0.28, 0.52) * (0.52 * uLightLevels.x);
  vec3 keyColor = mix(sunnyKey, gloomyKey, dark);

  vec3 sunnyAmb = vec3(0.36, 0.44, 0.50) * (0.72 + 0.65 * uLightLevels.y);
  vec3 gloomyAmb = vec3(0.07, 0.13, 0.28) * (0.65 + 0.55 * uLightLevels.y);
  vec3 ambColor = mix(sunnyAmb, gloomyAmb, dark);

  vec3 rimColor = mix(vec3(0.95, 0.98, 1.0), vec3(0.38, 0.82, 1.0), dark) * (0.72 * uLightLevels.z);

  vec3 lit = ambColor + keyColor * (0.28 + 0.72 * diff) + rimColor * rim * (isGroke ? 1.35 : (isMuumipappa ? 0.78 : 0.35));

  for (int i = 0; i < 2; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    float ndl = max(0.0, dot(normal, ray / max(0.02, d)));
    // Lanterns shine warmly even when Mörkö darkens the valley!
    lit += uLocalColor[i] * att * (0.34 + 0.66 * ndl) * (1.0 + dark * 0.45);
  }

  // Expanding shockwave / freeze / blast ground light pulse
  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.34, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 1.35, abs(worldPos.y - 0.15));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.65;
  }

  vec3 baseCol = pigment.rgb;

  // Live freezing icy frost trail painted right onto the meadow tabletop behind Mörkö's path!
  if (uFrostSpread > 0.01 && grp == 0 && worldPos.y < 0.32) {
    float behindMask = smoothstep(uGrokeX + 0.45, uGrokeX - 0.65, worldPos.x);
    float laneBand = exp(-pow((worldPos.z + 0.12) / 1.55, 2.0));
    float crystalNoise = 0.75 + 0.25 * sin(worldPos.x * 11.0 + worldPos.z * 9.0);
    float frostAmt = clamp(uFrostSpread * behindMask * laneBand * crystalNoise, 0.0, 0.92);
    baseCol = mix(baseCol, vec3(0.68, 0.90, 1.0), frostAmt * 0.78);
    lit += vec3(0.18, 0.48, 0.85) * frostAmt * 0.75;
  }

  vec3 finalCol = baseCol * lit + keyColor * spec;
  if (isGroke) {
    // Give Mörkö's cloak an eerie icy blue-violet spectral rim even in peak gloom, keeping eyes & teeth stark white!
    finalCol += vec3(0.16, 0.36, 0.65) * fresnel * 0.65;
    if (emissive > 0.05) {
      finalCol = mix(finalCol, baseCol * (1.15 + emissive * 0.45), clamp(emissive, 0.0, 1.0));
    }
  } else if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.08 + emissive * 0.52), clamp(emissive, 0.0, 1.0));
  }
  if (isMuumipappa && uHitFlash > 0.005) {
    finalCol = mix(finalCol, vec3(1.0, 0.92, 0.84), uHitFlash * 0.65);
  }

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  if (clip.w <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  mat3 basis = gRot * quatToMat3(quat);
  vec2 ax = projectAxis(clip, basis[0] * shape.x);
  vec2 ay = projectAxis(clip, basis[1] * shape.y);
  vec2 az = projectAxis(clip, basis[2] * shape.z);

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
uniform mat4 uGroupMat[${MAX_MUUMIPAPPA_GROUPS}];
uniform float uTime;
uniform float uSideLight;
uniform float uDarkness;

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

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_MUUMIPAPPA_GROUPS - 1});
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

  float flicker = grp == 2 ? (0.90 + 0.14 * sin(uTime * 7.2 + p.x * 2.8)) * uSideLight * (1.0 + uDarkness * 0.4) : 1.0;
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
      uKeyDir: { value: new Vector3(-0.32, 0.82, 0.46).normalize() },
      uLightLevels: { value: new Vector3(1.12, 0.80, 0.65) },
      uLocalPos: {
        value: [
          new Vector3(...GARDEN_LANTERN_POSITIONS[0]),
          new Vector3(...GARDEN_LANTERN_POSITIONS[1]),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#ffbe58').multiplyScalar(1.05),
          new Color('#ffbe58').multiplyScalar(1.05),
        ],
      },
      uLocalRange: { value: [3.2, 3.2] },
      uPulseCenter: { value: new Vector3(0, 0.1, -1.68) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#7ae4ff') },
      uTime: { value: 0.0 },
      uSideLight: { value: 1.0 },
      uDarkness: { value: 0.0 },
      uFrostSpread: { value: 0.0 },
      uGrokeX: { value: -5.0 },
      uHitFlash: { value: 0.0 },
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
      uDarkness: { value: 0.0 },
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

export function createMuumipappaCloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_MUUMIPAPPA_GROUPS }, () => new Matrix4())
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
