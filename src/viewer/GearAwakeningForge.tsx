import {useUniqueMaterial, UniqueMaterial} from './UniqueMaterial'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AwakenedGearCard, HiddenStatValues, PracticeTable } from '../cards/card'
import {
  allConsumables,
  gearAwakenRules,
  gearHiddenQuality,
  hasHiddenStats,
  itemHiddenStatSpec,
  itemTier,
  slotLabels,
} from '../cards/equipment.mjs'
import { workshopFetch } from '../cards/practice'
import { EquipmentCardFace, equipmentCardPrint, type EquipmentItem } from './EquipmentCardFace'
import './GearAwakeningForge.css'

type AwakenOutcome = {
  kind: 'awaken' | 'reroll'
  succeeded: boolean
  itemId: string
  itemLabel: string
  chance: number
  cost: number
  copiesConsumed: number
  prevStats?: HiddenStatValues
  card: AwakenedGearCard | null
}

const goldFmt = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 2 })

export function GearAwakeningForge({
  state,
  profileId,
  connected,
  initialItemId,
  onStateChange,
  onEquipAwakened,
}: {
  state?: PracticeTable
  profileId: string
  connected: boolean
  initialItemId?: string | null
  onStateChange: (next: PracticeTable) => void
  onEquipAwakened?: (card: AwakenedGearCard, item: EquipmentItem) => void
}) {
  const gearStock = state?.gearStock ?? {}
  const awakenedGear = state?.awakenedGear ?? []
  const balance = state?.gold ?? 0

  const [mode, setMode] = useState<'awaken' | 'reroll'>('awaken')
  const [search, setSearch] = useState('')
  const [selectedItemId, setSelectedItemId] = useState<string>(initialItemId ?? '')
  const [selectedAwId, setSelectedAwId] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [outcome, setOutcome] = useState<AwakenOutcome | null>(null)
  const [liveChance, setLiveChance] = useState<number>(50)
  const [liveNorm, setLiveNorm] = useState<number>(0.5)
  const [lockedChance, setLockedChance] = useState<number | null>(null)

  const liveChanceRef = useRef<number>(50)
  const fillRef = useRef<HTMLDivElement>(null)
  const starRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (initialItemId && hasHiddenStats(initialItemId)) {
      setMode('awaken')
      setSelectedItemId(initialItemId)
      setOutcome(null)
      setError('')
    }
  }, [initialItemId])

  const awakenCandidates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allConsumables
      .filter((item) => {
        if (!hasHiddenStats(item)) return false
        if ((gearStock[item.id] ?? 0) <= 0) return false
        if (q && !item.label.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => {
        const ra = gearAwakenRules(a, false)
        const rb = gearAwakenRules(b, false)
        const aReady = (gearStock[a.id] ?? 0) >= ra.totalRequiredOnAwaken ? 1 : 0
        const bReady = (gearStock[b.id] ?? 0) >= rb.totalRequiredOnAwaken ? 1 : 0
        return bReady - aReady || rb.rank - ra.rank || a.label.localeCompare(b.label, 'fi')
      })
  }, [gearStock, search])

  const rerollCandidates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return awakenedGear
      .map((card) => ({ card, item: allConsumables.find((c) => c.id === card.itemId) }))
      .filter((x): x is { card: AwakenedGearCard; item: EquipmentItem } => {
        if (!x.item) return false
        if (q && !x.item.label.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => Number(a.card.isMaxed) - Number(b.card.isMaxed) || b.card.createdAt - a.card.createdAt)
  }, [awakenedGear, search])

  useEffect(() => {
    if (mode === 'awaken') {
      if (!selectedItemId || !awakenCandidates.some((i) => i.id === selectedItemId)) {
        setSelectedItemId(awakenCandidates[0]?.id ?? '')
      }
    } else {
      if (!selectedAwId || !rerollCandidates.some((e) => e.card.id === selectedAwId)) {
        setSelectedAwId(rerollCandidates[0]?.card.id ?? '')
      }
    }
  }, [mode, awakenCandidates, rerollCandidates, selectedItemId, selectedAwId])

  const selectedItem = mode === 'awaken'
    ? awakenCandidates.find((i) => i.id === selectedItemId) ?? null
    : rerollCandidates.find((e) => e.card.id === selectedAwId)?.item ?? null
  const selectedAwEntry = mode === 'reroll'
    ? rerollCandidates.find((e) => e.card.id === selectedAwId) ?? null
    : null

  const rules = selectedItem ? gearAwakenRules(selectedItem, mode === 'reroll') : null
  const hiddenSpecs = selectedItem ? itemHiddenStatSpec(selectedItem) : []
  const ownedCopies = selectedItem ? (gearStock[selectedItem.id] ?? 0) : 0
  const requiredCopies = rules
    ? (mode === 'awaken' ? rules.totalRequiredOnAwaken : rules.sacrificeCopies)
    : 0
  const unique=useUniqueMaterial(state,rules?.anyMaterial ? selectedItem?.id : undefined,selectedAwEntry?.card.id)
  const hasEnoughCopies = rules?.anyMaterial ? Boolean(unique.selected) : ownedCopies >= requiredCopies
  const hasEnoughGold = rules ? balance + 1e-6 >= rules.costCoins : false
  const canExecute = Boolean(
    connected && !busy && selectedItem && rules && hasEnoughCopies && hasEnoughGold
    && (mode === 'awaken' || (selectedAwEntry && !selectedAwEntry.card.isMaxed)),
  )

  // Dynamic variable-speed timing bar (drifts in gold middle, snaps quicker near green max & red min!)
  useEffect(() => {
    if (!rules) return
    const { baseChance, minChance, maxChance } = rules
    const applyDom = (norm: number) => {
      const clamped = Math.max(0, Math.min(1, norm))
      const posPct = 6 + clamped * 88
      if (fillRef.current) fillRef.current.style.width = `${posPct.toFixed(2)}%`
      if (starRef.current) starRef.current.style.left = `${posPct.toFixed(2)}%`
    }
    if (lockedChance !== null) {
      liveChanceRef.current = lockedChance
      setLiveChance(lockedChance)
      const n = maxChance > minChance ? (lockedChance - minChance) / (maxChance - minChance) : 0.5
      setLiveNorm(n)
      applyDom(n)
      return
    }
    let raf = 0
    let lastNow = performance.now()
    let val = baseChance
    let dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1
    let speedPhase = Math.random() * 100
    let lastUi = 0

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000))
      lastNow = now
      speedPhase += dt * 2.1
      const span = Math.max(1, maxChance - minChance)
      const norm = (val - minChance) / span
      const edgeDist = Math.min(norm, 1 - norm)
      const edgeBoost = edgeDist < 0.22 ? 2.4 + (0.22 - edgeDist) * 8.5 : 1.0
      const wave = 0.55 + 0.65 * Math.abs(Math.sin(speedPhase) + 0.45 * Math.cos(speedPhase * 1.7))
      const rate = span * 0.48 * wave * edgeBoost
      val += dir * rate * dt
      if (val >= maxChance) { val = maxChance; dir = -1 }
      else if (val <= minChance) { val = minChance; dir = 1 }
      const rounded = Math.round(val)
      liveChanceRef.current = rounded
      const curNorm = (val - minChance) / span
      applyDom(curNorm)
      if (now - lastUi >= 45) {
        lastUi = now
        setLiveChance(rounded)
        setLiveNorm(curNorm)
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [rules?.minChance, rules?.maxChance, rules?.baseChance, lockedChance, selectedItem?.id, selectedAwEntry?.card.id, mode])

  async function executeAwakenOrReroll() {
    if (!canExecute || !selectedItem || !rules) return
    const locked = Math.max(rules.minChance, Math.min(rules.maxChance, Math.round(liveChanceRef.current)))
    setLockedChance(locked)
    setBusy(true)
    setError('')
    setOutcome(null)
    try {
      const payload = mode === 'awaken'
        ? { profile: profileId, kind: 'awaken', itemId: selectedItem.id, lockedChance: locked }
        : { profile: profileId, kind: 'reroll', awakenedId: selectedAwEntry?.card.id, lockedChance: locked }
      const res = await workshopFetch('?awaken_gear=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({...payload,...unique.payload}),
        signal: AbortSignal.timeout(8000),
      })
      const body = await res.json().catch(() => null) as (PracticeTable & { awakenResult?: AwakenOutcome; error?: string }) | null
      if (!res.ok || !body) {
        setError(body?.error ?? 'Piilostatsin päivitys epäonnistui.')
      } else {
        onStateChange(body)
        unique.reset()
        if (body.awakenResult) {
          setOutcome(body.awakenResult)
          if (body.awakenResult.kind === 'awaken' && body.awakenResult.succeeded && body.awakenResult.card) {
            setSelectedAwId(body.awakenResult.card.id)
          }
        }
        window.dispatchEvent(new Event('pirstale:inventory'))
      }
    } catch {
      setError('Yhteysvirhe piilostatsin herätyksessä.')
    } finally {
      setBusy(false)
      window.setTimeout(() => setLockedChance(null), 950)
    }
  }

  const tierInfo = selectedItem ? itemTier(selectedItem.id) : null
  const pctStateCls = liveNorm >= 0.78 ? 'is-high' : liveNorm <= 0.22 ? 'is-low' : ''

  return (
    <section className="gaf-root" aria-label="Piilostatsien herätys ja parantaminen">
      <aside className="gaf-panel">
        <div className="gaf-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'awaken'}
            className={mode === 'awaken' ? 'is-active' : ''}
            onClick={() => { setMode('awaken'); setOutcome(null); setError('') }}
          >
            🔮 Herätä ({awakenCandidates.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'reroll'}
            className={mode === 'reroll' ? 'is-active' : ''}
            onClick={() => { setMode('reroll'); setOutcome(null); setError('') }}
          >
            🌟 Paranna ({rerollCandidates.length})
          </button>
        </div>

        <input
          type="search"
          className="gaf-search"
          placeholder="🔍 Hae asetta tai varustetta…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="gaf-list">
          {mode === 'awaken' ? (
            awakenCandidates.length === 0 ? (
              <p className="gaf-empty">Varastossa ei ole herätettäviä aseita tai varusteita.</p>
            ) : awakenCandidates.map((item) => {
              const r = gearAwakenRules(item, false)
              const cnt = gearStock[item.id] ?? 0
              const ready = cnt >= r.totalRequiredOnAwaken
              const t = itemTier(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`gaf-list-item ${selectedItemId === item.id ? 'is-selected' : ''}`}
                  onClick={() => { setSelectedItemId(item.id); setOutcome(null); setError('') }}
                >
                  <div className="gaf-list-meta">
                    <strong>{item.label}</strong>
                    <small style={{ color: t.color }}>
                      {t.label} · {slotLabels[item.slot]} · {r.anyMaterial?'1 vapaa uhrikortti':`vaatii ${r.totalRequiredOnAwaken} kpl`}
                    </small>
                  </div>
                  <span className={`gaf-list-badge ${ready ? 'is-ready' : ''}`}>
                    {r.anyMaterial ? `×${cnt}` : `${cnt}/${r.totalRequiredOnAwaken}`}
                  </span>
                </button>
              )
            })
          ) : (
            rerollCandidates.length === 0 ? (
              <p className="gaf-empty">Ei vielä herätettyjä kortteja. Herätä ensin jokin ase tai varuste!</p>
            ) : rerollCandidates.map(({ card, item }) => {
              const t = itemTier(item.id)
              return (
                <button
                  key={card.id}
                  type="button"
                  className={`gaf-list-item ${selectedAwId === card.id ? 'is-selected' : ''}`}
                  onClick={() => { setSelectedAwId(card.id); setOutcome(null); setError('') }}
                >
                  <div className="gaf-list-meta">
                    <strong>✨ {item.label}</strong>
                    <small style={{ color: t.color }}>
                      {t.label} · {itemHiddenStatSpec(item).map((s) => `${s.label} +${card.hiddenStats[s.key as keyof HiddenStatValues] ?? 0}${s.suffix}`).join(' · ')}
                    </small>
                  </div>
                  <span className={`gaf-list-badge ${card.isMaxed ? 'is-max' : ''}`}>
                    {card.isMaxed ? '★ MAX' : `${card.qualityPct}%`}
                  </span>
                </button>
              )
            })
          )}
        </div>
      </aside>

      <div className="gaf-panel">
        {!selectedItem || !rules || !tierInfo ? (
          <div className="gaf-empty">
            Valitse vasemmalta ase tai varuste herättääksesi tai parantaaksesi sen piilostatsit.
          </div>
        ) : (
          <div className="gaf-stage">
            <div className="gaf-card-col">
              <div
                className={`collectible item-card gaf-card-preview ${selectedAwEntry ? 'is-awakened' : ''}`}
                {...equipmentCardPrint(selectedItem)}
              >
                <EquipmentCardFace
                  item={selectedItem}
                  state={selectedAwEntry ? (selectedAwEntry.card.isMaxed ? '★ MAX' : `✨ ${selectedAwEntry.card.qualityPct}%`) : `${ownedCopies} kpl`}
                  awakenedStats={selectedAwEntry?.card.hiddenStats ?? null}
                />
              </div>
              {selectedAwEntry && onEquipAwakened && (
                <button
                  type="button"
                  className="v2-btn-gold"
                  onClick={() => onEquipAwakened(selectedAwEntry.card, selectedItem)}
                >
                  ⚔ Kiinnitä pääkorttiin
                </button>
              )}
            </div>

            <div className="gaf-controls-col">
              <div className="gaf-head">
                <h3>{selectedAwEntry ? `✨ ${selectedItem.label}` : selectedItem.label}</h3>
                <span className="gaf-tier-pill" style={{ color: tierInfo.color }}>
                  {tierInfo.label} · {slotLabels[selectedItem.slot]}
                </span>
              </div>

              <div className="gaf-specs-box">
                <div className="gaf-specs-title">
                  {selectedAwEntry
                    ? `Herätetyt piilostatsit (Laatu ${selectedAwEntry.card.qualityPct}%${selectedAwEntry.card.isMaxed ? ' · MAKSIMI!' : ''})`
                    : `Lukitut piilostatsit (${hiddenSpecs.length} kpl)`}
                </div>
                {selectedAwEntry ? hiddenSpecs.map((spec) => {
                  const curVal = Number(selectedAwEntry.card.hiddenStats[spec.key as keyof HiddenStatValues] ?? 0)
                  const pctFill = Math.round(((curVal - spec.min) / Math.max(1, spec.max - spec.min)) * 100)
                  const isMax = curVal >= spec.max
                  return (
                    <div key={spec.key} className="gaf-spec-row">
                      <div className="gaf-spec-row-top">
                        <strong>✨ {spec.label}</strong>
                        <span className="gaf-spec-range">
                          +{curVal}{spec.suffix} / {spec.max}{spec.suffix} ({spec.min}–{spec.max}{spec.suffix})
                        </span>
                      </div>
                      <div className="gaf-spec-bar">
                        <div
                          className={`gaf-spec-bar-fill ${isMax ? 'is-max' : ''}`}
                          style={{ width: `${Math.max(10, spec.max === spec.min ? 100 : pctFill)}%` }}
                        />
                      </div>
                    </div>
                  )
                }) : (
                  <div className="gaf-spec-row">
                    {'lore' in selectedItem && selectedItem.lore && (
                      <blockquote style={{ margin: '2px 0 4px', paddingLeft: 10, borderLeft: '2px solid rgba(246, 204, 108, 0.55)', fontStyle: 'italic', color: '#f2e2be', fontSize: '0.9rem' }}>
                        {selectedItem.lore}
                      </blockquote>
                    )}
                    <div className="gaf-spec-row-top">
                      <strong>🔒 {hiddenSpecs.length > 1 ? `${hiddenSpecs.length} piilotettua ominaisuutta` : '1 piilotettu ominaisuus'}</strong>
                      <span className="gaf-spec-range">Paljastuu herätyksessä</span>
                    </div>
                    <small style={{ color: '#bfb0dc', fontSize: '0.8rem' }}>
                      Kortin kuvaus vihjaa avattavasta piilostatsista. Herättämällä kortin saat satunnaisen arvon vaihteluväliltä ja voit parantaa sitä lisää!
                    </small>
                  </div>
                )}
              </div>

              {(!selectedAwEntry || !selectedAwEntry.card.isMaxed) ? (
                <>
                  <div className="gaf-cost-row">
                    {rules.anyMaterial ? <UniqueMaterial picker={unique} busy={busy} /> : (
                      <span className={`gaf-cost-chip ${!hasEnoughCopies ? 'is-missing' : ''}`}>
                        {mode==='awaken' ? `Kortit: ${ownedCopies}/${rules.totalRequiredOnAwaken} kpl` : `Uhrikopiot: ${ownedCopies}/${rules.sacrificeCopies} kpl`}
                      </span>
                    )}
                    <span className={`gaf-cost-chip ${!hasEnoughGold ? 'is-missing' : ''}`}>
                      🪙 Hinta: {goldFmt.format(rules.costCoins)} kultaa
                    </span>
                    {mode === 'reroll' && rules.rerollBonus > 0 && (
                      <span className="gaf-cost-chip" style={{ borderColor: 'rgba(92, 224, 141, 0.55)', color: '#aef5c8' }}>
                        ✨ Herätetyn kortin etu: +{rules.rerollBonus} % mahd.
                      </span>
                    )}
                  </div>
                  {mode === 'reroll' && (
                    <small style={{ color: '#cbbde6', fontSize: '0.78rem', display: 'block', marginTop: -4 }}>
                      🎲 Uudelleenheitto arpoo piilostatsit uudelleen vaihteluväliltä — arvot voivat nousta tai laskea, mutta onnistumismahdollisuus on selvästi suurempi kuin uuden kortin herätyksessä.
                    </small>
                  )}

                  <div className="gaf-slider-box">
                    <div className="gaf-slider-head">
                      <span>Ajoita klikkaus parhaaseen onnistumisprosenttiin!</span>
                      <strong className={`gaf-slider-pct ${pctStateCls}`}>{liveChance} %</strong>
                    </div>
                    <div className="gaf-slider-track">
                      <div ref={fillRef} className="gaf-slider-fill" style={{ width: '50%' }} />
                      <svg ref={starRef} className="gaf-slider-star" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#fff4c4"
                          stroke="#d48a18"
                          strokeWidth="1.2"
                          d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7-5.4-4.7 7.1-.7z"
                        />
                      </svg>
                    </div>
                    <div className="gaf-slider-scale">
                      <span>Min {rules.minChance} %</span>
                      <span>Perus {rules.baseChance} %</span>
                      <span>Max {rules.maxChance} %</span>
                    </div>
                  </div>

                  <div className="gaf-actions">
                    <button
                      type="button"
                      className="v2-btn-gold"
                      disabled={!canExecute}
                      onClick={() => void executeAwakenOrReroll()}
                    >
                      {busy
                        ? 'Käsitellään…'
                        : mode === 'awaken'
                          ? `✨ Herätä piilostatsi (${liveChance} %)`
                          : `🌟 Paranna piilostatsia (${liveChance} %)`}
                    </button>
                  </div>
                </>
              ) : (
                <div className="gaf-outcome">
                  <strong>★ Täydellinen rulla saavutettu!</strong>
                  <span>Kaikki tämän kortin piilostatsit ovat maksimissaan. Voit kiinnittää kortin hahmolle tai myydä sen huutokaupassa!</span>
                </div>
              )}

              {error && <div className="gaf-outcome is-fail" role="alert">{error}</div>}

              {outcome && (() => {
                const prevQuality = outcome.prevStats
                  ? gearHiddenQuality(outcome.itemId, outcome.prevStats).qualityPct
                  : null
                const rerollDelta = outcome.kind === 'reroll' && outcome.card && prevQuality !== null
                  ? outcome.card.qualityPct - prevQuality
                  : 0
                return (
                <div className={`gaf-outcome ${outcome.succeeded ? '' : 'is-fail'}`} role="status">
                  <strong>
                    {outcome.succeeded
                      ? (outcome.kind === 'awaken'
                        ? `✨ ONNISTUI (${outcome.chance} %)! ${outcome.itemLabel} herätettiin!`
                        : rerollDelta > 0
                          ? `🌟 PARANNETTU (${outcome.chance} %)! ${outcome.itemLabel} vahvistui!`
                          : rerollDelta < 0
                            ? `🎲 UUDELLEENHEITTO (${outcome.chance} %)! ${outcome.itemLabel} sai heikommat arvot.`
                            : `🎲 UUDELLEENHEITTO (${outcome.chance} %)! ${outcome.itemLabel} sai uudet arvot.`)
                      : `💨 Epäonnistui (${outcome.chance} %). ${outcome.kind === 'awaken' ? 'Pohjakorttisi säilyi varastossa.' : 'Herätetty korttisi säilyi ennallaan.'}`}
                  </strong>
                  {outcome.succeeded && outcome.card && (
                    <>
                      <span>
                        {itemHiddenStatSpec(outcome.itemId).map((s) => {
                          const nv = Number(outcome.card?.hiddenStats[s.key as keyof HiddenStatValues] ?? 0)
                          const pv = outcome.prevStats ? Number(outcome.prevStats[s.key as keyof HiddenStatValues] ?? 0) : null
                          return pv !== null && pv !== nv
                            ? `${s.label}: +${pv}${s.suffix} → +${nv}${s.suffix}`
                            : `${s.label}: +${nv}${s.suffix} (${s.min}–${s.max}${s.suffix})`
                        }).join(' · ')}
                        {' · '}Laatu {outcome.card.qualityPct} %
                      </span>
                      <div className="gaf-actions" style={{ marginTop: 4 }}>
                        {!outcome.card.isMaxed && (
                          <button
                            type="button"
                            className="v2-btn-obsidian"
                            onClick={() => {
                              setMode('reroll')
                              setSelectedAwId(outcome.card!.id)
                            }}
                          >
                            🔄 Yritä parantaa lisää
                          </button>
                        )}
                        {onEquipAwakened && selectedItem && (
                          <button
                            type="button"
                            className="v2-btn-gold"
                            onClick={() => onEquipAwakened(outcome.card!, selectedItem)}
                          >
                            ⚔ Kiinnitä pääkorttiin
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
                )
              })()}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
