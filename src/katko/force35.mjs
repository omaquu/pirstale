import {leaders} from './pirstale.mjs';
import {rng} from './rules.mjs';

import base from './beasts.json' with {type:'json'};
import soldiers from './soldier35.json' with {type:'json'};

// Keep the legacy pack pool and its seeded draw order independent of the campaign.
export const beasts = base.map((c,id)=>({...c,id,kind:'Beast'}));
export const campaignCards = [...beasts,...soldiers];
// Stack stats only: never mutate the account print, commander or enemy card.
export const rankedStat46=(value,rank=1)=>rank>1?Math.round(value*(1+(rank-1)/4)):value;
// Legacy rules.start consumers enumerate exactly two beast series. Register the
// expansion once for the 0.35 client or when a campaign save enters the engine.
export let cards = beasts;
export function enableSoldiers(){ cards = campaignCards; }
if (typeof document !== 'undefined') enableSoldiers();

// Account indices never shift when a physical print is sold. A placeholder is
// not a commander, and a valid design alone does not prove ownership.
export function hero43(g,i){
  const h=Number.isInteger(i) && i>=0 && leaders[i];
  if(!h?.stats || h.id==='vacant')return;
  if(g?.heroIds42 && (!h.instance || g.heroIds42[i]!==h.instance))return;
  return h;
}

// A support order costs the whole commander turn. Two dressings per battle;
// a weakening order never stacks and wears off after the target attacks.
function orders(name,heal,shield,curse,sunder,weak){
  return [
    {name,color:'#80eaba',target:'ally',uses:2,ops:[['heal',heal],['shield',shield]],
      text:`Hoito ${heal} ja kilpi ${shield} haavoittuneelle. Kahdesti taistelussa.`},
    {name:curse,color:'#d591ff',target:'enemy',ops:[['sunder',sunder],['weaken',weak]],
      text:`Murra ${sunder} kilpeä ja heikennä seuraavaa iskua ${weak}.`}
  ];
}
const support={
  rauta:orders('Linnan turva',5,7,'Kilven kolahdus',6,5),
  sara:orders('Rajavartijan side',8,3,'Sokaiseva nuoli',3,8),
  sumu:orders('Usvahoito',11,2,'Varjokirous',8,4)
};
export function commanderMoves(i){
  const leader=hero43(null,i);
  return leader ? [...leader.moves,...(leader.support?orders(...leader.support):support[leader.id]??[])] : [];
}

// The printed stats already include weapon, affinity/synergy and equipment.
// Never parse the synergy label or recompute those bonuses. Vitality already
// includes shield: only its non-shield part contributes to a dressing.
export function muster(g,b){
  const leader=hero43(g,g.leader);
  if(!g.campaign || !leader)return;
  b.campaign=true;
  b.hero={...leader.stats};
  b.combatSeed=(g.seed ^ Math.imul(g.day,7919) ^ Math.imul(g.area,65537) ^ (g.rev??0))>>>0;
  b.units.find(u=>!u.side).shield+=b.hero.startShield??0;
}
export function chance(b,pct){
  if(!(pct>0))return false;
  const draw=rng(b.combatSeed)();
  b.combatSeed=draw*2**32;
  return draw*100<pct;
}
const weakness={gold:'Varjo',lightning:'Vesi',shadow:'Kulta',fire:'Jää',ice:'Tuli',water:'Tuli'};
export function order(b,move,target){
  const h=b.hero??hero43(null,b.leader)?.stats;
  if(!h)throw Error('Komentajakortti puuttuu.');
  if(move.target==='ally'){
    const healing=(b.hero?Math.min(10,h.heal+Math.floor((h.vitality-h.shield)/40)):0);
    const protection=b.hero?Math.min(5,Math.floor(h.shield/4)):0;
    return {...move,ops:move.ops.map(([op,n])=>[op,n+(op==='heal'?healing:protection)])};
  }
  if(!move.ops.some(([op])=>op==='hit'))return move;
  const atk=h.attack+(b.bonus??0);
  if(!b.hero)return {...move,atk:atk+(b.spark??0)};
  // One roll per order, never per splash victim. Only the first impact gets
  // spark, element advantage and crit. A follow-up is one half-strength hit.
  if(chance(b,h.missChance))return {...move,miss:true};
  const critical=h.guaranteedCritical || chance(b,h.critical);
  const double=!h.unarmed && chance(b,h.doubleAttack);
  const element=!h.unarmed && weakness[h.element]===campaignCards[target.type].element ? 2 : 0;
  return {...move,atk,critical,first:(b.spark??0)+element,
    ops:double?[...move.ops,['hit',0.5]]:move.ops};
}