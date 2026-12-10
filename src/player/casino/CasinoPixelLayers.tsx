// Renders the casino in two separately pixelated layers: the hall behind, and the game machines
// (slot machine, roulette and dealer) on top. Each layer has its own pixel size, dither, brightness
// and saturation, so the hall can be chunkier than the machines the player reads.
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Color, HalfFloatType, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget,
  type Group, type Object3D,
} from 'three'
import type { CasinoLayerTuning } from './casinoHallSettings'

export const HALL_LAYER = 1
export const GAMES_LAYER = 2

/** Puts every object below it on the given render layers (it stays on layer 0 for pointer events). */
export function CasinoLayer({ layers, children }: { layers: number[]; children: ReactNode }) {
  const group = useRef<Group>(null)
  const mask = layers.reduce((bits, layer) => bits | (1 << layer), 1)
  useFrame(() => {
    group.current?.traverse((object: Object3D) => { object.layers.mask |= mask })
  }, -1)
  return <group ref={group}>{children}</group>
}

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uHall;
uniform sampler2D uGames;
uniform vec2 uHallSize;
uniform vec2 uGamesSize;
uniform vec4 uHallTone;
uniform vec4 uGamesTone;
varying vec2 vUv;

float bayer4(vec2 p) {
  vec2 c = mod(floor(p), 4.0);
  int i = int(c.x + c.y * 4.0);
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i]) + 0.5) / 16.0;
}

vec3 tone(vec3 linear, vec4 settings, vec2 texel) {
  vec3 col = linearToOutputTexel(vec4(max(linear, vec3(0.0)), 1.0)).rgb * settings.x;
  float grey = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(grey), col, settings.y);
  if (settings.z > 0.001) {
    // Ordered dither with fewer colour steps as the slider rises.
    float levels = mix(48.0, 7.0, settings.z);
    col = floor(col * levels + bayer4(texel)) / levels;
  }
  return clamp(col, 0.0, 1.0);
}

void main() {
  vec4 hall = texture2D(uHall, vUv);
  vec4 games = texture2D(uGames, vUv);
  vec3 back = tone(hall.rgb, uHallTone, vUv * uHallSize);
  // The machine layer is premultiplied: opaque splats replace the hall, additive glows add to it.
  float cover = clamp(games.a, 0.0, 1.0);
  vec3 front = tone(games.rgb, uGamesTone, vUv * uGamesSize);
  gl_FragColor = vec4(min(back * (1.0 - cover) + front, vec3(1.0)), 1.0);
}
`

function target() {
  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true })
  rt.texture.minFilter = rt.texture.magFilter = NearestFilter
  rt.texture.generateMipmaps = false
  return rt
}

function layerSize(css: number, dpr: number, pixelSize: number) {
  return pixelSize <= 1.01 ? Math.max(1, Math.round(css * dpr)) : Math.max(1, Math.round(css / pixelSize))
}

const toneOf = (tuning: CasinoLayerTuning, out: number[]) => {
  out[0] = tuning.brightness
  out[1] = tuning.saturation
  out[2] = tuning.dither
  return out
}

export function CasinoPixelLayers({ hall, games, background }: { hall: CasinoLayerTuning; games: CasinoLayerTuning; background: string }) {
  const { gl, size, viewport, invalidate } = useThree()
  const settings = useRef({ hall, games, background: new Color(background) })
  useLayoutEffect(() => {
    settings.current = { hall, games, background: new Color(background) }
    invalidate()
  }, [hall, games, background, invalidate])

  const pass = useMemo(() => {
    const hallTarget = target()
    const gamesTarget = target()
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: {
        uHall: { value: hallTarget.texture },
        uGames: { value: gamesTarget.texture },
        uHallSize: { value: new Vector2(1, 1) },
        uGamesSize: { value: new Vector2(1, 1) },
        uHallTone: { value: [1, 1, 0, 0] },
        uGamesTone: { value: [1, 1, 0, 0] },
      },
    })
    const quad = new Mesh(new PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    const scene = new Scene()
    scene.add(quad)
    return { hallTarget, gamesTarget, material, quad, scene, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) }
  }, [])
  useEffect(() => () => {
    pass.hallTarget.dispose()
    pass.gamesTarget.dispose()
    pass.material.dispose()
    pass.quad.geometry.dispose()
  }, [pass])

  useFrame(({ scene, camera }) => {
    const { hall: hallTuning, games: gamesTuning, background: clear } = settings.current
    const dpr = viewport.dpr
    const hallW = layerSize(size.width, dpr, hallTuning.pixelSize)
    const hallH = layerSize(size.height, dpr, hallTuning.pixelSize)
    const gamesW = layerSize(size.width, dpr, gamesTuning.pixelSize)
    const gamesH = layerSize(size.height, dpr, gamesTuning.pixelSize)
    if (pass.hallTarget.width !== hallW || pass.hallTarget.height !== hallH) pass.hallTarget.setSize(hallW, hallH)
    if (pass.gamesTarget.width !== gamesW || pass.gamesTarget.height !== gamesH) pass.gamesTarget.setSize(gamesW, gamesH)

    const background = scene.background
    const mask = camera.layers.mask
    const autoClear = gl.autoClear
    const previousClear = gl.getClearColor(new Color())
    const previousAlpha = gl.getClearAlpha()
    scene.background = null
    gl.autoClear = false

    gl.setRenderTarget(pass.hallTarget)
    gl.setClearColor(clear, 1)
    gl.clear(true, true, true)
    camera.layers.set(HALL_LAYER)
    gl.render(scene, camera)

    gl.setRenderTarget(pass.gamesTarget)
    gl.setClearColor(0x000000, 0)
    gl.clear(true, true, true)
    camera.layers.set(GAMES_LAYER)
    gl.render(scene, camera)

    camera.layers.mask = mask
    scene.background = background
    const u = pass.material.uniforms
    u.uHallSize.value.set(hallW, hallH)
    u.uGamesSize.value.set(gamesW, gamesH)
    toneOf(hallTuning, u.uHallTone.value)
    toneOf(gamesTuning, u.uGamesTone.value)
    gl.setRenderTarget(null)
    gl.setClearColor(previousClear, previousAlpha)
    gl.clear(true, true, true)
    gl.render(pass.scene, pass.camera)
    gl.autoClear = autoClear
  }, 1)
  return null
}
