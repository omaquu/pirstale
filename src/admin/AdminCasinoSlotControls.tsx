import { useEffect, useState } from 'react'
import { adminEndpointFetch, isBrowserLocalTable } from '../cards/practice'
import {
  activeSlotMultiplier,
  DEFAULT_SLOT_BOOST,
  DEFAULT_SLOT_ODDS,
  effectiveSlotOdds,
  normalizeSlotBoost,
  normalizeSlotOdds,
} from '../player/slotMachine.mjs'
import { DEFAULT_CLAW_RULES, normalizeClawRules } from '../player/arcadeMachines.mjs'
import type { CasinoRules, ClawMachineRules, SaveRules, SlotBoostRules, SlotOddsRules } from './rules'

const PRIZE_ROWS: { key: keyof SlotOddsRules; label: string; icon: string }[] = [
  { key: 'hero', label: 'Hahmopakka', icon: '🃏' },
  { key: 'weapons', label: 'Asepakka', icon: '⚔️' },
  { key: 'equipment', label: 'Varustepakka', icon: '🛡️' },
  { key: 'gold', label: '3,00 kultaa', icon: '🪙' },
  { key: 'bell', label: '2,00 kultaa', icon: '🔔' },
  { key: 'lemon', label: '0,80 kultaa', icon: '🍋' },
  { key: 'cherry', label: '0,40 kultaa', icon: '🍒' },
  { key: 'grape', label: '0,20 kultaa', icon: '🍇' },
]

export function AdminCasinoSlotControls({
  saved,
  lastRaidWinAt = 0,
  revision: _revision,
  busy,
  onSave,
}: {
  saved?: CasinoRules
  lastRaidWinAt?: number
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const baseOdds = normalizeSlotOdds(saved?.slotOdds)
  const baseBoost = normalizeSlotBoost(saved?.slotBoost)
  const baseDealer = saved?.dealer ?? 'goth'
  const baseClaw = normalizeClawRules(saved?.claw)

  const [oddsDraft, setOddsDraft] = useState<SlotOddsRules | null>(null)
  const [oddsText, setOddsText] = useState<Partial<Record<keyof SlotOddsRules, string>>>({})
  const [boostDraft, setBoostDraft] = useState<SlotBoostRules | null>(null)
  const [dealerDraft, setDealerDraft] = useState<CasinoRules['dealer'] | null>(null)
  const [clawDraft, setClawDraft] = useState<ClawMachineRules | null>(null)
  const [arcadeBusy, setArcadeBusy] = useState(false)
  const [arcadeNotice, setArcadeNotice] = useState('')
  const [notice, setNotice] = useState('')
  const [nowMs, setNowMs] = useState(Date.now)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  const odds = oddsDraft ?? baseOdds
  const boost = boostDraft ?? baseBoost
  const dealer = dealerDraft ?? baseDealer
  const claw = clawDraft ?? baseClaw
  const dirty = Boolean(oddsDraft || boostDraft || dealerDraft)
  const clawDirty = Boolean(clawDraft)

  const liveBoost = activeSlotMultiplier(boost, nowMs, lastRaidWinAt)
  const effective = effectiveSlotOdds(odds, liveBoost.multiplier)
  const baseWinTotal = Math.round(Object.values(odds).reduce((a, b) => a + b, 0) * 10) / 10
  const effectiveWinTotal = Math.round(Object.values(effective).reduce((a, b) => a + b, 0) * 10) / 10

  function patchOddText(key: keyof SlotOddsRules, raw: string) {
    setNotice('')
    setOddsText((prev) => ({ ...prev, [key]: raw }))
    const cleaned = raw.trim().replace(',', '.')
    if (cleaned === '' || cleaned === '.' || cleaned.endsWith('.')) {
      if (cleaned === '') setOddsDraft({ ...odds, [key]: 0 })
      return
    }
    const parsed = Number(cleaned)
    if (!Number.isFinite(parsed)) return
    const next = Math.round(Math.max(0, Math.min(80, parsed)) * 10) / 10
    setOddsDraft({ ...odds, [key]: next })
  }

  function blurOddText(key: keyof SlotOddsRules) {
    setOddsText((prev) => {
      if (!(key in prev)) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function patchBoost(patch: Partial<SlotBoostRules>) {
    setNotice('')
    setBoostDraft({ ...boost, ...patch })
  }

  async function saveAll(customBoost?: SlotBoostRules, customMessage?: string) {
    setNotice('')
    const nextBoost = customBoost ?? boost
    const ok = await onSave(
      {
        casino: {
          dealer,
          slotOdds: normalizeSlotOdds(odds),
          slotBoost: normalizeSlotBoost(nextBoost),
        },
      },
      undefined,
    )
    if (ok) {
      setOddsDraft(null)
      setOddsText({})
      setBoostDraft(null)
      setDealerDraft(null)
      setNotice(customMessage ?? 'Kasinon Onnenpotti-prosentit ja kertoimet tallennettu kaikille pelaajille (ja tauluun)!')
    } else {
      setNotice('Tallennus epäonnistui — tarkista ylläpitoavain tai yhteys.')
    }
  }

  async function activateManualBoost(multiplier: number, minutes: number) {
    const nextBoost: SlotBoostRules = {
      ...boost,
      manualMultiplier: multiplier,
      manualEndsAt: multiplier > 1 && minutes > 0 ? Date.now() + minutes * 60000 : 0,
    }
    await saveAll(
      nextBoost,
      multiplier > 1
        ? `⚡ ${multiplier}× Onnenpotti-boost aktivoitu ${minutes} minuutiksi!`
        : 'Manuaalinen Onnenpotti-boost sammutettu.',
    )
  }

  const manualMinsLeft = boost.manualEndsAt > nowMs ? Math.ceil((boost.manualEndsAt - nowMs) / 60000) : 0
  const activeReasonLabel =
    liveBoost.reason === 'manual'
      ? `Manuaalinen (${manualMinsLeft} min)`
      : liveBoost.reason === 'schedule'
        ? `Ajastettu (${boost.scheduleStart}–${boost.scheduleEnd})`
        : liveBoost.reason === 'boss_win'
          ? `Bossiraidin voitto (${Math.max(1, Math.ceil((liveBoost.endsAt - nowMs) / 60000))} min)`
          : ''

  async function saveClaw() {
    setArcadeNotice('')
    const ok = await onSave({ casino: { claw: normalizeClawRules(claw) } }, undefined)
    if (ok) {
      setClawDraft(null)
      setArcadeNotice('Kourakoneen asetukset ja palkinnot tallennettu kaikille pelaajille!')
    } else {
      setArcadeNotice('Tallennus epäonnistui — tarkista ylläpitoavain tai yhteys.')
    }
  }

  async function triggerArcade(endpoint: string, successLabel: string) {
    if (isBrowserLocalTable()) {
      setArcadeNotice('Paikallisessa demossa ei ole live-palvelinta — käytä OBS-esikatselulinkkiä.')
      return
    }
    setArcadeBusy(true)
    setArcadeNotice('')
    try {
      const res = await adminEndpointFetch(endpoint, { method: 'POST' })
      const body = res.headers.get('content-type')?.includes('application/json')
        ? await res.json().catch(() => null) as { error?: string } | null
        : null
      if (res.ok) setArcadeNotice(successLabel)
      else if (res.status === 403) setArcadeNotice('Syötä ylläpitoavain (PIRSTALE_ADMIN_TOKEN) ensin.')
      else setArcadeNotice(body?.error ?? `Aktivointi epäonnistui (HTTP ${res.status}). Päivitä HP705 jos uusi reitti puuttuu.`)
    } catch {
      setArcadeNotice('Yhteysvirhe palvelimeen.')
    } finally {
      setArcadeBusy(false)
    }
  }

  const clawWeightTotal = claw.usvavalaWeight + claw.weaponsWeight + claw.equipmentWeight + claw.coinWeight

  return (
    <>
    <article className="boss-card" style={{ marginBottom: 14 }}>
      <div className="boss-card-head">
        <div>
          <h2>🎰 Kasinon Onnenpotti (hedelmäpeli) — Voittoprosentit &amp; Boost-kertoimet</h2>
          <small>
            Muutokset päivittyvät suoraan pelipalvelimen todennäköisyyksiin sekä kasinon 3D-voittotauluun kaikille pelaajille.
          </small>
        </div>
        <div className="boss-card-pills">
          {liveBoost.multiplier > 1 ? (
            <span className="pill-active">
              ⚡ {liveBoost.multiplier}× CHANCET · {activeReasonLabel}
            </span>
          ) : (
            <span className="pill-subtle">
              Perusvoitto-%: {baseWinTotal} % · Kerroin 1×
            </span>
          )}
        </div>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" className="primary" disabled={busy} onClick={() => void activateManualBoost(2, 30)}>
          ⚡ Aktivoi 2× boost (30 min)
        </button>
        <button type="button" className="primary" disabled={busy} onClick={() => void activateManualBoost(4, 30)}>
          🔥 Aktivoi 4× boost (30 min)
        </button>
        <button type="button" disabled={busy} onClick={() => void activateManualBoost(2, 60)}>
          ⚡ Aktivoi 2× (60 min)
        </button>
        {manualMinsLeft > 0 && (
          <button type="button" disabled={busy} onClick={() => void activateManualBoost(1, 0)}>
            Sammuta manuaaliboost
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginTop: 12 }}>
        {PRIZE_ROWS.map((row) => (
          <label key={row.key} className="admin-field">
            <span>
              {row.icon} {row.label}
              {liveBoost.multiplier > 1 && (
                <b style={{ color: '#7effdb', marginLeft: 5 }}>→ {effective[row.key]}%</b>
              )}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <input
                type="text"
                inputMode="decimal"
                value={oddsText[row.key] ?? String(odds[row.key])}
                onChange={(e) => patchOddText(row.key, e.currentTarget.value)}
                onBlur={() => blurOddText(row.key)}
                style={{ width: '100%' }}
              />
              <span style={{ opacity: 0.8 }}>%</span>
            </div>
          </label>
        ))}
      </div>
      <small style={{ display: 'block', color: '#c8b4dc', marginTop: 6 }}>
        Voittokierrokset yhteensä: <b>{baseWinTotal} %</b> (häviö {Math.max(0, Math.round((100 - baseWinTotal) * 10) / 10)} %)
        {liveBoost.multiplier > 1 && (
          <> · Boostilla nyt: <b style={{ color: '#7effdb' }}>{effectiveWinTotal} %</b></>
        )}
      </small>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12, marginTop: 12 }}>
        <div className="admin-field" style={{ gap: 6 }}>
          <span>⚔️ Bossiraidin voiton jälkeinen boost</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span>Kerroin:</span>
              <select
                value={boost.bossWinMultiplier}
                onChange={(e) => patchBoost({ bossWinMultiplier: Number(e.currentTarget.value) })}
              >
                {[1, 1.5, 2, 3, 4, 5].map((m) => (
                  <option key={m} value={m}>{m === 1 ? '1× (pois)' : `${m}×`}</option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span>Kesto:</span>
              <input
                type="number"
                min={0}
                max={180}
                step={5}
                value={boost.bossWinMinutes}
                onChange={(e) => patchBoost({ bossWinMinutes: Number(e.currentTarget.value) })}
                style={{ width: 64 }}
              />
              <span>min</span>
            </label>
          </div>
          <small style={{ color: '#c8b4dc' }}>
            Aktivoituu automaattisesti jokaisen voitetun bossiraidin jälkeen!
          </small>
        </div>

        <div className="admin-field" style={{ gap: 6 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={boost.scheduleEnabled}
              onChange={(e) => patchBoost({ scheduleEnabled: e.currentTarget.checked })}
            />
            <span>🕒 Ajastettu päivittäinen boost (Suomen aika)</span>
          </label>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="time"
              value={boost.scheduleStart}
              onChange={(e) => patchBoost({ scheduleStart: e.currentTarget.value })}
            />
            <span>–</span>
            <input
              type="time"
              value={boost.scheduleEnd}
              onChange={(e) => patchBoost({ scheduleEnd: e.currentTarget.value })}
            />
            <select
              value={boost.scheduleMultiplier}
              onChange={(e) => patchBoost({ scheduleMultiplier: Number(e.currentTarget.value) })}
            >
              {[1.5, 2, 3, 4, 5].map((m) => (
                <option key={m} value={m}>{m}×</option>
              ))}
            </select>
          </div>
        </div>

        <label className="admin-field">
          <span>🎥 Kasinon diileri (kaikille pelaajille)</span>
          <select
            value={dealer}
            onChange={(e) => { setNotice(''); setDealerDraft(e.currentTarget.value as CasinoRules['dealer']) }}
          >
            <option value="goth">Goth-diileri (Animoitu WebM boomerang)</option>
            <option value="goth-chip">Goth-diileri pelimerkillä (WebM boomerang)</option>
            <option value="cat">Kissanainen</option>
            <option value="vampire">Vampire-diileri</option>
          </select>
        </label>
      </div>

      <div className="admin-quick-bar" style={{ marginTop: 12 }}>
        <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void saveAll()}>
          Tallenna Onnenpotin prosentit &amp; kertoimet
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setNotice('')
            setOddsDraft({ ...DEFAULT_SLOT_ODDS })
            setOddsText({})
            setBoostDraft({ ...DEFAULT_SLOT_BOOST })
          }}
        >
          Palauta oletukset
        </button>
        {dirty && (
          <button type="button" disabled={busy} onClick={() => { setOddsDraft(null); setOddsText({}); setBoostDraft(null); setDealerDraft(null); setNotice('') }}>
            Peru muutokset
          </button>
        )}
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
    </article>

    <article className="boss-card" style={{ marginBottom: 14 }}>
      <div className="boss-card-head">
        <div>
          <h3>🦾 Kourakone (!grab) &amp; 🎡 Onnenpyörä (!gamble)</h3>
          <p className="admin-muted">
            Käynnistä Kourakone OBS-overlayssa &amp; chatissa (<b>!grab</b>) tai säädä sen hinta, kesto, nostoprosentti ja palkinnot (samat asetukset toimivat myös Kasinossa). Onnenpyörä aktivoituu automaattisesti <b>!gamble &lt;summa | all&gt;</b> -komennolla.
          </p>
        </div>
      </div>

      <div className="admin-quick-bar" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="primary"
          disabled={arcadeBusy || busy}
          onClick={() => void triggerArcade('/api/workshop/table?admin_claw=1', `🦾 Kourakone aktivoitu OBS:ään & chattiin (${claw.durationSeconds} s, hinta ${claw.costCoins} 🪙)!`)}
        >
          🦾 Käynnistä Kourakone nyt (!grab)
        </button>
        <button
          type="button"
          disabled={arcadeBusy || busy}
          onClick={() => void triggerArcade('/api/workshop/table?admin_wheel_test=1', '🎡 Onnenpyörän testipyöräytys käynnistetty OBS-overlayssa!')}
        >
          🎡 Testaa Onnenpyörä OBS:ssä
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8, marginBottom: 12 }}>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🪙 Hinta per !grab (kolikkoa)</span>
          <input
            type="number"
            min={0.1}
            max={100}
            step={0.1}
            value={claw.costCoins}
            onChange={(e) => setClawDraft({ ...claw, costCoins: e.currentTarget.valueAsNumber || 1 })}
          />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>⏱️ Kesto OBS:ssä (sekuntia)</span>
          <input
            type="number"
            min={20}
            max={600}
            step={10}
            value={claw.durationSeconds}
            onChange={(e) => setClawDraft({ ...claw, durationSeconds: e.currentTarget.valueAsNumber || 120 })}
          />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🎯 Nosto-onnistuminen (%)</span>
          <input
            type="number"
            min={1}
            max={100}
            step={1}
            value={claw.grabChancePercent}
            onChange={(e) => setClawDraft({ ...claw, grabChancePercent: e.currentTarget.valueAsNumber || 40 })}
          />
          <small className="admin-muted">Oletus 40 % nosto / 60 % lipsahdus</small>
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🪙 Kolikkopalkinnon koko</span>
          <input
            type="number"
            min={0.1}
            max={100}
            step={0.5}
            value={claw.coinAmount}
            onChange={(e) => setClawDraft({ ...claw, coinAmount: e.currentTarget.valueAsNumber || 1 })}
          />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🗓️ Ilmestymisväli (min)</span>
          <input
            type="number"
            min={0}
            max={480}
            step={5}
            value={claw.spawnIntervalMinutes}
            onChange={(e) => setClawDraft({ ...claw, spawnIntervalMinutes: Math.max(0, Math.round(e.currentTarget.valueAsNumber || 0)) })}
          />
          <small className="admin-muted">0 = vain manuaalinen käynnistys</small>
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🎲 Ilmestymistodennäköisyys (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            step={5}
            value={claw.spawnChancePercent}
            onChange={(e) => setClawDraft({ ...claw, spawnChancePercent: Math.max(0, Math.min(100, Math.round(e.currentTarget.valueAsNumber || 0))) })}
          />
          <small className="admin-muted">Todennäköisyys per väli striimin ollessa live</small>
        </label>
      </div>

      <p className="admin-muted" style={{ margin: '0 0 6px' }}>
        <b>Palkintojen painoarvot</b> (0 = pois käytöstä · oletuksena samat suhteet kuin luuttiarkussa · summa {Math.round(clawWeightTotal * 10) / 10}):
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 8, marginBottom: 12 }}>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>✨ Usvavala-pakka</span>
          <input type="number" min={0} max={100} step={1} value={claw.usvavalaWeight}
            onChange={(e) => setClawDraft({ ...claw, usvavalaWeight: Math.max(0, e.currentTarget.valueAsNumber || 0) })} />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>⚔️ Arsenal-pakka</span>
          <input type="number" min={0} max={100} step={1} value={claw.weaponsWeight}
            onChange={(e) => setClawDraft({ ...claw, weaponsWeight: Math.max(0, e.currentTarget.valueAsNumber || 0) })} />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🛡️ Equipment-pakka</span>
          <input type="number" min={0} max={100} step={1} value={claw.equipmentWeight}
            onChange={(e) => setClawDraft({ ...claw, equipmentWeight: Math.max(0, e.currentTarget.valueAsNumber || 0) })} />
        </label>
        <label className="admin-field" style={{ margin: 0 }}>
          <span>🪙 Kolikot ({claw.coinAmount} 🪙)</span>
          <input type="number" min={0} max={100} step={1} value={claw.coinWeight}
            onChange={(e) => setClawDraft({ ...claw, coinWeight: Math.max(0, e.currentTarget.valueAsNumber || 0) })} />
        </label>
      </div>

      <div className="admin-quick-bar">
        <button type="button" className="primary" disabled={busy || !clawDirty} onClick={() => void saveClaw()}>
          Tallenna Kourakoneen asetukset
        </button>
        <button type="button" disabled={busy} onClick={() => setClawDraft({ ...DEFAULT_CLAW_RULES })}>
          Palauta luuttiarkku-oletukset
        </button>
        {clawDirty && (
          <button type="button" disabled={busy} onClick={() => setClawDraft(null)}>
            Peru muutokset
          </button>
        )}
      </div>
      {arcadeNotice && <p className="admin-notice" role="status">{arcadeNotice}</p>}
    </article>
    </>
  )
}
