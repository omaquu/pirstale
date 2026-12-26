import { cards } from './combat.mjs';
import { living } from './recruit.mjs';
import { xp, add } from './idle.mjs';
import { findProfile } from './travel35.mjs';
import { coords, site, hash } from './land.mjs';

// Snapshot the field, not today's trained inventory: drills may finish during combat.
export function losses38(b) {
  const sides = [new Map(), new Map()];
  for (const unit of b.units) {
    const deployed = unit.deployed ?? Math.ceil(unit.max / cards[unit.type].hp);
    const n = deployed - living(unit),
      bucket = sides[unit.side];
    if (n > 0) bucket.set(unit.type, (bucket.get(unit.type) || 0) + n);
  }
  return sides.map((bucket) => Array.from(bucket, ([type, n]) => ({ type, n })));
}
const delta = (before, after) =>
  Object.fromEntries(
    Object.keys(after)
      .map((k) => [k, after[k] - (before[k] || 0)])
      .filter(([, n]) => n > 0),
  );
function removeAttacker(g, id) {
  g.invaders = g.invaders.filter((o) => o.id !== id);
  g.pending = g.pending.filter((o) => o.attackerId !== id);
  // Keep the faction account and its holdings, but never spawn this party again.
  (g.defeated38 ??= {})[id] = g.day;
}
function bounty(g, b) {
  const { amount, rare } = findProfile(g, b.leader),
    [x, y] = coords(b.id);
  const gold = Math.round(5 * amount);
  const bonus = hash(x, y, g.seed ^ Math.imul(g.day, 417)) < rare ? 'crystal' : 'shards';
  add(g, { gold, [bonus]: 1 });
  xp(g, 10);
}
// Inside the same command/transaction as the killing blow, after idle settlement.
// Acknowledgement only clears a finished field. No economy runs in the UI.
export function closeField38(g, settle) {
  const b = g.battle;
  if (!g.nav37 || !b?.result || b.summary38 || b.practice) return;
  const id = b.npc?.id ?? b.defense?.attackerId;
  const enemy = g.invaders.find((o) => o.id === id);
  const target = site(...coords(b.id), g.seed);
  const summary = {
    title: b.defense?.name ?? b.npc?.name ?? target?.name ?? 'Retki',
    opponent: b.defense?.attacker ?? b.npc?.name ?? target?.name ?? 'Varuskunta',
    enemyHero: enemy?.id.startsWith('fort:') ? enemy.leader : null,
    defending: !!b.defense,
    losses: losses38(b),
    xp: 0,
    loot: {},
    cargo: {},
    rates: {},
    packs: 0,
    ap: 0,
  };
  if (b.result === 'Voitto') {
    const before = {
      stock: { ...g.stock },
      cargo: { ...g.cargo },
      rates: { ...g.rates },
      ap: g.ap,
      xp: g.xp,
      packs: g.packs,
    };
    summary.message = settle(g, b);
    if (id && enemy && !g.defeated38?.[id]) {
      removeAttacker(g, id);
      bounty(g, b);
    }
    const live = new Set(g.invaders.map((o) => o.id));
    g.pending = g.pending.filter((p) => live.has(p.attackerId));
    summary.xp = g.xp - before.xp;
    summary.loot = delta(before.stock, g.stock);
    summary.cargo = delta(before.cargo, g.cargo);
    summary.rates = delta(before.rates, g.rates);
    summary.packs = g.packs - before.packs;
    summary.ap = Math.max(0, g.ap - before.ap);
    summary.awarded = true;
    g.battle = b;
  }
  b.summary38 = summary;
}
