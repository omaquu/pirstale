import {coords,site} from './land.mjs';
import {buildTime,remaining} from './depot.mjs';
import {check} from './idle.mjs';
import {hero43} from './force35.mjs';
import {budget} from './travel35.mjs';
import {charge42} from './economy42.mjs';

// The starting area always contains a pack. Re-rolling a world may not
// instantly grant another. Keep the original deadline, not a moving penalty.
export function chestDelay44(g,now){
  const terms=g.terms42;
  if(!terms || !g.recruit43)return 0;
  const last=terms.lastMapPack44;
  const until=Math.max(terms.mapPackAfter44??0,last==null?0:last+buildTime('castle',2));
  return Math.max(0,until-now);
}
export function checkChest44(g,id,now){
  const until=g.terms42.mapPackAfter44;
  if(!(until>now) || typeof id!=='string' || !/^-?\d{1,9},-?\d{1,9}$/.test(id))return;
  if(site(...coords(id),g.seed)?.kind==='chest' && !g.treasures.includes(id))
    check(false,'Uuden kartan arkut avautuvat: '+remaining(until-now));
}

// A voluntary restart belongs to this player, not to the season. Stage it
// separately so a rejected order cannot partially overwrite the existing map.
export function surrender44(g,cmd,now,createWorld){
  check(g.campaign && g.recruit43 && g.demoOffset==null && !g.lost && !g.battle,
    'Päätä taistelu ennen uuden kylän perustamista.');
  check(cmd.a===String(g.seed) && cmd.b==='LUOVU','Vahvista luovutus nykyisessä maailmassa.');
  const pair=g.posts42.find(p=>p.scout===g.leader && g.owners[p.id]==='player');
  check(pair && pair.guard!==pair.scout && hero43(g,pair.guard) && hero43(g,pair.scout),
    'Valitse linnaan puolustaja ja retkelle toinen sankari.');
  const prior={stock:{...g.stock},terms42:{...g.terms42}};
  charge42(prior,now,g.posts42.filter(p=>g.owners[p.id]==='player').length);
  let seed=Math.floor(Math.random()*2**32);
  if(seed===(g.seed>>>0))seed=(seed+1)>>>0;
  const next=createWorld(now,seed);
  if(g.heroIds42)next.heroIds42=g.heroIds42.slice();
  next.people=g.people;
  next.gate=next.posts42[0].guard=pair.guard;
  next.leader=next.posts42[0].scout=pair.scout;
  next.ap=budget(next);
  next.terms42=prior.terms42;
  const delay=chestDelay44(g,now);
  if(delay)next.terms42.mapPackAfter44=now+delay;
  next.bag=g.bag.slice();
  for(const key of ['packs','soldierPacks','packSeed'])next[key]=g[key];
  next.rev=g.rev+1;
  next.processed=cmd.id==null?g.processed.slice():[...g.processed,cmd.id];
  next.notice='Uusi kylä perustettu. Kaikki kortit ja pakat säilyivät.';
  for(const key of Object.keys(g))delete g[key];
  Object.assign(g,next);
  return {g,elapsed:0,reply:next.notice,reset42:true};
}
