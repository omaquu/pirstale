import { Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three'
import { ease, saturate } from './spray'
import { createBoneKit } from './skeleton'

export const KALMA_SKULLS_ID = 'pirstale/kalma-skull-orbit'
export const KALMA_SKULLS_MS = 5280
export const skullTargets = [[-0.77, 0.60, 0.89], [0.83, 0.60, 1.12]] as const
const tailDots = 6
const skullRelease = (index: number) => .52 + .105 * index
type SkullTarget = readonly [number, number, number]

export class KalmaSkulls extends Group {
  private readonly kit = createBoneKit()
  private readonly trailShape = new SphereGeometry(1, 7, 5)
  private readonly trailStyles = Array.from({ length: tailDots }, (_, i) => new MeshBasicMaterial({
    color: i % 2 ? '#96f998' : '#36865c', transparent: true, opacity: 0.42 - 0.06 * i,
    depthWrite: false, toneMapped: false,
  }))
  private readonly actors: Group[]
  private readonly trails: Mesh[][]
  private readonly p = new Vector3()
  private readonly sources: Vector3[]

  constructor(
    private readonly targets: readonly SkullTarget[] = skullTargets,
    origin: SkullTarget | ((time: number) => SkullTarget) = [-0.02, 0.98, -1.62],
  ) {
    super()
    this.kit.bone.color.set('#65df83')
    this.actors = targets.map(() => this.kit.skull())
    this.trails = this.actors.map(() => this.trailStyles.map(material => new Mesh(this.trailShape, material)))
    this.sources = targets.map((_, i) => new Vector3(...(typeof origin === 'function' ? origin(skullRelease(i)) : origin)))
    this.add(...this.actors, ...this.trails.flat())
  }

  private sample(out: Vector3, target: SkullTarget, i: number, time: number, reduced: boolean, hitAge: number) {
    const launch = skullRelease(i)
    const flight = 0.66 + 0.065 * (i % 3)
    const age = time - launch
    const phase = i * 2.0944 + (i % 2) * 0.47
    const speed = reduced ? 1.3 : 2.65
    const radius = reduced ? 0.56 : 0.70
    const turn = phase + Math.max(0, age - flight) * speed
    out.set(
      target[0] + Math.cos(turn) * radius,
      target[1] + 0.30 + Math.sin(turn * 2 + i * 0.8) * 0.15,
      target[2] + Math.sin(turn) * radius,
    )
    if (hitAge >= 0 && hitAge < .62) {
      // The impact event is authoritative. Bring the skulls to contact, then arc back into orbit.
      const distance = 1 - ease(0, .62, hitAge)
      out.x += (target[0] - out.x) * distance * .97
      out.y += (target[1] - out.y) * distance * .91 + .12 * Math.sin(hitAge / .62 * Math.PI)
      out.z += (target[2] - out.z) * distance * .97
    }
    if (age < flight) {
      const progress = ease(0, flight, age)
      out.lerpVectors(this.sources[i], out, progress)
      out.y += Math.sin(Math.PI * progress) * (0.53 + 0.065 * (i % 3))
    }
    return out
  }

  seek(time: number, _brightness = 1, reducedMotion = false, persistent = false, hitAge = Infinity) {
    this.visible = time >= 0 && (persistent || time < KALMA_SKULLS_MS / 1000)
    const fade = persistent ? 1 : 1 - ease(4.62, 5.26, time)
    for (const [i, actor] of this.actors.entries()) {
      const target = this.targets[i]
      const age = time - skullRelease(i)
      actor.visible = age >= 0 && fade > 0.005
      this.sample(actor.position, target, i, time, reducedMotion, hitAge)
      const turn = Math.atan2(target[0] - actor.position.x, target[2] - actor.position.z)
      actor.rotation.set(0.23 * Math.sin(age * 5 + i), turn + 0.35 * Math.sin(age * 4.1 + i), -0.17 * Math.cos(age * 4 + i))
      actor.scale.setScalar((0.79 + 0.10 * (i % 3)) * ease(0, 0.16, age) * fade)
      for (const [j, dot] of this.trails[i].entries()) {
        const delay = (j + 1) * (reducedMotion ? 0.026 : 0.039)
        dot.visible = age > delay && fade > 0.005
        this.sample(this.p, target, i, time - delay, reducedMotion, hitAge - delay)
        dot.position.copy(this.p)
        dot.scale.setScalar((0.075 - j * 0.009) * fade * saturate((age - delay) * 15))
      }
    }
  }

  dispose() {
    this.kit.dispose()
    this.trailShape.dispose()
    for (const material of this.trailStyles) material.dispose()
  }
}
