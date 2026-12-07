import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wikiOwnedCards } from '../src/player/wikiOwnership.mjs'

const first = { hero: { id: 'one', name: 'Nyx' }, draft: { weapon: 'blade', parts: { ears: 'cat' } }, condition: { generation: 1 } }
const second = { hero: { id: 'two', name: 'Nyx' }, draft: { weapon: 'relic', parts: { clothing: 'armor' } }, condition: { generation: 1 } }
const table = { active: 'one', browserCardsImported: true, heroes: [first, second], gearStock: { blade: 2, relic: 0 } }
const save = { generation: 1, draft: { hero: first.hero, weapon: 'wand', parts: {} }, copies: { blade: 20, visor: 1 } }

test('a public or pending snapshot cannot label a card missing', () => {
  for (const data of [undefined, {}, { heroes: [] }, { gearStock: {} }]) assert.equal(wikiOwnedCards(data, save), null)
  assert.equal(wikiOwnedCards({ heroes: [], gearStock: {} }, save).size, 0)
})

test('count current loose copies and every worn card, including inactive heroes', () => {
  const owned = wikiOwnedCards(table, save)
  assert.equal(owned.get('hero:Nyx'), 2)
  assert.equal(owned.get('blade'), 3)
  assert.equal(owned.get('relic'), 1)
  assert.equal(owned.get('armor'), 1)
  assert.equal(owned.get('cat'), 1)
  assert.equal(owned.has('visor'), false)
  assert.equal(owned.has('wand'), false)
})

test('a previous Unique drop does not mark a sold or consumed copy owned', () => {
  const owned = wikiOwnedCards({ ...table, gearStock: { visor: 0 }, unique: ['visor'] }, save)
  assert.equal(owned.has('visor'), false)
})

test('legacy loose copies are counted only before import; local attire needs the exact active hero and generation', () => {
  const old = { ...table, browserCardsImported: false }
  const owned = wikiOwnedCards(old, save)
  assert.equal(owned.get('blade'), 23)
  assert.equal(owned.get('visor'), 1)
  assert.equal(owned.has('wand'), false)
  const incomplete = { ...old, heroes: [{ ...first, draft: null }, second] }
  const fallback = wikiOwnedCards(incomplete, save)
  assert.equal(fallback.get('wand'), 1)
  for (const stale of [{...save,generation:2},{...save,draft:{...save.draft,hero:second.hero}}]) {
    const actual = wikiOwnedCards(incomplete, stale)
    assert.equal(actual.has('wand'), false)
    assert.equal(actual.get('blade'), 22)
  }
})
