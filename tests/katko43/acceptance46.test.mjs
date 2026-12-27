import test from 'node:test';
import assert from 'node:assert/strict';
import {fallen51,heroId51} from '../../src/katko/revival51.mjs';
import * as realm from '../../src/katko/realm42.mjs';
import * as weekly from '../../src/katko/weekly46.mjs';
import {stars46, upgradeStar46} from '../../src/katko/stars46.mjs';
import {SPEAR43 as spear} from '../../src/katko/recruit43.mjs';
import {reserve42} from '../../src/katko/roster42.mjs';
import {coords, site, startSites} from '../../src/katko/land.mjs';
import {adjacent37} from '../../src/katko/nav37.mjs';

// Ei keskiyö eikä tasaviikko. Siemenellä 125 arkku ja louhos ovat ratsastusmatkalla.
const start = 1_800_000_123_456, day = 86_400_000, week = 7 * day;
const fresh = () => realm.create46(start, 125);
const send = (g, k, a, b, now = g.last) => realm.dispatch42(g, {rev:g.rev, k, a, b}, now);
const sync = (g, now) => send(g, 'sync', null, null, now).g;
const reload = (g, now = g.last) => sync(JSON.parse(JSON.stringify(g)), now);
const line = (g, index = 0) => weekly.weekly46(g).lines[index];
const target = (g, kind) => startSites(g.seed).find(s => s.kind === kind).id;
const atGate = g => adjacent37(g.at, g.home, site(...coords(g.home), g.seed));
const toScout = (g, id) => send(g, 'transfer43', [-1, 1, id, 0], g.home);

// Hylkäys ei ole TypeError eikä osittain maksettu tilaus. Kello ei etene tässä.
function reject(g, k, a, b) {
  const snapshot = () => structuredClone([g.rev, g.processed, g.stock, g.bag, g.ready, g.drills,
    g.army, g.troops42, g.posts42, g.wings, g.strategy46, g.at, g.ap]);
  const before = snapshot();
  assert.throws(() => send(g, k, a, b), e => e.constructor === Error && !!e.message, k);
  assert.deepEqual(snapshot(), before, k);
}

function barracks(seed=125) {
  const g = realm.create46(start,seed);
  send(g, 'build46', 0, 1);
  return sync(g, start + 20_000);
}

// Myöhäispelin testeissä vain resurssit annetaan; työmaita ja tasoja ei lavasteta.
function fund(g) {
  for (const key of ['gold', 'ore', 'food', 'crystal']) g.stock[key] = 10_000;
}

function castle(g, tier, days) {
  fund(g);
  send(g, 'upgrade', 'castle');
  const end = g.last + days * day;
  assert.equal(g.construction.find(job => job.k === 'castle').end, end);
  sync(g, end - 1);
  assert.equal(g.level.castle, tier - 1);
  reject(g, 'build46', 0, tier);
  sync(g, end);
  assert.equal(g.level.castle, tier);
}

test('0.43-tallenne: vanha jono toimii, strategiatilaukset eivät ota sitä käyttöön', () => {
  const g = realm.create43(start, 125);
  g.bag[spear] = 2;
  send(g, 'recruit', spear, 1);
  const saved = reload(g, g.drills[0].end);
  assert.equal(saved.ready[spear], 1);
  assert.equal(saved.bag[spear], 2);
  reject(saved, 'build46', 0, 1);
  reject(saved, 'hire46', spear, 1);
  assert.equal(saved.strategy46, undefined);
});

test('T1: yksi kortti, kaksi rinnakkaista siipeä ja lähtö ennen linnan päivitystä', () => {
  let g = fresh();
  assert.equal(g.strategy46.started, start);
  assert.deepEqual(['gold','ore','crystal','food'].map(k => g.stock[k]), [300,60,8,120]);
  assert.equal(g.bag[spear], 1);
  assert.ok(g.ready.every(n => n === 0));
  assert.equal(g.drills.length, 0);
  assert.equal(weekly.weekly46(g).lines.length, 7);
  const bag = g.bag.slice();
  send(g, 'build46', 0, 1);
  send(g, 'build46', 1, 1);
  g = reload(g, start + 19_999);
  assert.deepEqual([line(g).build.end, line(g, 1).build.end], [start + 20_000, start + 60_000]);
  reject(g, 'hire46', spear, 1);
  reject(g, 'build46', 0, 1);
  // Ei erillistä synkronointia viimeisen millisekunnin jälkeen.
  send(g, 'hire46', spear, 2, start + 20_000);
  assert.equal(g.last, start + 20_000);
  assert.equal(reserve42(g, spear), 2);
  assert.equal(line(g, 1).level, 0);
  toScout(g, spear);
  send(g, 'transfer43', [-1, 0, spear, 0], g.home);
  g = reload(g, start + 60_000);
  assert.equal(line(g, 1).level, 1);
  assert.equal(g.posts42[0].troops42[spear], 1);
  assert.equal(g.troops42[spear], 1);
  assert.equal(reserve42(g, spear), 0);
  send(g, 'travel', target(g, 'chest'));
  assert.ok(!atGate(g));
  assert.equal(g.level.castle, 1);
  assert.deepEqual(g.bag, bag);
});

test('Viikko seuraa palvelinaikaa: yhteinen erä, tarkka raja, ei tuplakirjausta latauksessa', () => {
  let g = barracks();
  g.bag[27] = 1;
  const bag = g.bag.slice(), batch = line(g).weekly;
  assert.ok(batch > 1);
  assert.equal(line(g).available, batch);
  send(g, 'hire46', spear, 1);
  send(g, 'line46', 0, 27);
  assert.equal(line(g).available, batch - 1);
  reject(g, 'hire46', spear, 1);
  reject(g, 'hire46', 27, batch);
  send(g, 'hire46', 27, batch - 1);
  reject(g, 'endday');
  assert.equal(g.day, 1);
  sync(g,start+day);
  assert.equal(g.day,2);
  g = reload(g, start + week - 1);
  assert.equal(weekly.weekly46(g).week, 1);
  assert.equal(weekly.weekly46(g).next, start + week);
  assert.equal(line(g).id, 27);
  assert.equal(line(g).available, 0);
  fund(g);
  reject(g, 'hire46', 27, 1);
  send(g, 'hire46', 27, 1, start + week);
  g = reload(reload(g));
  assert.equal(weekly.weekly46(g).week, 2);
  assert.equal(weekly.weekly46(g).next, start + 2 * week);
  assert.equal(line(g).available, batch - 1);
  assert.equal(reserve42(g, 27), batch);
  const offline = reload(g, start + 6 * week);
  for (let i = 2; i <= 6; i++) sync(g, start + i * week);
  for (const save of [g, offline]) {
    assert.equal(weekly.weekly46(save).week, 7);
    assert.equal(line(save).available, 2 * batch);
    assert.equal(line(save).cap, 2 * batch);
    // One move per real day visited, never catch up every missed day.
    assert.equal(save.day, save===offline ? 5 : 9);
    assert.equal(save.terms42.number, 1);
    assert.deepEqual(save.bag, bag);
  }
});

test('Viikon vaihtuessa valmistuva kasarmi ei kerää erää rakentamisen ajalta', () => {
  const g = fresh();
  sync(g, start + week - 20_000);
  fund(g);
  send(g, 'build46', 0, 1);
  const saved = reload(g, start + week);
  assert.equal(line(saved).available, line(saved).weekly);
  assert.equal(weekly.weekly46(saved).week, 2);
});

test('Lisäkopio ei avaa vanhaa recruit-jonoa eikä kortiton laji voi käyttää erää', () => {
  const g = barracks();
  g.bag[spear] = 3;
  reject(g, 'recruit', spear, 1);
  assert.equal(g.drills.length, 0);
  send(g, 'line46', 0, 27);
  reject(g, 'hire46', 27, 1);
  assert.equal(line(g).available, line(g).weekly);
});

for (const k of ['transfer43', 'formation40', 'army']) {
  test(`Etätäydennys ei onnistu komennolla ${k}, vaikka reservissä on vapaa ryhmä`, () => {
    let g = barracks();
    // Myös vanha kopiomäärätarkistus menisi läpi: esteen on oltava sijainti.
    g.bag[spear] = g.bag[27] = 2;
    send(g, 'hire46', spear, 1);
    toScout(g, spear);
    send(g, 'travel', target(g, 'chest'));
    send(g, 'line46', 0, 27);
    send(g, 'hire46', 27, 1);
    g = reload(g);
    assert.ok(!atGate(g));
    assert.equal(reserve42(g, 27), 1);
    const args = {transfer43:[[-1,1,27,1], g.home], formation40:[[spear,27]], army:[27]};
    reject(g, k, ...args[k]);
    send(g, 'recallmap');
    assert.ok(atGate(g));
    send(g, 'transfer43', [-1,1,27,1], g.home);
    assert.equal(g.troops42[27], 1);
    assert.equal(reserve42(g, 27), 0);
  });
}

test('Oikea louhostaistelu: kaatunut ei vie korttia eikä palauta viikkopaikkaa', () => {
  // Siemenen 125 helppo louhos voitetaan yhdelläkin keihäsmiehellä.
  let g = barracks(1);
  const bag = g.bag.slice();
  send(g, 'hire46', spear, 1);
  toScout(g, spear);
  send(g, 'assault', target(g, 'ore'));
  assert.equal(g.battle.units.find(u => !u.side && u.type === spear).deployed, 1);
  reject(g, 'hire46', spear, 1);
  reject(g, 'build46', 1, 1);
  for (let i = 0; !g.battle.result && i < 500; i++) send(g, 'auto');
  assert.equal(g.battle.result, 'Tappio');
  g = reload(g);
  send(g, 'return');
  assert.equal(g.ready[spear], 0);
  assert.equal(line(g).available, line(g).weekly - 1);
  assert.deepEqual(g.bag, bag);
  assert.ok(fallen51(g,g.leader));
  assert.throws(()=>send(g,'assault',target(g,'ore')),/Majatalo/);
  send(g,'revive51',g.home,heroId51(g,g.leader));
  const end=g.last+12*3600000;
  g=reload(g,end-1);assert.ok(fallen51(g,g.leader));
  g=reload(g,end);assert.ok(!fallen51(g,g.leader));
  send(g, 'hire46', spear, 1);
  assert.equal(reserve42(g, spear), 1);
  assert.deepEqual(g.bag, bag);
});

test('Uusi kausi: kolme tähteä säilyy, mutta vasta valmis paikallinen siipi avaa vastaavan tason', () => {
  let g = barracks();
  g.bag[spear] = 8; // albumi + 2 + 5
  const bag = g.bag.slice();
  upgradeStar46(g, spear, 2);
  upgradeStar46(g, spear, 3);
  send(g, 'hire46', spear, 1);
  assert.deepEqual(g.bag, bag);
  const next = start + week + 123;
  realm.nextSeason43(g, next, 2);
  g = reload(g);
  assert.equal(g.terms42.number, 2);
  assert.equal(g.strategy46.started, next);
  assert.equal(weekly.weekly46(g).week, 1);
  assert.equal(g.level.castle, 1);
  assert.ok(g.ready.every(n => n === 0));
  assert.ok(weekly.weekly46(g).lines.every(l => l.level === 0 && l.available === 0));
  assert.equal(stars46(g, spear), 3);
  assert.deepEqual(g.bag, bag);
  reject(g, 'hire46', spear, 1);
  send(g, 'build46', 0, 1);
  sync(g, next + 19_999);
  reject(g, 'hire46', spear, 1);
  sync(g, next + 20_000);
  assert.equal(line(g).rank, 1);
  send(g, 'hire46', spear, 1);
  assert.equal(weekly.rank46(g, spear, 'reserve'), 1);
  for (const [tier, days, minimum] of [[2,2,day], [3,8,5*day]]) {
    castle(g, tier, days);
    fund(g);
    send(g, 'build46', 0, tier);
    const end = line(g).build.end;
    assert.ok(end >= g.last + minimum);
    g = reload(g, end - 1);
    assert.equal(line(g).rank, tier - 1);
    reject(g, 'promote46', spear, 'reserve');
    sync(g, end);
    assert.equal(line(g).rank, tier);
    assert.equal(weekly.rank46(g, spear, 'reserve'), tier - 1);
    fund(g);
    const quota = line(g).available, gold = g.stock.gold;
    send(g, 'promote46', spear, 'reserve');
    assert.ok(g.stock.gold < gold);
    assert.equal(line(g).available, quota);
    assert.equal(weekly.rank46(g, spear, 'reserve'), tier);
  }
  toScout(g, spear);
  assert.equal(weekly.rank46(reload(g), spear, 'scout'), 3);
  assert.deepEqual(g.bag, bag);
});

test('Retkellä olevaa pinoa ei voi korottaa etänä eikä vaihdolla', () => {
  const g = barracks();
  g.bag[spear] = 3;
  send(g, 'hire46', spear, 1);
  toScout(g, spear);
  upgradeStar46(g, spear, 2);
  castle(g, 2, 2);
  fund(g);
  send(g, 'build46', 0, 2);
  sync(g, line(g).build.end);
  fund(g);
  reject(g,'dawn47'); // LP has already reset automatically.
  send(g, 'travel', target(g, 'chest'));
  assert.ok(!atGate(g));
  reject(g, 'promote46', spear, 'scout');
  reject(g, 'swap43', g.home, null);
  assert.equal(weekly.rank46(g, spear, 'scout'), 1);
  send(g, 'recallmap');
  send(g, 'promote46', spear, 'scout');
  assert.equal(weekly.rank46(g, spear, 'scout'), 2);
  send(g, 'swap43', g.home, null);
  assert.equal(weekly.rank46(reload(g), spear, 'guard'), 2);
  assert.equal(g.bag[spear], 3);
});