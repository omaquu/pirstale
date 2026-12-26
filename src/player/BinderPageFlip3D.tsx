import { paintUnitPrint } from '../viewer/PackKatko43'
import type { UnitPocket } from './UnitAlbum'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { equipmentArt, equipmentBackdrop, hasGeneratedEquipmentArt, usesContainedEquipmentArt, usesWideEquipmentArt } from '../cards/artUrls'
import { elements, type Card } from '../cards/card'
import { effectiveItemStats, itemPerkText, itemTier, rarity, slotLabels } from '../cards/equipment.mjs'
import { faceSize, imageWindow, paintCardSurface, paintFace } from '../cards/face'
import { cardWearLevels, cardWearSeed } from '../cards/wear'
import type { EquipmentItem } from '../viewer/EquipmentCardFace'

export type BinderFlipSlot = UnitPocket
  | {
      kind: 'hero'
      id: string
      name: string
      inBinderCount: number
      inInvCount: number
      card: Card
    }
  | {
      kind: 'gear'
      id: string
      name: string
      inBinderCount: number
      inInvCount: number
      item: EquipmentItem
    }

export type BinderFlipPageData = {
  slots: BinderFlipSlot[]
  title: string
  subtitle: string
  pageLabel: string
  actionLabel?: string
  actionDisabled?: boolean
}

export type BinderNormalizedRect = {
  x: number
  y: number
  w: number
  h: number
}

export type BinderPocketRect = {
  sleeve: BinderNormalizedRect
  card: BinderNormalizedRect
}

export type BinderFlipLayout = {
  leftPockets: BinderPocketRect[]
  rightPockets: BinderPocketRect[]
}

let audioCtx: AudioContext | null = null

/** Crisp papery page-turn swish + soft leather settle thump via Web Audio API. */
export function playBinderPageFlipSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') void audioCtx.resume()

    const now = audioCtx.currentTime
    const dur = 0.42
    const sampleRate = audioCtx.sampleRate
    const length = Math.floor(sampleRate * dur)
    const buffer = audioCtx.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)

    // Pink-ish noise for realistic heavy archival paper rustle
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.997 * b0 + white * 0.029
      b1 = 0.985 * b1 + white * 0.032
      b2 = 0.950 * b2 + white * 0.048
      data[i] = (b0 + b1 + b2 + white * 0.16) * 0.65
    }

    const noise = audioCtx.createBufferSource()
    noise.buffer = buffer

    // Bandpass filter sweeping up during page lift, then softening on settle
    const filter = audioCtx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.setValueAtTime(1.15, now)
    filter.frequency.setValueAtTime(750, now)
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16)
    filter.frequency.exponentialRampToValueAtTime(620, now + dur)

    const gain = audioCtx.createGain()
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.24, now + 0.09)
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.24)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(audioCtx.destination)
    noise.start(now)
    noise.stop(now + dur + 0.02)

    // Subtle soft leather/paper page landing thump at ~0.34s
    const thump = audioCtx.createOscillator()
    const thumpGain = audioCtx.createGain()
    thump.type = 'sine'
    thump.frequency.setValueAtTime(135, now + 0.31)
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.42)
    thumpGain.gain.setValueAtTime(0.0001, now + 0.31)
    thumpGain.gain.linearRampToValueAtTime(0.09, now + 0.33)
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.43)
    thump.connect(thumpGain)
    thumpGain.connect(audioCtx.destination)
    thump.start(now + 0.31)
    thump.stop(now + 0.44)
  } catch {
    // Ignore audio errors when autoplay/audio context is restricted
  }
}

const imageCache = new Map<string, HTMLImageElement>()
const imageListeners = new Map<string, Set<() => void>>()

function getOrLoadImage(url: string, onReady?: () => void): HTMLImageElement | null {
  if (!url) return null
  const existing = imageCache.get(url)
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing
    if (onReady) {
      let set = imageListeners.get(url)
      if (!set) {
        set = new Set()
        imageListeners.set(url, set)
      }
      set.add(onReady)
    }
    return null
  }
  const img = new Image()
  img.crossOrigin = 'anonymous'
  imageCache.set(url, img)
  if (onReady) {
    let set = imageListeners.get(url)
    if (!set) {
      set = new Set()
      imageListeners.set(url, set)
    }
    set.add(onReady)
  }
  img.onload = () => {
    const cbs = imageListeners.get(url)
    if (cbs) {
      imageListeners.delete(url)
      cbs.forEach((cb) => cb())
    }
  }
  img.onerror = () => {
    imageListeners.delete(url)
  }
  img.src = url
  return img.complete && img.naturalWidth > 0 ? img : null
}

/** Pre-warm an image into the page-flip cache (e.g. the leather book background). */
export function preloadBinderFlipImage(url: string) {
  getOrLoadImage(url)
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
) {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  if (iw <= 0 || ih <= 0) return
  const scale = Math.max(dw / iw, dh / ih) * zoom
  const sw = dw / scale
  const sh = dh / scale
  const sx = (iw - sw) / 2
  const sy = (ih - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  pad = 8,
) {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  if (iw <= 0 || ih <= 0) return
  const availW = Math.max(1, dw - pad * 2)
  const availH = Math.max(1, dh - pad * 2)
  const scale = Math.min(availW / iw, availH / ih)
  const rw = iw * scale
  const rh = ih * scale
  ctx.drawImage(img, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh)
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/)
  let line = ''
  let linesDrawn = 0
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(test).width > maxWidth && line) {
      linesDrawn++
      if (linesDrawn >= maxLines) {
        let clipped = line
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1)
        }
        ctx.fillText(`${clipped}…`, x, y)
        return y + lineHeight
      }
      ctx.fillText(line, x, y)
      y += lineHeight
      line = words[i]
    } else {
      line = test
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, y)
    y += lineHeight
  }
  return y
}

let sharedCardCanvas: HTMLCanvasElement | null = null
let sharedFrameCanvas: HTMLCanvasElement | null = null

function getScratchCanvases() {
  if (!sharedCardCanvas) {
    sharedCardCanvas = document.createElement('canvas')
    sharedCardCanvas.width = faceSize.width
    sharedCardCanvas.height = faceSize.height
  }
  if (!sharedFrameCanvas) {
    sharedFrameCanvas = document.createElement('canvas')
    sharedFrameCanvas.width = faceSize.width
    sharedFrameCanvas.height = faceSize.height
  }
  return { cardCanvas: sharedCardCanvas, frameCanvas: sharedFrameCanvas }
}

function renderHeroSlotCanvas(card: Card, onImageReady: () => void): HTMLCanvasElement {
  const { cardCanvas, frameCanvas } = getScratchCanvases()
  const cctx = cardCanvas.getContext('2d')!
  const fctx = frameCanvas.getContext('2d')!
  const W = faceSize.width
  const H = faceSize.height

  cctx.clearRect(0, 0, W, H)
  cctx.save()
  cctx.beginPath()
  cctx.roundRect(4, 4, W - 8, H - 8, 22)
  cctx.clip()

  cctx.fillStyle = '#17121c'
  cctx.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)

  const portraitImg = getOrLoadImage(card.art.portrait, onImageReady)
  if (portraitImg) {
    cctx.save()
    cctx.beginPath()
    cctx.rect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    cctx.clip()
    drawCoverImage(cctx, portraitImg, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, 1.04)
    cctx.restore()
  }

  const wear = cardWearLevels(card.condition).scratchWear
  const seed = cardWearSeed(card.wearId)
  paintFace(fctx, card, 0, wear, undefined, seed)
  cctx.drawImage(frameCanvas, 0, 0)
  cctx.restore()
  return cardCanvas
}

function renderGearSlotCanvas(rawItem: EquipmentItem, onImageReady: () => void): HTMLCanvasElement {
  const { cardCanvas, frameCanvas } = getScratchCanvases()
  const cctx = cardCanvas.getContext('2d')!
  const fctx = frameCanvas.getContext('2d')!
  const W = faceSize.width
  const H = faceSize.height

  const item = (effectiveItemStats(rawItem) ?? rawItem) as EquipmentItem
  const grade = rarity(item.id)
  const tier = itemTier(item.id)
  const tierId = tier.tier
  const artUrl = equipmentArt(item.image, item.id)
  const illustrated = hasGeneratedEquipmentArt(item.image, item.id)
  const wide = usesWideEquipmentArt(item.image, item.id)
  const contained = usesContainedEquipmentArt(item.image, item.id)

  cctx.clearRect(0, 0, W, H)
  cctx.save()
  cctx.beginPath()
  cctx.roundRect(4, 4, W - 8, H - 8, 22)
  cctx.clip()

  // Art window background + equipment artwork
  cctx.save()
  cctx.beginPath()
  cctx.rect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
  cctx.clip()
  cctx.fillStyle = '#100e19'
  cctx.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)

  if (!illustrated) {
    const bgImg = getOrLoadImage(equipmentBackdrop(item.element, item.id), onImageReady)
    if (bgImg) {
      drawCoverImage(cctx, bgImg, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, 1)
      cctx.fillStyle = 'rgba(16, 14, 25, 0.28)'
      cctx.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
    }
  }

  const artImg = getOrLoadImage(artUrl, onImageReady)
  if (artImg) {
    if (contained) {
      drawContainImage(cctx, artImg, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, 0)
    } else if (illustrated) {
      drawCoverImage(cctx, artImg, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, wide ? 1.02 : 1.12)
    } else {
      drawContainImage(cctx, artImg, imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, 14)
    }
  }
  cctx.restore()

  // Painted card stock surface (frame + rarity tint + art aperture cutout)
  paintCardSurface(fctx, { grade, tierId })
  cctx.drawImage(frameCanvas, 0, 0)

  // Header: slot label + element + bold Georgia card title
  const padX = imageWindow.x + 10
  const maxTextW = imageWindow.width - 20
  cctx.font = '600 20px system-ui, -apple-system, sans-serif'
  cctx.textBaseline = 'top'
  cctx.textAlign = 'left'
  cctx.fillStyle = '#ddccdf'
  cctx.fillText(slotLabels[item.slot], padX, 26)
  cctx.textAlign = 'right'
  cctx.fillStyle = tier.color
  cctx.fillText(elements[item.element].label, W - padX, 26)

  cctx.textAlign = 'left'
  cctx.font = 'bold 31px Georgia, serif'
  cctx.fillStyle = '#fcf3ff'
  drawWrappedText(cctx, item.label, padX, 53, maxTextW, 32, 2)

  // Details block below art window (y = 432 .. 696)
  let cy = 434
  cctx.font = '600 23px system-ui, -apple-system, sans-serif'
  cctx.fillStyle = '#e7d7ee'
  cctx.textAlign = 'left'
  cctx.fillText(`Hyökk. +${item.attack}`, padX, cy)
  cctx.textAlign = 'right'
  cctx.fillText(`Suoja +${item.shield}`, W - padX, cy)
  cy += 34

  cctx.textAlign = 'left'
  if (item.slot === 'weapon') {
    const bonus = item.heal > 0
      ? ` · Par. +${item.heal}`
      : item.vitality > 0
        ? ` · HP +${item.vitality}`
        : item.critical > 0
          ? ` · Kritti +${item.critical}%`
          : ''
    cctx.font = 'italic 20px Georgia, serif'
    cctx.fillStyle = '#d6c1e4'
    cctx.fillText(`${item.role}${bonus}`, padX, cy)
    cy += 28
  } else if (grade !== 'regular') {
    cctx.font = 'italic 20px Georgia, serif'
    cctx.fillStyle = grade === 'unique' ? '#95eef2' : '#f4cf7e'
    cctx.fillText(grade === 'unique' ? 'Uniikki' : 'Legendaarinen', padX, cy)
    cy += 28
  }

  const { bonuses, drawbacks } = itemPerkText(item.id)
  if (bonuses.length > 0) {
    cctx.font = '600 18px system-ui, -apple-system, sans-serif'
    cctx.fillStyle = '#f2dfa8'
    const text = bonuses[0].startsWith('Ryhmä') || bonuses[0].startsWith('Passiivinen') || bonuses[0].startsWith('Jokainen')
      ? bonuses[0]
      : `Passiivinen buffi: ${bonuses[0]}`
    cy = drawWrappedText(cctx, text, padX, cy, maxTextW, 22, 2) + 4
  }
  if (drawbacks.length > 0 && cy < 580) {
    cctx.font = '600 17px system-ui, -apple-system, sans-serif'
    cctx.fillStyle = '#e89ca8'
    cy = drawWrappedText(cctx, `Haitta: ${drawbacks[0]}`, padX, cy, maxTextW, 21, 1) + 4
  }
  if ('lore' in item && item.lore && cy < 640) {
    cctx.font = 'italic 17px Georgia, serif'
    cctx.fillStyle = '#cab7d8'
    drawWrappedText(cctx, item.lore, padX, cy + 4, maxTextW, 21, 3)
  }

  cctx.font = '600 17px system-ui, -apple-system, sans-serif'
  cctx.fillStyle = '#cbb7da'
  cctx.fillText(slotLabels[item.slot], padX, 678)

  cctx.restore()
  return cardCanvas
}

function buildFallbackPockets(side: 'left' | 'right'): BinderPocketRect[] {
  const padOuter = 0.04
  const padSpine = 0.075
  const left = side === 'left' ? padOuter : padSpine
  const right = side === 'left' ? padSpine : padOuter
  const top = 0.088
  const bottom = 0.068
  const gapX = 0.016
  const gapY = 0.048
  const cellW = (1 - left - right - gapX * 3) / 4
  const cellH = (1 - top - bottom - gapY * 2) / 3
  const out: BinderPocketRect[] = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const sx = left + col * (cellW + gapX)
      const sy = top + row * (cellH + gapY)
      const cardPadX = cellW * 0.036
      const cardPadTop = cellH * 0.042
      const cardPadBot = cellH * 0.024
      out.push({
        sleeve: { x: sx, y: sy, w: cellW, h: cellH },
        card: {
          x: sx + cardPadX,
          y: sy + cardPadTop,
          w: cellW - cardPadX * 2,
          h: cellH - cardPadTop - cardPadBot,
        },
      })
    }
  }
  return out
}

function paintBinderPageCanvas(
  sctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  side: 'left' | 'right',
  pageData: BinderFlipPageData,
  pockets: BinderPocketRect[] | undefined,
  bookImg: HTMLImageElement | null,
  onImageReady: () => void,
) {
  sctx.clearRect(0, 0, W, H)

  // 1. Full open leather binder page texture cropped from ui-v2-binder-book.jpg
  if (bookImg && bookImg.naturalWidth > 0) {
    const iw = bookImg.naturalWidth
    const ih = bookImg.naturalHeight
    const srcX = side === 'right' ? iw * 0.504 : iw * 0.024
    const srcW = iw * 0.472
    const srcY = ih * 0.028
    const srcH = ih * 0.944
    sctx.drawImage(bookImg, srcX, srcY, srcW, srcH, 0, 0, W, H)
  } else {
    const bg = sctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#1d1614')
    bg.addColorStop(1, '#120e0d')
    sctx.fillStyle = bg
    sctx.fillRect(0, 0, W, H)
  }

  // 2. Spine crease shadow & 6 brass-rimmed binder ring punch holes along the ACTUAL spine edge
  const spineOnLeft = side === 'right'
  const shadeW = 108
  const spineShade = spineOnLeft
    ? sctx.createLinearGradient(0, 0, shadeW, 0)
    : sctx.createLinearGradient(W, 0, W - shadeW, 0)
  spineShade.addColorStop(0, 'rgba(10, 6, 4, 0.56)')
  spineShade.addColorStop(1, 'rgba(10, 6, 4, 0)')
  sctx.fillStyle = spineShade
  sctx.fillRect(spineOnLeft ? 0 : W - shadeW, 0, shadeW, H)

  const holeX = spineOnLeft ? 32 : W - 32
  for (const frac of [0.16, 0.295, 0.43, 0.57, 0.705, 0.84]) {
    const hy = H * frac
    sctx.beginPath()
    sctx.arc(holeX, hy, 13, 0, Math.PI * 2)
    sctx.fillStyle = 'rgba(14, 9, 6, 0.85)'
    sctx.fill()
    sctx.lineWidth = 3.5
    sctx.strokeStyle = 'rgba(218, 178, 102, 0.72)'
    sctx.stroke()
  }

  // 3. Top header strip (title & subtitle on left page; filter ribbon accents on right page)
  if (side === 'left') {
    sctx.save()
    sctx.textBaseline = 'top'
    sctx.textAlign = 'left'
    sctx.font = 'bold 24px Georgia, serif'
    sctx.fillStyle = '#f4d692'
    sctx.fillText(pageData.title, 48, 22)
    sctx.font = 'italic 16px Georgia, serif'
    sctx.fillStyle = '#c2aa84'
    sctx.fillText(pageData.subtitle, 48, 50)
    sctx.restore()
  }

  // 4. All 12 pockets with the REAL cards, badges, and antique brass action strips
  const resolvedPockets = pockets && pockets.length === 12 ? pockets : buildFallbackPockets(side)
  for (let i = 0; i < 12; i++) {
    const box = resolvedPockets[i]
    const sx = box.sleeve.x * W
    const sy = box.sleeve.y * H
    const sw = box.sleeve.w * W
    const sh = box.sleeve.h * H
    const cx = box.card.x * W
    const cy = box.card.y * H
    const cw = box.card.w * W
    const ch = box.card.h * H

    const slot = pageData.slots[i]
    const collected = slot ? slot.inBinderCount > 0 : false
    const available = slot ? slot.inInvCount > 0 : false
    const missing = slot ? !collected && !available : false

    // Translucent PVC sleeve container
    sctx.save()
    sctx.beginPath()
    sctx.roundRect(sx, sy, sw, sh, 10)
    sctx.fillStyle = slot ? 'rgba(12, 9, 15, 0.56)' : 'rgba(18, 13, 16, 0.28)'
    sctx.fill()
    sctx.lineWidth = 1.8
    sctx.strokeStyle = collected
      ? 'rgba(114, 224, 152, 0.55)'
      : available
        ? 'rgba(188, 124, 255, 0.72)'
        : slot
          ? 'rgba(232, 198, 134, 0.32)'
          : 'rgba(232, 198, 134, 0.2)'
    sctx.stroke()

    // Dashed inner heat-weld seam
    sctx.save()
    sctx.setLineDash([4, 4])
    sctx.beginPath()
    sctx.roundRect(sx + 3, sy + 3, sw - 6, sh - 6, 7)
    sctx.lineWidth = 1
    sctx.strokeStyle = 'rgba(240, 214, 164, 0.2)'
    sctx.stroke()
    sctx.restore()

    // Top insertion slit notch
    sctx.beginPath()
    sctx.moveTo(sx + sw * 0.16, sy + 5)
    sctx.lineTo(sx + sw * 0.84, sy + 5)
    sctx.lineWidth = 2.2
    sctx.strokeStyle = 'rgba(255, 248, 226, 0.35)'
    sctx.stroke()

    if (slot) {
      // Paint REAL card face (Hero or Gear/Weapon)
      const rendered = slot.kind === 'unit' ? (() => {
        const canvas = document.createElement('canvas')
        canvas.width = faceSize.width; canvas.height = faceSize.height
        const ctx = canvas.getContext('2d')!
        const img = getOrLoadImage(`${import.meta.env.BASE_URL}cards/katko43/${slot.print.id}.webp`, onImageReady)
        paintUnitPrint(ctx,slot.print,0)
        if (img) drawCoverImage(ctx,img,imageWindow.x,imageWindow.y,imageWindow.width,imageWindow.height)
        return canvas
      })() : slot.kind === 'hero'
        ? renderHeroSlotCanvas(slot.card, onImageReady)
        : renderGearSlotCanvas(slot.item, onImageReady)

      sctx.save()
      sctx.beginPath()
      sctx.roundRect(cx, cy, cw, ch, 8)
      sctx.clip()
      if (missing) {
        sctx.filter = 'grayscale(1) brightness(0.42) contrast(1.1)'
        sctx.globalAlpha = 0.62
      }
      sctx.drawImage(rendered, cx, cy, cw, ch)
      sctx.restore()

      // Status pill badge (top-right inside sleeve)
      const badgeText = collected
        ? `✓ Kansiossa${slot.inBinderCount > 1 ? ` ×${slot.inBinderCount}` : ''}`
        : available
          ? `Varastossa ×${slot.inInvCount}`
          : 'Puuttuu'
      sctx.save()
      sctx.font = 'bold 12px system-ui, -apple-system, sans-serif'
      const tw = sctx.measureText(badgeText).width
      const bw = tw + 14
      const bh = 20
      const bx = sx + sw - bw - 6
      const by = sy + 6
      sctx.beginPath()
      sctx.roundRect(bx, by, bw, bh, 999)
      sctx.fillStyle = collected
        ? 'rgba(34, 126, 68, 0.92)'
        : available
          ? 'rgba(114, 62, 184, 0.94)'
          : 'rgba(20, 16, 26, 0.86)'
      sctx.fill()
      sctx.fillStyle = collected ? '#dcffea' : available ? '#f4e6ff' : '#b5a99b'
      sctx.textBaseline = 'middle'
      sctx.textAlign = 'center'
      sctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5)
      sctx.restore()

      // Subtle antique brass action tag hint under each card pocket
      const actY = sy + sh + 6
      if (missing) {
        sctx.save()
        sctx.font = 'italic 13px Georgia, serif'
        sctx.fillStyle = '#8f7c66'
        sctx.textBaseline = 'top'
        sctx.textAlign = 'left'
        sctx.fillText('Puuttuu sarjasta', sx + 2, actY + 2)
        sctx.restore()
      } else {
        const labels: Array<{ text: string; gold?: boolean }> = []
        if (slot.kind === 'unit') labels.push({text:slot.name})
        else if (available) labels.push({ text: collected ? `+ Lisää (${slot.inInvCount})` : '+ Kansioon', gold: !collected })
        if (collected && slot.kind !== 'unit') {
          labels.push({ text: 'Varastoon' })
          labels.push({ text: 'Korttipajaan', gold: true })
        }
        const btnH = 22
        const gap = 5
        sctx.save()
        sctx.font = 'bold 12px Georgia, serif'
        sctx.textBaseline = 'middle'
        sctx.textAlign = 'center'
        if (labels.length <= 2) {
          const btnW = (sw - gap * (labels.length - 1)) / labels.length
          labels.forEach((lbl, idx) => {
            const rx = sx + idx * (btnW + gap)
            sctx.beginPath()
            sctx.roundRect(rx, actY, btnW, btnH, 4)
            sctx.fillStyle = lbl.gold ? '#b38332' : 'rgba(30, 20, 13, 0.92)'
            sctx.fill()
            sctx.lineWidth = 1
            sctx.strokeStyle = lbl.gold ? 'rgba(240, 200, 108, 0.8)' : 'rgba(206, 168, 96, 0.44)'
            sctx.stroke()
            sctx.fillStyle = lbl.gold ? '#191007' : '#e8d5b2'
            sctx.fillText(lbl.text, rx + btnW / 2, actY + btnH / 2 + 0.5)
          })
        } else {
          // 2 buttons on row 1, full-width Korttipajaan on row 2
          const halfW = (sw - gap) / 2
          for (let idx = 0; idx < 2; idx++) {
            const rx = sx + idx * (halfW + gap)
            sctx.beginPath()
            sctx.roundRect(rx, actY, halfW, btnH, 4)
            sctx.fillStyle = 'rgba(30, 20, 13, 0.92)'
            sctx.fill()
            sctx.lineWidth = 1
            sctx.strokeStyle = 'rgba(206, 168, 96, 0.44)'
            sctx.stroke()
            sctx.fillStyle = '#e8d5b2'
            sctx.fillText(labels[idx].text, rx + halfW / 2, actY + btnH / 2 + 0.5)
          }
          const row2Y = actY + btnH + 4
          sctx.beginPath()
          sctx.roundRect(sx, row2Y, sw, btnH, 4)
          sctx.fillStyle = '#b38332'
          sctx.fill()
          sctx.lineWidth = 1
          sctx.strokeStyle = 'rgba(240, 200, 108, 0.8)'
          sctx.stroke()
          sctx.fillStyle = '#191007'
          sctx.fillText(labels[2].text, sx + sw / 2, row2Y + btnH / 2 + 0.5)
        }
        sctx.restore()
      }
    } else {
      // Empty collector sleeve with subtle star mark
      sctx.save()
      sctx.setLineDash([5, 5])
      sctx.beginPath()
      sctx.roundRect(cx, cy, cw, ch, 8)
      sctx.lineWidth = 1.2
      sctx.strokeStyle = 'rgba(232, 198, 134, 0.24)'
      sctx.stroke()
      sctx.setLineDash([])
      sctx.font = '26px Georgia, serif'
      sctx.fillStyle = 'rgba(232, 198, 134, 0.28)'
      sctx.textAlign = 'center'
      sctx.textBaseline = 'middle'
      sctx.fillText('✦', cx + cw / 2, cy + ch / 2)
      sctx.restore()
    }

    // Glossy PVC plastic pocket diagonal glare
    const sheen = sctx.createLinearGradient(sx, sy, sx + sw * 0.72, sy + sh * 0.5)
    sheen.addColorStop(0, 'rgba(255, 250, 236, 0.13)')
    sheen.addColorStop(0.42, 'rgba(255, 250, 236, 0.03)')
    sheen.addColorStop(1, 'rgba(255, 250, 236, 0)')
    sctx.fillStyle = sheen
    sctx.fillRect(sx + 3, sy + 3, sw - 6, sh - 6)
    sctx.restore()
  }

  // 5. Outer bottom corner page number & folio navigation button
  sctx.save()
  const footY = H - 34
  sctx.font = 'bold 17px Georgia, serif'
  sctx.textBaseline = 'middle'
  sctx.fillStyle = '#d9be88'
  if (side === 'left') {
    sctx.textAlign = 'left'
    sctx.fillText(pageData.pageLabel, 48, footY)
    if (pageData.actionLabel) {
      const labelW = sctx.measureText(pageData.pageLabel).width
      const bx = 48 + labelW + 18
      const bw = 200
      const bh = 30
      sctx.globalAlpha = pageData.actionDisabled ? 0.42 : 1
      sctx.beginPath()
      sctx.roundRect(bx, footY - bh / 2, bw, bh, 5)
      sctx.fillStyle = 'rgba(34, 22, 14, 0.94)'
      sctx.fill()
      sctx.lineWidth = 1.5
      sctx.strokeStyle = 'rgba(214, 174, 98, 0.56)'
      sctx.stroke()
      sctx.font = 'bold 15px Georgia, serif'
      sctx.fillStyle = '#f2dcb0'
      sctx.textAlign = 'center'
      sctx.fillText(pageData.actionLabel, bx + bw / 2, footY + 0.5)
    }
  } else {
    sctx.textAlign = 'right'
    sctx.fillText(pageData.pageLabel, W - 48, footY)
    if (pageData.actionLabel) {
      const labelW = sctx.measureText(pageData.pageLabel).width
      const bw = 200
      const bh = 30
      const bx = W - 48 - labelW - 18 - bw
      sctx.globalAlpha = pageData.actionDisabled ? 0.42 : 1
      sctx.beginPath()
      sctx.roundRect(bx, footY - bh / 2, bw, bh, 5)
      sctx.fillStyle = 'rgba(34, 22, 14, 0.94)'
      sctx.fill()
      sctx.lineWidth = 1.5
      sctx.strokeStyle = 'rgba(214, 174, 98, 0.56)'
      sctx.stroke()
      sctx.font = 'bold 15px Georgia, serif'
      sctx.fillStyle = '#f2dcb0'
      sctx.textAlign = 'center'
      sctx.fillText(pageData.actionLabel, bx + bw / 2, footY + 0.5)
    }
  }
  sctx.restore()
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 32
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 256, 0)
  g.addColorStop(0, 'rgba(8, 4, 2, 0)')
  g.addColorStop(0.28, 'rgba(8, 4, 2, 0.45)')
  g.addColorStop(0.5, 'rgba(8, 4, 2, 0.85)')
  g.addColorStop(0.72, 'rgba(8, 4, 2, 0.45)')
  g.addColorStop(1, 'rgba(8, 4, 2, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 32)
  const tex = new THREE.CanvasTexture(c)
  return tex
}

export function BinderPageFlip3D({
  flipKey,
  direction,
  textureUrl,
  frontPage,
  backPage,
  layout,
  onComplete,
}: {
  flipKey: number
  direction: 'next' | 'prev'
  textureUrl: string
  frontPage: BinderFlipPageData
  backPage: BinderFlipPageData
  layout?: BinderFlipLayout
  onComplete: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(onComplete)
  const frontDataRef = useRef(frontPage)
  const backDataRef = useRef(backPage)
  const layoutRef = useRef(layout)
  doneRef.current = onComplete
  frontDataRef.current = frontPage
  backDataRef.current = backPage
  layoutRef.current = layout

  useEffect(() => {
    if (flipKey <= 0) return
    const host = hostRef.current
    if (!host) return

    const width = Math.max(320, host.clientWidth)
    const height = Math.max(240, host.clientHeight)

    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      doneRef.current()
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    renderer.domElement.className = 'v2-binder-flip-canvas'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const aspect = width / height
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 60)
    const camZ = 6.2
    camera.position.set(0, 0, camZ)
    camera.lookAt(0, 0, 0)

    // Match 100% of the full physical half-page height & width at z = 0
    const visibleH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camZ
    const visibleW = visibleH * aspect
    const pageW = visibleW * 0.498
    const pageH = visibleH * 0.996

    // Balanced warm studio & candlelight lighting so cards look faithful when flat and dimensional when curved
    const ambient = new THREE.AmbientLight(0xfff7ec, 2.35)
    scene.add(ambient)

    const candleLight = new THREE.PointLight(0xffd28a, 1.85, 18)
    candleLight.position.set(visibleW * 0.42, visibleH * 0.55, 3.8)
    scene.add(candleLight)

    const rimLight = new THREE.DirectionalLight(0xe5d6ff, 0.45)
    rimLight.position.set(-3, 2, 4)
    scene.add(rimLight)

    // Subdivided sheet with spine pinned at x = 0 (center brass rings)
    const segX = 32
    const segY = 14
    const geom = new THREE.PlaneGeometry(pageW, pageH, segX, segY)
    geom.translate(pageW / 2, 0, 0)
    const basePos = Float32Array.from(geom.attributes.position.array as Float32Array)

    // Separate crisp canvases for the front (right-facing) and back (left-facing) sides of the turning sheet
    const canvasW = 1024
    const canvasH = 1280
    const frontCanvas = document.createElement('canvas')
    frontCanvas.width = canvasW
    frontCanvas.height = canvasH
    const frontCtx = frontCanvas.getContext('2d')!

    const backCanvas = document.createElement('canvas')
    backCanvas.width = canvasW
    backCanvas.height = canvasH
    const backCtx = backCanvas.getContext('2d')!

    const frontTex = new THREE.CanvasTexture(frontCanvas)
    frontTex.colorSpace = THREE.SRGBColorSpace
    frontTex.anisotropy = 4

    const backTex = new THREE.CanvasTexture(backCanvas)
    backTex.colorSpace = THREE.SRGBColorSpace
    backTex.anisotropy = 4
    // Mirror U horizontally on BackSide so the left page reads naturally left-to-right when flipped to theta = PI
    backTex.wrapS = THREE.RepeatWrapping
    backTex.repeat.x = -1
    backTex.offset.x = 1

    let disposed = false
    let repaintFrontQueued = false
    let repaintBackQueued = false

    const scheduleFrontRepaint = () => {
      if (disposed || repaintFrontQueued) return
      repaintFrontQueued = true
      queueMicrotask(() => {
        repaintFrontQueued = false
        if (disposed) return
        const bookImg = getOrLoadImage(textureUrl, scheduleFrontRepaint)
        paintBinderPageCanvas(
          frontCtx,
          canvasW,
          canvasH,
          'right',
          frontDataRef.current,
          layoutRef.current?.rightPockets,
          bookImg,
          scheduleFrontRepaint,
        )
        frontTex.needsUpdate = true
      })
    }

    const scheduleBackRepaint = () => {
      if (disposed || repaintBackQueued) return
      repaintBackQueued = true
      queueMicrotask(() => {
        repaintBackQueued = false
        if (disposed) return
        const bookImg = getOrLoadImage(textureUrl, scheduleBackRepaint)
        paintBinderPageCanvas(
          backCtx,
          canvasW,
          canvasH,
          'left',
          backDataRef.current,
          layoutRef.current?.leftPockets,
          bookImg,
          scheduleBackRepaint,
        )
        backTex.needsUpdate = true
      })
    }

    // Immediate synchronous paint before frame 0 (uses cached book & card artwork instantly)
    const initialBookImg = getOrLoadImage(textureUrl, () => {
      scheduleFrontRepaint()
      scheduleBackRepaint()
    })
    paintBinderPageCanvas(
      frontCtx,
      canvasW,
      canvasH,
      'right',
      frontDataRef.current,
      layoutRef.current?.rightPockets,
      initialBookImg,
      scheduleFrontRepaint,
    )
    frontTex.needsUpdate = true

    paintBinderPageCanvas(
      backCtx,
      canvasW,
      canvasH,
      'left',
      backDataRef.current,
      layoutRef.current?.leftPockets,
      initialBookImg,
      scheduleBackRepaint,
    )
    backTex.needsUpdate = true

    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: frontTex,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 1,
    })

    const backMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: backTex,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.BackSide,
      transparent: true,
      opacity: 1,
    })

    const frontSheet = new THREE.Mesh(geom, frontMat)
    const backSheet = new THREE.Mesh(geom, backMat)
    scene.add(frontSheet)
    scene.add(backSheet)

    // Soft feathered drop shadow sweeping underneath the airborne page across both halves
    const shadowTex = createSoftShadowTexture()
    const shadowGeom = new THREE.PlaneGeometry(pageW * 0.9, pageH * 0.98)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat)
    shadowMesh.position.z = -0.05
    scene.add(shadowMesh)

    const durationMs = 660
    const startMs = performance.now()
    let rafId = 0

    const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

    const renderFrame = (now: number) => {
      const raw = Math.min(1, (now - startMs) / durationMs)
      const eased = easeInOutCubic(raw)

      // Forward flips right->left (0..PI), backward flips left->right (PI..0)
      const progress = direction === 'next' ? eased : 1 - eased
      const theta = progress * Math.PI
      const liftEnv = Math.sin(progress * Math.PI) // 0 at flat ends, 1 mid-air

      const pos = geom.attributes.position as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      for (let i = 0; i < arr.length; i += 3) {
        const bx = basePos[i]     // 0 .. pageW
        const by = basePos[i + 1] // -pageH/2 .. pageH/2
        const u = bx / pageW      // 0 at spine, 1 at outer page edge
        const v = (by / pageH) + 0.5 // 0 bottom, 1 top

        // Subtle corner peel lag so bottom-outer corner leads the turn naturally
        const cornerLag = (1 - v) * 0.16 * liftEnv
        const localTheta = Math.max(0, Math.min(Math.PI, theta + cornerLag * (direction === 'next' ? 1 : -1) * u))

        // Parabolic arch curl across page width while airborne
        const curlBend = Math.sin(u * Math.PI) * 0.42 * liftEnv
        const radius = bx
        const nx = Math.cos(localTheta) * radius
        const nz = Math.sin(localTheta) * radius + curlBend * (0.45 + 0.55 * u)
        const ny = by + (1 - v) * 0.05 * u * liftEnv

        arr[i] = nx
        arr[i + 1] = ny
        arr[i + 2] = nz
      }
      pos.needsUpdate = true
      geom.computeVertexNormals()

      // Soft feathered shadow sweeps beneath the turning leaf
      shadowMesh.position.x = Math.cos(theta) * pageW * 0.44
      shadowMat.opacity = liftEnv * 0.42

      renderer!.render(scene, camera)

      if (raw < 1) {
        rafId = requestAnimationFrame(renderFrame)
      } else {
        doneRef.current()
      }
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      geom.dispose()
      frontMat.dispose()
      backMat.dispose()
      frontTex.dispose()
      backTex.dispose()
      shadowGeom.dispose()
      shadowMat.dispose()
      shadowTex.dispose()
      renderer?.dispose()
      if (renderer?.domElement.parentNode === host) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [flipKey, direction, textureUrl])

  if (flipKey <= 0) return null
  return <div ref={hostRef} className="v2-binder-flip-overlay" aria-hidden="true" />
}