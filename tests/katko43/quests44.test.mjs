import test from 'node:test';
import assert from 'node:assert/strict';
import { create42, create43, dispatch42 } from '../../src/katko/realm42.mjs';
import { chaptersFor } from '../../src/katko/chronicle40.mjs';
import { lesson42 } from '../../src/katko/guide42data.mjs';
import { SPEAR43 } from '../../src/katko/recruit43.mjs';
import { duration } from '../../src/katko/recruit.mjs';

const page = (g, id, now) => lesson42(g, chaptersFor(g).find(q => q.id === id), now);
const order = (g, k, a, b, now = g.last) => dispatch42(g, { k, a, b, rev: g.rev }, now);

test('Kumpikin 13 luvun järjestys: omat kertomukset, ohjeet ja palkinnot ilman tilamuutosta', () => {
  for (const create of [create43, create42]) {
    const g = create(100, 4), before = structuredClone(g), chapters = chaptersFor(g);
    assert.equal(chapters.length, 13);
    const stories = new Set();
    for (const q of chapters) {
      const p = page(g, q.id);
      assert.ok(p.story?.length > 40, q.id);
      stories.add(p.story);
      assert.ok(p.art.length && p.goal && p.cta && p.page);
      assert.equal(p.steps.length, 3);
      assert.doesNotMatch(p.steps.join(' '), /jää albumiin|säilyy albumissa/i);
      assert.deepEqual(p.prizes.filter(r => r.key !== 'spear').map(r => [r.key, r.n]),
        [...Object.entries(q.loot), ['xp', q.xp]]);
    }
    assert.equal(stories.size, 13);
    assert.deepEqual(g, before);
    assert.match(page(g, 'castle').goal, /Kylä.*T2/);
    assert.match(page(g, 'castle').steps.join(' '), /2 h/);
    assert.match(page(g, 'frontier').steps.join(' '), /itse/);
  }
});

test('Aloitus, määräaika ja lunastus pysyvät erillään; täydennys ja kuitti vastaavat kokoelmaa', () => {
  const g = create43(100, 4);
  g.bag[SPEAR43] = 1;
  order(g, 'upgrade', 'castle');
  order(g, 'claim40', 'castle');
  const due = g.chronicle.keepDue;
  assert.equal(page(g, 'keep').due, due);
  assert.equal(page(g, 'keep').target, 'dock');
  assert.equal(page(g, 'keep', due).note, 'Tarkistetaan valmistumista…');
  assert.equal(g.chronicle.done.keep, undefined);
  order(g, 'sync', null, null, due);
  assert.equal(page(g, 'keep').due, undefined);
  assert.equal(page(g, 'keep').prizes[0].n, 2);
  order(g, 'claim40', 'keep');
  assert.equal(g.bag[SPEAR43], 3);
  assert.equal(page(g, 'keep').prizes[0].n, 2);
  assert.equal(page(g, 'recruit').page, 'train41');
  assert.equal(page(g, 'recruit').target, undefined, 'Värvää avautuu korttivalikoimaan');
  order(g, 'recruit', SPEAR43, 2);
  assert.equal(page(g, 'recruit').due, due + duration(SPEAR43));
  order(g, 'sync', null, null, g.chronicle.firstDue);
  assert.equal(g.chronicle.done.recruit, true);
  assert.equal(page(g, 'recruit').due, undefined);
  assert.equal(page(g, 'rows').due, g.drills[0].next);
});

test('Oikeat työmaat, keruu, värväys ja molemmat rivit aktivoivat luvut oikeassa järjestyksessä', () => {
  const g = create43(5000, 7);
  const sync = now => order(g, 'sync', null, null, now);
  const claim = id => order(g, 'claim40', id);
  order(g, 'upgrade', 'castle');
  claim('castle');
  order(g, 'build', 'dock', 4);
  sync(page(g, 'dock').due);
  assert.equal(page(g, 'keep').target, 'smelt');
  order(g, 'build', 'smelt', 0);
  sync(page(g, 'smelt').due);
  assert.ok(page(g, 'freight').due > g.last);
  sync(page(g, 'freight').due);
  order(g, 'collect', 'smelt');
  assert.equal(g.chronicle.done.freight, true);
  assert.equal(g.chronicle.next, 1);
  sync(g.chronicle.keepDue);
  for (const id of ['keep','dock','smelt','freight']) claim(id);
  order(g, 'recruit', SPEAR43, 2);
  sync(g.drills[0].end);
  claim('recruit');
  assert.equal(page(g,'reserve').page, 'drawer43');
  order(g,'transfer43',[-1,0,SPEAR43,0],g.home);
  claim('reserve');
  order(g,'transfer43',[-1,1,SPEAR43,0],g.home);
  claim('rows');
  assert.equal(chaptersFor(g)[g.chronicle.next].id,'ride');
  assert.equal(page(g,'ride').page,'map');
  assert.equal(page(g,'pack').due,g.terms42.chest);
  sync(g.terms42.chest);
  assert.equal(page(g,'pack').page,'packs42');
  order(g,'supply42');
  assert.equal(g.chronicle.done.pack,true);
  assert.equal(page(g,'pack').due,undefined);
});

test('Kaivos antaa yhden juoman, muurin laskuri ei lupaa palkintoa ennen valmistumista', () => {
  const g = create43(5000, 7);
  assert.equal(page(g, 'mine').prizes.find(r => r.key === 'potion').label, '1 juoma');
  order(g, 'walls', 1);
  const due = g.construction.find(o => o.k === 'walls').end;
  assert.equal(page(g, 'frontier').due, due);
  assert.equal(page(g, 'frontier', due).note, 'Tarkistetaan valmistumista…');
  assert.ok(!g.chronicle.done.frontier);
  order(g, 'sync', null, null, due);
  assert.equal(g.chronicle.done.frontier, true);
  assert.equal(page(g, 'frontier').due, undefined);
});
