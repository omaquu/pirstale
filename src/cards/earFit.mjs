// Local metres in the scanned head rest frame: +Y up, +Z forward.
const ears = new Set(['cat', 'fox', 'ax_velvet_cat', 'ax_fox_tailor'])
const base = Object.freeze({ y: 0, z: 0 })
const copper = Object.freeze({ y: -.012, z: .009 })
const third = Object.freeze({ y: -.008, z: .007 })

/** @param {string | undefined} face @param {string | null} item */
export function earAdjustment(face, item) {
  if (!item || !ears.has(item)) return base
  if (face === 'face-2') return copper
  if (face === 'face-3') return third
  return base
}
