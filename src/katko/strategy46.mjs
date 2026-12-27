import {frontier51} from './frontier51.mjs';
import {validateFlag51} from './flag51.mjs';
import {recruitHero51} from './revival51.mjs';
import {hire49,orderEngine51} from './artillery49.mjs';
import {settleDay47} from './daily47.mjs';
import {check} from './idle.mjs';
import {SPEAR43} from './recruit43.mjs';
import {startStock46} from './economy46.mjs';
import {initWeekly46,order46} from './weekly46.mjs';
import {upgradeStar46} from './stars46.mjs';

export const commands46 = new Set(['flag51','revive51','buy51','load51','unload51','catapult49','star46','line46','build46','hire46','promote46']);
// Called by the host, never from a browser-supplied mode switch. Existing worlds
// retain their balances, units and quest cursors. A season only inherits mastery.
export function enable46(g,now,fresh=false,prior=null){
 if(g.strategy46)return g;
 check(g.realm42 && g.demoOffset==null && Number.isSafeInteger(now));
 g.strategy46={v:1,started:now,foundedAt51:prior?.foundedAt51??prior?.started??now,stars:{...prior?.stars},people:g.people,newBook:fresh};
 if(fresh){frontier51(g);startStock46(g)}
 if(prior?.flag51)g.strategy46.flag51={...prior.flag51};
 g.bag[SPEAR43]=Math.max(1,g.bag[SPEAR43]??0);
 initWeekly46(g,now);
 settleDay47(g,g.last);
 return g;
}
export function restore46(g,prior,now,season){
 if(!prior)return;
 enable46(g,season?now:prior.started,true,prior);
 if(!season){
  g.strategy46.people=g.people=prior.people;
  g.strategy46.founded=prior.founded;
  if(prior.daily47)g.strategy46.daily47=structuredClone(prior.daily47);
  settleDay47(g,now);
 }
}
export function execute46(g,k,a,b){
 check(g.strategy46 && !g.battle && !g.lost,'Päätä taistelu ennen värväystä.');
 if(k==='flag51'){
  check(validateFlag51({color:a,symbol:b}),'Valitse lipulle väri ja tunnus.');
  g.strategy46.flag51={color:a,symbol:b};return 'Uusi lippu nostettiin salkoon.';
 }
 if(k==='revive51')return recruitHero51(g,a,b);
 if(['buy51','load51','unload51'].includes(k))return orderEngine51(g,k,a,b);
 if(k==='catapult49')return hire49(g,a,b);
 if(k==='star46')return upgradeStar46(g,a,b);
 const reply=order46(g,k,a,b);
 if(k==='build46')g.strategy46.founded=true;
 return reply;
}