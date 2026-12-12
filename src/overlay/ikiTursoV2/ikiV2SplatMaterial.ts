// WebGL 2 Instanced Gaussian Splat Materials for Iki-Turso V2 (Nordic Stormy Sea & Lighthouse) Raid Arena
// - Clean eigenvector 2D covariance splat projection (ZERO `atan` discontinuities!)
// - Animated stormy Nordic sea surface (multi-directional swells, dynamic wave normals, whitecap foam streaks,
//   concentric dive/breach tidal shockwaves, and sweeping golden-amber Lighthouse beacon reflection!)
// - Bioluminescent cyan-white energy surge along Iki-Turso's gill slits, dorsal ridge spines & throat (`uWaterCharge`)
// - Clean waterline submerge clipping (`uSubmergeY`) for intro emergence, headfirst dive & defeated whirlpool sink!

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
import { BUOY_LIGHT_POSITIONS, IKI_V2_BASE_Z, LIGHTHOUSE_LANTERN_POS } from './ikiV2SceneData'

const DATA_WIDTH = 1024
export const MAX_IKI_V2_GROUPS = 11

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
uniform mat4 uGroupMat[${MAX_IKI_V2_GROUPS}];

uniform vec3 uKeyDir;
uniform vec3 uLightLevels;
uniform vec3 uLocalPos[3];
uniform vec3 uLocalColor[3];
uniform float uLocalRange[3];

uniform vec3 uPulseCenter;
uniform float uPulseRadius;
uniform float uPulsePower;
uniform vec3 uPulseColor;

uniform vec3 uWaveCenter;
uniform float uWaveRadius;
uniform float uWaveAmp;

uniform float uTime;
uniform float uBeacon;
uniform float uBuoyLight;
uniform float uBeaconBearing;
uniform float uWaterCharge;
uniform float uHitFlash;
uniform float uSubmergeY;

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
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_IKI_V2_GROUPS - 1});

  bool isSea = (grp == 1);
  bool isBoss = (grp >= 2 && grp <= 6);
  bool isLantern = (grp == 7);
  bool isBuoy = (grp == 8 || grp == 9);

  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);
  vec3 p = (gMat * vec4(pLocal, 1.0)).xyz;

  // Cleanly clip Iki-Turso beneath the stormy waterline during intro emergence, headfirst dive & defeated whirlpool sink!
  if (isBoss && p.y < uSubmergeY) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float pVal = packedN - 1.0;
  vec2 f = vec2(mod(pVal, 256.0), floor(pVal / 256.0)) / 255.0 * 2.0 - 1.0;
  vec3 nLocal = vec3(f, 1.0 - abs(f.x) - abs(f.y));
  nLocal.xy += mix(vec2(max(-nLocal.z, 0.0)), vec2(-max(-nLocal.z, 0.0)), step(vec2(0.0), nLocal.xy));
  vec3 normal = normalize(mat3(modelMatrix) * gRot * normalize(nLocal));

  // Animated stormy Nordic ocean swells, dynamic wave normals, whitecap foam streaks & tidal dive wave!
  float seaFoamExtra = 0.0;
  float beaconGlint = 0.0;
  if (isSea) {
    float ph1 = p.x * 1.35 + p.z * 1.15 - uTime * 1.85;
    float ph2 = -p.x * 2.15 + p.z * 1.65 - uTime * 2.45;
    float ph3 = p.x * 3.40 + p.z * 2.85 + uTime * 3.10;
    float w1 = sin(ph1);
    float w2 = sin(ph2);
    float w3 = sin(ph3);
    float waveH = 0.022 * w1 + 0.011 * w2 + 0.005 * w3;

    float dHdx = 0.022 * 1.35 * cos(ph1) - 0.011 * 2.15 * cos(ph2) + 0.005 * 3.40 * cos(ph3);
    float dHdz = 0.022 * 1.15 * cos(ph1) + 0.011 * 1.65 * cos(ph2) + 0.005 * 2.85 * cos(ph3);

    // Expanding concentric tidal shockwave crest (dive / breach / intro / whirlpool!)
    if (uWaveAmp > 0.001) {
      vec2 deltaW = p.xz - uWaveCenter.xz;
      float distW = length(deltaW);
      float band = (distW - uWaveRadius) / 0.42;
      float ringWave = exp(-band * band);
      float trailBand = (distW - (uWaveRadius - 0.58)) / 0.36;
      float trailWave = 0.45 * exp(-trailBand * trailBand);
      float totalWave = (ringWave + trailWave) * uWaveAmp;
      waveH += totalWave * 0.055;
      seaFoamExtra = clamp((ringWave * 1.05 + trailWave * 0.55) * uWaveAmp, 0.0, 1.0);
      vec2 dirW = deltaW / max(0.01, distW);
      dHdx += -2.0 * band * ringWave * uWaveAmp * 0.14 * dirW.x;
      dHdz += -2.0 * band * ringWave * uWaveAmp * 0.14 * dirW.y;
    }

    p.y += waveH;
    normal = normalize(vec3(-dHdx * 2.6, 1.0, -dHdz * 2.6));

    // Wind-driven white foam streaks & breaking crests
    float crestMask = smoothstep(0.62, 1.0, w1 * 0.65 + w2 * 0.45);
    float streakMask = smoothstep(0.76, 0.98, sin(p.x * 2.6 + p.z * 5.2 - uTime * 2.2) * 0.5 + 0.5);
    seaFoamExtra = clamp(seaFoamExtra + crestMask * 0.42 + streakMask * 0.24, 0.0, 1.0);

    // Sweeping golden-amber Lighthouse beacon shimmer reflected on the stormy sea surface
    if (uBeacon > 0.01) {
      vec2 fromLh = p.xz - uLocalPos[2].xz;
      float distLh = length(fromLh);
      vec2 lhDir = fromLh / max(0.05, distLh);
      vec2 beamDir = vec2(cos(uBeaconBearing), sin(uBeaconBearing));
      float align = abs(dot(lhDir, beamDir));
      float cone = pow(clamp(align, 0.0, 1.0), 14.0);
      float fade = (1.0 - smoothstep(0.6, 6.2, distLh)) * smoothstep(0.25, 0.9, distLh);
      beaconGlint = cone * fade * uBeacon * (0.65 + 0.35 * crestMask);
    }
  }

  vec3 worldPos = (modelMatrix * vec4(p, 1.0)).xyz;
  vec3 viewDir = normalize(transpose(mat3(modelViewMatrix)) * vec3(0.0, 0.0, 1.0));
  vec3 worldView = normalize(mat3(modelMatrix) * viewDir);

  float emissive = pigment.a;
  if (isLantern) {
    emissive *= (0.92 + 0.12 * sin(uTime * 6.5)) * uBeacon;
  } else if (isBuoy && emissive > 0.5) {
    emissive *= (0.86 + 0.18 * sin(uTime * 5.2 + worldPos.x * 1.9)) * uBuoyLight;
  }

  // Bioluminescent cyan-white energy surge traveling up Iki-Turso's dorsal spines, gills & throat!
  float bioSurge = 0.0;
  if (isBoss && uWaterCharge > 0.01 && emissive > 0.28 && emissive < 1.1) {
    float wavePhase = 0.78 + 0.30 * sin(uTime * 18.0 - pLocal.y * 5.0);
    bioSurge = clamp(uWaterCharge * wavePhase, 0.0, 1.6);
    emissive = max(emissive, bioSurge * 1.55);
  }

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), isSea ? 2.6 : 2.1);
  float rim = fresnel * (0.42 + 0.58 * max(0.0, dot(normal, vec3(-0.38, 0.68, -0.58))));

  vec3 halfVec = normalize(keyDir + worldView);
  float specPow = isSea ? 36.0 : (isBoss ? 28.0 : 12.0);
  float specGain = isSea ? 0.42 : (isBoss ? 0.36 : 0.08);
  float spec = pow(max(0.0, dot(normal, halfVec)), specPow) * specGain;

  vec3 keyColor = vec3(0.76, 0.90, 1.0) * (0.88 * uLightLevels.x);
  vec3 ambColor = vec3(0.16, 0.26, 0.34) * (0.72 + 0.80 * uLightLevels.y);
  vec3 rimColor = mix(vec3(0.32, 0.84, 0.98), vec3(0.55, 0.98, 1.0), clamp(uWaterCharge, 0.0, 1.0)) * (0.82 * uLightLevels.z);

  vec3 lit = ambColor + keyColor * (0.22 + 0.78 * diff) + rimColor * rim * (isBoss ? 1.02 : (isSea ? 0.65 : 0.40));

  for (int i = 0; i < 3; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    float ndl = max(0.0, dot(normal, ray / max(0.02, d)));
    lit += uLocalColor[i] * att * (0.30 + 0.70 * ndl);
  }

  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.34, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 1.35, abs(worldPos.y - 0.08));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.9;
  }

  vec3 baseCol = pigment.rgb;
  if (isSea && seaFoamExtra > 0.01) {
    baseCol = mix(baseCol, vec3(0.84, 0.96, 1.0), seaFoamExtra * 0.78);
  }

  vec3 finalCol = baseCol * lit + keyColor * spec;
  if (isSea && beaconGlint > 0.005) {
    finalCol += vec3(1.0, 0.74, 0.30) * beaconGlint * 0.85;
  }

  if (bioSurge > 0.02) {
    finalCol = mix(finalCol, vec3(0.45, 0.98, 1.0) * (1.28 + bioSurge * 0.85), clamp(bioSurge * 0.78, 0.0, 1.0));
  } else if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.08 + emissive * 0.56), clamp(emissive, 0.0, 1.0));
  }
  if (isBoss && uHitFlash > 0.005) {
    finalCol = mix(finalCol, vec3(0.88, 0.98, 1.0), uHitFlash * 0.65);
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
uniform mat4 uGroupMat[${MAX_IKI_V2_GROUPS}];
uniform float uTime;
uniform float uBeacon;
uniform float uBuoyLight;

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

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_IKI_V2_GROUPS - 1});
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

  vec2 major = abs(cxy) > 1e-5 ? normalize(vec2(l1 - cyy, cxy)) : (cxx >= cyy ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec2 minor = vec2(-major.y, major.x);
  float r1 = min(380.0, 2.6 * sqrt(l1));
  float r2 = min(380.0, 2.6 * sqrt(l2));
  vec2 pxOffset = major * (corner.x * r1) + minor * (corner.y * r2);

  float intensity = 1.0;
  if (grp == 7) {
    intensity = (0.90 + 0.14 * sin(uTime * 6.0)) * uBeacon;
  } else if (grp == 8 || grp == 9) {
    intensity = (0.86 + 0.18 * sin(uTime * 5.2 + p.x * 2.1)) * uBuoyLight;
  }

  gl_Position = clip + vec4((pxOffset / (uBuffer * 0.5)) * clip.w, 0.0, 0.0);
  vOffset = corner * 2.6;
  vColor = vec4(col.rgb, col.a * intensity);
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
      uLightLevels: { value: new Vector3(1.14, 0.72, 0.62) },
      uLocalPos: {
        value: [
          new Vector3(...BUOY_LIGHT_POSITIONS[0]),
          new Vector3(...BUOY_LIGHT_POSITIONS[1]),
          new Vector3(...LIGHTHOUSE_LANTERN_POS),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#ff922c').multiplyScalar(1.35),
          new Color('#ff922c').multiplyScalar(1.35),
          new Color('#ffb44c').multiplyScalar(1.65),
        ],
      },
      uLocalRange: { value: [3.2, 3.2, 5.4] },
      uPulseCenter: { value: new Vector3(0, 0.06, IKI_V2_BASE_Z) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#6ef6ff') },
      uWaveCenter: { value: new Vector3(0, 0.0, IKI_V2_BASE_Z) },
      uWaveRadius: { value: 0.0 },
      uWaveAmp: { value: 0.0 },
      uTime: { value: 0.0 },
      uBeacon: { value: 1.0 },
      uBuoyLight: { value: 1.0 },
      uBeaconBearing: { value: 0.7 },
      uWaterCharge: { value: 0.0 },
      uHitFlash: { value: 0.0 },
      uSubmergeY: { value: -10.0 },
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
      uBeacon: { value: 1.0 },
      uBuoyLight: { value: 1.0 },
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

export function createIkiV2CloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_IKI_V2_GROUPS }, () => new Matrix4())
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
