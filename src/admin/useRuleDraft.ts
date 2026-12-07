import { useState } from 'react'

export function useRuleDraft<T>(revision?: number) {
  const [edit, setEdit] = useState<{ value: T; revision?: number }>()
  return {
    draft: edit?.value,
    stale: Boolean(edit && edit.revision !== revision),
    expectedRevision: edit ? edit.revision : revision,
    change(value: T) {
      setEdit(current => ({ value, revision: current ? current.revision : revision }))
    },
    discard() {
      setEdit(undefined)
    },
  }
}
