import { useEffect, useRef } from 'react'

const art = `${import.meta.env.BASE_URL}cards/market/raid-lobby`
const backdropStyle = { backgroundImage: `url('${art}.webp')` }
let shadedBackdrop: Promise<HTMLCanvasElement | null> | undefined

async function loadImage(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  return image
}

function depthLighting(depth: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const width = 168
  const height = Math.round(width * depth.naturalHeight / depth.naturalWidth)
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null

  context.imageSmoothingQuality = 'high'
  context.drawImage(depth, 0, 0, width, height)
  const samples = context.getImageData(0, 0, width, height).data
  const lighting = context.createImageData(width, height)
  const depthAt = (x: number, y: number) => {
    const column = Math.max(0, Math.min(width - 1, x))
    const row = Math.max(0, Math.min(height - 1, y))
    return samples[(row * width + column) * 4]
  }

  // Sample broad slopes so outlines in the depth map do not emboss the original artwork.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const slopeX = depthAt(x + 4, y) - depthAt(x - 4, y)
      const slopeY = depthAt(x, y + 4) - depthAt(x, y - 4)
      const shade = Math.max(64, Math.min(196, 128 + slopeX * .16 + slopeY * .24 + (depthAt(x, y) - 96) * .13))
      const offset = (y * width + x) * 4
      lighting.data[offset] = lighting.data[offset + 1] = lighting.data[offset + 2] = shade
      lighting.data[offset + 3] = 255
    }
  }
  context.putImageData(lighting, 0, 0)
  return canvas
}

async function renderBackdrop() {
  const [image, depth] = await Promise.all([loadImage(`${art}.webp`), loadImage(`${art}-depth.webp`)])
  const lighting = depthLighting(depth)
  if (!lighting) return null

  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(image, 0, 0)
  context.globalCompositeOperation = 'soft-light'
  context.globalAlpha = .46
  context.imageSmoothingQuality = 'high'
  context.drawImage(lighting, 0, 0, canvas.width, canvas.height)
  return canvas
}

export default function BattleBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let active = true
    shadedBackdrop ??= renderBackdrop().catch(() => null)
    void shadedBackdrop.then(image => {
      const target = canvas.current
      if (!active || !image || !target) return
      target.width = image.width
      target.height = image.height
      target.getContext('2d')?.drawImage(image, 0, 0)
    })
    return () => { active = false }
  }, [])

  return <div className="battle-backdrop" style={backdropStyle} aria-hidden="true">
    <canvas ref={canvas} />
  </div>
}
