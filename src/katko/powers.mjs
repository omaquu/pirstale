// Three single-use tactics. No random draw: spend one as the opening oath or save all three.
export const tactics=[
 {name:'Graniittivala',art:10,oath:'Kaikille 3 kilpeä',play:'Kaikille 6 kilpeä',start:[['guard',3]],cast:[['guard',6]]},
 {name:'Pihkan kutsu',art:3,oath:'Eturiviin 9 kilpeä',play:'Paranna joukkoja 7 HP',start:[['front',9]],cast:[['heal',7]]},
 {name:'Hiillos',art:11,oath:'Komentajan iskuihin +3',play:'Seuraavaan iskuun +10',start:[['aura',3]],cast:[['spark',10]]}
];
export function bond(g,id){
 if(g.battle||!(id===null||Number.isInteger(id)&&tactics[id]))throw Error('Virheellinen vala');
 g.oath=id;
}
function execute(b,ops){
 const queue=ops.slice(),events=[];
 while(queue.length){
  const [op,n]=queue.shift();
  if(op==='aura'){b.bonus=(b.bonus||0)+n;continue}
  if(op==='spark'){b.spark=n;continue}
  const allies=b.units.filter(u=>!u.side&&u.hp>0);
  for(const u of op==='front'?allies.sort((x,y)=>y.cell%11-x.cell%11).slice(0,1):allies){
   if(op==='heal'){const delta=Math.min(u.max-u.hp,n);if(delta>0){u.hp+=delta;events.push({op:'heal',cell:u.cell,n:delta})}}   else {u.shield+=n;events.push({op:'shield',cell:u.cell,n})}
  }
 }
 return events;
}
export function deal(g){
 const b=g.battle;b.hand=tactics.map((_,i)=>i);b.exhaust=[];b.oath=g.oath??null;
 if(b.oath!==null){b.hand.splice(b.oath,1);b.exhaust.push(b.oath);execute(b,tactics[b.oath].start);b.log.unshift('Vala · '+tactics[b.oath].name)}
}
export function playPower(b,id){
 if(!b?.command||b.result||!b.hand?.includes(id)||b.played===b.round)throw Error('Yksi voima komentajan vuorolla.');
 const card=tactics[id];
 if(card.cast.some(([op])=>op==='heal')&&!b.units.some(u=>!u.side&&u.hp>0&&u.hp<u.max))throw Error('Ei haavoittuneita joukkoja.');
 b.hand.splice(b.hand.indexOf(id),1);b.exhaust.push(id);b.played=b.round;b.events=execute(b,card.cast);b.serial++;
 b.log.unshift(card.name+' · '+card.play);b.log.length=Math.min(5,b.log.length);return card.play;
}
