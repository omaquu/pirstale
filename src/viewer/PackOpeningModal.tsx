import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { artPath, elements } from '../cards/card'
import { cardStats, itemTier, rarity, starterDraft, type collection, type weaponCards } from '../cards/equipment.mjs'
import { heroAffinityOf, heroLoreOf, heroUltimateOf, tiers } from '../cards/heroes.mjs'
import { stockBackground } from '../cards/stock'

type PackItem = (typeof collection)[number] | (typeof weaponCards)[number]

export type PackModalData =
  | { kind: 'equipment'; items: PackItem[] }
  | { kind: 'hero'; hero: { id: string; name: string; tier: number; prefix?: number; suffix?: number; skill?: string; lore?: string; affinity?: string } }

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

function FoilPackArtwork({ isHeroPack }: { isHeroPack: boolean }) {
  return (
    <div className="booster-body">
      <div className="booster-spine" aria-hidden="true">
        <span className="booster-vertical-title">{isHeroPack ? 'HAHMOPAKKA' : 'VARUSTEPAKKA'}</span>
        <span className="booster-crest">☾</span>
      </div>
      <div className="booster-art-panel">
        <img
          className="booster-cover-art"
          src={isHeroPack ? `${artPath}/portrait-astra.webp` : `${artPath}/portrait-lilith.png`}
          alt=""
          draggable={false}
        />
        <div className="booster-logo-header">
          <span className="booster-brand">PIRSTALE</span>
          <span className="booster-ribbon">TRADING CARD RAID</span>
        </div>
        <div className="booster-footer-stamp">
          {isHeroPack ? '1 KERÄILYHAHMOKORTTI' : '3 VARUSTE- / ASEKORTTIA'}
        </div>
      </div>
      <span className="booster-gloss-glare" aria-hidden="true" />
      <span className="booster-holo-sheen" aria-hidden="true" />
    </div>
  )
}

export function PackOpeningModal({
  pack,
  onCollect,
}: {
  pack: PackModalData
  onCollect: () => void
}) {
  const [stage, setStage] = useState<'sealed' | 'tearing' | 'revealed' | 'collecting'>('sealed')
  const packRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<{ x: number; y: number } | null>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  function triggerRip() {
    if (stage !== 'sealed') return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setStage('revealed')
      return
    }
    setStage('tearing')
    timers.current.push(window.setTimeout(() => setStage('revealed'), 760))
  }

  function triggerCollect() {
    if (stage !== 'revealed') return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      onCollect()
      return
    }
    setStage('collecting')
    timers.current.push(window.setTimeout(() => onCollect(), 420))
  }

  function onPackMove(e: PointerEvent<HTMLDivElement>) {
    if (stage !== 'sealed' || !packRef.current) return
    const rect = packRef.current.getBoundingClientRect()
    const dx = (e.clientX - rect.left) / rect.width - 0.5
    const dy = (e.clientY - rect.top) / rect.height - 0.5
    packRef.current.style.setProperty('--pk-rx', `${-dy * 24}deg`)
    packRef.current.style.setProperty('--pk-ry', `${dx * 28}deg`)
    packRef.current.style.setProperty('--pk-sx', `${(dx + 0.5) * 100}%`)
    packRef.current.style.setProperty('--pk-sy', `${(dy + 0.5) * 100}%`)
    packRef.current.style.setProperty('--pk-px', `${dx * 14}px`)
    packRef.current.style.setProperty('--pk-py', `${dy * 10}px`)
    if (dragStart.current !== null && Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y) > 46) {
      dragStart.current = null
      triggerRip()
    }
  }

  function onPackLeave() {
    dragStart.current = null
    if (!packRef.current) return
    packRef.current.style.setProperty('--pk-rx', '0deg')
    packRef.current.style.setProperty('--pk-ry', '0deg')
    packRef.current.style.setProperty('--pk-sx', '50%')
    packRef.current.style.setProperty('--pk-sy', '50%')
    packRef.current.style.setProperty('--pk-px', '0px')
    packRef.current.style.setProperty('--pk-py', '0px')
  }

  const isHeroPack = pack.kind === 'hero'

  return (
    <div
      className={`pack-modal-backdrop stage-${stage}`}
      role="dialog"
      aria-modal="true"
      aria-label={isHeroPack ? 'Hahmopakan avaus' : 'Varustepakan avaus'}
    >
      <div className="pack-modal-inner">
        {(stage === 'sealed' || stage === 'tearing') && (
          <div className="booster-stage">
            <div
              ref={packRef}
              className={`booster-foil-pack${isHeroPack ? ' hero-pack' : ''}${stage === 'tearing' ? ' tearing' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Revi korttipakka auki keskeltä"
              onClick={triggerRip}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  triggerRip()
                }
              }}
              onPointerDown={(e) => {
                dragStart.current = { x: e.clientX, y: e.clientY }
              }}
              onPointerMove={onPackMove}
              onPointerUp={() => {
                dragStart.current = null
              }}
              onPointerLeave={onPackLeave}
            >
              {/* Two jaggedly joined foil halves that physically RIP APART FROM THE CENTER! */}
              <div className="booster-half top">
                <div className="booster-crimp-top" aria-hidden="true" />
                <FoilPackArtwork isHeroPack={isHeroPack} />
              </div>
              <div className="booster-half bottom" aria-hidden="true">
                <div className="booster-crimp-top" />
                <FoilPackArtwork isHeroPack={isHeroPack} />
                <div className="booster-crimp-bottom" />
              </div>
              {/* Center foil rip seam + side notches */}
              <div className="booster-center-seam" aria-hidden="true">
                <span className="tear-notch left" />
                <span className="center-rip-line" />
                <span className="tear-notch right" />
              </div>

              {stage === 'tearing' && <span className="booster-rip-flash" aria-hidden="true" />}
            </div>

            <p className="booster-prompt">
              {stage === 'tearing' ? 'Revitään pakkaa keskeltä auki…' : 'Kääntele pakkaa hiirellä ja klikkaa tai pyyhkäise repiäksesi keskeltä auki!'}
            </p>
          </div>
        )}

        {(stage === 'revealed' || stage === 'collecting') && (
          <div className={`pack-reveal-stage${stage === 'collecting' ? ' collecting' : ''}`}>
            <h2 className="pack-reveal-title">
              {isHeroPack ? 'Uusi hahmokortti löytyi!' : `Pakasta löytyi ${pack.items.length} korttia!`}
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

            <button type="button" className="pack-collect-btn" onClick={triggerCollect} disabled={stage === 'collecting'}>
              {stage === 'collecting' ? 'Siirretään varastoon…' : 'Kerää korttivarastoon'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
