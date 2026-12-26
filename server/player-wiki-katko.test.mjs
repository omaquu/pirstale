import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { pool42, terms } from '../src/katko/economy42.mjs'
import { register42 } from '../src/katko/realm42.mjs'
import prints from '../src/viewer/PackKatkoCards.json' with { type: 'json' }

test('Peliwiki gates unit packs and links a search hit to its pack and back', async () => {
  const { outputFiles } = await build({
    entryPoints: ['src/player/GameWiki.tsx'], bundle: true, write: false, platform: 'node',
    packages: 'external', loader: { '.css': 'empty', '.webp': 'empty' }, define: { 'import.meta.env': '{"BASE_URL":"/play/"}' },
    plugins: [{ name: 'offline-wallet', setup(b) {
      b.onLoad({ filter: /practice\.ts$/ }, () => ({ contents: 'export const useCatalogRevision = () => 0' }))
      b.onLoad({ filter: /katkoPacks\.ts$/ }, () => ({ contents: 'export const useKatkoPacks = () => ({account: location.account})' }))
    } }],
  })
  const mod = { exports: {} }, location = { hash: '', account: null }
  new Function('require', 'module', 'exports', 'location', outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports, location)
  function page(hash) {
    location.hash = hash
    const table = { heroes: [], gearStock: {} }
    return renderToStaticMarkup(createElement(mod.exports.default, { table, save: {} })).replaceAll('\u00a0', ' ')
  }
  const search = '#wiki/haku?q=sinikello'
  assert.doesNotMatch(page(search), /Sinikello/)
  assert.doesNotMatch(page('#wiki/pakat'), /Beast-pakka|Soldier-pakka/)
  location.account = { packOffer: { priceCents: 100 }, packs: { Beast: 0, Soldier: 0 } }
  const card = page(search).match(/href="(#wiki\/kortti\/[^"]+)"/)?.[1]
  assert.ok(card, 'Sinikello must be a linked result even with no unopened packs')
  assert.doesNotMatch(page(search + '&puuttuvat=1'), /Sinikello/)
  const detail = page(card)
  assert.match(detail, /Sinikello/)
  assert.match(detail, /Kastehelmi/)
  assert.doesNotMatch(detail, /Puuttuu kokoelmastasi/)
  const pack = detail.match(/href="(#wiki\/pakka\/[^"]+)">Beast-pakka/)?.[1]
  assert.ok(pack && page(pack).includes(`href="${card}"`))
  register42()
  for (const kind of terms.packKinds) {
    const html = page(`#wiki/pakka/katko43-${kind}`)
    assert.ok(html.includes(`/play/cards/katko43/wrapper${kind}.webp`))
    assert.deepEqual([...html.matchAll(/data-card-id="(\d+)"/g)].map(m => +m[1]), prints.filter(c => c.kind === kind).map(c => c.id))
    for (const value of ['1,00', '35 %', '25 %', '70 %', '30 %']) assert.ok(html.includes(value), value)
    const pool = pool42({ bag: [] }, kind)
    const total = pool.reduce((sum, c) => sum + c.w, 0)
    const pct = new Intl.NumberFormat('fi-FI', { style: 'percent', maximumSignificantDigits: 3 })
    assert.deepEqual([...html.matchAll(/Nosto ([\d,]+ %)/g)].map(m => m[1]), pool.map(c => pct.format(c.w / total).replaceAll('\u00a0', ' ')))
    // Enumerate each completed pack using the live eligibility rule at every draw.
    const hits = prints.map(() => 0)
    function roll(ids, chance) {
      if (ids.length === terms.pulls) {
        for (const id of new Set(ids)) hits[id] += chance
        return
      }
      const bag = prints.map(card => ids.filter(id => id === card.id).length)
      const rows = pool42({ bag }, kind), sum = rows.reduce((n, c) => n + c.w, 0)
      for (const c of rows) if (c.w) roll([...ids, c.id], chance * c.w / sum)
    }
    roll([], 1)
    assert.deepEqual([...html.matchAll(/Pakka ([\d,]+ %)/g)].map(m => m[1]), pool.map(c => pct.format(hits[c.id]).replaceAll('\u00a0', ' ')))
  }
})
