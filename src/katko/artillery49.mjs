import {barracks46} from './weekly46.mjs';
import {fallen51} from './revival51-state.mjs';
import {turnOrder38} from './combat.mjs';
import {deploySiege39} from './siege39.mjs';
import {hero43,campaignCards} from './force35.mjs';
import {atGate} from './roster42.mjs';
import {check,pay,can} from './idle.mjs';

// Each entry is one engine on a physical Hero. Old saves have one ID at most per Hero.
export const price49=Object.freeze({gold:120,ore:24});
export const commander49=(g,i=g.leader)=>g.heroIds42?g.heroIds42[i]:`local:${i}`;
const count51=(g,id)=>Math.min(2,g.strategy46?.catapults?.filter(v=>v===id).length??0);
export const equipped49=(g,i=g.leader)=>!!g.strategy46?.catapults?.includes(commander49(g,i));
// Keep the scout's original scalar castle argument. A marked guard seat
// prevents an old click from equipping a Hero who has since changed roles.
export function enginePlan49(g,i=g.leader){
  const post=g.posts42?.find(t=>t.scout===g.leader);
  const guard=i!==g.leader, id=commander49(g,i), castle=post?.id;
  const seat=guard?`guard:${castle}`:castle;
  const loaded=id?count51(g,id):0;
  const reserve=g.strategy46?.reserve51??0;
  const lock=!g.strategy46||g.lost||!id||!hero43(g,i)||!post||g.owners[castle]!=='player'||(guard&&post.guard!==i)?'Valitse oman linnan sankari':
    fallen51(g,i)||fallen51(g,g.leader)?'Värvää sankari Majatalossa':
    g.battle||g.pending.some(t=>t.at===castle||t.hero===i)?'Hoida puolustus ensin':
    !guard&&!atGate(g,g,castle)?'Palaa oman linnan portille':'';
  // One purchase gate for both seats and the old direct equip command.
  // Previously purchased engines may still be loaded and returned.
  const barracks=barracks46(g);
  const requires=barracks?.level>=1?'':barracks?.end?'Kasarmi T1 rakenteilla':'Rakenna Kasarmi T1';
  const buy=lock||requires||(!can(g,price49)?'Tarvikkeita puuttuu':'');
  const load=lock||(loaded>=2?'Molemmat paikat täynnä':!reserve?'Reservissä ei ole katapultteja':'');
  const unload=lock||(!loaded?'Ei katapultteja mukana':'');
  return {id,castle,seat,loaded,reserve,buy,load,unload,owned:loaded>0,reason:loaded?'Katapultti mukana':buy};
}
export function hire49(g,id,castle){
  const plan=enginePlan49(g);
  check(id===plan.id&&castle===plan.castle,'Retkisankari vaihtui. Tarkista varustus.');
  check(!plan.reason,plan.reason);
  pay(g,price49);
  (g.strategy46.catapults??=[]).push(id);
  return 'Katapultti mukana · Murtokohta avautuu piirityksen alussa.';
}
export function orderEngine51(g,k,a,b){
  const guard=typeof b==='string'&&b.startsWith('guard:');
  const i=guard?g.posts42?.find(t=>t.scout===g.leader)?.guard:g.leader;
  const plan=enginePlan49(g,i), stock=g.strategy46;
  check(a===plan.id&&b===plan.seat,'Sankari tai linna vaihtui. Tarkista varustus.');
  if(k==='buy51'){
    check(!plan.buy,plan.buy);
    pay(g,price49);
    stock.reserve51=plan.reserve+1;
    return `Katapultti ostettu reserviin · Reservissä ${stock.reserve51}`;
  }
  if(k==='load51'){
    check(!plan.load,plan.load);
    (stock.catapults??=[]).push(a);
    stock.reserve51=plan.reserve-1;
    return `Katapultti kuormattu · Mukana ${plan.loaded+1}/2`;
  }
  check(k==='unload51','Tuntematon katapulttikäsky.');
  check(!plan.unload,plan.unload);
  stock.catapults.splice(stock.catapults.indexOf(a),1);
  stock.reserve51=plan.reserve+1;
  return `Katapultti purettu reserviin · Mukana ${plan.loaded-1}/2`;
}

// Guard fire is a single opening volley, not an extra unit or a breach.
// Keep deployment counts and array order intact for initiative and casualties.
export const guardShot59=12;
export function equipSiege51(g,b){
  const id=commander49(g,b.leader), siege=b.siege;
  const guard=siege?.defender===0 && g.posts42?.some(p=>p.id===b.id && p.guard===b.leader);
  const attack=siege?.defender===1 && siege.walls;
  const n=g.strategy46&&id&&(guard||attack)?count51(g,id):0;
  deploySiege39(b,!!g.strategy46,attack?n:0);
  if(!n)return;
  const engines=siege.engines51={id,initial:n,left:n,checked:b.round};
  if(!guard)return;
  const target=b.units.reduce((best,u)=>u.side===1 && u.hp>0 && (!best||u.hp>best.hp)?u:best,null);
  if(!target)return;
  const absorb=Math.min(target.shield,n*guardShot59);
  const damage=Math.min(target.hp,n*guardShot59-absorb);
  target.shield-=absorb;
  target.hp-=damage;
  engines.volley59={cell:target.cell,damage,absorb};
  b.log.unshift(`Katapulttien avausisku · ${campaignCards[target.type].name} −${damage} HP`+(absorb?` · kilpi −${absorb}`:''));
  if(!target.hp){
    if(!b.units.some(u=>u.side===1&&u.hp>0))b.result='Voitto';
    else if(b.units[b.turn]===target)b.turn=turnOrder38({...b,command:false},1)[0];
  }
}

export function gunner51(b){
  return b.units.find(u=>u.side===1 && u.hp>0 && campaignCards[u.type]?.range>1 && campaignCards[u.type].target!=='ally');
}

// The round number already points at the next turn. Do not repair the breach
// or change either army's opening shields when a machine is lost.
export function counter51(g,b){
  const engines=b.siege?.engines51;
  if(!engines?.left||b!==g.battle||b.result||b.siege.defender!==1||b.round<=engines.checked)return;
  const index=g.strategy46?.catapults?.indexOf(engines.id)??-1;
  if(index<0||commander49(g,b.leader)!==engines.id)return;
  engines.checked=b.round;
  if(b.round%2===0)return;
  const shooter=gunner51(b);
  if(!shooter)return;
  g.strategy46.catapults.splice(index,1);
  engines.left--;
  b.log.unshift(`${campaignCards[shooter.type].name} tuhosi katapultin · Jäljellä ${engines.left}/${engines.initial}`);
  b.log.length=Math.min(5,b.log.length);
}
