import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { artPath, elements } from '../cards/card'
import { itemTier, rarity, type collection, type weaponCards } from '../cards/equipment.mjs'
import { heroLoreOf, tiers } from '../cards/heroes.mjs'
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

export function PackOpeningModal({
  pack,
  onCollect,
}: {
  pack: PackModalData
  onCollect: () => void
}) {
  const [stage, setStage] = useState<'sealed' | 'tearing' | 'revealed' | 'collecting'>('sealed')
  const packRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<number | null>(null)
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
    timers.current.push(window.setTimeout(() => setStage('revealed'), 680))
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
    packRef.current.style.setProperty('--pk-rx', `${-dy * 16}deg`)
    packRef.current.style.setProperty('--pk-ry', `${dx * 22}deg`)
    packRef.current.style.setProperty('--pk-sx', `${(dx + 0.5) * 100}%`)
    if (dragStart.current !== null && Math.abs(e.clientX - dragStart.current) > 48) {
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
              aria-label="Revi korttipakka auki"
              onClick={triggerRip}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  triggerRip()
                }
              }}
              onPointerDown={(e) => {
                dragStart.current = e.clientX
              }}
              onPointerMove={onPackMove}
              onPointerUp={() => {
                dragStart.current = null
              }}
              onPointerLeave={onPackLeave}
            >
              {/* Crimped silver foil tear-top strip (physically rips away!) */}
              <div className="booster-crimp-top" aria-hidden="true">
                <span className="tear-notch left" />
                <span className="tear-line" />
                <span className="tear-notch right" />
              </div>

              {/* Main Foil Pouch Body (Pokémon Generations-inspired vertical metallic split!) */}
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
                <span className="booster-holo-sheen" aria-hidden="true" />
              </div>

              {/* Crimped metallic bottom foil seal */}
              <div className="booster-crimp-bottom" aria-hidden="true" />

              {stage === 'tearing' && <span className="booster-rip-flash" aria-hidden="true" />}
            </div>

            <p className="booster-prompt">
              {stage === 'tearing' ? 'Avataan pakkaa…' : 'Klikkaa tai pyyhkäise pakkaa repiäksesi sen auki!'}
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
                        style={
                          {
                            '--element': tier.color,
                            '--stock': stockBackground(grade),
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
                    const lore =
                      pack.hero.lore ||
                      heroLoreOf({
                        id: pack.hero.id,
                        name: pack.hero.name,
                        tier: pack.hero.tier,
                        prefix: pack.hero.prefix ?? 0,
                        suffix: pack.hero.suffix ?? 0,
                        skill: pack.hero.skill ?? '',
                        affinity: pack.hero.affinity ?? '',
                        lore: pack.hero.lore,
                      })
                    return (
                      <div
                        className="reveal-card-item reveal-hero-card collectible"
                        data-grade={grade}
                        style={
                          {
                            '--element': tier.color,
                            '--stock': stockBackground(grade),
                            '--reveal-i': 0,
                          } as CSSProperties
                        }
                      >
                        <span className="card-type">
                          Hahmokortti <span style={{ color: tier.color }}>{tier.label}</span>
                        </span>
                        <strong className="item-name">{pack.hero.name}</strong>
                        <span className="item-art hero-reveal-art">
                          <img src={portraitForHero(pack.hero.name)} alt="" draggable={false} />
                        </span>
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
