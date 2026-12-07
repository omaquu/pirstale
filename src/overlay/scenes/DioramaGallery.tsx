import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BufferAttribute, BufferGeometry, NearestFilter } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { GaussianActor, type SplatLight } from '../GaussianActor'
import { DioramaFraming } from './DioramaFraming'
import { buildScene, scenes, seeded, type SceneId } from './scenes'
import './diorama.css'

const still = () => {}
const origin = [0,0,0] as const
const lights: Record<SceneId, readonly [SplatLight,SplatLight]> = {
  lahderauniot: [
    {position:[-2.7,4.0,2.1],color:'#ffdf9a',power:1.04,radius:8.1},
    {position:[2.1,1.05,-2.0],color:'#86c8eb',power:.73,radius:5.7},
  ],
  kuukappeli: [
    {position:[-1.6,2.65,-1.30],color:'#9de7ff',power:1.18,radius:5.5},
    {position:[.28,.94,-.77],color:'#ffb45c',power:.84,radius:3.27},
  ],
  neonkuja: [
    {position:[.03,1.82,-.96],color:'#f268ae',power:1.16,radius:3.75},
    {position:[2.27,2.51,.97],color:'#e4bf87',power:1.02,radius:4.89},
  ],
}

const tonePass = {
  uniforms: {tDiffuse:{value:null}},
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 source=texture2D(tDiffuse,vUv);
      vec3 value=pow(max(source.rgb,0.),vec3(1./2.2));
      vec2 p=mod(floor(gl_FragCoord.xy),2.);
      float d=(2.*p.x+3.*p.y-4.*p.x*p.y+0.5)/4.-.5;
      // Space the paint shades in display space while keeping the authored material hues.
      vec3 snapped=floor(value*28.+.5+d*.47)/28.;
      vec3 color=mix(value,max(vec3(0.),snapped),.68);
      gl_FragColor=vec4(pow(color,vec3(2.2)),source.a);
    }`,
}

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
    composer.addPass(new ShaderPass(tonePass))
    composer.addPass(new OutputPass())
    return composer
  },[gl,scene,camera])
  useEffect(() => {
    const scale=Math.min(1,768/size.width,540/size.height)
    output.setSize(Math.max(1,Math.round(size.width*scale)),Math.max(1,Math.round(size.height*scale)))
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
        <GaussianActor name={scene.title} data={model} position={origin} scale={1} sample={still}
          sea solidSurface lights={lights[scene.id]} dither={0} artLayer={false} />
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
