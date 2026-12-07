import { bodyFor, hairStyles, hairColors, type Appearance } from '../cards/appearance.mjs'
import type { Draft } from '../cards/card'
import { faceNames, hasPlayerBase, playerFaces, visiblePlayerFace } from '../overlay/playerBaseAvailable'
import './avatar-editor.css'

export function AppearanceControls({
  draft, onChange, disabled,
}: {
  draft: Draft
  onChange: (changes: Appearance) => void
  disabled?: boolean
}) {
  const body = bodyFor(draft)
  const perusasu = hasPlayerBase
  const model = perusasu ? (body === 'm' ? 'perusasu-m' : 'perusasu') : body
  return (
    <fieldset className="avatar-editor" disabled={disabled}>
      <legend>Oma raidihahmo</legend>
      <label className="player-name">
        Hahmomalli
        <select value={model} onChange={(event) => onChange({ body: event.target.value as Appearance['body'], face: undefined })}>
          {perusasu ? <>
            <option value="perusasu">Perusasu – nainen</option>
            <option value="perusasu-m">Perusasu – mies</option>
          </> : <>
            <option value="f">Nainen</option>
            <option value="m">Mies</option>
          </>}
        </select>
      </label>
      {perusasu && <label className="player-name">Kasvot
        <select value={visiblePlayerFace(draft.appearance, body === 'm')}
          onChange={event => onChange({ body: model as Appearance['body'], face: event.target.value as Appearance['face'] })}>
          {playerFaces.map(face => <option value={face} key={face}>{faceNames[face]}</option>)}
        </select>
      </label>}
      <label className="player-name">
        Kampaus
        <select value={draft.appearance?.hair ?? (perusasu ? 0 : body === 'm' ? 1 : 0)}
          onChange={event => onChange({ hair: (Number(event.target.value) || undefined) as Appearance['hair'] })}>
          <option value={0}>Hahmon alkuperäinen</option>
          {hairStyles[body].map((style, index) => <option value={index + 1} key={style}>{style}</option>)}
        </select>
      </label>
      <label className="player-name">
        Hiusten väri
        <select value={draft.appearance?.color ?? 'natural'} onChange={(event) => onChange({ color: event.target.value, body: model as Appearance['body'] })}>
          {hairColors.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </fieldset>
  )
}

