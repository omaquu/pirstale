import { DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three'
import { ease, Spray } from './spray'
import { makeGroundHaze } from './ground-haze'
import { kalmaLight, kalmaMist } from './skeleton'

export class Emergence extends Group {
  private readonly stone = [0.46, 0.63].map((r, i) => new Mesh(
    new RingGeometry(r, r + (i ? 0.021 : 0.047), 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: i ? '#9a7bc1' : '#9ee1bb', side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
    }),
  ))
  private readonly wisps: Spray
  private readonly haze: ReturnType<typeof makeGroundHaze>

  constructor(seed = 0) {
    super()
    this.haze = makeGroundHaze(seed)
    this.wisps = new Spray({
      count: 40, radius: 0.25, speed: 0.61, lift: 1.43, gravity: 0.86, life: 0.82,
      delay: 0.21, size: 0.084, ground: true, color: kalmaMist, light: kalmaLight,
    }, seed)
    this.position.y = 0.012
    this.add(...this.stone, ...this.haze.sheets, this.wisps)
  }

  seek(time: number) {
    const show = ease(0, 0.17, time) * (1 - ease(0.66, 1.12, time))
    for (const [i, ring] of this.stone.entries()) {
      ring.material.opacity = show * (i ? 0.49 : 0.80)
      ring.scale.setScalar(0.68 + ease(0, 0.92, time) * 0.43)
    }
    this.haze.seek(time)
    this.wisps.seek(time)
  }

  dispose() {
    for (const ring of this.stone) {
      ring.geometry.dispose()
      ring.material.dispose()
    }
    this.haze.dispose()
    this.wisps.dispose()
  }
}
