import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, Shape, SphereGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const UP = new Vector3(0, 1, 0)
const key = new Vector3(-0.45, 0.88, 0.74).normalize()

function boneShading<T extends BufferGeometry>(geometry: T): T {
  const normal = geometry.getAttribute('normal')
  const colors = new Float32Array(normal.count * 3)
  for (let i = 0; i < normal.count; i++) {
    const facing = normal.getX(i) * key.x + normal.getY(i) * key.y + normal.getZ(i) * key.z
    const light = 0.51 + Math.max(0, facing) * 0.49
    colors.set([light, light, 0.93 * light + 0.07], i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

export function createBoneKit(clipFloor = false) {
  const sphere = boneShading(new SphereGeometry(1, 12, 8))
  const cylinder = boneShading(new CylinderGeometry(1, 1, 1, 9))
  const box = boneShading(new BoxGeometry(1, 1, 1))
  const bone = new MeshBasicMaterial({ color: '#dbcba7', vertexColors: true, toneMapped: false })
  const shade = new MeshBasicMaterial({ color: '#1b1427', toneMapped: false })
  const glint = new MeshBasicMaterial({ color: '#a3fbd3', toneMapped: false })
  const silver = new MeshBasicMaterial({ color: '#908769', vertexColors: true, toneMapped: false })
  const shieldFace = new MeshBasicMaterial({ color: '#343450', vertexColors: true, toneMapped: false })
  const materials = [bone, shade, glint, silver, shieldFace]
  if (clipFloor) {
    for (const material of materials) {
      material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying float vKalmaHeight;\n' + shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvKalmaHeight = (modelMatrix * vec4(transformed, 1.0)).y;',
        )
        shader.fragmentShader = 'varying float vKalmaHeight;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (vKalmaHeight < 0.004) discard;',
        )
      }
    }
  }
  const shieldOutline = new Shape()
  shieldOutline.moveTo(-0.28, 0.34)
  shieldOutline.lineTo(0.28, 0.34)
  shieldOutline.lineTo(0.27, -0.02)
  shieldOutline.quadraticCurveTo(0.20, -0.24, 0, -0.39)
  shieldOutline.quadraticCurveTo(-0.20, -0.24, -0.27, -0.02)
  shieldOutline.closePath()
  const shieldGeometry = boneShading(new ExtrudeGeometry(shieldOutline, {
    depth: 0.044, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.014, bevelSegments: 1, steps: 1,
  }))

  function shape(geometry: SphereGeometry | BoxGeometry, material: MeshBasicMaterial, parent: Group,
    at: readonly [number, number, number], size: readonly [number, number, number]) {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...at)
    mesh.scale.set(...size)
    parent.add(mesh)
    return mesh
  }

  function rod(parent: Group, from: Vector3, to: Vector3, radius: number, joints = true) {
    const delta = to.clone().sub(from)
    const shaft = new Mesh(cylinder, bone)
    shaft.position.copy(from).lerp(to, 0.5)
    shaft.scale.set(radius, delta.length(), radius)
    shaft.quaternion.setFromUnitVectors(UP, delta.normalize())
    parent.add(shaft)
    if (joints) {
      for (const p of [from, to]) {
        const n = radius * 1.46
        shape(sphere, bone, parent, [p.x, p.y, p.z], [n, n, n])
      }
    }
  }

  function skull() {
    const group = new Group()
    shape(sphere, bone, group, [0, 0.045, -0.014], [0.151, 0.151, 0.132])
    shape(sphere, bone, group, [0, -0.057, 0.043], [0.117, 0.067, 0.102])
    shape(box, bone, group, [0, -0.118, 0.056], [0.169, 0.036, 0.111])
    for (const side of [-1, 1]) {
      const socket = shape(sphere, shade, group, [side * 0.060, 0.032, 0.108], [0.050, 0.047, 0.026])
      socket.rotation.z = side * 0.22
      shape(sphere, glint, group, [side * 0.061, 0.031, 0.131], [0.014, 0.012, 0.006])
      shape(sphere, bone, group, [side * 0.092, -0.045, 0.087], [0.041, 0.028, 0.038])
    }
    const nose = shape(box, shade, group, [0, -0.019, 0.125], [0.026, 0.030, 0.018])
    nose.rotation.z = Math.PI / 4
    shape(box, shade, group, [0, -0.094, 0.117], [0.147, 0.027, 0.014])
    for (let i = -2; i <= 2; i++) shape(box, bone, group, [i * 0.026, -0.086, 0.125], [0.017, 0.026, 0.023])
    return group
  }

  function skeleton(withShield: boolean) {
    const root = new Group()
    const torso = new Group()
    torso.position.y = 0.85
    root.add(torso)
    rod(torso, new Vector3(0, -0.002, -0.03), new Vector3(0, 0.64, -0.02), 0.040)
    shape(sphere, bone, torso, [0, 0.02, -0.013], [0.159, 0.079, 0.101])
    for (let i = 0; i < 7; i++) {
      shape(sphere, bone, torso, [0, 0.12 + i * 0.068, -0.025], [0.054, 0.030, 0.041])
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = 0.30 + i * 0.072
        const span = 0.15 + i * 0.018
        const points = [
          new Vector3(side * 0.024, y, -0.032), new Vector3(side * span, y - 0.035, -0.006),
          new Vector3(side * span * 0.88, y - 0.082, 0.115), new Vector3(side * 0.029, y - 0.098, 0.128),
        ]
        points.slice(1).forEach((p, index) => rod(torso, points[index], p, 0.0175, false))
      }
      rod(torso, new Vector3(0.025 * side, 0.56, 0.038), new Vector3(0.257 * side, 0.585, -0.004), 0.028)
      const hip = new Vector3(side * 0.107, 0.84, 0)
      const knee = new Vector3(side * 0.151, 0.45, 0.055)
      const ankle = new Vector3(side * 0.203, 0.095, -0.024)
      rod(root, hip, knee, 0.035)
      rod(root, knee, ankle, 0.027)
      rod(root, knee.clone().add(new Vector3(side * 0.041, -0.02, 0)), ankle.clone().add(new Vector3(side * 0.038, 0.01, 0)), 0.016, false)
      shape(box, bone, root, [ankle.x, 0.047, 0.033], [0.102, 0.055, 0.165])
    }
    const cranium = skull()
    cranium.position.set(0, 0.785, 0.021)
    torso.add(cranium)

    const arms = [-1, 1].map(side => {
      const upper = new Group()
      upper.position.set(side * 0.256, 0.58, 0)
      torso.add(upper)
      rod(upper, new Vector3(), new Vector3(0, -0.285, 0), 0.030)
      const fore = new Group()
      fore.position.y = -0.285
      upper.add(fore)
      rod(fore, new Vector3(-0.024, 0, 0), new Vector3(-0.021, -0.237, 0), 0.0175)
      rod(fore, new Vector3(0.029, -0.011, 0.018), new Vector3(0.024, -0.237, 0.018), 0.016)
      shape(box, bone, fore, [0, -0.258, 0.009], [0.071, 0.074, 0.045])
      for (let i = -1; i <= 1; i++) {
        const claw = shape(box, bone, fore, [i * 0.025, -0.319, 0.027], [0.016, 0.083, 0.019])
        claw.rotation.z = i * 0.16
      }
      return { upper, fore }
    })
    if (withShield) {
      const shield = new Group()
      shield.position.set(-0.044, -0.18, 0.155)
      shield.rotation.set(1.37, 0, -0.50)
      const rim = new Mesh(shieldGeometry, silver)
      const face = new Mesh(shieldGeometry, shieldFace)
      face.scale.set(0.86, 0.88, 1)
      face.position.z = 0.024
      shield.add(rim, face)
      shape(sphere, silver, shield, [0, 0.015, 0.077], [0.076, 0.085, 0.031])
      shape(box, silver, shield, [0, -0.105, 0.071], [0.025, 0.35, 0.014])
      shape(box, silver, shield, [0, 0.049, 0.070], [0.250, 0.022, 0.015])
      arms[0].fore.add(shield)
    }
    return { root, torso, cranium, arms }
  }

  function dispose() {
    for (const geometry of [sphere, cylinder, box, shieldGeometry]) geometry.dispose()
    for (const material of materials) material.dispose()
  }

  return { skull, skeleton, bone, dispose }
}

export function flyingBoneGeometry() {
  const parts: (SphereGeometry | CylinderGeometry)[] = [new CylinderGeometry(0.028, 0.023, 0.26, 7)]
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      parts.push(new SphereGeometry(1, 8, 6).scale(0.039, 0.043, 0.034).translate(side * 0.026, end * 0.134, 0))
    }
  }
  const result = mergeGeometries(parts.map(boneShading))
  for (const part of parts) part.dispose()
  return result
}

export const kalmaMist = new Color('#489980')
export const kalmaLight = new Color('#b0e8b3')
