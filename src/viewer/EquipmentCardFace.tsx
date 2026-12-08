import { itemPerkText } from '../cards/equipment.mjs'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { moveCardParallax, resetCardParallax } from './cardMotion'
import { LegendaryFoil } from './LegendaryFoil'
import { elements } from '../cards/card'
import { faceSize, imageWindow, paintCardSurface } from '../cards/face'
import { equipmentArt, equipmentBackdrop, hasGeneratedEquipmentArt, usesWideEquipmentArt } from '../cards/artUrls'
import { itemTier, rarity, slotLabels, type collection, type weaponCards } from '../cards/equipment.mjs'

export type EquipmentItem = (typeof collection)[number] | (typeof weaponCards)[number]

const printLayout: CSSProperties = {
  gridTemplateColumns: `minmax(0, ${imageWindow.x}fr) minmax(0, ${imageWindow.width}fr) minmax(0, ${faceSize.width - imageWindow.x - imageWindow.width}fr)`,
  gridTemplateRows: `minmax(0, ${imageWindow.y}fr) minmax(0, ${imageWindow.height}fr) minmax(0, ${faceSize.height - imageWindow.y - imageWindow.height}fr)`,
}

export function equipmentCardPrint(item: EquipmentItem) {
  const grade = rarity(item.id)
  const tier = itemTier(item.id)
  return {
    'data-grade': grade,
    'data-tier': tier.tier,
    style: { '--element': tier.color } as CSSProperties,
  }
}

export function EquipmentCardFace({ item, state }: { item: EquipmentItem; state?: ReactNode }) {
  const grade = rarity(item.id)
  const tierId = itemTier(item.id).tier
  const { bonuses, drawbacks } = itemPerkText(item.id)
  const illustrated = hasGeneratedEquipmentArt(item.image, item.id)
  const scenicBackground = illustrated ? undefined
    : `linear-gradient(#100e191f, #100e1959), url("${equipmentBackdrop(item.element)}")`
  const stock = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = stock.current?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(.5, 0, 0, .5, 0, 0)
    paintCardSurface(ctx, { grade, tierId })
    const card = stock.current?.closest<HTMLElement>('.item-card')
    if (!card) return
    const angleCoating = grade === 'unique' || tierId === 'epic'
    let lastStep = 0
    const repaint = (angle: number) => {
      const step = Math.round(angle * 12)
      if (!angleCoating || step === lastStep) return
      lastStep = step
      paintCardSurface(ctx, { grade, tierId }, step / 12)
    }
    const move = (event: PointerEvent) => {
      const angle = moveCardParallax(card, event)
      if (angle !== undefined) repaint(angle)
    }
    const reset = () => {
      resetCardParallax(card)
      repaint(0)
    }
    card.addEventListener('pointermove', move)
    card.addEventListener('pointerleave', reset)
    card.addEventListener('pointercancel', reset)
    return () => {
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerleave', reset)
      card.removeEventListener('pointercancel', reset)
      resetCardParallax(card)
    }
  }, [grade, tierId])
  return <>
    {grade === 'legendary' && <LegendaryFoil />}
    <span className="item-print" style={printLayout}>
      <canvas ref={stock} className="item-stock" width={faceSize.width / 2} height={faceSize.height / 2} aria-hidden="true" />
      <span className="item-print-heading">
        <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
        <strong className="item-name">{item.label}</strong>
      </span>
      <span className="item-art" data-illustrated={illustrated || undefined}
        data-wide={usesWideEquipmentArt(item.image, item.id) || undefined} style={{ backgroundImage: scenicBackground }}>
        <img src={equipmentArt(item.image, item.id)} alt="" draggable={false} loading="lazy" />
      </span>
      <span className="item-print-details">
        <span className="item-stats"><span>Hyökk. +{item.attack}</span><span>Suoja +{item.shield}</span></span>
        {item.slot === 'weapon' ? (
          <span className="item-role">
            {item.role}
            {item.heal > 0 ? ` · Par. +${item.heal}` : item.vitality > 0 ? ` · HP +${item.vitality}` : item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
          </span>
        ) : grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>}
        {bonuses.length > 0
          ? <span className="item-perks">
            {bonuses.map(text => <span className="party-aura" key={text}>{text}</span>)}
            {drawbacks.map(text => <span className="item-drawback" key={text}>{text}</span>)}
          </span>
          : 'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
        {state && <span className="item-state">{state}</span>}
      </span>
    </span>
  </>
}
