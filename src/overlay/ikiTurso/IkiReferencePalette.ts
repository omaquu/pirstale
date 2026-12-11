import { Data3DTexture, NearestFilter, NoColorSpace, RGBAFormat, UnsignedByteType } from 'three'

// Asset palette from Iki-Turso.html, Space revision 12, including its sea swatches.
const swatches = [
  0x111B1A, 0x151F1D, 0x1B2624, 0x22302A, 0x283731, 0x303F37, 0x394940, 0x455448,
  0x526157, 0x192726, 0x233434, 0x2B3D3F, 0x33474B, 0x3C5458, 0x4B6263, 0x5D7270,
  0x70827A, 0x8C9786, 0x262B25, 0x303327, 0x393E2C, 0x444936, 0x50583B, 0x5D6645,
  0x6A744B, 0x79825C, 0x8E9066, 0x2C2922, 0x363026, 0x423A2E, 0x514735, 0x60533E,
  0x706149, 0x827252, 0x95865F, 0xA69874, 0xB9A67D, 0xCBBB8F, 0xDACA9E, 0xE5D7AC,
  0xF2E5BE, 0xFFEFD0, 0xFFD98D, 0xF0B968, 0xDE9757, 0x193445, 0x26475B, 0x31576B,
  0x3F6B83, 0x4C829A, 0x599BB5, 0x76B8CE, 0x94CAD9, 0xB7E1E9, 0xD3F8F2, 0x3F6050,
  0x4F775B, 0x60876B, 0x6E9C79, 0x7DB384, 0x9ACE94, 0xACF2AB, 0xD9F4B9, 0x0D1526,
  0x101B2D, 0x152036, 0x192841, 0x20324B, 0x263957, 0x304767, 0x3A5374, 0x4B6986,
  0x4D3025, 0x65402D, 0x7F4B30, 0x95583A, 0xAC6742, 0xBE794D, 0xD38F55, 0xE4A167,
  0x142234, 0x192B3A, 0x21394A, 0x29485A, 0x2D5366, 0x376476, 0x467588, 0x658E9B,
  0x8DB6BC, 0xA5C7C8, 0x3C334D, 0x55435B, 0x6A4E61, 0x8C5A68, 0xA96D6A, 0xC48579,
].map(color => [color >> 16, (color >> 8) & 255, color & 255] as const)

const size = 32

let paletteValues: Uint8Array<ArrayBuffer> | undefined

function buildPaletteValues() {
  const values = new Uint8Array(size ** 3 * 4)
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const red = r * 255 / (size - 1)
        const green = g * 255 / (size - 1)
        const blue = b * 255 / (size - 1)
        let closest = swatches[0], minDistance = Infinity
        for (const swatch of swatches) {
          const dr = red - swatch[0], dg = green - swatch[1], db = blue - swatch[2]
          const distance = .95 * dr * dr + 1.23 * dg * dg + .72 * db * db
          if (distance < minDistance) {
            minDistance = distance
            closest = swatch
          }
        }
        const offset = (r + g * size + b * size * size) * 4
        values[offset] = closest[0]
        values[offset + 1] = closest[1]
        values[offset + 2] = closest[2]
        values[offset + 3] = 255
      }
    }
  }

  return values
}

export function createIkiReferencePalette() {
  paletteValues ??= buildPaletteValues()
  const texture = new Data3DTexture(paletteValues, size, size, size)
  texture.format = RGBAFormat
  texture.type = UnsignedByteType
  texture.colorSpace = NoColorSpace
  texture.minFilter = texture.magFilter = NearestFilter
  texture.needsUpdate = true
  return texture
}
