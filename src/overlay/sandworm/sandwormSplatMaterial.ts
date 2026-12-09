// WebGL 2 Instanced Gaussian Splat Materials for Hiekkamato (Sandworm) Desert Raid Arena
// Integrates with Pirstale's ArenaArtLayer, DevRenderPanel & exact onBeforeRender viewport uBuffer.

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
import { seaBuoyPositions } from '../ikiTurso/SeaFloatMotion'

const DATA_WIDTH = 1024
export const MAX_SANDWORM_GROUPS = 8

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
uniform mat4 uGroupMat[${MAX_SANDWORM_GROUPS}];

uniform vec3 uKeyDir;
uniform vec3 uLightLevels; // x = keyIntensity, y = ambientFill, z = rimIntensity
uniform vec3 uLocalPos[2];
uniform vec3 uLocalColor[2];
uniform float uLocalRange[2];

uniform vec3 uPulseCenter;
uniform float uPulseRadius;
uniform float uPulsePower;
uniform vec3 uPulseColor;

uniform float uSandClipY;
uniform float uWormCollapse;
uniform float uTime;
uniform float uSideLight;

out vec2 vOffset;
out vec3 vColor;
flat out float vSquare;

float hash31(vec3 p) {
  return fract(sin(dot(p, vec3(73.23, 31.72, 91.14))) * 4375.13);
}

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
  vec3 p = a.xyz;
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_SANDWORM_GROUPS - 1});
  bool isWorm = (grp >= 1 && grp <= 6);
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  float spiceCrack = 0.0;
  if (isWorm && uWormCollapse > 0.001) {
    vec3 chunk = floor(p * 3.4);
    float h1 = hash31(chunk);
    float h2 = hash31(chunk + vec3(5.3, 1.9, 7.1));
    float h3 = hash31(chunk + vec3(8.7, 3.1, 4.4));
    float drop = clamp((uWormCollapse - h2 * 0.25) / 0.75, 0.0, 1.0);
    p.x += (h1 - 0.5) * 0.95 * drop;
    p.z += (h3 - 0.5) * 0.95 * drop;
    p.y -= drop * drop * (2.6 + 1.4 * h2);
    spiceCrack = smoothstep(0.1, 0.55, uWormCollapse) * (1.0 - smoothstep(0.65, 1.0, drop)) * (0.55 + 0.45 * h1);
  }

  p = (gMat * vec4(p, 1.0)).xyz;

  // Clip submerged Sandworm segments cleanly underneath the desert sand surface!
  float sandRim = 0.0;
  if (isWorm && p.y < uSandClipY) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  if (isWorm) {
    sandRim = 1.0 - smoothstep(uSandClipY, uSandClipY + 0.24, p.y);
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
  if (grp == 7) emissive *= (0.85 + 0.25 * sin(uTime * 11.0 + worldPos.x * 4.0)) * uSideLight;

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), 2.1);
  float rim = fresnel * (0.42 + 0.58 * max(0.0, dot(normal, vec3(-0.65, 0.55, 0.35))));

  vec3 halfVec = normalize(keyDir + worldView);
  float spec = pow(max(0.0, dot(normal, halfVec)), isWorm ? 22.0 : 12.0) * (isWorm ? 0.28 : 0.08);

  vec3 keyColor = vec3(1.0, 0.86, 0.64) * (0.86 * uLightLevels.x);
  vec3 ambColor = vec3(0.32, 0.25, 0.33) * (0.68 + 0.78 * uLightLevels.y);
  vec3 rimColor = vec3(1.0, 0.88, 0.64) * (0.64 * uLightLevels.z);

  vec3 lit = ambColor + keyColor * (0.22 + 0.78 * diff) + rimColor * rim * (isWorm ? 0.78 : 0.44);

  for (int i = 0; i < 2; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    float ndl = max(0.0, dot(normal, ray / max(0.02, d)));
    lit += uLocalColor[i] * att * (0.28 + 0.72 * ndl);
  }

  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.28, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 0.95, abs(worldPos.y - 0.06));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.65;
  }

  vec3 baseCol = pigment.rgb;
  if (sandRim > 0.01) {
    baseCol = mix(baseCol, vec3(0.86, 0.55, 0.28), sandRim * 0.72);
  }
  vec3 finalCol = baseCol * lit + keyColor * spec;
  if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.05 + emissive * 0.55), clamp(emissive, 0.0, 1.0));
  }
  if (spiceCrack > 0.01) {
    finalCol += vec3(1.35, 0.65, 0.14) * spiceCrack;
  }

  finalCol = finalCol / (1.0 + max(finalCol, vec3(0.0)) * 0.22);
  vColor = clamp(finalCol, 0.0, 1.6);

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vOffset = corner * 1.24;
  if (clip.w <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  mat3 basis = gRot * quatToMat3(quat);
  vec2 px = projectAxis(clip, basis[0] * shape.x);
  vec2 py = projectAxis(clip, basis[1] * shape.y);
  vec2 pz = projectAxis(clip, basis[2] * shape.z);

  vec3 dx = vec3(px.x, py.x, pz.x);
  vec3 dy = vec3(px.y, py.y, pz.y);
  float xx = dot(dx, dx);
  float yy = dot(dy, dy);
  float xy = dot(dx, dy);
  float mean = (xx + yy) * 0.5;
  vec2 delta = vec2((xx - yy) * 0.5, xy);
  float span = length(delta);
  float angle = 0.5 * atan(delta.y, delta.x + 1e-8);
  vec2 major = vec2(cos(angle), sin(angle));
  vec2 minor = vec2(-major.y, major.x);

  vec2 variance = sqrt(max(vec2(mean + span, mean - span), vec2(0.0)) + 0.06);
  vec2 screen = major * variance.x * vOffset.x + minor * variance.y * vOffset.y;
  gl_Position = clip + vec4(screen * 2.0 / uBuffer * clip.w, 0.0, 0.0);
}
`

const solidFragmentShader = /* glsl */ `
precision highp float;
in vec2 vOffset;
in vec3 vColor;
flat in float vSquare;
out vec4 outColor;

void main() {
  vec2 q = abs(vOffset);
  float r2 = mix(dot(q, q), pow(pow(q.x, 6.0) + pow(q.y, 6.0), 1.0 / 3.0), vSquare);
  if (r2 > 1.46) discard;
  outColor = vec4(pow(max(vColor, vec3(0.0)), vec3(2.2)), 1.0);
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
uniform mat4 uGroupMat[${MAX_SANDWORM_GROUPS}];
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
  vec4 pigment = loadTexel(idx + 2);

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_SANDWORM_GROUPS - 1});
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  vec3 p = (gMat * vec4(a.xyz, 1.0)).xyz;
  float alpha = pigment.a;
  if (grp == 7) alpha *= (0.84 + 0.22 * sin(uTime * 10.5 + a.x * 5.0)) * uSideLight;

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vOffset = corner * 2.6;
  vColor = vec4(pigment.rgb, alpha);

  if (clip.w <= 0.05 || alpha <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 px = projectAxis(clip, gRot[0] * shape.x);
  vec2 py = projectAxis(clip, gRot[1] * shape.y);
  vec2 pz = projectAxis(clip, gRot[2] * shape.z);

  vec3 dx = vec3(px.x, py.x, pz.x);
  vec3 dy = vec3(px.y, py.y, pz.y);
  float xx = dot(dx, dx);
  float yy = dot(dy, dy);
  float xy = dot(dx, dy);
  float mean = (xx + yy) * 0.5;
  vec2 delta = vec2((xx - yy) * 0.5, xy);
  float span = length(delta);
  float angle = 0.5 * atan(delta.y, delta.x + 1e-8);
  vec2 major = vec2(cos(angle), sin(angle));
  vec2 minor = vec2(-major.y, major.x);

  vec2 variance = sqrt(max(vec2(mean + span, mean - span), vec2(0.0)) + 0.25);
  vec2 screen = major * variance.x * vOffset.x + minor * variance.y * vOffset.y;
  gl_Position = clip + vec4(screen * 2.0 / uBuffer * clip.w, 0.0, 0.0);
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
      uKeyDir: { value: new Vector3(-0.55, 0.72, 0.42).normalize() },
      uLightLevels: { value: new Vector3(1.15, 0.72, 0.65) },
      uLocalPos: {
        value: [
          new Vector3(seaBuoyPositions[0][0], 0.75, seaBuoyPositions[0][1]),
          new Vector3(seaBuoyPositions[1][0], 0.75, seaBuoyPositions[1][1]),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#ffae42').multiplyScalar(1.25),
          new Color('#ff9a34').multiplyScalar(1.25),
        ],
      },
      uLocalRange: { value: [3.2, 3.2] },
      uPulseCenter: { value: new Vector3(0, 0.05, -1.7) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#ffc966') },
      uSandClipY: { value: -0.14 },
      uWormCollapse: { value: 0.0 },
      uTime: { value: 0.0 },
      uSideLight: { value: 1.0 },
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

export function createSandwormCloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_SANDWORM_GROUPS }, () => new Matrix4())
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
