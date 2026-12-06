import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  Object3D, ShaderMaterial,
} from 'three'
import { ease } from './spray'
import { flyingBoneGeometry } from './skeleton'
import { VortexDust } from './vortex-dust'

export const KALMA_VORTEX_ID = 'pirstale/kalma-bone-vortex'
export const KALMA_VORTEX_MS = 4100
const TAU = Math.PI * 2
const count = 41

function winding(side: number) {
  const positions = []
  const uv = []
  const faces = []
  for (let i = 0; i <= 96; i++) {
    const a = i / 96
    const phase = a * TAU * 2.35 + side
    const width = 0.34 + 0.67 * a ** 0.82
    for (const edge of [0, 1]) {
      const radius = width + edge * 0.065
      positions.push(radius * Math.cos(phase), 0.055 + a * 2.07 + (edge - 0.5) * (0.13 + a * 0.12), radius * Math.sin(phase))
      uv.push(a, edge)
    }
    if (i < 96) {
      const j = i * 2
      faces.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  return geometry
}

const windVertex = /* glsl */ `
varying vec2 vUV;
void main() {
  vUV = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const windFragment = /* glsl */ `
uniform float uTime;
uniform float uAlpha;
uniform vec3 uColor;
varying vec2 vUV;
void main() {
  float band = pow(sin(vUV.y * 3.14159265), 1.6);
  float flow = 0.55 + 0.45 * sin(vUV.x * 31.0 - uTime * 14.0);
  float alpha = uAlpha * band * (0.22 + 0.55 * flow) * (1.0 - smoothstep(0.72, 1.0, vUV.x));
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`

export class KalmaVortex extends Group {
  private readonly gusts = [0, Math.PI].map((a, i) => new Mesh(winding(a), new ShaderMaterial({
    vertexShader: windVertex, fragmentShader: windFragment, transparent: true, depthWrite: false,
    side: DoubleSide, toneMapped: false,
    uniforms: {
      uTime: { value: 0 }, uAlpha: { value: 0 },
      uColor: { value: new Color(i ? '#8a72c2' : '#7be1ad') },
    },
  })))
  private readonly bone = new InstancedMesh(flyingBoneGeometry(), new MeshBasicMaterial({
    vertexColors: true, color: '#dbcba7', toneMapped: false,
  }), count)
  private readonly transform = new Object3D()
  private readonly dust = new VortexDust()

  constructor() {
    super()
    this.bone.frustumCulled = false
    this.add(...this.gusts, this.bone, this.dust)
  }

  seek(time: number, _brightness = 1, reducedMotion = false) {
    this.visible = time >= 0 && time < KALMA_VORTEX_MS / 1000
    const force = ease(0.02, 0.83, time) * (1 - ease(3.21, 4.10, time))
    const spin = reducedMotion ? 1.8 : 3.95
    this.dust.seek(time, force, spin)
    for (const [i, gust] of this.gusts.entries()) {
      gust.rotation.y = -time * spin * (i ? 0.91 : 1)
      gust.scale.set(0.52 + force * 0.52, force, 0.52 + force * 0.52)
      gust.material.uniforms.uAlpha.value = force * 0.86
      gust.material.uniforms.uTime.value = time
    }
    for (let i = 0; i < count; i++) {
      const h = ((i * 13 + 3) % count) / count
      const a = i * 2.399963 + time * spin * (1.08 - h * 0.21)
      const r = (0.32 + 0.72 * h ** 0.73 + 0.09 * Math.cos(i * 5.61)) * (0.48 + 0.52 * force)
      this.transform.position.set(Math.cos(a) * r, 0.11 + (h * 2.05 + Math.sin(a * 2 + i) * 0.09) * force, Math.sin(a) * r)
      this.transform.rotation.set(a * 0.67 + i * 0.32, -a + 0.8, a * 0.37 + i * 1.3)
      this.transform.scale.setScalar((0.56 + 0.40 * (0.5 + 0.5 * Math.sin(i * 4.13))) * force)
      this.transform.updateMatrix()
      this.bone.setMatrixAt(i, this.transform.matrix)
    }
    this.bone.instanceMatrix.needsUpdate = true
  }

  dispose() {
    for (const shape of [...this.gusts, this.bone]) {
      shape.geometry.dispose()
      shape.material.dispose()
    }
    this.bone.dispose()
    this.dust.dispose()
  }
}
