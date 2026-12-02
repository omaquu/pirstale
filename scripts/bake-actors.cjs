// Bake SyntaxSplat-inspired, multi-part Ink Studio sculpts into a 16-byte/splat compact buffer.
const fs = require('node:fs')
const path = require('node:path')
const { makeBuilder, makeSculpt, KIT } = require('@shapeshift-labs/ink-studio').load()

const palette = [
  // 0..6: Bone & frost-slate ramp (Image 2 Boss)
  0x080a12, 0x141f2f, 0x294059, 0x4f7391, 0x89b0c9, 0xc4e0ee, 0xe8f6fc,
  // 7..10: Ember / brazier / eye glow
  0x7a290e, 0xd65a18, 0xff9c38, 0xffe28a,
  // 11..17: Obsidian & magenta-crimson ramp (Image 3 Spider Boss)
  0x08070f, 0x171326, 0x2d2642, 0x52476b, 0xb81d52, 0xff4788, 0xff9ec2,
  // 18..25: Hero cloth, lilac hair, steel, skin
  0x18132c, 0x2e224b, 0x583f82, 0x8a64b8, 0xd6a6fa, 0x7b8ea8, 0xccd9e6, 0xebc5b8,
  // 26..31: Gold trim, cyan rune/visor/web
  0x804728, 0xc98249, 0xf2c179, 0x215c69, 0x4fd1c5, 0xb5fff4,
]

const mats = {
  // Bone Boss
  boneDark: [1, 2, 3, 4],
  bone: [2, 3, 4, 5, 6],
  boneBright: [4, 5, 6],
  iron: [0, 1, 2, 3],
  ember: [7, 8, 9, 10],
  // Spider Boss
  obsidian: [11, 12, 13, 14],
  crimson: [14, 15, 16, 17],
  web: [3, 4, 5, 31],
  // Hero & gear
  cloth: [18, 19, 20, 21],
  hair: [19, 20, 21, 22],
  steel: [1, 2, 23, 24],
  lilac: [20, 21, 22],
  gold: [26, 27, 28],
  rune: [29, 30, 31],
  fire: [8, 9, 10],
  skin: [25, 28],
  white: [5, 24, 31],
}

const chunks = []
const manifest = {}

function packSplats(world, partId, emissive) {
  const data = Buffer.alloc(world.count * 16)
  for (let i = 0; i < world.count; i++) {
    const o = i * 16
    const j = i * 16
    for (let k = 0; k < 3; k++) {
      const q = Math.max(-32767, Math.min(32767, Math.round(world.data[o + k] * 4096)))
      data.writeInt16LE(q, j + 2 * k)
    }
    const rgb = world.data[o + 7]
    data[j + 6] = rgb & 255
    data[j + 7] = (rgb >> 8) & 255
    data[j + 8] = rgb >> 16
    data[j + 9] = partId & 255
    const radius = Math.sqrt(Math.max(world.data[o + 4], world.data[o + 8], world.data[o + 10]))
    data.writeUInt16LE(Math.min(65535, Math.round(radius * 16384)), j + 10)
    data[j + 12] = emissive ? 255 : 0
  }
  return data
}

function sculpt(name, buildParts) {
  const actorChunks = []
  let totalCount = 0
  const seedBase = 891 + Object.keys(manifest).length * 37
  let groupIndex = 0

  function group(partId, draw, { res = 0.042, emissive = false } = {}) {
    const B = makeBuilder(seedBase + groupIndex++, palette)
    const S = KIT.sculpt(makeSculpt(B))
    const mat = (m) => (emissive ? { r: mats[m], em: true } : { r: mats[m] })
    const ball = (p, r, m, opts = {}) => S.ball(p, r, mat(m), { res, ...opts })
    const box = (p, s, m, opts = {}) => S.box(p, s, mat(m), { res, ...opts })
    const tube = (pts, a, b, m, opts = {}) => S.tube(pts, a, b, mat(m), { res, ...opts })
    const torus = (p, R, r, m, opts = {}) => S.torus(p, R, r, mat(m), { res, ...opts })
    draw({ ball, box, tube, torus, S })
    S.bake()
    const w = B.finish({ detail: 22 })
    if (w.count > 0) {
      actorChunks.push(packSplats(w, partId, emissive))
      totalCount += w.count
    }
  }

  buildParts(group)
  const combined = Buffer.concat(actorChunks)
  manifest[name] = [chunks.reduce((n, b) => n + b.length, 0), totalCount]
  chunks.push(combined)
}

// ---------------------------------------------------------------------------
// 1. Hero (slim dark-fantasy silhouette, non-blobby)
// ---------------------------------------------------------------------------
sculpt('hero', (group) => {
  group(30, ({ box, tube }) => {
    // Flared cloak/skirt + slender upper torso
    tube([[0, 0.42, 0], [0, 0.72, 0], [0, 1.06, 0]], 0.25, 0.14, 'cloth')
    box([0, 1.18, 0], [0.16, 0.21, 0.10], 'cloth')
    // Sash / trim
    tube([[-0.15, 0.94, 0.06], [0, 0.91, 0.11], [0.15, 0.94, 0.06]], 0.032, 0.032, 'gold')
  }, { res: 0.036 })

  group(31, ({ tube, ball }) => {
    for (const s of [-1, 1]) {
      // Slim legs + sharp boots
      tube([[s * 0.10, 0.76, 0], [s * 0.11, 0.40, 0.01], [s * 0.12, 0.08, 0.02]], 0.068, 0.048, 'iron')
      ball([s * 0.12, 0.055, 0.06], [0.068, 0.055, 0.12], 'steel')
      // Slim arms + gloved hands
      tube([[s * 0.20, 1.32, 0], [s * 0.29, 1.08, 0.04], [s * 0.37, 1.08, 0.17]], 0.055, 0.040, 'cloth')
      ball([s * 0.38, 1.08, 0.18], 0.052, 'skin')
    }
  }, { res: 0.034 })

  group(32, ({ ball }) => {
    ball([0, 1.56, 0.02], [0.155, 0.19, 0.145], 'skin')
  }, { res: 0.034 })

  group(33, ({ ball, tube }) => {
    // Angular bob + long flowing twin-tail hair
    ball([0, 1.63, -0.02], [0.185, 0.175, 0.17], 'hair')
    for (const s of [-1, 1]) {
      tube([[s * 0.12, 1.69, -0.04], [s * 0.17, 1.44, -0.14], [s * 0.11, 1.06, -0.19]], 0.082, 0.022, 'hair')
      tube([[s * 0.14, 1.56, -0.08], [s * 0.19, 1.42, -0.12]], 0.038, 0.014, 'gold')
    }
  }, { res: 0.033 })
})

// ---------------------------------------------------------------------------
// 2. Modular Hero Equipment
// ---------------------------------------------------------------------------
for (const type of ['cat', 'fox', 'horns']) {
  sculpt(type, (group) => {
    group(40, ({ tube }) => {
      for (const s of [-1, 1]) {
        if (type === 'horns') {
          tube([[s * 0.10, 0, 0], [s * 0.23, 0.14, -0.03], [s * 0.30, 0.32, -0.08], [s * 0.22, 0.44, -0.11]], 0.068, 0.008, 'steel')
        } else {
          tube([[s * 0.11, -0.01, 0], [s * 0.19, 0.13, 0.01], [s * 0.23, type === 'fox' ? 0.31 : 0.23, -0.02]], 0.075, 0.008, type === 'fox' ? 'gold' : 'hair')
          tube([[s * 0.14, 0.03, 0.03], [s * 0.19, 0.16, 0.02]], 0.032, 0.008, 'lilac')
        }
      }
    }, { res: 0.024 })
  })
}

for (const type of ['bat', 'angel']) {
  sculpt(type, (group) => {
    group(41, ({ tube }) => {
      for (const s of [-1, 1]) {
        const ridge = [[s * 0.07, 0.04, 0], [s * 0.36, 0.24, -0.08], [s * 0.64, 0.48, -0.15], [s * 0.96, 0.46, -0.12]]
        tube(ridge, 0.052, 0.012, type === 'angel' ? 'gold' : 'obsidian')
        for (let i = 0; i < 7; i++) {
          const n = i / 6
          const x = 0.25 + n * 0.64
          const y = 0.18 + 0.28 * Math.sin(n * 1.7)
          const len = (0.24 + 0.30 * Math.sin(n * 2.5)) * (type === 'bat' ? 0.88 : 1.05)
          tube(
            [[s * x, y, -0.09], [s * (x + 0.06), y - len * 0.55, -0.14], [s * (x + 0.13), y - len, -0.18]],
            type === 'bat' ? 0.056 : 0.048,
            0.008,
            type === 'bat' ? (i % 2 ? 'hair' : 'obsidian') : (i % 2 ? 'white' : 'steel'),
          )
        }
      }
    }, { res: 0.028 })
  })
}

for (const type of ['blade', 'wand', 'bow', 'relic']) {
  sculpt(type, (group) => {
    group(42, ({ tube, ball }) => {
      if (type === 'bow') {
        tube([[0, -0.52, 0], [0.19, -0.26, 0], [0.26, 0.04, 0], [0.19, 0.35, 0], [0, 0.58, 0]], 0.036, 0.022, 'gold')
        tube([[0, -0.52, 0], [0, 0.58, 0]], 0.011, 0.011, 'white')
      } else {
        tube([[0, -0.30, 0], [0, 0.58, 0]], 0.028, 0.030, 'gold')
        if (type === 'blade') {
          tube([[0, 0.54, 0], [0.24, 0.64, 0], [0.42, 0.50, 0], [0.50, 0.26, 0]], 0.065, 0.008, 'steel')
        } else {
          for (const s of [-1, 1]) tube([[0, 0.48, 0], [s * 0.13, 0.62, 0], [s * 0.11, 0.78, 0]], 0.026, 0.010, 'gold')
          if (type === 'relic') ball([0, 0.66, 0], 0.06, 'gold')
        }
      }
    }, { res: 0.022 })
    if (type === 'wand' || type === 'relic') {
      group(43, ({ ball }) => {
        ball([0, 0.66, 0], [0.085, 0.13, 0.08], type === 'relic' ? 'ember' : 'rune')
      }, { res: 0.020, emissive: true })
    }
  })
}

for (const type of ['hoodie', 'armor']) {
  sculpt(type, (group) => {
    group(44, ({ box, tube }) => {
      box([0, 0.02, 0], [0.20, 0.22, 0.13], type === 'armor' ? 'steel' : 'cloth')
      for (const s of [-1, 1]) {
        tube([[s * 0.14, 0.17, 0], [s * 0.25, 0.20, 0], [s * 0.29, 0.09, 0]], 0.085, 0.045, type === 'armor' ? 'gold' : 'lilac')
      }
    }, { res: 0.030 })
  })
}

sculpt('tail', (group) => {
  group(45, ({ tube }) => {
    tube([[0, 0, 0], [0.18, -0.08, -0.24], [0.34, -0.04, -0.36], [0.50, 0.16, -0.35], [0.46, 0.30, -0.35]], 0.095, 0.022, 'gold')
  }, { res: 0.028 })
})

sculpt('glasses', (group) => {
  group(46, ({ tube }) => {
    tube([[-0.18, 0, 0], [0, 0, 0.055], [0.18, 0, 0]], 0.024, 0.024, 'rune')
  }, { res: 0.020, emissive: true })
})

// ---------------------------------------------------------------------------
// 3. Boss 1: Warden / Luuvartija (SyntaxSplat Bone Dread Boss - Image 2)
// ---------------------------------------------------------------------------
sculpt('warden', (group) => {
  // Part 1: Tapered skeletal dragon-lich skull with deep carved sockets
  group(1, ({ box, tube, ball }) => {
    // Cranium + tapered snout
    box([0, 1.98, 0.24], [0.34, 0.26, 0.32], 'bone')
    tube([[0, 1.97, 0.35], [0, 1.88, 0.72], [0, 1.82, 0.98]], 0.26, 0.12, 'boneBright')
    // Cheek ridges & nasal ridge
    for (const s of [-1, 1]) {
      tube([[s * 0.28, 2.04, 0.20], [s * 0.34, 1.92, 0.48], [s * 0.18, 1.86, 0.84]], 0.085, 0.042, 'boneDark')
      // Carve deep eye sockets
      ball([s * 0.19, 1.99, 0.50], [0.11, 0.10, 0.14], 'boneDark', { neg: true })
    }
    // Carve nostril & underside palate hollows
    ball([0, 1.86, 0.90], [0.06, 0.04, 0.07], 'boneDark', { neg: true })
    box([0, 1.72, 0.65], [0.16, 0.08, 0.32], 'boneDark', { neg: true })
  }, { res: 0.036 })

  // Part 2: Glowing amber eye orbs inside sockets (emissive!)
  group(2, ({ ball }) => {
    for (const s of [-1, 1]) {
      ball([s * 0.18, 1.98, 0.50], [0.065, 0.062, 0.065], 'ember')
    }
  }, { res: 0.025, emissive: true })

  // Part 3: Sharp downward fangs + angled lower mandible
  group(3, ({ tube }) => {
    // Open lower mandible framing the roaring maw
    for (const s of [-1, 1]) {
      tube([[s * 0.22, 1.74, 0.30], [s * 0.15, 1.60, 0.60], [s * 0.06, 1.56, 0.85]], 0.062, 0.032, 'boneDark')
    }
    tube([[-0.07, 1.56, 0.85], [0.07, 1.56, 0.85]], 0.038, 0.038, 'bone')
    // Upper fang teeth
    for (const [x, z, len] of [[-0.14, 0.66, 0.14], [-0.11, 0.78, 0.15], [-0.07, 0.90, 0.17], [0.07, 0.90, 0.17], [0.11, 0.78, 0.15], [0.14, 0.66, 0.14]]) {
      tube([[x, 1.80, z], [x * 0.95, 1.80 - len, z + 0.02]], 0.030, 0.007, 'boneBright')
    }
    // Lower fang teeth
    for (const [x, z] of [[-0.08, 0.78], [0.08, 0.78], [-0.04, 0.84], [0.04, 0.84]]) {
      tube([[x, 1.59, z], [x, 1.69, z + 0.01]], 0.024, 0.007, 'boneBright')
    }
  }, { res: 0.026 })

  // Part 4: Dramatic swept crown of 8 radial spine horns (Image 2 signature!)
  group(4, ({ tube }) => {
    for (const s of [-1, 1]) {
      // Main heavy curved sweeping horns
      tube([[s * 0.20, 2.12, 0.14], [s * 0.44, 2.52, -0.02], [s * 0.60, 2.98, -0.18], [s * 0.48, 3.36, -0.26]], 0.125, 0.014, 'bone')
      // Secondary outer crown spikes
      tube([[s * 0.26, 2.08, 0.06], [s * 0.68, 2.46, -0.12], [s * 1.04, 2.86, -0.28]], 0.075, 0.010, 'boneDark')
      tube([[s * 0.30, 2.00, 0.02], [s * 0.78, 2.18, -0.14], [s * 1.18, 2.34, -0.28]], 0.058, 0.009, 'boneDark')
      // High inner crest spikes
      tube([[s * 0.11, 2.16, 0.08], [s * 0.20, 2.74, -0.14], [s * 0.24, 3.32, -0.32]], 0.065, 0.009, 'boneBright')
    }
  }, { res: 0.032 })

  // Part 5: Gaunt arched bony neck, spine & ribcage
  group(5, ({ tube }) => {
    tube([[0, 1.85, 0.04], [0, 1.62, -0.38], [0, 1.10, -0.58], [0, 0.45, -0.45]], 0.16, 0.12, 'boneDark')
    for (let i = 0; i < 4; i++) {
      const y = 1.42 - i * 0.20
      const w = 0.42 - i * 0.04
      for (const s of [-1, 1]) {
        tube([[0, y, -0.52], [s * w, y - 0.05, -0.30], [s * w * 0.62, y - 0.12, -0.08]], 0.048, 0.025, 'bone')
      }
    }
  }, { res: 0.038 })

  // Parts 6 & 7: Long gaunt skeletal arms + huge 4-fingered splayed claw hands gripping the table!
  for (const [idx, s] of [[6, -1], [7, 1]]) {
    group(idx, ({ tube, ball }) => {
      // Shoulder & bony upper/forearm reaching forward to table rim
      ball([s * 0.56, 1.62, -0.28], 0.14, 'boneDark')
      tube([[s * 0.56, 1.62, -0.28], [s * 0.96, 1.14, -0.05], [s * 0.92, 0.52, 0.34], [s * 0.82, 0.16, 0.66]], 0.11, 0.082, 'bone')
      // Knuckle palm on dais
      ball([s * 0.80, 0.14, 0.72], [0.16, 0.09, 0.14], 'bone')
      // 4 splayed bony fingers with curved claws planting onto table
      for (let f = 0; f < 4; f++) {
        const spread = (f - 1.5) * 0.14 * s
        const fx = s * 0.80 + spread
        tube([[fx * 0.96, 0.16, 0.76], [fx + s * 0.04, 0.22, 0.96], [fx + s * 0.06, 0.05, 1.12]], 0.044, 0.010, 'boneBright')
      }
    }, { res: 0.033 })
  }

  // Part 8 & 9: Twin stone-iron braziers with flickering amber fire tips on the dais
  group(8, ({ tube, ball }) => {
    for (const s of [-1, 1]) {
      tube([[s * 0.42, 0.02, 0.90], [s * 0.42, 0.28, 0.90]], 0.075, 0.055, 'iron')
      ball([s * 0.42, 0.30, 0.90], [0.10, 0.05, 0.10], 'iron')
    }
  }, { res: 0.032 })

  group(9, ({ tube }) => {
    for (const s of [-1, 1]) {
      tube([[s * 0.42, 0.33, 0.90], [s * 0.43, 0.45, 0.90], [s * 0.41, 0.56, 0.90]], 0.065, 0.012, 'ember')
    }
  }, { res: 0.024, emissive: true })
})

// ---------------------------------------------------------------------------
// 4. Boss 2: Spider / Varjolukki (SyntaxSplat Shadow Spider Boss - Image 3)
// ---------------------------------------------------------------------------
sculpt('spider', (group) => {
  // Part 10: High lifted obsidian abdomen
  group(10, ({ ball, box }) => {
    ball([0, 1.38, -0.58], [0.54, 0.48, 0.66], 'obsidian')
    box([0, 1.48, -0.60], [0.34, 0.28, 0.44], 'obsidian')
  }, { res: 0.040 })

  // Part 11: Vivid crimson-magenta back markings (emissive!)
  group(11, ({ tube, ball }) => {
    tube([[0, 1.82, -0.35], [0, 1.84, -0.62], [0, 1.66, -0.96]], 0.13, 0.06, 'crimson')
    ball([0, 1.78, -0.52], [0.16, 0.06, 0.12], 'crimson')
  }, { res: 0.028, emissive: true })

  // Part 12: Armored cephalothorax & curved fangs
  group(12, ({ ball, tube }) => {
    ball([0, 0.98, 0.16], [0.34, 0.27, 0.36], 'obsidian')
    for (const s of [-1, 1]) {
      tube([[s * 0.14, 0.88, 0.42], [s * 0.17, 0.70, 0.56], [s * 0.07, 0.56, 0.50]], 0.065, 0.012, 'iron')
    }
  }, { res: 0.032 })

  // Part 13: Cluster of glowing crimson spider eyes
  group(13, ({ ball }) => {
    for (const s of [-1, 1]) {
      ball([s * 0.11, 1.03, 0.47], 0.050, 'crimson')
      ball([s * 0.21, 1.06, 0.41], 0.036, 'crimson')
      ball([s * 0.05, 1.11, 0.46], 0.030, 'crimson')
    }
  }, { res: 0.020, emissive: true })

  // Parts 14..21: 8 tall arched segmented spider legs planting sharply on the floor
  const legSpecs = [
    [-1, 0.28, -0.92, 1.95, 0.86],
    [ 1, 0.28,  0.92, 1.95, 0.86],
    [-1, 0.12, -1.26, 2.08, 0.34],
    [ 1, 0.12,  1.26, 2.08, 0.34],
    [-1,-0.06, -1.32, 1.92,-0.28],
    [ 1,-0.06,  1.32, 1.92,-0.28],
    [-1,-0.22, -1.04, 1.68,-0.82],
    [ 1,-0.22,  1.04, 1.68,-0.82],
  ]
  legSpecs.forEach(([s, rootZ, kneeX, kneeY, footZ], i) => {
    group(14 + i, ({ tube }) => {
      const root = [s * 0.26, 0.96, rootZ]
      const knee = [kneeX * 0.78, kneeY, rootZ + (footZ - rootZ) * 0.35]
      const ankle = [kneeX * 1.06, kneeY * 0.56, footZ * 0.88]
      const tip = [kneeX * 0.92, 0.04, footZ]
      tube([root, knee], 0.095, 0.072, 'obsidian')
      tube([knee, ankle, tip], 0.072, 0.016, 'boneDark')
    }, { res: 0.035 })
  })

  // Part 22: Crisp radial ice-blue cobweb backdrop behind the spider
  group(22, ({ tube }) => {
    const cx = 0, cy = 2.08, cz = -1.28
    const R = 1.58
    const spokes = 10
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2
      tube([[cx, cy, cz], [cx + Math.cos(a) * R, cy + Math.sin(a) * R, cz]], 0.016, 0.016, 'web')
    }
    for (const r of [0.36, 0.68, 1.02, 1.38]) {
      const pts = []
      for (let i = 0; i <= spokes; i++) {
        const a = (i / spokes) * Math.PI * 2
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz])
      }
      tube(pts, 0.015, 0.015, 'web')
    }
  }, { res: 0.025, emissive: true })
})

const out = path.resolve(__dirname, '../public/cards/actors')
fs.mkdirSync(out, { recursive: true })
const packed = Buffer.concat(chunks)
fs.writeFileSync(path.join(out, 'raid.splatbin'), packed)
fs.writeFileSync(path.join(out, 'parts.json'), JSON.stringify(manifest))
const poses = Object.fromEntries(['attack', 'victory', 'hurt'].map((k) => [k, KIT.acts.frames(k)]))
fs.writeFileSync(path.join(out, 'poses.json'), JSON.stringify(poses))
const totalSplats = Object.values(manifest).reduce((sum, [, count]) => sum + count, 0)
console.log('Baked', Object.keys(manifest).length, 'SyntaxSplat modules,', totalSplats, 'splats,', packed.length, 'bytes')
