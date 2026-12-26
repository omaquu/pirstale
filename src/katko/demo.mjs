import { fresh, settle } from './game.mjs';
import { prefer } from './plant.mjs';
import { processTurn } from './turn.mjs';
// Only the explicitly bundled local demo can use this clock and this save.
export function village(now, seed) {
  const g = fresh(now - 30000,seed);
  // Extra demo cards open training places, not instant units.
  g.bag[0] += 2;
  g.bag[3]++;
  g.bag[10]++;
  g.people = 'vale';
  g.plots = { ...prefer };
  g.demoOffset = 0;
  Object.assign(g.level, { castle: 3, smelt: 4, forge: 4, grove: 4, dock: 4, brew: 3, cook: 3 });
  Object.assign(g.towers, { flame: 3, frost: 0, rune: 2 });
  delete g.plots.frost;
  // Keep upstream freight running, but leave finished goods to collect by hand.
  Object.assign(g.collectors, { dock: true, smelt: true, grove: true });
  for (const k in g.on) g.on[k] = true;
  Object.assign(g.keep, { ore: 30, ingots: 30, herb: 12, shards: 30 });
  Object.assign(g.stock, {
    ore: 92,
    ingots: 84,
    herb: 48,
    shards: 82,
    crystal: 32,
    potion: 10,
    food: 24,
    gold: 210,
    seal: 6,
  });
  g.mines = ['-4,-2', '4,2'];
  g.rates = { ore: 2, shards: 2 };
  g.packs = 3;
  g.xp = 1240;
  settle(g, now);
  return g;
}
export function playDemo(g, cmd, time) {
  const now = time + g.demoOffset;
  if (cmd.k === 'weather37') {
    if (g.battle || g.rev !== cmd.rev || !['auto', 'clear', 'rain', 'snow'].includes(cmd.a))
      throw Error('Sään vaihto ei onnistunut.');
    g.devWeather = cmd.a === 'auto' ? null : cmd.a;
    g.rev++;
    return processTurn(g, { k: 'sync' }, now);
  }
  if (cmd.k === 'finishDrill') {
    if (g.battle || g.rev !== cmd.rev || !g.drills?.length) throw Error('Ei koulutusta kesken.');
    const end = Math.max(now, g.drills[0].next);
    g.demoOffset += end - now;
    g.rev++;
    return processTurn(g, { k: 'sync' }, end);
  }
  if (cmd.k !== 'finishSite') return processTurn(g, cmd, now);
  if (g.battle || g.rev !== cmd.rev || !g.construction.length) throw Error('Työmaa ei ole enää käytettävissä.');
  const end = Math.max(now, Math.min(...g.construction.map((j) => j.end)));
  g.demoOffset += end - now;
  g.rev++;
  return processTurn(g, { k: 'sync' }, end);
}