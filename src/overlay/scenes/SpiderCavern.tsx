import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CircleGeometry, Group } from 'three'
import { spiderArrival, spiderDefeat, spiderTremor } from '../../cards/varjolukkiCinematic.mjs'
import { GaussianActor, type SplatLight } from '../GaussianActor'
import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { tau, type Vec } from '../minotaur/geometry'
import { pigment, stonePainter } from './scenes'

const origin = [0,0,0] as const
const still = () => {}
const slate: [number,number] = [0x232138,0x655a7d]
const basalt: [number,number] = [0x181725,0x524663]
const quartz: [number,number] = [0x322940,0x74648f]
const webTint = 0xb9c7d7
export const caveFloorHeight = (x: number, z: number) => -.115 + .017*Math.sin(x*5+z*2.7)*Math.sin(z*3.1)
const caveLights: readonly [SplatLight,SplatLight] = [
  { position: [seaBuoyPositions[0][0],.67,seaBuoyPositions[0][1]], color: '#ffc683', power: 1.14, radius: 2.18 },
  { position: [seaBuoyPositions[1][0],.67,seaBuoyPositions[1][1]], color: '#9ddedf', power: 1.03, radius: 2.18 },
]

function buildCavern() {
  const {s, floor, block, panel, random} = stonePainter(76201,.050)
  floor(...seaRadii,caveFloorHeight, (x,z) => {
    const falloff = Math.max(0,1-Math.hypot((x+.4)*.26,(z+1.6)*.47))
    return [pigment(basalt,.22+falloff*.33),pigment(slate,.52+falloff*.31)]
  }, basalt, 2)

  function pillar(x:number, z:number, height:number, radius:number, phase:number) {
    const layers = 7, faces = 9
    const rings = Array.from({length:layers},(_,i) => {
      const t = i/(layers-1), taper = 1 - t*.53
      return Array.from({length:faces},(_,j):Vec => {
        const a = tau*j/faces+phase, rim=radius*taper*(.82+random()*.29)
        const y = -.09 + height*t + (i===0?0:(random()-.5)*.24)
        return [x+rim*Math.cos(a)+Math.sin(phase)*t*.23,y,z+rim*Math.sin(a)-t*.20]
      })
    })
    for (let i=0;i<layers-1;i++) {
      for (let j=0;j<faces;j++) {
        const k=(j+1)%faces
        const a = (j+.5)*tau/faces+phase
        const vein = i===2 && (j%3===0 || j%4===0)
        const base = pigment(vein ? quartz : basalt, .22+random()*.38)
        const pale = pigment(vein ? quartz : slate, .57+random()*.25)
        panel(rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],[Math.cos(a),.18,Math.sin(a)], [base,pale], .041)
      }
    }
    const top = rings.at(-1)!
    const center:Vec = [x+Math.sin(phase)*.23,height-.10,z-.20]
    for (let j=0;j<faces;j++) panel(top[j],top[(j+1)%faces],center,center,[0,1,0],slate,.042)
  }
  for (const [x,z,height,radius] of [[-2.67,-2.62,2.50,.65],[-1.88,-3.18,2.92,.55],
    [-1.12,-3.67,2.18,.52],[.05,-3.88,2.52,.59],[1.04,-3.56,2.72,.60],
    [1.91,-3.34,2.17,.54],[2.67,-2.64,2.48,.61],[-3.09,-1.76,1.56,.40],[3.04,-1.55,1.36,.40]]) {
    pillar(x,z,height,radius,random()*tau)
  }

  for (let i=0;i<90;i++) {
    const x=(random()-.5)*6.92,z=-3.4+random()*2.9
    if (Math.abs(x)<2.06 && z> -3.27) continue
    const size=.064+random()**2*.29
    block([x,-.06+size*.22,z],[size*.93,size*.54,size*1.3],slate,random()*tau,.032)
  }

  // Fibres sit on their own curved surface and are measurable from the side.
  function web(center:Vec, rx:number, ry:number, dz:number, phase:number) {
    s.shape=0
    const spokes=11
    const knots = Array.from({length:spokes},(_,i)=>{
      const a=i*tau/spokes+phase, r=.83+random()*.22
      return [Math.cos(a)*rx*r,Math.sin(a)*ry*r,Math.cos(a)*dz] as Vec
    })
    const point=(k:number,r:number):Vec=>[center[0]+knots[k][0]*r,center[1]+knots[k][1]*r,center[2]+knots[k][2]*r+.10*(1-r*r)]
    function strand(a:Vec,b:Vec,droop:number) {
      const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.016)
      for(let j=0;j<=count;j++) {
        const t=j/count, sag=Math.sin(Math.PI*t)*droop
        s.dot([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag,a[2]+(b[2]-a[2])*t+sag],
          [0,.38,1],.0115,pigment([0x626886,webTint],.52+random()*.30),1,.25)
      }
    }
    for(let i=0;i<spokes;i++) {
      strand(point(i,0),point(i,1),.027)
      for(let ring=1;ring<7;ring++) strand(point(i,ring/7),point((i+1)%spokes,ring/7),.018*ring/7)
    }
  }
  web([-.80,1.64,-3.27],1.27,1.06,.40,.09)
  web([1.98,1.51,-2.51],.82,.74,.36,.33)
  web([-2.29,.74,-2.06],.76,.56,-.52,.19)

  for (const [cx,cz] of [[-2.87,-1.53],[-2.15,-3.53],[2.87,-.92],[2.67,-2.40]]) {
    for(let j=0;j<7;j++) {
      const x=cx+(random()-.5)*.53,z=cz+(random()-.5)*.45
      const h=.095+random()*.19,r=.038+random()*.057
      s.rod([x,-.086,z],[x+.026,h-.065,z],.017,0x798582,.021)
      s.oval([x+.026,h-.075,z],[r,r*.50,r],pigment([0x326c7d,0x95ead7],.5+random()*.41),.019)
    }
  }
  for (const x of [-1.78,1.52]) {
    for(let j=0;j<5;j++) {
      const r=.082+random()*.048
      s.oval([x+(random()-.5)*.48,r-.10,-3.17+(random()-.5)*.42],[r*.73,r*1.55,r*.78],
        pigment([0x595775,0xba9cae],.45+random()*.43),.030)
    }
  }

  for (const [i,[x,z]] of seaBuoyPositions.entries()) {
    block([x,-.043,z],[.52,.16,.50],basalt,0,.041)
    block([x,.171,z],[.30,.29,.29],slate,0,.039)
    block([x,.34,z],[.40,.07,.39],quartz,0,.035)
    s.shape=0
    s.oval([x,.54,z],[.115,.155,.115],i === 0 ? 0xffc683 : 0x9ddedf,.023)
    s.shape=1
    for (const dx of [-.123,.123]) for (const dz of [-.123,.123])
      s.rod([x+dx,.37,z+dz],[x+dx,.69,z+dz],.023,0x776b77,.025)
    block([x,.69,z],[.34,.075,.34],quartz,0,.029)
    block([x,.754,z],[.213,.065,.21],slate,0,.027)
  }
  return s.finish(1)
}

let cavern: ReturnType<typeof buildCavern> | undefined
export function SpiderCavern({ arrivalAt, chestAt, reducedMotion }: {
  arrivalAt?: number; chestAt?: number; reducedMotion: boolean
}) {
  const ground = useRef<Group>(null)
  useFrame(() => {
    if (!ground.current) return
    const now = performance.now()
    const landing = spiderTremor((now - (arrivalAt ?? -Infinity)) / 1000 - spiderArrival.land)
    const chest = spiderTremor((now - (chestAt ?? -Infinity)) / 1000 - spiderDefeat.chestLand) * .55
    const shake = reducedMotion ? 0 : landing + chest
    ground.current.position.set(shake * .032, -Math.abs(shake) * .05, 0)
    ground.current.rotation.z = shake * .009
  })
  const receiver = useMemo(() => {
    const geometry = new CircleGeometry(1, 96)
    geometry.scale(seaRadii[0] - .035, seaRadii[1] - .035, 1)
    geometry.rotateX(-Math.PI / 2)
    // The thin receiving plane is above the shallow stone surface and below the stone props.
    return geometry
  }, [])
  useEffect(() => () => receiver.dispose(), [receiver])
  return <group ref={ground}>
    <GaussianActor name="Varjolukin seittiluola" data={cavern ??= buildCavern()} position={origin}
      scale={1} sample={still} sea solidSurface artLayer="table" lights={caveLights} />
    <mesh name="Seittiluolan varjoja vastaanottava taso" geometry={receiver} position-y={-.079}
      receiveShadow renderOrder={3}>
      <shadowMaterial transparent opacity={.49} depthWrite={false} />
    </mesh>
  </group>
}
