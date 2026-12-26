import {restartRoster42} from './roster42.mjs';
import {claim40,register40} from './chronicle40.mjs';
import {station37} from './nav37.mjs';
import {initSight, scout, reveal} from './vision.mjs';
import {bond, deal, playPower} from './powers.mjs';
import {closeField38} from './outcome38.mjs';
import {fresh, settle, apply, beginDefense,settleEncounter} from './game.mjs';
import {initRoster} from './recruit.mjs';
import {check} from './idle.mjs';
import {beginAiDay, advanceAi, initRivals, prepareCampaignRivals} from './rival35.mjs';
import {coords,sector,startSites,MAP37,MAP39} from './land.mjs';
import {prefer} from './plant.mjs';
import {budget} from './travel35.mjs';

// The demo retains its original geography and economy. Conversion is idempotent.
export function enableCampaign(g) {
  if (g.campaign) return g;
  g.campaign = true;
  g.home ??= '0,0';
  g.pending = [];
  g.lost = false;
  initRoster(g);
  initRivals(g);
  for (const [i,n] of [5,4,2].entries()) {
    g.bag[24+i] = Math.max(n,g.bag[24+i] ?? 0);
    g.ready[24+i] = 0;
  }
  g.ap = budget(g);
  prepareCampaignRivals(g);
  return g;
}

export function campaign(now, seed = Math.random() * 2 ** 32) {
  const g = fresh(now,seed);
  g.seed = 4294967296 + (seed >>> 0);
  const starts = startSites(g.seed);
  g.home = g.at = g.anchor = starts[0].id;
  g.seen = [sector(...coords(g.home))];
  g.plots.castle = prefer.castle;
  g.level.castle = 1;
  // Rebuild the frontier only after switching to the marked map.
  delete g.owners;
  initRivals(g,starts);
  return enableCampaign(g);
}

// New-world factory wrapper only: loading a 0.36 save must never regenerate it.
export function embark40(g){
  embark39(g);
  if(g.realm39 && !g.realm40 && g.rev===0){g.realm40=true;g.chronicle={next:0,done:{}};}
  return g;
}
export function embark39(g){return embark37(g,true)}
export function embark37(g,fortified=false) {
  if (g.nav37 || g.rev || g.battle || g.day !== 1 || g.cleared.length || g.treasures.length) return g;
  enableCampaign(g);
  g.nav37 = true;
  if(fortified){g.walls=0;g.realm39=true;g.rates.crystal=0;g.caveMillis={};}
  g.seed += fortified?MAP39:MAP37;
  const starts = startSites(g.seed);
  g.home = g.at = g.anchor = starts[0].id;
  g.seen = [sector(...coords(g.at))];
  g.at = station37({...g,invaders:[]},g.home);
  delete g.chart;
  delete g.owners;
  initRivals(g,starts);
  prepareCampaignRivals(g);
  initSight(g);
  // Scout reports in the demo reveal landmarks, never roaming units.
  if(fortified && g.demoOffset!=null)for(const p of starts)if(['fort','cave'].includes(p.kind))reveal(g,p.x,p.y,1.3);
  return g;
}

function restart(g,now) {
  check(g.campaign && g.lost && !g.battle);
  let seed = (Math.random() * 2 ** 32) >>> 0;
  if (seed === (g.seed >>> 0)) seed = (seed+1) >>> 0;
  const next = g.realm40 ? embark40(campaign(now,seed)) : embark37(campaign(now,seed),!!g.realm39);
  next.rev = g.rev;
  next.processed = g.processed;
  if (g.demoOffset != null) next.demoOffset = g.demoOffset;
  if(g.realm42)restartRoster42(g,next);
  else for (const [i,n] of g.bag.entries()) next.bag[i] = Math.max(next.bag[i] ?? 0,n);
  next.packs = 0; // No repeatable starter pack. Extra cards still require training.
  for (const key of Object.keys(g)) delete g[key];
  Object.assign(g,next);
  initSight(g);
  return 'Uusi valtakunta · korttikokoelma säilyi.';
}

export function processTurn(g, cmd, now, exchange) {
  check(g.version === 24, 'Tallenne on eri versiosta.');
  const {k, id} = cmd;
  if (k !== 'sync') {
    check(cmd.rev === g.rev, 'Tilanne muuttui. Päivitä näkymä.');
    if (id != null) {
      check(typeof id === 'string' && id.length > 0 && id.length <= 128);
      check(!g.processed?.includes(id), 'Komento on jo käsitelty.');
    }
  }
  const elapsed = Math.max(0, now - g.last);
  settle(g, now);
  initSight(g);
  const formation=g.army.join(','), from = g.at, day = g.day, defending = g.battle?.defense;
  let reply;
  if (k !== 'sync') {
    check(!g.lost || k === 'restart', 'Viimeinen linna menetetty. Aloita uusi kampanja.');
    if (k === 'restart') reply = restart(g,now);
    else if (k==='claim40') reply=claim40(g,cmd.a);
    else if (['list', 'take', 'cancel'].includes(k)) {
      check(exchange && !g.battle);
      reply = exchange(g, cmd);
    } else if (k === 'oath') bond(g,cmd.a);
    else if (k === 'power') reply = playPower(g.battle,cmd.a);
    else {
      reply = apply(g,cmd);
      if (k === 'fight' || k === 'assault' || k === 'defend') deal(g);
      if (k === 'travel' && !g.nav37) scout(g,from);
      else if (k !== 'travel' && (g.at !== from || (g.nav37 && k === 'return'))) initSight(g);
      if (g.day > day) beginAiDay(g);
      if (g.day > day || (!g.campaign && defending && !g.battle)) {
        advanceAi(g,beginDefense);
        if (g.battle) deal(g);
      }
    }
    if(k==='act'||k==='auto'||k==='power') closeField38(g,settleEncounter);
    // Legacy clients use the monotonically increasing revision as their command id.
    if (id != null) g.processed.push(id);
    g.rev++;
  }
  register40(g,k,from,formation);
  return {g, reply, elapsed};
}
export {fresh};