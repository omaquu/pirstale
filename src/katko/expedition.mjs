import {fallen51} from './revival51-state.mjs';
import {release42,post42} from './roster42.mjs';
import {station37} from './nav37.mjs';
import { budget } from './travel35.mjs';
import { leaders } from './combat.mjs';
import { noise, terrain } from './land.mjs';

// The atlas and combat both read these exact modifiers. Shields are per stack, once.
export const modifiers = {
  grass:  { name: 'Niitty',    attack:  2, allies: 0, enemies: 0 },
  forest: { name: 'Metsä',     attack:  0, allies: 4, enemies: 0 },
  snow:   { name: 'Tunturi',   attack: -2, allies: 5, enemies: 0 },
  swamp:  { name: 'Suo',       attack: -1, allies: 0, enemies: 2 },
  ash:    { name: 'Tuhkamaa',  attack:  4, allies: 0, enemies: 3 },
  desert: { name: 'Aavikko',   attack: -1, allies: 2, enemies: 0 }
};
const zones = { sea: 'swamp', sand: 'desert', dune: 'desert', ash: 'ash', peak: 'snow', snow: 'snow', wood: 'forest' };
export function biome(x, y, seed = 0) {
  const ground = terrain(x, y, seed);
  const wet = Math.hypot(x, y) > 2 && noise(x / 7, y / 8, seed ^ 104) < -0.35;
  const id = zones[ground] ?? (wet ? 'swamp' : 'grass');
  const { name, attack, allies, enemies } = modifiers[id];
  const detail = [
    attack && `Komentajan isku ${attack > 0 ? '+' : '−'}${Math.abs(attack)}`,
    allies && `Omien alkukilpi +${allies}`,
    enemies && `Vihollisten alkukilpi +${enemies}`
  ].filter(Boolean).join(' · ');
  return { id, name, detail };
}

// The current party remains in the legacy top-level fields. Each extra formation
// is stored only once, so JSON saves never depend on shared object references.
function current(g) {
  const { leader: index, at, ap, anchor, boon } = g;
  const h={index,at,ap,anchor,boon};
  if(g.realm42)Object.assign(h,{army:g.army,runes:g.runes,troops42:g.troops42});
  return h;
}
export function onDuty(g, i) {
  return g.gate === i || g.mine === i || g.trip?.id === i || !!(g.realm42 && post42(g,i)?.guard===i);
}
// Unlike cleared (permanent unlocks), a refuge must still belong to us.
export function refuge(g) {
  if (!g.campaign) return '0,0';
  if(g.realm42)return post42(g,g.leader)?.id??g.posts42[0]?.id;
  return [g.home,...g.cleared].find(id => g.owners[id] === 'player');
}
function parties(g) {
  if(g.realm42)return g.wings;
  const wings = g.wings ?? [];
  const capacity = Math.min(g.cleared.length, leaders.length - 1);
  if (wings.length >= capacity) return wings;
  const out = wings.slice();
  for (let i = 0; i < leaders.length && out.length < capacity; i++) {
    if (i === g.leader || onDuty(g, i) || out.some(h => h.index === i)) continue;
    const origin = g.cleared[out.length];
    // The slot is permanent, but a former stronghold is not a safe spawn.
    const anchor = g.owners?.[origin] && g.owners[origin] !== 'player' ? refuge(g) : origin;
    const at = station37({...g,wings:out},anchor);
    out.push({ index:i, at, ap:budget(g,i), anchor, boon:null });
  }
  return out;
}
export function mobilize(g) {
  g.wings = parties(g);
}
export function heroList(g) {
  if(g.realm42 && g.lost)return [];
  return [current(g), ...parties(g)]
    .filter(h => !h.paused && !(g.strategy46&&fallen51(g,h.index)))
    .map(({ index, at, ap }) => ({ index, at, ap }))
    .sort((a, b) => a.index - b.index);
}
// Keep the formation in place while its commander works in town. Resuming
// restores the same balance instead of spawning another full movement pool.
export function standDown(g, i) {
  if(g.realm42)return release42(g,i);
  const wings = parties(g);
  const h = wings.find(h => h.index === i && !h.paused);
  if (!h) return false;
  h.paused = true;
  g.wings = wings;
  return true;
}
export function switchHero(g, i) {
  if(g.realm42 && (g.lost || post42(g,i)?.scout!==i))return false;
  if (i === g.leader) return true;
  const wings = parties(g);
  const slot = wings.findIndex(h => h.index === i);
  if (slot < 0 || onDuty(g, i)) return false;
  const { at:origin, ap, anchor, boon, paused } = wings[slot];
  const at = paused ? station37(g,origin,true) : origin;
  const next=wings[slot];
  wings[slot] = current(g);
  if(g.realm42)Object.assign(g,{army:next.army,runes:next.runes,troops42:next.troops42});
  Object.assign(g, { leader: i, at, ap, anchor, boon, wings });
  return true;
}
// A new day resets each party to its own limit. Idle ticks are incremental.
export function recover(g, points = Infinity) {
  for (const h of [g,...g.wings]) {
    const limit = budget(g,h.index ?? g.leader);
    if (g.campaign && points === Infinity) h.ap = limit;
    else if (h.ap < limit) h.ap = Math.min(h.ap + points,limit);
  }
}