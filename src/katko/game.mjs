import {setArena50} from './ground50.mjs';
import {settleDay47,requireMarch47} from './daily47.mjs';
import {settleWeekly46} from './weekly46.mjs';
import {wardPower43,settleDistricts43} from './province43.mjs';
import {assign42,post42,defense42,defensePost42,freeHero,force42,reserve42} from './roster42.mjs';
import {eligible43} from './recruit43.mjs';
import {formation43,transfer43} from './muster43.mjs';
import {station37,adjacent37} from './nav37.mjs';
import {scout} from './vision.mjs';
import {attackable,attackTarget40,inReach,mapTarget} from './intent35.mjs';
import {budget,trail,treasure} from './travel35.mjs';
import {enqueue,retire,canFight} from './recruit.mjs';
import * as C from './combat.mjs';
import { start } from './rules.mjs';
import { coords, site, isMine, sector, hash, terrainNames, terrain } from './land.mjs';
import {beginAiDay, advanceAi, initRivals, frontier, settleRivals, transfer, news} from './rival35.mjs';
import { settle as settleIdle, report, check, add, pay, xp, role, idle, index } from './idle.mjs';
import { lines } from './data.mjs';
import { biome, modifiers, mobilize, switchHero, standDown, recover, refuge } from './expedition.mjs';
export function settle(g, now) {
  const oldTick = g.tick, elapsed=Math.max(0,Math.min(8*3600000,now-g.last));
  // Let the legacy map/pack seed conversion run before seeding the frontier.
  if (g.packSeed == null) settleIdle(g, g.last);
  initRivals(g);
  const previous=g.last;
  settleIdle(g, now);
  if(g.strategy46)settleRevival51(g);
  const dawn=settleDay47(g,previous);
  settleWeekly46(g);
  settleDistricts43(g);
  settleRivals(g,oldTick,elapsed);
  if(dawn){beginAiDay(g);advanceAi(g,beginDefense)}
}
const byLine = (v) => Object.fromEntries(Object.keys(lines).map((k) => [k, v]));
// The zero clock is the original unseeded replay fixture. Live games draw once.
export function fresh(now, seed = now === 0 ? 0 : Math.random() * 2 ** 32) {
  return initRivals({
    ...start(1),
    ready:C.cards.map(c=>c.initial),drills:[],lastLosses:[],
    seed: seed >>> 0,
    packSeed: (seed ^ 891) >>> 0,
    version: 24, bins:{},collectors:{},
    keep: { ore: 0, ingots: 0, shards: 0, herb: 0 },
    people: 'vale',
    at: '0,0',
    seen: ['0,0'],
    anchor: '0,0',
    rates: { ore: 0, shards: 0 },
    cargo: { ore: 0, shards: 0 },
    plots: {},
    construction: [],
    jobs: {},
    leader: 1,
    wings: [],
    rev: 0,
    stock: { ore: 8, ingots: 4, shards: 7, herb: 4, potion: 2, crystal: 3, food: 3, gold: 30, seal: 0 },
    owned: ['guard'],
    on: byLine(false),
    phase: byLine(0),
    level: byLine(0),
    xp: 0,
    training: 0,
    tick: 0,
    partial: 0,
    last: now,
    report: report(),
    trip: null,
    threshold: 35,
    mine: null,
    gate: null,
    loads: 0,
    jam: 0,
    beacon: false,
    wave: 0,
    alert: 0,
    reserve: 2,
    towers: { rune: 0, flame: 0, frost: 0 },
    notice: '',
    cycle: 1,
    mines: [],
    shrines: [],
    boon: null,
    packs: 1
  });
}

export function world(g) {
  const [x, y] = coords(g.at);
  return site(x, y, g.seed) || { x, y, id: g.at, name: terrainNames[terrain(x, y, g.seed)] };
}
function travel(g, id) {
  check(typeof id === 'string' && /^-?\d{1,9},-?\d{1,9}$/.test(id));
  const path = trail(g,g.at,id), stop=path.at(-1);
  const target=g.nav37 && site(...coords(id),g.seed);
  const npc=g.nav37 && g.invaders.find(u=>u.at===id);
  const approach=(target && !g.treasures.includes(id)) || npc;
  const reached=approach ? adjacent37(stop?.id??g.at,id,target) : stop?.id===id;
  check(reached && (stop?.n??0)<=g.ap, 'Liike ei riitä. Valitse lyhyempi reitti.');
  if(g.nav37)scout(g,g.at,path);
  g.at = stop?.id??g.at;
  frontier(g, g.at);
  g.ap -= (stop?.n ?? 0);
  for (const p of path) {
    const key = sector(p.x, p.y);
    if (!g.seen.includes(key)) g.seen.push(key);
  }
  const m = target || world(g);
  if (m.kind === 'town' || (m.kind === 'castle' && g.owners[id] === 'player') || (g.campaign && m.kind === 'fort' && g.owners[id] === 'player')) g.anchor = id;
  if (!['chest', 'well', 'wreck'].includes(m.kind) || g.treasures.includes(id)) return;
  g.treasures.push(id);
  if (m.kind === 'well') {
    if(!g.strategy46)g.ap = budget(g);
    add(g, { potion: 2 });
    if(g.strategy46)return 'Lähde · kaksi juomaa';
    return 'Lähde · täysi liike ja kaksi juomaa';
  }
  if (m.kind === 'wreck') {
    add(g, { gold: 14, crystal: 3 });
    return 'Hylky · 14 kuparia ja 3 voimakidettä';
  }
  g.packs++;
  return reward(g,id,'Löysit petopakan!');
}
function reward(g,id,text) {
  const bonus = treasure(g,id);
  return bonus ? `${text} · ${bonus}` : text;
}
import {equipSiege51,counter51} from './artillery49.mjs';
import {fall51,fallen51,settleRevival51,guard51} from './revival51.mjs';
import {fort39} from './fort39.mjs';
import {gateWave44} from './gateWave44.mjs';
function encounter(g, m, defender=1, wave=null, rivalId=null) {
  if(g.realm42 && defender===1 && ['fort','castle'].includes(m.kind))
    check(freeHero(g)!=null,'Vapauta uudelle linnalle puolustaja.');
  check(canFight(g),'Ei taisteluvalmiita joukkoja. Rekrytoi Usvalinnassa tai vaihda joukkoja Korteissa.');
  g.area = m.danger === 0 ? 0 : Math.floor(hash(m.x, m.y, g.seed ^ 42) * 4);
  g.cycle = 1 + Math.floor(m.danger / 2);
  const sideQuest = isMine(m);
  const b = C.begin(g, false, sideQuest, wave);
  check(b);
  b.sideQuest = sideQuest;
  b.id = m.id;
  b.siteKind = m.kind || 'npc';
  b.biome = biome(m.x, m.y, g.seed);
  const effect = modifiers[b.biome.id];
  b.bonus = effect.attack + (g.realm42?0:2 * g.training) + (g.boon === 'focus' ? 6 : 0);
  b.log = [];
  b.serial = 0;
  for (const u of b.units) if (!u.side) u.shield += effect.allies + (g.boon === 'armor' ? 8 : 0);
  g.boon = null;
  for (const u of b.units)
    if (u.side) {
      const card = C.cards[u.type];
      const extra = Math.min(3, g.cycle - 1) + (g.area === 3 ? 1 : 0);
      u.hp = u.max = Math.min(u.hp + extra * card.hp, card.hp * card.cap);
      u.deployed = Math.ceil(u.hp/card.hp);
      u.shield = g.area * 2 + effect.enemies;
    }
  if(g.realm39 && ['fort','castle'].includes(m.kind)) {
    const { level, walls, people } = fort39(g,m);
    b.siege = {level,walls,people,name:m.name,defender};
    equipSiege51(g,b);
  }
  setArena50(g,b,m,rivalId);
}
// Read-only muster. No campaign or combat rolls are committed by previewing a target.
export function scout39(g, id) {
  if (!attackable(g,id) || !canFight(g) || (g.strategy46&&fallen51(g,g.leader))) return null;
  const nearby=inReach(g,id);
  if (!nearby && !g.realm40) return null;
  const snapshot = structuredClone(g);
  if (nearby) {
    const p=mapTarget(g,id);
    if(g.realm42 && ['fort','castle'].includes(p.kind) && freeHero(g)==null)return null;
    encounter(snapshot,p);
  }
  else {
    try { apply(snapshot,{k:'assault',a:id}); }
    catch { return null; }
  }
  return snapshot.battle;
}
// Build the ordinary battlefield at the besieged site without moving the
// active party or spending the blessing it carries on the road.
export function beginDefense(g, p, u) {
  const field = g.realm42 ? defense42(g,p,u.hero) : {...g,boon:null,leader:u.hero??g.leader};
  encounter(field,p,0,gateWave44(g,{at:p.id,hero:u.hero}),u.id);
  g.battle=field.battle;
  const b = g.battle;
  const post=g.posts42?.find(t=>t.id===p.id);
  if(b.siege&&post&&u.hero==null){
    const bonus=(post.ward43?wardPower43:0)+(g.strongholds43?.[p.id]||0);
    if(bonus){
      for(const unit of b.units)if(!unit.side)unit.shield+=bonus;
      b.log.push('Linnan suoja · +'+bonus+' kilpeä ryhmää kohti');
    }
    if(post.ward43)post.ward43=false;
  }
  b.defense = {
    battleId:`${g.day}:${u.id}:${p.id}`, attackerId:u.id, owner:u.owner,
    defenderId:'player', name:p.name, attacker:u.name
  };
  if (u.hero != null) b.defense.hero = u.hero;
  else if(g.realm42)b.guardStart42={...force42(g,b.leader).troops42};
  b.log.push(`${p.name} · Torju hyökkäys: ${u.name}`);
}

// Menu projection only. Drills and manual transfers can change the available
// force while an alert is open, so recheck on the actual defend command.
export function defense44(g,d) {
  const p=site(...coords(d.at),g.seed);
  const kind=d.hero!=null?'hero':isMine(p)?'mine':'castle';
  const post=defensePost42(g,p,d.hero);
  const leader=d.hero??post?.guard;
  const last=kind==='castle' && !!post && g.posts42.length===1;
  const consequence=kind==='hero'?'Partio menettää päivän jäljellä olevat liikepisteet.':
    last?'Menetät viimeisen linnasi. Valtakunta kaatuu, kortit säilyvät.':
    kind==='mine'?'Menetät alueen ja sen tuotannon.':'Menetät linnan. Korttisi säilyvät.';
  const next=g.drills[0]?.next??null;
  const reserve=[];
  let count=0,reason='';
  if(!post || !force42(g,leader))reason='Puolustajaa ei löytynyt.';
  else if(g.strategy46&&fallen51(g,leader))reason='Sankari on kaatunut. Avaa Majatalo.';
  else {
    const field=defense42(g,p,d.hero);
    count=field.army.reduce((sum,i)=>sum+C.size(field,i),0);
    if(!count){
      const row=kind==='hero'?'Retki':'Linna';
      for(const {id:type} of C.campaignCards){
        const n=reserve42(g,type);
        if(n>0 && eligible43(g,type))reserve.push({type,n});
      }
      reason=reserve.length?`Siirrä joukko reservistä ${row}-riville.`:
        next!=null?`Koulutus kesken. Siirrä valmis joukko ${row}-riville.`:
        `Ei joukkoja. Värvää ja siirrä joukko ${row}-riville tai luovuta.`;
    }
  }
  return {kind,leader,castle:post?.id,count,ready:count>0,last,consequence,reason,reserve,next};
}

function pendingOrder(g,id) {
  const order = g.pending?.find(d=>d.id===id);
  check(g.campaign && order, 'Hyökkäys ei ole enää ajankohtainen.');
  return order;
}
function defend(g,id) {
  const order = pendingOrder(g,id);
  if(g.realm42){
    const plan=defense44(g,order);
    check(plan.ready,plan.reason);
  }
  const {at,attackerId,attacker,owner,hero,name} = order;
  let p = site(...coords(at),g.seed);
  if (hero == null) check(p && g.owners[at] === 'player');
  else {
    const [x,y] = coords(at);
    p = {id:at,x,y,name,danger:p?.danger ?? 0};
  }
  beginDefense(g,p,{id:attackerId,name:attacker,owner,hero});
  g.pending.splice(g.pending.indexOf(order),1);
}

// No synthetic battle, casualties, ward cost or rewards. The confirmation must
// name both the current alert and the location shown to the player.
function surrender44(g,id,at) {
  const d=pendingOrder(g,id);
  check(g.realm42 && typeof at==='string' && at===d.at,'Vahvista luovutettava kohde.');
  const reply=resolveDefense(g,at,{...d,defenderId:'player'},true,'Luovutus');
  g.pending=g.pending.filter(q=>q.id!==id);
  return reply;
}
function finishDefense(g, s) {
  retire(g);
  g.battle = null;
  const lost = s.result === 'Tappio' || (g.campaign && !s.result);
  if(g.strategy46&&s.result==='Tappio')fall51(g,s.leader);
  return resolveDefense(g,s.id,s.defense,lost,s.result || 'Vetäytyminen');
}
function resolveDefense(g,id,d,lost,result) {
  if (d.hero != null) {
    const h = g.leader === d.hero ? g : g.wings.find(h=>h.index===d.hero);
    if (lost && h) {
      if(!g.realm42){
        h.at = station37(g,h.anchor,false,h.at);
        g.pending = g.pending.filter(q=>q.hero!==d.hero);
      }
      h.ap = 0;
    }
    return news(g, `${d.name} · ${result} · ${d.attacker}`);
  }
  const p = site(...coords(id),g.seed);
  if (lost && g.owners[id] === d.defenderId) {
    transfer(g,p,d.owner);
    if (g.campaign) g.pending = g.pending.filter(q=>q.at!==id || q.hero!=null);
    if (g.lost) return news(g, `${p.name} · Viimeinen linna menetetty. Valtakunta kaatui.`);
    return news(g, `${p.name} · ${d.attacker} valtasi alueen. Voit vallata sen takaisin.`);
  }
  return news(g, `${d.name} · ${result} · Alue säilyi hallussasi.`);
}

export function settleEncounter(g,s){
    check(s === g.battle && s.result && !s.summary38?.awarded);
    if (s.defense) return finishDefense(g,s);
    retire(g);

    if (s.result === 'Voitto') {
      check(g.nav37 ? inReach(g,s.id) : s.id === g.at);
      g.battle = null;
      if(s.npc){
        g.invaders=g.invaders.filter(u=>u.id!==s.npc.id);
        return news(g,`${s.npc.name} · Vihollisjoukko lyöty.`);
      }
      const p=site(...coords(s.id),g.seed);
      if (s.sideQuest) {
        check(!g.mines.includes(s.id));
        const kind = p.kind;
        transfer(g,p,'player');
        if (g.claimedMines.includes(s.id)) return news(g, `${p.name} · Vallattu takaisin. Tuotanto jatkuu.`);
        g.claimedMines.push(s.id);
        if(kind==='cave'){
          xp(g,20);add(g,{crystal:1});
          news(g,`${p.name} · Kideluola vallattu.`);
          return reward(g,s.id,'Kideluola vallattu · +1 voimakide / min varastoon');
        }
        news(g, `${p.name} · Louhos vallattu.`);
        g.cargo[kind] += 4;
        xp(g, 20);
        return reward(g,s.id,'Louhos vallattu · +2 ' + (kind === 'ore' ? 'malmia' : 'sirpaletta') + ' / 10 s kuormapihalle');
      }
      transfer(g,p,'player');
      g.anchor = s.id;
      if (s.id === g.home) return news(g, `${p.name} · Kotilinna vallattu takaisin.`);
      if (g.cleared.includes(s.id)) return news(g, `${p.name} · Rajalinna vallattu takaisin.`);
      news(g, `${p.name} · Rajalinna vallattu.`);
      g.cleared.push(s.id);
      mobilize(g);
      g.packs++;
      add(g, { seal: 1, ingots: 4, gold: 20 });
      xp(g, 40);
      if(!g.strategy46)g.ap = Math.min(budget(g), g.ap + 3);
      return reward(g,s.id,'Voitto! +1 pakka, +1 sinetti, +4 harkkoa, +20 kuparia');
    }
    g.battle = null;
    if(g.strategy46&&s.result==='Tappio'){
      fall51(g,s.leader);
      return 'Sankari kaatui. Värvää hänet tai toinen sankari Majatalosta.';
    }
    g.at = station37(g,g.anchor,false,g.at);
    if (!g.campaign) g.ap = Math.max(6, g.ap);
    return 'Palasit leiriin. Korttisi säilyvät.';
}
function tactic(g, k, a, b) {
  const s = g.battle;
  check(s);
  if (k === 'return') {
    check(s.result);
    if(s.summary38?.awarded){
      g.battle=null;
      return s.summary38.message;
    }
    return settleEncounter(g,s);
  }
  check(!s.result);
  if (k === 'retreat') {
    if (s.defense) return finishDefense(g,s);
    retire(g);
    g.battle = null;
    g.at = station37(g,g.anchor,false,g.at);
    if (!g.campaign) g.ap = Math.max(6, g.ap);
    return g.lastLosses?.length?'Vetäydyit. Kaatuneet voi korvata Usvalinnassa.':'Vetäydyit leiriin.';
  }
  const u = C.active(s),
    human = s.command,
    enemy = !human && u.side;
  let name = human ? C.leaders[s.leader].name : C.cards[u.type].name;
  if (k === 'potion') {
    check(human && !s.drank);
    const ally = s.units.filter((v) => !v.side && v.hp > 0 && v.hp < v.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    check(ally, 'Kaikki joukot ovat kunnossa.');
    pay(g, { potion: 1 });
    ally.hp = Math.min(ally.max, ally.hp + 18);
    s.drank = true;
    return 'Haavoittunein joukko joi hoitojuoman.';
  }
  if (k === 'auto') {
    if (human) {
      b = 0;
      a = C.targets(s,b).sort((x, y) => x.hp - y.hp)[0].cell;
    } else a = C.ai(s).to;
  } else check(k === 'act' && !enemy);
  const beforeRound=s.round;
  const choice=k==='auto'?0:b??0;
  const variant=s.field50&&!human&&Number.isInteger(choice)&&C.unitMoves50(s)[choice];
  check(human ? C.cast(s, b, a) : C.act(s, a, choice), 'Valitse korostettu ruutu.');
  if(variant && s.events.some(e=>e.op!=='walk'&&e.op!=='brace'))name+=' · '+variant.name;
  s.serial++;
  const words = {
    walk: 'liikkuu',
    brace: 'suojautuu',
    sunder: 'murto',
    weaken: 'heikennys',
    heal: 'parannus',
    shield: 'kilpi',
    ward: 'suoja',
    charge: 'rynnäkkö',
    hit: 'osuma'
  };
  s.log.unshift(name + ' · ' + s.events.map((e) => (words[e.op] ?? e.op) + (e.n != null ? ' ' + e.n : '')+(e.uphill?` (ylämäki −${e.uphill} %)`:'')).join(', '));
  if(g.strategy46 && s.siege && s.round>beforeRound && !s.result)counter51(g,s);
  s.log.length = Math.min(5, s.log.length);
}
function fightAt(g,id,expected){
  const p=attackTarget40(g,id);
  check(p && (!expected || p.unitId===expected.unitId) && inReach(g,id),'Lähesty näkyvää vihollista ensin.');
  encounter(g,p);
  if(p.unitId){
    g.battle.npc={id:p.unitId,name:p.name};
    g.battle.log.push(`${p.name} · Hyökkäys`);
  }else g.battle.retake=p.id===g.home || (isMine(p)?g.claimedMines:g.cleared).includes(p.id);
}
export function apply(g, { k, a, b }) {
  check(!g.lost);
  if (g.battle) return tactic(g, k, a, b);
  if(g.strategy46)guard51(g,k,a,b);
  requireMarch47(g,k);
  if(g.strategy46&&k==='recallmap'&&a!=null)check(a===g.strategy46.daily47.next,'Päivä vaihtui. Tarkista kotiinkutsu.');
  if (g.pending?.length) {
    check(!['day','campday','endday'].includes(k), 'Hoida odottavat puolustukset ennen uutta päivää.');
    const tied = i => g.pending.some(d=>d.hero === i);
    if (['travel','recallmap','leader','fight','assault'].includes(k)) check(!tied(g.leader),'Puolusta sankaria ensin.');
    if (k === 'standdown') check(!tied(a));
  }
  if(g.realm42){
    const seat=post42(g,g.leader);
    if(['travel','recallmap','fight','assault','rest','bless'].includes(k))
      check(seat?.scout===g.leader,'Vain partion komentaja voi lähteä retkelle.');
    if(k==='expedition'||k==='duty'){
      check(!post42(g,a),'Sankari on jo linnan palveluksessa.');
      if(k==='duty' && b==='gate')return assign42(g,post42(g,g.gate).id,'guard',a);
    }
    if(k==='leader'){
      check(!post42(g,a),'Sankari on jo linnan palveluksessa.');
      return assign42(g,seat.id,'scout',a);
    }
  }
  const m = world(g);
  switch (k) {
    case 'defend': return defend(g,a);
    case 'surrender44': return surrender44(g,a,b);
    case 'standdown':
      check(index(a, C.leaders) && standDown(g, a), 'Vain toisen karttasankarin voi vapauttaa.');
      return C.leaders[a].name + ' on vapaa linnan töihin.';
    case 'hero':
      check(index(a, C.leaders) && switchHero(g, a), 'Sankari ei ole kartalla.');
      return C.leaders[a].name + ' johtaa retkeä.';
    case 'campday':
    case 'endday':
      check(k === 'endday' || g.ap < budget(g));
      g.day++;
      recover(g);
      return `Uusi päivä · ${g.ap} liikepistettä`;
    case 'recallmap':
      if(g.strategy46)g.ap=0;
      g.anchor = g.realm42 ? post42(g,g.leader).id : refuge(g);
      g.at = station37(g,g.anchor,false,g.at);
      break;
    case 'people':
      check((g.realm40 ? ['vale','iron','elf','ember'] : ['vale','elf','iron']).includes(a));
      g.people = a;
      break;
    case 'travel':
      return travel(g, a);
    case 'rest':
      check(g.ap < budget(g));
      pay(g, { food: 1 });
      g.ap = budget(g)+6;
      break;
    case 'day':
      check(g.ap < budget(g));
      pay(g, { gold: 5 });
      g.day++;
      recover(g);
      return 'Yövyit majatalossa. Liike palautui.';
    case 'bless': {
      const [x,y]=coords(g.at);
      const shrine=g.nav37 ? [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].map(([a,b])=>site(a,b,g.seed)).find(p=>p?.kind==='shrine') : m;
      check(shrine?.kind === 'shrine' && !g.shrines.includes(shrine.id) && !g.boon && ['armor', 'focus'].includes(a));
      pay(g, a === 'focus' ? { crystal: 2 } : { ingots: 3 });
      g.shrines.push(shrine.id);
      g.boon = a;
      return 'Siunaus on voimassa seuraavan taistelun.';
    }
    case 'assault': {
      // Resolve before scouting: the route may not reveal its own target.
      const target=g.nav37 && attackTarget40(g,a);
      check(target && target.id===a,'Valitse näkyvä vihollinen.');
      // Stage both actions so even a failed muster cannot spend LP or reveal terrain.
      const next=structuredClone(g);
      if(!inReach(next,a))travel(next,a);
      fightAt(next,a,target);
      Object.assign(g,next);
      break;
    }
    case 'fight':
      if(g.nav37)return fightAt(g,a);
      check((m.kind === 'fort' || (g.campaign && m.kind === 'castle') || isMine(m)) && g.owners[g.at] !== 'player' && !g.mines.includes(g.at));
      encounter(g, m);
      g.battle.retake = m.id === g.home || (isMine(m) ? g.claimedMines : g.cleared).includes(m.id);
      break;
    case 'recruit':return enqueue(g,a,b);
    case 'transfer43': return transfer43(g,a,b);
    case 'formation40': {
      if(g.realm42)return formation43(g,a,b);
      check(Array.isArray(a) && a.length>0 && a.length<=C.armyLimit && new Set(a).size===a.length,
        'Armeijassa on oltava 1–7 eri lajia.');
      for(const i of a)check(index(i,C.cards) && g.ready?.[i]>0 && C.size(g,i)>0,'Valitse koulutettu joukko.');
      for(const i of g.army)if(!a.includes(i))delete g.runes[i];
      g.army=[...a];
      break;
    }
    case 'army':
      if(g.realm42){
        const live=g.army.filter(i=>g.troops42[i]>0);
        return formation43(g,live.includes(a)?live.filter(i=>i!==a):[...live,a],b);
      }
      check(C.setArmy(g, a), 'Armeijassa on oltava 1–7 lajia.');
      break;
    case 'leader':
      check(index(a, C.leaders) && role(g, a) === 'Vapaa', 'Vapauta sankari työstä ensin.');
      if (!switchHero(g,a)) {
        check(C.command(g,a));
        if (g.campaign) g.ap = Math.min(g.ap,budget(g,a));
      }
      break;
    case 'rune':
      if(g.realm42 && b!=null)check(![...g.wings,...g.posts42].some(h=>Object.values(h.runes??{}).includes(b)),'Riimu on jo käytössä.');
      check(index(a, C.cards) && (b === null || g.owned.includes(b)) && C.equip(g, a, b), 'Riimu on jo käytössä tai puuttuu.');
      break;
    case 'open': {
      // Combat owns the pack stream; never hand it the world's seed field.
      const picks = C.openPack(g);
      check(picks);
      return { picks };
    }
    default:
      return idle(g, k, a, b);
  }
}