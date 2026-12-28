import { validateFlag51 } from '../../src/katko/flag51.mjs';
import { revivalLocks51 } from '../../src/katko/revival51.mjs';
import { raidLocks46 } from '../unitRaid43.mjs';
import { normalizeProfile } from '../workshop-core.mjs';
import { cardStats, readDraft, maxUsesForTier, weapons } from '../../src/cards/equipment.mjs';
import { fixedHero } from '../../src/cards/usvavala.mjs';
import { normalizeHideout } from '../../src/player/hideout.mjs';
import { leaders } from '../../src/katko/pirstale.mjs';
import { create43, enable46, dispatch42, register42, nextSeason43 } from '../../src/katko/realm42.mjs';
import { commanderKit43 } from '../../src/katko/catalog42.mjs';
import { seats42, release42 } from '../../src/katko/roster42.mjs';
import { inventory42, addCopies42 } from './drops.mjs';
import { wallet, saveWallet } from './packs.mjs';

register42();
function check(ok,message) {
  if (!ok) throw Object.assign(new Error(message), {status:409});
}

// Hero ID = physical card, not the name of the illustration or the local skill kit.
export function available42(profile,table,owner,pending,unavailable=[]) {
  // Explain reservations to the owner without ever inserting an unavailable
  // instance into the authoritative command roster or publishing another player.
  const reserved = new Map(pending.map(id=>[id,'Kaksintaistelu']));
  reserved.set(profile.pendingUpgrade?.targetId,'Korttipaja · päivitys');
  for(const id of profile.hideout.patrol?.heroIds ?? []) reserved.set(id,'Partio käynnissä');
  const slots = table?.round?.phase==='REWARD' ? [] : table?.round?.slots ?? [];
  for (const [entries,reason] of [[slots,'Bossiraidissa'],[table?.waitlist ?? [],'Raidijonossa']]) {
    for (const row of entries) if (row.profile===owner) reserved.set(row.draft?.hero?.id,reason);
  }
  for (const member of table?.dungeon?.members ?? []) {
    if (member.profileId===owner) reserved.set(member.heroId,'Luolastossa');
  }
  function explain(hero,reason) {
    if(hero && fixedHero(hero.name)) unavailable.push({name:hero.name,tier:hero.tier,reason});
  }
  for(const row of profile.binder?.heroes ?? []) explain(row.hero,'Keräilykansiossa');
  const rows = new Map();
  for (const {hero,draft:raw,condition} of profile.heroes) {
    if (!fixedHero(hero.name) || typeof hero.id!=='string' || !hero.id) continue;
    const draft = readDraft(raw,hero);
    const reason=reserved.get(hero.id) || (condition.repairingRounds>0?'Korjattavana':
      condition.fallen || condition.spent>=maxUsesForTier(hero.tier)?'Korjaa Taistelussa':
      !draft?'Tarkista varusteet':'');
    if(reason){explain(hero,reason);continue}
    const kit = commanderKit43(hero.name);
    check(kit && !rows.has(hero.id),'Tarkista hahmokortin tunniste.');
    const gear = weapons.find(w => w.id===draft.weapon)?.label ?? 'Aseeton';
    rows.set(hero.id,{...kit,instance:hero.id,kit:kit.id,name:hero.name,draft,condition,
      weapon:draft.weapon,gear,stats:cardStats(draft,table?.rules?.catalog)});
  }
  return rows;
}

const current = (db,owner) => db.prepare('SELECT * FROM katko42_seasons WHERE owner=? ORDER BY season DESC LIMIT 1').get(owner);
const duties = g => [...(g.strategy46?revivalLocks51(g):[]),...g.posts42.flatMap(p=>[p.guard,p.scout]),g.mine,g.trip?.id,g.battle?.leader].filter(i=>i!=null);

// Reserve an actual Workshop card, not an engine index or a demo kit. This is
// not yet a post: a pre-lock save may have lost its spare and must still load.
function siegeGuard(g,ids,cmd) {
  const siege=g.battle?.siege;
  if (siege?.defender!==1 || g.battle.result) return null;
  const busy=new Set(duties(g));
  const free=ids.filter((id,i)=>id && !busy.has(i));
  if (!free.includes(siege.guardId43)) siege.guardId43=free[0] ?? null;
  check(siege.guardId43 || cmd.k==='sync','Vapauta uudelle linnalle puolustaja.');
  return siege.guardId43;
}

function pendingDuels(db,owner,now) {
  const rows=db.prepare("SELECT details FROM duel_matches WHERE sender=? AND status='pending' AND expires>?").all(owner,now);
  return rows.flatMap(row=>JSON.parse(row.details).sides[0].cards.map(c=>c.draft.hero.id));
}

function migrate(now,g,raw) {
  const old = normalizeHideout(raw,now);
  check(!raw?.patrol && !raw?.worldMining,'Lunasta vanha partio ja lopeta AFK-louhinta ennen siirtoa.');
  // Legacy balances remain archived, not spendable in a fresh campaign.
  // Record the old campfire without bypassing the first timed castle upgrade.
  g.legacyCampfire43 = old.buildings.campfire;
}

function command(op,a,ids) {
  if (op==='sync' || op==='enlist') return {k:'sync'};
  if (op==='assign') {
    check(['guard','scout'].includes(a.role) && ids.includes(a.heroId) && a.heroId,'Tarkista linnan tehtävä.');
    return {k:a.role+'42',a:a.castle,b:ids.indexOf(a.heroId),rev:a.rev};
  }
  check(typeof a.k==='string' && !['sync','list','take','cancel','guard42','scout42','buyPack42','leader'].includes(a.k) && !(a.k==='duty' && a.b==='gate'),'Toiminto ei kuulu tälle reitille.');
  if (a.k==='duty' || a.k==='expedition') {
    const index=ids.indexOf(a.heroId);
    check(!Object.hasOwn(a,'a') && typeof a.heroId==='string' && index>=0,'Sankarikortti ei ole käytettävissä.');
    check(a.k==='duty' ? a.b==='mine' : Number.isSafeInteger(a.b),'Tarkista tehtävä.');
    return {k:a.k,a:index,b:a.b,rev:a.rev};
  }
  if (a.k==='open42') check(['Beast','Soldier'].includes(a.a),'Tarkista pakka.');
  const scalar = v => v==null || Number.isSafeInteger(v) || (typeof v==='string' && v.length<=128);
  if(a.k==='transfer43')check(typeof a.b==='string' && scalar(a.b) && Array.isArray(a.a) && (a.a.length===4 || (a.a.length===5 && a.a[4]>0)) && a.a.every(Number.isSafeInteger),'Virheellinen joukkosiirto.');
  else check(scalar(a.b) && (scalar(a.a) || (a.k==='formation40' && Array.isArray(a.a) && a.a.length<=7 && a.a.every(Number.isSafeInteger))),'Virheellinen komento.');
  return {k:a.k,a:a.a,b:a.b,rev:a.rev};
}

// This section is deliberately synchronous: the current engine reads an imported
// catalogue. Never yield, call another account, or persist the temporary view.
function withLeaders(rows,run) {
  const saved = leaders.slice();
  try {
    leaders.length=0;
    for (const row of rows) leaders.push(row ?? {id:'vacant'});
    return run();
  } finally {
    leaders.length=0;
    for (const row of saved) leaders.push(row);
  }
}

export function season42(db,now,epoch) {
  check(Number.isSafeInteger(epoch) && Number.isSafeInteger(now) && now>=epoch,'Kausi ei ole alkanut.');
  return db.prepare('SELECT number FROM katko43_season WHERE singleton=1').get().number;
}

export function campaign42(db,owner,now,epoch,op,args,strategy=false) {
  const season = season42(db,now,epoch), ends = null;
  const row = current(db,owner);
  check(!row || (row.version===1 && row.season<=season),'Tarkista tallenneversio ja kausikello.');
  const starting = row?.season!==season;
  if (op!=='sync') check(args.season===season && (!starting || op==='enlist'),'Päivitä kauden tilanne.');
  if (op==='enlist') check(starting,'Linna on jo perustettu. Vaihda sankaria linnassa.');
  const raw = JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(owner)?.data ?? '{}');
  const table = JSON.parse(db.prepare("SELECT data FROM table_state WHERE id='main'").get()?.data ?? 'null');
  const unavailable59=[];
  const heroes = available42(normalizeProfile(raw),table,owner,pendingDuels(db,owner,now),unavailable59);
  const bag = inventory42(db,owner);
  const previous = row && JSON.parse(row.game);
  if (previous) {
    check(previous.realm42 && previous.version===24 && previous.terms42?.number===row.season && previous.demoOffset==null,'Tuntematon kampanja.');
    check(now>=previous.last,'Palvelinkello kulkee jäljessä.');
  }
  if (starting && op==='sync') {
    const needHeroes = Math.max(0,2-heroes.size);
    return {version:'43',g:null,season,ends,bag,needHeroes,leaders:[...heroes.values()],unavailable59,seats:[],strategyMode51:!!strategy,
      ...(needHeroes ? {shop:'shop',reply:'Tarvitset kaksi vapaata sankaria. Hanki Hero-kortteja kaupasta.'} : {})};
  }
  check(heroes.size>=2,'Tarvitset kaksi vapaata sankaria.');
  if (starting) check(args.guardId!==args.scoutId && heroes.has(args.guardId) && heroes.has(args.scoutId),
    'Valitse kaksi eri vapaata sankaria omalta tililtä.');
  // The actual realm factory starts with guard 0 and scout 1. Bind the physical
  // IDs before creating it so movement and abilities use the chosen equipment.
  const ids = starting ? [args.guardId,args.scoutId] : previous.heroIds42.slice();
  if (!starting) for (const i of duties(previous)) check(heroes.has(ids[i]),'Tehtävään sidottu kortti ei ole käytettävissä.');
  const packs = wallet(db,owner);
  // Retain every in-use index. Recycle only unbound holes after a sale.
  const missing = [...heroes.keys()].filter(id => !ids.includes(id));
  for (let i=0;i<ids.length;i++) if (!heroes.has(ids[i])) ids[i] = missing.shift() ?? null;
  ids.push(...missing);
  const roster = ids.map(id=>heroes.get(id) ?? null);
  const cmd = command(op,args,ids);
  let out;
  try {
    out = withLeaders(roster,() => {
      const g = previous ?? create43(now);
      if (!previous) {
        migrate(now,g,raw.hideout);
        g.terms42.number=season;
        g.terms42.ends=ends;
        g.bag=g.bag.map((n,i)=>n+bag[i]);
      } else g.bag=bag.slice();
      g.packs=packs.Beast+(previous ? 0 : g.packs);
      g.soldierPacks=packs.Soldier+(previous ? 0 : g.soldierPacks);
      g.heroIds42=ids;
      if(previous && row.season!==season)nextSeason43(g,now,season);
      if(strategy && !g.strategy46) enable46(g,now,starting);
      if(starting && g.strategy46 && args.flag51!=null){
        check(validateFlag51(args.flag51),'Tarkista lippu.');
        const {color,symbol}=args.flag51;
        g.strategy46.flag51={color,symbol};
      }
      if(g.strategy46)g.raidLocks46=raidLocks46(table,owner);
      const existing = new Set(g.posts42.map(p=>p.id));
      const result = dispatch42(g,cmd,now);
      if(g.strategy46&&result.reset42)g.raidLocks46=raidLocks46(table,owner);
      for (const p of g.posts42) {
        if (!existing.has(p.id) && p.scout!=null && !roster[p.scout]) {
          check(release42(g,p.scout),'Retkipaikan vapautus epäonnistui.');
        }
      }
      return result;
    });
  } catch (e) { throw Object.assign(e,{status:e.status ?? 409}); }
  const g = out.g;
  const spare=siegeGuard(g,ids,cmd);
  check(g.terms42.ends===ends && g.terms42.number===season,'Kausikello ei täsmää.');
  check(duties(g).every(i=>roster[i]),'Vapauta linnalle oikea hahmokortti.');
  const seats = seats42(g).map(p=>({...p,guard:ids[p.guard],scout:ids[p.scout] ?? null}));
  const assigned = seats.flatMap(p=>[p.guard,p.scout]).filter(Boolean);
  check(new Set(assigned).size===assigned.length,'Sankari on jo toisessa tehtävässä.');
  for (const [i,n] of g.bag.entries()) {
    check(n>=bag[i],'Kokoelmaa ei voi kuluttaa.');
    if (n>bag[i]) addCopies42(db,owner,i,n-bag[i]);
  }
  if (starting) check(seats[0]?.guard===args.guardId && seats[0]?.scout===args.scoutId,'Tarkista sankaripaikat.');
  saveWallet(db,owner,g);
  db.prepare('DELETE FROM katko43_locks WHERE owner=?').run(owner);
  const lock=db.prepare('INSERT INTO katko43_locks VALUES(?,?,?)');
  for(const i of new Set(duties(g))) lock.run(owner,ids[i],Number.MAX_SAFE_INTEGER);
  if (spare) lock.run(owner,spare,Number.MAX_SAFE_INTEGER);
  db.prepare(`INSERT INTO katko42_seasons VALUES(?,?,1,?)
    ON CONFLICT(owner,season) DO UPDATE SET game=excluded.game`).run(owner,season,JSON.stringify({...g,raidLocks46:undefined}));
  return structuredClone({...out,version:'43',surrender44:true,season,ends,seats,leaders:roster,unavailable59,needHeroes:0});
}
