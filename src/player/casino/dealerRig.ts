// Casino dealers as rigged 3D Gaussian figures. Each dealer is the project's Perusasu body (the same
// skinned Gaussian scan the player heroes walk and fight with), recoloured from a front photo by
// mapping every splat to the photo along its own bone: limbs along shoulder–elbow–wrist and
// hip–knee–ankle, the torso by height and width, the head by eyes and chin. Hair, cat ears, a skirt,
// flared sleeves and a tail are generated as extra splats on bones of their own, so they sway.
import { Euler, Matrix4, Vector3 } from 'three'
import type { GaussianModel } from '../../overlay/GaussianActor'
import type { readPlayerScan } from '../../overlay/perusasuFit'
import { shapeTorso } from '../../overlay/perusasuFit'
import { expandPlayerChest, playerBreathing } from '../../overlay/playerBreathing.js'

type Scan = Awaited<ReturnType<typeof readPlayerScan>>
type P = [number, number]

/** Joints: 0–19 are the player rig, then hair, long hair and a four-bone tail. */
export const DEALER_JOINTS = { HAIR: 20, LONG_HAIR: 21, TAIL: 22, COUNT: 26 } as const

export type DealerRigSpec = {
  /** Photo in public/cards/market/, 1024 x 1536 with a transparent background. */
  image: string
  /** Photo pixels. Pairs are [screen right, screen left], which is the rig's +x then -x side. */
  eyes: P
  chin: number
  faceHalf: number
  neck: number
  shoulders: [P, P]
  elbows: [P, P]
  wrists: [P, P]
  hands: [P, P]
  waist: number
  hips: [P, P]
  knees: [P, P]
  ankles: [P, P]
  sole: number
  hair: { box: [number, number, number, number]; long: boolean; isHair: (r: number, g: number, b: number) => boolean }
  ears?: [number, number, number, number][]
  /** Photo rows of a skirt that flares out from the hips. */
  skirt?: [number, number]
  /** Flared sleeves: photo-space fraction along elbow→wrist where the flare starts. */
  sleeves?: number
  chest?: number
  /** Tail colour sample box in the photo; the tail itself is modelled. */
  tail?: [number, number, number, number]
}

// Rest-pose landmarks of the Perusasu scan, in metres (see playerMotion.js).
const RIG = {
  eyes: 1.609, chin: 1.497, faceHalf: 0.077, faceX: 0.006, neck: 1.45,
  shoulders: [[0.161, 1.357, -0.057], [-0.161, 1.357, -0.06]],
  elbows: [[0.232, 1.151, -0.025], [-0.222, 1.148, -0.026]],
  wrists: [[0.312, 1.004, 0.02], [-0.305, 0.999, 0.013]],
  hands: [[0.345, 0.86, 0.03], [-0.338, 0.855, 0.025]],
  waist: 1.1, pelvis: 0.978,
  hips: [[0.085, 0.942, -0.031], [-0.085, 0.942, -0.031]],
  knees: [[0.098, 0.507, -0.02], [-0.098, 0.507, -0.02]],
  ankles: [[0.116, 0.085, -0.021], [-0.116, 0.085, -0.021]],
  soles: [[0.116, 0, 0.03], [-0.116, 0, 0.03]],
  headCenter: [0.006, 1.625, -0.052],
  headRadii: [0.092, 0.128, 0.112],
} as const

class Photo {
  constructor(readonly data: Uint8ClampedArray, readonly W: number, readonly H: number) {}
  alpha(x: number, y: number) {
    const ix = Math.round(x), iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= this.W || iy >= this.H) return 0
    return this.data[(iy * this.W + ix) * 4 + 3] / 255
  }
  /** Mean colour of a 2 x 2 pixel cell, as sRGB 0..1. */
  color(x: number, y: number): [number, number, number] {
    const ix = Math.min(this.W - 2, Math.max(0, Math.round(x))), iy = Math.min(this.H - 2, Math.max(0, Math.round(y)))
    let r = 0, g = 0, b = 0, n = 0
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const i = ((iy + dy) * this.W + ix + dx) * 4
      if (this.data[i + 3] < 100) continue
      // The background glow is premultiplied into edge pixels; undo it.
      const a = this.data[i + 3] / 255
      r += this.data[i] / 255 / a; g += this.data[i + 1] / 255 / a; b += this.data[i + 2] / 255 / a; n++
    }
    return n ? [Math.min(1, r / n), Math.min(1, g / n), Math.min(1, b / n)] : [0, 0, 0]
  }
  /** The colour at (x, y), or the nearest opaque pixel on the way to (ax, ay). */
  solid(x: number, y: number, ax: number, ay: number): [number, number, number] {
    for (let k = 0; k <= 40; k++) {
      const t = k / 40
      const px = x + (ax - x) * t, py = y + (ay - y) * t
      if (this.alpha(px, py) > 0.6) return this.color(px, py)
    }
    return this.color(ax, ay)
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const bell = (v: number, c: number, w: number) => Math.exp(-(((v - c) / w) ** 2))

/** Piecewise-linear map through matching knots (both ascending in `from`). */
function piecewise(from: number[], to: number[], v: number) {
  if (v <= from[0]) return to[0] + (v - from[0]) * (to[1] - to[0]) / (from[1] - from[0])
  for (let i = 1; i < from.length; i++) {
    if (v <= from[i]) return lerp(to[i - 1], to[i], (v - from[i - 1]) / (from[i] - from[i - 1]))
  }
  const n = from.length - 1
  return to[n] + (v - from[n]) * (to[n] - to[n - 1]) / (from[n] - from[n - 1])
}

/** Nearest point on a 2D chain: segment index, t along it and signed side offset. */
function onChain(chain: readonly (readonly number[])[], x: number, y: number) {
  let best = { seg: 0, t: 0, side: 0, dist: Infinity }
  for (let i = 0; i < chain.length - 1; i++) {
    const [ax, ay] = chain[i], [bx, by] = chain[i + 1]
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
    const px = ax + dx * t, py = ay + dy * t
    const dist = Math.hypot(x - px, y - py)
    if (dist < best.dist) best = { seg: i, t, side: ((x - ax) * dy - (y - ay) * dx) / Math.sqrt(len2), dist }
  }
  return best
}

/** The same chain position in the photo. Photo y grows down, so the side is flipped back. */
function chainToPhoto(rig: readonly (readonly number[])[], photo: readonly P[], at: ReturnType<typeof onChain>) {
  const [ax, ay] = rig[at.seg], [bx, by] = rig[at.seg + 1]
  const [px0, py0] = photo[at.seg], [px1, py1] = photo[at.seg + 1]
  const k = Math.hypot(px1 - px0, py1 - py0) / Math.hypot(bx - ax, by - ay)
  const dx = px1 - px0, dy = py1 - py0, len = Math.hypot(dx, dy)
  const cx = lerp(px0, px1, at.t), cy = lerp(py0, py1, at.t)
  // Rig side is measured with y up; the photo has y down, which mirrors the normal.
  return { x: cx - (dy / len) * at.side * k, y: cy + (dx / len) * at.side * k, ax: cx, ay: cy, k }
}

export function buildDealerModel(base: Scan, image: ImageData, spec: DealerRigSpec): GaussianModel & { rotations: Float32Array } {
  const photo = new Photo(image.data, image.width, image.height)
  const cx = (spec.hips[0][0] + spec.hips[1][0]) / 2
  const headScaleY = (spec.chin - spec.eyes[1]) / (RIG.eyes - RIG.chin)
  const headScaleX = spec.faceHalf / RIG.faceHalf
  const headToPhoto = (x: number, y: number): P => [spec.eyes[0] + (x - RIG.faceX) * headScaleX, spec.eyes[1] + (RIG.eyes - y) * headScaleY]
  const photoToHead = (px: number, py: number): P => [RIG.faceX + (px - spec.eyes[0]) / headScaleX, RIG.eyes - (py - spec.eyes[1]) / headScaleY]
  const shoulderY = (spec.shoulders[0][1] + spec.shoulders[1][1]) / 2
  const hipY = (spec.hips[0][1] + spec.hips[1][1]) / 2
  const kneeY = (spec.knees[0][1] + spec.knees[1][1]) / 2
  // Torso height knots, rig metres ↔ photo rows.
  const rigKnots = [RIG.knees[0][1], RIG.hips[0][1], RIG.waist, RIG.shoulders[0][1], RIG.neck, RIG.chin]
  const photoKnots = [kneeY, hipY, spec.waist, shoulderY, spec.neck, spec.chin]
  const torsoRow = (y: number) => piecewise(rigKnots, photoKnots, y)
  const rowToRig = (py: number) => piecewise([...photoKnots].reverse(), [...rigKnots].reverse(), py)
  const localScale = (y: number) => Math.abs(torsoRow(y + 0.01) - torsoRow(y - 0.01)) / 0.02

  // Rig torso half width and centre depth per centimetre of height.
  const bins = 200
  const rigHalf = new Float32Array(bins), zMin = new Float32Array(bins).fill(9), zMax = new Float32Array(bins).fill(-9)
  const count = base.skin.length
  for (let i = 0; i < count; i++) {
    const j = Math.floor(base.skin[i])
    if (j >= 4 || base.tags[i] & 1) continue
    const p = i * 10, b = Math.max(0, Math.min(bins - 1, Math.round(base.points[p + 1] * 100)))
    rigHalf[b] = Math.max(rigHalf[b], Math.abs(base.points[p]))
    zMin[b] = Math.min(zMin[b], base.points[p + 2]); zMax[b] = Math.max(zMax[b], base.points[p + 2])
  }
  const bin = (y: number) => Math.max(0, Math.min(bins - 1, Math.round(y * 100)))
  const torsoZ = (y: number) => { const b = bin(y); return zMin[b] < 9 ? (zMin[b] + zMax[b]) / 2 : -0.03 }
  const torsoBack = (y: number) => { const b = bin(y); return zMin[b] < 9 ? zMin[b] : -0.1 }
  // Photo torso half width per row: the opaque run through the centre, capped so arms don't count.
  const photoHalf = (py: number, rigY: number) => {
    let l = cx, r = cx
    while (l > 0 && photo.alpha(l - 1, py) > 0.5) l--
    while (r < photo.W - 1 && photo.alpha(r + 1, py) > 0.5) r++
    const expected = Math.max(0.02, rigHalf[bin(rigY)]) * localScale(rigY)
    return Math.max(expected * 0.85, Math.min(expected * 1.12, (r - l) / 2))
  }

  const armChains = [0, 1].map(s => [RIG.shoulders[s], RIG.elbows[s], RIG.wrists[s], RIG.hands[s]])
  const armPhoto = [0, 1].map(s => [spec.shoulders[s], spec.elbows[s], spec.wrists[s], spec.hands[s]])
  const legChains = [0, 1].map(s => [RIG.hips[s], RIG.knees[s], RIG.ankles[s], RIG.soles[s]])
  const legPhoto = [0, 1].map(s => [spec.hips[s], spec.knees[s], spec.ankles[s], [spec.ankles[s][0], spec.sole] as P])

  // Average hair colour for the back of the head.
  const [hx0, hy0, hx1, hy1] = spec.hair.box
  let hr = 0, hg = 0, hb = 0, hn = 0
  for (let y = hy0; y < hy1; y += 3) for (let x = hx0; x < hx1; x += 3) {
    if (photo.alpha(x, y) < 0.8) continue
    const [r, g, b] = photo.color(x, y)
    if (!spec.hair.isHair(r, g, b)) continue
    hr += r; hg += g; hb += b; hn++
  }
  const hairColor: [number, number, number] = hn ? [hr / hn, hg / hn, hb / hn] : [0.08, 0.07, 0.08]

  const points: number[] = [], rotations: number[] = [], skin: number[] = []
  const push = (x: number, y: number, z: number, s: [number, number, number], c: [number, number, number], joint: number, q: number[] = [0, 0, 0, 1], a = 1) => {
    points.push(x, y, z, s[0], s[1], s[2], c[0], c[1], c[2], a)
    rotations.push(q[0], q[1], q[2], q[3])
    skin.push(joint)
  }

  // The front of the body as seen in the photo: for each photo pixel, the rest-pose point on the
  // body's front surface under it and its bone. Step 7 lays the photo itself over this surface.
  const W = photo.W, H = photo.H
  const front = { x: new Float32Array(W * H), y: new Float32Array(W * H), z: new Float32Array(W * H).fill(-9), skin: new Float32Array(W * H) }
  const record = (px: number, py: number, kx: number, ky: number, x: number, y: number, z: number, joint: number, radius: number) => {
    const r = Math.max(1.5, Math.min(7, radius * Math.max(kx, ky) * 2.4))
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy > r * r) continue
      const qx = Math.round(px + dx), qy = Math.round(py + dy)
      if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue
      const i = qy * W + qx
      if (z <= front.z[i]) continue
      front.z[i] = z
      front.x[i] = x + (qx - px) / kx
      front.y[i] = y - (qy - py) / ky
      front.skin[i] = joint
    }
  }

  // 1. The body and face, recoloured from the photo. The scan's own hair is left out.
  const work = new Float32Array(10)
  for (let i = 0; i < count; i++) {
    const tag = base.tags[i]
    if (tag === 3) continue
    work.set(base.points.subarray(i * 10, i * 10 + 10))
    const j = Math.floor(base.skin[i])
    const head = Boolean(tag & 1)
    if (!head && j < 4 && spec.chest) shapeTorso(work, 0, { chest: spec.chest, waist: 0, hips: 0 }, false)
    const [x, y, z] = work
    let color: [number, number, number]
    const radius = work[3]
    if (head) {
      const [px, py] = headToPhoto(x, y)
      const facing = z > -0.045 && Math.abs(x - RIG.faceX) < 0.09
      color = facing && photo.alpha(px, py) > 0.5 ? photo.color(px, py) : hairColor
      if (facing && y > RIG.chin + 0.01) color = photo.solid(px, py, spec.eyes[0], spec.eyes[1])
      if (facing && z > -0.02) record(px, py, headScaleX, headScaleY, x, y, z, base.skin[i], radius)
    } else if (j >= 4 && j < 12) {
      const side = j < 8 ? 0 : 1
      const at = onChain(armChains[side], x, y)
      const m = chainToPhoto(armChains[side], armPhoto[side], at)
      color = photo.solid(m.x, m.y, m.ax, m.ay)
      const chain = armChains[side]
      if (z > lerp(chain[at.seg][2], chain[at.seg + 1][2], at.t)) record(m.x, m.y, m.k, m.k, x, y, z, base.skin[i], radius)
    } else if (j >= 12) {
      const side = j < 16 ? 0 : 1
      const at = onChain(legChains[side], x, y)
      const m = chainToPhoto(legChains[side], legPhoto[side], at)
      color = photo.solid(m.x, m.y, m.ax, m.ay)
      const chain = legChains[side]
      if (z > lerp(chain[at.seg][2], chain[at.seg + 1][2], at.t)) record(m.x, m.y, m.k, m.k, x, y, z, base.skin[i], radius)
    } else {
      const py = torsoRow(y)
      const half = photoHalf(py, y)
      const scale = half / Math.max(0.02, rigHalf[bin(y)])
      // The back of the torso takes the colour from the sides of the photo, not the cleavage.
      const facing = z > torsoZ(y)
      const px = facing ? cx + x * scale : cx + Math.sign(x || 1) * Math.max(Math.abs(x) * scale, half * 0.82)
      color = photo.solid(px, py, cx, py)
      if (facing) record(px, py, scale, localScale(y), x, y, z, base.skin[i], radius)
    }
    work[6] = color[0]; work[7] = color[1]; work[8] = color[2]
    points.push(...work)
    rotations.push(...base.rotations.subarray(i * 4, i * 4 + 4))
    skin.push(base.skin[i])
  }

  // 2. Hair: a shell around the skull from the photo, the back of the head, and long hair behind.
  const [ecx, ecy, ecz] = RIG.headCenter
  const [erx, ery, erz] = RIG.headRadii
  const hairSize: [number, number, number] = [0.0042, 0.0042, 0.0042]
  const longRows = new Map<number, { min: number; max: number; color: [number, number, number] }>()
  for (let py = Math.max(0, hy0 - 10); py < hy1; py += 2) {
    for (let px = hx0 - 10; px < hx1 + 10; px += 2) {
      if (photo.alpha(px, py) < 0.6) continue
      const c = photo.color(px, py)
      const isHair = spec.hair.isHair(c[0], c[1], c[2])
      const headZone = py < spec.chin + 8
      const [x, y] = headZone ? photoToHead(px, py) : [(px - cx) / localScale(rowToRig(py)), rowToRig(py)]
      const thick = 0.03
      const q = ((x - ecx) / (erx + thick)) ** 2 + ((y - ecy) / (ery + thick)) ** 2
      if (q < 1) {
        const depth = (erz + thick) * Math.sqrt(1 - q)
        const zf = ecz + depth, zb = ecz - depth
        // Never put hair in front of the face below the brows; it belongs beside the cheeks.
        const overFace = Math.abs(x - RIG.faceX) < RIG.faceHalf * 0.98 && y < RIG.eyes + 0.035 && y > RIG.chin - 0.01
        if (isHair && !overFace) {
          push(x, y, zf, hairSize, c, DEALER_JOINTS.HAIR)
          // Close the rim between the front and back of the hair cap.
          if (q > 0.55) for (let z = zb + 0.008; z < zf; z += 0.008) push(x, y, z, hairSize, c, DEALER_JOINTS.HAIR)
        }
        push(x, y, zb, hairSize, isHair ? c : hairColor, DEALER_JOINTS.HAIR)
        continue
      }
      if (!isHair) continue
      // Keep long hair within reach of the shoulders; the photo's spread is partly the pose.
      if (y < RIG.chin && Math.abs(x) > rigHalf[bin(Math.max(y, 1.2))] + 0.14) continue
      // Outside the skull: side locks and long hair hang as a thick sheet behind the face and body.
      const back = y > RIG.chin ? ecz - erz * 0.7 : torsoBack(y) - 0.03
      const front = y > RIG.chin ? ecz + erz * 0.1 : torsoBack(y) + 0.05
      const joint = y > RIG.chin - 0.02 ? DEALER_JOINTS.HAIR : DEALER_JOINTS.LONG_HAIR
      const bodyHalf = rigHalf[bin(y)] + (y < RIG.shoulders[0][1] ? 0.05 : 0.02)
      if (y < RIG.chin && Math.abs(x) < bodyHalf) {
        // Over the body in the photo: the hair hangs down the back.
        push(x, y, back, hairSize, c, joint)
      } else {
        for (let z = back; z <= front; z += 0.009) push(x, y, z, hairSize, c, joint)
      }
      if (spec.hair.long && y < RIG.chin) {
        const row = longRows.get(py) ?? { min: x, max: x, color: c }
        row.min = Math.min(row.min, x); row.max = Math.max(row.max, x)
        longRows.set(py, row)
      }
    }
  }
  // Long hair seen from behind: fill each row across, just behind the back.
  for (const [py, row] of longRows) {
    const y = rowToRig(py)
    const reach = rigHalf[bin(Math.max(y, 1.15))] + 0.06
    for (let x = Math.max(row.min, -reach); x <= Math.min(row.max, reach); x += 0.006) {
      push(x, y, torsoBack(y) - 0.025 - 0.01 * bell(x, 0, 0.12), hairSize, row.color, DEALER_JOINTS.LONG_HAIR)
    }
  }

  // 3. Cat ears on a headband: thin plates on top of the head.
  for (const [x0, y0, x1, y1] of spec.ears ?? []) {
    for (let py = y0; py < y1; py += 1.5) for (let px = x0; px < x1; px += 1.5) {
      if (photo.alpha(px, py) < 0.6) continue
      const c = photo.color(px, py)
      if (spec.hair.isHair(c[0], c[1], c[2])) continue
      const [x, y] = photoToHead(px, py)
      for (const dz of [-0.006, 0, 0.006]) push(x, y, ecz + 0.012 + dz, [0.0035, 0.0035, 0.0035], c, DEALER_JOINTS.HAIR)
    }
  }

  // 4. A skirt that flares out from the hips, with the photo's colours front and back.
  if (spec.skirt) {
    const [top, hem] = spec.skirt
    for (let py = top; py < hem; py += 2) {
      const y = rowToRig(py)
      const scale = localScale(y)
      let l = cx, r = cx
      while (l > 0 && photo.alpha(l - 1, py) > 0.5) l--
      while (r < photo.W - 1 && photo.alpha(r + 1, py) > 0.5) r++
      const a = Math.max(rigHalf[bin(y)] + 0.01, (r - l) / 2 / scale), b = a * 0.8 + 0.01
      const zc = torsoZ(Math.max(y, 0.95)) - 0.005
      const steps = Math.ceil((Math.PI * 2 * a) / 0.0055)
      for (let k = 0; k < steps; k++) {
        const th = (k / steps) * Math.PI * 2
        const x = a * Math.cos(th), z = zc + b * Math.sin(th)
        const px = Math.max(l, Math.min(r, cx + x * scale))
        const c = photo.solid(px, py, cx, py)
        push(x, y, z, [0.0045, 0.0045, 0.0045], z < zc ? [c[0] * 0.85, c[1] * 0.85, c[2] * 0.85] : c, 1)
      }
    }
  }

  // 5. Flared sleeves around the forearms, as wide as the photo shows them.
  if (spec.sleeves !== undefined) {
    const axis = new Vector3(), ortho = new Vector3(), other = new Vector3(), point = new Vector3()
    for (const side of [0, 1]) {
      const [ex, ey, ez] = RIG.elbows[side], [wx, wy, wz] = RIG.wrists[side]
      const [pex, pey] = spec.elbows[side], [pwx, pwy] = spec.wrists[side]
      axis.set(wx - ex, wy - ey, wz - ez)
      const len = axis.length()
      axis.normalize()
      ortho.set(0, 0, 1).cross(axis).normalize()
      other.copy(axis).cross(ortho).normalize()
      const k = Math.hypot(pwx - pex, pwy - pey) / len
      const nx = -(pwy - pey), ny = pwx - pex, nl = Math.hypot(nx, ny)
      for (let t = spec.sleeves; t <= 1.02; t += 0.012) {
        const ax = lerp(pex, pwx, t), ay = lerp(pey, pwy, t)
        // Measure the sleeve's width across the arm in the photo.
        let w0 = 0, w1 = 0
        while (w0 < 120 && photo.alpha(ax + nx / nl * (w0 + 1), ay + ny / nl * (w0 + 1)) > 0.5) w0++
        while (w1 < 120 && photo.alpha(ax - nx / nl * (w1 + 1), ay - ny / nl * (w1 + 1)) > 0.5) w1++
        const radius = Math.max(0.03, (w0 + w1) / 2 / k)
        const steps = Math.ceil((Math.PI * 2 * radius) / 0.006)
        for (let s = 0; s < steps; s++) {
          const th = (s / steps) * Math.PI * 2
          point.set(lerp(ex, wx, t), lerp(ey, wy, t), lerp(ez, wz, t))
            .addScaledVector(ortho, Math.cos(th) * radius).addScaledVector(other, Math.sin(th) * radius * 0.85)
          const across = Math.cos(th) * (Math.cos(th) > 0 ? w0 : w1)
          const c = photo.solid(ax + nx / nl * across, ay + ny / nl * across, ax, ay)
          push(point.x, point.y, point.z, [0.0045, 0.0045, 0.0045], c, (side ? 8 : 4) + 2 + 0.9 * smooth(0.6, 1, t))
        }
      }
    }
  }

  // 6. A furry tail from the back of the hips, on four bones.
  if (spec.tail) {
    const [x0, y0, x1, y1] = spec.tail
    let tr = 0, tg = 0, tb = 0, tn = 0
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      if (photo.alpha(x, y) < 0.8) continue
      const [r, g, b] = photo.color(x, y)
      tr += r; tg += g; tb += b; tn++
    }
    const fur: [number, number, number] = tn ? [tr / tn, tg / tn, tb / tn] : [0.3, 0.3, 0.32]
    let seed = 7
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const path = TAIL_PATH
    for (let t = 0; t <= 1; t += 0.004) {
      const f = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i
      const a = path[i], b = path[i + 1]
      const centre = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]
      const radius = lerp(0.032, 0.022, t) * (t > 0.93 ? smooth(1.02, 0.93, t) + 0.25 : 1)
      for (let k = 0; k < 18; k++) {
        const th = (k / 18) * Math.PI * 2 + rand() * 0.3
        const rr = radius * (0.75 + 0.3 * rand())
        const shade = 0.75 + 0.35 * rand()
        push(centre[0] + Math.cos(th) * rr, centre[1] + Math.sin(th) * rr * 0.6, centre[2] + Math.sin(th) * rr,
          [0.006, 0.006, 0.006], [fur[0] * shade, fur[1] * shade, fur[2] * shade], DEALER_JOINTS.TAIL + Math.min(2.999, f * 3 / (path.length - 1)))
      }
    }
  }

  // 7. The photo itself as a dense skin over the body's front: one small, flat splat per photo pixel
  //    (every pixel on the face, every 1.5 pixels elsewhere), just in front of the coloured body, so
  //    from the front she looks like the photo and the scan splats only show from the sides and back.
  //    Holes in the front map (between body splats) are filled from their neighbours first.
  for (let pass = 0; pass < 4; pass++) {
    const fill: number[] = []
    for (let py = 1; py < H - 1; py++) for (let px = 1; px < W - 1; px++) {
      const i = py * W + px
      if (front.z[i] > -9 || photo.alpha(px, py) < 0.5) continue
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = i + dy * W + dx
        if (front.z[n] > -9) { fill.push(i, n, dx, dy); break }
      }
    }
    for (let f = 0; f < fill.length; f += 4) {
      const [i, n, dx, dy] = [fill[f], fill[f + 1], fill[f + 2], fill[f + 3]]
      front.z[i] = front.z[n]; front.skin[i] = front.skin[n]
      front.x[i] = front.x[n] - dx * 0.0016; front.y[i] = front.y[n] + dy * 0.0016
    }
  }
  const [fx0, fy0] = [spec.eyes[0] - spec.faceHalf * 1.3, spec.eyes[1] - spec.faceHalf * 1.1]
  const [fx1, fy1] = [spec.eyes[0] + spec.faceHalf * 1.3, spec.chin + spec.faceHalf * 0.3]
  const skinSplat = (px: number, py: number, step: number) => {
    const i = Math.round(py) * W + Math.round(px)
    if (front.z[i] <= -9 || photo.alpha(px, py) < 0.5) return
    // Neighbouring map pixels give the local metres per pixel, so the splat just covers its cell.
    const nx = Math.min(W - 1, Math.round(px) + 1), ny = Math.min(H - 1, Math.round(py) + 1)
    const sx = front.z[i + (nx - Math.round(px))] > -9 ? Math.abs(front.x[i + (nx - Math.round(px))] - front.x[i]) : 0.0016
    const sy = front.z[i + (ny - Math.round(py)) * W] > -9 ? Math.abs(front.y[i + (ny - Math.round(py)) * W] - front.y[i]) : 0.0016
    const cell = Math.max(0.0008, Math.min(0.004, Math.max(sx, sy))) * step
    push(front.x[i], front.y[i], front.z[i] + 0.004, [cell * 0.62, cell * 0.62, cell * 0.2], photo.color(px, py), front.skin[i])
  }
  for (let py = 0; py < H; py += 1.5) for (let px = 0; px < W; px += 1.5) {
    if (px >= fx0 && px <= fx1 && py >= fy0 && py <= fy1) continue
    skinSplat(px, py, 1.5)
  }
  for (let py = Math.max(0, fy0); py < Math.min(H, fy1); py++) for (let px = Math.max(0, fx0); px < Math.min(W, fx1); px++) skinSplat(px, py, 1)

  return {
    points: Float32Array.from(points), rotations: Float32Array.from(rotations), skin: Float32Array.from(skin),
    jointCount: DEALER_JOINTS.COUNT,
  }
}

/** The tail's rest path in metres: out of the lower back, down and around to the dealer's right side, then up. */
const TAIL_PATH: [number, number, number][] = [
  [0, 0.9, -0.11], [-0.06, 0.8, -0.2], [-0.18, 0.78, -0.27], [-0.29, 0.9, -0.27], [-0.32, 1.06, -0.22], [-0.27, 1.15, -0.18],
]
const TAIL_PIVOTS = [0, 1.5, 3, 4.2].map(f => {
  const i = Math.min(TAIL_PATH.length - 2, Math.floor(f)), u = f - i
  return TAIL_PATH[i].map((v, k) => lerp(v, TAIL_PATH[i + 1][k], u)) as [number, number, number]
})

const shoulders = RIG.shoulders, elbows = RIG.elbows, wrists = RIG.wrists, hips = RIG.hips, knees = RIG.knees, ankles = RIG.ankles
const pelvis: [number, number, number] = [0, 0.978, -0.026]
const waist: [number, number, number] = [0, 1.1, -0.032]
const crown: [number, number, number] = [0.006, 1.7, -0.06]
const nape: [number, number, number] = [0, 1.5, -0.1]

export type DealerMove = { wave: number; spin: number; walk: number }

/** Pose sampler for the rigged dealer: idle breathing and sway, waving, spinning the wheel, hair and tail. */
export function makeDealerPose() {
  const bones = Array.from({ length: DEALER_JOINTS.COUNT }, () => new Matrix4())
  const euler = new Euler(0, 0, 0, 'YXZ')
  const pivot = new Vector3(), shift = new Vector3()
  const rad = Math.PI / 180
  function rotate(index: number, parent: number, at: readonly number[], x = 0, y = 0, z = 0) {
    const matrix = bones[index].makeRotationFromEuler(euler.set(x * rad, y * rad, z * rad))
    pivot.fromArray(at as number[])
    shift.copy(pivot).sub(pivot.applyMatrix4(matrix))
    matrix.setPosition(shift).premultiply(bones[parent])
  }
  return (time: number, move: DealerMove, target: Float32Array) => {
    const breathing = playerBreathing(time)
    const sway = Math.sin(time * 0.55)
    bones[0].identity()
    rotate(1, 0, pelvis, 0, 3 * sway, 1.2 * Math.sin(time * 0.9))
    rotate(2, 1, waist, breathing.pitch + 4 * move.spin, -2 * sway - 10 * move.spin, breathing.sway)
    bones[2].elements[13] += breathing.lift
    // Head: a small tilt toward the player, and a nod while waving.
    rotate(3, 2, [0, 1.47, -0.04], 3 * Math.sin(time * 0.7 + 0.8) + 5 * move.wave * Math.sin(time * 4), 4 * Math.sin(time * 0.4), 4 * Math.sin(time * 0.7) - 6 * move.wave)
    for (let side = 0; side < 2; side++) {
      const arm = 4 + 4 * side, leg = 12 + 4 * side, sign = side ? -1 : 1
      bones[arm].copy(bones[2])
      const float = Math.sin(time * 1.1 + side * 1.7)
      // Waving: the dealer's right hand (rig -x side) comes up beside the head and waves at the wrist.
      const wave = side === 1 ? move.wave : 0
      // Spinning: the left hand reaches toward the wheel and flicks it.
      const spin = side === 0 ? move.spin : 0
      const flick = Math.sin(Math.min(1, move.spin) * Math.PI)
      rotate(arm + 1, arm, shoulders[side],
        -2 - 3 * float - 70 * spin - 8 * wave,
        -20 * spin,
        sign * (-14 + breathing.shoulder - 2 * float) + sign * -130 * wave + sign * -25 * spin)
      rotate(arm + 2, arm + 1, elbows[side], -8 - 4 * float - 95 * wave - 20 * spin + 15 * flick * spin)
      rotate(arm + 3, arm + 2, wrists[side], 0, 25 * wave * Math.sin(time * 9), sign * (8 * float * 0.5 + 25 * wave * Math.sin(time * 9)))
      bones[leg].copy(bones[1])
      const step = move.walk * Math.sin(time * 6 + side * Math.PI)
      rotate(leg + 1, leg, hips[side], -20 * step, 0, 0)
      rotate(leg + 2, leg + 1, knees[side], 30 * Math.max(0, step))
      rotate(leg + 3, leg + 2, ankles[side], -10 * step)
    }
    expandPlayerChest(bones[2], breathing)
    // Hair sways a little behind the head's motion; long hair swings from the nape.
    rotate(DEALER_JOINTS.HAIR, 3, crown, 1.5 * Math.sin(time * 1.3 + 0.4), 1.2 * Math.sin(time * 0.9), 2.2 * Math.sin(time * 1.1) + 4 * move.wave * Math.sin(time * 4 - 0.6))
    rotate(DEALER_JOINTS.LONG_HAIR, 2, nape, 3 * Math.sin(time * 1.05 + 1), 0, 3.5 * Math.sin(time * 0.8 + 0.3) - 5 * move.spin)
    // Tail: each bone follows the last with a delay, a lazy cat swish.
    let parent = 1
    for (let k = 0; k < 4; k++) {
      const phase = time * 1.6 - k * 0.7
      rotate(DEALER_JOINTS.TAIL + k, parent, TAIL_PIVOTS[k], 8 * Math.sin(phase * 0.8), 14 * Math.sin(phase) * (0.6 + 0.2 * k), 6 * Math.cos(phase))
      parent = DEALER_JOINTS.TAIL + k
    }
    for (let i = 0; i < bones.length; i++) target.set(bones[i].elements, 16 * i)
  }
}
