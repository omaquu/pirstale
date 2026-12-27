import {unitMoves50} from './maneuvers50.mjs';
export {unitMoves50};
import {cover50,altitude50} from './ground50.mjs';
import {commanderMoves,muster,chance,order,campaignCards as cards,beasts,enableSoldiers,hero43,rankedStat46} from './force35.mjs';
import {fieldRank46} from './rank46.mjs';
export {cards, campaignCards, enableSoldiers} from './force35.mjs';
export {commanderMoves};
export {armyLimit} from './recruit.mjs';
import {armyLimit,normalizeArmy,fieldSize,healLimit,canFight,initRoster,living} from './recruit.mjs';
import { leaders } from './pirstale.mjs';
export { leaders };
export function command(g, id) {
  if (g.battle || !hero43(g,id)) return false;
  g.leader = id;
  return true;
}
export function cast(b, index, to) {
  if (!b?.command || b.result || !Number.isInteger(index)) return false;
  const move=commanderMoves(b.leader)[index];
  const target=targets(b,index).find(u=>u.cell===to);
  if(!target)return false;
  const c=order(b,move,target);
  b.events=[];
  if(c.miss)b.events.push({op:'hit',cell:target.cell,from:-1,n:0,absorb:0,miss:true});
  else resolve(b,{side:0,hp:1,cell:-1},target,c);
  if(move.uses)b.dressings=(b.dressings??0)+1;
  if(c.atk!=null || c.miss)b.spark=0;
  b.command = false;
  if (!b.units.some((u) => u.side === 1 && u.hp > 0)) b.result = 'Voitto';
  // The commander may have eliminated the fastest stack, even with splash.
  else b.turn = initiative(b)[0];
  return true;
}
import { flood, neighbors, at, rng, W } from './rules.mjs';
import {gate39} from './siege39.mjs';
import runes from './runes.json' with { type: 'json' };
export { runes };
// One physical rune per active stack. Never part of human gear slots.
export function equip(g, i, id) {
  if (g.battle || !g.army.includes(i)) return false;
  if (id === null) {
    delete g.runes[i];
    return true;
  }
  if (!Object.hasOwn(runes, id) || Object.values(g.runes).includes(id)) return false;
  g.runes[i] = id;
  return true;
}
// The printed movement stat is also initiative. Apply the rune exactly once.
export const speedOf = (u) => cards[u.type].step + (runes[u.rune]?.move ?? 0);
export const steps = speedOf;

export const count = living,
  size = fieldSize;
export function setArmy(g, i) {
  if (g.battle || !Number.isInteger(i) || !g.bag[i] || !cards[i]) return false;
  normalizeArmy(g);
  const k = g.army.indexOf(i);
  if (k >= 0) {
    if (g.army.length < 2) return false;
    delete g.runes[i];
    g.army.splice(k, 1);
  } else if (g.army.length < armyLimit && size(g,i)>0) g.army.push(i);
  else return false;
  return true;
}
export function openPack(g) {
  if (g.battle || g.packs <= 0) return false;
  initRoster(g);
  g.packs--;
  const random = rng(g.packSeed??g.seed);
  const picks = [];
  for (let i = 0; i < 3; i++) {
    const weights = beasts.map((c, i) => (c.tier === 'Unique' && g.bag[i] ? 0 : c.w));
    let x = random() * weights.reduce((s, w) => s + w, 0);
    let id = weights.findIndex((w) => (x -= w) < 0);
    g.bag[id]++;
    picks.push(id);
  }
  g.packSeed = Math.floor(random() * 2 ** 32);
  return picks;
}
// Keep cell 40 last for replay indices. Mines omit it before initiative is set.
import {battleSlots45} from './slots45.mjs';
export const allyCells=[12,33,56,36,24,46,34];
const enemyCells=[20,42,64,40];
export function begin(g, practice, sideQuest=false, wave=null) {
  const leader=hero43(g,g.leader);
  if (g.battle || (g.realm42 && !leader)) return false;
  normalizeArmy(g);
  if (!canFight(g)) return false;
  if (g.campaign) enableSoldiers();
  const units = [];
  const add = (side, cell, type, n) => {
    const rank46=!side && g.strategy46 ? fieldRank46(g,type) : null;
    const hp=rankedStat46(cards[type].hp,rank46)*n;
    const rune = side ? null : (g.runes[type] ?? null);
    units.push({
      side,
      cell,
      type,
      hp,
      max: hp,
      deployed:n,
      ...(rank46?{rank46}:{}),
      rune,
      shield: runes[rune]?.shield ?? 0
    });
  };
  const enemy = [
    [6, 7, 9, 8],
    [1, 10, 4, 3],
    [5, 2, 11, 0],
    [4, 3, 2, 0]
  ][g.area % 4];
  const addEnemy = i => {
    if(wave && i>=wave.length)return;
    const e = g.area>=3&&beasts.length>=24?12+(g.area*3+i)%12:enemy[i];
    add(1, enemyCells[i], e, Math.min(cards[e].cap, wave?.[i] ?? (cards[e].enemy + Math.floor(g.area / 3))));
  };
  const slots=g.realm42?battleSlots45(g):g.army;
  for (let i = 0; i < allyCells.length; i++) {
    const t = slots[i];
    const n = t == null ? 0 : size(g,t);
    if (n>0) add(0, allyCells[i], t, n);
    if (i<enemyCells.length-1) addEnemy(i);
  }
  if(!sideQuest)addEnemy(enemyCells.length-1);
  const b = {
    units,
    leader: g.leader,
    command: !!leader,
    practice,
    // Pre-38 saved battles and standalone v2 duels use the old replay order.
    speedOrder38: g.version!==2 || !!g.campaign || g.army.length>4,
    round: 1,
    result: '',
    events: [],
    moved: false,
    blocks: sideQuest ? [15, 26, 48, 59] : [16, 60]
  };
  if(wave)b.gateWave44=true;
  muster(g,b);
  b.turn=initiative(b)[0];
  return g.battle=b;
}
// Never sort units: replay actors and hit cues address the original array.
function initiative(b){
  const ids=b.units.map((_,i)=>i).filter(i=>b.units[i].hp>0);
  if(b.speedOrder38)ids.sort((i,j)=>speedOf(b.units[j])-speedOf(b.units[i]) || i-j);
  return ids;
}
const lastRound=40;
export function turnOrder38(b,limit=8){
  if(!b || b.result || !(limit>0))return [];
  const ids=initiative(b);
  if(!ids.length)return [];
  const result=b.command?[-1]:[];
  let start=b.command?0:Math.max(0,ids.indexOf(b.turn));
  for(let round=b.round;round<=lastRound && result.length<limit;round++){
    if(round>b.round && hero43(null,b.leader))result.push(-1);
    for(let i=start;i<ids.length && result.length<limit;i++)result.push(ids[i]);
    start=0;
  }
  return result;
}
export const active = (b) => b.units[b.turn];
export const occupied = (b, p) => b.units.find((u) => u.cell === p && u.hp > 0);
export const adjacent = (i) => neighbors(i, 11, 7, true);
export function dist(a, b) {
  const [x, y] = at(a),
    [u, v] = at(b);
  let q = x - (y >> 1) - u + (v >> 1);
  return Math.max(Math.abs(q), Math.abs(y - v), Math.abs(q + y - v));
}
export function moves(b, full = false) {
  if (b.command) return new Map();
  const a = active(b);
  const mode=cards[a.type].moveMode;
  // A flyer traverses a wall or guard, but still needs a free landing hex.
  const airborne=mode==='fly' && !!b.field50;
  const gate=b.siege?.walls>0?gate39(b.siege.defender):null;
  const options=flood(
    a.cell,
    adjacent,
    (i) => !airborne && (((gate!==null || mode!=='fly') && b.blocks.includes(i)) ||
           ((i===gate || i===b.siege?.breach || mode==='walk') && occupied(b,i))),
    () => false,
    full ? Infinity : b.moved ? 0 : steps(a)
  );
  for(const id of options.keys())if(id!==a.cell&&(b.blocks.includes(id)||occupied(b,id)))options.delete(id);
  return options;
}
function candidates(b,choice){
  if(b.result)return [];
  if(b.command){
    const move=commanderMoves(b.leader)[choice];
    if(!Number.isInteger(choice) || !move || (move.uses && (b.dressings??0)>=move.uses))return [];
    if(move.target==='ally')return b.units.filter(u=>!u.side && u.hp>0 && u.hp<healLimit(u));
    const debuff=move.ops.some(([op])=>op==='weaken');
    return b.units.filter(u=>u.side && u.hp>0 && !(debuff && u.weak));
  }
  const a=active(b),c=cards[a.type];
  if(!a.hp || (c.uses && (a.used??0)>=c.uses))return [];
  return b.units.filter(u=>u.hp>0 && (c.target==='ally'
    ? u.side===a.side && u.hp<healLimit(u)
    : u.side!==a.side));
}
export function targets(b,choice=0){
  const options=candidates(b,choice);
  if(b.command)return options;
  const a=active(b);
  return options.filter(u=>canReach(a,a.cell,u.cell,b.siege));
}
export function canReach(a,from,to,siege){
  const card=cards[a.type],d=dist(from,to);
  const min=card.style==='bow'?2:card.target==='ally'?0:1;
  if(!(d<=card.range && d>=min))return false;
  // Battlements overlook the field. An incoming direct shot needs an open
  // line: at least one shortest hex line must pass through the arch.
  if(siege?.walls && a.side!==siege.defender && card.target!=='ally'){
    const gate=gate39(siege.defender), col=gate%W, inward=siege.defender?1:-1;
    if((from%W-col)*inward<0 && (to%W-col)*inward>0)
      return dist(from,gate)+dist(gate,to)===d ||
        (siege.breach!=null && dist(from,siege.breach)+dist(siege.breach,to)===d);
  }
  return true;
}
export function ai(b) {
  const a = active(b),
    victims = targets(b);
  if (victims.length) return { to: victims.sort((x, y) => x.hp - y.hp)[0].cell };
  const potential = candidates(b,0);
  if (b.moved || !potential.length || b.command) return { to: -1 };
  const legal=moves(b),paths=moves(b,true),archer=cards[a.type].style==='bow';
  const gate=b.siege?.walls && !(b.field50&&cards[a.type].moveMode==='fly') && cards[a.type].range===1?gate39(b.siege.defender):null;
  // Hold just inside the arch for the first wave unless we can strike now.
  // From round two, pursue even a stationary besieger.
  const guard=gate!==null && b.round===1 && a.side===b.siege.defender;
  if(archer){
    const gap=i=>Math.min(...potential.map(t=>dist(i,t.cell)));
    const firing=[...legal.keys()].filter(i=>gap(i)>=2&&potential.some(t=>canReach(a,i,t.cell,b.siege))).sort((i,j)=>altitude50(b,j)-altitude50(b,i)||gap(j)-gap(i));
    if(firing.length)return {to:firing[0]};
  }
  for (const [cell,p] of paths)if(potential.some(u=>canReach(a,cell,u.cell,b.siege))){
    if(guard && p.length>steps(a))break;
    const stop=p.slice(0,steps(a)).reverse().find(i=>legal.has(i));
    if(stop!=null)return {to:stop};
  }
  // With the only lane occupied, stage the next melee stack behind the front.
  if(gate!==null){
    let best=a.cell;
    for(const cell of legal.keys()){
      if(guard && (cell%W-gate%W)*(a.side?1:-1)<=0)continue;
      if(dist(cell,gate)<dist(best,gate))best=cell;
    }
    if(best!==a.cell)return {to:best};
  }
  return { to: -1 };
}
// FIFO commands retain the target cell for splash but never hit a defeated stack again.
function resolve(b, a, t, human = null, variant = null) {
  const power = human ? 1 : count(a),
    c = human ?? cards[a.type];
  let bonus = human?.first ?? runes[a.rune]?.first ?? 0;
  let critical=human?.critical;
  const queue = (variant?.ops??c.ops).map(([op, k]) => ({op,k:op==='heal'?rankedStat46(k,a.rank46):k,t}));
  while (queue.length) {
    const { op, k, t: u } = queue.shift();
    if (!a.hp) break;
    if (op === 'burst') {
      for (const v of b.units) if (v.hp && v.side !== a.side && dist(v.cell, u.cell) === 1) queue.push({ op: 'hit', k, t: v });
      continue;
    }
    if (op === 'shield') {
      const v=human||c.target==='ally'?u:a;
      if(v.hp>0){
        v.shield += power * k;
        b.events.push({ op, cell: v.cell, n: power * k });
      }
      continue;
    }
    if (op === 'heal') {
      const v = c.target==='ally' ? u : b.units.filter((v) => v.side === a.side && v.hp && v.hp < v.max).sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
      if (v?.hp) {
        if (c.target==='ally' || !b.practice) v.max=healLimit(v);
        const n = Math.min(v.max - v.hp, power * k);
        v.hp += n;
        b.events.push({ op, cell: v.cell, n });
      }
      continue;
    }
    if (op === 'ward') {
      const ally = b.units.filter((v) => v.side === a.side && v.hp && v !== a).sort((x, y) => x.hp / x.max - y.hp / y.max || x.hp - y.hp)[0];
      if (ally) {
        ally.shield += power * k;
        b.events.push({ op, cell: ally.cell, n: power * k });
      }
      continue;
    }
    if(op==='weaken' && u.hp){
      u.weak=k;
      b.events.push({op:'sunder',cell:u.cell,n:k,weaken:true});
      continue;
    }
    if (op === 'sunder' && u.hp) {
      const n = Math.min(u.shield, power * k);
      u.shield -= n;
      if (n) b.events.push({ op, cell: u.cell, n });
      continue;
    }
    if ((op === 'hit' || op === 'charge') && u.hp) {
      const mult = op === 'charge' && !b.moved ? 1 : k;
      const crit=critical;
      const uphill=!human&&c.range<=1?0:cover50(b,a.cell,u.cell);
      const base=Math.round(rankedStat46(c.atk,a.rank46)*power*mult*(crit?1.5:1))+bonus-(a.weak??0);
      const raw=Math.max(1,Math.round(base*(1-uphill/100)));
      bonus=0;
      critical=false;
      if(a.weak)delete a.weak;
      // A single interception opportunity each round for the whole army.
      if(a.side && b.hero && b.dodgeRound!==b.round){
        b.dodgeRound=b.round;
        if(chance(b,b.hero.dodge)){
          b.events.push({op,cell:u.cell,from:a.cell,n:0,absorb:0,dodge:true});
          continue;
        }
      }
      const absorb = Math.min(u.shield, raw);
      u.shield -= absorb;
      let n = Math.min(u.hp, raw - absorb);
      u.hp -= n;
      if(!b.practice&&!u.side&&u.hp>0)u.max=healLimit(u);
      b.events.push({ op, cell: u.cell, n, absorb, from: a.cell, ...(uphill?{uphill}:{}), ...(crit?{critical:true}:{}) });
    }
  }
}
// Legal stops are already in BFS order: stand still if possible, otherwise
// take the shortest legal walk. AI keeps its separate movement decisions.
function assaultRoute40(b,a,victim,legal){
  if(canReach(a,a.cell,victim.cell,b.siege))return [];
  if(a.side || b.moved || victim.side===a.side)return;
  // The standalone v2 practice drill requires archers to disengage manually.
  if(b.practice && !b.speedOrder38 && cards[a.type].style==='bow' && dist(a.cell,victim.cell)===1)return;
  for(const [cell,route] of legal())if(canReach(a,cell,victim.cell,b.siege))return route;
}
export function assaultCells40(b){
  if(!b || b.command || b.result)return [];
  const a=active(b);
  if(!a?.hp || a.side || cards[a.type].target==='ally')return [];
  let paths;
  const legal=()=>paths??=moves(b);
  return candidates(b,0).filter(u=>assaultRoute40(b,a,u,legal)).map(u=>u.cell);
}
function walk(b,a,route){
  const cell=route.at(-1);
  b.events=[{op:'walk',from:a.cell,cell,route}];
  a.cell=cell;
  b.moved=true;
}
export function act(b, to, choice=0) {
  if (!b || b.result || b.command || !Number.isInteger(to)) return false;
  const a = active(b);
  if (!a?.hp) return false;
  if(b.field50&&!Number.isInteger(choice))return false;
  const variant=b.field50?unitMoves50(b)[choice]:null;
  if(b.field50&&!variant)return false;
  if (to !== -1) {
    const victim = candidates(b,0).find((t) => t.cell === to);
    if (victim) {
      const route=assaultRoute40(b,a,victim,()=>moves(b));
      if(!route)return false;
      if(route.length)walk(b,a,route);
      else b.events=[];
      resolve(b, a, victim, null, variant);
      if(cards[a.type].uses)a.used=(a.used??0)+1;
    } else {
      const route=moves(b).get(to);
      if (!route?.length) return false;
      walk(b,a,route);
      if (targets(b).length) return true;
    }
  } else {
    b.events = [{ op: 'brace', cell: a.cell, n: Math.max(0, count(a) * 2 - a.shield) }];
    a.shield = Math.max(a.shield, count(a) * 2);
  }
  if (!b.units.some((u) => u.side !== a.side && u.hp)) b.result = a.side ? 'Tappio' : 'Voitto';
  else advance(b);
  return true;
}
function advance(b){
  b.moved=false;
  const ids=initiative(b),next=ids.indexOf(b.turn)+1;
  if(next<ids.length){
    b.turn=ids[next];
    return;
  }
  b.turn=ids[0];
  b.command=!!hero43(null,b.leader);
  if(++b.round>lastRound){
    b.result='Tasapeli';
    b.command=false;
  }
}
export function finish(g) {
  const b = g.battle;
  if (!b) return false;
  const won = !b.practice && b.result === 'Voitto' && !g.cleared.includes(g.area);
  if (won) {
    g.packs++;
    g.cleared.push(g.area);
  }
  g.battle = null;
  return won;
}