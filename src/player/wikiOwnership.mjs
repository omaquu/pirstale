/** A private profile response supplies the complete hero roster and server stock.
 * An absent response cannot establish that a card is missing.
 * @param {import('../cards/card').PracticeTable | undefined} table
 * @param {import('../viewer/playerProfile').Save} save
 * @returns {Map<string,number> | null}
 */
export function wikiOwnedCards(table, save) {
  if (!table?.gearStock || !Array.isArray(table.heroes)) return null
  const owned = new Map()
  function add(id, count = 1) {
    if (typeof id === 'string' && id && Number.isSafeInteger(count) && count > 0) {
      owned.set(id, (owned.get(id) ?? 0) + count)
    }
  }
  for (const [id, count] of Object.entries(table.gearStock)) add(id, count)
  for (const [id, count] of Object.entries(table.binder?.gear ?? {})) add(id, count)
  // Older accounts keep loose browser copies until the server confirms the import.
  const legacy = table.browserCardsImported === false
  if (legacy) for (const [id, count] of Object.entries(save.copies)) add(id, count)
  for (const row of [...table.heroes, ...(table.binder?.heroes ?? [])]) {
    add('hero:' + row.hero.name)
    const active = row.hero.id === table.active
    const savedActive = legacy && active && save.draft.hero?.id === row.hero.id
      && save.generation !== undefined && save.generation === row.condition?.generation
    const serverDraft = active && table.ownDraft ? table.ownDraft : row.draft
    const draft = serverDraft ?? (savedActive ? save.draft : undefined)
    if (!draft) continue
    add(draft.weapon)
    for (const id of Object.values(draft.parts ?? {})) add(id)
  }
  return owned
}
