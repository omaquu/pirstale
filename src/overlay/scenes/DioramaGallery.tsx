import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BufferAttribute, BufferGeometry, NearestFilter } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { GaussianActor } from '../GaussianActor'
import { DioramaFraming } from './DioramaFraming'
import { buildScene, scenes, seeded } from './scenes'
import './diorama.css'

const still = () => {}
const origin = [0,0,0] as const

function DioramaOutput() {
  const {gl,scene,camera,size} = useThree()
  const output = useMemo(() => {
    const composer = new EffectComposer(gl)
    for (const target of [composer.renderTarget1, composer.renderTarget2]) {
      target.texture.magFilter = NearestFilter
      target.texture.minFilter = NearestFilter
    }
    composer.setPixelRatio(1)
    composer.addPass(new RenderPass(scene,camera))
    composer.addPass(new OutputPass())
    return composer
  },[gl,scene,camera])
  useEffect(() => {
    const pixel = size.width < 600 ? 1.65 : 2.25
    output.setSize(Math.max(1,Math.round(size.width/pixel)),Math.max(1,Math.round(size.height/pixel)))
  },[output,size.width,size.height])
  useEffect(() => () => {
    output.passes.forEach(pass=>pass.dispose())
    output.dispose()
  },[output])
  useFrame(() => output.render(),1)
  return null
}

function Rain() {
  const rain = useMemo(() => {
    const random = seeded(487)
    const drops = Array.from({length: 175}, () => ({
      x: (random() - .5) * 5.18, z: (random() - .5) * 3.74,
      phase: random() * 3.8, speed: 2.4 + random() * 1.65,
    }))
    const geometry = new BufferGeometry()
    const positions = new Float32Array(drops.length * 6)
    geometry.setAttribute('position', new BufferAttribute(positions,3))
    return {drops,geometry,positions}
  },[])
  useEffect(() => () => rain.geometry.dispose(),[rain])
  useFrame(({clock}) => {
    for (const [i,drop] of rain.drops.entries()) {
      const y = 3.8 - (clock.elapsedTime * drop.speed + drop.phase) % 3.8
      rain.positions.set([drop.x+y*.11,y,drop.z,drop.x+y*.11+.022,y+.178,drop.z],i*6)
    }
    rain.geometry.attributes.position.needsUpdate = true
  })
  return <lineSegments geometry={rain.geometry} frustumCulled={false} renderOrder={8}>
    <lineBasicMaterial color="#b4a1d9" transparent opacity={.24} depthWrite={false} />
  </lineSegments>
}

export default function DioramaGallery({ selected }: {selected: string}) {
  const scene = scenes.find(entry => entry.id === selected) ?? scenes[0]
  const model = useMemo(() => buildScene(scene.id),[scene.id])
  const [orbit,setOrbit] = useState(false)
  const reduced = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches).current
  return <main className="diorama-page" style={{backgroundColor:scene.background}}>
    <header>
      <a href="?preview=1&arena=minotaurus&view=raid">Minotauruksen areena</a>
      <h1>{scene.title}</h1>
      <p>{scene.description}</p>
    </header>
    <div className="diorama-canvas">
      <Canvas key={scene.id} camera={{position:[5.6,4.35,6.65],fov:42,near:.06,far:36}}
        dpr={[1,1.35]} gl={{alpha:true,antialias:false,powerPreference:'high-performance'}}>
        <OrbitControls makeDefault enablePan={false} minDistance={4} maxDistance={15}
          minPolarAngle={.16} maxPolarAngle={Math.PI*.61} target={[0,.62,0]}
          autoRotate={orbit && !reduced} autoRotateSpeed={.65} />
        <DioramaFraming />
        <GaussianActor name={scene.title} data={model} position={origin} scale={1} sample={still} sea dither={.12} artLayer={false} />
        {scene.id === 'neonkuja' && !reduced && <Rain />}
        <DioramaOutput />
      </Canvas>
    </div>
    <footer>
      <nav aria-label="Kohtaukset">{scenes.map(entry => <a key={entry.id} href={'?preview=1&scene='+entry.id}
        aria-current={scene.id === entry.id ? 'page' : undefined}>{entry.title}</a>)}</nav>
      <button type="button" aria-pressed={orbit} onClick={() => setOrbit(value=>!value)}>Kierrä</button>
    </footer>
  </main>
}
