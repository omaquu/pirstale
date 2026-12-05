import { seededWearRandom } from './wear'

// Front-face order follows Canvas coordinates. A back view mirrors it horizontally.
export type CurlCorners = [number, number, number, number]

export function cardCurlCorners(seed: number): CurlCorners {
  const random = seededWearRandom(seed * 11.9 + 41)
  const countRoll = random()
  const count = countRoll < .62 ? 1 : countRoll < .93 ? 2 : 3
  const candidates = [0, 1, 2, 3].map(index => ({ index, order: random() }))
  candidates.sort((a, b) => a.order - b.order)
  const corners: CurlCorners = [0, 0, 0, 0]
  candidates.slice(0, count).forEach(({ index }, rank) => {
    corners[index] = rank === 0 ? .74 + random() * .26 : .40 + random() * .39
  })
  return corners
}

const diagonal = Math.SQRT1_2
const minSpan = .135
const spanGain = .145
const minBend = .90
const bendGain = .68

// The same cylindrical fold as the shader, in card-width units, for slot hot spots.
export function cardCurlOffset(u: number, v: number, aspect: number, wear: number, corners: CurlCorners) {
  const strength = corners[(v < .5 ? 2 : 0) + (u >= .5 ? 1 : 0)]
  if (!strength || !wear) return [0, 0, 0]
  const span = minSpan + strength * spanGain
  const inside = (Math.min(u, 1 - u) + Math.min(v, 1 - v) * aspect) * diagonal
  const distance = Math.max(0, span - inside)
  const radius = span / ((minBend + strength * bendGain) * wear)
  const angle = distance / radius
  const shift = (distance - radius * Math.sin(angle)) * diagonal
  return [(u < .5 ? 1 : -1) * shift, (v < .5 ? 1 : -1) * shift, radius * (1 - Math.cos(angle))]
}

export const curlShapeShader = /* glsl */ `
uniform vec4 uCurlCorners;
uniform vec2 uCurlSize;
uniform float uCurlSpanScale;
uniform float uFlipSign;
varying vec3 vCurlNormal;
varying vec3 vFlatNormal;
varying float vBend;

vec3 foldCorner(vec3 p, vec2 uv, float wear) {
  vec2 frontUv = vec2(uFlipSign < 0.0 ? 1.0 - uv.x : uv.x, uv.y);
  vec2 strengths = frontUv.y < 0.5 ? uCurlCorners.zw : uCurlCorners.xy;
  float strength = frontUv.x < 0.5 ? strengths.x : strengths.y;
  const float diagonal = 0.70710678;
  vFlatNormal = normalMatrix * vec3(0.0, 0.0, 1.0);
  vCurlNormal = vFlatNormal;
  vBend = 0.0;
  if (strength > 0.0 && wear > 0.0) {
    float span = (${minSpan} + strength * ${spanGain}) * uCurlSpanScale;
    vec2 inset = min(uv, 1.0 - uv) * vec2(1.0, uCurlSize.y / uCurlSize.x);
    float distance = max(0.0, span - (inset.x + inset.y) * diagonal);
    float radius = span / ((${minBend} + strength * ${bendGain}) * wear);
    float angle = distance / radius;
    vec2 towardCenter = mix(vec2(1.0), vec2(-1.0), step(vec2(0.5), uv)) * diagonal;
    p.xy += towardCenter * (distance - radius * sin(angle)) * uCurlSize.x;
    p.z += uFlipSign * radius * (1.0 - cos(angle)) * uCurlSize.x;
    vCurlNormal = normalMatrix * vec3(towardCenter * sin(angle) * uFlipSign, cos(angle));
    vBend = angle;
  }
  return p;
}
`

export const curlLightShader = /* glsl */ `
varying vec3 vCurlNormal;
varying vec3 vFlatNormal;
varying float vBend;

vec3 lightFold(vec3 ink) {
  vec3 light = normalize(vec3(-0.56, 0.74, 0.82));
  vec3 surface = normalize(vCurlNormal);
  vec3 sheet = normalize(vFlatNormal);
  vec3 halfLight = normalize(light + vec3(0.0, 0.0, 1.0));
  float diffuse = dot(surface, light) - dot(sheet, light);
  float sheen = pow(max(dot(surface, halfLight), 0.0), 12.0);
  float fold = smoothstep(0.0, 0.20, vBend);
  return ink * (1.0 + clamp(diffuse * 0.79, -0.58, 0.26) * fold)
    + vec3(0.17, 0.14, 0.11) * sheen * fold;
}
`
