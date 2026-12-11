import { jackpotOddsFor, jackpotPrizeKeys, jackpotRewardBounds, jackpotRewardsFor, validJackpotOdds } from '../cards/jackpotRaid.mjs'
import type { JackpotRewards, JackpotSettings } from './rules'

const prizeNames = { hero: 'Hahmopakka', gear: 'Ase ja varuste', gold: 'Omat kolikot', coinRain: 'Kolikkosade kaikille' }
const rewardNames: Record<keyof JackpotRewards, string> = {
  rarityBonus: 'Aseiden ja varusteiden raritybonus (%)',
  heroPacks: 'Hahmopakkoja per voitto',
  weapons: 'Asekortteja per voitto',
  equipment: 'Varustekortteja per voitto',
}
const shown = (value: number) => Number.isFinite(value) ? value : ''

export function jackpotSettingsFor(source?: Partial<JackpotSettings>): JackpotSettings {
  return {
    surpriseChance: source?.surpriseChance ?? 0,
    jackpotOdds: source?.jackpotOdds ?? jackpotOddsFor(),
    jackpotRewards: source?.jackpotRewards ?? jackpotRewardsFor(),
  }
}

export function JackpotFields({ settings, onChange }: { settings: JackpotSettings; onChange: (settings: JackpotSettings) => void }) {
  const { surpriseChance, jackpotOdds, jackpotRewards } = settings
  const loss = 100 - jackpotPrizeKeys.reduce((total, key) => total + jackpotOdds[key], 0)
  return <div className="jackpot-fields">
    <div className="admin-rule-fields">
      <label className="admin-field">
        <span>Yllätysraidin todennäköisyys (%)</span>
        <input type="number" step={1} min={0} max={100} required value={shown(Math.round(surpriseChance * 100))}
          onChange={event => onChange({ ...settings, surpriseChance: event.currentTarget.valueAsNumber / 100 })} />
      </label>
      {jackpotPrizeKeys.map(key => <label key={key} className="admin-field">
        <span>{prizeNames[key]} (%)</span>
        <input type="number" step={1} min={0} max={100} required value={shown(jackpotOdds[key])}
          onChange={event => onChange({ ...settings, jackpotOdds: { ...jackpotOdds, [key]: event.currentTarget.valueAsNumber } })} />
      </label>)}
    </div>
    <div className="admin-boss-calc" role="status">
      {validJackpotOdds(jackpotOdds) ? <>Ei voittoa <b>{loss} %</b></> : 'Palkintojen summan on oltava enintään 100 %.'}
    </div>
    <div className="admin-rule-fields">
      {(Object.keys(rewardNames) as (keyof JackpotRewards)[]).map(key => {
        const { min, max } = jackpotRewardBounds[key]
        return <label key={key} className="admin-field">
          <span>{rewardNames[key]}</span>
          <input type="number" step={1} min={min} max={max} required value={shown(jackpotRewards[key])}
            onChange={event => onChange({ ...settings, jackpotRewards: { ...jackpotRewards, [key]: event.currentTarget.valueAsNumber } })} />
        </label>
      })}
    </div>
  </div>
}
