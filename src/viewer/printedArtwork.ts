import { artPath, type Card } from '../cards/card'
import { imageWindow, landscapeWindow, portraitRectFor } from '../cards/face'

const cache = new Map<string, HTMLImageElement>()

function loadImage(url: string, onLoad: () => void) {
  let img = cache.get(url)
  if (!img) {
    img = new Image()
    img.src = url
    cache.set(url, img)
  }
  if (img.complete) return img.naturalWidth > 0 ? img : null
  img.addEventListener('load', onLoad, { once: true })
  return null
}

export function paintPrintedArtwork(ctx: CanvasRenderingContext2D, card: Card, onLoad: () => void, pan = { x: 0, y: 0 }) {
  const { x, y, width, height } = imageWindow
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.clip()
  ctx.fillStyle = '#120b1f'
  ctx.fillRect(x, y, width, height)
  const background = loadImage(`${artPath}/bg-${card.background}.png`, onLoad)
  const portrait = loadImage(card.art.portrait, onLoad)
  if (background) {
    const box = landscapeWindow
    ctx.drawImage(background, box.x - pan.x * .27, box.y - pan.y * .24, box.width, box.height)
  }
  if (portrait) {
    const box = portraitRectFor(card.name)
    ctx.drawImage(portrait, box.x + pan.x, box.y + pan.y, box.width, box.height)
  }
  ctx.restore()
}
