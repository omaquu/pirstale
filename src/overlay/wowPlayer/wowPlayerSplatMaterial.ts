// WebGL 2 Instanced Gaussian Splat Materials for WoW Player Meme ("Sotamestari / Ei Elämää") Basement Raid Arena
// Features animated gamer RGB lighting (oval trim, keyboard, PC fans, side lamps),
// blinding cyan glasses-flash (`uGlassesFlash`), intro basement boot-up flicker (`uIntroDim`),
// and instant Blue Screen of Death (`uBsod`) transformation on the rear CRT/Gaming Monitor!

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
import { SIDE_LIGHT_POSITIONS, WOW_PLAYER_BASE_Z } from './wowPlayerSceneData'

const DATA_WIDTH = 1024
export const MAX_WOW_PLAYER_GROUPS = 13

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
uniform mat4 uGroupMat[${MAX_WOW_PLAYER_GROUPS}];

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
uniform float uHitFlash;
uniform float uIntroDim;
uniform float uGlassesFlash;
uniform float uBsod;
uniform float uSunlight;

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

vec3 rgbWave(float phase) {
  return 0.52 + 0.48 * cos(phase + vec3(0.0, 2.094, 4.188));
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
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_WOW_PLAYER_GROUPS - 1});
  bool isBoss = (grp >= 1 && grp <= 5);
  bool isHead = (grp == 3);
  bool isMonitor = (grp == 6);
  bool isSideLights = (grp == 7);
  bool isPcTower = (grp == 8);
  bool isKeyboard = (grp == 9);
  bool isWindowGlow = (grp == 10);
  bool isCurtain = (grp == 11 || grp == 12);

  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);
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
  vec3 baseCol = pigment.rgb;
  float powerLevel = clamp(1.0 - uIntroDim, 0.14, 1.0);

  // Smooth animated gamer RGB wave on oval trim, side LED towers, PC fans & mechanical keyboard!
  if (isSideLights && emissive > 0.15) {
    vec3 wave = rgbWave(uTime * 2.2 + worldPos.x * 0.65 + worldPos.z * 0.55 + worldPos.y * 1.4);
    baseCol = mix(baseCol, wave, 0.72);
    emissive *= (0.92 + 0.12 * sin(uTime * 6.0 + worldPos.y * 4.0)) * uSideLight * powerLevel;
  } else if (isKeyboard && emissive > 0.15) {
    vec3 wave = rgbWave(uTime * 3.6 - pLocal.x * 5.2);
    baseCol = mix(baseCol, wave, 0.68);
    emissive *= powerLevel;
  } else if (isPcTower && emissive > 0.15) {
    vec3 wave = rgbWave(uTime * 4.4 + pLocal.y * 6.5 + atan(pLocal.y - 1.32, pLocal.x - 1.08));
    baseCol = mix(baseCol, wave, 0.75);
    emissive *= powerLevel;
  }

  // Rear CRT/Gaming Monitor: glowing raid frames -> flips to bright Blue Screen of Death (BSOD) on death!
  if (isMonitor && emissive > 0.25) {
    float scan = 0.94 + 0.06 * sin(pLocal.y * 110.0 + uTime * 16.0);
    emissive *= powerLevel * scan;
    if (uBsod > 0.02) {
      float lx = pLocal.x + 0.18;
      float ly = pLocal.y - 1.58;
      // Classic BSOD sad-face top-left block + crisp white horizontal error text rows
      float sadFace = step(-0.42, lx) * step(lx, -0.22) * step(0.10, ly) * step(ly, 0.28);
      float rowStripe = step(0.62, fract(ly * 14.0)) * step(-0.42, lx) * step(lx, 0.36) * step(-0.26, ly) * step(ly, 0.06);
      float glitch = step(0.92, sin(uTime * 48.0 + ly * 25.0)) * 0.35;
      vec3 bsodBlue = vec3(0.02, 0.36, 0.96);
      vec3 bsodText = vec3(0.94, 0.98, 1.0);
      vec3 bsodCol = mix(bsodBlue, bsodText, clamp(sadFace * 0.85 + rowStripe * 0.72 + glitch, 0.0, 1.0));
      baseCol = mix(baseCol, bsodCol, uBsod);
      emissive = mix(emissive, 1.55 + 0.25 * sin(uTime * 32.0), uBsod);
    }
  }

  // Rear bedroom windows: dark night panes -> blazing warm sky-blue/gold daylight when curtains open!
  if (isWindowGlow) {
    float hSky = smoothstep(1.42, 2.56, pLocal.y);
    vec3 daySky = mix(vec3(1.0, 0.94, 0.72), vec3(0.68, 0.90, 1.0), hSky);
    vec3 sunGlare = vec3(1.0, 0.98, 0.88);
    vec3 winDay = mix(daySky, sunGlare, 0.42 + 0.10 * sin(uTime * 1.4 + pLocal.x));
    baseCol = mix(baseCol, winDay, uSunlight);
    emissive = mix(emissive * powerLevel, 1.95, uSunlight);
  }

  // Iconic cyan monitor-glare flash on his rectangular glasses & glowing headset!
  float glassesBoost = 0.0;
  if (isHead && emissive > 0.5 && uGlassesFlash > 0.01) {
    glassesBoost = uGlassesFlash;
    emissive = max(emissive, 1.2 + uGlassesFlash * 1.1);
  }

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), 2.2);
  float rim = fresnel * (0.42 + 0.58 * max(0.0, dot(normal, vec3(0.0, 0.55, -0.82))));

  vec3 halfVec = normalize(keyDir + worldView);
  float spec = pow(max(0.0, dot(normal, halfVec)), isBoss ? 22.0 : 14.0) * (isBoss ? 0.24 : 0.12);

  // Cool blue-cyan monitor rim light from the rear desk + dim basement ambient
  float lightDim = mix(1.0, 0.38, uIntroDim);
  vec3 keyColor = vec3(0.78, 0.86, 1.0) * (0.82 * uLightLevels.x * lightDim);
  vec3 ambColor = vec3(0.18, 0.21, 0.30) * (0.68 + 0.74 * uLightLevels.y) * lightDim;
  vec3 rimTint = mix(vec3(0.26, 0.84, 1.0), vec3(0.08, 0.52, 1.0), uBsod);
  vec3 rimColor = rimTint * (0.88 * uLightLevels.z * powerLevel);

  vec3 lit = ambColor + keyColor * (0.24 + 0.76 * diff) + rimColor * rim * (isBoss ? 1.05 : 0.45);

  for (int i = 0; i < 2; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    float ndl = max(0.0, dot(normal, ray / max(0.02, d)));
    lit += uLocalColor[i] * att * (0.34 + 0.66 * ndl) * powerLevel;
  }

  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.32, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 1.25, abs(worldPos.y - 0.1));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.9;
  }

  if (uSunlight > 0.005) {
    vec3 sunDir = normalize(vec3(0.0, 0.56, -0.83));
    float sunDiff = max(0.0, dot(normal, sunDir));
    float sunUp = 0.42 + 0.58 * max(0.0, normal.y);
    vec3 sunTint = vec3(1.0, 0.91, 0.72);
    lit += sunTint * uSunlight * (0.64 * sunUp + 1.18 * sunDiff + (isBoss ? 0.58 * fresnel : 0.28 * fresnel));
    if (isCurtain) {
      lit += vec3(1.0, 0.84, 0.52) * uSunlight * 0.62;
    }
  }

  vec3 finalCol = baseCol * lit + keyColor * spec;
  if (uSunlight > 0.005 && !isWindowGlow) {
    finalCol = mix(finalCol, finalCol * vec3(1.08, 1.02, 0.90) + vec3(0.22, 0.17, 0.09), uSunlight * (isBoss ? 0.48 : 0.34));
  }
  if (glassesBoost > 0.02) {
    finalCol = mix(finalCol, vec3(0.62, 0.96, 1.0) * (1.35 + glassesBoost * 0.75), clamp(glassesBoost, 0.0, 1.0));
  } else if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.06 + emissive * 0.56), clamp(emissive, 0.0, 1.0));
  }
  if (isBoss && uHitFlash > 0.005) {
    finalCol = mix(finalCol, vec3(0.92, 0.96, 1.0), uHitFlash * 0.62);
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
uniform mat4 uGroupMat[${MAX_WOW_PLAYER_GROUPS}];
uniform float uTime;
uniform float uSideLight;
uniform float uIntroDim;
uniform float uBsod;
uniform float uSunlight;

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

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_WOW_PLAYER_GROUPS - 1});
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

  float power = clamp(1.0 - uIntroDim, 0.1, 1.0);
  float flicker = grp == 7 ? (0.88 + 0.14 * sin(uTime * 5.0 + p.x * 2.4)) * uSideLight : 1.0;
  vec3 tint = col.rgb;
  if (grp == 6 && uBsod > 0.02) {
    tint = mix(tint, vec3(0.08, 0.45, 1.0), uBsod);
    flicker *= 1.0 + uBsod * 0.65;
  } else if (grp == 10) {
    flicker = uSunlight * (0.94 + 0.06 * sin(uTime * 2.2 + p.x));
    power = 1.0;
  }
  gl_Position = clip + vec4((pxOffset / (uBuffer * 0.5)) * clip.w, 0.0, 0.0);
  vOffset = corner * 2.6;
  vColor = vec4(tint, col.a * flicker * power);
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
      uKeyDir: { value: new Vector3(-0.32, 0.78, 0.48).normalize() },
      uLightLevels: { value: new Vector3(1.10, 0.78, 0.76) },
      uLocalPos: {
        value: [
          new Vector3(...SIDE_LIGHT_POSITIONS[0]),
          new Vector3(...SIDE_LIGHT_POSITIONS[1]),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#28ecff').multiplyScalar(1.30),
          new Color('#ff32dc').multiplyScalar(1.30),
        ],
      },
      uLocalRange: { value: [3.8, 3.8] },
      uPulseCenter: { value: new Vector3(0, 0.1, WOW_PLAYER_BASE_Z) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#36f2ff') },
      uTime: { value: 0.0 },
      uSideLight: { value: 1.0 },
      uHitFlash: { value: 0.0 },
      uIntroDim: { value: 0.0 },
      uGlassesFlash: { value: 0.0 },
      uBsod: { value: 0.0 },
      uSunlight: { value: 0.0 },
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
      uIntroDim: { value: 0.0 },
      uBsod: { value: 0.0 },
      uSunlight: { value: 0.0 },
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

export function createWowPlayerCloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_WOW_PLAYER_GROUPS }, () => new Matrix4())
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
