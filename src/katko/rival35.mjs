import {takePost42,losePost42} from './roster42.mjs';
import {station37,adjacent37} from './nav37.mjs';
import {around, coords, hash, journey, site, isMine,yield39,MAP51} from './land.mjs';
import {canFight} from './recruit.mjs';
import {known,perceives} from './vision.mjs';
import {heroList, refuge} from './expedition.mjs';
import {hero43} from './force35.mjs';
import {dailyMovement,trail} from './travel35.mjs';

const HOME = '0,0';
const names = ['Halla', 'Sysi', 'Usva', 'Routa', 'Korpi', 'Savu'];
function spawn(g, home, fort) {
  const id = (fort ? 'fort:' : 'band:') + home;
  if (g.defeated38?.[id] || g.rivals[id] || (fort && g.owners[home])) return;
  const n = Math.floor(hash(...coords(home), g.seed ^ 735) * names.length);
  const name = fort ? `${names[n]}vartio` : `${names[n]}vaeltajat`;
  g.rivals[id] = {rates:{ore:0, shards:0}, cargo:{ore:0, shards:0}};
  if (fort) g.owners[home] = id;
  g.invaders.push({id, owner:id, home, name, at:station37(g,home,true), target:null, ap:12});
  if (g.campaign) assignLeader(g,g.invaders.at(-1));
}

// Expand only around actual expeditions, never from camera bounds or passive income.
export function frontier(g, at) {
  for (const p of around(...coords(at), 12, 12, g.seed)) {
    if (p.kind === 'fort') spawn(g, p.id, p);
  }
}

// Enemy indices refer only to these march profiles. The first three retain the
// original campaign balance, the rest the six-profile world's stored indices.
const marchSpeeds = [6,15,9,7,9,9];
function profile(g,u) {
  const count = g.realm39 ? marchSpeeds.length : 3;
  return Math.floor(hash(...coords(u.home),g.seed ^ 811) * count);
}
function rivalBudget(g,u) {
  // Early hosted saves may carry an arbitrary account index instead.
  if (!Number.isInteger(u.leader) || marchSpeeds[u.leader] == null) u.leader = profile(g,u);
  return dailyMovement(marchSpeeds[u.leader]);
}
function assignLeader(g,u) {
  u.leader = profile(g,u);
  u.ap = rivalBudget(g,u);
}
export function prepareCampaignRivals(g) {
  for (const u of g.invaders) assignLeader(g,u);
  g.nextRaidDay = g.day + 3;
}

export function initRivals(g,starts=[]) {
  const home = g.home ?? HOME;
  g.mines ??= [];
  g.news ??= [];
  if (!g.owners) {
    g.owners = {[home]:'player'};
    for (const id of g.cleared) g.owners[id] = 'player';
    g.invaders = [];
    g.rivals = {};
    g.aiDay = {dayId:g.day, queue:[], next:0};
    g.processed = [];
    frontier(g, home);
    for (const p of starts) if (p.kind === 'fort') spawn(g,p.id,p);
    if (g.at !== home) frontier(g, g.at);
    const [hx,hy] = coords(home);
    if (g.seed>=MAP51) {
      // Keep clearance guarantees these two southern aprons are free.
      for(const p of starts)if(p.kind==='fort')spawn(g,`${p.x},${p.y+2}`);
    } else for (const side of [-1, 1]) {
      let x = hx + side * (3 + Math.floor(hash(side, 0, g.seed ^ 629) * 5));
      // One real band within reach of the demo gate, not a decorative marker.
      const near = g.nav37 && g.demoOffset!=null && side===1 && hx===0 && hy===0;
      if(near)x=2;
      const y = near ? 2 : hy + side * 8;
      while (site(x,y,g.seed)) x += side;
      spawn(g, `${x},${y}`);
    }
  }
  // The demo adds working mines after fresh(). Import them without paying again.
  g.claimedMines ??= [];
  if (g.mines.some(id => !g.owners[id])) {
    const rates = {ore:0, shards:0};
    for (const id of new Set(g.mines)) {
      const p = site(...coords(id),g.seed);
      if (!isMine(p)) continue;
      g.owners[id] ??= 'player';
      if (!g.claimedMines.includes(id)) g.claimedMines.push(id);
      if(g.owners[id]==='player'){const {key,amount}=yield39(p.kind);rates[key]=(rates[key]??0)+amount;}
    }
    // Keep any pre-existing scenario bonuses; never add a second base rate.
    for (const key of Object.keys(rates)) g.rates[key] = Math.max(g.rates[key]??0, rates[key]);
  }
  return g;
}

// A chart is memory, not a sensor. HUD and minimap should use this same projection.
function sighted(g, at) {
  const [x,y] = coords(at);
  return known(g,x,y) && heroList(g).some(h => {
    if (!hero43(g,h.index)) return false;
    const [a,b] = coords(h.at);
    return perceives(g,a,b,x,y);
  });
}
export function visibleInvaders(g) {
  return (g.invaders ?? []).filter(u => sighted(g,u.at)).map(({at,name}) => ({at,name}));
}

export function news(g, text) {
  g.news.unshift(`Päivä ${g.day} · ${text}`);
  if (g.news.length > 24) g.news.length = 24;
  return g.news[0];
}

// Factory ticks already settled for the old owner. Route only future batches.
export function settleRivals(g, oldTick,elapsed=(g.tick-oldTick)*5000) {
  const batches = Math.floor(g.tick / 2) - Math.floor(oldTick / 2);
  if(!elapsed && !batches)return;
  for (const r of Object.values(g.rivals)) {
    for (const key of ['ore','shards']) r.cargo[key] += batches * r.rates[key];
    for(const id of Object.keys(r.caveMillis??{})){
      const total=r.caveMillis[id]+elapsed;
      r.cargo.crystal=(r.cargo.crystal??0)+Math.floor(total/60000);
      r.caveMillis[id]=total%60000;
    }
  }
}

export function transfer(g, p, owner) {
  const old = g.owners[p.id];
  if ((!g.campaign && p.id === HOME) || old === owner) return;
  if(g.realm42 && stronghold(p) && owner==='player')takePost42(g,p.id);
  g.owners[p.id] = owner;
  if (isMine(p)) {
    const account = id => id === 'player' ? g : g.rivals[id];
    const {key,amount}=yield39(p.kind);
    if(old)account(old).rates[key]=Math.max(0,(account(old).rates[key]??0)-amount);
    const next=account(owner);next.rates[key]=(next.rates[key]??0)+amount;
    if(p.kind==='cave'){
      if(old)delete account(old).caveMillis?.[p.id];
      next.caveMillis??={};next.caveMillis[p.id]=0;
    }
    if (owner === 'player') g.mines.push(p.id);
    else g.mines = g.mines.filter(id => id !== p.id);
  } else if (stronghold(p) && old === 'player') {
    if(g.realm42)losePost42(g,p.id);
    const safe = refuge(g);
    if (!safe) {
      g.lost = true;
      g.pending = [];
      return;
    }
    for (const h of [g, ...g.wings]) if (h.anchor === p.id) h.anchor = safe;
  } else if (stronghold(p) && old?.startsWith('fort:')) {
    const other = Object.keys(g.owners).find(id => g.owners[id] === old && stronghold(site(...coords(id),g.seed)));
    if (!other) g.invaders = g.invaders.filter(u => u.owner !== old);
    else for (const u of g.invaders) if (u.owner === old && u.home === p.id) u.home = other;
  }
}

const distance = (a,b) => {
  const [x,y] = coords(a), [u,v] = coords(b);
  return Math.max(Math.abs(x-u),Math.abs(y-v));
};
const stronghold = p => p?.kind === 'fort' || p?.kind === 'castle';
const held = (g,id) => (g.campaign || id !== HOME) && g.owners[id] === 'player';

// Do not force a new battle every morning. Previously ordered marches may
// still arrive together, and every other patrol keeps its movement turn.
function orderRaid(g) {
  if (g.nextRaidDay > g.day || (g.campaign && g.invaders.some(u=>held(g,u.target)))) return;
  const holdings = Object.keys(g.owners).filter(id => held(g,id));
  if (!holdings.length) return;
  let best = Infinity, order;
  for (const u of g.invaders) {
    if (g.campaign && u.id.startsWith('band:')) continue;
    if (u.nextRaid > g.day || held(g,u.target)) continue;
    for (const id of holdings) {
      const d = distance(id,u.home);
      // Long orders still use one bounded path37 leg per day, never a world scan.
      if (d > 20 && g.seed < MAP51) continue;
      const score = d + (u.id.startsWith('band:') ? 4 : 0) + hash(...coords(u.home),g.seed ^ g.day);
      if (score < best) {
        best = score;
        order = {u,id};
      }
    }
  }
  if (order) order.u.target = order.id;
}

export function beginAiDay(g) {
  if (g.aiDay.dayId >= g.day) return;
  g.aiDay = {dayId:g.day, queue:g.invaders.map(u => u.id).sort(), next:0};
  orderRaid(g);
}

function patrol(g, u) {
  const [x,y] = coords(u.home), seed = g.seed ^ Math.imul(g.day, 7351);
  const dx = Math.floor(hash(x,y,seed) * 17) - 8;
  const dy = Math.floor(hash(x,y,seed ^ 113) * 17) - 8;
  const goal = `${x + dx},${y + dy}`;
  if (goal !== u.at && !g.owners[goal]) return goal;
  let fallback = x + (dx > 0 ? -4 : 4);
  while (`${fallback},${y}` === u.at || g.owners[`${fallback},${y}`]) fallback++;
  return `${fallback},${y}`;
}

export function advanceAi(g, beginDefense) {
  const day = g.aiDay;
  const units = new Map(g.invaders.map(u => [u.id, u]));
  while (day.next < day.queue.length && !g.battle) {
    const u = units.get(day.queue[day.next++]);
    if (!u) continue;
    if (g.campaign) {
      march(g,u);
      continue;
    }
    if (!u.target || u.target === HOME || (u.target === u.at && !held(g,u.target))) u.target = patrol(g,u);
    const stop = journey(u.at, u.target, g.seed).findLast(p => p.n <= 12);
    u.ap = 12 - (stop?.n ?? 0);
    if (stop) u.at = stop.id;
    if (u.at !== u.target || !held(g,u.at)) {
      if (sighted(g,u.at)) {
        const threat = held(g,u.target) ? site(...coords(u.target),g.seed) : null;
        news(g, threat ? `${threat.name} · ${u.name} lähestyy!` : `Havainto · ${u.name} (${u.at})`);
      }
      continue;
    }
    const p = site(...coords(u.at),g.seed);
    u.target = null;
    u.nextRaid = g.day + 4;
    g.nextRaidDay = g.day + 3;
    if (!p || (!isMine(p) && p.kind !== 'fort')) continue;
    if (!canFight(g)) {
      news(g, `${p.name} · Ei taisteluvalmista puolustusta. Hyökkäys lykkääntyi.`);
      continue;
    }
    news(g, `${p.name} · ${u.name} hyökkää! Puolusta aluetta.`);
    beginDefense(g,p,u);
  }
}
// Only the mobile bands hunt parties. Out of sight they follow the last known
// location, not the live hero. Keep scouting separate from the player's chart.
function objective(g,u) {
  if (held(g,u.target)) return u.target;
  if (u.id.startsWith('band:') && !(u.nextRaid > g.day)) {
    const [x,y] = coords(u.at);
    const sight = id => { const [a,b] = coords(id); return Math.hypot(a-x,b-y); };
    const hero = heroList(g).filter(h=>hero43(g,h.index) && perceives(g,x,y,...coords(h.at))).sort((a,b)=>sight(a.at)-sight(b.at))[0];
    if (hero) {
      u.hunt = hero.index;
      return hero.at;
    }
  }
  if (u.hunt != null && u.target && u.target !== u.at) return u.target;
  u.hunt = null;
  const mines = around(...coords(u.at),7,7,g.seed).filter(p=>isMine(p) && !g.owners[p.id]);
  mines.sort((a,b)=>distance(a.id,u.at)-distance(b.id,u.at));
  return mines[0]?.id ?? patrol(g,u);
}

function march(g,u) {
  u.target = objective(g,u);
  const limit = rivalBudget(g,u);
  const stop = trail(g,u.at,u.target).findLast(p=>p.n<=limit);
  u.ap = limit - (stop?.n ?? 0);
  if (stop) u.at = stop.id;
  const at=u.target, p=site(...coords(at),g.seed);
  const reached=g.nav37 ? adjacent37(u.at,at,p) : u.at===at;
  const hero = reached && u.hunt != null && heroList(g).some(h=>h.index===u.hunt && h.at===at) && hero43(g,u.hunt);
  const siege = reached && held(g,at) && (stronghold(p) || isMine(p));
  if (siege || hero) {
    const name = siege ? p.name : hero.name;
    const id = `${g.day}:${u.id}:${at}`;
    g.pending.push({id,at,name,attacker:u.name,attackerId:u.id,owner:u.owner,hero:siege ? null : u.hunt});
    u.target = u.hunt = null;
    u.nextRaid = g.day + 4;
    g.nextRaidDay = g.day + 3;
    news(g, `${name} · ${u.name} hyökkää! Puolustus odottaa.`);
  } else if (reached && isMine(p) && !g.owners[at]) {
    transfer(g,p,u.owner);
    if (sighted(g,u.at)) news(g, `${p.name} · ${u.name} valtasi louhoksen.`);
  } else if (sighted(g,u.at)) {
    const threat = held(g,u.target) && site(...coords(u.target),g.seed);
    news(g, threat ? `${threat.name} · ${u.name} lähestyy!` : `Havainto · ${u.name} (${u.at})`);
  }
}