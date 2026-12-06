import { bodyFor, hairStyles, hairColors, type Appearance } from '../cards/appearance.mjs'
import type { Draft } from '../cards/card'
import { hasPlayerBase } from '../overlay/playerBaseAvailable'
import './avatar-editor.css'

export function AppearanceControls({
  draft, onChange, disabled,
}: {
  draft: Draft
  onChange: (changes: Appearance) => void
  disabled?: boolean
}) {
  const body = bodyFor(draft)
  const perusasu = hasPlayerBase && (draft.appearance?.body === 'perusasu' || (!draft.appearance && draft.hero?.name === 'Selia'))
  return (
    <fieldset className="avatar-editor" disabled={disabled}>
      <legend>Oma raidihahmo</legend>
      <label className="player-name">
        Hahmomalli
        <select value={perusasu ? 'perusasu' : body} onChange={(event) => onChange({ body: event.target.value as Appearance['body'] })}>
          {hasPlayerBase && <option value="perusasu">Perusasu · Gaussian</option>}
          <option value="f">Nainen</option>
          <option value="m">Mies</option>
        </select>
      </label>
      <label className="player-name">
        Kampaus
        {perusasu ? <select disabled value="native"><option value="native">Alkuperäinen</option></select> : <select value={draft.appearance?.hair ?? (body === 'm' || draft.hero?.name === 'Kaarna' ? 1 : 0)}
          onChange={(event) => onChange({ hair: (Number(event.target.value) || undefined) as Appearance['hair'] })}>
          {body === 'f' && draft.hero?.name !== 'Kaarna' && <option value={0}>Hahmon alkuperäinen</option>}
          {hairStyles[body].map((style, index) => <option value={index + 1} key={style}>{style}</option>)}
        </select>}
      </label>
      <label className="player-name">
        Hiusten väri
        <select value={draft.appearance?.color ?? 'natural'} onChange={(event) => onChange({ color: event.target.value, body: perusasu ? 'perusasu' : body })}>
          {hairColors.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </fieldset>
  )
}

