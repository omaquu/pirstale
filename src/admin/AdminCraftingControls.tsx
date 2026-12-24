import { useEffect, useState } from 'react'
import { DEFAULT_CRAFTING_RULES, formatUpgradeDuration, upgradeChanceRange } from '../cards/equipment.mjs'
import type { CraftingRules, SaveRules } from './rules'

function hydrateCrafting(saved?: CraftingRules): CraftingRules {
  return {
    chances: {
      common: [
        saved?.chances?.common?.[0] ?? DEFAULT_CRAFTING_RULES.chances.common[0],
        saved?.chances?.common?.[1] ?? DEFAULT_CRAFTING_RULES.chances.common[1],
        saved?.chances?.common?.[2] ?? DEFAULT_CRAFTING_RULES.chances.common[2],
        saved?.chances?.common?.[3] ?? DEFAULT_CRAFTING_RULES.chances.common[3],
      ],
      uncommon: [
        saved?.chances?.uncommon?.[0] ?? DEFAULT_CRAFTING_RULES.chances.uncommon[0],
        saved?.chances?.uncommon?.[1] ?? DEFAULT_CRAFTING_RULES.chances.uncommon[1],
        saved?.chances?.uncommon?.[2] ?? DEFAULT_CRAFTING_RULES.chances.uncommon[2],
      ],
      rare: [
        saved?.chances?.rare?.[0] ?? DEFAULT_CRAFTING_RULES.chances.rare[0],
        saved?.chances?.rare?.[1] ?? DEFAULT_CRAFTING_RULES.chances.rare[1],
      ],
      epic: [
        saved?.chances?.epic?.[0] ?? DEFAULT_CRAFTING_RULES.chances.epic[0],
      ],
    },
    chanceMultiplier: saved?.chanceMultiplier ?? DEFAULT_CRAFTING_RULES.chanceMultiplier,
    maxSpreadPercent: saved?.maxSpreadPercent ?? DEFAULT_CRAFTING_RULES.maxSpreadPercent,
    stepCosts: [
      saved?.stepCosts?.[0] ?? DEFAULT_CRAFTING_RULES.stepCosts[0],
      saved?.stepCosts?.[1] ?? DEFAULT_CRAFTING_RULES.stepCosts[1],
      saved?.stepCosts?.[2] ?? DEFAULT_CRAFTING_RULES.stepCosts[2],
      saved?.stepCosts?.[3] ?? DEFAULT_CRAFTING_RULES.stepCosts[3],
    ],
    stepDurationHours: [
      saved?.stepDurationHours?.[0] ?? DEFAULT_CRAFTING_RULES.stepDurationHours[0],
      saved?.stepDurationHours?.[1] ?? DEFAULT_CRAFTING_RULES.stepDurationHours[1],
      saved?.stepDurationHours?.[2] ?? DEFAULT_CRAFTING_RULES.stepDurationHours[2],
      saved?.stepDurationHours?.[3] ?? DEFAULT_CRAFTING_RULES.stepDurationHours[3],
    ],
  }
}

const RARITY_ROWS: { key: keyof CraftingRules['chances']; tierIdx: number; label: string; color: string; steps: number }[] = [
  { key: 'common', tierIdx: 0, label: 'Common', color: '#b2bdc7', steps: 4 },
  { key: 'uncommon', tierIdx: 1, label: 'Uncommon', color: '#8bc595', steps: 3 },
  { key: 'rare', tierIdx: 2, label: 'Rare', color: '#88bfff', steps: 2 },
  { key: 'epic', tierIdx: 3, label: 'Epic', color: '#c693f3', steps: 1 },
]

export function AdminCraftingControls({
  saved,
  revision,
  busy,
  onSave,
}: {
  saved?: CraftingRules
  revision?: number
  busy: boolean
  onSave: SaveRules
}) {
  const [draft, setDraft] = useState<CraftingRules>(() => hydrateCrafting(saved))
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!dirty) setDraft(hydrateCrafting(saved))
  }, [saved, dirty])

  const updateDraft = (updater: (cur: CraftingRules) => CraftingRules) => {
    setDraft((cur) => updater(cur))
    setDirty(true)
  }

  const setChance = (tierKey: keyof CraftingRules['chances'], idx: number, value: number) => {
    const clamped = Math.max(1, Math.min(99, Math.round(Number.isFinite(value) ? value : 1)))
    updateDraft((cur) => {
      const nextRow = [...cur.chances[tierKey]]
      nextRow[idx] = clamped
      return {
        ...cur,
        chances: {
          ...cur.chances,
          [tierKey]: nextRow,
        } as CraftingRules['chances'],
      }
    })
  }

  const setStepCost = (idx: number, value: number) => {
    const clamped = Math.max(0, Math.min(500, Math.round((Number.isFinite(value) ? value : 0) * 100) / 100))
    updateDraft((cur) => {
      const next = [...cur.stepCosts] as [number, number, number, number]
      next[idx] = clamped
      return { ...cur, stepCosts: next }
    })
  }

  const setStepHours = (idx: number, value: number) => {
    const clamped = Math.max(0, Math.min(72, Math.round((Number.isFinite(value) ? value : 0) * 100) / 100))
    updateDraft((cur) => {
      const next = [...cur.stepDurationHours] as [number, number, number, number]
      next[idx] = clamped
      return { ...cur, stepDurationHours: next }
    })
  }

  const save = async () => {
    const ok = await onSave({ crafting: draft }, revision)
    if (ok) setDirty(false)
  }

  return (
    <section className="admin-section">
      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>⚒ Korttipajan Craftaus & Yhdistäminen</h2>
            <p className="admin-card-sub">
              Säädä varustepaikkojen avauksen perusprosentit, ajoituspalkin vaihteluväli (±%), eventti-kerroin, kultahinnat ja taonta-ajat.
              Kaikki muutokset päivittyvät suoraan pelaajille ja palvelimelle.
            </p>
          </div>
          <div className="admin-card-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => updateDraft((cur) => ({ ...cur, chanceMultiplier: 1 }))}
            >
              1× Normaali
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => updateDraft((cur) => ({ ...cur, chanceMultiplier: 1.25 }))}
            >
              ✨ +25% Eventti
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => updateDraft((cur) => ({ ...cur, chanceMultiplier: 1.5 }))}
            >
              🔥 1.5× Eventti
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => updateDraft((cur) => ({ ...cur, stepDurationHours: [0, 0, 0, 0] }))}
            >
              ⚡ Pikataonta (0 t)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(hydrateCrafting(undefined))
                setDirty(true)
              }}
            >
              ↺ Oletukset
            </button>
          </div>
        </div>

        <div className="admin-craft-global-grid">
          <label className="admin-field">
            <span>Globaali onnistumiskerroin (esim. 1.0 = normaali, 1.5 = +50% eventti)</span>
            <input
              type="number"
              min={0.25}
              max={3}
              step={0.05}
              value={draft.chanceMultiplier}
              onChange={(e) => updateDraft((cur) => ({ ...cur, chanceMultiplier: Math.max(0.25, Math.min(3, Number(e.target.value) || 1)) }))}
            />
          </label>
          <label className="admin-field">
            <span>Ajoituspalkin maksimivaihtelu (±% perusprosentin ympärillä, 0 = kiinteä)</span>
            <input
              type="number"
              min={0}
              max={20}
              step={1}
              value={draft.maxSpreadPercent}
              onChange={(e) => updateDraft((cur) => ({ ...cur, maxSpreadPercent: Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0))) }))}
            />
          </label>
        </div>

        <div className="admin-craft-matrix-wrap">
          <h3>Perusonnistumisprosentit harvinaisuuden ja päivitystason mukaan</h3>
          <table className="admin-table admin-craft-table">
            <thead>
              <tr>
                <th>Harvinaisuus</th>
                <th>+1 (1. uusi slotti)</th>
                <th>+2 (2. uusi slotti)</th>
                <th>+3 (3. uusi slotti)</th>
                <th>+4 (4. uusi slotti)</th>
              </tr>
            </thead>
            <tbody>
              {RARITY_ROWS.map((row) => (
                <tr key={row.key}>
                  <td>
                    <span className="admin-rarity-dot" style={{ background: row.color }} />
                    <strong>{row.label}</strong>
                  </td>
                  {[0, 1, 2, 3].map((stepIdx) => {
                    if (stepIdx >= row.steps) {
                      return <td key={stepIdx} className="is-na">—</td>
                    }
                    const val = draft.chances[row.key][stepIdx]
                    const preview = upgradeChanceRange(row.tierIdx, stepIdx + 1, draft)
                    return (
                      <td key={stepIdx}>
                        <div className="admin-craft-cell">
                          <input
                            type="number"
                            min={1}
                            max={99}
                            step={1}
                            value={val}
                            onChange={(e) => setChance(row.key, stepIdx, Number(e.target.value))}
                          />
                          <span className="admin-craft-unit">%</span>
                        </div>
                        <small className="admin-craft-preview">
                          Palkki: <b>{preview.min}–{preview.max}%</b>
                        </small>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-craft-matrix-wrap">
          <h3>Kultahinta ja taonta-aika per avattava varustepaikka</h3>
          <div className="admin-craft-steps-grid">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="admin-craft-step-card">
                <strong>{idx + 1}. uusi varustepaikka (+{idx + 1})</strong>
                <label className="admin-field">
                  <span>Hinta (🪙 kultaa)</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step={0.5}
                    value={draft.stepCosts[idx]}
                    onChange={(e) => setStepCost(idx, Number(e.target.value))}
                  />
                </label>
                <label className="admin-field">
                  <span>Taonta-aika (tuntia, 0 = välitön)</span>
                  <input
                    type="number"
                    min={0}
                    max={72}
                    step={0.5}
                    value={draft.stepDurationHours[idx]}
                    onChange={(e) => setStepHours(idx, Number(e.target.value))}
                  />
                </label>
                <small className="admin-craft-preview">
                  Näkyy pelaajalle: <b>{formatUpgradeDuration(draft.stepDurationHours[idx] * 3600 * 1000)}</b>
                </small>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-save-bar">
          <span>
            {dirty
              ? '⚠ Tallentamattomia muutoksia craftausasetuksissa'
              : '✓ Craftausasetukset synkronoitu palvelimen kanssa'}
          </span>
          <div className="admin-card-actions">
            {dirty && (
              <button type="button" disabled={busy} onClick={() => { setDraft(hydrateCrafting(saved)); setDirty(false) }}>
                Peru muutokset
              </button>
            )}
            <button type="button" className="primary" disabled={busy || !dirty} onClick={() => void save()}>
              💾 Tallenna craftausasetukset
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
