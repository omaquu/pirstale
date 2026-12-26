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

export type UnreadLootIds = Record<VaultSection, string[]>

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

  // Capture which exact item IDs were unread right when the player enters Varasto so VaultV2 can surface them FIRST!
  const [recentNewIds, setRecentNewIds] = useState<UnreadLootIds>({ heroes: [], gear: [], packs: [] })

  useEffect(() => {
    if (!current) return
    const previous = seen ?? readSeen(profile)?.counts ?? current
    const freshInVisit: UnreadLootIds = { heroes: [], gear: [], packs: [] }
    let hasAnyFresh = false
    for (const section of sections) {
      for (const [id, count] of Object.entries(current[section])) {
        if (count > (previous[section]?.[id] ?? 0)) {
          freshInVisit[section].push(id)
          hasAnyFresh = true
        }
      }
    }
    if (visibleSection && hasAnyFresh) {
      setRecentNewIds((prev) => ({
        heroes: Array.from(new Set([...prev.heroes, ...freshInVisit.heroes])),
        gear: Array.from(new Set([...prev.gear, ...freshInVisit.gear])),
        packs: Array.from(new Set([...prev.packs, ...freshInVisit.packs])),
      }))
    }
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

  // Clear session-highlighted new IDs only when leaving Varasto completely
  useEffect(() => {
    if (!visibleSection) {
      setRecentNewIds({ heroes: [], gear: [], packs: [] })
    }
  }, [visibleSection])

  const unreadIds = useMemo<UnreadLootIds>(() => {
    const out: UnreadLootIds = { heroes: [], gear: [], packs: [] }
    if (!current || !seen) return out
    for (const section of sections) {
      out[section] = Object.entries(current[section])
        .filter(([id, count]) => count > (seen[section]?.[id] ?? 0))
        .map(([id]) => id)
    }
    return out
  }, [current, seen])

  const unread = sections.filter(section => section !== visibleSection && unreadIds[section].length > 0)
  return { unread, unreadIds, recentNewIds }
}
