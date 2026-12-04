import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { artPath, elements } from '../cards/card'
import { cardStats, itemTier, rarity, starterDraft, type collection, type weaponCards } from '../cards/equipment.mjs'
import { heroAffinityOf, heroLoreOf, heroUltimateOf, tiers } from '../cards/heroes.mjs'
import { stockBackground } from '../cards/stock'

type PackItem = (typeof collection)[number] | (typeof weaponCards)[number]

export type PackModalData =
  | { kind: 'equipment'; items: PackItem[] }
  | { kind: 'hero'; items: PackItem[]; hero: { id: string; name: string; tier: number; prefix?: number; suffix?: number; skill?: string; lore?: string; affinity?: string; packId?: string } }

const slotLabels: Record<string, string> = {
  tail: 'Häntä',
  wings: 'Siivet',
  clothing: 'Asu',
  ears: 'Korvat',
  glasses: 'Lasit',
  weapon: 'Asekortti',
}

function portraitForHero(name: string) {
  if (name === 'Lilith') return `${artPath}/portrait-lilith.png`
  const key = ['Vesper', 'Lyra', 'Selene', 'Iris', 'Astra', 'Mira'].includes(name) ? name.toLowerCase() : 'photo'
  return `${artPath}/portrait-${key}.webp`
}

export function PackOpeningModal({ packId, name, onCut, onClose, onCollect }: {
  packId: string; name: string; onCut: () => Promise<PackModalData | null>; onClose: () => void;
  onCollect: (pack: PackModalData) => void
}) {
  const [cutting, setCutting] = useState(false)
  const [pack, setPack] = useState<PackModalData | null>(null)
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const collect = useRef<HTMLButtonElement>(null)
  const cut = useRef<HTMLButtonElement>(null)
  const opening = useRef(false)
  const cutStart = useRef<number | null>(null)
  const mounted = useRef(false)
  const cover = `${import.meta.env.BASE_URL}cards/market/${packId}.webp`
  const isHeroPack = packId !== 'equipment'

  useEffect(() => {
    const node = dialog.current
    mounted.current = true
    node?.showModal()
    return () => {
      mounted.current = false
      node?.close()
    }
  }, [])

  useEffect(() => {
    if (pack) collect.current?.focus()
    else if (!cutting) cut.current?.focus()
  }, [pack, cutting])

  async function cutPack() {
    if (opening.current || pack) return
    opening.current = true
    setFailed(false)
    setCutting(true)
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 780
    const [reward] = await Promise.all([
      onCut().catch(() => null),
      new Promise<void>((resolve) => window.setTimeout(resolve, delay)),
    ])
    if (!mounted.current) return
    setPack(reward)
    setFailed(!reward)
    setCutting(false)
    opening.current = false
  }

  return (
    <dialog ref={dialog} className="pack-modal-backdrop pack-dialog" aria-label={name}
      onCancel={(event) => {
        event.preventDefault()
        if (!opening.current) pack ? onCollect(pack) : onClose()
      }}>
      <div className="pack-modal-inner">
        {!pack && <div className="booster-stage">
          <h2>{name}</h2>
          <div className="pack-cut-wrapper" data-cutting={cutting}>
            <button type="button" className="pack-cut-cover" ref={cut} onClick={() => void cutPack()} disabled={cutting} aria-label="Leikkaa pakka auki"
              onPointerDown={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect()
                if (event.isPrimary && event.clientY <= bounds.top + bounds.height * .25) cutStart.current = event.clientX
              }}
              onPointerMove={(event) => {
                if (cutStart.current === null || Math.abs(event.clientX - cutStart.current) < event.currentTarget.clientWidth * .17) return
                cutStart.current = null
                void cutPack()
              }}
              onPointerUp={() => { cutStart.current = null }}
              onPointerCancel={() => { cutStart.current = null }}
              onPointerLeave={() => { cutStart.current = null }}>
              <img src={cover} className="pack-cut-cap" alt="" draggable={false} />
              <img src={cover} className="pack-cut-body" alt="" draggable={false} />
              <span className="pack-cut-guide" aria-hidden="true" />
              <span className="pack-cut-scissors" aria-hidden="true">✂</span>
            </button>
          </div>
          <p role="status" className="booster-prompt">{cutting ? 'Leikataan pakkaa…' : failed ? 'Avaus keskeytyi. Yritä uudelleen.' : 'Leikkaa painamalla pakkaa tai pyyhkäisemällä sen yläreunaa.'}</p>
          <button type="button" className="pack-dialog-close" disabled={cutting} onClick={onClose}>Sulje</button>
        </div>}

        {pack && (
          <div className="pack-reveal-stage">
            <h2 className="pack-reveal-title">
              {pack.kind === 'hero' ? 'Uusi hahmokortti löytyi!' : `Pakasta löytyi ${pack.items.length} korttia!`}
            </h2>

            <div className={`pack-reveal-cards${isHeroPack ? ' single' : ''}`}>
              {pack.kind === 'equipment'
                ? pack.items.map((item, idx) => {
                    const tier = itemTier(item.id)
                    const grade = rarity(item.id)
                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        className="reveal-card-item collectible"
                        data-grade={grade}
                        data-tier={tier.tier}
                        style={
                          {
                            '--element': tier.color,
                            '--stock': stockBackground(grade, 0, tier.tier),
                            '--reveal-i': idx,
                          } as CSSProperties
                        }
                      >
                        <span className="card-type">
                          {slotLabels[item.slot]} <span>{elements[item.element].label}</span>
                        </span>
                        <strong className="item-name">{item.label}</strong>
                        <span className="item-art">
                          <img src={`${artPath}/collectibles/${item.image}.png`} alt="" draggable={false} />
                        </span>
                        <span className="item-stats">
                          <span>Hyökk. +{item.attack}</span>
                          <span>Suoja +{item.shield}</span>
                        </span>
                        <span className="reveal-tier-tag" style={{ color: tier.color }}>
                          {tier.label}
                          {item.slot === 'weapon' ? ` · ${item.role}` : ''}
                        </span>
                        {'lore' in item && item.lore && <span className="item-lore">{item.lore}</span>}
                      </div>
                    )
                  })
                : (() => {
                    const tier = tiers[pack.hero.tier] ?? tiers[0]
                    const grade = pack.hero.tier >= 5 ? 'unique' : pack.hero.tier >= 4 ? 'legendary' : 'regular'
                    const fullHero = {
                      id: pack.hero.id,
                      name: pack.hero.name,
                      tier: pack.hero.tier,
                      prefix: pack.hero.prefix ?? 0,
                      suffix: pack.hero.suffix ?? 0,
                      skill: pack.hero.skill ?? '',
                      affinity: pack.hero.affinity ?? heroAffinityOf(pack.hero as never),
                      lore: pack.hero.lore,
                    }
                    const stats = cardStats({ ...starterDraft, hero: fullHero })
                    const ult = heroUltimateOf(pack.hero.name)
                    const lore = pack.hero.lore || heroLoreOf(fullHero)
                    return (
                      <div
                        className="reveal-card-item reveal-hero-card collectible"
                        data-grade={grade}
                        data-tier={tier.id}
                        style={
                          {
                            '--element': tier.color,
                            '--stock': stockBackground(grade, 0, tier.id),
                            '--reveal-i': 0,
                          } as CSSProperties
                        }
                      >
                        <span className="card-type">
                          Hahmokortti <span style={{ color: tier.color }}>{tier.label}</span>
                        </span>
                        <div className="reveal-hero-head">
                          <strong className="item-name">{pack.hero.name}</strong>
                          <span className="reveal-hero-hp">{stats.vitality} HP</span>
                        </div>
                        <span className={`item-art hero-reveal-art${pack.hero.name === 'Lilith' ? ' is-lilith' : ''}`}>
                          <img src={portraitForHero(pack.hero.name)} alt="" draggable={false} />
                        </span>
                        <div className="reveal-hero-role">
                          Luontainen {fullHero.affinity} · {elements[stats.element]?.label ?? 'Varjo'}
                        </div>
                        <div className="reveal-hero-stats">
                          <span><small>HYÖKK.</small><b>{stats.attack}</b></span>
                          <span><small>SUOJA</small><b>{stats.shield}</b></span>
                          <span><small>NOP.</small><b>{stats.speed}</b></span>
                          <span><small>KRIT.</small><b>{stats.critical}%</b></span>
                          <span><small>PAR.</small><b>{stats.heal}</b></span>
                        </div>
                        <div className="reveal-hero-ult">
                          ✦ {ult.name} · {ult.summary.replace(new RegExp('^' + ult.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:·-]?\\s*', 'i'), '').replace(/^\((.+)\)$/, '$1')}
                        </div>
                        <span className="reveal-hero-lore">{lore}</span>
                      </div>
                    )
                  })()}
            </div>

             {pack.kind === 'hero' && pack.items.length > 0 && <div className="bonus-gear">{pack.items.map((item) => <figure key={item.id}>
              <img src={`${artPath}/collectibles/${item.image}.png`} alt="" /><figcaption>{item.label}</figcaption></figure>)}</div>}
            <button type="button" ref={collect} className="pack-collect-btn" onClick={() => onCollect(pack)}>
              Kerää korttivarastoon
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
