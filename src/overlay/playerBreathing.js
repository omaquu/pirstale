export function playerBreathing(time) {
  const phase = time * 2 * Math.PI / 3.9
  // The shorter inhale eases into a longer exhale without moving the feet.
  const breath = Math.sin(phase - .23 * Math.sin(phase))
  return {
    lift: .0038 * breath,
    pitch: .55 * breath,
    sway: .28 * Math.sin(time * 2 * Math.PI / 6.7),
    shoulder: .55 * breath,
    expansion: .032 * breath,
  }
}

export function expandPlayerChest(chest, { expansion }) {
  // Apply to the ribcage after calculating head, shoulder and weapon anchors.
  const m = chest.elements
  for (let i = 0; i < 3; i++) {
    m[i+12] += m[i+8]*.032*expansion
    m[i] *= 1 + .68*expansion
    m[i+8] *= 1 + expansion
  }
}
