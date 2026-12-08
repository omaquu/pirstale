import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { assembleCard, elements, type PracticeTable } from '../cards/card'
import { equipmentArt, equipmentBackdrop, hasGeneratedEquipmentArt } from '../cards/artUrls'
import { allConsumables, itemPerkText, itemTier, rarity, slotLabels, type Draft } from '../cards/equipment.mjs'
import { faceSize, imageWindow, paintCardSurface, paintFace } from '../cards/face'
import { paintPrintedArtwork } from '../viewer/printedArtwork'
import type { EquipmentItem } from '../viewer/EquipmentCardFace'

export type VaultContents = {
  table?: PracticeTable
  draft: Draft
  copies: Record<string, number>
}

const cardWidth = .383
const cardHeight = cardWidth * faceSize.height / faceSize.width

function cardCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = faceSize.width
  canvas.height = faceSize.height
  return canvas
}

function usePrintTexture() {
  const texture = useMemo(() => {
    const print = new CanvasTexture(cardCanvas())
    print.colorSpace = SRGBColorSpace
    print.anisotropy = 4
    return print
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function StandingPrint({ index, total, texture }: { index: number; total: number; texture: Texture }) {
  const side = index - (total - 1) / 2
  return <group position={[side * .49, 1.06, .13]} rotation={[-.11, side * -.17, 0]}>
    <mesh position={[0, cardHeight / 2, 0]}>
      <boxGeometry args={[cardWidth - .01, cardHeight - .01, .014]} />
      <meshStandardMaterial color="#542e48" roughness={.63} />
    </mesh>
    <mesh position={[0, cardHeight / 2, .008]}>
      <planeGeometry args={[cardWidth, cardHeight]} />
      <meshBasicMaterial map={texture} transparent alphaTest={.06} toneMapped={false} />
    </mesh>
  </group>
}

function HeroPrint({ draft, condition, index, total }: {
  draft: Draft; condition?: PracticeTable['condition']; index: number; total: number
}) {
  const card = useMemo(() => assembleCard(draft, condition), [draft, condition])
  const texture = usePrintTexture()
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    const context = (texture.image as HTMLCanvasElement).getContext('2d')
    const frame = cardCanvas()
    const face = frame.getContext('2d')
    if (!context || !face) return
    paintFace(face, card)
    let active = true
    function render() {
      if (!active || !context) return
      context.clearRect(0, 0, faceSize.width, faceSize.height)
      paintPrintedArtwork(context, card, render)
      context.drawImage(frame, 0, 0)
      texture.needsUpdate = true
      invalidate()
    }
    render()
    return () => { active = false }
  }, [card, invalidate, texture])
  return <StandingPrint index={index} total={total} texture={texture} />
}

function paintEquipment(ctx: CanvasRenderingContext2D, item: EquipmentItem, icon: HTMLImageElement, background?: HTMLImageElement) {
  const { width } = faceSize
  const { color, tier: tierId } = itemTier(item.id)
  const grade = rarity(item.id)
  paintCardSurface(ctx, { grade, tierId })
  ctx.save()
  const { x, y, width: artWidth, height: artHeight } = imageWindow
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, artWidth, artHeight, 5)
  ctx.clip()
  ctx.fillStyle = '#14101d'
  ctx.fillRect(x, y, artWidth, artHeight)
  function cover(image: HTMLImageElement) {
    const scale = Math.max(artWidth / image.naturalWidth, artHeight / image.naturalHeight)
    const sourceWidth = artWidth / scale
    const sourceHeight = artHeight / scale
    ctx.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
      sourceWidth, sourceHeight, x, y, artWidth, artHeight)
  }
  if (background?.naturalWidth) {
    cover(background)
    ctx.fillStyle = '#100e1944'
    ctx.fillRect(x, y, artWidth, artHeight)
  }
  if (icon.naturalWidth) {
    if (!background) {
      cover(icon)
    } else {
      const scale = Math.min((artWidth - 24) / icon.naturalWidth, (artHeight - 24) / icon.naturalHeight)
      const w = icon.naturalWidth * scale, h = icon.naturalHeight * scale
      ctx.drawImage(icon, x + (artWidth - w) / 2, y + (artHeight - h) / 2, w, h)
    }
  }
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = color
  ctx.font = 'bold 25px Georgia'
  ctx.fillText(`${slotLabels[item.slot]} · ${elements[item.element].label}`, width / 2, 56, 440)
  ctx.fillStyle = '#fff1e0'
  ctx.font = 'bold 50px Georgia'
  ctx.fillText(item.label, width / 2, 102, 450)
  ctx.font = 'bold 30px Georgia'
  ctx.fillText(`Hyökk. +${item.attack}    Suoja +${item.shield}`, width / 2, 483, 440)
  if (item.slot === 'weapon') {
    ctx.fillStyle = color
    ctx.fillText(item.role, width / 2, 531, 440)
  }
  const { bonuses, drawbacks } = itemPerkText(item.id)
  ctx.font = 'bold 23px Georgia'
  ctx.fillStyle = '#fff1bf'
  if (bonuses.length) ctx.fillText(bonuses.join(' · '), width / 2, 578, 440)
  ctx.fillStyle = '#ffadaa'
  if (drawbacks.length) ctx.fillText(drawbacks.join(' · '), width / 2, 612, 440)
  ctx.restore()
}

function GearPrint({ item, index, total }: { item: EquipmentItem; index: number; total: number }) {
  const texture = usePrintTexture()
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    const context = (texture.image as HTMLCanvasElement).getContext('2d')
    if (!context) return
    const image = new Image()
    const background = hasGeneratedEquipmentArt(item.image, item.id) ? undefined : new Image()
    const render = () => {
      paintEquipment(context, item, image, background)
      texture.needsUpdate = true
      invalidate()
    }
    image.onload = render
    image.src = equipmentArt(item.image, item.id)
    if (background) {
      background.onload = render
      background.src = equipmentBackdrop(item.element)
    }
    render()
    return () => {
      image.onload = null
      if (background) background.onload = null
    }
  }, [invalidate, item, texture])
  return <StandingPrint index={index} total={total} texture={texture} />
}

export function VaultHeroPrints({ vault }: { vault: VaultContents }) {
  const selected = vault.table?.active ?? vault.table?.ownDraft?.hero?.id
  const heroes = vault.table?.heroes ?? []
  const active = heroes.find(row => row.hero.id === selected)
  const displayed = (active ? [active, ...heroes.filter(row => row !== active)] : heroes).slice(0, 2)
  if (!displayed.length) return vault.table ? null : <HeroPrint draft={vault.draft} index={0} total={1} />
  return <>{displayed.map((row, index) => <HeroPrint key={row.hero.id} draft={row.draft} condition={row.condition}
    index={index} total={displayed.length} />)}</>
}

export function VaultGearPrints({ vault }: { vault: VaultContents }) {
  const table = vault.table
  const available = allConsumables.filter(({ id }) =>
    (table?.browserCardsImported ? 0 : vault.copies[id] ?? 0) + (table?.gearStock?.[id] ?? 0) > 0)
  const weapon = available.find(item => item.slot === 'weapon')
  const equipment = available.find(item => item.slot !== 'weapon')
  const preferred = weapon && equipment ? [weapon, equipment] : available.slice(0, 2)
  return <>{preferred.map((item, index) => <GearPrint key={item.id} item={item} index={index} total={preferred.length} />)}</>
}

