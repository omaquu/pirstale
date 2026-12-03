// SyntaxSplat-inspired SDF surface sampler & light baker for Pirstale actors.
// Follows SyntaxSplat's authoring & baking architecture (smooth union, carving,
// SDF gradient normals, SDF ambient occlusion, sun soft shadows, and point lights).
const fs = require('node:fs')
const path = require('node:path')
const { KIT } = require('@shapeshift-labs/ink-studio').load()

// ---------------------------------------------------------------------------
// Math & procedural noise helpers (matching SyntaxSplat engine.js)
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const scale3 = (c, s) => [c[0] * s, c[1] * s, c[2] * s]
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashCell(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
  let fx = x - ix, fy = y - iy, fz = z - iz
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  fz = fz * fz * (3 - 2 * fz)
  const c = (a, b, d) => hashCell(ix + a, iy + b, iz + d)
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), fx)
  const x10 = lerp(c(0, 1, 0), c(1, 1, 0), fx)
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), fx)
  const x11 = lerp(c(0, 1, 1), c(1, 1, 1), fx)
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz)
}

function fbm(x, y, z, octaves = 3) {
  let amp = 0.5, sum = 0, norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, z)
    norm += amp
    x *= 2.03; y *= 2.03; z *= 2.03; amp *= 0.5
  }
  return sum / norm
}

// ---------------------------------------------------------------------------
// SDF shapes & primitives
// ---------------------------------------------------------------------------
const sphere = (r) => ({ base: (x, y, z) => Math.hypot(x, y, z) - r, half: [r, r, r] })

const ellipsoid = (rx, ry, rz) => ({
  base: (x, y, z) => {
    const k0 = Math.hypot(x / rx, y / ry, z / rz)
    const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz))
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
  },
  half: [rx, ry, rz],
})

const box = (hx, hy, hz, r = 0) => ({
  base: (x, y, z) => {
    const qx = Math.abs(x) - hx + r
    const qy = Math.abs(y) - hy + r
    const qz = Math.abs(z) - hz + r
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
  },
  half: [hx, hy, hz],
})

const cylinder = (r, h) => ({
  base: (x, y, z) => {
    const dx = Math.hypot(x, z) - r
    const dy = Math.abs(y) - h
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  },
  half: [r, h, r],
})

const cone = (h, r1, r2) => ({
  base: (x, y, z) => {
    const qx = Math.hypot(x, z)
    const k2x = r2 - r1, k2y = 2 * h
    const cax = qx - Math.min(qx, y < 0 ? r1 : r2), cay = Math.abs(y) - h
    const f = clamp(((r2 - qx) * k2x + (h - y) * k2y) / (k2x * k2x + k2y * k2y), 0, 1)
    const cbx = qx - r2 + k2x * f, cby = y - h + k2y * f
    const s = cbx < 0 && cay < 0 ? -1 : 1
    return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby))
  },
  half: [Math.max(r1, r2), h, Math.max(r1, r2)],
})

const torus = (R, r, o = {}) => {
  const n = o.n || 0, amp = o.amp || 0, big = r * (1 + amp)
  return {
    base: (x, y, z) =>
      Math.hypot(Math.hypot(x, z) - R, y) - (n ? r * (1 + amp * Math.sin(n * Math.atan2(z, x))) : r),
    half: [R + big, big, R + big],
  }
}

function eulerMatrix(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx)
  const cy = Math.cos(ry), sy = Math.sin(ry)
  const cz = Math.cos(rz), sz = Math.sin(rz)
  // XYZ Euler transpose (world -> local)
  return [
    cy * cz, cy * sz, -sy,
    sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy,
    cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy,
  ]
}

function finishPrim(sdf, min, max, o) {
  return {
    sdf,
    min,
    max,
    color: o.color || [1, 1, 1],
    colorFn: o.colorFn || null,
    tag: o.tag || '',
    shape: o.shape || '',
    emissive: o.emissive === true ? 1 : o.emissive || 0,
    sub: !!o.sub,
    subK: o.subK ?? 0.02,
  }
}

function prim(shape, o = {}) {
  const [px, py, pz] = o.pos || [0, 0, 0]
  const base = shape.base
  let sdf, half = shape.half
  if (o.rot) {
    const R = eulerMatrix(o.rot[0], o.rot[1], o.rot[2])
    sdf = (x, y, z) => {
      const dx = x - px, dy = y - py, dz = z - pz
      return base(R[0] * dx + R[1] * dy + R[2] * dz, R[3] * dx + R[4] * dy + R[5] * dz, R[6] * dx + R[7] * dy + R[8] * dz)
    }
    const r = Math.hypot(half[0], half[1], half[2])
    half = [r, r, r]
  } else {
    sdf = (x, y, z) => base(x - px, y - py, z - pz)
  }
  return finishPrim(sdf, [px - half[0], py - half[1], pz - half[2]], [px + half[0], py + half[1], pz + half[2]], o)
}

function limb(a, b, r1, r2, o = {}) {
  const ax = a[0], ay = a[1], az = a[2]
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az
  const L2 = bx * bx + by * by + bz * bz || 1e-9
  const L = Math.sqrt(L2)
  const amp = o.rib || 0, freq = o.freq || 0, phase = o.phase || 0
  const sdf = (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az
    const h = clamp((px * bx + py * by + pz * bz) / L2, 0, 1)
    let r = r1 + (r2 - r1) * h
    if (amp) r *= 1 + amp * Math.sin((phase + h * L) * freq)
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r
  }
  const R = Math.max(r1, r2) * (1 + Math.abs(amp))
  return finishPrim(
    sdf,
    [Math.min(ax, b[0]) - R, Math.min(ay, b[1]) - R, Math.min(az, b[2]) - R],
    [Math.max(ax, b[0]) + R, Math.max(ay, b[1]) + R, Math.max(az, b[2]) + R],
    o,
  )
}

function catmull(pts, sub = 2) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1]
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t
      out.push(
        [0, 1, 2].map(
          (k) =>
            0.5 *
            (2 * p1[k] +
              (p2[k] - p0[k]) * t +
              (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
              (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3),
        ),
      )
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

function curve(pts, r1, r2, o = {}) {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]))
  }
  const total = cum[cum.length - 1] || 1
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    out.push(limb(pts[i], pts[i + 1], lerp(r1, r2, cum[i] / total), lerp(r1, r2, cum[i + 1] / total), { ...o, phase: cum[i] }))
  }
  return out
}

// ---------------------------------------------------------------------------
// SyntaxSplat Part Sampler & Baked Lighting
// ---------------------------------------------------------------------------
function buildPart(o) {
  const positives = o.prims.filter((q) => !q.sub)
  const negatives = o.prims.filter((q) => q.sub)
  const k = o.k || 0
  const size = o.size || 0.022
  const band = o.band || Math.max(0.012, size * 1.35)
  const coverage = o.coverage || 3.2
  const pad = band + k

  const min = [1e9, 1e9, 1e9]
  const max = [-1e9, -1e9, -1e9]
  const pBounds = positives.map((q) => {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], q.min[a] - pad)
      max[a] = Math.max(max[a], q.max[a] + pad)
    }
    return {
      cx: (q.min[0] + q.max[0]) / 2,
      cy: (q.min[1] + q.max[1]) / 2,
      cz: (q.min[2] + q.max[2]) / 2,
      cr: Math.hypot(q.max[0] - q.min[0], q.max[1] - q.min[1], q.max[2] - q.min[2]) / 2,
    }
  })
  const nBounds = negatives.map((q) => ({
    cx: (q.min[0] + q.max[0]) / 2,
    cy: (q.min[1] + q.max[1]) / 2,
    cz: (q.min[2] + q.max[2]) / 2,
    cr: Math.hypot(q.max[0] - q.min[0], q.max[1] - q.min[1], q.max[2] - q.min[2]) / 2,
  }))

  let hitIdx = 0
  function sdf(x, y, z) {
    let d = 1e9, raw = 1e9, hit = 0
    for (let i = 0; i < positives.length; i++) {
      const b = pBounds[i]
      if (Math.hypot(x - b.cx, y - b.cy, z - b.cz) - b.cr > d + k) continue
      const di = positives[i].sdf(x, y, z)
      if (di < raw) { raw = di; hit = i }
      if (k > 0) {
        const h = clamp(0.5 + (0.5 * (d - di)) / k, 0, 1)
        d = lerp(d, di, h) - k * h * (1 - h)
      } else if (di < d) {
        d = di
      }
    }
    for (let i = 0; i < negatives.length; i++) {
      const b = nBounds[i]
      const sk = negatives[i].subK
      if (Math.hypot(x - b.cx, y - b.cy, z - b.cz) - b.cr > Math.abs(d) + sk + 0.15) continue
      const di = -negatives[i].sdf(x, y, z)
      if (sk > 0) {
        const h = clamp(0.5 - (0.5 * (di - d)) / sk, 0, 1)
        d = lerp(di, d, h) + sk * h * (1 - h)
      } else {
        d = Math.max(d, di)
      }
    }
    hitIdx = hit
    return d
  }

  return {
    partId: o.partId,
    positives,
    sdf,
    hitPrim: () => positives[hitIdx],
    min,
    max,
    center: [0, 1, 2].map((a) => (min[a] + max[a]) / 2),
    radius: Math.hypot((max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2),
    size,
    band,
    coverage,
    count: o.count || 0,
    areaFrac: o.areaFrac || 1,
    colorFn: o.colorFn || null,
    caster: o.caster !== false,
    emissive: !!o.emissive,
    shape: o.shape || 'round',
  }
}

function bakeActor(name, buildFn, lighting, seedBase) {
  const parts = []
  const addPart = (o) => {
    const p = buildPart(o)
    parts.push(p)
    return p
  }
  buildFn(addPart)

  const casters = parts.filter((p) => p.caster && !p.emissive)
  function sceneSDF(x, y, z) {
    let best = 1e9
    for (let i = 0; i < casters.length; i++) {
      const p = casters[i]
      if (Math.hypot(x - p.center[0], y - p.center[1], z - p.center[2]) - p.radius > best) continue
      const d = p.sdf(x, y, z)
      if (d < best) best = d
    }
    return best
  }

  function softShadow(x, y, z, dx, dy, dz, maxT) {
    let res = 1, t = 0.045
    for (let i = 0; i < 22 && t < maxT; i++) {
      const h = sceneSDF(x + dx * t, y + dy * t, z + dz * t)
      if (h < 0.0025) return 0
      res = Math.min(res, (8 * h) / t)
      t += clamp(h, 0.035, 0.45)
    }
    return res
  }

  const { sun, sky, ground, aoMin, lights = [] } = lighting
  const sdir = norm3(sun.dir)
  const splatRecords = []

  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi]
    const rng = mulberry32(seedBase + pi * 7919)

    // Estimate surface area & count
    let targetCount = p.count
    if (!targetCount) {
      const probes = 3200
      let inShell = 0
      for (let i = 0; i < probes; i++) {
        const qx = lerp(p.min[0], p.max[0], rng())
        const qy = lerp(p.min[1], p.max[1], rng())
        const qz = lerp(p.min[2], p.max[2], rng())
        if (Math.abs(p.sdf(qx, qy, qz)) < p.band) inShell++
      }
      const vol = (p.max[0] - p.min[0]) * (p.max[1] - p.min[1]) * (p.max[2] - p.min[2])
      const area = (Math.max(inShell, 1) / probes) * (vol / (2 * p.band)) * p.areaFrac
      targetCount = Math.max(40, Math.min(11500, Math.round((p.coverage * area) / (3.14 * p.size * p.size))))
    }

    const e = 0.0015
    const g = [0, 0, 0]
    const grad = (x, y, z) => {
      g[0] = p.sdf(x + e, y, z) - p.sdf(x - e, y, z)
      g[1] = p.sdf(x, y + e, z) - p.sdf(x, y - e, z)
      g[2] = p.sdf(x, y, z + e) - p.sdf(x, y, z - e)
      const l = Math.hypot(g[0], g[1], g[2]) || 1
      g[0] /= l; g[1] /= l; g[2] /= l
    }

    let made = 0
    const maxTries = targetCount * 380
    for (let tries = 0; made < targetCount && tries < maxTries; tries++) {
      let x = lerp(p.min[0], p.max[0], rng())
      let y = lerp(p.min[1], p.max[1], rng())
      let z = lerp(p.min[2], p.max[2], rng())
      let d = p.sdf(x, y, z)
      if (Math.abs(d) >= p.band) continue
      for (let step = 0; step < 4; step++) {
        grad(x, y, z)
        x -= g[0] * d
        y -= g[1] * d
        z -= g[2] * d
        d = p.sdf(x, y, z)
      }
      if (Math.abs(d) > 0.0035) continue

      const q = p.hitPrim()
      grad(x, y, z)
      const n = [g[0], g[1], g[2]]
      const lp = [x, y, z]

      let col = p.colorFn ? p.colorFn(lp, n, q, rng) : q.colorFn ? q.colorFn(lp, n, q, rng) : q.color
      const isEmissive = p.emissive || q.emissive > 0
      if (isEmissive) {
        const em = q.emissive || 1
        col = [clamp(col[0] * em, 0, 1), clamp(col[1] * em, 0, 1), clamp(col[2] * em, 0, 1)]
      } else {
        const aoSample = sceneSDF(x + n[0] * 0.14, y + n[1] * 0.14, z + n[2] * 0.14)
        const ao = aoMin + (1 - aoMin) * clamp(aoSample / 0.14, 0, 1)
        const hemi = 0.5 + 0.5 * n[1]
        let lr = lerp(ground[0], sky[0], hemi) * ao
        let lg = lerp(ground[1], sky[1], hemi) * ao
        let lb = lerp(ground[2], sky[2], hemi) * ao

        const ndl = n[0] * sdir[0] + n[1] * sdir[1] + n[2] * sdir[2]
        if (ndl > 0) {
          const sh = sun.shadow === false ? 1 : softShadow(x + n[0] * 0.02, y + n[1] * 0.02, z + n[2] * 0.02, sdir[0], sdir[1], sdir[2], sun.reach || 5)
          const s = ndl * sh
          lr += sun.col[0] * s
          lg += sun.col[1] * s
          lb += sun.col[2] * s
        }

        for (let li = 0; li < lights.length; li++) {
          const L = lights[li]
          const dx = L.pos[0] - x, dy = L.pos[1] - y, dz = L.pos[2] - z
          const dist = Math.hypot(dx, dy, dz) || 1e-5
          const atten = (L.power * Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / dist)) / (1 + L.k * dist * dist)
          if (atten < 0.005) continue
          lr += L.col[0] * atten
          lg += L.col[1] * atten
          lb += L.col[2] * atten
        }

        const jitter = 0.92 + 0.16 * rng()
        col = [clamp(col[0] * lr * jitter, 0, 1), clamp(col[1] * lg * jitter, 0, 1), clamp(col[2] * lb * jitter, 0, 1)]
      }

      const r = p.size * (0.92 + 0.24 * rng())
      const isSquare = (q.shape || p.shape) === 'square'
      const flags = (isEmissive ? 1 : 0) | (isSquare ? 2 : 0)
      splatRecords.push([x, y, z, col[0], col[1], col[2], p.partId, r, flags, n[0], n[1], n[2]])
      made++
    }
  }

  // Pack 16 bytes per splat (byte 12: bit 0 = emissive, bit 1 = square splat shape)
  const buf = Buffer.alloc(splatRecords.length * 16)
  for (let i = 0; i < splatRecords.length; i++) {
    const [x, y, z, r, g, b, partId, rad, flags, nx, ny, nz] = splatRecords[i]
    const j = i * 16
    buf.writeInt16LE(clamp(Math.round(x * 4096), -32767, 32767), j)
    buf.writeInt16LE(clamp(Math.round(y * 4096), -32767, 32767), j + 2)
    buf.writeInt16LE(clamp(Math.round(z * 4096), -32767, 32767), j + 4)
    buf[j + 6] = clamp(Math.round(r * 255), 0, 255)
    buf[j + 7] = clamp(Math.round(g * 255), 0, 255)
    buf[j + 8] = clamp(Math.round(b * 255), 0, 255)
    buf[j + 9] = partId & 255
    buf.writeUInt16LE(clamp(Math.round(rad * 16384), 1, 65535), j + 10)
    buf[j + 12] = flags
    buf[j + 13] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255)
    buf[j + 14] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255)
    buf[j + 15] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255)
  }
  return { name, count: splatRecords.length, buf }
}

// ---------------------------------------------------------------------------
// Color palettes (albedos designed for baked lighting per AUTHORING.md §5)
// ---------------------------------------------------------------------------
const C = {
  // Skeleton Dragon Boss: warm aged ivory highlights -> deep indigo bone shadows + vibrant spectral emerald soul fire
  boneDark: hex(0x223859),
  boneMid: hex(0x7fb0d4),
  boneLight: hex(0xf4eed8),
  boneTip: hex(0xfffbe8),
  hornDark: hex(0x3a3238),
  plinthDark: hex(0x1d273b),
  plinthMid: hex(0x4a6182),
  soulTeal: hex(0x4effd0),
  soulCore: hex(0xd4fff4),
  wingDark: hex(0x281924),
  amberHot: hex(0xffbd45),
  amberCore: hex(0xfff0a3),
  // Hero crisp high-contrast Image-2 palette (slender anime silhouette, ivory blouse, deep pleated navy-teal skirt, crisp socks)
  laceWhite: hex(0xfaf8f2),
  blouseShadow: hex(0xc2cce0),
  leatherDark: hex(0x13253d),
  leatherMid: hex(0x224669),
  leatherSheen: hex(0x4079a8),
  sockBlue: hex(0x9abbe0),
  sockLight: hex(0xe2f0ff),
  eyeGlow: hex(0x5c342b),
  eyeDark: hex(0x1d1314),
  lipPink: hex(0xe08991),
  skinWarm: hex(0xf9cfb6),
  skinShadow: hex(0xd99e84),
  // Ember Boss (Tuhkakuningas Volcanic Citadel: charred obsidian + vibrant molten gold-magma)
  obsidianDark: hex(0x17121c),
  obsidianMid: hex(0x3c2d3a),
  obsidianRim: hex(0x73596b),
  magmaRed: hex(0xf53d0c),
  magmaOrange: hex(0xff921c),
  magmaCore: hex(0xfff6b0),
  // Shadow Spider Boss (glossy deep sapphire-obsidian + vibrant neon crimson-pink + bright ice web)
  obsDark: hex(0x141936),
  obsMid: hex(0x2c3f6b),
  obsEdge: hex(0x587bb5),
  spiderPink: hex(0xff3d8e),
  spiderGlow: hex(0xff88bd),
  webIce: hex(0xc8eeff),
  // Bright Hero colors (self-bright per AUTHORING.md §7 so small heroes pop clearly!)
  cloakDark: hex(0x523688),
  cloakMid: hex(0x7c54bf),
  cloakTrim: hex(0xf5c976),
  skin: hex(0xffd7c9),
  hairDark: hex(0x8d5ed1),
  hairLight: hex(0xe3b8ff),
  bootSteel: hex(0x9fb6d4),
  armorLight: hex(0xd5e4f5),
  gold: hex(0xf7c568),
  goldBright: hex(0xffe9a6),
  foxFur: hex(0xf2934b),
  batWing: hex(0x4d3478),
  batEdge: hex(0xa474e8),
  angelFeather: hex(0xf0f8ff),
  runeCyan: hex(0x64f5ec),
  bladeSteel: hex(0xdbe8f8),
  crimson: hex(0xf5567c),
}

// Lighting setups
const bossBoneLighting = {
  // Calibrated moonlit graveyard lighting (no overexposure clamping to flat white!)
  sun: { dir: [-0.52, 0.76, 0.38], col: [0.64, 0.74, 0.88], reach: 6, shadow: true },
  sky: [0.20, 0.28, 0.42],
  ground: [0.04, 0.07, 0.12],
  aoMin: 0.14,
  lights: [
    // Twin warm graveyard fire braziers illuminating claws, forearms & lower jaw
    { pos: [-1.08, 0.65, 0.88], col: [1.0, 0.48, 0.14], power: 0.95, k: 2.2 },
    { pos: [1.08, 0.65, 0.88], col: [1.0, 0.48, 0.14], power: 0.95, k: 2.2 },
    // Spectral emerald-teal soul fire glowing outward from inside the Dracolich ribcage
    { pos: [0, 1.16, -0.45], col: [0.18, 0.95, 0.78], power: 0.88, k: 2.0 },
  ],
}

const bossSpiderLighting = {
  sun: { dir: [-0.46, 0.78, 0.42], col: [0.76, 0.92, 1.24], reach: 6, shadow: true },
  sky: [0.30, 0.44, 0.72],
  ground: [0.07, 0.09, 0.19],
  aoMin: 0.20,
  lights: [
    { pos: [0, 1.85, -0.50], col: [1.0, 0.25, 0.58], power: 1.25, k: 1.9 },
    { pos: [0, 2.0, -1.05], col: [0.55, 0.82, 1.0], power: 1.05, k: 1.4 },
  ],
}

const bossEmberLighting = {
  // Calibrated Volcanic Citadel lighting: cool ash moonlight above + fierce molten magma glow from below!
  sun: { dir: [-0.46, 0.78, 0.42], col: [0.64, 0.62, 0.74], reach: 6, shadow: true },
  sky: [0.22, 0.20, 0.30],
  ground: [0.28, 0.08, 0.02],
  aoMin: 0.14,
  lights: [
    // Blazing molten furnace chest core
    { pos: [0, 1.48, 0.18], col: [1.0, 0.46, 0.10], power: 1.25, k: 1.9 },
    // Twin volcanic lava obelisk braziers
    { pos: [-1.24, 0.80, 0.76], col: [1.0, 0.40, 0.08], power: 0.95, k: 2.0 },
    { pos: [1.24, 0.80, 0.76], col: [1.0, 0.40, 0.08], power: 0.95, k: 2.0 },
  ],
}

const heroLighting = {
  // Nearly flat albedo + AO bake so runtime cel lighting drives key, fill & rim shading cleanly
  sun: { dir: [0.3, 0.8, 0.5], col: [0, 0, 0], reach: 3, shadow: false },
  sky: [1.0, 1.0, 1.0],
  ground: [0.84, 0.82, 0.88],
  aoMin: 0.60,
  lights: [],
}

const bakedActors = []

// Consistent skin tone helper shared across legs, face, neck and separated arms
const skinTone = (n) => mix3(C.skinShadow, C.skinWarm, clamp(0.58 + n[1] * 0.18 + n[2] * 0.08, 0, 1))

// ---------------------------------------------------------------------------
// 1. IMAGE-2 ULTRA-DETAILED VOLUMETRIC HERO + THIN DELICATE WINGS (exact height ~1.24u, scale = 1.0!)
//    Slender 7.5-head anime proportions matching Image 2: crisp ivory puff-sleeve blouse + white chest bow,
//    slender dark pinafore straps, smooth 14-pleat navy-teal A-line skirt, natural contrapposto legs,
//    ribbed ankle socks, dark boots, delicate warm peach face & subtle brown eyes!
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'hero',
    (addPart) => {
      // Part 30: Smooth continuous 14-pleat deep navy-teal A-line skirt + fitted high waistband + gold waist buckle
      addPart({
        partId: 30,
        shape: 'square',
        k: 0.005,
        size: 0.0054,
        coverage: 4.5,
        prims: [
          // Slim fitted high-waist skirt band
          prim(cylinder(0.056, 0.015), { pos: [0, 0.720, 0], tag: 'waist' }),
          // Razor-sharp gold waist buckle
          prim(box(0.016, 0.010, 0.006, 0.001), { pos: [0, 0.720, 0.058], tag: 'buckle', shape: 'square' }),
          // Smooth flared A-line pleated skirt cone (zero lumpy sausages!)
          prim(cone(0.125, 0.148, 0.054), { pos: [0, 0.595, 0], tag: 'skirt' }),
          // Inner underside volume so skirt never looks paper-hollow from low angles
          prim(ellipsoid(0.084, 0.044, 0.068), { pos: [0, 0.610, 0], tag: 'skirt' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'buckle') return C.goldBright
          if (q.tag === 'waist') return C.leatherDark
          // 14 sharp vertical accordion pleats matching Image 2's pleated navy-teal skirt!
          const angle = Math.atan2(p[2], p[0])
          const pleat = Math.sin(angle * 14)
          const fold = 0.5 + 0.5 * pleat
          const sharpRidge = Math.pow(Math.max(0, pleat), 2.2) * 0.44
          const verticalGrad = smooth(0.47, 0.72, p[1]) * 0.16
          const shade = clamp(0.16 + fold * 0.36 + sharpRidge + n[1] * 0.24 + verticalGrad, 0, 1)
          return mix3(C.leatherDark, C.leatherSheen, shade)
        },
      })

      // Part 35: Crisp IVORY-WHITE short puff-sleeve blouse + white chest ribbon bow + razor-sharp navy pinafore straps
      addPart({
        partId: 35,
        shape: 'round',
        k: 0.014,
        size: 0.0054,
        coverage: 4.6,
        prims: [
          // Slim contoured torso (ellipsoid waist + chest + broad shoulder yoke, never boxy!)
          prim(ellipsoid(0.050, 0.060, 0.036), { pos: [0, 0.770, 0.002], tag: 'blouse' }),
          prim(ellipsoid(0.066, 0.070, 0.044), { pos: [0, 0.865, 0.004], tag: 'blouse' }),
          limb([-0.078, 0.928, 0], [0.078, 0.928, 0], 0.026, 0.026, { tag: 'blouse' }),
          // Crisp flat lace sailor/peter-pan collar trim
          prim(torus(0.040, 0.006), { pos: [0, 0.926, 0.008], rot: [0.35, 0, 0], tag: 'bow', shape: 'square' }),
          // Subtle soft chest contour
          ...[-1, 1].map((s) => prim(ellipsoid(0.030, 0.028, 0.026), { pos: [s * 0.026, 0.858, 0.032], tag: 'blouse' })),
          // Crisp short puff sleeves (Image 2 silhouette!)
          ...[-1, 1].map((s) =>
            prim(ellipsoid(0.030, 0.034, 0.030), { pos: [s * 0.100, 0.900, 0.003], tag: 'sleeve' }),
          ),
          // Sculpted white blouse collar & front ribbon bow (Image 2 signature!)
          ...[-1, 1].flatMap((s) => [
            prim(ellipsoid(0.022, 0.014, 0.012), { pos: [s * 0.018, 0.882, 0.050], rot: [0, 0, s * -0.22], tag: 'bow', shape: 'square' }),
            limb([0, 0.880, 0.052], [s * 0.015, 0.822, 0.054], 0.007, 0.0045, { tag: 'bow', shape: 'square' }),
          ]),
          prim(sphere(0.010), { pos: [0, 0.882, 0.054], tag: 'bow' }),
          // Razor-sharp dark-navy pinafore shoulder straps curving neatly over shoulders (square splats!)
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 0.048, 0.942, 0.008], [s * 0.052, 0.860, 0.046], [s * 0.042, 0.728, 0.048]], 0.007, 0.0065, { tag: 'strap', shape: 'square' }),
            ...curve([[s * 0.048, 0.942, -0.014], [s * 0.046, 0.848, -0.044], [s * 0.038, 0.728, -0.044]], 0.007, 0.0065, { tag: 'strap', shape: 'square' }),
          ]),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'strap') return C.leatherDark
          const wrinkle = Math.sin(p[0] * 42 + p[1] * 16) * 0.06
          const baseLight = q.tag === 'bow' ? 0.56 : 0.46
          const light = clamp(baseLight + n[1] * 0.34 + n[2] * 0.16 + wrinkle, 0, 1)
          return mix3(C.blouseShadow, C.laceWhite, light)
        },
      })

      // Part 31: Long slender natural legs (subtle contrapposto stance), pale-blue ankle socks, dark shoes & collarbone skin
      addPart({
        partId: 31,
        k: 0.005,
        size: 0.0060,
        coverage: 4.5,
        prims: [
          // Slender collarbone V-neck skin above blouse bow
          prim(ellipsoid(0.034, 0.026, 0.022), { pos: [0, 0.928, 0.024], tag: 'skin' }),
          ...[-1, 1].flatMap((s) => {
            // Subtle lifelike contrapposto stance (left foot slightly forward, right slightly back like Image 2!)
            const zFoot = s < 0 ? 0.026 : -0.018
            const xHip = s * 0.040
            const xFoot = s * 0.044
            return [
              // Slender upper leg & knee
              limb([xHip, 0.525, 0], [xFoot, 0.320, zFoot * 0.55], 0.030, 0.023, { tag: 'skin' }),
              // Slim lower calf down into sock
              limb([xFoot, 0.320, zFoot * 0.55], [xFoot, 0.195, zFoot], 0.023, 0.018, { tag: 'skin' }),
              // Crisp pale-blue ribbed ankle socks (Image 2 signature!)
              limb([xFoot, 0.200, zFoot], [xFoot, 0.075, zFoot], 0.020, 0.017, { tag: 'sock' }),
              prim(torus(0.020, 0.005), { pos: [xFoot, 0.200, zFoot], tag: 'sock' }),
              // Delicate dark Mary-Jane shoes / gothic ankle boots (crisp square soles & buckles!)
              prim(box(0.021, 0.022, 0.052, 0.007), { pos: [xFoot, 0.024, zFoot + 0.020], tag: 'boot', shape: 'square' }),
              prim(cylinder(0.020, 0.026), { pos: [xFoot, 0.056, zFoot], tag: 'boot', shape: 'square' }),
            ]
          }),
        ],
        colorFn: (_p, n, q) => {
          if (q.tag === 'skin') return skinTone(n)
          if (q.tag === 'sock') return mix3(C.sockBlue, C.sockLight, clamp(0.42 + n[1] * 0.45 + n[2] * 0.18, 0, 1))
          return mix3(C.obsidianDark, C.leatherSheen, clamp(0.22 + n[1] * 0.48, 0, 1))
        },
      })

      // Part 36: Articulated arms & hands with fingers are baked as separate shoulder-pivoted actors (hero_arm_r / hero_arm_l)

      // Part 32: Delicate slender neck & smooth sculpted oval face narrower than shoulders, matching skinTone
      addPart({
        partId: 32,
        k: 0.009,
        size: 0.0056,
        coverage: 4.8,
        prims: [
          limb([0, 0.942, 0.002], [0, 1.032, 0.005], 0.018, 0.016, { tag: 'neck' }),
          prim(ellipsoid(0.056, 0.074, 0.065), { pos: [0, 1.102, 0.007], tag: 'face' }),
          prim(cone(0.032, 0.040, 0.010), { pos: [0, 1.038, 0.016], rot: [Math.PI, 0, 0], tag: 'face' }),
          // Delicate tiny mouth & subtle nose bridge highlight
          prim(box(0.012, 0.004, 0.005, 0.002), { pos: [0, 1.060, 0.067], tag: 'lips' }),
          prim(sphere(0.0045), { pos: [0, 1.080, 0.071], tag: 'face' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'lips') return C.lipPink
          const cheek = smooth(0.030, 0.0, Math.hypot(Math.abs(p[0]) - 0.033, p[1] - 1.078))
          const base = skinTone(n)
          return mix3(base, C.lipPink, cheek * 0.18)
        },
      })

      // Part 34: Natural small delicate brown Image-2 anime eyes (square lashes + round iris!)
      addPart({
        partId: 34,
        emissive: false,
        size: 0.0036,
        coverage: 5.6,
        prims: [-1, 1].flatMap((s) => [
          prim(box(0.014, 0.004, 0.005, 0.0012), { pos: [s * 0.021, 1.101, 0.067], tag: 'lash', shape: 'square' }),
          prim(ellipsoid(0.0075, 0.0095, 0.005), { pos: [s * 0.021, 1.093, 0.069], tag: 'iris' }),
          prim(sphere(0.0028), { pos: [s * 0.019, 1.0965, 0.073], color: C.laceWhite, emissive: 0.90, tag: 'spark' }),
        ]),
        colorFn: (_p, _n, q) => (q.tag === 'spark' ? C.laceWhite : q.tag === 'lash' ? C.eyeDark : C.eyeGlow),
      })

      // Part 33: Thinner feathered dark-navy short bob hair with strand streaks — caster: false so face stays 100% bright!
      addPart({
        partId: 33,
        caster: false,
        k: 0.012,
        size: 0.0062,
        coverage: 4.5,
        prims: [
          prim(ellipsoid(0.064, 0.066, 0.070), { pos: [0, 1.128, -0.006], tag: 'crown' }),
          // Delicate feathery forehead bangs parted gently above eyes (5 thinner strands!)
          ...curve([[0, 1.174, 0.042], [-0.004, 1.146, 0.064], [-0.008, 1.120, 0.068]], 0.008, 0.003, { tag: 'bang' }),
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 0.018, 1.174, 0.041], [s * 0.020, 1.146, 0.063], [s * 0.018, 1.119, 0.067]], 0.008, 0.003, { tag: 'bang' }),
            ...curve([[s * 0.036, 1.170, 0.038], [s * 0.039, 1.142, 0.060], [s * 0.036, 1.118, 0.065]], 0.008, 0.003, { tag: 'bang' }),
            // Soft curved cheek-hugging short bob side locks
            ...curve([[s * 0.060, 1.148, 0.014], [s * 0.066, 1.072, 0.018], [s * 0.052, 1.006, 0.014]], 0.012, 0.004, { tag: 'bob' }),
            // Sleek layered back bob locks curving softly behind shoulders
            ...curve(
              catmull([
                [s * 0.056, 1.136, -0.036],
                [s * 0.072, 1.028, -0.066],
                [s * 0.058, 0.928, -0.068],
              ], 2),
              0.016,
              0.005,
              { tag: 'back' },
            ),
          ]),
          // Smooth sculpted back hair cap
          ...curve(catmull([[0, 1.134, -0.054], [0, 1.010, -0.072], [0, 0.896, -0.070]], 2), 0.030, 0.008, { tag: 'back' }),
        ],
        colorFn: (p, n) => {
          const halo = smooth(0.048, 0.0, Math.abs(p[1] - 1.164)) * 0.26
          const strand = 0.5 + 0.5 * Math.sin(Math.atan2(p[0], p[2] + 0.01) * 38 + p[1] * 6)
          const sheen = clamp(0.24 + n[1] * 0.42 + smooth(0.90, 1.21, p[1]) * 0.28 + halo - (1 - strand) * 0.18, 0, 1)
          return mix3([0.24, 0.25, 0.34], [0.90, 0.91, 0.98], sheen)
        },
      })
    },
    heroLighting,
    1001,
  ),
)

// 1b. LILITH PORTRAIT-MATCHED GOTH HERO MODEL (sleek black lace V-neck sleeveless ruffled cami, silver choker,
//     glossy black pleated leather mini-skirt with silver hip chain, long wavy dark plum-black hair, fair skin, dark crimson lips!)
bakedActors.push(
  bakeActor(
    'hero_lilith',
    (addPart) => {
      const fairSkin = (n) => {
        const up = clamp(0.5 + n[1] * 0.5, 0, 1)
        const fwd = clamp(0.5 + n[2] * 0.5, 0, 1)
        return mix3([0.82, 0.74, 0.76], [0.99, 0.94, 0.94], clamp(0.32 + up * 0.42 + fwd * 0.26, 0, 1))
      }
      // Part 30: Glossy black pleated leather mini-skirt + metallic silver waist chain on left hip!
      addPart({
        partId: 30,
        shape: 'square',
        k: 0.005,
        size: 0.0052,
        coverage: 4.6,
        prims: [
          prim(cylinder(0.056, 0.015), { pos: [0, 0.720, 0], tag: 'waist' }),
          prim(cone(0.126, 0.146, 0.054), { pos: [0, 0.596, 0], tag: 'skirt' }),
          prim(ellipsoid(0.084, 0.044, 0.068), { pos: [0, 0.610, 0], tag: 'skirt' }),
          // Delicate hanging silver wallet/hip chain on left hip matching portrait-lilith.png!
          ...curve([[0.032, 0.712, 0.054], [0.068, 0.652, 0.066], [0.098, 0.612, 0.042]], 0.0042, 0.0038, { tag: 'chain', shape: 'square' }),
          ...curve([[0.036, 0.708, 0.054], [0.064, 0.668, 0.063], [0.095, 0.618, 0.042]], 0.0036, 0.0034, { tag: 'chain', shape: 'square' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'chain') return C.bladeSteel
          const angle = Math.atan2(p[2], p[0])
          const pleat = Math.sin(angle * 12)
          const leatherSpec = Math.pow(Math.max(0, pleat * 0.7 + n[2] * 0.5 + n[1] * 0.35), 2.8) * 0.62
          const fold = 0.5 + 0.5 * pleat
          return mix3([0.07, 0.07, 0.10], [0.40, 0.42, 0.50], clamp(0.10 + fold * 0.24 + leatherSpec, 0, 1))
        },
      })

      // Part 35: Black lace sleeveless deep-V ruffled goth cami top (exposed fair shoulders!) + silver choker
      addPart({
        partId: 35,
        shape: 'round',
        k: 0.012,
        size: 0.0052,
        coverage: 4.7,
        prims: [
          // Fitted sheer black ruffled cami torso & flared ruffle peplum
          prim(cone(0.074, 0.078, 0.054), { pos: [0, 0.752, 0.003], tag: 'lace' }),
          prim(ellipsoid(0.062, 0.054, 0.042), { pos: [0, 0.838, 0.005], tag: 'lace' }),
          // Lace V-neck cups & shoulder spaghetti straps
          ...[-1, 1].flatMap((s) => [
            prim(ellipsoid(0.030, 0.032, 0.028), { pos: [s * 0.028, 0.854, 0.030], tag: 'lace' }),
            ...curve([[s * 0.044, 0.880, 0.032], [s * 0.058, 0.934, 0.006], [s * 0.050, 0.858, -0.036]], 0.0055, 0.005, { tag: 'strap', shape: 'square' }),
          ]),
          // Horizontal scalloped black ruffle tier across underbust
          prim(torus(0.056, 0.011), { pos: [0, 0.798, 0.005], rot: [Math.PI / 2, 0, 0], tag: 'ruffle', shape: 'square' }),
          // Ornate silver gothic choker around her neck!
          prim(torus(0.021, 0.0042), { pos: [0, 0.968, 0.004], rot: [Math.PI / 2, 0, 0], tag: 'choker', shape: 'square' }),
          prim(sphere(0.005), { pos: [0, 0.962, 0.025], tag: 'choker' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'choker') return C.bladeSteel
          const ruffleWave = Math.sin(Math.atan2(p[2], p[0]) * 18) * 0.12
          const light = clamp(0.16 + n[1] * 0.34 + n[2] * 0.22 + ruffleWave, 0, 1)
          return mix3([0.07, 0.06, 0.10], [0.28, 0.24, 0.34], light)
        },
      })

      // Part 31: Exposed fair décolletage/shoulders, slender legs, dark sheer stockings & gothic lace-up boots
      addPart({
        partId: 31,
        k: 0.005,
        size: 0.0058,
        coverage: 4.6,
        prims: [
          // Fair pale exposed upper chest, collarbone & bare shoulders (matching portrait-lilith.png!)
          prim(ellipsoid(0.052, 0.040, 0.032), { pos: [0, 0.908, 0.014], tag: 'skin' }),
          limb([-0.088, 0.918, 0.002], [0.088, 0.918, 0.002], 0.022, 0.022, { tag: 'skin' }),
          ...[-1, 1].flatMap((s) => {
            const zFoot = s < 0 ? 0.026 : -0.018
            const xHip = s * 0.040
            const xFoot = s * 0.044
            return [
              limb([xHip, 0.525, 0], [xFoot, 0.320, zFoot * 0.55], 0.030, 0.023, { tag: 'skin' }),
              limb([xFoot, 0.320, zFoot * 0.55], [xFoot, 0.195, zFoot], 0.023, 0.018, { tag: 'skin' }),
              // Dark gothic lace-up combat/platform boots
              limb([xFoot, 0.205, zFoot], [xFoot, 0.065, zFoot], 0.021, 0.018, { tag: 'boot', shape: 'square' }),
              prim(box(0.023, 0.026, 0.055, 0.006), { pos: [xFoot, 0.024, zFoot + 0.020], tag: 'boot', shape: 'square' }),
            ]
          }),
        ],
        colorFn: (_p, n, q) => {
          if (q.tag === 'skin') return fairSkin(n)
          return mix3([0.07, 0.07, 0.10], [0.34, 0.34, 0.42], clamp(0.18 + n[1] * 0.46 + n[2] * 0.24, 0, 1))
        },
      })

      // Part 36: Articulated bare arms & hands with fingers are baked as separate actors (lilith_arm_r / lilith_arm_l)

      // Part 32: Fair sculpted face + dark wine-crimson goth lips
      addPart({
        partId: 32,
        k: 0.009,
        size: 0.0055,
        coverage: 4.8,
        prims: [
          limb([0, 0.942, 0.002], [0, 1.032, 0.005], 0.0175, 0.0155, { tag: 'neck' }),
          prim(ellipsoid(0.055, 0.074, 0.065), { pos: [0, 1.102, 0.007], tag: 'face' }),
          prim(cone(0.031, 0.040, 0.010), { pos: [0, 1.038, 0.016], rot: [Math.PI, 0, 0], tag: 'face' }),
          prim(box(0.013, 0.005, 0.006, 0.002), { pos: [0, 1.060, 0.068], tag: 'lips' }),
          prim(sphere(0.0042), { pos: [0, 1.080, 0.071], tag: 'face' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'lips') return [0.34, 0.05, 0.11]
          const cheek = smooth(0.028, 0.0, Math.hypot(Math.abs(p[0]) - 0.032, p[1] - 1.078))
          return mix3(fairSkin(n), [0.85, 0.68, 0.72], cheek * 0.12)
        },
      })

      // Part 34: Winged black goth eyeliner + pale-silver hazel eyes
      addPart({
        partId: 34,
        emissive: false,
        size: 0.0035,
        coverage: 5.6,
        prims: [-1, 1].flatMap((s) => [
          prim(box(0.016, 0.0045, 0.005, 0.0012), { pos: [s * 0.022, 1.101, 0.067], rot: [0, 0, s * 0.14], tag: 'lash', shape: 'square' }),
          prim(ellipsoid(0.0075, 0.009, 0.005), { pos: [s * 0.021, 1.093, 0.069], tag: 'iris' }),
          prim(sphere(0.0028), { pos: [s * 0.019, 1.0965, 0.073], color: C.laceWhite, emissive: 0.90, tag: 'spark' }),
        ]),
        colorFn: (_p, _n, q) => (q.tag === 'spark' ? C.laceWhite : q.tag === 'lash' ? [0.06, 0.05, 0.08] : [0.46, 0.48, 0.44]),
      })

      // Part 33: Long wavy dark plum-black center-parted hair cascading over her chest & shoulders (matching portrait-lilith.png!)
      addPart({
        partId: 33,
        caster: false,
        k: 0.012,
        size: 0.0060,
        coverage: 4.5,
        prims: [
          prim(ellipsoid(0.064, 0.067, 0.070), { pos: [0, 1.130, -0.006], tag: 'crown' }),
          ...[-1, 1].flatMap((s) => [
            // Center-parted front sweeping side bangs framing her face
            ...curve([[s * 0.010, 1.186, 0.036], [s * 0.048, 1.148, 0.052], [s * 0.066, 1.045, 0.044], [s * 0.058, 0.920, 0.048], [s * 0.070, 0.815, 0.040]], 0.015, 0.006, { tag: 'wave' }),
            // Long wavy cascades down over collarbones & back
            ...curve([[s * 0.058, 1.142, 0.008], [s * 0.078, 1.020, 0.018], [s * 0.084, 0.900, 0.004], [s * 0.072, 0.775, 0.012]], 0.018, 0.007, { tag: 'wave' }),
            ...curve(catmull([[s * 0.054, 1.132, -0.036], [s * 0.076, 0.990, -0.062], [s * 0.066, 0.840, -0.064], [s * 0.052, 0.735, -0.056]], 2), 0.019, 0.007, { tag: 'back' }),
          ]),
          ...curve(catmull([[0, 1.134, -0.054], [0, 0.980, -0.072], [0, 0.820, -0.070], [0, 0.720, -0.062]], 2), 0.032, 0.010, { tag: 'back' }),
        ],
        colorFn: (p, n) => {
          const halo = smooth(0.048, 0.0, Math.abs(p[1] - 1.168)) * 0.30
          const wave = 0.5 + 0.5 * Math.sin(p[1] * 48 + Math.atan2(p[0], p[2] + 0.01) * 28)
          const sheen = clamp(0.18 + n[1] * 0.40 + smooth(0.76, 1.20, p[1]) * 0.28 + halo - (1 - wave) * 0.16, 0, 1)
          return mix3([0.16, 0.13, 0.22], [0.76, 0.68, 0.90], sheen)
        },
      })
    },
    heroLighting,
    1099,
  ),
)

// Articulated shoulder-pivoted hero arms with sculpted palms, thumbs & 4 articulated fingers!
// Mounted in InkActors at shoulderR = [0.096, 0.902, 0.002] and shoulderL = [-0.096, 0.902, 0.002]
function buildArticulatedArm(name, side, toneFn, seed) {
  const s = side === 'r' ? 1 : -1
  const elbow = side === 'r' ? [0.025, -0.118, 0.010] : [-0.026, -0.118, 0.008]
  const wrist = side === 'r' ? [0.052, -0.152, 0.096] : [-0.022, -0.194, 0.056]
  const palm = side === 'r' ? [0.056, -0.154, 0.110] : [-0.021, -0.205, 0.068]
  const fingers =
    side === 'r'
      ? [
          // Thumb (inward & upward curl for natural grip/open hand)
          limb([0.048, -0.146, 0.106], [0.040, -0.136, 0.126], 0.0044, 0.0032),
          // Index, middle, ring, pinky articulated fingers
          limb([0.052, -0.147, 0.116], [0.048, -0.149, 0.142], 0.0038, 0.0026),
          limb([0.056, -0.152, 0.118], [0.053, -0.156, 0.146], 0.0039, 0.0026),
          limb([0.060, -0.158, 0.116], [0.058, -0.163, 0.142], 0.0037, 0.0025),
          limb([0.063, -0.164, 0.112], [0.062, -0.170, 0.134], 0.0034, 0.0023),
        ]
      : [
          // Thumb (inward & slightly forward)
          limb([-0.014, -0.199, 0.068], [-0.007, -0.214, 0.084], 0.0044, 0.0032),
          // Index, middle, ring, pinky fingers reaching downward/forward gracefully
          limb([-0.017, -0.212, 0.072], [-0.015, -0.236, 0.082], 0.0038, 0.0026),
          limb([-0.021, -0.214, 0.070], [-0.020, -0.240, 0.079], 0.0039, 0.0026),
          limb([-0.025, -0.213, 0.066], [-0.025, -0.237, 0.074], 0.0037, 0.0025),
          limb([-0.028, -0.210, 0.061], [-0.029, -0.230, 0.068], 0.0034, 0.0023),
        ]
  return bakeActor(
    name,
    (addPart) => {
      addPart({
        partId: 36,
        k: 0.004,
        size: 0.0045,
        coverage: 4.8,
        prims: [
          // Rounded shoulder deltoid cap
          prim(sphere(0.0175), { pos: [0, 0, 0] }),
          // Upper arm & slender forearm
          limb([0, 0, 0], elbow, 0.0162, 0.0136),
          limb(elbow, wrist, 0.0136, 0.0106),
          // Sculpted palm
          prim(ellipsoid(0.0115, 0.0135, 0.0135), { pos: palm, rot: [0, s * 0.15, 0] }),
          ...fingers,
        ],
        colorFn: (_p, n) => toneFn(n),
      })
    },
    heroLighting,
    seed,
  )
}

const lilithFairSkin = (n) => mix3([0.84, 0.72, 0.73], [0.99, 0.93, 0.92], clamp(0.56 + n[1] * 0.24 + n[2] * 0.14, 0, 1))
bakedActors.push(buildArticulatedArm('hero_arm_r', 'r', skinTone, 2061))
bakedActors.push(buildArticulatedArm('hero_arm_l', 'l', skinTone, 2062))
bakedActors.push(buildArticulatedArm('lilith_arm_r', 'r', lilithFairSkin, 2063))
bakedActors.push(buildArticulatedArm('lilith_arm_l', 'l', lilithFairSkin, 2064))

// Modular Native-Scale RAZOR-THIN Delicate Ears & Horns (socket: [0, 1.21, -0.005])
for (const [idx, type] of ['cat', 'fox', 'horns'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 40,
          k: 0.007,
          size: 0.0054,
          coverage: 4.6,
          prims: [
            // Delicate slim metal circlet/headband anchoring ears or horns cleanly
            prim(torus(0.068, 0.0045), { pos: [0, -0.005, -0.004], rot: [0.18, 0, 0], tag: 'band' }),
            ...[-1, 1].flatMap((s) =>
              type === 'horns'
                ? [
                    // Slender ribbed curved gothic demon horns (50% thinner, sharp filigree tips!)
                    ...curve(
                      catmull([[s * 0.052, 0, 0], [s * 0.118, 0.072, -0.010], [s * 0.162, 0.168, -0.036], [s * 0.122, 0.242, -0.048]], 2),
                      0.020,
                      0.0038,
                      { rib: 0.14, freq: 44, tag: 'horn' },
                    ),
                    // Tiny secondary brow tine
                    limb([s * 0.088, 0.052, -0.004], [s * 0.122, 0.102, 0.014], 0.008, 0.0025, { tag: 'band' }),
                  ]
                : [
                    // Wafer-thin sculpted cat / kitsune fox ears with crisp pointed tips & pink inner ear!
                    prim(ellipsoid(0.024, type === 'fox' ? 0.084 : 0.062, 0.007), {
                      pos: [s * 0.074, type === 'fox' ? 0.074 : 0.056, -0.002],
                      rot: [0.06, s * -0.18, s * -0.34],
                      tag: 'outer',
                    }),
                    prim(ellipsoid(0.013, type === 'fox' ? 0.052 : 0.038, 0.005), {
                      pos: [s * 0.076, type === 'fox' ? 0.068 : 0.052, 0.006],
                      rot: [0.06, s * -0.18, s * -0.34],
                      tag: 'inner',
                    }),
                    // Delicate silver ear piercing / bell charm
                    prim(sphere(0.007), { pos: [s * 0.098, 0.036, 0.008], tag: 'band' }),
                  ],
            ),
          ],
          colorFn: (p, _n, q) => {
            if (q.tag === 'band') return C.goldBright
            if (type === 'horns') return mix3(C.obsidianDark, C.crimson, smooth(0.02, 0.23, p[1]))
            if (q.tag === 'inner') return C.lipPink
            return type === 'fox' ? mix3(C.foxFur, C.laceWhite, smooth(0.08, 0.15, p[1])) : mix3(C.obsidianDark, C.hairLight, smooth(0.02, 0.11, p[1]))
          },
        })
      },
      heroLighting,
      2000 + idx * 113,
    ),
  )
}

// Modular Native-Scale COMPACT & PAPER-THIN Delicate Articulated Left & Right 3D Flapping Wings!
// Sockets: wingL = [-0.042, 0.86, -0.056], wingR = [0.042, 0.86, -0.056]
for (const [idx, type] of ['bat', 'angel'].entries()) {
  for (const [sideName, s, sideSeed] of [
    [`${type}_l`, -1, 0],
    [`${type}_r`, 1, 53],
  ]) {
    bakedActors.push(
      bakeActor(
        sideName,
        (addPart) => {
          addPart({
            partId: 41,
            k: 0.0025,
            size: 0.0048,
            coverage: 4.1,
            prims: (() => {
              const topRidge = curve(
                catmull([[0, 0.015, 0], [s * 0.125, 0.105, -0.020], [s * 0.255, 0.195, -0.036], [s * 0.385, 0.155, -0.028]], 2),
                0.0068,
                0.0026,
                { tag: 'ridge' },
              )
              if (type === 'bat') {
                const spars = [
                  ...curve([[s * 0.12, 0.095, -0.019], [s * 0.145, -0.035, -0.028], [s * 0.16, -0.125, -0.032]], 0.0052, 0.0022, { tag: 'ridge' }),
                  ...curve([[s * 0.225, 0.172, -0.032], [s * 0.26, 0.012, -0.040], [s * 0.28, -0.112, -0.043]], 0.0052, 0.0022, { tag: 'ridge' }),
                  ...curve([[s * 0.32, 0.178, -0.034], [s * 0.37, 0.032, -0.040], [s * 0.405, -0.078, -0.043]], 0.0048, 0.0020, { tag: 'tip' }),
                  prim(box(0.056, 0.096, 0.0022, 0.001), { pos: [s * 0.082, 0.00, -0.024], rot: [0.05, s * -0.14, s * 0.16], tag: 'blade' }),
                  prim(box(0.062, 0.122, 0.0022, 0.001), { pos: [s * 0.192, 0.028, -0.034], rot: [0.04, s * -0.14, s * 0.10], tag: 'blade' }),
                  prim(box(0.060, 0.108, 0.0022, 0.001), { pos: [s * 0.312, 0.052, -0.038], rot: [0.04, s * -0.12, s * -0.08], tag: 'blade' }),
                ]
                return [...topRidge, ...spars]
              }
              const feathers = []
              for (let i = 0; i < 8; i++) {
                const u = i / 7
                const x = 0.060 + u * 0.295
                const y = 0.065 + 0.112 * Math.sin(u * 1.65)
                const len = 0.108 + 0.138 * Math.sin(u * 2.25)
                feathers.push(
                  prim(ellipsoid(0.0115, len * 0.56, 0.0022), {
                    pos: [s * (x + 0.016), y - len * 0.48, -0.030 - u * 0.012],
                    rot: [0.04, s * -0.12, s * (-0.18 - u * 0.22)],
                    tag: i >= 6 ? 'tip' : 'blade',
                  }),
                )
              }
              for (let i = 0; i < 5; i++) {
                const u = i / 4
                const x = 0.052 + u * 0.195
                const y = 0.040 + 0.080 * Math.sin(u * 1.5)
                feathers.push(
                  prim(ellipsoid(0.010, 0.056, 0.0022), {
                    pos: [s * (x + 0.010), y - 0.032, -0.025 - u * 0.008],
                    rot: [0.04, s * -0.12, s * (-0.14 - u * 0.18)],
                    tag: 'ridge',
                  }),
                )
              }
              return [...topRidge, ...feathers]
            })(),
            colorFn: (p, _n, q) => {
              if (type === 'angel') {
                if (q.tag === 'ridge') return C.goldBright
                if (q.tag === 'tip') return C.runeCyan
                return mix3(C.angelFeather, C.runeCyan, smooth(0.15, -0.12, p[1]) * 0.28)
              }
              if (q.tag === 'ridge') return C.batEdge
              if (q.tag === 'tip') return C.crimson
              return mix3(C.batWing, C.crimson, smooth(-0.14, 0.28, p[1]) * 0.38)
            },
          })
        },
        heroLighting,
        2500 + idx * 173 + sideSeed,
      ),
    )
  }
}

// Modular Native-Scale RAZOR-THIN DETAILED Weapons (socket: hand [0.155, 0.745, 0.118], shield on offhand)
for (const [idx, type] of ['blade', 'wand', 'bow', 'relic', 'shield', 'tank_sword', 'trident'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 42,
          shape: 'square',
          k: 0,
          size: 0.0038,
          coverage: 4.5,
          prims:
            type === 'shield'
              ? [
                  // Wafer-thin curved gothic kite/heater shield (Riimukilpi) — mounted on left off-hand arm!
                  prim(box(0.112, 0.132, 0.0065, 0.004), { pos: [-0.015, 0.03, 0.052], tag: 'steel' }),
                  prim(box(0.074, 0.092, 0.0065, 0.004), { pos: [-0.015, -0.115, 0.052], rot: [0, 0, Math.PI / 4], tag: 'steel' }),
                  ...[-1, 1].flatMap((s) => [
                    limb([-0.015 + s * 0.114, 0.162, 0.059], [-0.015 + s * 0.108, -0.075, 0.059], 0.0085, 0.0075, { tag: 'gold' }),
                    limb([-0.015 + s * 0.108, -0.075, 0.059], [-0.015, -0.228, 0.059], 0.0075, 0.006, { tag: 'gold' }),
                    ...curve([[-0.015 + s * 0.032, 0.048, 0.062], [-0.015 + s * 0.078, 0.095, 0.062], [-0.015 + s * 0.098, 0.042, 0.062]], 0.007, 0.004, { tag: 'gold' }),
                  ]),
                  limb([-0.129, 0.164, 0.059], [0.099, 0.164, 0.059], 0.009, 0.009, { tag: 'gold' }),
                  limb([-0.015, 0.140, 0.062], [-0.015, -0.188, 0.062], 0.0065, 0.005, { tag: 'gold' }),
                  limb([-0.101, 0.042, 0.062], [0.071, 0.042, 0.062], 0.0065, 0.0065, { tag: 'gold' }),
                ]
              : type === 'tank_sword'
                ? [
                    // Crisp Tank knight arming sword / runeblade held in main hand alongside Riimukilpi!
                    limb([0, -0.075, 0], [0, 0.055, 0], 0.009, 0.009, { tag: 'shaft' }),
                    prim(sphere(0.013), { pos: [0, -0.085, 0], tag: 'gold' }),
                    // Ornate golden crossguard
                    prim(box(0.068, 0.009, 0.012, 0.002), { pos: [0, 0.058, 0], tag: 'gold' }),
                    // Tapered wafer-thin double-edged steel blade pointing up & slightly forward
                    prim(box(0.018, 0.180, 0.0045, 0.001), { pos: [0, 0.242, 0.004], tag: 'steel' }),
                    prim(cone(0.018, 0.062, 0.002), { pos: [0, 0.450, 0.004], tag: 'steel' }),
                    // Central golden fuller ridge
                    limb([0, 0.066, 0.006], [0, 0.380, 0.006], 0.0038, 0.002, { tag: 'gold' }),
                  ]
                : type === 'bow'
                  ? [
                      // Slender recurve Ketunjousi: GRIP RISER centered at [0, 0, 0] in hand, limbs curving BACK (-Z), arrow aiming FORWARD (+Z)!
                      ...curve(
                        catmull([[0, -0.34, -0.145], [0, -0.18, -0.032], [0, 0.0, 0.0], [0, 0.18, -0.032], [0, 0.34, -0.145]], 2),
                        0.0115,
                        0.0065,
                        { tag: 'gold' },
                      ),
                      // Hand grip riser directly at [0, 0, 0] so hero holds the bow handle (NOT the string!)
                      prim(cylinder(0.014, 0.056), { pos: [0, 0, 0], tag: 'ruby' }),
                      // Taut bowstring stretched between the rear tips at z = -0.145
                      limb([0, -0.34, -0.145], [0, 0.34, -0.145], 0.0036, 0.0036, { tag: 'string' }),
                      // Nocked arrow resting against the grip pointing straight forward (+Z) toward the boss!
                      limb([0.014, 0.012, -0.145], [0.014, 0.012, 0.235], 0.0044, 0.0032, { tag: 'steel' }),
                      prim(box(0.005, 0.014, 0.026, 0.001), { pos: [0.014, 0.012, 0.245], tag: 'steel' }),
                      prim(box(0.003, 0.016, 0.024, 0.001), { pos: [0.014, 0.012, -0.118], tag: 'ruby' }),
                    ]
                : type === 'blade'
                  ? [
                      // Slender Kuunsirppi ruby crescent blade — thin steel crescent + ornate gold guard & crimson wrap!
                      limb([0, -0.22, 0], [0, 0.24, 0], 0.0095, 0.010, { tag: 'shaft' }),
                      prim(torus(0.014, 0.005), { pos: [0, 0.23, 0], tag: 'gold' }),
                      prim(box(0.010, 0.010, 0.010, 0.002), { pos: [0, -0.23, 0], tag: 'gold' }),
                      // Wafer-thin crescent moon blade (flattened razor profile!)
                      ...curve(
                        catmull([[0, 0.24, 0], [0.13, 0.36, 0], [0.27, 0.32, 0], [0.33, 0.16, 0], [0.28, 0.01, 0]], 3),
                        0.022,
                        0.0035,
                        { tag: 'steel' },
                      ),
                      // Thin ornate gold inner spine along crescent back
                      ...curve(catmull([[0, 0.24, 0], [0.11, 0.32, 0], [0.23, 0.29, 0]], 2), 0.009, 0.004, { tag: 'gold' }),
                      // Crimson hanging tassel ruby
                      limb([0.02, 0.22, 0], [0.04, 0.12, 0], 0.004, 0.003, { tag: 'ruby' }),
                    ]
                  : type === 'trident'
                    ? [
                        // Razor-thin Aaltokeihäs water trident with 3 barbed aqua prongs & golden collar
                        limb([0, -0.28, 0], [0, 0.36, 0], 0.0085, 0.0075, { tag: 'gold' }),
                        prim(box(0.088, 0.012, 0.012, 0.003), { pos: [0, 0.36, 0], tag: 'gold' }),
                        // Center spear prong + curved outer water prongs
                        limb([0, 0.36, 0], [0, 0.54, 0], 0.008, 0.002, { tag: 'steel' }),
                        ...[-1, 1].flatMap((s) =>
                          curve([[s * 0.042, 0.36, 0], [s * 0.068, 0.44, 0], [s * 0.048, 0.51, 0]], 0.007, 0.0025, { tag: 'steel' }),
                        ),
                      ]
                    : type === 'relic'
                    ? [
                        // Delicate Aamunkajo golden sunburst staff (openwork ring + 8 fine sun rays!)
                        limb([0, -0.26, 0], [0, 0.36, 0], 0.0085, 0.0075, { tag: 'gold' }),
                        prim(torus(0.064, 0.0065), { pos: [0, 0.43, 0], rot: [Math.PI / 2, 0, 0], tag: 'gold' }),
                        ...Array.from({ length: 8 }, (_, r) => {
                          const a = (r / 8) * Math.PI * 2
                          const ca = Math.cos(a), sa = Math.sin(a)
                          return limb([ca * 0.064, 0.43 + sa * 0.064, 0], [ca * 0.118, 0.43 + sa * 0.118, 0], 0.006, 0.0022, { tag: 'gold' })
                        }),
                      ]
                    : [
                        // Slender Varjosauva arcane wand with delicate twisted filigree crystal cage
                        limb([0, -0.24, 0], [0, 0.35, 0], 0.0085, 0.0075, { tag: 'shaft' }),
                        ...[-1, 1].flatMap((s) =>
                          curve([[0, 0.31, 0], [s * 0.056, 0.39, 0], [s * 0.044, 0.49, 0]], 0.008, 0.0035, { tag: 'gold' }),
                        ),
                      ],
          colorFn: (_p, n, q) => {
            if (q.tag === 'ruby') return C.crimson
            if (q.tag === 'gold') return C.goldBright
            if (q.tag === 'shaft') return mix3(C.obsidianDark, C.gold, 0.38)
            if (type === 'shield') return mix3(C.leatherDark, C.bootSteel, clamp(0.25 + n[1] * 0.45 + n[2] * 0.3, 0, 1))
            return q.tag === 'steel' || q.tag === 'string' ? C.bladeSteel : C.goldBright
          },
        })
        if (type === 'wand' || type === 'relic' || type === 'shield' || type === 'blade' || type === 'tank_sword' || type === 'trident') {
          addPart({
            partId: 43,
            shape: 'square',
            emissive: true,
            size: 0.0042,
            coverage: 4.5,
            prims:
              type === 'shield'
                ? [prim(ellipsoid(0.016, 0.022, 0.006), { pos: [-0.015, 0.042, 0.066], color: C.amberCore, emissive: 1.05 })]
                : type === 'tank_sword'
                  ? [prim(box(0.007, 0.007, 0.005), { pos: [0, 0.058, 0.008], color: C.amberCore, emissive: 1.05 })]
                  : type === 'trident'
                    ? [prim(sphere(0.015), { pos: [0, 0.36, 0.006], color: C.runeCyan, emissive: 1.1 })]
                    : type === 'blade'
                  ? [prim(box(0.008, 0.008, 0.004), { pos: [0.04, 0.25, 0.010], color: C.crimson, emissive: 1.05 })]
                  : type === 'trident'
                    ? [
                        // Razor-thin Aaltokeihäs water trident with 3 barbed aqua prongs & golden collar
                        limb([0, -0.28, 0], [0, 0.36, 0], 0.0085, 0.0075, { tag: 'gold' }),
                        prim(box(0.088, 0.012, 0.012, 0.003), { pos: [0, 0.36, 0], tag: 'gold' }),
                        // Center spear prong + curved outer water prongs
                        limb([0, 0.36, 0], [0, 0.54, 0], 0.008, 0.002, { tag: 'steel' }),
                        ...[-1, 1].flatMap((s) =>
                          curve([[s * 0.042, 0.36, 0], [s * 0.068, 0.44, 0], [s * 0.048, 0.51, 0]], 0.007, 0.0025, { tag: 'steel' }),
                        ),
                      ]
                    : type === 'relic'
                    ? [prim(ellipsoid(0.018, 0.018, 0.008), { pos: [0, 0.43, 0], color: C.amberCore, emissive: 1.1 })]
                    : [prim(box(0.012, 0.030, 0.012), { pos: [0, 0.43, 0], rot: [0, Math.PI / 4, 0], color: C.runeCyan, emissive: 1.05 })],
          })
        }
      },
      heroLighting,
      3000 + idx * 113,
    ),
  )
}

// Modular Native-Scale SLEEK THIN Hoodie & Valkyrie Armor (socket: body [0, 0.82, 0])
for (const [idx, type] of ['hoodie', 'armor'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 44,
          shape: type === 'armor' ? 'square' : 'round',
          k: 0.012,
          size: 0.0050,
          coverage: 4.5,
          prims:
            type === 'armor'
              ? [
                  // Gleaming Valkyrie filigree cuirass cleanly wrapping OVER the new contoured torso!
                  prim(ellipsoid(0.074, 0.078, 0.054), { pos: [0, 0.045, 0.005], tag: 'chest' }),
                  prim(ellipsoid(0.058, 0.058, 0.046), { pos: [0, -0.045, 0.004], tag: 'chest' }),
                  // Gold collar gorget & armored waist belt + filigree front tassets
                  prim(torus(0.058, 0.012), { pos: [0, 0.118, 0.002], rot: [0.16, 0, 0], tag: 'pauldron' }),
                  prim(cylinder(0.060, 0.012), { pos: [0, -0.090, 0.003], tag: 'pauldron' }),
                  ...[-1, 1].flatMap((s) => [
                    // Sculpted armored shoulder pauldrons + sweeping wafer-thin golden wings!
                    prim(ellipsoid(0.052, 0.036, 0.044), { pos: [s * 0.112, 0.092, 0.002], rot: [0.06, s * -0.14, s * -0.26], tag: 'pauldron' }),
                    limb([s * 0.088, 0.104, 0.010], [s * 0.172, 0.148, -0.014], 0.009, 0.0035, { tag: 'pauldron' }),
                    limb([s * 0.098, 0.086, 0.004], [s * 0.164, 0.116, -0.016], 0.007, 0.003, { tag: 'pauldron' }),
                    // Hip side armor tasset plates over upper skirt
                    prim(box(0.032, 0.062, 0.016, 0.006), { pos: [s * 0.072, -0.118, 0.038], rot: [-0.14, s * 0.25, s * 0.14], tag: 'chest' }),
                  ]),
                  prim(ellipsoid(0.017, 0.024, 0.012), { pos: [0, 0.044, 0.068], color: C.runeCyan, emissive: 1, tag: 'gem' }),
                ]
              : [
                  // Tailored Goth-huppari jacket wrapping cleanly OVER the new contoured torso + dark sleeves + sculpted draped hood!
                  prim(ellipsoid(0.074, 0.080, 0.052), { pos: [0, 0.045, 0.004], tag: 'chest' }),
                  prim(ellipsoid(0.058, 0.062, 0.044), { pos: [0, -0.050, 0.003], tag: 'chest' }),
                  limb([-0.082, 0.108, 0], [0.082, 0.108, 0], 0.032, 0.032, { tag: 'chest' }),
                  // Fitted gothic sleeves over upper arms
                  ...[-1, 1].map((s) =>
                    limb([s * 0.100, 0.075, 0.002], [s * 0.122, -0.040, 0.010], 0.022, 0.019, { tag: 'chest' }),
                  ),
                  // Plush gothic hood collar & cowl resting behind neck/shoulders
                  prim(torus(0.066, 0.020), { pos: [0, 0.118, -0.012], rot: [0.34, 0, 0], tag: 'pauldron' }),
                  prim(ellipsoid(0.072, 0.044, 0.042), { pos: [0, 0.112, -0.056], tag: 'pauldron' }),
                  // Glowing rune zipper trim & bright hoodie drawstrings down the chest
                  limb([0, 0.102, 0.065], [0, -0.088, 0.064], 0.0055, 0.0055, { tag: 'pauldron' }),
                  ...[-1, 1].map((s) => limb([s * 0.024, 0.096, 0.066], [s * 0.026, -0.018, 0.068], 0.005, 0.0045, { tag: 'string' })),
                ],
          colorFn: (_p, _n, q) => {
            if (q.tag === 'gem' || q.tag === 'string') return C.runeCyan
            return type === 'armor'
              ? q.tag === 'pauldron' ? C.goldBright : C.armorLight
              : q.tag === 'pauldron' ? C.hairLight : C.cloakMid
          },
        })
      },
      heroLighting,
      3500 + idx * 113,
    ),
  )
}

// Modular Native-Scale Sleek Tapering Kitsune Fox Tail (socket: tail [0, 0.62, -0.068])
bakedActors.push(
  bakeActor(
    'tail',
    (addPart) => {
      addPart({
        partId: 45,
        k: 0.011,
        size: 0.0062,
        coverage: 4.3,
        prims: [
          prim(torus(0.024, 0.0055), { pos: [0, 0, -0.008], rot: [Math.PI / 2, 0, 0], tag: 'clasp' }),
          ...curve(
            catmull([[0, 0, 0], [0.095, -0.032, -0.125], [0.195, -0.008, -0.205], [0.275, 0.098, -0.195], [0.242, 0.195, -0.185]], 2),
            0.036,
            0.008,
            { tag: 'tail' },
          ),
        ],
        colorFn: (p, _n, q) => (q.tag === 'clasp' ? C.goldBright : mix3(C.foxFur, C.laceWhite, smooth(0.05, 0.19, p[1]))),
      })
    },
    heroLighting,
    3800,
  ),
)

// Modular Native-Scale Ultra-Slim Filigree Glasses & Winged Lightning Visor (socket: eyes [0, 1.095, 0.068])
bakedActors.push(
  bakeActor(
    'glasses',
    (addPart) => {
      addPart({
        partId: 46,
        shape: 'square',
        emissive: false,
        k: 0,
        size: 0.0030,
        coverage: 4.8,
        prims: [
          ...[-1, 1].flatMap((s) => {
            const cx = s * 0.022
            return [
              prim(box(0.015, 0.009, 0.0015), { pos: [cx, 0, 0.004], color: mix3(C.obsDark, C.runeCyan, 0.35) }),
              limb([cx - 0.016, 0.010, 0.005], [cx + 0.016, 0.010, 0.005], 0.0022, 0.0022, { color: C.obsidianRim }),
              limb([cx - 0.016, -0.010, 0.005], [cx + 0.016, -0.010, 0.005], 0.0022, 0.0022, { color: C.obsidianRim }),
              limb([cx - 0.016, -0.010, 0.005], [cx - 0.016, 0.010, 0.005], 0.0022, 0.0022, { color: C.obsidianRim }),
              limb([cx + 0.016, -0.010, 0.005], [cx + 0.016, 0.010, 0.005], 0.0022, 0.0022, { color: C.obsidianRim }),
              limb([s * 0.038, 0.004, 0.004], [s * 0.056, 0.006, -0.040], 0.002, 0.002, { color: C.obsidianRim }),
            ]
          }),
          limb([-0.007, 0.004, 0.006], [0.007, 0.004, 0.006], 0.002, 0.002, { color: C.obsidianRim }),
        ],
      })
    },
    heroLighting,
    3900,
  ),
)

bakedActors.push(
  bakeActor(
    'visor',
    (addPart) => {
      addPart({
        partId: 47,
        shape: 'square',
        emissive: false,
        size: 0.0034,
        coverage: 4.8,
        prims: [
          ...curve([[-0.066, 0.008, -0.012], [-0.032, 0.002, 0.013], [0, -0.002, 0.020], [0.032, 0.002, 0.013], [0.066, 0.008, -0.012]], 0.004, 0.004, { color: C.goldBright }),
          ...curve([[-0.052, 0.002, 0.006], [0, -0.004, 0.021], [0.052, 0.002, 0.006]], 0.0025, 0.0025, { color: C.runeCyan, emissive: 1.0 }),
        ],
      })
    },
    heroLighting,
    3950,
  ),
)

// ---------------------------------------------------------------------------
// 2. BOSS 1: LUUVARTIJA / BONE DREAD BOSS (SyntaxSplat Image-2 Sculpt!)
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'warden',
    (addPart) => {
      // Part 1: Detailed carved dragon-lich skull (smooth-unioned cranium, elongated snout, brow ridges, deep sockets, sutures)
      addPart({
        partId: 1,
        k: 0.055,
        size: 0.0145,
        coverage: 4.1,
        prims: [
          // Main cranium & sloped brow
          prim(ellipsoid(0.34, 0.28, 0.42), { pos: [0, 1.92, 0.10], tag: 'skull' }),
          // Central dorsal nasal ridge crest running along top of snout
          ...curve([[0, 2.10, 0.22], [0, 1.98, 0.62], [0, 1.80, 1.04]], 0.058, 0.022, { rib: 0.14, freq: 24, tag: 'crest' }),
          // Long tapering draconic snout angling slightly down toward the players
          ...curve(catmull([[0, 1.94, 0.18], [0, 1.84, 0.56], [0, 1.72, 0.94], [0, 1.66, 1.12]], 2), 0.28, 0.11, { tag: 'snout' }),
          // Prominent brow arches, hornlets & flared cheekbones
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 0.14, 2.08, 0.22], [s * 0.29, 2.06, 0.44], [s * 0.18, 1.88, 0.78]], 0.072, 0.036, { tag: 'brow' }),
            limb([s * 0.28, 2.04, 0.44], [s * 0.38, 2.18, 0.34], 0.036, 0.008, { tag: 'brow' }),
            ...curve([[s * 0.34, 1.82, 0.18], [s * 0.37, 1.74, 0.48], [s * 0.20, 1.68, 0.86]], 0.075, 0.035, { tag: 'cheek' }),
            // Deep carved eye sockets (negative SDF!)
            prim(ellipsoid(0.145, 0.130, 0.175), { pos: [s * 0.22, 1.90, 0.46], sub: true, subK: 0.018 }),
            // Carved cheek/temple hollow & maxilla fenestra
            prim(ellipsoid(0.115, 0.095, 0.165), { pos: [s * 0.24, 1.76, 0.18], sub: true, subK: 0.018 }),
            prim(ellipsoid(0.065, 0.055, 0.12), { pos: [s * 0.18, 1.80, 0.76], sub: true, subK: 0.014 }),
            // Nostrils
            prim(ellipsoid(0.038, 0.032, 0.055), { pos: [s * 0.07, 1.71, 1.03], sub: true, subK: 0.010 }),
          ]),
          // Carve dark open mouth palate underneath upper snout
          prim(box(0.18, 0.11, 0.46, 0.03), { pos: [0, 1.56, 0.74], sub: true, subK: 0.018 }),
        ],
        colorFn: (p, n, q) => {
          const g = fbm(p[0] * 6.5, p[1] * 6.5, p[2] * 6.5, 3)
          const crack = smooth(0.58, 0.72, Math.abs(Math.sin(p[0] * 24 + g * 5) * Math.cos(p[2] * 18))) * 0.28
          const socketShade = Math.min(
            Math.hypot(Math.abs(p[0]) - 0.22, p[1] - 1.90, p[2] - 0.46),
            Math.hypot(Math.abs(p[0]) - 0.07, p[1] - 1.71, p[2] - 1.03) * 1.8,
          )
          const rim = smooth(0.13, 0.24, socketShade)
          const ridge = clamp(smooth(-0.1, 0.85, n[1]) * 0.50 + smooth(0.1, 1.12, p[2]) * 0.25 + (q.tag === 'brow' || q.tag === 'crest' ? 0.18 : 0), 0, 1)
          const bone = mix3(C.boneDark, C.boneLight, clamp(ridge * 0.78 + g * 0.28 - crack, 0, 1))
          return mix3(scale3(C.boneDark, 0.55), bone, rim)
        },
      })

      // Part 2: Glowing spectral eye orbs deep inside the carved eye sockets (Image 1 Dracolich glow!)
      addPart({
        partId: 2,
        emissive: true,
        size: 0.014,
        coverage: 3.8,
        prims: [-1, 1].map((s) => prim(ellipsoid(0.078, 0.070, 0.075), { pos: [s * 0.21, 1.89, 0.47], color: C.soulTeal, emissive: 1 })),
        colorFn: (p) => (Math.abs(p[1] - 1.89) < 0.03 ? C.soulCore : C.soulTeal),
      })

      // Part 3: Razor-sharp upper fangs (lower mandible & lower fangs baked separately in warden_jaw for Frost Breath!)
      addPart({
        partId: 3,
        k: 0.012,
        size: 0.014,
        coverage: 3.6,
        prims: [
          ...[
            [0.16, 0.56, 0.13], [0.15, 0.68, 0.14], [0.13, 0.80, 0.16],
            [0.11, 0.92, 0.17], [0.08, 1.03, 0.15], [0.04, 1.09, 0.13],
          ].flatMap(([x, z, len]) =>
            [-1, 1].map((s) => limb([s * x, 1.65 - (z - 0.56) * 0.14, z], [s * x * 0.92, 1.65 - (z - 0.56) * 0.14 - len, z + 0.02], 0.024, 0.005, { tag: 'tooth' })),
          ),
        ],
        colorFn: () => C.boneTip,
      })

      // Part 4: Dramatic radial fan crown of ribbed curved bone horns (Image 2 iconic silhouette!)
      addPart({
        partId: 4,
        k: 0.03,
        size: 0.019,
        coverage: 3.4,
        prims: [-1, 1].flatMap((s) => [
          // Main massive swept ribbed horns
          ...curve(catmull([[s * 0.18, 2.08, 0.08], [s * 0.36, 2.58, -0.06], [s * 0.48, 3.12, -0.22], [s * 0.38, 3.56, -0.32]], 3), 0.125, 0.012, { rib: 0.09, freq: 24, tag: 'mainHorn' }),
          // Tall inner dorsal bone spines
          ...curve(catmull([[s * 0.09, 2.12, 0.04], [s * 0.16, 2.74, -0.14], [s * 0.22, 3.38, -0.34]], 2), 0.056, 0.008, { tag: 'spike' }),
          // Outer sweeping radial fan spikes (3 per side)
          ...curve(catmull([[s * 0.26, 2.02, 0.02], [s * 0.68, 2.52, -0.14], [s * 1.12, 3.04, -0.30]], 2), 0.058, 0.008, { tag: 'spike' }),
          ...curve(catmull([[s * 0.30, 1.94, -0.02], [s * 0.80, 2.22, -0.16], [s * 1.28, 2.48, -0.32]], 2), 0.048, 0.007, { tag: 'spike' }),
          ...curve(catmull([[s * 0.28, 1.84, -0.06], [s * 0.74, 1.94, -0.20], [s * 1.18, 1.98, -0.34]], 2), 0.038, 0.007, { tag: 'spike' }),
        ]),
        colorFn: (p, n, q) => {
          const tip = smooth(2.0, 3.5, p[1])
          const base = q.tag === 'mainHorn' ? mix3(C.boneDark, C.boneLight, clamp(0.2 + n[1] * 0.45 + (1 - tip) * 0.35, 0, 1)) : mix3(C.boneDark, C.boneMid, tip * 0.7)
          return mix3(base, C.hornDark, smooth(2.85, 3.55, p[1]) * 0.55)
        },
      })

      // Part 5: Gaunt arched bony neck, segmented spine vertebrae, dorsal spikes & exposed ribs
      addPart({
        partId: 5,
        k: 0.036,
        size: 0.020,
        coverage: 3.4,
        prims: [
          ...curve(catmull([[0, 1.84, -0.14], [0, 1.66, -0.58], [0, 1.12, -0.84], [0, 0.44, -0.72]], 3), 0.13, 0.095, { rib: 0.24, freq: 24, tag: 'spine' }),
          // Dorsal vertebrae fin spines running along the arched neck
          ...[0, 1, 2, 3, 4].map((i) => {
            const u = i / 4
            const y = 1.72 - u * 0.92
            const z = -0.44 - Math.sin(u * Math.PI) * 0.42
            return limb([0, y, z], [0, y + 0.16, z - 0.18], 0.032, 0.008, { tag: 'vertebra' })
          }),
          ...[0, 1, 2, 3].flatMap((i) => {
            const y = 1.44 - i * 0.21
            const w = 0.44 - i * 0.04
            return [-1, 1].flatMap((s) =>
              curve(catmull([[0, y, -0.78], [s * w, y - 0.04, -0.52], [s * w * 0.58, y - 0.12, -0.22]], 2), 0.046, 0.020, { tag: 'rib' }),
            )
          }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'vertebra') return C.boneTip
          return mix3(C.boneDark, C.boneLight, clamp(0.25 + n[1] * 0.45 + smooth(0.5, 1.8, p[1]) * 0.3, 0, 1))
        },
      })

      // Part 26: Glowing spectral emerald-teal soul fire inside Dracolich ribcage (Image 1!)
      addPart({
        partId: 26,
        emissive: true,
        size: 0.018,
        coverage: 3.4,
        prims: [
          prim(ellipsoid(0.28, 0.34, 0.24), { pos: [0, 1.16, -0.52], color: C.soulTeal, emissive: 1 }),
          prim(ellipsoid(0.18, 0.22, 0.16), { pos: [0, 1.20, -0.46], color: C.soulCore, emissive: 1 }),
        ],
        colorFn: (p) => mix3(C.soulTeal, C.soulCore, smooth(0.95, 1.32, p[1])),
      })

      // Part 27: Sweeping skeletal dragon wing spars with tattered dark membranes & glowing spectral tears (Image 1!)
      addPart({
        partId: 27,
        k: 0.022,
        size: 0.019,
        coverage: 3.2,
        prims: [-1, 1].flatMap((s) => [
          ...curve(catmull([[s * 0.38, 1.56, -0.56], [s * 0.98, 2.28, -0.82], [s * 1.56, 2.74, -0.96]], 2), 0.068, 0.022, { tag: 'wingBone' }),
          ...curve([[s * 1.56, 2.74, -0.96], [s * 1.82, 2.08, -0.88], [s * 1.72, 1.36, -0.78]], 0.034, 0.012, { tag: 'wingBone' }),
          ...curve([[s * 1.36, 2.54, -0.90], [s * 1.48, 1.88, -0.82], [s * 1.36, 1.22, -0.74]], 0.030, 0.010, { tag: 'wingBone' }),
          ...curve([[s * 1.04, 2.26, -0.80], [s * 1.08, 1.66, -0.74], [s * 0.98, 1.14, -0.68]], 0.026, 0.010, { tag: 'wingBone' }),
          prim(box(0.36, 0.48, 0.022, 0.01), { pos: [s * 1.24, 1.98, -0.84], rot: [0.06, s * -0.18, s * 0.14], tag: 'membrane' }),
          prim(box(0.28, 0.36, 0.022, 0.01), { pos: [s * 1.56, 1.86, -0.86], rot: [0.05, s * -0.22, s * 0.08], tag: 'membrane' }),
          ...curve([[s * 1.02, 1.46, -0.76], [s * 1.32, 1.56, -0.82], [s * 1.62, 1.44, -0.84]], 0.024, 0.018, { color: C.soulTeal, emissive: 1, tag: 'wingGlow' }),
        ]),
        colorFn: (_p, n, q) => {
          if (q.tag === 'wingGlow') return C.soulTeal
          if (q.tag === 'membrane') return C.wingDark
          return mix3(C.boneDark, C.boneLight, clamp(0.35 + n[1] * 0.45, 0, 1))
        },
      })

      // Part 23: Pelvis & curled bone tail (articulated walking hind legs baked separately in warden_leg_l/r!)
      addPart({
        partId: 23,
        k: 0.03,
        size: 0.020,
        coverage: 3.3,
        prims: [
          prim(ellipsoid(0.32, 0.16, 0.22), { pos: [0, 0.48, -0.74], tag: 'pelvis' }),
          ...curve(catmull([[0, 0.44, -0.86], [0.42, 0.22, -1.26], [0.96, 0.12, -1.22], [1.34, 0.14, -0.88]], 3), 0.095, 0.018, { rib: 0.18, freq: 20, tag: 'tail' }),
        ],
        colorFn: (p, n) => mix3(C.boneDark, C.boneLight, clamp(0.28 + n[1] * 0.45 + noise(p[0] * 4, p[1] * 4, p[2] * 4) * 0.2, 0, 1)),
      })
    },
    bossBoneLighting,
    5001,
  ),
)

// Articulated Walking Skeletal Hind Legs for Luuvartija (hip pivots [±0.26, 0.50, -0.74])
for (const [name, partId, s, seed] of [
  ['warden_leg_l', 23, -1, 5351],
  ['warden_leg_r', 23, 1, 5371],
]) {
  const px = s * 0.26, py = 0.50, pz = -0.74
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const legLighting = {
    ...bossBoneLighting,
    lights: bossBoneLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  bakedActors.push(
    bakeActor(
      name,
      (addPart) => {
        addPart({
          partId,
          k: 0.026,
          size: 0.018,
          coverage: 3.5,
          prims: [
            prim(sphere(0.11), { pos: [0, 0, 0], tag: 'joint' }),
            ...curve(catmull([rel([s * 0.26, 0.50, -0.74]), rel([s * 0.66, 0.72, -0.82]), rel([s * 0.74, 0.34, -0.94]), rel([s * 0.64, 0.08, -0.70])], 2), 0.102, 0.068, { rib: 0.08, freq: 18, tag: 'hindLeg' }),
            prim(sphere(0.10), { pos: rel([s * 0.66, 0.72, -0.82]), tag: 'knee' }),
            ...[-1, 0, 1].map((t) =>
              limb(rel([s * 0.64, 0.09, -0.70]), rel([s * 0.64 + t * 0.11, 0.025, -0.42 + Math.abs(t) * 0.06]), 0.036, 0.010, { tag: 'hindClaw' }),
            ),
          ],
          colorFn: (p, n, q) => {
            if (q.tag === 'hindClaw') return C.boneTip
            return mix3(C.boneDark, C.boneLight, clamp(0.28 + n[1] * 0.45 + noise(p[0] * 4, p[1] * 4, p[2] * 4) * 0.2, 0, 1))
          },
        })
      },
      legLighting,
      seed,
    ),
  )
}

// Stationary Dracolich Graveyard Arena (NEVER bobs or moves with the boss!)
bakedActors.push(
  bakeActor(
    'warden_arena',
    (addPart) => {
      // Twin carved graveyard stone fire braziers + flickering flames
      addPart({
        partId: 8,
        k: 0.02,
        size: 0.017,
        coverage: 3.4,
        prims: [-1, 1].flatMap((s) => [
          limb([s * 1.08, 0.02, 0.88], [s * 1.08, 0.40, 0.88], 0.088, 0.056, { tag: 'post' }),
          prim(cone(0.08, 0.06, 0.145), { pos: [s * 1.08, 0.44, 0.88], tag: 'cup' }),
          prim(box(0.14, 0.08, 0.14, 0.02), { pos: [s * 1.38, 0.12, 0.62], rot: [0.1, s * 0.4, 0.15], tag: 'rock' }),
        ]),
        colorFn: (p) => mix3(C.plinthDark, C.plinthMid, noise(p[0] * 6, p[1] * 6, p[2] * 6)),
      })

      addPart({
        partId: 9,
        emissive: true,
        size: 0.014,
        coverage: 3.8,
        prims: [-1, 1].flatMap((s) =>
          curve([[s * 1.08, 0.49, 0.88], [s * 1.09, 0.64, 0.88], [s * 1.07, 0.82, 0.88]], 0.086, 0.012, { color: C.amberHot, emissive: 1 }),
        ),
        colorFn: (p) => mix3(C.amberCore, C.amberHot, smooth(0.48, 0.82, p[1])),
      })

      // Stepped stone plinth, broken gothic cemetery arches, tombstones & gnarled dead tree
      addPart({
        partId: 24,
        shape: 'square',
        k: 0.04,
        size: 0.024,
        coverage: 3.1,
        prims: [
          prim(cylinder(1.52, 0.075), { pos: [0, 0.02, -0.05], tag: 'plinth' }),
          prim(cylinder(1.06, 0.12), { pos: [0, 0.10, -0.42], tag: 'plinth' }),
          prim(box(0.24, 1.48, 0.24, 0.03), { pos: [-1.52, 0.76, -1.04], tag: 'arch' }),
          prim(box(0.32, 0.12, 0.32, 0.02), { pos: [-1.52, 1.52, -1.04], tag: 'arch' }),
          ...curve(catmull([[-1.48, 1.54, -1.04], [-1.22, 2.12, -1.16], [-0.74, 2.38, -1.22]], 2), 0.115, 0.085, { tag: 'arch' }),
          prim(box(0.24, 1.42, 0.24, 0.03), { pos: [1.56, 0.74, -1.02], tag: 'arch' }),
          prim(box(0.32, 0.12, 0.32, 0.02), { pos: [1.56, 1.48, -1.02], tag: 'arch' }),
          ...curve(catmull([[1.54, 1.50, -1.02], [1.26, 2.18, -1.14], [0.78, 2.44, -1.20], [0.46, 2.02, -1.22]], 3), 0.115, 0.078, { tag: 'arch' }),
          prim(box(0.24, 0.44, 0.08, 0.03), { pos: [-1.42, 0.24, 0.22], rot: [0.05, 0.34, 0.06], tag: 'tomb' }),
          prim(box(0.20, 0.36, 0.07, 0.03), { pos: [1.46, 0.20, 0.24], rot: [-0.04, -0.32, -0.05], tag: 'tomb' }),
          limb([-1.58, 0.04, -0.36], [-1.58, 0.78, -0.36], 0.06, 0.05, { tag: 'tomb' }),
          limb([-1.78, 0.56, -0.36], [-1.38, 0.56, -0.36], 0.05, 0.05, { tag: 'tomb' }),
          ...curve(catmull([[1.64, 0.04, -0.34], [1.74, 0.68, -0.42], [1.96, 1.18, -0.38]], 2), 0.085, 0.022, { tag: 'tree' }),
          ...curve([[1.76, 0.74, -0.40], [1.52, 1.08, -0.26]], 0.045, 0.015, { tag: 'tree' }),
          ...curve([[1.86, 0.96, -0.40], [2.14, 1.24, -0.52]], 0.040, 0.012, { tag: 'tree' }),
          prim(ellipsoid(0.20, 0.10, 0.15), { pos: [-0.92, 0.08, 1.02], tag: 'rock' }),
          prim(ellipsoid(0.18, 0.09, 0.14), { pos: [0.92, 0.08, 1.02], tag: 'rock' }),
        ],
        colorFn: (p, n, q) => {
          const g = noise(p[0] * 4, p[1] * 4, p[2] * 4)
          if (q.tag === 'tree') return mix3(C.wingDark, C.plinthDark, clamp(0.3 + n[1] * 0.4, 0, 1))
          if (q.tag === 'plinth') return mix3(C.plinthDark, C.plinthMid, clamp(0.25 + g * 0.5, 0, 1))
          return mix3(C.plinthDark, C.boneMid, clamp(0.22 + n[1] * 0.45 + g * 0.25, 0, 1))
        },
      })

      addPart({
        partId: 28,
        emissive: true,
        caster: false,
        size: 0.016,
        coverage: 3.0,
        prims: [
          prim(torus(1.42, 0.024), { pos: [0, 0.072, -0.05], color: C.soulTeal, emissive: 0.95 }),
        ],
        colorFn: () => C.soulTeal,
      })
    },
    bossBoneLighting,
    5401,
  ),
)

// Articulated Left & Right Giant Skeletal Hands/Arms for Luuvartija (shoulder-local coordinates!)
for (const [name, partId, s, seed] of [
  ['warden_arm_l', 6, -1, 5101],
  ['warden_arm_r', 7, 1, 5201],
]) {
  const px = s * 0.52, py = 1.58, pz = -0.44
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const armLighting = {
    ...bossBoneLighting,
    lights: bossBoneLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  bakedActors.push(
    bakeActor(
      name,
      (addPart) => {
        addPart({
          partId,
          k: 0.024,
          size: 0.0155,
          coverage: 3.9,
          prims: [
            prim(ellipsoid(0.14, 0.12, 0.14), { pos: [0, 0, 0], tag: 'joint' }),
            ...curve(
              catmull(
                [
                  rel([s * 0.52, 1.58, -0.44]),
                  rel([s * 0.96, 1.24, -0.22]),
                  rel([s * 1.02, 0.72, 0.18]),
                  rel([s * 0.88, 0.22, 0.62]),
                ],
                3,
              ),
              0.105,
              0.072,
              { rib: 0.11, freq: 20, tag: 'arm' },
            ),
            // Pronounced elbow & wrist bone condyles + forearm spur
            prim(sphere(0.115), { pos: rel([s * 1.00, 1.12, -0.14]), tag: 'joint' }),
            limb(rel([s * 1.00, 1.12, -0.14]), rel([s * 1.18, 1.24, -0.32]), 0.044, 0.010, { tag: 'claw' }),
            prim(ellipsoid(0.19, 0.085, 0.15), { pos: rel([s * 0.86, 0.18, 0.68]), tag: 'palm' }),
            ...[0, 1, 2, 3].flatMap((f) => {
              const spread = (f - 1.5) * 0.145
              const fx0 = s * 0.84 + spread * 0.85
              const fx1 = s * 0.86 + spread * 1.28
              const fx2 = s * 0.88 + spread * 1.48
              const lenBoost = f === 1 || f === 2 ? 0.12 : 0
              return [
                // Sculpted knuckle joint ball + segmented claw phalanges
                prim(sphere(0.048), { pos: rel([fx0, 0.20, 0.76]), tag: 'joint' }),
                ...curve(
                  catmull(
                    [
                      rel([fx0, 0.19, 0.74]),
                      rel([fx1, 0.25, 0.94 + lenBoost * 0.5]),
                      rel([fx2, 0.16, 1.12 + lenBoost]),
                      rel([fx2, 0.03, 1.20 + lenBoost]),
                    ],
                    2,
                  ),
                  0.042,
                  0.009,
                  { rib: 0.18, freq: 26, tag: 'claw' },
                ),
              ]
            }),
          ],
          colorFn: (p, n, q) => {
            const g = noise(p[0] * 7, p[1] * 7, p[2] * 7)
            if (q.tag === 'joint') return mix3(C.boneDark, C.boneMid, clamp(0.25 + n[1] * 0.45, 0, 1))
            if (q.tag === 'claw') return mix3(C.boneDark, C.boneTip, clamp(0.25 + smooth(1.0, 1.75, p[2]) * 0.65 + n[1] * 0.2, 0, 1))
            return mix3(C.boneDark, C.boneLight, clamp(0.26 + n[1] * 0.42 + g * 0.25, 0, 1))
          },
        })
      },
      armLighting,
      seed,
    ),
  )
}

// Articulated Lower Mandible + Lower Fangs for Luuvartija (hinge-local around [0, 1.66, 0.26] for Frost Breath!)
{
  const jx = 0, jy = 1.66, jz = 0.26
  const rel = (pt) => [pt[0] - jx, pt[1] - jy, pt[2] - jz]
  bakedActors.push(
    bakeActor(
      'warden_jaw',
      (addPart) => {
        addPart({
          partId: 29,
          k: 0.012,
          size: 0.014,
          coverage: 3.6,
          prims: [
            ...[-1, 1].flatMap((s) =>
              curve(catmull([rel([s * 0.24, 1.66, 0.26]), rel([s * 0.19, 1.46, 0.58]), rel([s * 0.08, 1.38, 0.94])], 2), 0.055, 0.032, { tag: 'jaw' }),
            ),
            limb(rel([-0.08, 1.38, 0.94]), rel([0.08, 1.38, 0.94]), 0.036, 0.036, { tag: 'jaw' }),
            ...[
              [0.14, 0.64, 0.09], [0.12, 0.76, 0.10], [0.09, 0.87, 0.11], [0.04, 0.94, 0.10],
            ].flatMap(([x, z, len]) =>
              [-1, 1].map((s) => limb(rel([s * x, 1.41, z]), rel([s * x * 0.95, 1.41 + len, z + 0.01]), 0.019, 0.005, { tag: 'tooth' })),
            ),
          ],
          colorFn: (_p, _n, q) => (q.tag === 'tooth' ? C.boneTip : C.boneMid),
        })
      },
      bossBoneLighting,
      5301,
    ),
  )
}

// ---------------------------------------------------------------------------
// 3. BOSS 2: VARJOLUKKI / SHADOW SPIDER BOSS (SyntaxSplat Image-3 Sculpt!)
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'spider',
    (addPart) => {
      // Part 10: Vaulted angular obsidian abdomen
      addPart({
        partId: 10,
        k: 0.07,
        size: 0.021,
        coverage: 3.5,
        prims: [
          prim(ellipsoid(0.56, 0.48, 0.72), { pos: [0, 1.36, -0.58], tag: 'abdomen' }),
          prim(ellipsoid(0.36, 0.34, 0.44), { pos: [0, 1.54, -0.68], tag: 'crest' }),
        ],
        colorFn: (p, n) => mix3(C.obsDark, C.obsEdge, clamp(n[1] * 0.55 + noise(p[0] * 5, p[1] * 5, p[2] * 5) * 0.35, 0, 1)),
      })

      // Part 11: Vivid glowing crimson-magenta hourglass / dorsal blaze (Image 3!)
      addPart({
        partId: 11,
        emissive: true,
        size: 0.015,
        coverage: 3.7,
        prims: [
          ...curve(catmull([[0, 1.84, -0.34], [0, 1.88, -0.62], [0, 1.66, -1.04]], 2), 0.14, 0.06, { color: C.spiderPink, emissive: 1 }),
          prim(ellipsoid(0.20, 0.07, 0.15), { pos: [0, 1.82, -0.52], color: C.spiderGlow, emissive: 1 }),
        ],
        colorFn: (p) => (Math.abs(p[0]) < 0.08 ? C.spiderGlow : C.spiderPink),
      })

      // Part 12: Armored cephalothorax (articulated biting fangs baked separately in spider_fang_l/r!)
      addPart({
        partId: 12,
        k: 0.04,
        size: 0.018,
        coverage: 3.5,
        prims: [
          prim(ellipsoid(0.35, 0.28, 0.38), { pos: [0, 0.96, 0.18], tag: 'head' }),
        ],
        colorFn: (_p, n) => mix3(C.obsDark, C.obsEdge, clamp(0.25 + n[1] * 0.6, 0, 1)),
      })

      // Part 13: Cluster of glowing magenta-crimson spider eyes
      addPart({
        partId: 13,
        emissive: true,
        size: 0.012,
        coverage: 3.8,
        prims: [-1, 1].flatMap((s) => [
          prim(sphere(0.052), { pos: [s * 0.12, 1.02, 0.50], color: C.spiderPink, emissive: 1 }),
          prim(sphere(0.036), { pos: [s * 0.22, 1.06, 0.44], color: C.spiderGlow, emissive: 1 }),
          prim(sphere(0.028), { pos: [s * 0.05, 1.11, 0.49], color: C.spiderGlow, emissive: 1 }),
        ]),
      })
    },
    bossSpiderLighting,
    7001,
  ),
)

// Articulated Snapping Venomous Fangs (Chelicerae) for Varjolukki (hinge pivots [±0.14, 0.88, 0.44])
for (const [name, s, seed] of [
  ['spider_fang_l', -1, 7041],
  ['spider_fang_r', 1, 7061],
]) {
  const px = s * 0.14, py = 0.88, pz = 0.44
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  bakedActors.push(
    bakeActor(
      name,
      (addPart) => {
        addPart({
          partId: 12,
          k: 0.018,
          size: 0.013,
          coverage: 3.8,
          prims: [
            prim(ellipsoid(0.082, 0.088, 0.095), { pos: [0, 0, 0], tag: 'base' }),
            ...curve(
              catmull([rel([s * 0.14, 0.88, 0.44]), rel([s * 0.21, 0.66, 0.65]), rel([s * 0.14, 0.44, 0.68]), rel([s * 0.04, 0.36, 0.56])], 2),
              0.072,
              0.012,
              { tag: 'fang' },
            ),
          ],
          colorFn: (p, n, q) => {
            if (q.tag === 'fang' && p[1] < -0.34) return C.spiderPink
            return mix3(C.obsDark, C.boneTip, clamp(0.24 + smooth(-0.1, -0.45, p[1]) * 0.68 + n[1] * 0.25, 0, 1))
          },
        })
        // Glowing neon venom droplet at fang tip!
        addPart({
          partId: 13,
          emissive: true,
          size: 0.011,
          coverage: 3.8,
          prims: [prim(sphere(0.028), { pos: rel([s * 0.05, 0.38, 0.58]), color: C.spiderPink, emissive: 1.1 })],
        })
      },
      bossSpiderLighting,
      seed,
    ),
  )
}

// Articulated Alternating Tetrapod Scuttling Leg Sets for Varjolukki (hip pivot [0, 0.96, 0.04])
{
  const legSpecs = [
    [-1, 0.30, -0.96, 2.08, 0.94],
    [ 1, 0.30,  0.96, 2.08, 0.94],
    [-1, 0.14, -1.32, 2.22, 0.42],
    [ 1, 0.14,  1.32, 2.22, 0.42],
    [-1,-0.04, -1.38, 2.02,-0.24],
    [ 1,-0.04,  1.38, 2.02,-0.24],
    [-1,-0.22, -1.10, 1.76,-0.82],
    [ 1,-0.22,  1.10, 1.76,-0.82],
  ]
  const px = 0, py = 0.96, pz = 0.04
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const legLighting = {
    ...bossSpiderLighting,
    lights: bossSpiderLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  for (const [name, indices, seed] of [
    ['spider_legs_a', [0, 3, 4, 7], 7081],
    ['spider_legs_b', [1, 2, 5, 6], 7101],
  ]) {
    bakedActors.push(
      bakeActor(
        name,
        (addPart) => {
          for (const i of indices) {
            const [s, rootZ, kneeX, kneeY, footZ] = legSpecs[i]
            addPart({
              partId: 14 + i,
              k: 0.024,
              size: 0.019,
              coverage: 3.3,
              prims: [
                limb(rel([s * 0.26, 0.96, rootZ]), rel([kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35]), 0.095, 0.068, { rib: 0.07, freq: 16, tag: 'femur' }),
                prim(sphere(0.085), { pos: rel([kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35]), tag: 'knee' }),
                ...curve(
                  catmull([
                    rel([kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35]),
                    rel([kneeX * 1.08, kneeY * 0.56, footZ * 0.88]),
                    rel([kneeX * 0.94, 0.025, footZ]),
                  ], 2),
                  0.066,
                  0.015,
                  { tag: 'tibia' },
                ),
              ],
              colorFn: (p, n) => mix3(C.obsDark, C.obsEdge, clamp(n[1] * 0.65 + smooth(-0.75, 1.15, p[1]) * 0.35, 0, 1)),
            })
          }
        },
        legLighting,
        seed,
      ),
    )
  }
}

// Stationary Spider Cavern Arena (cobweb, stalagmites, silk cocoon, rune crystals — NEVER moves with spider!)
bakedActors.push(
  bakeActor(
    'spider_arena',
    (addPart) => {
      addPart({
        partId: 22,
        emissive: true,
        caster: false,
        size: 0.015,
        coverage: 2.8,
        prims: (() => {
          const web = []
          const cx = 0, cy = 2.15, cz = -1.36
          const R = 1.72
          const spokes = 12
          for (let i = 0; i < spokes; i++) {
            const a = (i / spokes) * Math.PI * 2
            web.push(limb([cx, cy, cz], [cx + Math.cos(a) * R, cy + Math.sin(a) * R, cz], 0.014, 0.014, { color: C.webIce, emissive: 0.92 }))
          }
          for (const r of [0.28, 0.54, 0.82, 1.12, 1.42, 1.68]) {
            for (let i = 0; i < spokes; i++) {
              const a0 = (i / spokes) * Math.PI * 2
              const a1 = ((i + 1) / spokes) * Math.PI * 2
              const am = (a0 + a1) * 0.5
              const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cz]
              const pm = [cx + Math.cos(am) * r * 0.95, cy + Math.sin(am) * r * 0.95, cz]
              const p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cz]
              web.push(limb(p0, pm, 0.012, 0.012, { color: C.webIce, emissive: 0.88 }))
              web.push(limb(pm, p1, 0.012, 0.012, { color: C.webIce, emissive: 0.88 }))
            }
          }
          return web
        })(),
      })

      addPart({
        partId: 25,
        shape: 'square',
        k: 0.05,
        size: 0.025,
        coverage: 2.9,
        prims: [
          prim(cylinder(1.55, 0.065), { pos: [0, 0.01, -0.05], tag: 'plinth' }),
          prim(cone(1.38, 0.44, 0.035), { pos: [-1.62, 1.36, -1.22], rot: [0.03, 0, 0.06], tag: 'spire' }),
          prim(cone(1.44, 0.46, 0.035), { pos: [1.62, 1.42, -1.22], rot: [0.02, 0, -0.06], tag: 'spire' }),
          prim(cone(0.84, 0.32, 0.04), { pos: [-1.72, 0.82, 0.18], rot: [0.06, 0, 0.10], tag: 'spire' }),
          prim(cone(0.86, 0.32, 0.04), { pos: [1.72, 0.84, 0.16], rot: [0.05, 0, -0.09], tag: 'spire' }),
          limb([1.22, 2.75, -1.24], [1.22, 1.38, -1.24], 0.014, 0.014, { tag: 'silk' }),
          prim(ellipsoid(0.14, 0.24, 0.14), { pos: [1.22, 1.24, -1.24], tag: 'silk' }),
        ],
        colorFn: (p, n, q) =>
          q.tag === 'silk'
            ? mix3(C.boneMid, C.webIce, clamp(0.4 + n[1] * 0.45, 0, 1))
            : mix3(C.obsDark, C.obsEdge, clamp(n[1] * 0.55 + noise(p[0] * 3.5, p[1] * 3.5, p[2] * 3.5) * 0.35, 0, 1)),
      })

      addPart({
        partId: 28,
        emissive: true,
        caster: false,
        size: 0.015,
        coverage: 3.2,
        prims: [
          prim(torus(1.44, 0.022), { pos: [0, 0.072, -0.05], color: C.spiderPink, emissive: 0.95 }),
          ...[-1, 1].map((s) => prim(cone(0.28, 0.08, 0.012), { pos: [s * 1.18, 0.28, 0.82], rot: [0.12, 0, s * -0.18], color: C.webIce, emissive: 1.0 })),
        ],
        colorFn: (p) => (p[1] > 0.12 ? C.webIce : C.spiderPink),
      })
    },
    bossSpiderLighting,
    7201,
  ),
)

// ---------------------------------------------------------------------------
// 4. BOSS 3: TUHKAKUNINGAS / VOLCANIC OBSIDIAN WARLORD + MAGMA CITADEL ARENA!
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'ember',
    (addPart) => {
      // Part 1: Towering horned obsidian demon helm & blazing iron crown spikes
      addPart({
        partId: 1,
        k: 0.036,
        size: 0.0155,
        coverage: 3.9,
        prims: [
          prim(ellipsoid(0.28, 0.32, 0.30), { pos: [0, 2.34, 0.06], tag: 'helm' }),
          // Angular faceplate cheek guards & chin crest (razor-sharp square splats!)
          prim(box(0.18, 0.24, 0.18, 0.04), { pos: [0, 2.24, 0.16], tag: 'helm', shape: 'square' }),
          // Deep recessed dark visor eye trough (negative SDF!)
          prim(box(0.24, 0.065, 0.16, 0.015), { pos: [0, 2.34, 0.28], sub: true, subK: 0.012 }),
          // Sweeping twin volcanic demon horns + iron crown spikes
          ...[-1, 1].flatMap((s) => [
            ...curve(catmull([[s * 0.20, 2.46, 0.04], [s * 0.50, 2.74, -0.04], [s * 0.64, 3.16, 0.08], [s * 0.46, 3.44, 0.20]], 3), 0.095, 0.012, { rib: 0.14, freq: 24, tag: 'horn' }),
            limb([s * 0.14, 2.58, 0.14], [s * 0.22, 2.98, 0.18], 0.042, 0.008, { tag: 'crown' }),
            limb([s * 0.28, 2.50, -0.06], [s * 0.46, 2.86, -0.18], 0.038, 0.008, { tag: 'crown' }),
          ]),
          limb([0, 2.62, 0.16], [0, 3.16, 0.20], 0.048, 0.008, { tag: 'crown' }),
        ],
        colorFn: (p, n, q) => {
          const g = fbm(p[0] * 6, p[1] * 6, p[2] * 6, 3)
          if (q.tag === 'crown') return mix3(C.obsidianMid, C.magmaOrange, smooth(2.65, 3.12, p[1]) * 0.65)
          if (q.tag === 'horn') return mix3(C.obsidianDark, C.magmaRed, smooth(2.9, 3.44, p[1]) * 0.72)
          return mix3(C.obsidianDark, C.obsidianRim, clamp(0.24 + n[1] * 0.46 + g * 0.28, 0, 1))
        },
      })

      // Part 2: Fierce blazing molten-core demon eyes inside the recessed visor slit
      addPart({
        partId: 2,
        emissive: true,
        size: 0.013,
        coverage: 3.9,
        prims: [-1, 1].map((s) =>
          prim(box(0.076, 0.028, 0.040, 0.008), { pos: [s * 0.105, 2.34, 0.26], rot: [0, 0, s * -0.18], color: C.magmaCore, emissive: 1.15 }),
        ),
        colorFn: (p) => (Math.abs(p[0]) < 0.11 ? C.magmaCore : C.magmaOrange),
      })

      // Part 5: Massive volcanic obsidian armored torso, spiked pauldrons, armored greaves & tattered war-cape
      addPart({
        partId: 5,
        k: 0.044,
        size: 0.021,
        coverage: 3.4,
        prims: [
          // Heavy armored rib-cuirass framing the hollow molten core
          prim(box(0.56, 0.56, 0.36, 0.09), { pos: [0, 1.54, -0.14], tag: 'armor' }),
          // Carve fiery furnace cavity in center chest
          prim(ellipsoid(0.32, 0.34, 0.24), { pos: [0, 1.52, 0.18], sub: true, subK: 0.025 }),
          // Armored gorget collar & waist belt plate
          prim(torus(0.32, 0.075), { pos: [0, 2.04, -0.02], tag: 'armor' }),
          prim(box(0.46, 0.16, 0.34, 0.05), { pos: [0, 0.98, -0.12], tag: 'armor' }),
          // Colossal spiked obsidian pauldrons (articulated marching legs baked separately in ember_leg_l/r!)
          ...[-1, 1].flatMap((s) => [
            prim(ellipsoid(0.34, 0.26, 0.30), { pos: [s * 0.68, 1.98, -0.18], rot: [0, 0, s * -0.24], tag: 'pauldron' }),
            limb([s * 0.72, 2.14, -0.18], [s * 1.06, 2.52, -0.24], 0.068, 0.012, { tag: 'spike' }),
            limb([s * 0.84, 1.94, -0.12], [s * 1.18, 2.14, -0.08], 0.052, 0.010, { tag: 'spike' }),
          ]),
          // Tattered dark basalt-ash war-cape billowing behind his back
          prim(box(0.68, 0.88, 0.045, 0.02), { pos: [0, 1.14, -0.62], rot: [0.22, 0, 0], tag: 'cape' }),
          ...[-0.44, 0, 0.44].map((x) =>
            limb([x, 1.88, -0.46], [x * 1.18, 0.24, -0.84], 0.12, 0.06, { tag: 'cape' }),
          ),
        ],
        colorFn: (p, n, q) => {
          const g = fbm(p[0] * 5, p[1] * 5, p[2] * 5, 3)
          if (q.tag === 'cape') return mix3(C.obsidianDark, C.magmaRed, smooth(0.55, 0.18, p[1]) * 0.48)
          if (q.tag === 'spike') return mix3(C.obsidianMid, C.magmaOrange, smooth(2.0, 2.52, p[1]) * 0.55)
          // Subtle glowing volcanic lava veins running across iron plates
          const crack = smooth(0.76, 0.84, Math.abs(Math.sin(p[0] * 12 + g * 5) * Math.cos(p[1] * 10 - g * 4)))
          const iron = mix3(C.obsidianDark, C.obsidianRim, clamp(0.22 + n[1] * 0.46 + g * 0.24, 0, 1))
          return mix3(iron, C.magmaOrange, crack * 0.52)
        },
      })

      // Part 26: Blazing Molten Magma Furnace Core inside chest + glowing armor fissure ribs!
      addPart({
        partId: 26,
        emissive: true,
        size: 0.018,
        coverage: 3.6,
        prims: [
          prim(ellipsoid(0.26, 0.30, 0.20), { pos: [0, 1.52, 0.02], color: C.magmaOrange, emissive: 1.05 }),
          prim(ellipsoid(0.16, 0.19, 0.14), { pos: [0, 1.54, 0.08], color: C.magmaCore, emissive: 1.18 }),
          // Molten chest crack seams radiating from furnace heart
          ...[-1, 1].flatMap((s) => [
            limb([0, 1.54, 0.12], [s * 0.44, 1.72, 0.06], 0.024, 0.014, { color: C.magmaOrange, emissive: 1.0 }),
            limb([0, 1.48, 0.12], [s * 0.36, 1.24, 0.06], 0.022, 0.012, { color: C.magmaRed, emissive: 1.0 }),
          ]),
        ],
        colorFn: (p) => {
          const d = Math.hypot(p[0], p[1] - 1.54)
          return d < 0.14 ? C.magmaCore : mix3(C.magmaOrange, C.magmaRed, smooth(0.14, 0.42, d))
        },
      })
    },
    bossEmberLighting,
    8001,
  ),
)

// Articulated Marching Obsidian Armored Legs for Tuhkakuningas (hip pivots [±0.28, 0.92, -0.12], boot sole at y=0.02!)
for (const [name, s, seed] of [
  ['ember_leg_l', -1, 8051],
  ['ember_leg_r', 1, 8071],
]) {
  const px = s * 0.28, py = 0.92, pz = -0.12
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const legLighting = {
    ...bossEmberLighting,
    lights: bossEmberLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  bakedActors.push(
    bakeActor(
      name,
      (addPart) => {
        addPart({
          partId: 5,
          k: 0.032,
          size: 0.019,
          coverage: 3.4,
          prims: [
            prim(sphere(0.14), { pos: [0, 0, 0], tag: 'leg' }),
            limb(rel([s * 0.28, 0.92, -0.12]), rel([s * 0.42, 0.48, 0.04]), 0.16, 0.13, { tag: 'leg' }),
            limb(rel([s * 0.42, 0.48, 0.04]), rel([s * 0.46, 0.10, -0.02]), 0.13, 0.115, { tag: 'leg' }),
            limb(rel([s * 0.42, 0.50, 0.14]), rel([s * 0.44, 0.60, 0.30]), 0.046, 0.010, { tag: 'spike' }),
            prim(box(0.155, 0.065, 0.25, 0.024), { pos: rel([s * 0.46, 0.085, 0.08]), tag: 'leg' }),
          ],
          colorFn: (p, n, q) => {
            const g = fbm(p[0] * 5, p[1] * 5, p[2] * 5, 3)
            if (q.tag === 'spike') return mix3(C.obsidianMid, C.magmaOrange, 0.55)
            const iron = mix3(C.obsidianDark, C.obsidianRim, clamp(0.24 + n[1] * 0.46 + g * 0.24, 0, 1))
            const crack = smooth(0.76, 0.85, Math.abs(Math.sin(p[0] * 12 + g * 5) * Math.cos(p[1] * 10 - g * 4)))
            return mix3(iron, C.magmaOrange, crack * 0.45)
          },
        })
      },
      legLighting,
      seed,
    ),
  )
}

// Stationary Volcanic Magma Citadel Arena (NEVER moves with Tuhkakuningas!)
bakedActors.push(
  bakeActor(
    'ember_arena',
    (addPart) => {
      // Stepped cracked basalt caldera plinth + 4 jagged obsidian volcanic spires + twin forge obelisks
      addPart({
        partId: 24,
        shape: 'square',
        k: 0.045,
        size: 0.024,
        coverage: 3.0,
        prims: [
          prim(cylinder(1.56, 0.08), { pos: [0, 0.02, -0.05], tag: 'plinth' }),
          prim(cylinder(1.04, 0.12), { pos: [0, 0.10, -0.26], tag: 'plinth' }),
          // 4 jagged basalt spires curving behind Tuhkakuningas like a volcanic throne
          prim(cone(1.42, 0.44, 0.04), { pos: [-1.58, 1.38, -1.06], rot: [0.06, 0, -0.14], tag: 'spire' }),
          prim(cone(1.48, 0.46, 0.04), { pos: [1.58, 1.44, -1.06], rot: [0.06, 0, 0.14], tag: 'spire' }),
          prim(cone(1.12, 0.34, 0.03), { pos: [-1.04, 1.12, -1.40], rot: [0.10, 0, -0.08], tag: 'spire' }),
          prim(cone(1.16, 0.34, 0.03), { pos: [1.04, 1.16, -1.40], rot: [0.10, 0, 0.08], tag: 'spire' }),
          // Twin volcanic forge altar pedestals
          ...[-1, 1].flatMap((s) => [
            prim(box(0.18, 0.36, 0.18, 0.03), { pos: [s * 1.24, 0.34, 0.76], tag: 'altar' }),
            prim(cone(0.09, 0.10, 0.19), { pos: [s * 1.24, 0.74, 0.76], tag: 'altar' }),
          ]),
        ],
        colorFn: (p, n, q) => {
          const g = noise(p[0] * 4, p[1] * 4, p[2] * 4)
          const base = mix3(C.obsidianDark, C.obsidianMid, clamp(0.25 + n[1] * 0.45 + g * 0.25, 0, 1))
          if (q.tag === 'spire') return mix3(base, C.magmaRed, smooth(0.65, 0.08, p[1]) * 0.45)
          return base
        },
      })

      // Glowing molten lava moat ring + twin blazing volcanic altar flames
      addPart({
        partId: 28,
        emissive: true,
        caster: false,
        size: 0.016,
        coverage: 3.3,
        prims: [
          prim(torus(1.44, 0.034), { pos: [0, 0.076, -0.05], color: C.magmaOrange, emissive: 1.05 }),
          ...[-1, 1].flatMap((s) =>
            curve([[s * 1.24, 0.80, 0.76], [s * 1.25, 1.02, 0.76], [s * 1.22, 1.24, 0.76]], 0.11, 0.014, { color: C.magmaOrange, emissive: 1.1 }),
          ),
        ],
        colorFn: (p) => (p[1] > 0.75 ? mix3(C.magmaCore, C.magmaOrange, smooth(0.80, 1.22, p[1])) : mix3(C.magmaRed, C.magmaCore, 0.55)),
      })
    },
    bossEmberLighting,
    8201,
  ),
)

// Articulated Right Arm + Colossal Molten Obsidian Greatsword for Tuhkakuningas (shoulder pivot [0.66, 1.92, -0.22])
{
  const px = 0.66, py = 1.92, pz = -0.22
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const armLighting = {
    ...bossEmberLighting,
    lights: bossEmberLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  bakedActors.push(
    bakeActor(
      'ember_sword_r',
      (addPart) => {
        // Armored iron arm, spiked gauntlet & obsidian greatsword blade (square splats on blade & crossguard!)
        addPart({
          partId: 7,
          shape: 'square',
          k: 0.022,
          size: 0.0155,
          coverage: 3.9,
          prims: [
            prim(sphere(0.14), { pos: [0, 0, 0], tag: 'armor' }),
            ...curve(catmull([rel([0.66, 1.92, -0.22]), rel([0.96, 1.56, -0.04]), rel([0.92, 1.14, 0.34])], 2), 0.125, 0.098, { tag: 'armor' }),
            prim(box(0.13, 0.12, 0.14, 0.03), { pos: rel([0.90, 1.08, 0.42]), tag: 'gauntlet' }),
            // Colossal greatsword hilt, spiked crossguard & heavy dark obsidian blade pointing forward-up
            limb(rel([0.90, 0.88, 0.24]), rel([0.90, 1.24, 0.56]), 0.038, 0.040, { tag: 'hilt' }),
            limb(rel([0.64, 1.22, 0.56]), rel([1.16, 1.26, 0.56]), 0.048, 0.048, { tag: 'hilt' }),
            ...curve(
              [rel([0.90, 1.26, 0.58]), rel([0.90, 1.62, 1.16]), rel([0.90, 1.92, 1.78]), rel([0.90, 2.02, 2.06])],
              0.115,
              0.018,
              { tag: 'blade' },
            ),
          ],
          colorFn: (p, n, q) => {
            if (q.tag === 'blade') return mix3(C.obsidianDark, C.obsidianRim, clamp(0.28 + n[1] * 0.52, 0, 1))
            return mix3(C.obsidianDark, C.obsidianMid, clamp(0.25 + n[1] * 0.45, 0, 1))
          },
        })
        // Blazing molten magma blade fuller & fiery rune edge!
        addPart({
          partId: 9,
          emissive: true,
          size: 0.015,
          coverage: 3.8,
          prims: [
            ...curve(
              [rel([0.90, 1.26, 0.62]), rel([0.90, 1.62, 1.20]), rel([0.90, 1.92, 1.82]), rel([0.90, 2.02, 2.08])],
              0.044,
              0.012,
              { color: C.magmaOrange, emissive: 1.15 },
            ),
          ],
          colorFn: (p) => mix3(C.magmaCore, C.magmaOrange, smooth(0.8, 2.2, p[2])),
        })
      },
      armLighting,
      8301,
    ),
  )
}

// Articulated Left Armored Claw Gauntlet for Tuhkakuningas (shoulder pivot [-0.66, 1.92, -0.22])
{
  const px = -0.66, py = 1.92, pz = -0.22
  const rel = (pt) => [pt[0] - px, pt[1] - py, pt[2] - pz]
  const armLighting = {
    ...bossEmberLighting,
    lights: bossEmberLighting.lights.map((L) => ({ ...L, pos: rel(L.pos) })),
  }
  bakedActors.push(
    bakeActor(
      'ember_arm_l',
      (addPart) => {
        addPart({
          partId: 6,
          k: 0.024,
          size: 0.017,
          coverage: 3.7,
          prims: [
            prim(sphere(0.14), { pos: [0, 0, 0], tag: 'armor' }),
            ...curve(catmull([rel([-0.66, 1.92, -0.22]), rel([-0.98, 1.54, -0.02]), rel([-0.94, 1.12, 0.36])], 2), 0.130, 0.105, { tag: 'armor' }),
            prim(box(0.16, 0.12, 0.17, 0.03), { pos: rel([-0.92, 1.06, 0.46]), tag: 'gauntlet' }),
            ...[-1, 0, 1].map((f) =>
              limb(rel([-0.92 + f * 0.09, 1.06, 0.56]), rel([-0.94 + f * 0.13, 0.94, 0.82]), 0.038, 0.010, { tag: 'claw' }),
            ),
          ],
          colorFn: (_p, n, q) =>
            q.tag === 'claw'
              ? mix3(C.obsidianMid, C.magmaOrange, 0.55)
              : mix3(C.obsidianDark, C.obsidianRim, clamp(0.24 + n[1] * 0.48, 0, 1)),
        })
        addPart({
          partId: 8,
          emissive: true,
          size: 0.014,
          coverage: 3.6,
          prims: [
            prim(ellipsoid(0.08, 0.06, 0.08), { pos: rel([-0.92, 1.04, 0.52]), color: C.magmaCore, emissive: 1.1 }),
          ],
        })
      },
      armLighting,
      8401,
    ),
  )
}

// ===========================================================================
// 5. NEW BOSS 4: SYVYYSAHVEN (Abyssal Bioluminescent Anglerfish Boss — Water)
// ===========================================================================
const bossAnglerLighting = {
  sun: { dir: [-0.42, 0.80, 0.44], col: [0.56, 0.84, 1.0], reach: 6, shadow: true },
  sky: [0.16, 0.46, 0.68],
  ground: [0.04, 0.14, 0.24],
  aoMin: 0.18,
  lights: [
    { pos: [0.0, 1.88, 1.18], col: [0.32, 0.98, 1.0], power: 1.45, k: 1.8 },
    { pos: [1.22, 1.26, -0.52], col: [0.22, 0.86, 1.0], power: 0.85, k: 2.0 },
    { pos: [-1.22, 1.26, -0.52], col: [0.22, 0.86, 1.0], power: 0.85, k: 2.0 },
  ],
}

bakedActors.push(
  bakeActor(
    'angler_arena',
    (addPart) => {
      addPart({
        partId: 1,
        shape: 'square',
        k: 0.025,
        size: 0.020,
        coverage: 3.4,
        prims: [
          prim(cylinder(1.58, 0.24), { pos: [0, 0.12, 0], tag: 'reef' }),
          prim(cylinder(1.36, 0.16), { pos: [0, 0.28, -0.05], tag: 'reef' }),
          // Jagged deep-sea coral spires flanking the trench plinth
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 1.18, 0.22, -0.35], [s * 1.36, 0.78, -0.45], [s * 1.22, 1.24, -0.52]], 0.15, 0.045, { tag: 'coral' }),
            ...curve([[s * 0.96, 0.22, 0.35], [s * 1.12, 0.56, 0.42]], 0.11, 0.04, { tag: 'coral' }),
          ]),
        ],
        colorFn: (_p, n, q) =>
          q.tag === 'coral'
            ? mix3([0.07, 0.20, 0.32], [0.18, 0.56, 0.68], clamp(0.28 + n[1] * 0.52, 0, 1))
            : mix3([0.05, 0.11, 0.20], [0.16, 0.32, 0.46], clamp(0.24 + n[1] * 0.55, 0, 1)),
      })
      addPart({
        partId: 8,
        emissive: true,
        size: 0.015,
        coverage: 3.8,
        prims: [-1, 1].flatMap((s) => [
          prim(sphere(0.075), { pos: [s * 1.22, 1.26, -0.52], color: [0.24, 0.96, 1.0], emissive: 1.1 }),
          prim(sphere(0.055), { pos: [s * 1.12, 0.58, 0.42], color: [0.35, 0.88, 1.0], emissive: 1.0 }),
        ]),
      })
    },
    bossAnglerLighting,
    9001,
  ),
)

bakedActors.push(
  bakeActor(
    'angler',
    (addPart) => {
      // Bulbous abyssal anglerfish body, dorsal spines, tail fin & glowing lantern stalk
      addPart({
        partId: 2,
        k: 0.04,
        size: 0.019,
        coverage: 3.6,
        prims: [
          // Main heavy deep-sea fish body & head dome
          prim(ellipsoid(0.68, 0.58, 0.78), { pos: [0, 1.28, -0.05], tag: 'body' }),
          prim(ellipsoid(0.56, 0.36, 0.58), { pos: [0, 1.54, 0.22], tag: 'brow' }),
          // Tapered muscular tail body & forked caudal tail fin sweeping back
          ...curve([[0, 1.26, -0.62], [0, 1.32, -1.16], [0, 1.46, -1.58]], 0.36, 0.12, { tag: 'tail' }),
          prim(box(0.055, 0.52, 0.36, 0.02), { pos: [0, 1.50, -1.68], rot: [0.25, 0, 0], tag: 'fin', shape: 'square' }),
          // Spiny dorsal crest fins along back
          ...Array.from({ length: 5 }, (_, i) =>
            limb([0, 1.74 - i * 0.06, -0.10 - i * 0.22], [0, 2.12 - i * 0.08, -0.26 - i * 0.24], 0.055, 0.016, { tag: 'spine' }),
          ),
          // Upper jaw needle fangs curving down
          ...[-0.36, -0.22, -0.08, 0.08, 0.22, 0.36].map((tx) =>
            limb([tx, 1.30, 0.66 - Math.abs(tx) * 0.35], [tx * 0.94, 1.06, 0.70 - Math.abs(tx) * 0.35], 0.028, 0.008, { tag: 'tooth', shape: 'square' }),
          ),
          // Curving anglerfish bioluminescent lure stalk (illicium) arching forward over snout!
          ...curve(
            catmull([[0, 1.78, 0.24], [0, 2.34, 0.52], [0, 2.28, 1.02], [0, 1.92, 1.18]], 3),
            0.036,
            0.014,
            { tag: 'stalk' },
          ),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'tooth') return [0.92, 0.96, 1.0]
          if (q.tag === 'fin' || q.tag === 'spine') return mix3([0.08, 0.28, 0.44], [0.22, 0.78, 0.88], clamp(0.32 + n[1] * 0.52, 0, 1))
          const belly = smooth(1.20, 0.78, p[1])
          const base = mix3([0.06, 0.14, 0.26], [0.16, 0.44, 0.60], clamp(0.25 + n[1] * 0.48 + n[2] * 0.22, 0, 1))
          return mix3(base, [0.22, 0.56, 0.68], belly * 0.45)
        },
      })
      // Glowing bioluminescent esca lantern bulb + glowing fierce eyes + lateral spots!
      addPart({
        partId: 8,
        emissive: true,
        size: 0.015,
        coverage: 4.2,
        prims: [
          prim(ellipsoid(0.11, 0.14, 0.11), { pos: [0, 1.84, 1.18], color: [0.46, 0.98, 1.0], emissive: 1.25 }),
          ...[-1, 1].flatMap((s) => [
            prim(sphere(0.085), { pos: [s * 0.42, 1.54, 0.52], color: [0.98, 0.92, 0.36], emissive: 1.15 }),
            prim(sphere(0.042), { pos: [s * 0.62, 1.32, -0.05], color: [0.25, 0.92, 1.0], emissive: 1.0 }),
            prim(sphere(0.036), { pos: [s * 0.54, 1.30, -0.42], color: [0.25, 0.92, 1.0], emissive: 1.0 }),
          ]),
        ],
      })
    },
    bossAnglerLighting,
    9011,
  ),
)

// Anglerfish hinged massive lower jaw with sharp upward fangs (pivot [0, 1.06, 0.18])
bakedActors.push(
  bakeActor(
    'angler_jaw',
    (addPart) => {
      addPart({
        partId: 4,
        k: 0.025,
        size: 0.017,
        coverage: 3.6,
        prims: [
          prim(ellipsoid(0.56, 0.18, 0.54), { pos: [0, -0.06, 0.34], tag: 'jaw' }),
          ...[-0.42, -0.26, -0.10, 0.10, 0.26, 0.42].map((tx) =>
            limb([tx, 0.02, 0.66 - Math.abs(tx) * 0.42], [tx * 0.92, 0.34, 0.58 - Math.abs(tx) * 0.42], 0.030, 0.008, { tag: 'tooth', shape: 'square' }),
          ),
        ],
        colorFn: (_p, n, q) =>
          q.tag === 'tooth'
            ? [0.94, 0.98, 1.0]
            : mix3([0.05, 0.14, 0.26], [0.16, 0.42, 0.58], clamp(0.28 + n[1] * 0.5, 0, 1)),
      })
    },
    bossAnglerLighting,
    9021,
  ),
)

for (const [sideIdx, side] of [-1, 1].entries()) {
  bakedActors.push(
    bakeActor(
      side < 0 ? 'angler_fin_l' : 'angler_fin_r',
      (addPart) => {
        addPart({
          partId: 5 + sideIdx,
          shape: 'square',
          k: 0.015,
          size: 0.015,
          coverage: 3.6,
          prims: [
            prim(box(0.46, 0.24, 0.045, 0.015), { pos: [side * 0.26, -0.04, -0.04], rot: [0.22, side * -0.35, side * -0.20], tag: 'fin' }),
            ...[-0.08, 0, 0.08].map((fy) =>
              limb([0, fy, 0], [side * 0.52, fy - 0.06, -0.14], 0.022, 0.009, { tag: 'ray' }),
            ),
          ],
          colorFn: (_p, n, q) =>
            q.tag === 'ray'
              ? [0.36, 0.90, 0.98]
              : mix3([0.08, 0.24, 0.42], [0.20, 0.66, 0.80], clamp(0.32 + n[1] * 0.5, 0, 1)),
        })
      },
      bossAnglerLighting,
      9031 + sideIdx * 13,
    ),
  )
}

// ===========================================================================
// 6. NEW BOSS 5: AMPIAISKUNINGATAR (Giant Armored Hornet/Wasp Queen — Venom)
// ===========================================================================
const bossWaspLighting = {
  sun: { dir: [-0.38, 0.82, 0.46], col: [0.96, 0.86, 0.48], reach: 6, shadow: true },
  sky: [0.42, 0.34, 0.16],
  ground: [0.14, 0.10, 0.04],
  aoMin: 0.16,
  lights: [
    { pos: [0.0, 1.80, 0.90], col: [1.0, 0.86, 0.28], power: 1.15, k: 1.8 },
    { pos: [-1.12, 0.65, 0.0], col: [0.76, 0.96, 0.24], power: 0.90, k: 2.0 },
    { pos: [1.12, 0.65, 0.0], col: [0.76, 0.96, 0.24], power: 0.90, k: 2.0 },
  ],
}

bakedActors.push(
  bakeActor(
    'wasp_arena',
    (addPart) => {
      addPart({
        partId: 1,
        shape: 'square',
        k: 0.02,
        size: 0.020,
        coverage: 3.4,
        prims: [
          // Hexagonal dark-amber honeycomb hive plinth!
          prim(cylinder(1.56, 0.24), { pos: [0, 0.12, 0], tag: 'hive' }),
          prim(cylinder(1.24, 0.18), { pos: [0, 0.30, -0.06], tag: 'hive' }),
          ...Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2
            return prim(cylinder(0.24, 0.44), { pos: [Math.cos(a) * 1.12, 0.28 + (i % 2) * 0.14, Math.sin(a) * 0.95], tag: 'cell' })
          }),
        ],
        colorFn: (p, n, q) =>
          q.tag === 'cell'
            ? mix3([0.28, 0.17, 0.05], [0.86, 0.58, 0.12], clamp(0.30 + n[1] * 0.55, 0, 1))
            : mix3([0.14, 0.10, 0.05], [0.46, 0.32, 0.10], clamp(0.22 + smooth(0.05, 0.38, p[1]) * 0.55, 0, 1)),
      })
      addPart({
        partId: 8,
        emissive: true,
        size: 0.015,
        coverage: 3.6,
        prims: [-1, 1].map((s) =>
          prim(cylinder(0.16, 0.05), { pos: [s * 1.12, 0.52, 0], color: [0.98, 0.78, 0.18], emissive: 1.0 }),
        ),
      })
    },
    bossWaspLighting,
    9101,
  ),
)

bakedActors.push(
  bakeActor(
    'wasp',
    (addPart) => {
      addPart({
        partId: 2,
        k: 0.025,
        size: 0.018,
        coverage: 3.7,
        prims: [
          // Armored obsidian-gold thorax
          prim(ellipsoid(0.46, 0.42, 0.52), { pos: [0, 1.56, 0.05], tag: 'thorax' }),
          // Fierce angled hornet head + mandibles + antennae
          prim(ellipsoid(0.32, 0.34, 0.30), { pos: [0, 1.62, 0.62], rot: [0.30, 0, 0], tag: 'head' }),
          ...[-1, 1].flatMap((s) => [
            limb([s * 0.10, 1.38, 0.80], [s * 0.04, 1.18, 0.90], 0.048, 0.012, { tag: 'mandible', shape: 'square' }),
            ...curve([[s * 0.12, 1.88, 0.68], [s * 0.32, 2.22, 0.84], [s * 0.50, 2.08, 1.04]], 0.028, 0.012, { tag: 'antenna' }),
            // 3 pairs of articulated black-gold insect legs tucked ready to strike
            ...curve([[s * 0.36, 1.32, 0.24], [s * 0.72, 1.04, 0.42], [s * 0.54, 0.68, 0.54]], 0.045, 0.018, { tag: 'leg' }),
            ...curve([[s * 0.38, 1.30, -0.08], [s * 0.82, 0.98, -0.02], [s * 0.64, 0.64, 0.08]], 0.045, 0.018, { tag: 'leg' }),
          ]),
          // Iconic bold BLACK-AND-YELLOW STRIPED hornet abdomen arching down behind thorax!
          ...curve(
            catmull([[0, 1.52, -0.34], [0, 1.56, -0.78], [0, 1.24, -1.16], [0, 0.92, -1.04]], 3),
            0.38,
            0.18,
            { tag: 'abdomen' },
          ),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'abdomen') {
            // Bold classic wasp yellow & jet-black warning stripes!
            const stripe = Math.sin((p[2] * 13.5 - p[1] * 8.0)) > -0.08
            return stripe
              ? mix3([0.82, 0.60, 0.06], [1.0, 0.88, 0.18], clamp(0.38 + n[1] * 0.5, 0, 1))
              : mix3([0.05, 0.05, 0.07], [0.20, 0.18, 0.22], clamp(0.25 + n[1] * 0.45, 0, 1))
          }
          if (q.tag === 'thorax') {
            const band = p[1] > 1.78
            return band ? [0.98, 0.80, 0.16] : mix3([0.07, 0.06, 0.08], [0.24, 0.20, 0.16], clamp(0.25 + n[1] * 0.5, 0, 1))
          }
          if (q.tag === 'head') return mix3([0.76, 0.56, 0.08], [1.0, 0.84, 0.20], clamp(0.35 + n[1] * 0.48, 0, 1))
          return mix3([0.06, 0.06, 0.08], [0.28, 0.22, 0.12], clamp(0.25 + n[1] * 0.5, 0, 1))
        },
      })
      // Glowing faceted emerald-venom compound eyes & golden queen crown gem
      addPart({
        partId: 8,
        emissive: true,
        size: 0.014,
        coverage: 4.2,
        prims: [
          ...[-1, 1].map((s) =>
            prim(ellipsoid(0.11, 0.16, 0.10), { pos: [s * 0.24, 1.66, 0.78], color: [0.68, 1.0, 0.22], emissive: 1.15 }),
          ),
          prim(box(0.08, 0.14, 0.06, 0.02), { pos: [0, 1.98, 0.58], color: [1.0, 0.86, 0.22], emissive: 1.1 }),
        ],
      })
    },
    bossWaspLighting,
    9111,
  ),
)

// Articulated venomous hornet stinger (pivot [0, 0.96, -0.96])
bakedActors.push(
  bakeActor(
    'wasp_stinger',
    (addPart) => {
      addPart({
        partId: 4,
        shape: 'square',
        k: 0.01,
        size: 0.014,
        coverage: 4.0,
        prims: [limb([0, 0, 0], [0, -0.26, 0.34], 0.075, 0.012, { tag: 'sting' })],
        colorFn: () => [0.12, 0.10, 0.12],
      })
      addPart({
        partId: 8,
        emissive: true,
        size: 0.012,
        coverage: 4.0,
        prims: [prim(sphere(0.048), { pos: [0, -0.25, 0.33], color: [0.64, 1.0, 0.18], emissive: 1.2 })],
      })
    },
    bossWaspLighting,
    9121,
  ),
)

// Translucent razor-thin vibrating wasp wings (pivot [±0.28, 1.88, -0.05])
for (const [sideIdx, side] of [-1, 1].entries()) {
  bakedActors.push(
    bakeActor(
      side < 0 ? 'wasp_wing_l' : 'wasp_wing_r',
      (addPart) => {
        addPart({
          partId: 5 + sideIdx,
          shape: 'square',
          k: 0.01,
          size: 0.015,
          coverage: 3.4,
          prims: [
            prim(box(0.88, 0.26, 0.022, 0.01), { pos: [side * 0.54, 0.18, -0.18], rot: [0.18, side * -0.26, side * 0.24], tag: 'wing' }),
            prim(box(0.60, 0.18, 0.018, 0.01), { pos: [side * 0.42, -0.06, -0.34], rot: [0.12, side * -0.34, side * 0.08], tag: 'wing' }),
            limb([0, 0, 0], [side * 0.96, 0.30, -0.10], 0.020, 0.008, { tag: 'vein' }),
          ],
          colorFn: (_p, _n, q) => (q.tag === 'vein' ? [0.95, 0.78, 0.24] : [0.88, 0.95, 0.76]),
        })
      },
      bossWaspLighting,
      9131 + sideIdx * 13,
    ),
  )
}

// ===========================================================================
// 7. 3D PIXEL-SPLAT TREASURE CHEST (Aarrearkku: spawns on boss defeat!)
// ===========================================================================
const chestLighting = {
  sun: { dir: [-0.32, 0.84, 0.48], col: [1.0, 0.88, 0.56], reach: 4, shadow: true },
  sky: [0.48, 0.38, 0.22],
  ground: [0.16, 0.10, 0.05],
  aoMin: 0.22,
  lights: [
    { pos: [0.0, 1.1, 0.5], col: [1.0, 0.84, 0.32], power: 1.35, k: 1.6 },
  ],
}

bakedActors.push(
  bakeActor(
    'chest_base',
    (addPart) => {
      addPart({
        partId: 12,
        shape: 'square',
        k: 0.01,
        size: 0.015,
        coverage: 4.0,
        prims: [
          // Dark carved oak chest body
          prim(box(0.68, 0.36, 0.44, 0.025), { pos: [0, 0.36, 0], tag: 'wood' }),
          // Ornate golden corner iron-bands & front padlock plate
          ...[-1, 1].map((s) => prim(box(0.06, 0.38, 0.46, 0.01), { pos: [s * 0.56, 0.36, 0], tag: 'gold' })),
          prim(box(0.70, 0.055, 0.46, 0.01), { pos: [0, 0.04, 0], tag: 'gold' }),
          prim(box(0.70, 0.055, 0.46, 0.01), { pos: [0, 0.68, 0], tag: 'gold' }),
          prim(box(0.11, 0.14, 0.04, 0.01), { pos: [0, 0.62, 0.46], tag: 'gold' }),
        ],
        colorFn: (_p, n, q) =>
          q.tag === 'gold'
            ? mix3([0.74, 0.50, 0.12], [1.0, 0.88, 0.36], clamp(0.35 + n[1] * 0.5 + n[2] * 0.2, 0, 1))
            : mix3([0.18, 0.10, 0.06], [0.42, 0.24, 0.14], clamp(0.28 + n[1] * 0.45 + n[2] * 0.25, 0, 1)),
      })
      // Overflowing glowing golden coins & arcane gems inside the chest!
      addPart({
        partId: 13,
        emissive: true,
        size: 0.013,
        coverage: 4.2,
        prims: [
          prim(ellipsoid(0.56, 0.12, 0.34), { pos: [0, 0.72, 0], color: [1.0, 0.84, 0.26], emissive: 1.15 }),
          prim(sphere(0.08), { pos: [-0.22, 0.78, 0.06], color: [0.46, 0.96, 1.0], emissive: 1.2 }),
          prim(sphere(0.08), { pos: [0.24, 0.78, -0.04], color: [0.98, 0.36, 0.78], emissive: 1.2 }),
        ],
      })
    },
    chestLighting,
    9201,
  ),
)

// Hinged vaulted Treasure Chest lid (pivot at rear hinge [0, 0.70, -0.44])
bakedActors.push(
  bakeActor(
    'chest_lid',
    (addPart) => {
      addPart({
        partId: 14,
        shape: 'square',
        k: 0.01,
        size: 0.015,
        coverage: 4.0,
        prims: [
          prim(box(0.68, 0.16, 0.44, 0.03), { pos: [0, 0.16, 0.44], tag: 'wood' }),
          prim(cylinder(0.36, 0.68), { pos: [0, 0.22, 0.44], rot: [0, 0, Math.PI / 2], tag: 'wood' }),
          ...[-1, 0, 1].map((s) => prim(box(0.06, 0.22, 0.46, 0.01), { pos: [s * 0.56, 0.20, 0.44], tag: 'gold' })),
        ],
        colorFn: (_p, n, q) =>
          q.tag === 'gold'
            ? mix3([0.74, 0.50, 0.12], [1.0, 0.88, 0.36], clamp(0.35 + n[1] * 0.5 + n[2] * 0.2, 0, 1))
            : mix3([0.20, 0.11, 0.07], [0.46, 0.27, 0.15], clamp(0.28 + n[1] * 0.5, 0, 1)),
      })
    },
    chestLighting,
    9211,
  ),
)

// Write raid.splatbin, parts.json, poses.json
const manifest = {}
const chunks = []
let byteOffset = 0
let totalSplats = 0

for (const actor of bakedActors) {
  manifest[actor.name] = [byteOffset, actor.count]
  chunks.push(actor.buf)
  byteOffset += actor.buf.length
  totalSplats += actor.count
}

const out = path.resolve(__dirname, '../public/cards/actors')
fs.mkdirSync(out, { recursive: true })
const packed = Buffer.concat(chunks)
fs.writeFileSync(path.join(out, 'raid.splatbin'), packed)
fs.writeFileSync(path.join(out, 'parts.json'), JSON.stringify(manifest))
const poses = Object.fromEntries(['attack', 'victory', 'hurt'].map((k) => [k, KIT.acts.frames(k)]))
fs.writeFileSync(path.join(out, 'poses.json'), JSON.stringify(poses))
console.log('Baked', bakedActors.length, 'SyntaxSplat SDF actors,', totalSplats, 'splats,', packed.length, 'bytes')
for (const actor of bakedActors) {
  console.log('  -', actor.name, actor.count, 'splats')
}
