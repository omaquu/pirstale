import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collection, itemTier, slotRequirements, weaponCards } from '../src/cards/equipment.mjs'
import { activeHeroPacks } from '../src/cards/heroPacks.mjs'
import { betaCardSet } from '../src/cards/packPools.mjs'
import { tiers } from '../src/cards/heroes.mjs'
import { releasedPack, releasedPackIds } from '../src/cards/packRelease.mjs'
import { makePlayerWikiCatalog, wikiItems, wikiPacks } from '../src/cards/playerWikiCatalog.mjs'

const byId = new Map(wikiItems.map(item => [item.id,item]))
const ids = items => items.map(item => item.id)
const heroIds = names => names.map(name => 'hero:'+name)
const groups = id => wikiPacks.find(pack => pack.id===id).groups.map(group => group.itemIds)
const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-10, actual+' vs '+expected)

// Mirella's quest-only set never drops from packs, so pack pools list only droppable gear.
const droppable = collection.filter(item => !item.questOnly)

test('each pack lists its actual pools, including themed accessories, without unreleased editions', () => {
  assert.deepEqual(groups('equipment'),[ids(droppable)])
  assert.deepEqual(groups('weapons'),[ids(weaponCards)])
  assert.deepEqual(ids(wikiPacks),releasedPackIds)
  for (const p of activeHeroPacks.filter(p=>releasedPack(p.id))) assert.deepEqual(groups(p.id),[heroIds(p.heroes),ids(droppable)])
  for (const {id,groups: contents} of wikiPacks) for (const group of contents) {
    for (const itemId of group.itemIds) {
      const item=byId.get(itemId)
      assert.ok(item.packIds.includes(id) && item.packChances[id]>0 && item.packChances[id]<=1)
    }
  }
  for(const item of [...droppable,...weaponCards]) {
    const rank = tiers[slotRequirements[item.slot]].label
    assert.ok(byId.get(item.id).prerequisite.includes(rank))
  }
})

test('probabilities reflect released themes, mandatory categories and retired Unique gear', () => {
  assert.equal(byId.get('hero:Iris'),undefined)
  for(const p of activeHeroPacks.filter(p=>releasedPack(p.id))) close(p.heroes.reduce((n,name)=>n+byId.get('hero:'+name).packChances[p.id],0),1)
  for(const [id,n] of [['equipment',3],['weapons',3],['usvavala',3]])
    close(wikiItems.reduce((sum,item)=>sum+(item.packChances[id] || 0),0),n)
  const unique=collection.find(item=>itemTier(item.id).tier==='unique').id
  const adjusted=makePlayerWikiCatalog({unique:[unique],rarityFind:40})
  assert.deepEqual(adjusted.items.find(item=>item.id===unique).packIds,[])
  assert.ok(adjusted.packs.every(p=>p.groups.every(g=>!g.itemIds.includes(unique))))
  const allNames = new Set(activeHeroPacks.flatMap(p=>p.heroes))
  assert.deepEqual(new Set(wikiItems.filter(i=>i.kind==='hero').map(i=>i.label)),allNames)
})