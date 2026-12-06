import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector2 } from 'three'
import { clips, sweepTiming } from './cinematic.js'
import { getIkiRig, ikiDiveHits, ikiTarget, ikiWorld, IKI_JET_TRAVEL, sampleIkiPose, type IkiPoseEffects, type IkiTrial } from './rig'

const vertex = /* glsl */ `
attribute vec3 appearance;
uniform float height;
varying vec3 vAppearance;
void main() {
  vAppearance=appearance;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize=clamp(height*projectionMatrix[1][1]*appearance.x,1.,96.);
}
`
const fragment = /* glsl */ `
varying vec3 vAppearance;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.) discard;
  float foam=exp(-3.9*r);
  vec3 color=mix(vec3(.10,.52,.71),vec3(.76,.94,.98),vAppearance.z);
  gl_FragColor=vec4(color,foam*vAppearance.y);
}
`
const maxPoints = 2800
const mix = (a: number, b: number, t: number) => a + (b - a) * t
type Burst = { at: number; x: number; z: number; strength: number }

export function IkiWaterEffects({ trial }: { trial: IkiTrial }) {
  const effects = useMemo(() => {
    const geometry = new BufferGeometry()
    const position = new BufferAttribute(new Float32Array(maxPoints * 3), 3).setUsage(DynamicDrawUsage)
    const appearance = new BufferAttribute(new Float32Array(maxPoints * 3), 3).setUsage(DynamicDrawUsage)
    geometry.setAttribute('position', position)
    geometry.setAttribute('appearance', appearance)
    geometry.setDrawRange(0, 0)
    const rig = getIkiRig()
    const pose = new Float32Array(rig.jointCount * 16)
    const random = new Float32Array(4096)
    let seed = 1938791
    for (let i = 0; i < random.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      random[i] = seed / 4294967296
    }
    return { geometry, position, appearance, rig, pose, random, viewport: new Vector2(), uniforms: { height: { value: 720 } } }
  }, [])
  useEffect(() => () => effects.geometry.dispose(), [effects])
  const bursts = useMemo(() => {
    const items: Burst[] = []
    const { move, targetIndex } = trial
    const sample: IkiPoseEffects = {}
    const fromHead = (at: number, strength: number) => {
      sampleIkiPose(effects.rig, effects.pose, move, at, targetIndex, sample)
      const [x, , z] = ikiWorld(sample.head!)
      items.push({ at, x, z, strength })
    }
    if (move === 'intro') items.push({ at: 1.31, x: -.75, z: -2.61, strength: 1.55 })
    if (move === 'dive') {
      fromHead(1.05, 1.35)
      fromHead(2.64, 1.7)
      fromHead(4.46, 1.36)
      fromHead(5.43, 1.13)
      ikiDiveHits().forEach(({ ms, position: [x, , z] }) => items.push({ at: ms / 1000, x, z, strength: .32 }))
    }
    if (move === 'sweep') {
      for (let i = 0; i < 10; i++) fromHead(sweepTiming.start + (sweepTiming.end - sweepTiming.start) * i / 9, .29)
    }
    if ((move === 'bite' || move === 'attack') && targetIndex !== undefined) {
      const [x, , z] = ikiTarget(targetIndex, move)
      items.push({ at: move === 'bite' ? 1.22 : clips.attack.jet.start + IKI_JET_TRAVEL, x, z, strength: move === 'bite' ? .74 : 1 })
    }
    return items
  }, [effects, trial])

  const stream = useMemo(() => {
    const jet = trial.move === 'attack' ? clips.attack.jet : trial.move === 'intro' ? clips.intro.jet : null
    if (!jet) return []
    const { rig, pose } = effects
    const sample: IkiPoseEffects = {}
    const goal = trial.targetIndex === undefined ? undefined : ikiTarget(trial.targetIndex, trial.move)
    const rows = Math.ceil(jet.duration * 85)
    return Array.from({ length: rows + 1 }, (_, row) => {
      const emission = jet.start + row / rows * jet.duration
      sampleIkiPose(rig, pose, trial.move, emission, trial.targetIndex, sample)
      const [x, y, z] = ikiWorld(sample.mouth!)
      const direction = sample.jet!
      const end = goal ?? [x + direction[0] * 2.6, y + direction[1] * 2.6 - .4, z + direction[2] * 2.6]
      return { emission, x, y, z, end }
    })
  }, [effects, trial])

  useFrame(({ gl }) => {
    const { position, appearance, random, geometry, uniforms, viewport } = effects
    const age = (performance.now() - trial.at) / 1000
    gl.getDrawingBufferSize(viewport)
    uniforms.height.value = viewport.y
    let index = 0
    const point = (x: number, y: number, z: number, size: number, alpha: number, foam: number) => {
      if (index >= maxPoints) return
      position.setXYZ(index, x, y, z)
      appearance.setXYZ(index++, size, alpha, foam)
    }
    for (let j = 0; j < bursts.length; j++) {
      const { at, x, z, strength } = bursts[j]
      const life = age - at
      if (life < 0 || life > 1.63) continue
      const count = Math.ceil(175 * strength)
      for (let i = 0; i < count; i++) {
        const seed = (i * 7 + j * 349) & 4095
        const pick = (offset: number) => random[(seed + offset) & 4095]
        const t = life - .15 * pick(0)
        if (t <= 0) continue
        const angle = pick(1) * Math.PI * 2
        const speed = (.42 + pick(2) * 1.18) * strength
        const foam = i < count * .32
        const h = foam ? .055 : (.81 + pick(3) * 1.8) * strength * t - 2.45 * t * t
        if (h < 0) continue
        const r = .05 + t * speed
        const fade = Math.max(0, 1 - t / (foam ? 1.36 : .96))
        point(x + Math.cos(angle) * r, h + .038, z + Math.sin(angle) * r,
          foam ? .14 + pick(4) * .17 + t * .1 : .025 + pick(4) ** 2 * .11,
          fade * (foam ? .54 : .97), .68 + pick(5) * .32)
      }
    }
    for (let row = 0; row < stream.length; row++) {
      const { emission, x, y, z, end } = stream[row]
      const life = age - emission
      if (life < 0 || life > IKI_JET_TRAVEL + .22) continue
      for (let i = 0; i < 24; i++) {
        const seed = (row * 211 + i * 5) & 4095
        const t = life / (IKI_JET_TRAVEL + (random[seed] - .5) * .025)
        const gap = Math.min(t, 1)
        const spread = .047 + gap * (.057 + random[(seed + 1) & 4095] * .16)
        const shake = (k: number) => (random[(seed + k) & 4095] - .5) * spread * 2
        const mist = Math.max(0, t - 1)
        point(mix(x, end[0], gap) + shake(2) * (1 + mist), mix(y, end[1], gap) + .27 * gap * (1 - gap) + shake(3) - mist * .82,
          mix(z, end[2], gap) + shake(4) * (1 + mist), .035 + random[(seed + 3) & 4095] * .095 + mist * .12,
          .80 * Math.max(0, 1 - mist * 2.2), .42 + random[(seed + 4) & 4095] * .58)
      }
    }
    geometry.setDrawRange(0, index)
    if (index) {
      position.needsUpdate = true
      appearance.needsUpdate = true
    }
  })
  return <points name="Iki-Turson vesisuihku ja roiskeet" geometry={effects.geometry} frustumCulled={false} renderOrder={5}>
    <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={effects.uniforms} transparent depthWrite={false} />
  </points>
}
