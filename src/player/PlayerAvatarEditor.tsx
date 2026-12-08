import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react'
import { readAppearance, sameAppearance, type Appearance } from '../cards/appearance.mjs'
import type { Draft } from '../cards/card'
import { starterHero } from '../cards/heroes.mjs'
import { AppearanceControls } from '../viewer/AppearanceControls'
import '../viewer/workshop.css'

const HeroPreview = lazy(() => import('../viewer/HeroPreview3D'))

export default function PlayerAvatarEditor({ draft, saving, disabled, onSave }: {
  draft: Draft
  saving: boolean
  disabled: boolean
  onSave: (appearance: Appearance | undefined, expected: Appearance | undefined) => Promise<void>
}) {
  const [edit, setEdit] = useState<{ appearance?: Appearance; expected?: Appearance }>()
  const [practice, setPractice] = useState(false)
  const [status, setStatus] = useState('')
  const appearance = edit ? edit.appearance : draft.appearance
  const editedDraft = useMemo(() => ({ ...draft, appearance }), [draft, appearance])
  const previewDraft = useDeferredValue(editedDraft)
  const dirty = Boolean(edit && !sameAppearance(appearance, draft.appearance))
  const changedElsewhere = Boolean(dirty && !sameAppearance(edit?.expected, draft.appearance))

  async function save() {
    if (!edit || !dirty || changedElsewhere || disabled || saving) return
    setStatus('')
    try {
      await onSave(appearance, edit.expected)
      setEdit(undefined)
      setStatus('Hahmon ulkonäkö tallennettu kortille.')
    } catch (error) {
      setStatus((error as Error).message === '409'
        ? 'Hahmokortti muuttui. Tarkista uusimmat arvot ennen seuraavaa tallennusta.'
        : 'Tallennus ei onnistunut. Voit yrittää uudelleen.')
    }
  }

  return <section className="avatar-creator player-avatar-editor" aria-label="Pelaajahahmon luonti">
    <div className="avatar-modes" role="group" aria-label="Hahmon näkymä">
      <button className="avatar-creator-button" type="button" aria-pressed={!practice} onClick={() => setPractice(false)}>Muokkaa ulkonäköä</button>
      <button className="avatar-creator-button" type="button" aria-pressed={practice} onClick={() => setPractice(true)}>Harjoittele</button>
    </div>
    <div className={practice ? undefined : 'avatar-creator-layout'}>
      <Suspense fallback={<div className="hero-3d-box loading" role="status">3D-hahmoa ladataan.</div>}>
        <HeroPreview key={practice ? 'practice' : 'creator'} draft={previewDraft} label={draft.hero?.name ?? starterHero.name} creator={!practice} />
      </Suspense>
      {!practice && <AppearanceControls draft={editedDraft} disabled={saving} onChange={(changes) => {
        setStatus('')
        setEdit(current => ({
          expected: current ? current.expected : draft.appearance,
          appearance: readAppearance({ ...(current ? current.appearance : draft.appearance), ...changes }),
        }))
      }} />}
    </div>
    <div className="avatar-modes player-avatar-actions">
      <button className="player-button" type="button" disabled={!dirty || changedElsewhere || saving || disabled}
        onClick={() => void save()}>{saving ? 'Tallennetaan…' : 'Tallenna hahmo kortille'}</button>
      {dirty && <button className="avatar-creator-button" type="button" disabled={saving} onClick={() => {
        setEdit(undefined)
        setStatus('')
      }}>{changedElsewhere ? 'Lataa uusimmat arvot' : 'Peru muutokset'}</button>}
      {(changedElsewhere || status) && <span role="status">{changedElsewhere
        ? 'Kortin ulkonäkö päivitettiin toisessa ikkunassa.' : status}</span>}
    </div>
  </section>
}
