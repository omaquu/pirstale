import {income46,buildingCost46,space46,available46,cargoLimit46} from './economy46.mjs';
import {supper42,mineral42} from './supply42.mjs';
import {charge42,HOUR,DAY,nextRent42} from './economy42.mjs';
import {wallPlan39,wallLevels39} from './fort39.mjs';
import {finishDrills} from './recruit.mjs';
import {buildTime,full,lots,collectorCost,shelve} from './depot.mjs';
import { lacking, keepers, floorLevels } from './plant.mjs';
import { lvl, activeSite, plans, plots, plotCount40, built, prereq, complete } from './plant.mjs';
import { leaders } from './combat.mjs';
import { heroList, mobilize, recover } from './expedition.mjs';
import { lines, items, hunts, perks, towers, recipes, prices } from './data.mjs';
export function check(ok, msg = 'Toiminto ei ole juuri nyt mahdollinen.') {
  if (!ok) throw new Error(msg);
}
export const index = (n, list) => Number.isInteger(n) && n >= 0 && n < list.length;
export const report = () => ({ made: {}, used: {}, xp: 0, defended: 0, broken: 0, expeditions: 0, blocked: '', capped: false });
export const can = (g, cost) => Object.entries(cost).every(([k, n]) => g.stock[k] >= n);
export function add(g, loot, sign = 1) {
  for (const [k, n] of Object.entries(loot)) {
    g.stock[k] += sign * n;
    let log = sign === 1 ? g.report.made : g.report.used;
    log[k] = (log[k] || 0) + n;
  }
}
export function pay(g, cost) {
  check(can(g, cost), 'Tarvikkeet eivät riitä.');
  add(g, cost, -1);
}
export function xp(g, n) {
  g.xp += n;
  g.report.xp += n;
}
export function cost(g, k) {
  let n = lvl(g, k);
  if (g.strategy46) return buildingCost46(k,n+1);
  return { ore: 6 * n, ingots: 2 * n, ...(n >= 3 ? { crystal: n - 2 } : {}), ...(n >= 5 ? { seal: 1 } : {}) };
}
export function role(g, i) {
  if (g.leader === i) return 'Komentaja';
  if (g.trip?.id === i) return 'Partiossa';
  if (g.gate === i) return 'Portilla';
  if (g.mine === i) return 'Kuormapihalla';
  return heroList(g).some(h => h.index === i) ? 'Kartalla' : 'Vapaa';
}
export const trait = (i) => perks[leaders[i]?.id] || {};
export function defense(g) {
  const swarm = g.wave % 2 === 0,
    perk = trait(g.gate);
  const fuel = g.stock.crystal > g.reserve,
    free = perk.free && swarm;
  let threat = 7 + Math.min(26, Math.floor(g.wave / 2)),
    power = 2 + (g.walls||0)*2 + lvl(g, 'castle') + rank(g) + (perk.guard || 0) + (swarm ? perk.swarm || 0 : 0);
  for (let [key, n] of Object.entries(g.towers)) if (n) power += n * (3 + towers[key][swarm ? 2 : 3]);
  if (fuel || free) power += 5;
  return { power, threat, swarm, consume: !free && fuel };
}
function wave(g) {
  const { power, threat, consume } = defense(g);
  if (consume) pay(g, { crystal: 1 });
  g.wave++;
  if (power >= threat) {
    const reward={gold:4,shards:3};
    const loot=g.strategy46?available46(g,reward):reward;
    add(g,loot);
    xp(g, 5);
    g.report.defended++;
    g.notice = `Aalto ${g.wave} torjuttu · +${loot.gold||0} kuparia, +${loot.shards||0} sirpaletta`;
  } else {
    g.report.broken++;
    g.jam = 3;
    g.notice = 'Murto portilla! Kuljetus pysähtyy 15 '+(g.strategy46?'minuutiksi.':'sekunniksi.');
  }
}
function patrol(g) {
  const u = g.trip;
  if (!u) return;
  const h = leaders[u.id].stats,
    p = trait(u.id),
    m = hunts[u.route];
  u.enemy -= h.attack + (g.realm42?0:g.training * 2);
  if (u.enemy <= 0) {
    u.wins++;
    u.enemy = m.hp;
    add(g, { ...m.prize, gold: 2 + (p.hunt || 0) });
    xp(g, 4);
  } else {
    u.hp = Math.max(0, u.hp - Math.max(1, m.danger - Math.floor(h.shield / 3) - (p.save || p.evade || 0)));
  }
  if (u.hp > 0 && u.hp * 100 <= h.vitality * g.threshold && u.bag) {
    u.hp = Math.min(h.vitality, u.hp + 45);
    u.bag--;
    u.used++;
  }
  if (!u.hp || u.wins >= m.rounds || (!u.bag && u.hp <= m.danger)) {
    recall(g, u.wins === m.rounds ? 'Valmis' : u.hp ? 'Turvapaluu' : 'Kaatui');
  }
}
function recall(g, reason) {
  const t = g.trip;
  check(t);
  if (t.bag) add(g, { potion: t.bag });
  g.report.expeditions++;
  g.lastTrip = `${leaders[t.id].name} · ${reason} · ${t.wins} voittoa, ${t.used} juomaa käytetty`;
  g.notice = g.lastTrip;
  g.trip = null;
  mobilize(g);
}

// A shipment cannot be spent twice: reserve the whole input, finish on a later tick.
function factory(g) {
  for (const [k, [name, t, cost, out]] of Object.entries(lines)) {
    if (!g.on[k] || !built(g, k) || (k === 'dock' && g.jam)) continue;
    const job = g.jobs[k];
    if (job) {
      if (g.strategy46 && full(g,k)) continue;
      if (++g.phase[k] < t) continue;
      const output={...job};
      xp(g, 1);
      g.phase[k] = 0;
      delete g.jobs[k];
      if (k === 'dock') {
        const p = trait(g.mine);
        g.loads++;
        if (p.extra && g.loads % (p.every || 1) === 0) for(const [id,n] of Object.entries(p.extra))output[id]=(output[id]||0)+n;
      }
      if(g.collectors[k]){add(g,g.strategy46?available46(g,output):output);if(g.chronicle)g.chronicle.done.freight=true;}else shelve(g,k,output);
    }
    if(full(g,k))continue; // No advance charge for the batch after the last shelf.
    let batch = {};
    if (k === 'dock') {
      for (const key of ['ore', 'shards']) {
        const space=g.strategy46 && g.collectors[k] ? space46(g,key) : Infinity;
        const n = Math.min(g.cargo[key], g.level[k] * 4, space);
        if (n) {
          batch[key] = n;
          g.cargo[key] -= n;
        }
      }
    } else
      for (let i = 0; i < g.level[k]; i++) {
        if (g.strategy46 && g.collectors[k] &&
            Object.entries(out).some(([id,n])=>space46(g,id)<(i+1)*n)) break;
        const short = lacking(g, cost);
        if (short) {
          g.report.blocked ||= name + ': ' + items[short] + (g.keep[short] ? ' · säästöraja' : ' loppui');
          break;
        }
        pay(g, cost);
        for (const [key, n] of Object.entries(out)) batch[key] = (batch[key] || 0) + n;
      }
    if (Object.keys(batch).length) g.jobs[k] = batch;
  }
}
export function settle(g, now) {
  // In 0.28 the only seed belonged to packs; geography was unseeded.
  if (g.packSeed == null) {
    g.packSeed = g.seed;
    g.seed = 0;
  }
  mobilize(g);
  finishDrills(g,Math.max(now,g.last));
  if (now <= g.last) return;
  const delta = now - g.last,
    cap = g.strategy46 ? 366 * DAY : 8 * HOUR;
  // Keep the five-second clock used by care, meals and saved progress, but
  // visit only work boundaries. A strategy work step is five real minutes.
  const stride = g.strategy46 ? 60 : 1;
  const veinPeriod = 60000 * stride;
  let time = g.last - g.partial;
  g.last = now;
  if (delta > cap) g.report.capped = true;
  // Advance a vein from its exact capture time. A beacon firing at 5s must
  // never spend the crystal that will arrive at 60s in an offline settlement.
  const caves=g.rates?.crystal?Object.keys(g.caveMillis||{}).filter(id=>g.owners[id]==='player'):[];
  let paidThrough=now-delta;
  const epoch=g.strategy46?.started;
  let hour=epoch==null ? Infinity : Math.max(1,Math.floor((paidThrough-epoch)/HOUR)+1);
  const deliverCaves=elapsed=>{
    let amount=0;
    for(const id of caves){
      const total=g.caveMillis[id]+elapsed;
      amount+=Math.floor(total/veinPeriod);
      g.caveMillis[id]=total%veinPeriod;
    }
    if(amount){
      const units=mineral42(g,'crystal',amount);
      const delivered=g.strategy46 ? Math.min(units,space46(g,'crystal')) : units;
      if(delivered)add(g,{crystal:delivered});
    }
  };
  const produceUntil=to=>{
    // A captured district's rent need not coincide with a work tick. Split
    // before each intervening bill or wage, even if nobody logged in then.
    while (paidThrough<to) {
      const due=epoch==null ? Infinity : nextRent42(g,g.posts42.length);
      const wage=epoch==null ? Infinity : epoch+hour*HOUR;
      const end=Math.min(to,due,wage);
      if(caves.length)deliverCaves(end-paidThrough);
      paidThrough=end;
      if (end===wage) {
        // Pay the outgoing level. A keep finished at noon earns its first
        // higher wage at 13:00, even on a late login.
        complete(g,end-1);
        if (g.owners[g.home]==='player') {
          const income=income46(g);
          if (hour%6) delete income.crystal;
          add(g,available46(g,income));
        }
        hour++;
      }
      // On an exact tick, the outgoing mineral load is still owed first.
      if(end<to)charge42(g,end,g.posts42.length);
    }
  };
  g.partial += Math.min(delta, cap);
  while (g.partial >= 5000) {
    const untilCare=(g.supply42?.careUntil??0)-g.tick;
    const step=Math.min(stride-g.tick%stride, Math.floor(g.partial/5000), untilCare>0?untilCare:Infinity);
    g.partial -= 5000*step;
    time += 5000*step;
    if(g.strategy46||caves.length)produceUntil(time);
    // Settle all mineral yields at the outgoing shift's rate, before meal,
    // treatment and tax boundaries are applied to the next tick.
    if ((g.tick+step)%(2*stride)===0) for (const k of ['ore','shards']) {
      const units=mineral42(g,k,g.rates[k]);
      g.cargo[k]+=g.strategy46 ? Math.min(units,Math.max(0,cargoLimit46-g.cargo[k])) : units;
    }
    g.tick+=step;
    if(g.tick%stride){
      charge42(g,time,g.posts42.length);
      continue;
    }
    complete(g, time);
    factory(g);
    if(g.terms42){charge42(g,time,g.posts42.length);supper42(g,g.posts42.length)}
    if (g.jam) g.jam--;
    patrol(g);
    if (g.beacon && ++g.alert === 18) {
      g.alert = 0;
      wave(g);
    }
    if (!g.campaign && g.tick % 6 === 0) recover(g, 1);
  }
  if(g.strategy46||caves.length)produceUntil(now-delta+Math.min(delta,cap));
  if(g.terms42)charge42(g,now,g.posts42.length);
  complete(g, now);
}
const wallPrices46 = [
  {gold:60, ore:12, food:12},
  {gold:240, ore:60, crystal:4, food:48},
  {gold:720, ore:180, crystal:12, food:144},
];
export function wallPlan46(g) {
  const wall=wallLevels39[g.walls??0];
  if (!g.strategy46 || !wall) return wallPlan39(g);
  const q=wallPlan39({...g,stock:wall.cost});
  q.next={...wall,cost:{...wallPrices46[q.level]},minutes:[120,1440,4320][q.level]};
  if (!q.reason && !can(g,q.next.cost)) q.reason='Ei tarpeeksi tarvikkeita';
  return q;
}
export function idle(g, k, a, b) {
  switch (k) {
    case 'walls': {
      const quote=wallPlan46(g);
      check(g.realm39 && !quote.reason && a===quote.level+1,quote.reason||'Tarkista muuritaso.');
      pay(g,quote.next.cost);
      g.construction.push({k:'walls',to:a,start:g.last,end:g.last+quote.next.minutes*60000});
      return quote.next.name+' · työmaa avattu';
    }
    case 'build':
    case 'relocate': {
      check(Object.hasOwn(plans, a) && index(b, plots) && b < plotCount40(g), 'Tuntematon tontti.');
      const occupant=Object.keys(g.plots).find(key=>g.plots[key]===b);
      if (k === 'relocate') {
        check(built(g,a) && !activeSite(g,a) && a!==occupant);
        if(occupant){
          check(g.realm40 && built(g,occupant) && !activeSite(g,occupant),'Paikka on jo käytössä.');
          g.plots[occupant]=g.plots[a];
        }
        g.plots[a] = b;
        break;
      }
      check(!occupant && !Object.hasOwn(g.plots, a) && (!prereq[a] || built(g, prereq[a])), 'Rakenna ensin edeltävä rakennus.');
      pay(g, g.strategy46 ? buildingCost46(a,1) : plans[a][1]);
      g.plots[a] = b;
      g.construction.push({ k: a, to: 1, start: g.last, end: g.last + buildTime(a,1,g) });
      return plans[a][0] + ' · työmaa avattu';
    }
    case 'collect':
    case 'collector': {
      check(Object.hasOwn(lines,a)&&built(g,a),'Tuotantorakennus puuttuu.');
      if(k==='collector'){
        check(lvl(g,a)>=2&&!g.collectors[a]&&!activeSite(g,a),'Automaattikeruu vaatii valmiin tason 2.');
        pay(g,collectorCost(g));g.collectors[a]=true;
      }else check(lots(g,a)>0,'Ei kerättävää.');
      const loot=g.bins[a]?.out||{};
      add(g,loot);delete g.bins[a];
      const names=Object.entries(loot).map(([id,n])=>`${items[id]} +${n}`).join(' · ');
      return plans[a][0]+' · '+(k==='collector'?'Automaattikeruu käytössä ': '')+names;
    }
    case 'keep':
      check(Object.hasOwn(keepers, a) && built(g, 'castle') && floorLevels.includes(b));
      g.keep[a] = b;
      break;
    case 'toggle':
      check(built(g, a) && Object.hasOwn(lines, a));
      g.on[a] = !g.on[a];
      break;
    case 'upgrade': {
      check(Object.hasOwn(plans, a) && built(g, a) && !activeSite(g, a) && lvl(g, a) < (g.campaign?5:6), 'Rakennusta ei voi päivittää.');
      const n = lvl(g, a);
      pay(g, cost(g, a));
      g.construction.push({ k: a, to: n + 1, start: g.last, end: g.last + buildTime(a,n+1,g) });
      return `${plans[a][0]} · taso ${n + 1} rakenteilla`;
    }
    case 'duty':
      check(built(g, b === 'mine' ? 'dock' : 'castle'));
      check(index(a, leaders) && ['mine', 'gate'].includes(b));
      check(!heroList(g).some(h => h.index === a) && a !== g.trip?.id, 'Vapauta sankari ensin.');
      const was = g[b] === a;
      for (let key of ['mine', 'gate']) if (g[key] === a) g[key] = null;
      if (!was) g[b] = a;
      mobilize(g);
      break;
    case 'report':
      g.report = report();
      break;
    case 'beacon':
      check(
        Object.values(g.towers).some((n) => n > 0),
        'Rakenna ensin torni.'
      );
      g.beacon = !g.beacon;
      break;
    case 'reserve':
      check([0, 2, 5].includes(a));
      g.reserve = a;
      break;
    case 'craft':
      check(built(g, 'forge'));
      check(Object.hasOwn(recipes, a) && a!=='ward43' && (!g.realm42||['guard','swift','ember'].includes(a)), 'Kidepajassa voi valmistaa vain riimuja.');
      check(!g.owned.includes(a) && !(a === 'blade' && g.training >= 4));
      pay(g, recipes[a][1]);
      if (a === 'pack') g.packs++;
      else if (a === 'blade') g.training++;
      else g.owned.push(a);
      break;
    case 'threshold':
      check([25, 35, 55].includes(a));
      g.threshold = a;
      break;
    case 'expedition':
      check(built(g, 'castle'));
      check(index(a, leaders) && role(g, a) === 'Vapaa' && index(b, hunts) && !g.trip, 'Tarvitset vapaan sankarin.');
      const bag = Math.min(3, g.stock.potion);
      pay(g, { food: 1, potion: bag });
      g.trip = { id: a, route: b, bag, hp: leaders[a].stats.vitality, enemy: hunts[b].hp, wins: 0, used: 0 };
      break;
    case 'recall':
      recall(g, 'Kutsuit takaisin');
      break;
    case 'buy':
    case 'sell':
      check(Object.hasOwn(prices, a));
      if (k === 'buy') {
        pay(g, { gold: prices[a] });
        add(g, { [a]: 1 });
      } else {
        pay(g, { [a]: 1 });
        add(g, { gold: Math.floor(prices[a] / 2) });
      }
      break;
    default:
      check(false);
  }
}

export const rank = (g) => Math.min(5, Math.floor(Math.sqrt(g.xp / 100)));