import {roadCells51} from './road51.mjs';
import {path37} from './nav37.mjs';
import { coords, terrain, hash, costAt, journey } from './land.mjs';
import { assembleCard, tiers } from './pirstale.mjs';
import { hero43 } from './force35.mjs';
import { localWeather } from './front33.mjs';
// Read assembled final stats. Never add equipment or class synergy twice.
export const dailyMovement = speed => Math.min(18, Math.max(8, 9 + Math.floor(speed / 3)));
export function budget(g, index = g.leader) {
  if (!g.campaign) return 12;
  const h=hero43(g,index);
  return h ? dailyMovement(h.stats.speed ?? 9) : 0;
}
export function footing(g, x, y, onRoad) {
  const ground = terrain(x, y, g.seed),
    base = costAt(x, y, g.seed);
  const forced = ['clear','rain','snow'].includes(g.devWeather) ? g.devWeather : null;
  const weather = forced ?? localWeather(
    'auto',
    ground === 'snow' ? 'snow' : ground === 'dune' ? 'desert' : 'grass',
    g.seed,
    g.day,
    15,
  );
  const snow = ground === 'snow' || (forced === 'snow' && ground !== 'sea'),
    puddle =
      weather === 'rain' &&
      ['plain', 'wood', 'sand'].includes(ground) &&
      hash(x, y, g.seed ^ Math.imul(g.day, 981)) < 0.32;
  const extra = Number(!!g.campaign && (puddle || snow));
  // The rain texture samples only puddle for thousands of tiles. Do not
  // rasterise a road network for a weather-only query. Routes already have
  // the exact road mask for their search bounds.
  if (!g.strategy46) return { weather, puddle, snow, base, cost:base + extra };
  if (onRoad == null) return {
    weather, puddle, snow, base,
    get road(){ return onRoad ??= roadCells51(g,x,y).size>0 },
    get cost(){ return (this.road ? .5 : base) + extra },
  };
  return { weather, puddle, snow, base, road:!!onRoad, cost:(onRoad ? .5 : base) + extra };
}
export function trail(g, from, to, astar = true) {
  const price = g.campaign ? (x,y,seed,road) => footing(g,x,y,road).cost : costAt;
  return g.nav37 ? path37(g,from,to,price,astar) : journey(from, to, g.seed, price, astar);
}
export function lootProfile(stats, tier = 0) {
  const luck = Math.min(150, Math.max(0, stats.lootLuck || 0)),
    find = Math.min(150, Math.max(0, stats.rarityFind || 0));
  return { amount: 1 + luck / 100, rare: Math.min(0.4, 0.1 * (1 + find / 100) + Math.max(0, tier) * 0.01) };
}
export function findProfile(g, i = g.leader) {
  const h = hero43(g,i);
  if (!h) return lootProfile({});
  const card = assembleCard(h.draft),
    tier = tiers.findIndex((t) => t.label === card.tierLabel);
  return lootProfile(
    {
      ...h.stats,
      lootLuck: (h.stats.lootLuck || 0) + (g.owned?.includes('satchel') ? 16 : 0),
      rarityFind: (h.stats.rarityFind || 0) + (g.owned?.includes('lens') ? 22 : 0),
    },
    tier,
  );
}
export function treasure(g, id) {
  const hero = hero43(g,g.leader);
  if (!g.campaign || !hero) return '';
  g.rewards ??= {};
  if (g.rewards[id]) return '';
  const { amount, rare } = findProfile(g),
    [x, y] = coords(id),
    roll = hash(x, y, g.seed ^ 8021);
  const gold = Math.round((6 + Math.floor(hash(x, y, g.seed ^ 9171) * 7)) * amount),
    key = roll < rare ? 'crystal' : 'shards',
    n = key === 'crystal' ? 1 : 2;
  g.rewards[id] = { hero: g.leader, gold, key, n, rare };
  g.stock.gold += gold;
  g.stock[key] += n;
  return `${hero.name} · +${gold} kuparia · ${key === 'crystal' ? '+1 voimakide' : '+2 sirpaletta'}`;
}