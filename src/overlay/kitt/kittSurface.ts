// Deterministic seeded Gaussian splat builder for K.I.T.T. Miami Vice Raid Arena

export type Vec3 = [number, number, number]
export const TAU = Math.PI * 2
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v
}

export function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

export function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
}

export function mixColor(hexA: number, hexB: number, t: number) {
  const u = clamp(t, 0, 1)
  const r = Math.round(((hexA >> 16) & 255) * (1 - u) + ((hexB >> 16) & 255) * u)
  const g = Math.round(((hexA >> 8) & 255) * (1 - u) + ((hexB >> 8) & 255) * u)
  const b = Math.round((hexA & 255) * (1 - u) + (hexB & 255) * u)
  return (r << 16) | (g << 8) | b
}

export function pigment(ramp: readonly number[] | number, t: number) {
  if (Array.isArray(ramp)) {
    if (ramp.length === 2) return mixColor(ramp[0], ramp[1], t)
    const u = clamp(t, 0, 1) * (ramp.length - 1)
    const i = Math.min(ramp.length - 2, Math.floor(u))
    return mixColor(ramp[i], ramp[i + 1], u - i)
  }
  return ramp as number
}

function quatFromNormal(n: Vec3): [number, number, number, number] {
  const w = Math.sqrt(Math.max(0, (1 + n[1]) * 0.5))
  if (w > 0.0001) return [n[2] / (2 * w), 0, -n[0] / (2 * w), w]
  return [1, 0, 0, 0]
}

const NEON_FONT: Record<string, [number, number][][]> = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.4], [0.8, 0.4]]],
  C: [[[1, 0.85], [0.7, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0], [0.7, 0], [1, 0.15]]],
  D: [[[0, 0], [0, 1], [0.65, 1], [1, 0.72], [1, 0.28], [0.65, 0], [0, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.75, 0.52]]],
  G: [[[1, 0.85], [0.7, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0], [0.85, 0], [1, 0.25], [1, 0.5], [0.55, 0.5]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.52], [1, 0.52]]],
  I: [[[0.2, 1], [0.8, 1]], [[0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
  K: [[[0, 0], [0, 1]], [[1, 1], [0, 0.5], [1, 0]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  M: [[[0, 0], [0, 1], [0.5, 0.45], [1, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.2, 0], [0.8, 0], [1, 0.25], [1, 0.75], [0.8, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0]]],
  P: [[[0, 0], [0, 1], [0.75, 1], [1, 0.82], [1, 0.62], [0.75, 0.48], [0, 0.48]]],
  S: [[[1, 0.88], [0.75, 1], [0.2, 1], [0, 0.82], [0, 0.62], [0.25, 0.5], [0.75, 0.48], [1, 0.32], [1, 0.14], [0.75, 0], [0.2, 0], [0, 0.14]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  U: [[[0, 1], [0, 0.22], [0.22, 0], [0.78, 0], [1, 0.22], [1, 1]]],
  V: [[[0, 1], [0.5, 0], [1, 1]]],
  Y: [[[0, 1], [0.5, 0.52], [1, 1]], [[0.5, 0.52], [0.5, 0]]],
  'ラ': [[[0.15, 0.95], [0.85, 0.95]], [[0.05, 0.62], [0.95, 0.62], [0.6, 0.1], [0.2, 0]]],
  'メ': [[[0.85, 0.95], [0.15, 0.05]], [[0.2, 0.75], [0.8, 0.3]]],
  'ン': [[[0.15, 0.85], [0.4, 0.7]], [[0.15, 0.1], [0.9, 0.75]]],
  'ネ': [[[0.5, 1], [0.5, 0.8]], [[0.1, 0.72], [0.85, 0.72], [0.15, 0.25]], [[0.5, 0.48], [0.5, 0]], [[0.62, 0.42], [0.92, 0.18]]],
  'ル': [[[0.3, 0.92], [0.25, 0.3], [0.05, 0.02]], [[0.65, 0.95], [0.65, 0.08], [0.98, 0.38]]],
}

export type SolidBucket = {
  count: number
  pos: Float32Array
  scale: Float32Array
  color: Float32Array
  normal: Float32Array
  quat: Float32Array
  shape: Uint8Array
  group: Float32Array
}

export type SoftBucket = {
  count: number
  pos: Float32Array
  scale: Float32Array
  color: Float32Array
  quat: Float32Array
  group: Float32Array
  additive: Uint8Array
}

export type KittDioramaCloud = {
  table: SolidBucket
  boss: SolidBucket
  soft: SoftBucket
}

type DotOpts = {
  quat?: [number, number, number, number]
  thickness?: number
  shape?: 0 | 1
  group?: number
  emissive?: number
  light?: number
}

export class KittSurface {
  rand: () => number
  private solid = { pos: [] as number[], scale: [] as number[], color: [] as number[], normal: [] as number[], quat: [] as number[], shape: [] as number[], group: [] as number[] }
  private soft = { pos: [] as number[], scale: [] as number[], color: [] as number[], quat: [] as number[], group: [] as number[], additive: [] as number[] }
  defaultShape: 0 | 1 = 1
  defaultGroup = 0

  constructor(seed = 1984) {
    this.rand = seeded(seed)
  }

  dot(p: Vec3, normal: Vec3, radius: number, color: number, opts: DotOpts = {}) {
    const n = normalize(normal)
    const q = opts.quat ?? quatFromNormal(n)
    const thickness = opts.thickness ?? 0.14
    const shape = opts.shape ?? this.defaultShape
    const group = opts.group ?? this.defaultGroup
    const emissive = opts.emissive ?? 0
    const light = opts.light ?? 1
    const variation = light * (0.96 + 0.04 * Math.sin(this.solid.shape.length * 52.11))

    this.solid.pos.push(p[0], p[1], p[2])
    this.solid.scale.push(radius, radius * thickness, radius)
    this.solid.color.push(
      clamp(((color >> 16) & 255) / 255 * variation, 0, 2.5),
      clamp(((color >> 8) & 255) / 255 * variation, 0, 2.5),
      clamp((color & 255) / 255 * variation, 0, 2.5),
      emissive,
    )
    this.solid.normal.push(n[0], n[1], n[2])
    this.solid.quat.push(q[0], q[1], q[2], q[3])
    this.solid.shape.push(shape)
    this.solid.group.push(group)
  }

  glow(p: Vec3, radii: number | Vec3, color: number, alpha = 0.35, opts: { group?: number; additive?: number } = {}) {
    const r: Vec3 = Array.isArray(radii) ? radii : [radii, radii, radii]
    this.soft.pos.push(p[0], p[1], p[2])
    this.soft.scale.push(r[0], r[1], r[2])
    this.soft.color.push(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, alpha)
    this.soft.quat.push(0, 0, 0, 1)
    this.soft.group.push(opts.group ?? this.defaultGroup)
    this.soft.additive.push(opts.additive ?? 1)
  }

  panel(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    normal: Vec3,
    paint: readonly number[] | ((u: number, v: number, p: Vec3) => number),
    opts: { step?: number; radiusMul?: number; thickness?: number; shape?: 0 | 1; emissive?: number; group?: number } = {},
  ) {
    const step = opts.step ?? 0.044
    const wLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const hLen = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])
    const w = Math.max(1, Math.ceil(wLen / step))
    const h = Math.max(1, Math.ceil(hLen / step))
    const radius = step * (opts.radiusMul ?? 0.78)
    const thickness = opts.thickness ?? 0.12
    const shape = opts.shape ?? 1
    const emissive = opts.emissive ?? 0
    const group = opts.group ?? this.defaultGroup

    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const u = (i + 0.5) / w
        const v = (j + 0.5) / h
        const p: Vec3 = [
          (1 - v) * (a[0] * (1 - u) + b[0] * u) + v * (d[0] * (1 - u) + c[0] * u),
          (1 - v) * (a[1] * (1 - u) + b[1] * u) + v * (d[1] * (1 - u) + c[1] * u),
          (1 - v) * (a[2] * (1 - u) + b[2] * u) + v * (d[2] * (1 - u) + c[2] * u),
        ]
        const shade = 0.42 + 0.24 * this.rand() + 0.08 * Math.sin(i * 0.47 + j * 0.33)
        const col = typeof paint === 'function' ? paint(u, v, p) : pigment(paint, shade)
        this.dot(p, normal, radius, col, { thickness, shape, emissive, group })
      }
    }
  }

  block(
    center: Vec3,
    dims: Vec3,
    paint: readonly number[],
    opts: { step?: number; yaw?: number; shape?: 0 | 1; thickness?: number; emissive?: number; group?: number; skipBottom?: boolean } = {},
  ) {
    const step = opts.step ?? 0.048
    const yaw = opts.yaw ?? 0
    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    const shape = opts.shape ?? 1
    const thickness = opts.thickness ?? 0.13
    const emissive = opts.emissive ?? 0
    const group = opts.group ?? this.defaultGroup
    const skipBottom = opts.skipBottom ?? true
    const stoneTint = (this.rand() - 0.5) * 0.16

    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3
      const v = (axis + 2) % 3
      const nu = Math.max(1, Math.ceil(dims[u] / step))
      const nv = Math.max(1, Math.ceil(dims[v] / step))
      for (const sign of [-1, 1]) {
        if (skipBottom && axis === 1 && sign < 0 && center[1] - dims[1] * 0.5 < 0.05) continue
        const nLocal: Vec3 = [0, 0, 0]
        nLocal[axis] = sign
        const normal: Vec3 = [cosY * nLocal[0] + sinY * nLocal[2], nLocal[1], cosY * nLocal[2] - sinY * nLocal[0]]
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const p: Vec3 = [0, 0, 0]
            const grain = 0.35 * Math.sin(i * 0.24 + j * 0.46) + 0.2 * Math.sin(i * 0.85 - j * 0.51)
            p[axis] = sign * dims[axis] * 0.5
            p[u] = ((i + 0.5) / nu - 0.5) * dims[u]
            p[v] = ((j + 0.5) / nv - 0.5) * dims[v]
            const worldP: Vec3 = [
              center[0] + p[0] * cosY + p[2] * sinY,
              center[1] + p[1],
              center[2] - p[0] * sinY + p[2] * cosY,
            ]
            const shade =
              0.46 + stoneTint + 0.14 * (this.rand() - 0.5) + 0.11 * grain +
              0.12 * normal[1] + 0.08 * normal[2] - 0.08 * normal[0]
            this.dot(worldP, normal, step * 0.76, pigment(paint, shade), { thickness, shape, emissive, group })
          }
        }
      }
    }
  }

  tube(
    pathFn: (t: number) => Vec3,
    radiusFn: number | ((t: number) => number),
    colorFn: number | ((t: number, a: number) => number),
    opts: { step?: number; shape?: 0 | 1; thickness?: number; emissive?: number; group?: number } = {},
  ) {
    const step = opts.step ?? 0.032
    const shape = opts.shape ?? 0
    const thickness = opts.thickness ?? 0.42
    const emissive = opts.emissive ?? 0
    const group = opts.group ?? this.defaultGroup
    let length = 0
    let prev = pathFn(0)
    for (let i = 1; i <= 16; i++) {
      const p = pathFn(i / 16)
      length += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])
      prev = p
    }
    const rings = Math.max(2, Math.ceil(length / step))
    for (let i = 0; i <= rings; i++) {
      const t = i / rings
      const p = pathFn(t)
      const lo = pathFn(Math.max(0, t - 0.002))
      const hi = pathFn(Math.min(1, t + 0.002))
      const dir = normalize([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]])
      const ref: Vec3 = Math.abs(dir[2]) > 0.92 ? [1, 0, 0] : [0, 0, 1]
      const u = normalize(cross(dir, ref))
      const v = cross(dir, u)
      const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn
      const count = Math.max(4, Math.ceil((TAU * r) / step))
      for (let j = 0; j < count; j++) {
        const a = (TAU * (j + 0.5 * (i % 2))) / count
        const c = Math.cos(a)
        const s = Math.sin(a)
        const n: Vec3 = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]
        const col = typeof colorFn === 'function' ? colorFn(t, a) : colorFn
        this.dot([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, step * 0.84, col, { thickness, shape, emissive, group })
      }
    }
  }

  rod(a: Vec3, b: Vec3, radius: number, color: number, opts: { step?: number; shape?: 0 | 1; emissive?: number; group?: number } = {}) {
    this.tube((t) => lerpVec(a, b, t), radius, color, opts)
  }

  oval(center: Vec3, axes: Vec3, color: number, opts: { step?: number; shape?: 0 | 1; thickness?: number; emissive?: number; group?: number } = {}) {
    const step = opts.step ?? 0.032
    const [a, b, c] = axes
    const area = 4 * Math.PI * ((a * b + b * c + c * a) / 3)
    const count = Math.max(24, Math.ceil(area / (step * step)))
    const shape = opts.shape ?? this.defaultShape
    const emissive = opts.emissive ?? 0
    const group = opts.group ?? this.defaultGroup
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = i * GOLDEN_ANGLE
      const x = r * Math.cos(theta)
      const z = r * Math.sin(theta)
      this.dot([center[0] + a * x, center[1] + b * y, center[2] + c * z], [x / a, y / b, z / c], step * 0.86, color, {
        thickness: opts.thickness ?? 0.36,
        shape,
        emissive,
        group,
      })
    }
  }

  neonText(
    text: string,
    origin: Vec3,
    rightDir: Vec3,
    upDir: Vec3,
    normal: Vec3,
    opts: { charW?: number; charH?: number; gap?: number; tubeRadius?: number; step?: number; color?: number; glowColor?: number; emissive?: number; group?: number } = {},
  ) {
    const charW = opts.charW ?? 0.14
    const charH = opts.charH ?? 0.22
    const gap = opts.gap ?? 0.045
    const r = opts.tubeRadius ?? 0.014
    const step = opts.step ?? 0.017
    const color = opts.color ?? 0x4dfcff
    const glowColor = opts.glowColor ?? color
    const emissive = opts.emissive ?? 1.25
    const group = opts.group ?? this.defaultGroup

    const chars = [...text]
    const totalW = chars.length * charW + Math.max(0, chars.length - 1) * gap
    const startOffset = -totalW * 0.5
    const toWorld = (lx: number, ly: number): Vec3 => [
      origin[0] + rightDir[0] * lx + upDir[0] * ly,
      origin[1] + rightDir[1] * lx + upDir[1] * ly,
      origin[2] + rightDir[2] * lx + upDir[2] * ly,
    ]

    chars.forEach((ch, idx) => {
      const strokes = NEON_FONT[ch] || NEON_FONT[ch.toUpperCase()]
      const cx = startOffset + idx * (charW + gap)
      if (!strokes) return
      for (const poly of strokes) {
        for (let k = 0; k < poly.length - 1; k++) {
          const p0 = toWorld(cx + poly[k][0] * charW, (poly[k][1] - 0.5) * charH)
          const p1 = toWorld(cx + poly[k + 1][0] * charW, (poly[k + 1][1] - 0.5) * charH)
          const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
          const samples = Math.max(2, Math.ceil(dist / step))
          for (let s = 0; s <= samples; s++) {
            this.dot(lerpVec(p0, p1, s / samples), normal, r * 1.15, color, { thickness: 0.72, shape: 0, emissive, group })
          }
        }
      }
      const mid = toWorld(cx + charW * 0.5, 0)
      this.glow(mid, [charW * 0.75, charH * 0.65, charW * 0.55], glowColor, 0.16, { group, additive: 1 })
    })
  }

  /** Moves solid and soft splats of one group to another where the predicate on position holds. */
  regroup(from: number, to: number, where: (p: Vec3) => boolean) {
    for (const bucket of [this.solid, this.soft]) {
      for (let i = 0; i < bucket.group.length; i++) {
        if (bucket.group[i] !== from) continue
        if (where([bucket.pos[i * 3], bucket.pos[i * 3 + 1], bucket.pos[i * 3 + 2]])) bucket.group[i] = to
      }
    }
  }

  finish(bossGroups: ReadonlySet<number>): KittDioramaCloud {
    const split = (keepBoss: boolean): SolidBucket => {
      const pos: number[] = []
      const scale: number[] = []
      const color: number[] = []
      const normal: number[] = []
      const quat: number[] = []
      const shape: number[] = []
      const group: number[] = []
      const total = this.solid.shape.length
      for (let i = 0; i < total; i++) {
        const isBoss = bossGroups.has(this.solid.group[i])
        if (isBoss !== keepBoss) continue
        const p3 = i * 3
        const p4 = i * 4
        pos.push(this.solid.pos[p3], this.solid.pos[p3 + 1], this.solid.pos[p3 + 2])
        scale.push(this.solid.scale[p3], this.solid.scale[p3 + 1], this.solid.scale[p3 + 2])
        color.push(this.solid.color[p4], this.solid.color[p4 + 1], this.solid.color[p4 + 2], this.solid.color[p4 + 3])
        normal.push(this.solid.normal[p3], this.solid.normal[p3 + 1], this.solid.normal[p3 + 2])
        quat.push(this.solid.quat[p4], this.solid.quat[p4 + 1], this.solid.quat[p4 + 2], this.solid.quat[p4 + 3])
        shape.push(this.solid.shape[i])
        group.push(this.solid.group[i])
      }
      return {
        count: shape.length,
        pos: Float32Array.from(pos),
        scale: Float32Array.from(scale),
        color: Float32Array.from(color),
        normal: Float32Array.from(normal),
        quat: Float32Array.from(quat),
        shape: Uint8Array.from(shape),
        group: Float32Array.from(group),
      }
    }

    return {
      table: split(false),
      boss: split(true),
      soft: {
        count: this.soft.group.length,
        pos: Float32Array.from(this.soft.pos),
        scale: Float32Array.from(this.soft.scale),
        color: Float32Array.from(this.soft.color),
        quat: Float32Array.from(this.soft.quat),
        group: Float32Array.from(this.soft.group),
        additive: Uint8Array.from(this.soft.additive),
      },
    }
  }
}
