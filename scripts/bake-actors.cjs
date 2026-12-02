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
      targetCount = Math.max(40, Math.min(18000, Math.round((p.coverage * area) / (3.14 * p.size * p.size))))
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
      splatRecords.push([x, y, z, col[0], col[1], col[2], p.partId, r, isEmissive ? 255 : 0])
      made++
    }
  }

  // Pack 16 bytes per splat
  const buf = Buffer.alloc(splatRecords.length * 16)
  for (let i = 0; i < splatRecords.length; i++) {
    const [x, y, z, r, g, b, partId, rad, em] = splatRecords[i]
    const j = i * 16
    buf.writeInt16LE(clamp(Math.round(x * 4096), -32767, 32767), j)
    buf.writeInt16LE(clamp(Math.round(y * 4096), -32767, 32767), j + 2)
    buf.writeInt16LE(clamp(Math.round(z * 4096), -32767, 32767), j + 4)
    buf[j + 6] = clamp(Math.round(r * 255), 0, 255)
    buf[j + 7] = clamp(Math.round(g * 255), 0, 255)
    buf[j + 8] = clamp(Math.round(b * 255), 0, 255)
    buf[j + 9] = partId & 255
    buf.writeUInt16LE(clamp(Math.round(rad * 16384), 1, 65535), j + 10)
    buf[j + 12] = em
  }
  return { name, count: splatRecords.length, buf }
}

// ---------------------------------------------------------------------------
// Color palettes (albedos designed for baked lighting per AUTHORING.md §5)
// ---------------------------------------------------------------------------
const C = {
  // Bone Dread Boss (Image 2: icy pale bone-slate + warm torch amber)
  boneDark: hex(0x405d7a),
  boneMid: hex(0x88b4ce),
  boneLight: hex(0xd4eef9),
  boneTip: hex(0xf2fbff),
  plinthDark: hex(0x28364d),
  plinthMid: hex(0x4b6382),
  amberHot: hex(0xffb84d),
  amberCore: hex(0xffe999),
  // Shadow Spider Boss (Image 3: glossy deep blue-obsidian + neon crimson-pink + ice web)
  obsDark: hex(0x161a30),
  obsMid: hex(0x293759),
  obsEdge: hex(0x48648f),
  spiderPink: hex(0xff3d88),
  spiderGlow: hex(0xff80b5),
  webIce: hex(0xbce6ff),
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
  sun: { dir: [-0.45, 0.78, 0.52], col: [1.05, 1.18, 1.32], reach: 6, shadow: true },
  sky: [0.46, 0.62, 0.78],
  ground: [0.10, 0.14, 0.22],
  aoMin: 0.26,
  lights: [
    // Twin warm braziers lighting up the skeletal claws and lower jaw (Image 2 signature!)
    { pos: [-0.48, 0.44, 0.92], col: [1.0, 0.56, 0.18], power: 2.1, k: 2.2 },
    { pos: [0.48, 0.44, 0.92], col: [1.0, 0.56, 0.18], power: 2.1, k: 2.2 },
    { pos: [0, 1.85, 0.65], col: [1.0, 0.68, 0.25], power: 0.75, k: 3.5 },
  ],
}

const bossSpiderLighting = {
  sun: { dir: [-0.42, 0.80, 0.45], col: [0.85, 1.05, 1.38], reach: 6, shadow: true },
  sky: [0.42, 0.58, 0.85],
  ground: [0.10, 0.12, 0.24],
  aoMin: 0.30,
  lights: [
    { pos: [0, 1.85, -0.50], col: [1.0, 0.25, 0.58], power: 1.4, k: 1.8 },
    { pos: [0, 2.0, -1.05], col: [0.55, 0.82, 1.0], power: 1.2, k: 1.2 },
  ],
}

const heroLighting = {
  sun: { dir: [0.42, 0.82, 0.48], col: [1.18, 1.12, 1.08], reach: 4, shadow: false },
  sky: [0.68, 0.72, 0.86],
  ground: [0.34, 0.28, 0.42],
  aoMin: 0.52,
  lights: [],
}

const bakedActors = []

// ---------------------------------------------------------------------------
// 1. HERO + MODULAR EQUIPMENT (sleek, sharp, angular dark-fantasy silhouette!)
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'hero',
    (addPart) => {
      // Slim hourglass gothic bodice, collared V-neck, silver belt & 8-pleat sharp miniskirt
      addPart({
        partId: 30,
        k: 0.016,
        size: 0.012,
        coverage: 3.8,
        prims: [
          // Narrow waist & slim angular upper bodice
          prim(box(0.088, 0.11, 0.068, 0.018), { pos: [0, 0.96, 0], tag: 'waist' }),
          prim(box(0.132, 0.125, 0.082, 0.022), { pos: [0, 1.15, 0.01], tag: 'bodice' }),
          // Sharp gothic ruffled shoulder trim & collar
          prim(box(0.165, 0.032, 0.075, 0.010), { pos: [0, 1.26, 0], tag: 'trim' }),
          prim(torus(0.062, 0.016), { pos: [0, 1.32, 0.01], tag: 'choker' }),
          // Belt + silver buckle
          prim(box(0.105, 0.028, 0.082, 0.008), { pos: [0, 0.88, 0], tag: 'belt' }),
          // 8 sharp angled skirt pleats flaring outward from waist (crisp goth miniskirt, NOT a round cone!)
          ...Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8
            const ca = Math.cos(a), sa = Math.sin(a)
            return limb(
              [ca * 0.09, 0.87, sa * 0.075],
              [ca * 0.195, 0.62, sa * 0.165],
              0.044,
              0.032,
              { tag: i % 2 === 0 ? 'pleat' : 'pleatDark' },
            )
          }),
        ],
        colorFn: (p, _n, q) => {
          if (q.tag === 'belt' || q.tag === 'choker') return C.goldBright
          if (q.tag === 'trim') return C.hairLight
          if (q.tag === 'pleatDark') return C.obsDark
          const g = noise(p[0] * 9, p[1] * 9, p[2] * 9)
          return mix3(C.cloakDark, C.cloakMid, smooth(0.62, 1.28, p[1]) * 0.6 + g * 0.4)
        },
      })

      // Slim separated legs, thigh-high goth boots & slender arms
      addPart({
        partId: 31,
        k: 0.012,
        size: 0.011,
        coverage: 3.8,
        prims: [-1, 1].flatMap((s) => [
          // Upper thigh (skin gap between miniskirt and thigh-high boot!)
          limb([s * 0.082, 0.68, 0], [s * 0.086, 0.46, 0.01], 0.050, 0.042, { tag: 'thigh' }),
          // Sleek knee-high / thigh-high dark boot with sharp cuff & pointed toe
          prim(torus(0.046, 0.014), { pos: [s * 0.086, 0.47, 0.01], tag: 'cuff' }),
          limb([s * 0.086, 0.46, 0.01], [s * 0.092, 0.07, 0.01], 0.044, 0.032, { tag: 'boot' }),
          prim(box(0.038, 0.032, 0.085, 0.010), { pos: [s * 0.092, 0.04, 0.055], tag: 'boot' }),
          // Slender angular arms + crisp cuffed gloves
          ...curve([[s * 0.16, 1.24, 0], [s * 0.25, 1.04, 0.04], [s * 0.33, 1.02, 0.16]], 0.038, 0.028, { tag: 'arm' }),
          prim(box(0.032, 0.032, 0.042, 0.010), { pos: [s * 0.34, 1.02, 0.18], tag: 'hand' }),
        ]),
        colorFn: (_p, _n, q) => {
          if (q.tag === 'thigh' || q.tag === 'hand') return C.skin
          if (q.tag === 'cuff') return C.goldBright
          if (q.tag === 'arm') return C.cloakMid
          return C.obsMid
        },
      })

      // Tapered angular head + slender neck (sharp jawline, NOT a round ball!)
      addPart({
        partId: 32,
        k: 0.018,
        size: 0.011,
        coverage: 3.8,
        prims: [
          limb([0, 1.28, 0], [0, 1.41, 0.01], 0.042, 0.038, { tag: 'neck' }),
          prim(ellipsoid(0.118, 0.135, 0.115), { pos: [0, 1.54, 0.015], tag: 'face' }),
          // Tapered sharp chin
          prim(cone(0.055, 0.088, 0.022), { pos: [0, 1.43, 0.03], rot: [Math.PI, 0, 0], tag: 'face' }),
        ],
        colorFn: () => C.skin,
      })

      // Sharp layered gothic hair + pointed bangs + long sweeping twin-tail locks
      addPart({
        partId: 33,
        k: 0.022,
        size: 0.012,
        coverage: 3.8,
        prims: [
          prim(ellipsoid(0.145, 0.135, 0.138), { pos: [0, 1.60, -0.02], tag: 'crown' }),
          // Pointed side-framing hair locks
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 0.12, 1.62, 0.03], [s * 0.145, 1.46, 0.05], [s * 0.11, 1.28, 0.04]], 0.038, 0.008, { tag: 'bang' }),
            // Sweeping long angular back twin-tails
            ...curve(catmull([[s * 0.10, 1.66, -0.05], [s * 0.19, 1.42, -0.14], [s * 0.17, 1.02, -0.20], [s * 0.12, 0.66, -0.17]], 2), 0.068, 0.010, { tag: 'tail' }),
            prim(box(0.032, 0.032, 0.032, 0.008), { pos: [s * 0.14, 1.60, -0.10], rot: [0, 0, 0.78], tag: 'tie' }),
          ]),
          // Sharp back hair cape center lock
          ...curve(catmull([[0, 1.60, -0.10], [0, 1.26, -0.16], [0, 0.88, -0.18]], 2), 0.085, 0.018, { tag: 'tail' }),
        ],
        colorFn: (p, _n, q) => {
          if (q.tag === 'tie') return C.crimson
          return mix3(C.hairDark, C.hairLight, smooth(0.68, 1.72, p[1]) * 0.72 + noise(p[0] * 8, p[1] * 8, p[2] * 8) * 0.28)
        },
      })
    },
    heroLighting,
    1001,
  ),
)

// Modular Ears & Horns
for (const [idx, type] of ['cat', 'fox', 'horns'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 40,
          k: 0.02,
          size: 0.014,
          coverage: 3.6,
          prims: [-1, 1].flatMap((s) =>
            type === 'horns'
              ? curve(catmull([[s * 0.10, 0, 0], [s * 0.24, 0.15, -0.02], [s * 0.34, 0.34, -0.08], [s * 0.26, 0.48, -0.11]], 2), 0.068, 0.012, { rib: 0.12, freq: 30, tag: 'horn' })
              : [
                  ...curve([[s * 0.11, -0.01, 0], [s * 0.20, 0.15, 0.01], [s * 0.25, type === 'fox' ? 0.34 : 0.25, -0.02]], 0.078, 0.012, { tag: 'outer' }),
                  ...curve([[s * 0.14, 0.03, 0.035], [s * 0.20, 0.18, 0.025]], 0.036, 0.010, { tag: 'inner' }),
                ],
          ),
          colorFn: (p, _n, q) => {
            if (type === 'horns') return mix3(C.crimson, C.goldBright, smooth(0, 0.45, p[1]))
            if (q.tag === 'inner') return C.hairLight
            return type === 'fox' ? mix3(C.foxFur, C.goldBright, smooth(0, 0.34, p[1])) : C.hairLight
          },
        })
      },
      heroLighting,
      2000 + idx * 113,
    ),
  )
}

// Modular Wings (crisp sculpted feather / bat blades)
for (const [idx, type] of ['bat', 'angel'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 41,
          k: 0.025,
          size: 0.016,
          coverage: 3.5,
          prims: [-1, 1].flatMap((s) => {
            const topRidge = curve(catmull([[s * 0.07, 0.04, 0], [s * 0.38, 0.28, -0.08], [s * 0.68, 0.52, -0.15], [s * 1.02, 0.46, -0.11]], 2), 0.048, 0.014, { tag: 'ridge' })
            const feathers = []
            for (let i = 0; i < 6; i++) {
              const u = i / 5
              const x = 0.24 + u * 0.66
              const y = 0.20 + 0.28 * Math.sin(u * 1.65)
              const len = (0.28 + 0.32 * Math.sin(u * 2.4)) * (type === 'bat' ? 0.9 : 1.08)
              feathers.push(...curve([[s * x, y, -0.09], [s * (x + 0.07), y - len * 0.55, -0.14], [s * (x + 0.14), y - len, -0.17]], 0.052, 0.010, { tag: 'blade' }))
            }
            return [...topRidge, ...feathers]
          }),
          colorFn: (p, _n, q) => {
            if (type === 'angel') return q.tag === 'ridge' ? C.goldBright : mix3(C.angelFeather, C.runeCyan, smooth(0.3, -0.3, p[1]) * 0.25)
            return q.tag === 'ridge' ? C.batEdge : mix3(C.batWing, C.crimson, smooth(-0.2, 0.5, p[1]) * 0.35)
          },
        })
      },
      heroLighting,
      2500 + idx * 113,
    ),
  )
}

// Modular Weapons (oversized readable fantasy silhouettes)
for (const [idx, type] of ['blade', 'wand', 'bow', 'relic'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 42,
          k: 0.015,
          size: 0.014,
          coverage: 3.6,
          prims:
            type === 'bow'
              ? [
                  ...curve(catmull([[0, -0.54, 0], [0.22, -0.26, 0], [0.28, 0.04, 0], [0.22, 0.36, 0], [0, 0.60, 0]], 2), 0.036, 0.024, { tag: 'wood' }),
                  limb([0, -0.54, 0], [0, 0.60, 0], 0.012, 0.012, { tag: 'string' }),
                ]
              : type === 'blade'
                ? [
                    limb([0, -0.34, 0], [0, 0.62, 0], 0.028, 0.032, { tag: 'shaft' }),
                    ...curve(catmull([[0, 0.56, 0], [0.28, 0.68, 0], [0.48, 0.50, 0], [0.54, 0.22, 0]], 2), 0.068, 0.010, { tag: 'steel' }),
                  ]
                : [
                    limb([0, -0.34, 0], [0, 0.60, 0], 0.028, 0.030, { tag: 'shaft' }),
                    ...[-1, 1].flatMap((s) => curve([[0, 0.48, 0], [s * 0.14, 0.62, 0], [s * 0.12, 0.80, 0]], 0.026, 0.012, { tag: 'prong' })),
                  ],
          colorFn: (_p, _n, q) => (q.tag === 'steel' || q.tag === 'string' ? C.bladeSteel : C.goldBright),
        })
        if (type === 'wand' || type === 'relic') {
          addPart({
            partId: 43,
            emissive: true,
            size: 0.014,
            coverage: 3.6,
            prims: [prim(ellipsoid(0.09, 0.14, 0.09), { pos: [0, 0.68, 0], color: type === 'relic' ? C.amberHot : C.runeCyan, emissive: 1 })],
          })
        }
      },
      heroLighting,
      3000 + idx * 113,
    ),
  )
}

// Armor / Hoodie, Tail, Visor (sleek contoured silhouette matching the slimmer hero)
for (const [idx, type] of ['hoodie', 'armor'].entries()) {
  bakedActors.push(
    bakeActor(
      type,
      (addPart) => {
        addPart({
          partId: 44,
          k: 0.018,
          size: 0.013,
          coverage: 3.8,
          prims: [
            prim(box(0.148, 0.165, 0.095, 0.024), { pos: [0, 0.03, 0], tag: 'chest' }),
            ...[-1, 1].flatMap((s) => curve([[s * 0.11, 0.15, 0], [s * 0.22, 0.18, 0], [s * 0.25, 0.07, 0]], 0.058, 0.026, { tag: 'pauldron' })),
          ],
          colorFn: (_p, _n, q) =>
            type === 'armor'
              ? q.tag === 'pauldron' ? C.goldBright : C.armorLight
              : q.tag === 'pauldron' ? C.hairLight : C.cloakMid,
        })
      },
      heroLighting,
      3500 + idx * 113,
    ),
  )
}

bakedActors.push(
  bakeActor(
    'tail',
    (addPart) => {
      addPart({
        partId: 45,
        k: 0.03,
        size: 0.015,
        coverage: 3.6,
        prims: curve(catmull([[0, 0, 0], [0.20, -0.07, -0.24], [0.38, -0.02, -0.38], [0.54, 0.18, -0.36], [0.48, 0.34, -0.35]], 2), 0.098, 0.024, { tag: 'tail' }),
        colorFn: (p) => mix3(C.foxFur, C.goldBright, smooth(-0.05, 0.32, p[1])),
      })
    },
    heroLighting,
    3800,
  ),
)

bakedActors.push(
  bakeActor(
    'glasses',
    (addPart) => {
      addPart({
        partId: 46,
        emissive: true,
        size: 0.012,
        coverage: 3.8,
        prims: curve([[-0.19, 0, 0], [0, 0, 0.06], [0.19, 0, 0]], 0.026, 0.026, { color: C.runeCyan, emissive: 1 }),
      })
    },
    heroLighting,
    3900,
  ),
)

// ---------------------------------------------------------------------------
// 2. BOSS 1: LUUVARTIJA / BONE DREAD BOSS (SyntaxSplat Image-2 Sculpt!)
// ---------------------------------------------------------------------------
bakedActors.push(
  bakeActor(
    'warden',
    (addPart) => {
      // Part 1: Detailed carved dragon-lich skull (smooth-unioned cranium, elongated snout, brow ridges, deep sockets)
      addPart({
        partId: 1,
        k: 0.065,
        size: 0.020,
        coverage: 3.5,
        prims: [
          // Main cranium & sloped brow
          prim(ellipsoid(0.34, 0.28, 0.42), { pos: [0, 1.92, 0.10], tag: 'skull' }),
          // Long tapering draconic snout angling slightly down toward the players
          ...curve(catmull([[0, 1.94, 0.18], [0, 1.84, 0.56], [0, 1.72, 0.94], [0, 1.66, 1.12]], 2), 0.28, 0.11, { tag: 'snout' }),
          // Prominent brow arches & flared cheekbones
          ...[-1, 1].flatMap((s) => [
            ...curve([[s * 0.14, 2.08, 0.22], [s * 0.28, 2.04, 0.44], [s * 0.18, 1.88, 0.78]], 0.072, 0.036, { tag: 'brow' }),
            ...curve([[s * 0.34, 1.82, 0.18], [s * 0.36, 1.74, 0.48], [s * 0.20, 1.68, 0.86]], 0.075, 0.035, { tag: 'cheek' }),
            // Deep carved eye sockets (negative SDF!)
            prim(ellipsoid(0.14, 0.125, 0.17), { pos: [s * 0.22, 1.90, 0.46], sub: true, subK: 0.022 }),
            // Carved cheek/temple hollow
            prim(ellipsoid(0.11, 0.09, 0.16), { pos: [s * 0.24, 1.76, 0.18], sub: true, subK: 0.02 }),
            // Nostrils
            prim(ellipsoid(0.038, 0.032, 0.055), { pos: [s * 0.07, 1.71, 1.03], sub: true, subK: 0.012 }),
          ]),
          // Carve dark open mouth palate underneath upper snout
          prim(box(0.18, 0.11, 0.46, 0.03), { pos: [0, 1.56, 0.74], sub: true, subK: 0.02 }),
        ],
        colorFn: (p, n) => {
          const g = fbm(p[0] * 4.5, p[1] * 4.5, p[2] * 4.5, 2)
          const ridge = smooth(-0.2, 0.8, n[1]) * 0.45 + smooth(0.0, 1.1, p[2]) * 0.3
          return mix3(C.boneDark, C.boneLight, clamp(ridge + g * 0.35, 0, 1))
        },
      })

      // Part 2: Glowing amber eye orbs deep inside the carved eye sockets
      addPart({
        partId: 2,
        emissive: true,
        size: 0.014,
        coverage: 3.8,
        prims: [-1, 1].map((s) => prim(ellipsoid(0.078, 0.070, 0.075), { pos: [s * 0.21, 1.89, 0.47], color: C.amberHot, emissive: 1 })),
        colorFn: (p) => (Math.abs(p[1] - 1.89) < 0.03 ? C.amberCore : C.amberHot),
      })

      // Part 3: Razor-sharp rows of upper & lower fangs + skeletal mandible (reads clearly in 3/4 profile!)
      addPart({
        partId: 3,
        k: 0.012,
        size: 0.014,
        coverage: 3.6,
        prims: [
          // Open lower mandible
          ...[-1, 1].flatMap((s) => curve(catmull([[s * 0.24, 1.66, 0.26], [s * 0.19, 1.46, 0.58], [s * 0.08, 1.38, 0.94]], 2), 0.055, 0.032, { tag: 'jaw' })),
          limb([-0.08, 1.38, 0.94], [0.08, 1.38, 0.94], 0.036, 0.036, { tag: 'jaw' }),
          // 12 crisp upper fangs lining both sides of snout
          ...[
            [0.16, 0.56, 0.13], [0.15, 0.68, 0.14], [0.13, 0.80, 0.16],
            [0.11, 0.92, 0.17], [0.08, 1.03, 0.15], [0.04, 1.09, 0.13],
          ].flatMap(([x, z, len]) =>
            [-1, 1].map((s) => limb([s * x, 1.65 - (z - 0.56) * 0.14, z], [s * x * 0.92, 1.65 - (z - 0.56) * 0.14 - len, z + 0.02], 0.024, 0.005, { tag: 'tooth' })),
          ),
          // 8 lower fangs pointing up
          ...[
            [0.14, 0.64, 0.09], [0.12, 0.76, 0.10], [0.09, 0.87, 0.11], [0.04, 0.94, 0.10],
          ].flatMap(([x, z, len]) =>
            [-1, 1].map((s) => limb([s * x, 1.41, z], [s * x * 0.95, 1.41 + len, z + 0.01], 0.019, 0.005, { tag: 'tooth' })),
          ),
        ],
        colorFn: (_p, _n, q) => (q.tag === 'tooth' ? C.boneTip : C.boneMid),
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
        colorFn: (p) => mix3(C.boneDark, C.boneLight, smooth(1.9, 3.45, p[1]) * 0.8 + noise(p[0] * 5, p[1] * 5, p[2] * 5) * 0.2),
      })

      // Part 5: Gaunt arched bony neck, spine & exposed ribs
      addPart({
        partId: 5,
        k: 0.04,
        size: 0.021,
        coverage: 3.3,
        prims: [
          ...curve(catmull([[0, 1.84, -0.14], [0, 1.66, -0.58], [0, 1.12, -0.84], [0, 0.44, -0.72]], 3), 0.13, 0.095, { rib: 0.22, freq: 22, tag: 'spine' }),
          ...[0, 1, 2, 3].flatMap((i) => {
            const y = 1.44 - i * 0.21
            const w = 0.44 - i * 0.04
            return [-1, 1].flatMap((s) =>
              curve(catmull([[0, y, -0.78], [s * w, y - 0.04, -0.52], [s * w * 0.58, y - 0.12, -0.22]], 2), 0.046, 0.020, { tag: 'rib' }),
            )
          }),
        ],
        colorFn: (p) => mix3(C.boneDark, C.boneMid, smooth(0.4, 1.8, p[1])),
      })

      // Parts 6 & 7: Gaunt skeletal arms + articulated 4-fingered splayed bony hands gripping the plinth!
      for (const [partId, s] of [[6, -1], [7, 1]]) {
        addPart({
          partId,
          k: 0.028,
          size: 0.018,
          coverage: 3.5,
          prims: [
            // Shoulder joint + slender upper arm + sharp elbow knob + forearm reaching down onto plinth
            prim(ellipsoid(0.14, 0.12, 0.14), { pos: [s * 0.52, 1.58, -0.44], tag: 'joint' }),
            ...curve(catmull([[s * 0.52, 1.58, -0.44], [s * 0.96, 1.24, -0.22], [s * 1.02, 0.72, 0.18], [s * 0.88, 0.22, 0.62]], 3), 0.105, 0.072, { rib: 0.08, freq: 18, tag: 'arm' }),
            prim(sphere(0.11), { pos: [s * 1.00, 1.12, -0.14], tag: 'joint' }),
            // Wrist & bony metacarpal palm
            prim(ellipsoid(0.19, 0.085, 0.15), { pos: [s * 0.86, 0.18, 0.68], tag: 'palm' }),
            // 4 articulated splayed fingers with knuckle bumps & curved razor claws gripping table edge!
            ...[0, 1, 2, 3].flatMap((f) => {
              const spread = (f - 1.5) * 0.145
              const fx0 = s * 0.84 + spread * 0.85
              const fx1 = s * 0.86 + spread * 1.28
              const fx2 = s * 0.88 + spread * 1.48
              const lenBoost = f === 1 || f === 2 ? 0.12 : 0
              return [
                ...curve(catmull([[fx0, 0.19, 0.74], [fx1, 0.25, 0.94 + lenBoost * 0.5], [fx2, 0.16, 1.12 + lenBoost], [fx2, 0.03, 1.20 + lenBoost]], 2), 0.042, 0.009, { rib: 0.14, freq: 24, tag: 'claw' }),
              ]
            }),
          ],
          colorFn: (p, n, q) => {
            const g = noise(p[0] * 5, p[1] * 5, p[2] * 5)
            if (q.tag === 'claw') return mix3(C.boneMid, C.boneTip, smooth(0.74, 1.22, p[2]))
            return mix3(C.boneDark, C.boneLight, clamp(0.35 + n[1] * 0.4 + g * 0.25, 0, 1))
          },
        })
      }

      // Part 8 & 9: Twin stone-iron braziers & warm flaming torches between the claws (Image 2!)
      addPart({
        partId: 8,
        k: 0.02,
        size: 0.017,
        coverage: 3.4,
        prims: [-1, 1].flatMap((s) => [
          limb([s * 0.48, 0.02, 0.92], [s * 0.48, 0.34, 0.92], 0.072, 0.048, { tag: 'post' }),
          prim(cone(0.06, 0.05, 0.115), { pos: [s * 0.48, 0.36, 0.92], tag: 'cup' }),
          prim(box(0.14, 0.08, 0.14, 0.02), { pos: [s * 1.38, 0.12, 0.72], rot: [0.1, s * 0.4, 0.15], tag: 'rock' }),
        ]),
        colorFn: (p) => mix3(C.plinthDark, C.plinthMid, noise(p[0] * 6, p[1] * 6, p[2] * 6)),
      })

      addPart({
        partId: 9,
        emissive: true,
        size: 0.013,
        coverage: 3.8,
        prims: [-1, 1].flatMap((s) =>
          curve([[s * 0.48, 0.40, 0.92], [s * 0.49, 0.50, 0.92], [s * 0.47, 0.62, 0.92]], 0.068, 0.010, { color: C.amberHot, emissive: 1 }),
        ),
        colorFn: (p) => mix3(C.amberCore, C.amberHot, smooth(0.40, 0.62, p[1])),
      })

      // Part 23: Complete skeletal hind legs, pelvis & curled bone tail anchoring boss firmly to the plinth!
      addPart({
        partId: 23,
        k: 0.03,
        size: 0.020,
        coverage: 3.4,
        prims: [
          // Pelvis anchoring bottom of spine
          prim(ellipsoid(0.32, 0.16, 0.22), { pos: [0, 0.48, -0.74], tag: 'pelvis' }),
          // Left & right crouching skeletal hind legs + 3-clawed rear feet firmly on ground
          ...[-1, 1].flatMap((s) => [
            ...curve(catmull([[s * 0.26, 0.50, -0.74], [s * 0.68, 0.72, -0.82], [s * 0.76, 0.34, -0.96], [s * 0.66, 0.08, -0.72]], 2), 0.105, 0.068, { rib: 0.08, freq: 18, tag: 'hindLeg' }),
            prim(sphere(0.10), { pos: [s * 0.68, 0.72, -0.82], tag: 'knee' }),
            ...[-1, 0, 1].map((t) =>
              limb([s * 0.66, 0.09, -0.72], [s * 0.66 + t * 0.11, 0.03, -0.44 + Math.abs(t) * 0.06], 0.036, 0.010, { tag: 'hindClaw' }),
            ),
          ]),
          // Curled segmented bone tail wrapping around the rear plinth
          ...curve(catmull([[0, 0.44, -0.86], [0.42, 0.22, -1.26], [0.96, 0.12, -1.22], [1.34, 0.14, -0.88]], 3), 0.095, 0.018, { rib: 0.18, freq: 20, tag: 'tail' }),
        ],
        colorFn: (p, n, q) => {
          if (q.tag === 'hindClaw') return C.boneTip
          return mix3(C.boneDark, C.boneMid, clamp(0.3 + n[1] * 0.5 + noise(p[0] * 4, p[1] * 4, p[2] * 4) * 0.2, 0, 1))
        },
      })

      // Part 24: Grounded rocky plinth floor & banded dark-slate stalagmite spires (Image 2 backdrop!)
      addPart({
        partId: 24,
        k: 0.05,
        size: 0.028,
        coverage: 2.8,
        prims: [
          // Rocky stepped dungeon plinth floor beneath claws & hind legs
          prim(cylinder(1.52, 0.065), { pos: [0, 0.01, 0.02], tag: 'plinth' }),
          // Jagged banded stalagmite spires framing left & right flanks (Image 2 signature!)
          prim(cone(0.72, 0.34, 0.035), { pos: [-1.52, 0.72, 0.42], rot: [0.06, 0, 0.10], tag: 'spire' }),
          prim(cone(0.95, 0.38, 0.035), { pos: [-1.34, 0.94, -0.88], rot: [-0.05, 0, 0.08], tag: 'spire' }),
          prim(cone(0.76, 0.34, 0.035), { pos: [1.52, 0.75, 0.38], rot: [0.05, 0, -0.10], tag: 'spire' }),
          prim(cone(1.02, 0.40, 0.035), { pos: [1.36, 1.00, -0.86], rot: [-0.04, 0, -0.07], tag: 'spire' }),
          prim(cone(0.62, 0.30, 0.04), { pos: [0.08, 0.60, -1.46], rot: [-0.08, 0, 0.02], tag: 'spire' }),
          // Scattered craggy rocks around the front rim
          prim(ellipsoid(0.20, 0.11, 0.16), { pos: [-1.18, 0.09, 0.96], tag: 'rock' }),
          prim(ellipsoid(0.18, 0.10, 0.15), { pos: [1.15, 0.08, 0.98], tag: 'rock' }),
          prim(ellipsoid(0.14, 0.08, 0.12), { pos: [-0.14, 0.07, 1.06], tag: 'rock' }),
        ],
        colorFn: (p, n, q) => {
          const band = 0.5 + 0.5 * Math.sin(p[1] * 14 + noise(p[0] * 3, p[1] * 3, p[2] * 3) * 2.5)
          if (q.tag === 'plinth') return mix3(C.plinthDark, C.plinthMid, clamp(0.25 + noise(p[0] * 4, 0, p[2] * 4) * 0.5, 0, 1))
          return mix3(C.plinthDark, C.boneMid, clamp(band * 0.45 + n[1] * 0.35, 0, 1))
        },
      })
    },
    bossBoneLighting,
    5001,
  ),
)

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

      // Part 12: Armored cephalothorax & curved fangs
      addPart({
        partId: 12,
        k: 0.04,
        size: 0.018,
        coverage: 3.5,
        prims: [
          prim(ellipsoid(0.35, 0.28, 0.38), { pos: [0, 0.96, 0.18], tag: 'head' }),
          ...[-1, 1].flatMap((s) => curve([[s * 0.15, 0.86, 0.44], [s * 0.19, 0.66, 0.60], [s * 0.08, 0.50, 0.52]], 0.065, 0.012, { tag: 'fang' })),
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

      // Parts 14..21: 8 tall sharply-arched segmented spider legs (Image 3 signature!)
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
      legSpecs.forEach(([s, rootZ, kneeX, kneeY, footZ], i) => {
        addPart({
          partId: 14 + i,
          k: 0.025,
          size: 0.019,
          coverage: 3.4,
          prims: [
            limb([s * 0.26, 0.96, rootZ], [kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35], 0.095, 0.068, { rib: 0.07, freq: 16, tag: 'femur' }),
            prim(sphere(0.085), { pos: [kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35], tag: 'knee' }),
            ...curve(
              catmull([
                [kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35],
                [kneeX * 1.08, kneeY * 0.56, footZ * 0.88],
                [kneeX * 0.94, 0.04, footZ],
              ], 2),
              0.066,
              0.015,
              { tag: 'tibia' },
            ),
          ],
          colorFn: (p, n) => mix3(C.obsDark, C.obsEdge, clamp(n[1] * 0.65 + smooth(0.2, 2.1, p[1]) * 0.35, 0, 1)),
        })
      })

      // Part 22: Crisp fine radial + concentric glowing ice-blue cobweb backdrop (Image 3!)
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

      // Part 25: Jagged dark-blue cavern stalagmites anchoring the cobweb & spider plinth (Image 3 backdrop!)
      addPart({
        partId: 25,
        k: 0.05,
        size: 0.028,
        coverage: 2.7,
        prims: [
          prim(cylinder(1.55, 0.065), { pos: [0, 0.01, -0.05], tag: 'plinth' }),
          prim(cone(1.28, 0.42, 0.035), { pos: [-1.62, 1.26, -1.22], rot: [0.03, 0, 0.06], tag: 'spire' }),
          prim(cone(1.34, 0.44, 0.035), { pos: [1.62, 1.32, -1.22], rot: [0.02, 0, -0.06], tag: 'spire' }),
          prim(cone(0.74, 0.30, 0.04), { pos: [-1.72, 0.72, 0.18], rot: [0.06, 0, 0.10], tag: 'spire' }),
          prim(cone(0.76, 0.30, 0.04), { pos: [1.72, 0.74, 0.16], rot: [0.05, 0, -0.09], tag: 'spire' }),
        ],
        colorFn: (p, n) => mix3(C.obsDark, C.obsEdge, clamp(n[1] * 0.55 + noise(p[0] * 3.5, p[1] * 3.5, p[2] * 3.5) * 0.35, 0, 1)),
      })
    },
    bossSpiderLighting,
    7001,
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
