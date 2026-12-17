import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { LinearFilter, TextureLoader, Vector3, type Mesh, type Texture } from 'three'
import type { PatchFxSpec } from '../../cards/skillEffects'
import { playerSocket } from '../playerSockets'
import { clipFor, clips, lifetime, playerSpell } from './catalog'
import { drawSpell } from './cast'
import { shotTime } from './actors'
import { StrokeLayer } from './StrokeLayer'
import { AtlasBatch } from './AtlasBatch'
import atlasUrl from './rustlab.webp'

const capacity = 32
const vertexShader = `
  attribute vec4 frames;
  attribute vec2 mixGain;
  varying vec4 vFrames;
  varying vec2 vMixGain;
  void main() {
    vFrames = frames;
    vMixGain = mixGain;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }`
const fragmentShader = `
  uniform sampler2D sheet;
  varying vec4 vFrames;
  varying vec2 vMixGain;
  void main() {
    vec3 a = texture2D(sheet,vFrames.xy).rgb;
    vec3 b = texture2D(sheet,vFrames.zw).rgb;
    vec2 p = fract(vFrames.xy*24.0)-0.5;
    float fade = 1.0-smoothstep(0.39,0.54,length(p));
    vec3 light = pow(mix(a,b,vMixGain.x),vec3(2.0)) * vMixGain.y * fade;
    // Convert the emissive black matte to premultiplied RGBA. A black
    // background must contribute no coverage on a transparent OBS canvas.
    float peak = max(light.r,max(light.g,light.b));
    gl_FragColor = vec4(light, min(1.0,peak*1.16));
  }`

// The texture never blocks the actor Suspense boundary. The brush remains
// available during loading and if decoding fails.
function useSheet() {
  const uniforms = useMemo(() => ({sheet:{value:null as Texture | null}}), [])
  useEffect(() => {
    let mounted = true
    const texture = new TextureLoader().load(atlasUrl, map => {
      if (!mounted) return
      map.flipY = map.generateMipmaps = false
      map.minFilter = map.magFilter = LinearFilter
      uniforms.sheet.value = map
    })
    return () => { mounted = false; uniforms.sheet.value = null; texture.dispose() }
  }, [uniforms])
  return uniforms
}

type Cast = { started: number; synced?: boolean; launch?: Vector3 }

export function PlayerCasts({ effects, reducedMotion }: { effects: PatchFxSpec[]; reducedMotion: boolean }) {
  const active = useMemo(() => new Map<string,Cast>(), [])
  const atlas = useMemo(() => new AtlasBatch(capacity), [])
  const mesh = useRef<Mesh>(null)
  const uniforms = useSheet()
  useEffect(() => () => atlas.dispose(),[atlas])
  useLayoutEffect(() => {
    for (const id of active.keys()) if (!effects.some(fx => fx.id === id)) active.delete(id)
    for (const fx of effects) {
      if (!active.has(fx.id) && playerSpell(fx)) active.set(fx.id, { started: performance.now() })
    }
  }, [active, effects])
  return <>
    <mesh ref={mesh} name="Rust Lab · player casts" geometry={atlas} renderOrder={41} frustumCulled={false} raycast={() => {}}>
      <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
        transparent premultipliedAlpha toneMapped={false} depthWrite={false} depthTest={false} />
    </mesh>
    <StrokeLayer name="Player casts" triangles={capacity*320} draw={(b, now, scene) => {
      atlas.reset()
      for (let i=Math.max(0,effects.length-capacity);i<effects.length;i++) {
        const fx=effects[i], state=active.get(fx.id)
        if (!state) continue
        const spell=playerSpell(fx)
        if (!spell) continue
        if (!state.synced) {
          state.started=shotTime(scene,fx) ?? state.started
          state.synced=true
        }
        const age=(now-(fx.startedAt ?? state.started))*(fx.speed ?? 1)
        const t=age/(1000*lifetime(spell,fx))
        if (t<0 || t>=1) continue
        let from: Vector3 | undefined
        if (fx.from && fx.to) {
          const socket=fx.sourceSlot ? playerSocket(scene,fx.sourceSlot) : undefined
          if (socket?.releaseReady && !fx.beam) state.launch ??= socket.release.clone()
          from=state.launch ?? socket?.muzzle ?? b.point(...fx.from)
        }
        const target=fx.to ?? fx.position
        if (!target) continue
        const o=b.point(...target), pose=reducedMotion ? .52 : t
        const size=fx.size==='large' ? 1.24 : 1
        b.opacity=reducedMotion ? .83 : Math.min(1,t*17,(1-t)*(from ? 12 : 3.8))
        if (uniforms.sheet.value) {
          // Secondary shock fronts start at contact, not during the wind-up.
          const impact = spell==='cinders' || spell==='frost'
          const phase = impact ? (pose-.395)/.605 : pose
          if (phase>=0) atlas.paint(b,clips.indexOf(clipFor(spell,fx)),spell,phase,o,from,size)
          // Keep the 3D silhouettes (arrow/tines, beam, ink, falling meteor)
          // legible. Elsewhere let the original shader animation lead.
          if (spell!=='punch' && spell!=='sword' && spell!=='reap' && spell!=='bash' && spell!=='arrow' && spell!=='beam' && spell!=='tines' && spell!=='meteor') {
            b.opacity *= from ? .38 : .47
          }
        }
        drawSpell(b,spell,fx.palette ?? 'arcane',pose,o,from,size)
      }
      atlas.finish()
      if (mesh.current) mesh.current.visible = atlas.drawRange.count > 0
    }} />
  </>
}
