import {fallen51} from './revival51-state.mjs';
import {deploySiege39} from './siege39.mjs';
import {hero43,campaignCards} from './force35.mjs';
import {atGate} from './roster42.mjs';
import {check,pay,can} from './idle.mjs';

// Each entry is one engine on a physical Hero. Old saves have one ID at most per Hero.
export const price49=Object.freeze({gold:120,ore:24});
export const commander49=(g,i=g.leader)=>g.heroIds42?g.heroIds42[i]:`local:${i}`;
const count51=(g,id)=>Math.min(2,g.strategy46?.catapults?.filter(v=>v===id).length??0);
export const equipped49=(g,i=g.leader)=>!!g.strategy46?.catapults?.includes(commander49(g,i));
export function enginePlan49(g){
  const id=commander49(g), post=g.posts42?.find(t=>t.scout===g.leader);
  const loaded=count51(g,id);
  const reserve=g.strategy46?.reserve51??0;
  const lock=!g.strategy46||g.lost||!id||!hero43(g,g.leader)||!post||g.owners[post.id]!=='player'?'Valitse retkisankari':
    fallen51(g,g.leader)?'Värvää sankari Majatalossa':
    g.battle||g.pending.some(t=>t.at===post.id||t.hero===g.leader)?'Hoida puolustus ensin':
    !atGate(g,g,post.id)?'Palaa oman linnan portille':'';
  const buy=lock||(!can(g,price49)?'Tarvikkeita puuttuu':'');
  const load=lock||(loaded>=2?'Molemmat paikat täynnä':!reserve?'Reservissä ei ole katapultteja':'');
  const unload=lock||(!loaded?'Ei katapultteja mukana':'');
  return {id,castle:post?.id,loaded,reserve,buy,load,unload,owned:loaded>0,reason:loaded?'Katapultti mukana':buy};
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
  const plan=enginePlan49(g), stock=g.strategy46;
  check(a===plan.id&&b===plan.castle,'Retkisankari tai linna vaihtui. Tarkista varustus.');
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

export function equipSiege51(g,b){
  const id=commander49(g,b.leader);
  const n=g.strategy46&&b.siege?.defender===1&&b.siege.walls&&id?count51(g,id):0;
  deploySiege39(b,!!g.strategy46,n);
  if(n)b.siege.engines51={id,initial:n,left:n,checked:b.round};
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
