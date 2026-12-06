import { Group } from 'three'
import { ease } from './spray'
import { createBoneKit } from './skeleton'
import { Emergence } from './summon'

export const KALMA_SHIELD_ID = 'pirstale/kalma-shield-skeleton'
export const KALMA_SHIELD_MS = 3050

export class KalmaShield extends Group {
  private readonly kit = createBoneKit(true)
  private readonly guard = this.kit.skeleton(true)
  private readonly emergence: Emergence

  constructor(seed = 0) {
    super()
    this.emergence = new Emergence(seed)
    this.add(this.emergence, this.guard.root)
  }

  seek(time: number, _brightness = 1, reducedMotion = false) {
    this.visible = time >= 0
    const rise = ease(0.06, 1.20, time)
    const brace = ease(0.76, 1.43, time)
    this.guard.root.position.y = -1.89 * (1 - rise)
    this.guard.torso.rotation.x = (1 - rise) * 0.47 + 0.10 * brace
    this.guard.cranium.rotation.x = -0.16 * (1 - rise)
    const [left, right] = this.guard.arms
    left.upper.rotation.set(-0.20 - 0.59 * brace, 0.05, -0.35 + 0.64 * brace)
    left.fore.rotation.x = -0.23 - 0.54 * brace
    left.fore.rotation.z = 0.39 * brace
    right.upper.rotation.z = 0.20 - 0.10 * brace
    right.fore.rotation.x = -0.20
    if (!reducedMotion) {
      left.upper.rotation.x += 0.023 * Math.sin(Math.max(0, time - 1.43) * 4.1) * brace
    }
    this.emergence.seek(time)
  }

  dispose() {
    this.kit.dispose()
    this.emergence.dispose()
  }
}
