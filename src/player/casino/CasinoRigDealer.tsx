// A rigged 3D Gaussian dealer behind the roulette table: the Perusasu body recoloured from a photo,
// with swaying hair (and a tail), breathing idle, a wave when the player steps up to the table and a
// reach-and-flick when the wheel is spun. Also gives the shadow caster its joint positions.
import { use, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { GaussianActor } from '../../overlay/GaussianActor'
import { readPlayerScan } from '../../overlay/perusasuFit'
import { buildDealerModel, makeDealerPose, type DealerRigSpec } from './dealerRig'

const isDarkHair = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b < 0.25 && r < g * 1.4 + 0.03
const isRedHair = (r: number, g: number, b: number) => r > 0.3 && r > g * 1.6 && g > b * 1.15

/** The short-haired goth dealer (casino-dealer.webp). */
export const GOTH_RIG: DealerRigSpec = {
  image: 'casino-dealer.webp',
  eyes: [499, 122], chin: 207, faceHalf: 65, neck: 245,
  shoulders: [[650, 300], [370, 300]], elbows: [[755, 490], [265, 490]], wrists: [[870, 690], [150, 690]], hands: [[935, 790], [85, 790]],
  waist: 560, hips: [[575, 640], [445, 640]], knees: [[585, 1030], [440, 1030]], ankles: [[610, 1420], [400, 1420]], sole: 1515,
  hair: { box: [370, 10, 650, 255], long: false, isHair: isDarkHair },
  skirt: [592, 850], sleeves: 0.18, chest: 100,
}

/** The red-haired cat dealer (casino-dealer-cat.webp), with ears and a tail. */
export const CAT_RIG: DealerRigSpec = {
  image: 'casino-dealer-cat.webp',
  eyes: [516, 120], chin: 205, faceHalf: 55, neck: 260,
  shoulders: [[625, 305], [415, 305]], elbows: [[730, 485], [300, 485]], wrists: [[840, 665], [185, 665]], hands: [[925, 790], [100, 790]],
  waist: 530, hips: [[580, 640], [455, 640]], knees: [[585, 1030], [430, 1030]], ankles: [[615, 1420], [405, 1420]], sole: 1510,
  hair: { box: [290, 20, 740, 650], long: true, isHair: isRedHair },
  ears: [[415, 10, 480, 100], [545, 10, 605, 100]],
  skirt: [566, 800], chest: 20,
  tail: [140, 430, 250, 520],
}

const photos = new Map<string, Promise<ImageData>>()
function readPhoto(url: string) {
  let pending = photos.get(url)
  if (!pending) {
    pending = fetch(url).then(response => {
      if (!response.ok) throw new Error('Diilerin kuvan lataus epäonnistui.')
      return response.blob()
    }).then(blob => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(bitmap => {
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(bitmap, 0, 0)
      return ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    })
    pending.catch(() => photos.delete(url))
    photos.set(url, pending)
  }
  return pending
}

const models = new Map<DealerRigSpec, ReturnType<typeof buildDealerModel>>()

/** How strongly the wave and the spin play, from when they started (seconds, clock time). */
function envelope(start: number | undefined, now: number, attack: number, hold: number, release: number) {
  if (start === undefined) return 0
  const t = now - start
  if (t < 0 || t > attack + hold + release) return 0
  return MathUtils.smoothstep(t, 0, attack) * (1 - MathUtils.smoothstep(t, attack + hold, attack + hold + release))
}

export function CasinoRigDealer({ spec, position, scale, greet, spinning, onPose }: {
  spec: DealerRigSpec
  position: [number, number, number]
  scale: number
  /** True while the player is at the roulette table: she waves once when this turns on. */
  greet: boolean
  /** True while the wheel spins: she reaches out and flicks it. */
  spinning: boolean
  onPose?: (pose: Float32Array) => void
}) {
  const art = `${import.meta.env.BASE_URL}cards/market/`
  const base = use(readPlayerScan('original'))
  const photo = use(readPhoto(art + spec.image))
  const data = useMemo(() => {
    let model = models.get(spec)
    if (!model) models.set(spec, model = buildDealerModel(base, photo, spec))
    return model
  }, [base, photo, spec])
  const pose = useMemo(() => makeDealerPose(), [])
  const timing = useRef({ greet: undefined as number | undefined, spin: undefined as number | undefined, now: 0 })
  const move = useMemo(() => ({ wave: 0, spin: 0, walk: 0 }), [])
  useEffect(() => { if (greet) timing.current.greet = timing.current.now + 0.35 }, [greet])
  useEffect(() => { if (spinning) timing.current.spin = timing.current.now }, [spinning])
  useFrame(({ clock }) => { timing.current.now = clock.elapsedTime })
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  return <GaussianActor name="Diileri" data={data} position={position} scale={scale} solidSurface artLayer={false}
    sample={(target, time) => {
      const t = still ? 0 : time
      move.wave = envelope(timing.current.greet, time, 0.45, 1.9, 0.5)
      move.spin = envelope(timing.current.spin, time, 0.35, 0.25, 0.6)
      pose(t, move, target)
      onPose?.(target)
    }} />
}
