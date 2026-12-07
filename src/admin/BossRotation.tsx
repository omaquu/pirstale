import type { BossKind } from '../cards/card'
import type { BossRules, BossTuning, SaveRules } from './rules'
import { useRuleDraft } from './useRuleDraft'

const tuningDefaults: BossTuning = { damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 }
const tuningFields = [
  ['damageMultiplier', 'Iskuvahinko'],
  ['durabilityMultiplier', 'Kestävyys'],
  ['hpMultiplier', 'HP'],
] as const
const format = new Intl.NumberFormat('fi-FI')

type BossOption = { id: BossKind; name: string; baseline5Hp: number }

export function BossRotation({ bosses, saved, revision, busy, onSave }: {
  bosses: BossOption[]; saved?: BossRules; revision?: number; busy: boolean; onSave: SaveRules
}) {
  const edit = useRuleDraft<BossRules>(revision)
  const { draft } = edit
  const config = draft ?? saved ?? { rotation: bosses.map(boss => boss.id), balance: {} }
  const ordered = [
    ...config.rotation.map(id => bosses.find(boss => boss.id === id)).filter((boss): boss is BossOption => Boolean(boss)),
    ...bosses.filter(boss => !config.rotation.includes(boss.id)),
  ]
  const valid = config.rotation.length > 0 && Object.values(config.balance).every(tuning =>
    tuningFields.every(([key]) => Number.isFinite(tuning[key]) && tuning[key] >= .1 && tuning[key] <= 10))

  function toggle(id: BossKind) {
    const rotation = config.rotation.includes(id) ? config.rotation.filter(value => value !== id) : [...config.rotation, id]
    if (rotation.length) edit.change({ ...config, rotation })
  }

  function move(index: number, step: number) {
    const rotation = [...config.rotation]
    const [boss] = rotation.splice(index, 1)
    rotation.splice(index + step, 0, boss)
    edit.change({ ...config, rotation })
  }

  return (
    <form className="admin-rotation" onSubmit={async event => {
      event.preventDefault()
      if (draft && valid && !edit.stale && await onSave({ bosses: config }, edit.expectedRevision)) edit.discard()
    }}>
      <header className="admin-rule-heading">
        <div>
          <h2>Bossikierto ja vaikeus</h2>
          <p>Valitse kierrossa mukana olevat bossit ja niiden järjestys. Kertoimet otetaan käyttöön seuraavassa raidissa.</p>
        </div>
        <button type="submit" className="primary" disabled={!saved || busy || !draft || !valid || edit.stale}>Tallenna bossit</button>
      </header>
      {edit.stale && <div className="admin-rule-conflict" role="status">
        <span>Asetuksia päivitettiin muualla muokkauksen aikana.</span>
        <button type="button" onClick={edit.discard}>Lataa tallennetut arvot</button>
      </div>}
      <fieldset disabled={!saved || busy || edit.stale}>
        <legend className="admin-sr-only">Bossikierron asetukset</legend>
        {ordered.map(boss => {
          const index = config.rotation.indexOf(boss.id)
          const tuning = config.balance[boss.id] ?? tuningDefaults
          return (
            <section key={boss.id} className="admin-rotation-row" aria-label={boss.name}>
              <div className="admin-rotation-name">
                <label>
                  <input type="checkbox" checked={index >= 0} disabled={index >= 0 && config.rotation.length === 1}
                    onChange={() => toggle(boss.id)} />
                  <strong>{boss.name}</strong>
                </label>
                <span>{index >= 0 ? `Sija ${index + 1} kierrossa` : 'Pois kierrosta'}</span>
                {index >= 0 && <div className="admin-rotation-order">
                  <button type="button" aria-label={`Siirrä ${boss.name} ylemmäs`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" aria-label={`Siirrä ${boss.name} alemmas`} disabled={index === config.rotation.length - 1} onClick={() => move(index, 1)}>↓</button>
                </div>}
              </div>
              <div className="admin-rule-fields">
                {tuningFields.map(([key, label]) => (
                  <label key={key} className="admin-field">
                    <span>{label} (×)</span>
                    <input type="number" step="any" min={.1} max={10} required aria-label={`${boss.name} ${label}`}
                      value={Number.isFinite(tuning[key]) ? tuning[key] : ''}
                      onChange={event => edit.change({
                        ...config,
                        balance: { ...config.balance, [boss.id]: { ...tuning, [key]: event.currentTarget.valueAsNumber } },
                      })} />
                  </label>
                ))}
                <span className="admin-rotation-hp">
                  5 pelaajan HP <b>{Number.isFinite(tuning.hpMultiplier) ? format.format(Math.round(boss.baseline5Hp * tuning.hpMultiplier)) : '—'}</b>
                </span>
              </div>
            </section>
          )
        })}
      </fieldset>
      {!saved && <p className="admin-empty">Asetusten tallennus avautuu ylläpitoyhteyden mukana.</p>}
    </form>
  )
}
