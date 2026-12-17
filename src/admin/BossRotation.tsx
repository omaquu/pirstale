import { releasedPack } from '../cards/packRelease.mjs'
import { useState } from 'react'
import type { BossKind } from '../cards/card'
import { activeHeroPacks } from '../cards/heroPacks.mjs'
import {
  bossRewardBounds,
  createDefaultSeasons,
  defaultBossRewards,
  defaultSeasonPacks,
  rotationWeightFor,
  rotationWeightMax,
} from '../cards/raidBosses.mjs'
import { boosterPacks, equipmentPack } from '../player/trading.mjs'
import {
  defaultWeatherRules,
  normalizeWeatherRules,
  weatherDescription,
} from '../cards/raidWeather.mjs'
import type { BossRewards, BossRules, BossTuning, SeasonConfig, WeatherEffectRule, WeatherRules } from './rules'
import type { useRuleDraft } from './useRuleDraft'
import { JackpotFields, jackpotSettingsFor } from './JackpotFields'

const tuningDefaults: BossTuning = { damageMultiplier: 1, durabilityMultiplier: 1, hpMultiplier: 1 }
const seasonPackOptions = [
  { id: equipmentPack.id, label: equipmentPack.name, group: 'Varuste' },
  ...boosterPacks.filter(p => p.id !== equipmentPack.id).map(p => ({ id: p.id, label: p.name, group: 'Booster' })),
  ...activeHeroPacks.map(p => ({ id: p.id, label: `${p.name} (${p.theme})`, group: 'Hahmo' })),
].filter(pack => releasedPack(pack.id))
const format = new Intl.NumberFormat('fi-FI')


function scaledHp(base5Hp: number, count: number, hpMult: number) {
  const ramp = count > 5 ? 1 + ((count - 5) / 7) * 0.35 : 1
  return Math.round(Math.max(115, base5Hp * (count / 5) * ramp) * hpMult)
}

type BossOption = {
  id: BossKind
  name: string
  baseline5Hp: number
  equipDropMult?: number
  heroDropMult?: number
  rarityBonus?: number
  goldReward?: number
}

export function hydrateBossRules(saved: BossRules | undefined, bosses: BossOption[]): BossRules {
  const defaults = createDefaultSeasons() as SeasonConfig[]
  const seasons = saved?.seasons?.length ? saved.seasons : defaults
  const activeSeason = saved?.activeSeason && seasons.some(s => s.id === saved.activeSeason)
    ? saved.activeSeason
    : seasons[0].id
  const active = seasons.find(s => s.id === activeSeason) ?? seasons[0]
  return {
    activeSeason: active.id,
    rotation: active.rotation.length ? active.rotation : bosses.map(b => b.id),
    balance: active.balance ?? {},
    rewards: active.rewards ?? {},
    seasonPacks: active.seasonPacks ?? [...defaultSeasonPacks],
    weather: normalizeWeatherRules(active.weather ?? saved?.weather ?? defaultWeatherRules) as WeatherRules,
    ...jackpotSettingsFor(saved?.seasons?.length ? active : saved ?? active),
    rotationMode: active.rotationMode,
    rotationWeights: active.rotationWeights,
    seasons,
  }
}

export function BossRotation({ bosses, saved, config, edit, busy, error, onSave }: {
  bosses: BossOption[]; saved?: BossRules; config: BossRules; edit: ReturnType<typeof useRuleDraft<BossRules>>
  busy: boolean; error: string; onSave: () => Promise<boolean>
}) {
  const [editingBoss, setEditingBoss] = useState<BossKind | null>(null)
  const { draft } = edit
  const seasons = config.seasons ?? (createDefaultSeasons() as SeasonConfig[])
  const activeSeason = seasons.find(s => s.id === config.activeSeason) ?? seasons[0]

  const ordered = [
    ...activeSeason.rotation.map(id => bosses.find(boss => boss.id === id)).filter((boss): boss is BossOption => Boolean(boss)),
    ...bosses.filter(boss => !activeSeason.rotation.includes(boss.id)),
  ]

  const tuningFor = (season: SeasonConfig, id: BossKind): BossTuning => ({
    ...tuningDefaults,
    ...(season.balance?.[id] ?? {}),
  })
  const rewardsFor = (season: SeasonConfig, id: BossKind): BossRewards => ({
    ...defaultBossRewards(id),
    ...(season.rewards?.[id] ?? {}),
  })

  const weatherFor = (season: SeasonConfig): WeatherRules =>
    normalizeWeatherRules(season.weather ?? config.weather ?? defaultWeatherRules) as WeatherRules

  function updateSeasons(nextSeasons: SeasonConfig[], nextActiveId = activeSeason.id) {
    const active = nextSeasons.find(s => s.id === nextActiveId) ?? nextSeasons[0]
    edit.change({
      activeSeason: active.id,
      rotation: [...active.rotation],
      balance: { ...active.balance },
      rewards: { ...active.rewards },
      seasonPacks: [...active.seasonPacks],
      weather: weatherFor(active),
      ...jackpotSettingsFor(active),
      rotationMode: active.rotationMode,
      rotationWeights: active.rotationWeights,
      seasons: nextSeasons,
    })
  }

  function updateActiveSeason(updater: (current: SeasonConfig) => SeasonConfig) {
    const nextSeasons = seasons.map(s => (s.id === activeSeason.id ? updater(s) : s))
    updateSeasons(nextSeasons, activeSeason.id)
  }

  function selectSeason(seasonId: string) {
    setEditingBoss(null)
    updateSeasons(seasons, seasonId)
  }

  function addSeason() {
    const nextNum = seasons.length + 1
    const id = `season-${nextNum}-${Date.now().toString(36).slice(-3)}`
    const created: SeasonConfig = {
      id,
      name: `Season ${nextNum}`,
      rotation: [...activeSeason.rotation],
      balance: Object.fromEntries(bosses.map(b => [b.id, { ...tuningFor(activeSeason, b.id) }])),
      rewards: Object.fromEntries(bosses.map(b => [b.id, { ...rewardsFor(activeSeason, b.id) }])),
      seasonPacks: [...activeSeason.seasonPacks],
      weather: weatherFor(activeSeason),
      ...jackpotSettingsFor(activeSeason),
      rotationMode: activeSeason.rotationMode,
      rotationWeights: { ...activeSeason.rotationWeights },
    }
    setEditingBoss(null)
    updateSeasons([...seasons, created], id)
  }

  function toggleBoss(id: BossKind) {
    updateActiveSeason(s => {
      const rotation = s.rotation.includes(id) ? s.rotation.filter(value => value !== id) : [...s.rotation, id]
      return rotation.length ? { ...s, rotation } : s
    })
  }

  function moveBoss(index: number, step: number) {
    updateActiveSeason(s => {
      const rotation = [...s.rotation]
      const [boss] = rotation.splice(index, 1)
      rotation.splice(index + step, 0, boss)
      return { ...s, rotation }
    })
  }

  function toggleSeasonPack(packId: string) {
    updateActiveSeason(s => {
      const next = s.seasonPacks.includes(packId)
        ? s.seasonPacks.filter(id => id !== packId)
        : [...s.seasonPacks, packId]
      return { ...s, seasonPacks: next }
    })
  }

  function patchBalance(bossId: BossKind, key: keyof BossTuning, value: number) {
    updateActiveSeason(s => ({
      ...s,
      balance: { ...s.balance, [bossId]: { ...tuningFor(s, bossId), [key]: value } },
    }))
  }

  function patchReward(bossId: BossKind, key: keyof BossRewards, value: number) {
    updateActiveSeason(s => ({
      ...s,
      rewards: { ...s.rewards, [bossId]: { ...rewardsFor(s, bossId), [key]: value } },
    }))
  }

  function patchWeather(kind: keyof WeatherRules, key: keyof WeatherEffectRule, value: number) {
    updateActiveSeason(s => {
      const current = weatherFor(s)
      return {
        ...s,
        weather: {
          ...current,
          [kind]: { ...current[kind], [key]: value },
        },
      }
    })
  }

  const activeWeather = weatherFor(activeSeason)
  const jackpot = jackpotSettingsFor(activeSeason)
  const weighted = activeSeason.rotationMode === 'weighted'
  const totalWeight = activeSeason.rotation.reduce((sum, id) => sum + rotationWeightFor(activeSeason.rotationWeights, id), 0)
  const probability = new Intl.NumberFormat('fi-FI', { style: 'percent', maximumFractionDigits: 1 })

  return (
    <form className="admin-rotation" onSubmit={async event => {
      event.preventDefault()
      void onSave()
    }}>
      <header className="admin-rule-heading">
        <div>
          <h2>Seasonit, bossikierto &amp; asetukset</h2>
          <p>
            Vaihda aktiivista seasonia tai muokkaa yksittäistä bossia <b>Muokkaa</b>-napista. Jokaisella seasonilla on oma bossikierto, bossien arvot ja korttipaketit.
          </p>
        </div>
        {bosses.some(boss => boss.id === 'jackpot') && <button type="button" className="admin-edit-btn" onClick={() => {
          setEditingBoss('jackpot')
          document.getElementById('admin-rotation-jackpot')?.scrollIntoView({ block: 'center' })
        }}>Onnenpotin todennäköisyydet</button>}
        <button type="submit" className="primary" disabled={!saved || busy || !draft || Boolean(error) || edit.stale}>
          Tallenna season &amp; bossit
        </button>
      </header>

      {draft && error && <p role="status">{error}</p>}
      {edit.stale && <div className="admin-rule-conflict" role="status">
        <span>Asetuksia päivitettiin muualla muokkauksen aikana.</span>
        <button type="button" onClick={edit.discard}>Lataa tallennetut arvot</button>
      </div>}

      <fieldset disabled={!saved || busy || edit.stale}>
        <legend className="admin-sr-only">Seasonin ja bossien asetukset</legend>

        <div className="admin-season-bar" role="tablist" aria-label="Seasonin valinta">
          {seasons.map(season => (
            <button
              key={season.id}
              type="button"
              role="tab"
              aria-selected={season.id === activeSeason.id}
              className={`admin-season-tab${season.id === activeSeason.id ? ' active' : ''}`}
              onClick={() => selectSeason(season.id)}
            >
              {season.name}
            </button>
          ))}
          {seasons.length < 12 && (
            <button type="button" className="admin-season-add" onClick={addSeason}>
              + Uusi season
            </button>
          )}
          <label className="admin-season-name">
            <span>Seasonin nimi</span>
            <input
              type="text"
              maxLength={40}
              value={activeSeason.name}
              onChange={event => updateActiveSeason(s => ({ ...s, name: event.currentTarget.value }))}
            />
          </label>
        </div>

        <section className="admin-season-packs" aria-label="Seasonin korttipaketit">
          <div className="admin-season-head">
            <strong>{activeSeason.name} · Raid-korttipaketit ({activeSeason.seasonPacks.length}/{seasonPackOptions.length})</strong>
            <span>Valitse, mitkä korttipaketit voivat pudota raideista tässä seasonissa.</span>
          </div>
          <div className="admin-season-grid">
            {seasonPackOptions.map(pack => {
              const checked = activeSeason.seasonPacks.includes(pack.id)
              return (
                <label key={pack.id} className={`admin-pack-pill${checked ? ' active' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleSeasonPack(pack.id)} />
                  <span>{pack.label}</span>
                  <small>{pack.group}</small>
                </label>
              )
            })}
          </div>
        </section>

        <section className="admin-season-packs admin-weather-panel" aria-label="Sääilmiöt ja ympäristöefektit">
          <div className="admin-season-head">
            <strong>Sääilmiöt (Ympäristöefektit)</strong>
            <span>Säädä erikseen kuinka usein sade ja hiekkamyrsky esiintyvät sekä niiden buffit ja debuffit.</span>
          </div>
          <div className="admin-weather-grid">
            {([
              { id: 'rain', icon: '🌧', title: 'Vesisade', scope: 'Meripöytä · Seittiluola · Neon' },
              { id: 'sandstorm', icon: '🌪', title: 'Hiekkamyrsky', scope: 'Aavikkodyynit · Hiekkamato' },
              { id: 'sunlight', icon: '☀️', title: 'Häikäisy (Verhot auki)', scope: 'WoW-pelaaja · Sokaiseva valo' },
            ] as const).map(env => {
              const eff = activeWeather[env.id]
              return (
                <div key={env.id} className="admin-weather-card">
                  <div className="admin-weather-card-head">
                    <strong>{env.icon} {env.title}</strong>
                    <span className="pill-subtle">{env.scope}</span>
                  </div>
                  <div className="admin-weather-fields">
                    <label className="admin-field">
                      <span>Todennäköisyys (%)</span>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        max={100}
                        required
                        aria-label={`${env.title} Todennäköisyys (%)`}
                        value={Number.isFinite(eff.chance) ? Math.round(eff.chance * 100) : ''}
                        onChange={e => patchWeather(env.id, 'chance', e.currentTarget.valueAsNumber / 100)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Debuff: Huti-%</span>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        max={80}
                        required
                        aria-label={`${env.title} Pelaajien huti (%)`}
                        value={Number.isFinite(eff.missChance) ? Math.round(eff.missChance * 100) : ''}
                        onChange={e => patchWeather(env.id, 'missChance', e.currentTarget.valueAsNumber / 100)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Debuff: Bossi DMG +%</span>
                      <input
                        type="number"
                        step="5"
                        min={0}
                        max={200}
                        required
                        aria-label={`${env.title} Bossin lisävahinko (%)`}
                        value={Number.isFinite(eff.bossDamageBonus) ? Math.round(eff.bossDamageBonus * 100) : ''}
                        onChange={e => patchWeather(env.id, 'bossDamageBonus', e.currentTarget.valueAsNumber / 100)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Buff: Drop &amp; Kulta +%</span>
                      <input
                        type="number"
                        step="5"
                        min={0}
                        max={200}
                        required
                        aria-label={`${env.title} Drop-bonus (%)`}
                        value={Number.isFinite(eff.dropBonus) ? Math.round(eff.dropBonus * 100) : ''}
                        onChange={e => patchWeather(env.id, 'dropBonus', e.currentTarget.valueAsNumber / 100)}
                      />
                    </label>
                  </div>
                  <div className="admin-boss-calc">
                    <b>{Math.round(eff.chance * 100)} %</b> kierroksista · {weatherDescription(env.id, activeWeather)}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <h3 className="admin-rotation-title">Bossikierto <small>{activeSeason.rotation.length} bossia kierrossa</small></h3>
        <label className="admin-field admin-rotation-mode">
          <span>Bossien valinta</span>
          <select value={weighted ? 'weighted' : 'ordered'} onChange={event => {
            const rotationMode = event.currentTarget.value === 'weighted' ? 'weighted' : 'ordered'
            updateActiveSeason(season => ({ ...season, rotationMode }))
          }}>
            <option value="ordered">Järjestyksessä</option>
            <option value="weighted">Todennäköisyyksillä</option>
          </select>
        </label>
        {weighted && <p>Paino 0 jättää bossin arvonnan ulkopuolelle. Prosentit koskevat kierron arvontaa.</p>}
        <div className="admin-rotation-grid">
        {ordered.map(boss => {
          const index = activeSeason.rotation.indexOf(boss.id)
          const tuning = tuningFor(activeSeason, boss.id)
          const reward = rewardsFor(activeSeason, boss.id)
          const weight = rotationWeightFor(activeSeason.rotationWeights, boss.id)
          const isEditing = editingBoss === boss.id
          const hp1 = scaledHp(reward.baseHp, 1, tuning.hpMultiplier)
          const hp5 = scaledHp(reward.baseHp, 5, tuning.hpMultiplier)
          const hp12 = scaledHp(reward.baseHp, 12, tuning.hpMultiplier)
          const extra12Pct = Math.round(reward.extraAttackMax * 100)
          return (
            <section key={boss.id} id={`admin-rotation-${boss.id}`} className={`admin-rotation-row${index >= 0 ? ' in-rotation' : ''}${isEditing ? ' editing' : ''}`} aria-label={boss.name}>
              <div className="admin-rotation-compact">
                <div className="admin-rotation-name">
                  <label>
                    <input
                      type="checkbox"
                      checked={index >= 0}
                      disabled={index >= 0 && activeSeason.rotation.length === 1}
                      onChange={() => toggleBoss(boss.id)}
                    />
                    <strong>{boss.name}</strong>
                  </label>
                  <span>{index >= 0 ? (weighted ? (totalWeight > 0 ? probability.format(weight / totalWeight) : '–') : `Sija ${index + 1}`) : 'Pois kierrosta'}</span>
                  {index >= 0 && !weighted && (
                    <div className="admin-rotation-order">
                      <button type="button" aria-label={`Siirrä ${boss.name} ylemmäs`} disabled={index === 0} onClick={() => moveBoss(index, -1)}>↑</button>
                      <button type="button" aria-label={`Siirrä ${boss.name} alemmas`} disabled={index === activeSeason.rotation.length - 1} onClick={() => moveBoss(index, 1)}>↓</button>
                    </div>
                  )}
                </div>

                {index >= 0 && weighted && <label className="admin-field admin-boss-weight">
                  <span>Paino</span>
                  <input aria-label={`Paino: ${boss.name}`} type="number" step={1} min={0} max={rotationWeightMax} required
                    value={Number.isFinite(weight) ? weight : ''} onChange={event => {
                      const value = event.currentTarget.valueAsNumber
                      updateActiveSeason(season => ({ ...season, rotationWeights: { ...season.rotationWeights, [boss.id]: value } }))
                    }} />
                </label>}
                <div className="admin-boss-summary">
                  {boss.id === 'jackpot' ? <span>Yllätys <b>{Math.round(jackpot.surpriseChance * 100)} %</b></span> : <>
                  <span>HP 5p/12p: <b>{format.format(hp5)} / {format.format(hp12)}</b></span>
                  <span>DMG: <b>×{tuning.damageMultiplier}</b></span>
                  <span>Lisähyökkäys 12p: <b>{extra12Pct}%</b></span>
                  <span>Drop: <b>{reward.equipDropMult}× / {reward.heroDropMult}×</b></span>
                  <span><b>{reward.goldReward} 🪙</b></span>
                  </>}
                </div>

                <button
                  type="button"
                  className={`admin-edit-btn${isEditing ? ' active' : ''}`}
                  aria-label={isEditing ? `Valmis: ${boss.name}` : `Muokkaa: ${boss.name}`}
                  aria-expanded={isEditing}
                  onClick={() => setEditingBoss(isEditing ? null : boss.id)}
                >
                  {isEditing ? 'Valmis' : boss.id === 'jackpot' ? 'Todennäköisyydet' : 'Muokkaa'}
                </button>
              </div>

              {isEditing && boss.id === 'jackpot' && <div className="admin-boss-editor">
                <div className="admin-season-head">
                  <strong>Onnenpotin ilmestyminen ja palkinnot</strong>
                  <span>Yllätys voi ilmestyä muiden bossien väliin. Kierron seuraava bossi tulee sen jälkeen. Kierrossa valittu Onnenpotti tulee omalla vuorollaan.</span>
                </div>
                <JackpotFields settings={jackpot} onChange={settings => updateActiveSeason(season => ({ ...season, ...settings }))} />
              </div>}
              {isEditing && boss.id !== 'jackpot' && (
                <div className="admin-boss-editor">
                  <div className="admin-rule-fields">
                    <label className="admin-field">
                      <span>Perus-HP (5p)</span>
                      <input
                        type="number"
                        step="10"
                        min={bossRewardBounds.baseHp.min}
                        max={bossRewardBounds.baseHp.max}
                        required
                        aria-label={`${boss.name} Perus-HP (5p)`}
                        value={Number.isFinite(reward.baseHp) ? reward.baseHp : ''}
                        onChange={e => patchReward(boss.id, 'baseHp', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>HP-kerroin (×)</span>
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        max={10}
                        required
                        aria-label={`${boss.name} HP`}
                        value={Number.isFinite(tuning.hpMultiplier) ? tuning.hpMultiplier : ''}
                        onChange={e => patchBalance(boss.id, 'hpMultiplier', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Iskuvahinko (×)</span>
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        max={10}
                        required
                        aria-label={`${boss.name} Iskuvahinko`}
                        value={Number.isFinite(tuning.damageMultiplier) ? tuning.damageMultiplier : ''}
                        onChange={e => patchBalance(boss.id, 'damageMultiplier', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Kestävyys (×)</span>
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        max={10}
                        required
                        aria-label={`${boss.name} Kestävyys`}
                        value={Number.isFinite(tuning.durabilityMultiplier) ? tuning.durabilityMultiplier : ''}
                        onChange={e => patchBalance(boss.id, 'durabilityMultiplier', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Lisähyökkäys 12p (%)</span>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        max={100}
                        required
                        aria-label={`${boss.name} Lisähyökkäys 12p (%)`}
                        value={Number.isFinite(reward.extraAttackMax) ? Math.round(reward.extraAttackMax * 100) : ''}
                        onChange={e => patchReward(boss.id, 'extraAttackMax', e.currentTarget.valueAsNumber / 100)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Varuste-drop (×)</span>
                      <input
                        type="number"
                        step="any"
                        min={bossRewardBounds.equipDropMult.min}
                        max={bossRewardBounds.equipDropMult.max}
                        required
                        aria-label={`${boss.name} Varuste-drop (×)`}
                        value={Number.isFinite(reward.equipDropMult) ? reward.equipDropMult : ''}
                        onChange={e => patchReward(boss.id, 'equipDropMult', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Hahmo-drop (×)</span>
                      <input
                        type="number"
                        step="any"
                        min={bossRewardBounds.heroDropMult.min}
                        max={bossRewardBounds.heroDropMult.max}
                        required
                        aria-label={`${boss.name} Hahmo-drop (×)`}
                        value={Number.isFinite(reward.heroDropMult) ? reward.heroDropMult : ''}
                        onChange={e => patchReward(boss.id, 'heroDropMult', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Rarity (+%)</span>
                      <input
                        type="number"
                        step="any"
                        min={bossRewardBounds.rarityBonus.min}
                        max={bossRewardBounds.rarityBonus.max}
                        required
                        aria-label={`${boss.name} Rarity (+%)`}
                        value={Number.isFinite(reward.rarityBonus) ? reward.rarityBonus : ''}
                        onChange={e => patchReward(boss.id, 'rarityBonus', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>Kolikot</span>
                      <input
                        type="number"
                        step="any"
                        min={bossRewardBounds.goldReward.min}
                        max={bossRewardBounds.goldReward.max}
                        required
                        aria-label={`${boss.name} Kolikot`}
                        value={Number.isFinite(reward.goldReward) ? reward.goldReward : ''}
                        onChange={e => patchReward(boss.id, 'goldReward', e.currentTarget.valueAsNumber)}
                      />
                    </label>
                  </div>
                  <div className="admin-boss-calc">
                    Skaalattu HP: <b>1p {format.format(hp1)}</b> · <b>5p {format.format(hp5)}</b> · <b>12p {format.format(hp12)}</b> · Lisähyökkäys: <b>1p 0% → 5p {Math.round(extra12Pct * (4 / 11))}% → 12p {extra12Pct}%</b>
                  </div>
                </div>
              )}
            </section>
          )
        })}
        </div>
      </fieldset>
      {!saved && <p className="admin-empty">Asetusten tallennus avautuu ylläpitoyhteyden mukana.</p>}
    </form>
  )
}