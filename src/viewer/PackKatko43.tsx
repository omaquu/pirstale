import { useLayoutEffect, useRef } from 'react'
import { faceSize, imageWindow, paintCardSurface } from '../cards/face'
import { tiers } from '../cards/heroes.mjs'
import { attachEquipmentDepth } from './equipmentDepth'
import { PackOpeningModal, type PackModalData } from './PackOpeningModal'
import { art42 } from '../katko/soldier42-art.mjs'
import cards from './PackKatkoCards.json'
import './PackKatko43.css'

// Regenerate the static prints and their art together with tests/katko43/prepare-packs.py.
export type KatkoPackKind = 'Beast' | 'Soldier'
export const katkoPackKinds = ['Beast', 'Soldier'] as const
const root = `${import.meta.env.BASE_URL}cards/katko43/`
export function katkoPack(kind: KatkoPackKind) {
  const key = `katko43-${kind}`
  return {
    key, packId: key, artId: key, kind,
    name: `${kind}-pakka`,
    subtitle: kind === 'Beast' ? 'Kätkö · 3 petokorttia' : 'Kätkö · 3 sotilaskorttia',
    color: kind === 'Beast' ? '#70ded4' : '#f58978',
    cover: `${root}wrapper${kind}.webp`,
    reverse: `${root}reverse${kind}.webp`,
  }
}

type Print = typeof cards[number]

export function paintUnitPrint(ctx: CanvasRenderingContext2D, card: Print, angle: number) {
  const { id: tierId, color: tint } = tiers.find(t => t.label === card.tier)!
  const grade = tierId === 'legendary' || tierId === 'unique' ? tierId : 'regular'
  paintCardSurface(ctx, { grade, tierId, tint }, angle)
  const series = cards.filter(c => c.series === card.series)
  const serial = String(series.indexOf(card) + 1).padStart(2, '0')
  function text(value: string, x: number, y: number, font: string, color: string, maxWidth: number, align: CanvasTextAlign = 'left') {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y, maxWidth)
  }
  text(card.tier.toUpperCase(), 34, 54, 'bold 19px sans-serif', tint, 228)
  text(card.kind.toUpperCase(), 476, 54, 'bold 17px sans-serif', tint, 170, 'right')
  text(card.name, 32, 99, 'bold 43px Georgia', '#fff4e5', 308)
  text(`${card.hp}/${card.hp} HP`, 475, 92, 'bold 29px Georgia', '#ffd2cd', 127, 'right')
  text(`${card.class}  ·  ${card.element}`, 32, 454, 'bold 24px Georgia', '#fff1db', 446)
  const stats = [card.atk, card.step, card.range, card.cap, card.heal]
  const labels = ['HYÖKK.', 'LIIKE', 'KANT.', 'RAJA', 'PAR.']
  labels.forEach((label, i) => {
    text(label, 33 + i * 91, 483, 'bold 16px sans-serif', '#d2becd', 85)
    text(String(stats[i]), 33 + i * 91, 511, 'bold 28px Georgia', '#fff6e8', 85)
  })
  ctx.fillStyle = tint
  for (const y of [524, 581]) ctx.fillRect(33, y, 446, 1.5)
  text(`✦ ${card.skill}`, 33, 547, 'bold 19px Georgia', '#f6dfb4', 446)
  text(card.brief, 33, 569, '17px Georgia', '#dfd0e4', 446)
  const font = 'italic 16px Georgia'
  ctx.font = font
  const lines = ['']
  for (const word of card.lore.split(' ')) {
    const line = `${lines.at(-1)} ${word}`.trim()
    if (ctx.measureText(line).width > 446 && lines.length < 4) lines.push(word)
    else lines[lines.length - 1] = line
  }
  lines.forEach((line, i) => text(line, 33, 602 + i * 18, font, '#eee2db', 446))
  text(`${card.series.toUpperCase()}  ·  ${serial} / ${series.length}`, 256, 686, 'bold 17px Georgia', tint, 430, 'center')
}

export function KatkoPackCard({ card, thumbnail = false }: { card: Print; thumbnail?: boolean }) {
  const frame = useRef<HTMLCanvasElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const depth = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const host = frame.current!.parentElement!
    const ctx = frame.current!.getContext('2d')!
    const engine = thumbnail || card.tier === 'Common' || card.tier === 'Uncommon' ? null :
      attachEquipmentDepth(image.current!, depth.current!, `${root}depth/${card.id}.png`)
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const move = (e: PointerEvent) => {
      if (motion.matches) return
      const b = host.getBoundingClientRect()
      const x = 2 * (e.clientX - b.left) / b.width - 1
      paintUnitPrint(ctx, card, x)
      engine?.move(x, 2 * (e.clientY - b.top) / b.height - 1)
    }
    const reset = () => { engine?.reset(); paintUnitPrint(ctx, card, 0) }
    reset()
    if (thumbnail) return
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', reset)
    host.addEventListener('pointercancel', reset)
    return () => {
      engine?.dispose()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', reset)
      host.removeEventListener('pointercancel', reset)
    }
  }, [card, thumbnail])
  const { x, y, width, height } = imageWindow
  return <div className="katko-pack-print" role="img" data-card-id={card.id}
    aria-label={`${card.name}, ${card.tier}, ${card.hp} HP. ${card.skill}: ${card.brief}`}>
    <div style={{ left: `${x * 100 / faceSize.width}%`, top: `${y * 100 / faceSize.height}%`,
      width: `${width * 100 / faceSize.width}%`, height: `${height * 100 / faceSize.height}%` }}>
      <img ref={image} alt="" src={`${root}${card.id}.webp`} draggable={false}
        onError={({currentTarget: img}) => {
          const backup = `${import.meta.env.BASE_URL}katko43/art/${art42(card.id) ?? card.id}.webp`
          if (img.getAttribute('src') !== backup) img.src = backup
        }} />
      <canvas ref={depth} hidden />
    </div>
    <canvas ref={frame} {...faceSize} />
  </div>
}

type OpeningProps = { kind: KatkoPackKind; onClose: () => void; muted?: boolean } & (
  | { picks: readonly number[]; onOpen?: never; remainingCount?: never }
  | { picks?: never; onOpen: (kind: KatkoPackKind) => Promise<readonly number[]>; remainingCount: number }
)

/** Already awarded picks: replay the cut silently, without a second request. Vault: cut on demand. */
export function KatkoPackOpening({ kind, picks, onOpen, remainingCount, onClose, muted = !!picks }: OpeningProps) {
  const pack = katkoPack(kind)
  async function cut(): Promise<PackModalData | null> {
    const ids = onOpen ? await onOpen(kind) : picks
    if (ids.length !== 3 || !ids.every(id => Number.isInteger(id) && cards[id]?.kind === kind)) return null
    return { items: [], heroes: [], prints: ids.map(id => {
      const card = cards[id]
      return { name: card.name, tier: card.tier.toLowerCase(), face: <KatkoPackCard card={card} /> }
    }) }
  }
  return <PackOpeningModal packId={pack.packId} name={pack.name} coverSrc={pack.cover} reverseSrc={pack.reverse}
    remainingCount={remainingCount} onCut={cut} autoCut={!!picks} muted={muted}
    onClose={onClose} onCollect={onClose} collectLabel={picks ? 'Takaisin Kätköön' : 'Takaisin varastoon'} />
}