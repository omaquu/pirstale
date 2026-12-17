import { useEffect, useMemo, useState } from 'react'
import type { PracticeTable } from '../cards/card'
import type { Save } from '../viewer/playerProfile'
import { releasedPack } from '../cards/packRelease.mjs'
import { equipmentPack } from './trading.mjs'

export type VaultSection = 'heroes' | 'gear' | 'packs'
const sections: VaultSection[] = ['heroes', 'gear', 'packs']
type VaultCounts = Record<VaultSection, Record<string, number>>
type SeenLoot = { profile: string; counts: VaultCounts }

const storageKey = (profile: string) => 'pirstale.inventory.seen.' + profile

function readSeen(profile: string): SeenLoot | null {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(profile)) ?? 'null')
    return stored?.heroes && stored?.gear && stored?.packs ? { profile, counts: stored } : null
  } catch {
    return null
  }
}

export function useVaultNotice(table: PracticeTable | undefined, save: Save, visibleSection?: VaultSection) {
  const { profile, copies } = save
  const current = useMemo<VaultCounts | undefined>(() => {
    if (!table) return
    const gear = { ...table.gearStock }
    if (!table.browserCardsImported) {
      for (const [id, count] of Object.entries(copies)) gear[id] = (gear[id] ?? 0) + count
    }
    return {
      heroes: Object.fromEntries((table.heroes ?? []).map(({ hero }) => [hero.id, 1])),
      gear,
      packs: { ...Object.fromEntries(Object.entries(table.heroPackInventory ?? {}).filter(([id]) => releasedPack(id))), [equipmentPack.id]: table.packs ?? 0, generic: table.characterPacks ?? 0 },
    }
  }, [copies, table])
  const [record, setRecord] = useState<SeenLoot | null>(() => readSeen(profile))
  const seen = record?.profile === profile ? record.counts : undefined

  useEffect(() => {
    if (!current) return
    const previous = seen ?? readSeen(profile)?.counts ?? current
    const counts = { ...previous }
    for (const section of sections) {
      counts[section] = Object.fromEntries(Object.entries(current[section]).map(([id, count]) => [
        id, visibleSection === section ? count : Math.min(count, previous[section][id] ?? 0),
      ]))
    }
    if (seen && JSON.stringify(seen) === JSON.stringify(counts)) return
    setRecord({ profile, counts })
    try { localStorage.setItem(storageKey(profile), JSON.stringify(counts)) } catch { /* Continue in memory. */ }
  }, [current, profile, seen, visibleSection])

  const unread = sections.filter(section => section !== visibleSection && current && seen
    && Object.entries(current[section]).some(([id, count]) => count > (seen[section][id] ?? 0)))
  return unread
}
