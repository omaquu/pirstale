import { useEffect, useMemo } from 'react'
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, MeshStandardMaterial,
  OctahedronGeometry, Quaternion, RepeatWrapping, Shape, SRGBColorSpace, TorusGeometry, Vector3,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { TABLE_SLOT_COUNT, tableSlotTransform } from '../formation'

const PERIMETER = [4.33 * .86, 4.33 * 1.08] as const
const palette = {
  stone: '#485754', carved: '#202e2d', darkStone: '#303936', iron: '#232524', bark: '#34312b',
  earth: '#566152', lichen: '#63735a', bone: '#9e9276', wax: '#c4a572', ember: '#ffac57',
} as const
type Pigment = keyof typeof palette
type Position = [number, number, number]

function randomSource() {
  let state = 0x92b237
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}

function makeEarthMaps() {
  const canvas = document.createElement('canvas')
  const relief = document.createElement('canvas')
  canvas.width = canvas.height = relief.width = relief.height = 256
  const ctx = canvas.getContext('2d')!
  const reliefCtx = relief.getContext('2d')!
  const rgb = ctx.createImageData(256, 256)
  const bump = reliefCtx.createImageData(256, 256)
  const random = randomSource()
  function periodicNoise(cells: number) {
    const values = Float32Array.from({ length: cells * cells }, random)
    const index = (x: number, y: number) => y % cells * cells + x % cells
    const ease = (value: number) => value * value * (3 - 2 * value)
    const lerp = (a: number, b: number, weight: number) => a + (b - a) * weight
    return (x: number, y: number) => {
      const u = x * cells / 256, v = y * cells / 256
      const a = Math.floor(u), b = Math.floor(v), fx = ease(u - a), fy = ease(v - b)
      return lerp(lerp(values[index(a, b)], values[index(a + 1, b)], fx),
        lerp(values[index(a, b + 1)], values[index(a + 1, b + 1)], fx), fy)
    }
  }
  const moss = periodicNoise(6), soil = periodicNoise(29), gravel = periodicNoise(87)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const vegetation = Math.max(0, moss(x, y) - .37)
      const sediment = soil(x, y) * 13 + gravel(x, y) * 12 + random() * 10
      const field = sediment + vegetation * 11
      const i = (y * 256 + x) * 4
      rgb.data.set([46 + field, 47 + field + vegetation * 20, 40 + field, 255], i)
      const height = 90 + 2.6 * field
      bump.data.set([height, height, height, 255], i)
    }
  }
  ctx.putImageData(rgb, 0, 0)
  reliefCtx.putImageData(bump, 0, 0)
  const color = new CanvasTexture(canvas), height = new CanvasTexture(relief)
  color.colorSpace = SRGBColorSpace
  for (const texture of [color, height]) {
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.set(1.7, 2.1)
    texture.anisotropy = 4
  }
  return { color, height }
}

function makeScenery() {
  const batches = new Map<Pigment, BufferGeometry[]>()
  const unitBox = new BoxGeometry(1, 1, 1)
  const twig = new CylinderGeometry(.65, 1, 1, 6)
  const rock = new OctahedronGeometry(1)
  const random = randomSource()
  const up = new Vector3(0, 1, 0)
  const transform = new Matrix4()
  function add(pigment: Pigment, base: BufferGeometry, position: Position, scale: Position, rotation: Euler | Quaternion) {
    const orientation = rotation instanceof Quaternion ? rotation : new Quaternion().setFromEuler(rotation)
    transform.compose(new Vector3(...position), orientation, new Vector3(...scale))
    const geometry = (base.index ? base.toNonIndexed() : base.clone()).applyMatrix4(transform)
    const batch = batches.get(pigment) ?? []
    batch.push(geometry)
    batches.set(pigment, batch)
  }
  function box(pigment: Pigment, position: Position, scale: Position, yaw = 0, slant = 0) {
    add(pigment, unitBox, position, scale, new Euler(0, yaw, slant))
  }
  function branch(pigment: Pigment, from: Position, to: Position, width: number) {
    const a = new Vector3(...from), b = new Vector3(...to)
    const center = a.clone().lerp(b, .5)
    const length = b.distanceTo(a)
    add(pigment, twig, center.toArray(), [width, length, width],
      new Quaternion().setFromUnitVectors(up, b.sub(a).normalize()))
  }

  const headstone = new Shape()
  headstone.moveTo(-.5, 0)
  headstone.lineTo(.5, 0)
  headstone.lineTo(.5, .61)
  headstone.quadraticCurveTo(.47, .83, 0, 1)
  headstone.quadraticCurveTo(-.44, .87, -.5, .64)
  headstone.closePath()
  const slab = new ExtrudeGeometry(headstone, { depth: .17, bevelEnabled: true, bevelSize: .043,
    bevelThickness: .050, bevelSegments: 1, steps: 1, curveSegments: 6 }).translate(0, 0, -.085)
  const graves = [
    [-2.75, -.41, .66, .32], [2.78, -.55, .81, -.30],
    [-2.13, -1.32, .78, .09], [2.15, -1.46, .71, -.22],
    [-1.57, -2.52, .69, .25], [1.50, -2.55, .66, -.19],
    [-2.30, -2.75, .83, .11], [2.44, -2.62, .83, -.23],
    [-.98, -3.08, .53, .42], [1.10, -3.18, .54, -.37],
    [-1.70, -3.45, .71, -.08], [1.77, -3.49, .76, .11],
  ]
  graves.forEach(([x, z, height, yaw], i) => {
    const width = .30 + random() * .18, slant = (random() - .5) * .28
    box('darkStone', [x, .045, z], [width + .18, .09, .35], yaw)
    add(i % 3 ? 'stone' : 'darkStone', slab, [x, .07, z], [width, height, .72], new Euler(.06, yaw, slant))
    const face = (dx: number, dz: number, y: number): Position =>
      [x + dx * Math.cos(yaw) + dz * Math.sin(yaw) - y * Math.sin(slant), y + .07,
        z - dx * Math.sin(yaw) + dz * Math.cos(yaw)]
    box('carved', face(0, .107, height * .54), [.019, height * .31, .011], yaw, slant)
    box('carved', face(0, .111, height * .60), [width * .49, .022, .012], yaw, slant)
    for (let row = 0; row < 2; row++) {
      box('carved', face(-.02, .112, height * (.34 - row * .067)), [width * (.57 - row * .14), .013, .013], yaw, slant)
    }
    box('lichen', face(.10, .09, height * .11), [.09, .027, .048], yaw + .37, slant)
  })

  const archZ = -3.92
  const trim = new TorusGeometry(.47, .093, 5, 20, Math.PI)
  const gate = new TorusGeometry(.39, .021, 5, 20, Math.PI)
  add('stone', trim, [0, .66, archZ], [1.21, 1, 1], new Euler())
  add('iron', gate, [0, .66, archZ + .006], [1.19, 1, 1], new Euler())
  for (const side of [-1, 1]) {
    const x = side * .56
    box('stone', [x, .34, archZ], [.17, .67, .22])
    box('darkStone', [x, .058, archZ], [.25, .116, .33])
    box('carved', [x, .64, archZ], [.22, .069, .24])
    branch('iron', [side * .39, .015, archZ], [side * .39, .86, archZ], .018)
    for (let spike = 0; spike < 7; spike++) {
      const dx = side * (.68 + spike * .18)
      const z = archZ + spike * .072
      const height = .53 + random() * .10
      branch('iron', [dx, .02, z], [dx + .04, height, z], .016)
      add('iron', rock, [dx + .04, height + .014, z], [.034, .058, .027], new Euler())
    }
    for (const y of [.23, .42]) {
      branch('iron', [side * .63, y, archZ], [side * 1.86, y - .053, archZ + .50], .022)
    }
  }
  for (let spike = -3; spike <= 3; spike++) {
    const x = .109 * spike
    const height = .66 + Math.sqrt(.39 ** 2 - (x / 1.19) ** 2)
    branch('iron', [x, .015, archZ], [x, height, archZ], .014)
  }

  for (const [x, z, height, bend] of [[-2.85, -2.23, 1.78, -.25], [2.88, -2.37, 2.12, .23],
    [-2.14, -3.39, 1.56, -.33], [2.08, -3.43, 1.51, .28]]) {
    const base: Position = [x, -.01, z]
    const trunk: Position = [x - bend * .38, height * .48, z - .04]
    const top: Position = [x + bend, height * .84, z - .14]
    branch('bark', base, trunk, .13)
    branch('bark', trunk, top, .087)
    branch('bark', top, [x + bend * 1.72, height, z - .26], .054)
    for (let limb = 0; limb < 6; limb++) {
      const angle = limb * 2.40 + x, elevation = .40 + limb * .073
      const root: Position = [trunk[0] + (top[0] - trunk[0]) * (elevation - .3), elevation * height, z - elevation * .11]
      const reach = .26 + random() * .36
      const elbow: Position = [root[0] + Math.cos(angle) * reach * .64, root[1] + .17, root[2] + Math.sin(angle) * reach * .64]
      const crown: Position = [root[0] + Math.cos(angle) * reach, root[1] + .32, root[2] + Math.sin(angle) * reach]
      branch('bark', root, elbow, .046)
      branch('bark', elbow, crown, .028)
      branch('bark', elbow, [elbow[0] + .11 * Math.sin(angle), elbow[1] + .22, elbow[2] - .15], .018)
    }
    for (let root = 0; root < 5; root++) {
      const angle = root * Math.PI * .4 + bend, reach = .20 + random() * .24
      branch('bark', [x, .106, z], [x + Math.cos(angle) * reach, .015, z + Math.sin(angle) * reach], .048)
    }
  }

  for (let row = 0; row < 10; row++) {
    const z = -3.67 + row * .49
    for (let column = 0; column < 3; column++) {
      const x = (column - 1) * .34 + .15 * Math.sin(row * .65) + (random() - .5) * .049
      const size = .30 + random() * .075
      box(row % 3 === column ? 'stone' : 'darkStone', [x, -.021 + random() * .012, z],
        [size, .044 + random() * .007, .42 + random() * .044], (random() - .5) * .22)
    }
  }
  for (const [x, z] of [[-2.60, -.08], [2.62, -.08], [-.62, -3.23], [.63, -3.23]]) {
    box('darkStone', [x, .040, z], [.29, .080, .27], .15)
    for (let i = 0; i < 3; i++) {
      const px = x + (i - 1) * .081, pz = z + (i === 1 ? .06 : -.035)
      const height = .12 + .085 * random()
      branch('wax', [px, .075, pz], [px - .023, .075 + height, pz], .034)
      add('ember', rock, [px - .025, .105 + height, pz], [.021, .051, .022], new Euler(0, .31, -.14))
    }
  }
  for (let i = 0; i < 107; i++) {
    const x = (random() -.5) * 6.8, z = -3.65 + random() * 4.18
    if (Math.abs(x) < .57 || (x / PERIMETER[0]) ** 2 + (z / PERIMETER[1]) ** 2 > .91) continue
    const size = .032 + random() * .091
    add(i % 5 === 0 ? 'lichen' : 'earth', rock, [x, -.001, z], [size, size * .24, size * .68],
      new Euler(random() * 2.3, random() * 6.3, random()))
  }
  for (const [x, z] of [[-2.37, .16], [2.53, .24], [1.29, -1.33], [-1.34, -1.24]]) {
    add('bone', rock, [x, .056, z], [.070, .075, .090], new Euler(.24, -.42, .13))
    box('bone', [x, .026, z + .064], [.084, .046, .075], .22)
    branch('bone', [x + .10, .027, z + .03], [x + .27, .034, z + .16], .025)
    branch('bone', [x + .18, .031, z - .044], [x + .30, .047, z - .16], .022)
  }

  for (const geometry of [unitBox, twig, rock, slab, trim, gate]) geometry.dispose()
  return Array.from(batches, ([pigment, shapes]) => {
    const geometry = mergeGeometries(shapes)
    shapes.forEach(shape => shape.dispose())
    const material = new MeshStandardMaterial({ color: palette[pigment], roughness: .88,
      metalness: pigment === 'iron' ? .42 : .03,
      emissive: pigment === 'ember' ? palette[pigment] : '#000000', emissiveIntensity: 1.4 })
    return { pigment, geometry, material }
  })
}

const slotPads = Array.from({ length: TABLE_SLOT_COUNT }, (_, index) => tableSlotTransform(index))

export function GraveyardTerrain() {
  const maps = useMemo(makeEarthMaps, [])
  const scenery = useMemo(makeScenery, [])
  useEffect(() => () => {
    maps.color.dispose()
    maps.height.dispose()
    for (const { geometry, material } of scenery) {
      geometry.dispose()
      material.dispose()
    }
  }, [maps, scenery])
  return <group name="Kalman hautausmaa">
    <mesh position-y={-.444} scale={[.86, 1, 1.08]} receiveShadow>
      <cylinderGeometry args={[4.30, 4.19, .628, 96]} />
      <meshStandardMaterial color="#252e2d" roughness={.95} />
    </mesh>
    <mesh position-y={-.13} scale={[.86, 1, 1.08]} receiveShadow>
      <cylinderGeometry args={[4.33, 4.27, .22, 96]} />
      <meshStandardMaterial color="#303c38" roughness={.94} />
    </mesh>
    <mesh position-y={-.008} rotation-x={-Math.PI / 2} scale={[PERIMETER[0], PERIMETER[1], 1]} receiveShadow>
      <circleGeometry args={[1, 96]} />
      <meshStandardMaterial map={maps.color} bumpMap={maps.height} bumpScale={.020} roughness={.95} />
    </mesh>
    <mesh position-y={-.004} rotation-x={-Math.PI / 2} scale={[PERIMETER[0], PERIMETER[1], 1]} receiveShadow>
      <ringGeometry args={[.971, .997, 96]} />
      <meshStandardMaterial color="#35463d" roughness={.86} />
    </mesh>
    {scenery.map(({ pigment, geometry, material }) =>
      <mesh key={pigment} geometry={geometry} material={material} castShadow={pigment !== 'ember'} receiveShadow />)}
    {[-1, 1].map(side => <pointLight key={side} position={[side * 2.60, .33, -.08]}
      intensity={.44} distance={1.44} decay={2} color="#ff9e4b" />)}
    {slotPads.map(({ position: [x, , z], rotation, scale }, index) => (
      <group key={index} name={`Kalman korttipaikka ${index + 1}`} position={[x, .011, z]} rotation={rotation}>
        <mesh position-z={-.015} receiveShadow>
          <boxGeometry args={[1.75 * scale, 2.43 * scale, .028]} />
          <meshStandardMaterial color="#303830" roughness={.78} />
        </mesh>
        <mesh position-z={.002}>
          <planeGeometry args={[1.72 * scale, 2.39 * scale]} />
          <meshStandardMaterial color="#566d5e" emissive="#2e523d" emissiveIntensity={.40} roughness={.82} />
        </mesh>
        <mesh position-z={.004}>
          <planeGeometry args={[1.65 * scale, 2.32 * scale]} />
          <meshStandardMaterial color="#26362f" roughness={.86} />
        </mesh>
      </group>
    ))}
  </group>
}
