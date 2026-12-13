import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, DoubleSide, MathUtils, Matrix4, Object3D, SRGBColorSpace, Vector3,
  type Group, type InstancedMesh } from 'three'
import { kelaChestOpenMs, kelaCombat } from '../../cards/kelaCombat.mjs'
import type { ActorSlot } from '../InkActors'
import { GaussianActor } from '../GaussianActor'
import { useRenderSetting } from '../devRenderSettings'
import { IkiTreasureChest } from '../ikiTurso/IkiReferenceEffects'
import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { decisionPress, feeder, joint, officeFloor, stampGrip } from './model'

export type KelaTrial = { move: keyof typeof kelaCombat; at: number; targetIndices: number[] }
type Props = { slots: ActorSlot[]; trial?: KelaTrial; hitAt?: number; defeatedAt?: number; reducedMotion: boolean }
const { smoothstep: ease, lerp } = MathUtils
const homeZ = -1.85
const floorModel = officeFloor()
const bossModel = decisionPress()
const still = () => {}
const chestScale = .87

function documentTexture(denied: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 336
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff4cf'
  ctx.fillRect(0,0,256,336)
  ctx.fillStyle = '#214356'
  ctx.fillRect(24,22,148,19)
  for (let i=0; i<10; i++) ctx.fillRect(25,65+i*24,i%4===2?120:200,6)
  ctx.translate(128,168)
  ctx.rotate(-.27)
  ctx.fillStyle = denied ? '#bb1734' : '#007f82'
  ctx.fillRect(-120,-41,240,82)
  ctx.fillStyle = '#fffce4'
  ctx.font = 'bold 46px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(denied ? 'HYLÄTTY' : 'LIITE?',0,16)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// A single instanced flight and a single target-ring batch for all twelve seats.
function Dispatch({ slots, trial, reducedMotion, machine }: Props & { trial: KelaTrial; machine: GroupRef }) {
  const sheets = useRef<InstancedMesh>(null)
  const marks = useRef<InstancedMesh>(null)
  const stamp = trial.move === 'karenssi'
  const denied = trial.move === 'hylkays'
  const texture = useMemo(() => stamp ? null : documentTexture(denied), [stamp, denied])
  useEffect(() => () => texture?.dispose(), [texture])
  const temp = useMemo(() => ({ object: new Object3D(), start: new Vector3() }), [])
  useFrame(() => {
    if (!machine.current || !marks.current) return
    const { object, start } = temp
    const time = performance.now() - trial.at
    const { impactMs } = kelaCombat[trial.move]
    const after = time - impactMs
    const flight = ease(time, impactMs * .32, impactMs)
    const windup = ease(time, 0, impactMs)
    const fade = ease(after, 0, 480)
    start.set(...feeder).applyMatrix4(machine.current.matrixWorld)
    let m = 0, n = 0
    if (time >= 0 && after < 480) for (const index of trial.targetIndices) {
      const target = slots[index]
      if (!target) continue
      const [x,y,z] = target.position
      const radius = reducedMotion ? .42 : (stamp ? .88 - windup*.54 : .4) + fade*.54
      object.position.set(x,y+.017,z)
      object.rotation.set(-Math.PI/2,0,0)
      object.scale.setScalar(radius * (1 - fade*fade))
      object.updateMatrix()
      marks.current.setMatrixAt(m++,object.matrix)
      if (!sheets.current || time < impactMs*.32 || after > 80) continue
      const p = reducedMotion ? 1 : flight
      const arc = Math.sin(p*Math.PI)
      object.position.set(lerp(start.x,x,p) + Math.cos(index)*arc*.31,
        lerp(start.y,y+.59,p) + arc*(denied ? .47 : .95), lerp(start.z,z,p))
      object.rotation.set(-.65,.43,arc*Math.sin(index*4.2 + p*6)*.51)
      object.scale.setScalar((denied ? .59 : .38) * (1-fade))
      object.updateMatrix()
      sheets.current.setMatrixAt(n++,object.matrix)
    }
    marks.current.count = m
    marks.current.instanceMatrix.needsUpdate = true
    if (sheets.current) {
      sheets.current.count = n
      sheets.current.instanceMatrix.needsUpdate = true
    }
  })
  return <>
    <instancedMesh ref={marks} args={[undefined,undefined,12]} frustumCulled={false} renderOrder={9}>
      <ringGeometry args={[stamp ? .82 : .91,1,44]} />
      <meshBasicMaterial color={stamp ? '#ff2441' : denied ? '#ffa43d' : '#6afbd7'} transparent opacity={.88} depthWrite={false} />
    </instancedMesh>
    {texture && <instancedMesh ref={sheets} args={[undefined,undefined,12]} frustumCulled={false} renderOrder={10}>
      <planeGeometry args={[1,1.31]} />
      <meshBasicMaterial map={texture} transparent side={DoubleSide} depthWrite={false} />
    </instancedMesh>}
  </>
}

type GroupRef = { current: Group | null }

function Machine({ slots, trial, hitAt = -Infinity, defeatedAt, reducedMotion }: Props) {
  const root = useRef<Group>(null)
  const screen = useRef<Group>(null)
  const stamp = useRef<Group>(null)
  const rig = useMemo(() => ({ pose: Array.from({ length: bossModel.jointCount }, () => new Matrix4()),
    offset: new Matrix4(), target: new Vector3(), grip: new Vector3(), inverse: new Matrix4() }), [])
  useFrame(({ clock }) => {
    const body = root.current
    if (!body) return
    const now = performance.now(), t = trial ? now - trial.at : -1
    const death = defeatedAt === undefined ? -1 : now - defeatedAt
    const collapse = reducedMotion ? Number(death >= 0) : ease(death,320,1740)
    body.visible = collapse < 1
    if (!body.visible) return
    const active = trial && t >= 0 && t < kelaCombat[trial.move].durationMs && death < 0
    const intro = active && !reducedMotion && trial.move === 'intro' ? 1 - ease(t,130,1800) : 0
    const idle = reducedMotion ? 0 : Math.sin(clock.elapsedTime*2.7)
    const recoil = reducedMotion ? 0 : Math.sin(Math.PI * ease(now-hitAt,0,430))
    const target = active && trial.targetIndices.length === 1 ? slots[trial.targetIndices[0]] : undefined
    const spec = trial && kelaCombat[trial.move]
    const wind = active && spec ? ease(t,0,630) * (1-ease(t,spec.impactMs+80,spec.durationMs)) : 0
    const yaw = target ? Math.atan2(target.position[0],target.position[2]-homeZ) : .42
    body.rotation.y = lerp(.42,yaw,reducedMotion ? 0 : wind*.77) + idle*.036 + intro*1.35
    body.position.set(0,.01,homeZ-.1*recoil)
    // The kiosk telescopes out of a floor drawer, then crumples into the return chute on defeat.
    body.scale.set(1-collapse*.83, (1-intro*.95)*(1-collapse), 1-collapse*.8)
    body.updateWorldMatrix(true,false)
    const { pose, offset } = rig
    const shake = death > 0 ? Math.sin(death*.043)*.09 : 0
    pose[joint.screen].makeRotationZ(shake + idle*.024 - recoil*.15)
      .premultiply(offset.makeTranslation(0,1.38+idle*.025+.17*wind-.4*collapse,0))
      .multiply(offset.makeTranslation(0,-1.38,0))
    pose[joint.left].makeTranslation(0,-idle*.06+.18*wind,0)
    pose[joint.right].makeTranslation(0,idle*.06+.18*wind,0)
    pose[joint.receipt].makeTranslation(0,.03*idle-.14*wind,0)
    const press = pose[joint.stamp].copy(pose[joint.right])
    if (active && trial.move === 'karenssi' && target) {
      const hit = kelaCombat.karenssi.impactMs
      const reach = ease(t,230,hit-600) * (1-ease(t,hit+170,hit+1120))
      const drop = ease(t,hit-330,hit) * (1-ease(t,hit+130,hit+520))
      const size = 1 + .68*reach
      const [x,y,z] = target.position
      const height = reducedMotion ? .72 : 2.26-1.64*drop
      rig.target.set(x,y+height+.66*size,z).applyMatrix4(rig.inverse.copy(body.matrixWorld).invert())
      rig.grip.set(...stampGrip).applyMatrix4(press).lerp(rig.target,reach)
      press.makeScale(size,size,size).setPosition(rig.grip)
        .multiply(offset.makeTranslation(-stampGrip[0],-stampGrip[1],-stampGrip[2]))
    }
    if (screen.current) screen.current.matrix.copy(pose[joint.screen])
    if (stamp.current) stamp.current.matrix.copy(press)
  }, -2)
  return <>
    <group ref={root}>
      <GaussianActor data={bossModel} solidSurface name="KELA · Päätösautomaatti 404" position={[0,0,0]} scale={1}
        sample={buffer => rig.pose.forEach((matrix,index) => matrix.toArray(buffer,16*index))} />
      <Shadow size={[1.36,1.32,.93]} at={[0,.66,0]} />
      <group ref={screen} matrixAutoUpdate={false}><Shadow size={[1.7,.98,1.04]} at={[0,1.86,0]} /></group>
      <group ref={stamp} matrixAutoUpdate={false}><Shadow size={[.76,.25,.59]} at={[1.32,.79,.34]} /></group>
    </group>
    {trial && trial.move !== 'intro' && defeatedAt === undefined &&
      <Dispatch slots={slots} trial={trial} reducedMotion={reducedMotion} machine={root} />}
  </>
}

function Shadow({ size, at }: { size: [number,number,number]; at: [number,number,number] }) {
  return <mesh position={at} castShadow><boxGeometry args={size} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
}

function ReturnDrawer({ at, reducedMotion }: { at: number; reducedMotion: boolean }) {
  const chest = useRef<Group>(null)
  const lid = useRef(0)
  useFrame(() => {
    if (!chest.current) return
    const age = performance.now()-at
    chest.current.visible = age >= 1720
    const slide = reducedMotion ? 1 : ease(age,1720,2740)
    chest.current.position.set(0,.016,-2.62+1.07*slide)
    chest.current.scale.setScalar(slide)
    lid.current = ease(age,2840,kelaChestOpenMs)*1.72
  },-2)
  return <group ref={chest} visible={false} name="Palautusluukku">
    <IkiTreasureChest position={[0,-1.132*chestScale,-.18*chestScale]} scale={chestScale} lidAngle={() => lid.current} />
    <Shadow size={[1.1,.53,.59]} at={[0,.29,0]} />
  </group>
}

export default function KelaArena(props: Props) {
  const power = useRenderSetting('streetLights')
  const lights = useMemo(() => [
    { position: [-3.18,1,-.56], color: '#ffc15c', power: power*2, radius: 3.8 },
    { position: [3.18,1,-.56], color: '#65ffe8', power: power*2, radius: 3.8 },
  ] as const, [power])
  return <>
    <GaussianActor name="Päätöstehdas · arkisto" position={[0,0,0]} scale={1} sample={still}
      artLayer="table" data={floorModel} solidSurface lights={lights} />
    <mesh rotation-x={-Math.PI/2} position-y={.014} scale={[seaRadii[0],seaRadii[1],1]} receiveShadow renderOrder={2}>
      <circleGeometry args={[1,96]} /><shadowMaterial opacity={.39} transparent depthWrite={false} />
    </mesh>
    {seaBuoyPositions.map(([x,z]) => <pointLight key={x} position={[x,1,z]} color={x>0?'#62ffe9':'#ffb250'} intensity={power*2.3} distance={3.5} />)}
    <Machine {...props} />
    {props.defeatedAt !== undefined && <ReturnDrawer at={props.defeatedAt} reducedMotion={props.reducedMotion} />}
  </>
}
