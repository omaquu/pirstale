import {campaignCards as cards} from './force35.mjs';
import {can,check,pay} from './idle.mjs';
import {lvl} from './plant.mjs';
import {stars46} from './stars46.mjs';
import {atGate} from './roster42.mjs';
import {activePost46,changeRank46,rank46,reserveBands46} from './rank46.mjs';
export {rank46};

const DAY=86400000, WEEK=7*DAY;
const choices={
  ember:[[24,27],[0,12],[25,13,28],[26,16],[17,14,4],[8,11],[5,22]],
  vale:[[24,27],[6,7],[13,25,18],[16,26,3],[20,14],[19,8,21],[23,22]],
  iron:[[24,27],[2,14],[28,25,13],[26,29],[10,4,17],[9,21],[22,5]],
  elf:[[24,27],[15,12],[1,18,25],[3,16,29],[7,20],[21,19],[23,11]]
};
// Species share the wing's quota and base tariff. Neither changes on selection.
// key, name, town, batch, construction ms, copper, ore, crystals, hire copper, food
const wings=[
  ['barracks','Kasarmi',1,8,20000,20,5,0,6,2],
  ['den','Petopesä',1,6,60000,30,8,0,8,3],
  ['range','Ampumarata',2,5,3600000,70,20,1,12,4],
  ['chapel','Parantola',2,4,3*3600000,90,25,2,16,5],
  ['hall','Sotahalli',3,3,12*3600000,140,40,4,24,7],
  ['tower','Vartiotorni',4,2,DAY,210,60,6,36,9],
  ['sanctum','Pyhäkkö',5,1,2*DAY,300,90,8,60,12]
].map(([key,name,town,weekly,ms,gold,ore,crystal,coin,food])=>({key,name,town,weekly,ms,gold,ore,crystal,coin,food}));
const barracksIndex=wings.findIndex(wing=>wing.key==='barracks');
// The host settles elapsed construction before dispatching an equipment order.
export const barracks46=g=>g.strategy46?.wings?.[barracksIndex];
const weekAt=(s,t)=>1+Math.floor(Math.max(0,t-s.started)/WEEK);
const nation=s=>Object.hasOwn(choices,s.people)?choices[s.people]:choices.vale;
const unitPrice=(wing,rank)=>({gold:wing.coin*rank,food:wing.food*rank});
const total=(price,n)=>({gold:price.gold*n,food:price.food*n});
const blocked=g=>g.battle?'Päätä taistelu ensin.':g.lost?'Aloita uusi valtakunta.':'';

export function initWeekly46(g,now=g.last){
  const s=g.strategy46;
  s.started??=now;
  s.wings??=wings.map(()=>({level:0,end:0,week:0,available:0}));
}

// Closed-form settlement also covers a first login many weeks after completion.
// A wing opens once. Upgrades unlock stronger troops, not another batch.
function project(s,index,now){
  const row={...s.wings[index]}, {weekly}=wings[index];
  if(row.end && now>=row.end){
    if(!row.level){row.week=weekAt(s,row.end);row.available=weekly}
    row.level++;
    row.end=0;
  }
  const week=weekAt(s,now);
  if(row.level && week>row.week){
    row.available=Math.min(2*weekly,row.available+(week-row.week)*weekly);
    row.week=week;
  }
  return row;
}
export function settleWeekly46(g){
  const s=g.strategy46;
  if(s?.wings)s.wings=wings.map((_,i)=>project(s,i,g.last));
}
function construction(g,wing,{level,end}){
  const {ms,gold,ore,crystal,town}=wing;
  if(level>=3)return {price:{},ms:0,end:0,reason:'Korkein taso saavutettu.'};
  const factor=[1,2,4][level],required=Math.max(town,level+1);
  const price={gold:gold*factor,ore:ore*factor,crystal:crystal*factor+[0,2,6][level]};
  const reason=blocked(g)||(end?'Rakennustyö on kesken.':lvl(g,'castle')<required?`Vaatii kaupungin tason ${required}.`:
    !can(g,price)?'Rakennustarvikkeet eivät riitä.':'');
  return {price,ms:[ms,DAY,5*DAY][level],end,reason};
}
export function weekly46(g,now=g.last){
  const s=g.strategy46, week=weekAt(s,now);
  const lines=wings.map((wing,index)=>{
    const {name,key,weekly}=wing, row=project(s,index,now),{level,available}=row;
    const ids=nation(s)[index].slice();
    const id=ids.includes(row.id)?row.id:ids[0];
    const stars=stars46(g,id);
    const rank=Math.min(stars,level,lvl(g,'castle')),price=unitPrice(wing,rank||1);
    const reason=blocked(g)||(!level?`${name} ei ole valmis.`:!stars?`Tarvitset kortin: ${cards[id].name}.`:
      !available?'Viikon erä on värvätty.':!can(g,price)?'Kupari tai eväät eivät riitä.':'');
    return {index,key,name,id,ids,level,weekly,available,cap:weekly*2,stars,rank,price,reason,build:construction(g,wing,row)};
  });
  return {week,next:s.started+week*WEEK,lines};
}

export function promotion46(g,id,side){
  const empty={target:0,n:0,price:{gold:0,food:0}};
  const s=g.strategy46;
  if(!s || !['guard','scout','reserve'].includes(side))return {...empty,reason:'Valitse ryhmä.'};
  const index=nation(s).findIndex(ids=>ids.includes(id));
  if(index<0)return {...empty,reason:'Laji ei kuulu tämän kansan linjoihin.'};
  const post=activePost46(g),stars=stars46(g,id);
  const target=Math.min(stars,project(s,index,g.last).level,lvl(g,'castle'));
  const rank=rank46(g,id,side);
  const bands=side==='reserve'?reserveBands46(g,id):[0,0,0,0];
  if(side!=='reserve' && rank)bands[rank]=(side==='guard'?post:g).troops42[id];
  let n=0,steps=0;
  for(let i=1;i<target;i++){
    n+=bands[i];
    steps+=bands[i]*(target-i);
  }
  const price=total(unitPrice(wings[index],1),steps);
  const reason=g.battle||g.lost?'Korotus ei ole nyt mahdollista.':
    !post || g.owners[post.id]!=='player'?'Valitse oma kaupunki.':
    side==='scout' && !atGate(g,g,post.id)?'Palauta partio ensin kaupungin portille.':
    !rank?'Ryhmä on tyhjä.':!stars?'Tarvitset lajin kortin.':
    !n && stars>rank?`Vaatii rakennuksen ${wings[index].name} tasolle ${rank+1}.`:
    !n?'Ryhmä on jo kortin tähtitasolla.':!can(g,price)?'Kupari tai eväät eivät riitä.':'';
  return {target,price,reason,n};
}
function promote(g,id,side){
  const {target,n,price,reason}=promotion46(g,id,side);
  check(!reason,reason);
  pay(g,price);
  if(side==='reserve'){
    const bands=reserveBands46(g,id);
    for(let i=2;i<target;i++)changeRank46(g,id,i,-bands[i]);
  }else{
    changeRank46(g,id,rank46(g,id,side),-n);
    (activePost46(g)[side+'Ranks46']??={})[id]=target;
  }
  changeRank46(g,id,target,n);
  return `${cards[id].name} × ${n} · korotettu tasolle ${target}.`;
}
export function order46(g,k,a,b){
  check(g.strategy46?.wings && !g.battle && !g.lost,'Värväys ei ole nyt mahdollista.');
  check(Number.isSafeInteger(a),'Tarkista valinta.');
  if(k==='promote46')return promote(g,a,b);
  const s=g.strategy46, {lines}=weekly46(g);
  const line=k==='hire46'?lines.find(x=>x.id===a):lines[a];
  check(line,'Valitse värväyslinja.');
  const {index,name,build}=line,row=project(s,index,g.last);
  let reply;
  if(k==='line46'){
    check(line.ids.includes(b),'Laji ei kuulu tähän linjaan.');
    row.id=b;
    reply=`${name} · ${cards[b].name}`;
  }else if(k==='build46'){
    check(b===line.level+1,'Tarkista rakennustaso.');
    check(!build.reason,build.reason);
    row.end=g.last+build.ms;
    check(Number.isSafeInteger(row.end),'Virheellinen valmistumisaika.');
    pay(g,build.price);
    reply=`${name} · tason ${b} rakennustyö alkoi.`;
  }else if(k==='hire46'){
    check(!line.reason,line.reason);
    check(Number.isSafeInteger(b)&&b>0&&b<=row.available,'Tarkista värvättävä määrä.');
    pay(g,total(line.price,b));
    row.available-=b;
    g.ready[a]+=b;
    changeRank46(g,a,line.rank,b);
    reply=`${cards[a].name} × ${b} · värvätty reserviin.`;
  }else check(false,'Tuntematon värväyskomento.');
  s.wings[index]=row;
  return reply;
}
