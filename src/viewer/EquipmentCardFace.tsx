import { effectiveItemStats, itemHiddenStatSpec, itemPerkText } from '../cards/equipment.mjs'
import type { HiddenStatValues } from '../cards/card'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { moveCardParallax, resetCardParallax } from './cardMotion'
import { attachEquipmentDepth } from './equipmentDepth'
import { LegendaryFoil } from './LegendaryFoil'
import { elements } from '../cards/card'
import { faceSize, imageWindow, paintCardSurface } from '../cards/face'
import { equipmentArt, equipmentBackdrop, equipmentBackdropDepth, equipmentDepthArt, hasGeneratedEquipmentArt, usesContainedEquipmentArt, usesWideEquipmentArt } from '../cards/artUrls'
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

export function EquipmentCardFace({ item: rawItem, state, awakenedStats, useRawStats = false }: { item: EquipmentItem; state?: ReactNode; awakenedStats?: HiddenStatValues | null; useRawStats?: boolean }) {
  const item = (useRawStats ? rawItem : (effectiveItemStats(rawItem) ?? rawItem)) as EquipmentItem
  const grade = rarity(item.id)
  const tierId = itemTier(item.id).tier
  const artUrl = equipmentArt(item.image, item.id)
  const depthUrl = tierId === 'common' || tierId === 'uncommon' ? undefined : equipmentDepthArt(artUrl)
  const { bonuses, drawbacks } = itemPerkText(item.id)
  const hiddenSpecs = itemHiddenStatSpec(item)
  const activeHiddenEntries = awakenedStats
    ? hiddenSpecs
      .map((spec) => ({ ...spec, val: Number(awakenedStats[spec.key as keyof HiddenStatValues] ?? 0) }))
      .filter((entry) => entry.val > 0)
    : []
  const illustrated = hasGeneratedEquipmentArt(item.image, item.id)
  const contained = usesContainedEquipmentArt(item.image, item.id)
  const bgUrl = illustrated ? undefined : equipmentBackdrop(item.element, item.id)
  const bgDepthUrl = illustrated || tierId === 'common' || tierId === 'uncommon' ? undefined : equipmentBackdropDepth(item.element, item.id)
  const scenicBackground = contained
    ? 'radial-gradient(circle at 50% 44%, #1e3148 0%, #0e1828 65%, #090f1a 100%)'
    : illustrated || bgDepthUrl ? undefined
      : `linear-gradient(#100e191f, #100e1959), url("${bgUrl}")`
  const stock = useRef<HTMLCanvasElement>(null)
  const art = useRef<HTMLImageElement>(null)
  const depthArt = useRef<HTMLCanvasElement>(null)
  const bgArt = useRef<HTMLImageElement>(null)
  const bgDepthArt = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = stock.current?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(.5, 0, 0, .5, 0, 0)
    paintCardSurface(ctx, { grade, tierId })
    const card = stock.current?.closest<HTMLElement>('.item-card')
    if (!card) return
    const depth = depthUrl && art.current && depthArt.current
      ? attachEquipmentDepth(art.current, depthArt.current, depthUrl)
      : undefined
    const bgDepth = bgDepthUrl && bgArt.current && bgDepthArt.current
      ? attachEquipmentDepth(bgArt.current, bgDepthArt.current, bgDepthUrl)
      : undefined
    const angleCoating = grade === 'unique' || tierId === 'epic'
    let lastStep = 0
    const repaint = (angle: number) => {
      const step = Math.round(angle * 12)
      if (!angleCoating || step === lastStep) return
      lastStep = step
      paintCardSurface(ctx, { grade, tierId }, step / 12)
    }
    const move = (event: PointerEvent) => {
      const position = moveCardParallax(card, event)
      if (!position) {
        reset()
        return
      }
      repaint(position.x * .7 - position.y * .3)
      depth?.move(position.x, position.y)
      bgDepth?.move(position.x, position.y)
    }
    const reset = () => {
      resetCardParallax(card)
      repaint(0)
      depth?.reset()
      bgDepth?.reset()
    }
    card.addEventListener('pointermove', move)
    card.addEventListener('pointerleave', reset)
    card.addEventListener('pointercancel', reset)
    return () => {
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerleave', reset)
      card.removeEventListener('pointercancel', reset)
      resetCardParallax(card)
      depth?.dispose()
      bgDepth?.dispose()
    }
  }, [artUrl, depthUrl, bgDepthUrl, grade, tierId])
  return <>
    {grade === 'legendary' && <LegendaryFoil />}
    <span className="item-print" style={printLayout}>
      <canvas ref={stock} className="item-stock" width={faceSize.width / 2} height={faceSize.height / 2} aria-hidden="true" />
      <span className="item-print-heading">
        <span className="card-type">{slotLabels[item.slot]} <span>{elements[item.element].label}</span></span>
        <strong className="item-name">{item.label}</strong>
      </span>
      <span className="item-art" data-illustrated={illustrated || undefined}
        data-wide={usesWideEquipmentArt(item.image, item.id) || undefined}
        data-contain={contained || undefined} style={{ backgroundImage: scenicBackground }}>
        {bgUrl && bgDepthUrl && (
          <>
            <img ref={bgArt} className="item-bg-art" src={bgUrl} alt="" draggable={false} loading="lazy" />
            <canvas ref={bgDepthArt} className="item-bg-depth" aria-hidden="true" hidden />
            <span className="item-bg-tint" aria-hidden="true" />
          </>
        )}
        <img ref={art} src={artUrl} alt="" draggable={false} loading="lazy" />
        {depthUrl && <canvas ref={depthArt} className="item-art-depth" aria-hidden="true" hidden />}
      </span>
      <span className="item-print-details">
        <span className="item-stats"><span>Hyökk. +{item.attack}</span><span>Suoja +{item.shield}</span></span>
        {item.slot === 'weapon' ? (
          <span className="item-role">
            {item.role}
            {item.heal > 0 ? ` · Par. +${item.heal}` : item.vitality > 0 ? ` · HP +${item.vitality}` : item.critical > 0 ? ` · Kritti +${item.critical}%` : ''}
          </span>
        ) : grade !== 'regular' && <span className="item-role">{grade === 'unique' ? 'Uniikki' : 'Legendaarinen'}</span>}
        {(bonuses.length > 0 || drawbacks.length > 0) && (() => {
          const standalone = bonuses.filter(text => text.startsWith('Ryhmä') || text.startsWith('Passiivinen') || text.startsWith('Jokainen'))
          const passiveList = bonuses.filter(text => !standalone.includes(text))
          return (
            <span className="item-perks">
              {standalone.map(text => <span className="party-aura" key={text}>{text}</span>)}
              {passiveList.length > 0 && (
                <span className="party-aura">Passiivinen buffi: {passiveList.join(', ')}</span>
              )}
              {drawbacks.length > 0 && (
                <span className="item-drawback">Haitta: {drawbacks.join(', ')}</span>
              )}
            </span>
          )
        })()}
        {hiddenSpecs.length > 0 && (() => {
          const lockedCount = Math.max(0, hiddenSpecs.length - activeHiddenEntries.length)
          return (
            <span className={`item-hidden-stats ${activeHiddenEntries.length > 0 ? 'is-awakened' : 'is-locked-icons'}`}>
              {activeHiddenEntries.length > 0 && (
                <span>✨ {activeHiddenEntries.map((e) => `${e.label} +${e.val}${e.suffix}`).join(' · ')}</span>
              )}
              {lockedCount > 0 && (
                <span className="item-lock-icons" aria-label={`${lockedCount} lukittua ominaisuutta`}>
                  {Array.from({ length: lockedCount }, (_, idx) => (
                    <span key={idx} className="item-lock-pip" aria-hidden="true">🔒</span>
                  ))}
                </span>
              )}
            </span>
          )
        })()}
        {'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
        {state && <span className="item-state">{state}</span>}
      </span>
    </span>
  </>
}
