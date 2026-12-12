// WebGL 2 Instanced Gaussian Splat Materials for K.I.T.T. Miami Vice Raid Arena
// Integrates seamlessly with Pirstale's ArenaArtLayer, DevRenderPanel & linear Three.js color pipeline.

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
import { orderedDitherGLSL } from '../artPalette'
import type { KittDioramaCloud, SoftBucket, SolidBucket } from './kittSurface'

const DATA_WIDTH = 1024
export const MAX_KITT_GROUPS = 9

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
uniform int uShapeMode; // 0 = authored hybrid, 1 = square, 2 = round
uniform mat4 uGroupMat[${MAX_KITT_GROUPS}];

uniform vec3 uKeyDir;
uniform vec3 uLightLevels; // x = keyIntensity, y = ambientFill, z = rimIntensity
uniform float uBrightness;
uniform float uSaturation;

uniform vec3 uLocalPos[4];
uniform vec3 uLocalColor[4];
uniform float uLocalRange[4];

uniform vec3 uScannerPos;
uniform vec3 uScannerColor;
uniform float uScannerRange;
uniform float uFlicker;
uniform float uStreetLights;

uniform vec3 uPulseCenter;
uniform float uPulseRadius;
uniform float uPulsePower;
uniform vec3 uPulseColor;

uniform float uVoidClipZ;
uniform float uCarShatter;
uniform float uCarChar;
uniform float uTime;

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
  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_KITT_GROUPS - 1});
  bool isCar = (grp == 1 || grp == 2 || grp == 6 || grp == 7);
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  float emberGlow = 0.0;
  if (isCar && uCarShatter > 0.001) {
    vec3 chunk = floor(p * 3.8);
    float h1 = hash31(chunk);
    float h2 = hash31(chunk + vec3(4.1, 2.7, 8.3));
    float h3 = hash31(chunk + vec3(9.4, 1.3, 5.2));
    bool blowsOff = (grp == 1) && ((p.y > 0.36 && h1 > 0.34) || (abs(p.x) > 0.44 && h2 > 0.55));
    if (blowsOff) {
      float fly = clamp(uCarShatter, 0.0, 1.0);
      float tLand = 0.68 + 0.28 * h2;
      float u = min(1.0, fly / tLand);
      float peakH = 0.72 + 1.05 * h2;
      float horizReach = (0.65 + 1.35 * h1) * (1.0 - (1.0 - u) * (1.0 - u));
      vec2 hDir = normalize(vec2(h1 - 0.5, h3 - 0.5) + vec2(0.001));
      float groundY = 0.015 + 0.028 * h3;
      p.xz += hDir * horizReach;
      p.y = mix(p.y, groundY, u * u) + 4.0 * peakH * u * (1.0 - u);
    } else {
      p.y = max(0.015, p.y - uCarChar * 0.03 * (0.4 + 0.6 * h2));
      p.x += (h1 - 0.5) * 0.055 * uCarChar;
      p.z += (h3 - 0.5) * 0.055 * uCarChar;
      float crack = smoothstep(0.68, 0.96, sin(p.x * 24.0 + h1 * 9.0) * cos(p.z * 18.0 + h2 * 7.0));
      emberGlow = crack * uCarChar * (0.65 + 0.35 * sin(uTime * 7.5 + h1 * 15.0));
    }
  }

  p = (gMat * vec4(p, 1.0)).xyz;

  float voidFade = 1.0;
  if (isCar && uVoidClipZ > -50.0) {
    if (p.z < uVoidClipZ) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    voidFade = smoothstep(uVoidClipZ, uVoidClipZ + 0.42, p.z);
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
  if (grp == 4) emissive *= uFlicker;
  if (grp == 8) emissive *= uStreetLights;

  vec3 keyDir = normalize(uKeyDir);
  float diff = max(0.0, dot(normal, keyDir));
  float fresnel = pow(1.0 - abs(dot(normal, worldView)), 2.2);
  float rim = fresnel * (0.45 + 0.55 * max(0.0, dot(normal, vec3(-0.35, 0.55, 0.72))));

  vec3 halfVec = normalize(keyDir + worldView);
  float specPow = (grp == 1) ? 54.0 : 14.0;
  float specMask = (grp == 1) ? 0.82 : (worldPos.y < 0.03 ? 0.24 : 0.06);
  float spec = pow(max(0.0, dot(normal, halfVec)), specPow) * specMask;

  float diffuseScale = (grp == 1) ? 0.52 : 1.0;
  vec3 keyColor = vec3(1.0, 0.75, 0.42) * (0.85 * uLightLevels.x);
  vec3 ambColor = vec3(0.14, 0.12, 0.28) * (0.72 + 0.85 * uLightLevels.y);
  vec3 rimColor = vec3(0.24, 0.94, 1.0) * (0.65 * uLightLevels.z);

  vec3 lit = (ambColor + keyColor * (0.16 + 0.84 * diff)) * diffuseScale + rimColor * rim * (grp == 1 ? 0.95 : 0.58);

  for (int i = 0; i < 4; i++) {
    vec3 ray = uLocalPos[i] - worldPos;
    float d = length(ray);
    float att = 1.0 - smoothstep(0.08, uLocalRange[i], d);
    att *= att;
    vec3 lDir = ray / max(0.02, d);
    float ndl = max(0.0, dot(normal, lDir));
    float localSpec = pow(max(0.0, dot(normal, normalize(lDir + worldView))), grp == 1 ? 36.0 : 18.0) * specMask * 1.1;
    lit += uLocalColor[i] * att * ((0.22 + 0.78 * ndl) * diffuseScale + localSpec);
  }

  {
    vec3 sRay = uScannerPos - worldPos;
    float sd = length(sRay);
    float sAtt = 1.0 - smoothstep(0.04, uScannerRange, sd);
    sAtt = sAtt * sAtt;
    vec3 sDir = sRay / max(0.02, sd);
    float sNdl = max(0.0, dot(normal, sDir));
    float puddleBoost = (worldPos.y < 0.04 && worldPos.z > uScannerPos.z - 0.15)
      ? exp(-abs(worldPos.x - uScannerPos.x) * 4.5) * exp(-max(0.0, worldPos.z - uScannerPos.z) * 0.85) * 0.85
      : 0.0;
    lit += uScannerColor * (sAtt * (0.3 + 0.7 * sNdl) + puddleBoost);
  }

  if (uPulsePower > 0.001) {
    float distXZ = length(worldPos.xz - uPulseCenter.xz);
    float ring = exp(-pow((distXZ - uPulseRadius) / 0.24, 2.0));
    float heightMask = 1.0 - smoothstep(0.0, 0.9, abs(worldPos.y - 0.05));
    lit += uPulseColor * ring * heightMask * uPulsePower * 1.9;
  }

  vec3 baseCol = pigment.rgb;
  if (grp == 8) {
    baseCol *= mix(0.18, 1.0 + max(0.0, uStreetLights - 1.0) * 0.45, clamp(uStreetLights, 0.0, 1.0));
  }
  if (isCar && uCarChar > 0.001) {
    baseCol = mix(baseCol, vec3(0.035, 0.03, 0.035), uCarChar * 0.88);
    emissive *= (1.0 - uCarChar);
  }
  vec3 finalCol = baseCol * lit + keyColor * spec * (grp == 1 ? 0.78 * (1.0 - uCarChar * 0.85) : 0.65);
  if (emissive > 0.01) {
    finalCol = mix(finalCol, baseCol * (1.05 + emissive * 0.65), clamp(emissive, 0.0, 1.0));
  }
  if (emberGlow > 0.01) {
    finalCol += vec3(1.45, 0.38, 0.06) * emberGlow;
  }
  if (voidFade < 0.99) {
    float rimEdge = (1.0 - voidFade) * voidFade * 4.0;
    finalCol = mix(vec3(0.02, 0.01, 0.05), finalCol, voidFade) + vec3(0.35, 0.95, 1.0) * rimEdge * 0.85;
  }

  // Apply DevRenderPanel brightness & saturation cleanly
  finalCol *= uBrightness;
  float luma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
  finalCol = mix(vec3(luma), finalCol, uSaturation);
  // Gentle filmic shoulder before sRGB->linear output
  finalCol = finalCol / (1.0 + max(finalCol, vec3(0.0)) * 0.25);
  vColor = clamp(finalCol, 0.0, 1.8);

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
  float cxx = dot(dx, dx) + 0.25;
  float cyy = dot(dy, dy) + 0.25;
  float cxy = dot(dx, dy);
  float tr = cxx + cyy;
  float det = max(0.0001, cxx * cyy - cxy * cxy);
  float gap = sqrt(max(0.0, 0.25 * tr * tr - det));
  float l1 = max(0.16, 0.5 * tr + gap);
  float l2 = max(0.16, 0.5 * tr - gap);
  vec2 major = abs(cxy) > 1e-5 ? normalize(vec2(l1 - cyy, cxy)) : (cxx >= cyy ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec2 minor = vec2(-major.y, major.x);

  vec2 variance = min(vec2(180.0), sqrt(vec2(l1, l2)));
  vec2 screen = major * variance.x * vOffset.x + minor * variance.y * vOffset.y;
  gl_Position = clip + vec4(screen * 2.0 / uBuffer * clip.w, 0.0, 0.0);
}
`

const solidFragmentShader = /* glsl */ `
precision highp float;
in vec2 vOffset;
in vec3 vColor;
flat in float vSquare;
uniform float uDither;
uniform vec2 uBuffer;
out vec4 outColor;
${orderedDitherGLSL}

void main() {
  vec2 q = abs(vOffset);
  float r2 = mix(dot(q, q), pow(pow(q.x, 6.0) + pow(q.y, 6.0), 1.0 / 3.0), vSquare);
  if (r2 > 1.46) discard;
  vec3 col = vColor;
  if (uDither > 0.0) {
    float raster = min(0.67, 520.0 / max(1.0, uBuffer.y));
    col = orderedPigment(clamp(col, 0.0, 1.0), floor(gl_FragCoord.xy * raster), uDither, 0.44);
  }
  outColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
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
uniform mat4 uGroupMat[${MAX_KITT_GROUPS}];
uniform float uTime;
uniform float uFlicker;
uniform float uStreetLights;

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

  int grp = clamp(int(shape.w + 0.5), 0, ${MAX_KITT_GROUPS - 1});
  mat4 gMat = uGroupMat[grp];
  mat3 gRot = mat3(gMat);

  vec3 p = (gMat * vec4(a.xyz, 1.0)).xyz;
  float alpha = pigment.a;
  if (grp == 4) alpha *= uFlicker;
  if (grp == 5) alpha *= 0.84 + 0.16 * sin(uTime * 2.4 + a.x * 5.0 + a.z * 3.7);
  if (grp == 8) alpha *= uStreetLights;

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
  float cxx = dot(dx, dx) + 0.35;
  float cyy = dot(dy, dy) + 0.35;
  float cxy = dot(dx, dy);
  float tr = cxx + cyy;
  float det = max(0.0001, cxx * cyy - cxy * cxy);
  float gap = sqrt(max(0.0, 0.25 * tr * tr - det));
  float l1 = max(0.22, 0.5 * tr + gap);
  float l2 = max(0.22, 0.5 * tr - gap);
  vec2 major = abs(cxy) > 1e-5 ? normalize(vec2(l1 - cyy, cxy)) : (cxx >= cyy ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  vec2 minor = vec2(-major.y, major.x);

  vec2 variance = min(vec2(220.0), sqrt(vec2(l1, l2)));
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
  const height = Math.max(1, Math.ceil((bucket.count * 4) / DATA_WIDTH))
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
      uKeyDir: { value: new Vector3(0.46, 0.78, 0.42).normalize() },
      uLightLevels: { value: new Vector3(1.15, 0.72, 0.65) },
      uBrightness: { value: 1.0 },
      uSaturation: { value: 1.05 },
      uDither: { value: 0.0 },
      uLocalPos: {
        value: [
          new Vector3(-2.35, 1.85, -1.08),
          new Vector3(2.35, 1.75, -1.78),
          new Vector3(0.75, 3.1, -0.95),
          new Vector3(0.0, 2.25, -3.35),
        ],
      },
      uLocalColor: {
        value: [
          new Color('#25f2ff').multiplyScalar(1.38),
          new Color('#ff36a3').multiplyScalar(1.42),
          new Color('#ffba59').multiplyScalar(1.18),
          new Color('#7a63ff').multiplyScalar(1.15),
        ],
      },
      uLocalRange: { value: [4.8, 4.8, 5.6, 5.2] },
      uScannerPos: { value: new Vector3(0, 0.28, 0.3) },
      uScannerColor: { value: new Color('#ff1c2e').multiplyScalar(1.65) },
      uScannerRange: { value: 2.45 },
      uFlicker: { value: 1.0 },
      uStreetLights: { value: 1.0 },
      uPulseCenter: { value: new Vector3(0, 0.05, -1.0) },
      uPulseRadius: { value: 0.0 },
      uPulsePower: { value: 0.0 },
      uPulseColor: { value: new Color('#2ef7ff') },
      uVoidClipZ: { value: -100.0 },
      uCarShatter: { value: 0.0 },
      uCarChar: { value: 0.0 },
      uTime: { value: 0.0 },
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
      uFlicker: { value: 1.0 },
      uStreetLights: { value: 1.0 },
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

export function createKittCloudObjects(cloud: KittDioramaCloud) {
  const groupMats = Array.from({ length: MAX_KITT_GROUPS }, () => new Matrix4())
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
