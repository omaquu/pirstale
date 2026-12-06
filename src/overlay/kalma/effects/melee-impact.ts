import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three'
import { ease, Spray } from './spray'

export const MELEE_IMPACT_ID = 'pirstale/melee-impact'
export const MELEE_IMPACT_MS = 480

function shardGeometry() {
  const geometry = new BufferGeometry()
  const positions = []
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2
    const reach = 0.15 + 0.15 * (0.5 + 0.5 * Math.sin(i * 2.46))
    const b = a + 0.13
    const y = 0.045 + 0.075 * Math.cos(i * 1.72)
    positions.push(
      Math.cos(a) * 0.037, -0.036, Math.sin(a) * 0.037,
      Math.cos(a) * reach, y, Math.sin(a) * reach,
      Math.cos(b) * 0.118, 0.028, Math.sin(b) * 0.118,
      Math.cos(a) * 0.037, 0.028, Math.sin(a) * 0.037,
      Math.cos(a) * reach, y, Math.sin(a) * reach,
      Math.cos(b) * 0.118, -0.023, Math.sin(b) * 0.118,
    )
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  return geometry
}

export class MeleeImpact extends Group {
  private readonly shards = new Mesh(shardGeometry(), new MeshBasicMaterial({
    color: '#ffe5ae', side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
  }))
  private readonly dust: Spray

  constructor(seed = 0) {
    super()
    this.dust = new Spray({
      count: 24, radius: 0.025, speed: 1.10, lift: 0.83, gravity: 1.62, life: 0.40,
      delay: 0.042, size: 0.048, color: new Color('#ffab63'), light: new Color('#fff0cb'),
    }, seed)
    this.shards.renderOrder = 50
    this.add(this.shards, this.dust)
  }

  seek(t: number, _brightness = 1, reducedMotion = false) {
    this.visible = t >= 0 && t < MELEE_IMPACT_MS / 1000
    this.shards.scale.setScalar(0.60 + ease(0, 0.12, t) * (reducedMotion ? 0.45 : 0.83))
    this.shards.material.opacity = ease(0, 0.027, t) * (1 - ease(0.07, 0.19, t))
    this.dust.seek(t)
  }

  dispose() {
    this.shards.geometry.dispose()
    this.shards.material.dispose()
    this.dust.dispose()
  }
}
