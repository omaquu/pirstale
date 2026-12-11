// Textures for the Kasino's sharp text (roulette numbers, Onnenpotti reels and labels, pay table).
// They stay sharp at pixel size 1; above it they are redrawn at a lower resolution with hard pixels,
// so the Dev setting "Tekstien pikselikoko" can pixelate them apart from the splat layers.
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three'

/** A texture from a canvas, pixelated by `pixelSize` screen-ish pixels (1 = sharp). */
export function sharpTexture(source: HTMLCanvasElement, pixelSize = 1, detail = 1) {
  let canvas = source
  const factor = Math.max(1, pixelSize) * detail
  if (pixelSize > 1) {
    canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(source.width / factor))
    canvas.height = Math.max(1, Math.round(source.height / factor))
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  if (pixelSize > 1) {
    texture.magFilter = NearestFilter
    texture.minFilter = NearestFilter
    texture.generateMipmaps = false
  } else {
    texture.anisotropy = 8
  }
  return texture
}
