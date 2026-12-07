import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, type Quaternion,
} from 'three'
import { KALMA_CLAW_CONTACT_MS } from '../../../cards/kalmaTiming.mjs'
import { ease, saturate } from './spray'
import { MeleeImpact } from './melee-impact'
import { createBoneKit, flyingBoneGeometry } from './skeleton'
import { Emergence } from './summon'

export const KALMA_SCRATCH_ID = 'pirstale/kalma-skeleton-scratch'
export const KALMA_SCRATCH_MS = 2930
const contact = KALMA_CLAW_CONTACT_MS / 1000
const breakAt = 1.56
const pieces = 22

const segments = 16
function clawMark(index: number) {
  const vertices: number[] = [], indices: number[] = []
  const separation = (index - 1) * .265
  for (let step = 0; step <= segments; step++) {
    const t = step / segments
    const x = .53 - 1.13 * t - separation * .67
    const y = .43 - .95 * t - .13 * Math.sin(Math.PI * t) + separation * .75
    const width = (.054 - .004 * index) * Math.sin(Math.PI * t) ** .68
    vertices.push(x - width, y + width, 0, x + width, y - width, 0)
    if (step < segments) {
      const n = step * 2
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  // The boss art pass composites by depth. A purely transparent slash with no
  // written depth appears behind the hero or even behind the opaque table.
  return new Mesh(geometry, new MeshBasicMaterial({
    color: ['#e5ffbd','#f2ffe0','#a4ebb0'][index], side: DoubleSide,
    transparent: true, depthWrite: true, toneMapped: false,
  }))
}
export class KalmaScratch extends Group {
  private readonly kit = createBoneKit(true)
  private readonly skeleton = this.kit.skeleton(false)
  private readonly emergence: Emergence
  private readonly hit: MeleeImpact
  private readonly contactPlane = new Group()
  private readonly streaks = [0, 1, 2].map(clawMark)
  private readonly fragments = new InstancedMesh(flyingBoneGeometry(), new MeshBasicMaterial({
    vertexColors: true, color: '#dbcba7', toneMapped: false,
  }), pieces)
  private readonly transform = new Object3D()

  constructor(seed = 0) {
    super()
    this.emergence = new Emergence(seed)
    this.hit = new MeleeImpact(seed + 31)
    this.contactPlane.add(...this.streaks)
    this.faceCamera(this.contactPlane.quaternion)
    this.hit.position.set(0, 1.03, 1.04)
    this.hit.scale.setScalar(0.82)
    this.fragments.frustumCulled = false
    this.add(this.skeleton.root, this.emergence, this.fragments, this.contactPlane, this.hit)
  }

  faceCamera(cameraRotation: Quaternion) {
    this.contactPlane.quaternion.copy(cameraRotation)
    // Project the gouges on the visible surface of the target instead of its spine.
    this.contactPlane.position.set(0, 0, .49).applyQuaternion(cameraRotation)
    this.contactPlane.position.y += 1.12
    this.contactPlane.position.z += 1
  }

  seek(time: number, _brightness = 1, reducedMotion = false) {
    this.visible = time >= 0 && time < KALMA_SCRATCH_MS / 1000
    const rise = ease(0.06, 0.78, time)
    const gather = ease(0.70, 1.08, time)
    const slash = ease(1.09, contact + 0.08, time)
    const strength = reducedMotion ? 0.66 : 1
    const actor = this.skeleton
    actor.root.visible = time < breakAt
    actor.root.position.set(-0.09 * slash, -1.88 * (1 - rise), 0.24 * slash)
    actor.torso.rotation.set(0.24 * (1 - rise) + 0.29 * slash, (0.32 * gather - 0.71 * slash) * strength, 0.14 * slash)
    const [left, right] = actor.arms
    left.upper.rotation.set(-0.23 - 0.47 * gather, 0, 0.24 + 0.35 * slash)
    left.fore.rotation.x = -0.49
    right.upper.rotation.set(-0.19 - 1.04 * gather - 0.19 * slash, -0.40 * slash, (0.33 + 0.86 * gather - 1.68 * slash) * strength)
    right.fore.rotation.x = -0.46 - 0.69 * gather + 0.72 * slash
    actor.cranium.rotation.y = -actor.torso.rotation.y * 0.52
    this.emergence.seek(time)
    this.hit.seek(time - contact, 1, reducedMotion)
    for (const [i, streak] of this.streaks.entries()) {
      const age = time - contact - i * 0.016
      streak.geometry.setDrawRange(0, 6 * Math.ceil(segments * ease(-.055, .09, age)))
      streak.material.opacity = 1 - ease(.18, .49, age)
      streak.visible = age >= -.055 && streak.material.opacity > .025
    }
    const age = Math.max(0, time - breakAt)
    this.fragments.visible = time >= breakAt
    const fade = 1 - ease(1.02, 1.36, age)
    for (let i = 0; i < pieces; i++) {
      const a = i * 2.399963
      const startY = 0.21 + ((i * 11) % pieces) / pieces * 1.47
      const velocity = 0.37 + 0.42 * (0.5 + 0.5 * Math.sin(i * 3.18))
      const spread = 0.10 + saturate(age * 1.55) * velocity
      const y = Math.max(0.048, startY + age * (0.22 + 0.30 * Math.cos(i * 3.5)) - 4.0 * age * age)
      const roll = Math.min(age, Math.sqrt(startY / 4))
      this.transform.position.set(-0.09 + Math.cos(a) * spread, y, 0.24 + Math.sin(a) * spread)
      this.transform.rotation.set(i * 0.48 + roll * 6.0, a + roll * 5.0, roll * 5.3 + i)
      this.transform.scale.setScalar((0.52 + 0.3 * (0.5 + 0.5 * Math.cos(i * 4.1))) * fade)
      this.transform.updateMatrix()
      this.fragments.setMatrixAt(i, this.transform.matrix)
    }
    this.fragments.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.kit.dispose()
    this.emergence.dispose()
    this.hit.dispose()
    this.fragments.geometry.dispose()
    this.fragments.material.dispose()
    this.fragments.dispose()
    for (const streak of this.streaks) {
      streak.geometry.dispose()
      streak.material.dispose()
    }
  }
}
