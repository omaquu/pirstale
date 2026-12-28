import test from 'node:test';
import assert from 'node:assert/strict';
import {create46, create43, dispatch42} from '../../src/katko/realm42.mjs';
import {coords, startSites} from '../../src/katko/land.mjs';
import {reveal} from '../../src/katko/vision.mjs';
import {budget, trail} from '../../src/katko/travel35.mjs';
import {campaignCards} from '../../src/katko/force35.mjs';
import {inspect63, forecast63} from '../../src/katko/forecast63.mjs';

const fresh = () => create46(1800000000000,1234);
const place = (g,kind) => startSites(g.seed).find(p=>p.kind===kind);
const order = (g,k,a,at=g.last) => dispatch42(g,{rev:g.rev,k,a},at);

test('LP is paid to the legal approach; today uses remaining half-points, not a fresh day',()=>{
  const g=fresh(), {id}=place(g,'shards');
  g.devWeather='clear';
  const cost=trail(g,g.at,id).at(-1).n;
  assert.equal(cost%1,.5);
  g.ap=cost-.5;
  const before=structuredClone(g);
  const q=inspect63(g,id);
  assert.equal(q.estimate.total,cost);
  assert.equal(q.estimate.days,1);
  assert.deepEqual(g,before);
  assert.throws(()=>order(structuredClone(g),'travel',id),/Liike ei riitä/);
  g.ap=cost;
  assert.equal(inspect63(g,id).estimate.days,0);
  order(g,'travel',id);
  assert.equal(g.ap,0);
  assert.notEqual(g.at,id);
  assert.equal(inspect63(g,id).estimate.total,0);
});

test('Never price fog, masonry, occupied cells or a truncated path as a completed trip',()=>{
  const g=fresh(), [x,y]=coords(g.home), town=place(g,'town');
  assert.equal(inspect63(create43(g.last,1234),g.home),null);
  assert.equal(inspect63(g,'bad'),null);
  assert.equal(inspect63(g,town.id),null);
  reveal(g,town.x,town.y,0);
  assert.match(inspect63(g,town.id).reason,/sumu/i);
  const wall=inspect63(g,`${x-1},${y}`);
  assert.equal(wall.estimate,null);
  assert.match(wall.reason,/reitti/i);
  const other=`${x+2},${y+1}`;
  g.wings.push({at:other,index:2});
  assert.equal(inspect63(g,other).estimate,null);
  const far=place(g,'fort');
  reveal(g,far.x,far.y,1);
  assert.match(inspect63(g,far.id).reason,/välietappi/i);
});

test('Hidden riders cannot affect even terrain LP. A sighting changes the goal to an approach',()=>{
  const g=fresh(), [x,y]=coords(g.at), id=`${x+8},${y}`, u=g.invaders[0];
  reveal(g,x,y,12);
  const before=inspect63(g,id);
  assert.ok(before.estimate.total>0);
  u.at=id;
  assert.deepEqual(inspect63(g,id),before);
  g.at=`${x+8},${y+1}`;
  const seen=inspect63(g,id);
  assert.equal(seen.title,u.name);
  assert.equal(seen.estimate.total,0);
  u.at=`${x+9},${y+2}`;
  assert.notEqual(inspect63(g,id).title,u.name);
});

test('Cached paths invalidate on chart, weather and day changes; expensive steps cannot straddle days',()=>{
  const g=fresh(), [x,y]=coords(g.at), id=`${x+15},${y}`;
  reveal(g,x+15,y,0);
  assert.equal(inspect63(g,id).estimate,null);
  reveal(g,x,y,23);
  g.devWeather='clear';
  const clear=inspect63(g,id).estimate;
  assert.ok(clear.total>0);
  assert.equal(inspect63(g,id).estimate,clear);
  g.devWeather='snow';g.ap=.5;
  const snow=inspect63(g,id).estimate;
  assert.ok(snow.total>clear.total);
  assert.equal(snow.today,0);
  let left=g.ap, days=0, paid=0;
  for(const q of trail(g,g.at,id)){
    const cost=q.n-paid;
    if(left<cost){days++;left=budget(g)}
    left-=cost;paid=q.n;
  }
  assert.ok(days>1);
  assert.deepEqual(snow,{days,left,today:0,total:paid});
  g.day++;
  assert.notEqual(inspect63(g,id).estimate,snow);
});

const details=(g,id)=>inspect63(g,id).details.join(' ');
function squad(g){
  g.army=[0,1,2,3,4,5,6];
  for(const i of g.army){g.bag[i]=1;g.troops42[i]=g.ready[i]=campaignCards[i].cap}
}
function win(g,id){
  order(g,'assault',id);
  for(let i=0;i<200 && !g.battle.result;i++)order(g,'auto');
  assert.equal(g.battle.result,'Voitto');
  const summary=g.battle.summary38;
  order(g,'return');
  return summary;
}

test('First capture, owned and recapture: compare actual strategy yields and timers, not legacy seconds',()=>{
  for(const [kind,goods,minutes] of [['ore','malmia',10],['shards','sirpaletta',10],['cave','voimakide',60]]){
    const g=fresh(), {id}=place(g,kind), cave=kind==='cave', key=cave?'crystal':kind;
    squad(g);
    const text=details(g,id);
    const receipt=win(g,id);
    assert.ok(text.includes(`+${receipt.xp} kokemusta`));
    assert.ok(text.includes(`+${cave?1:receipt.cargo[key]} ${goods}`));
    assert.match(text,/6–12 kuparia/);
    assert.match(text,/60 %/);
    assert.ok(text.includes(`+${receipt.rates[key]} ${goods} / ${cave?'h':'10 min'}`));
    const owned=details(g,id);
    assert.match(owned,/Oma/);
    assert.doesNotMatch(owned,/kokemusta|pakka/);
    const n=()=>cave?g.stock.crystal:g.cargo[key];
    const before=n(), until=g.last+minutes*60000;
    order(g,'sync',null,until-1);assert.equal(n(),before);
    order(g,'sync',null,until);assert.equal(n()-before,receipt.rates[key]);
    g.mines=[]; delete g.owners[id];
    assert.match(details(g,id),/Takaisinvaltaus/);
    assert.doesNotMatch(details(g,id),/kokemusta|6–12/);
  }
});

test('Mobile bounty matches a win but never discloses the loot roll',()=>{
  const g=fresh(), [x,y]=coords(g.at), id=`${x+1},${y}`;
  squad(g);g.invaders[0].at=id;
  const text=details(g,id);
  const receipt=win(g,id);
  assert.ok(text.includes(`+${receipt.xp} kokemusta`));
  assert.ok(text.includes(`+${receipt.loot.gold} kuparia`));
  assert.match(text,/sirpale tai voimakide/i);
  assert.match(text,/60 %/);
  assert.doesNotMatch(text,/Beast|Soldier/);
});

test('Capital income, district upkeep, single-use pickups, daily locks and live efficiency',()=>{
  const g=fresh(), fort=place(g,'fort'), chest=place(g,'chest'), mine=place(g,'ore');
  assert.match(details(g,g.home),/6 kuparia.*2 malmia.*2 evästä.*1 voimakide.*6 h/);
  reveal(g,fort.x,fort.y,1);
  const first=details(g,fort.id);
  assert.match(first,/12 kuparia.*vrk/);
  assert.match(first,/1 pakka/);
  assert.doesNotMatch(first,/6 h/);
  g.cleared.push(fort.id);
  assert.doesNotMatch(details(g,fort.id),/1 pakka|sinetti/);
  g.supply42.missing=1;
  assert.match(details(g,mine.id),/75 %/);
  g.terms42.mapPackAfter44=g.last+60000;
  assert.match(details(g,chest.id),/avautuu/i);
  delete g.terms42.mapPackAfter44;
  assert.match(details(g,chest.id),/1 pakka/);
  order(g,'travel',chest.id);
  assert.doesNotMatch(details(g,chest.id),/pakka/);
  g.pending.push({hero:g.leader});
  assert.match(inspect63(g,g.home).reason,/puolustus/);
});

test('Finnish movement labels keep fractional LP and count refills rather than whole days from now',()=>{
  const g=fresh(), {id}=place(g,'shards');
  g.devWeather='clear';
  assert.match(inspect63(g,id).travel,/1,5 LP.*tänään/);
  g.ap=0;
  assert.match(inspect63(g,id).travel,/1,5 LP.*\+1 pv/);
  const s={g,cv:{hover63:{id,x:0,y:0}},target:g.home};
  for(const key of ['walk','m','sideOpen','hover37','model','dev']){
    assert.equal(forecast63({...s,[key]:true},{}),undefined);
  }
  s.forecast63={id};
  s.cv.hover63.id='0,0';
  assert.equal(forecast63(s,{}),undefined,'fog hover must not fall through to a selected destination');
  assert.equal(s.forecast63,null);
});

test('The ETA rolls over on the actual 24-hour anniversary, and closed legacy days cannot spend LP',()=>{
  const g=fresh(), id=place(g,'ore').id, due=g.strategy46.daily47.next;
  g.ap=.5;
  order(g,'sync',null,due-1);
  assert.match(inspect63(g,id).travel,/\+1 pv/);
  assert.match(inspect63(g,id).pace,/0,5 LP.*14 LP/);
  order(g,'sync',null,due);
  assert.match(inspect63(g,id).travel,/tänään/);
  assert.equal(g.ap,budget(g));
  g.strategy46.daily47.closed=true;
  assert.equal(inspect63(g,id).estimate.today,0);
  assert.match(inspect63(g,id).pace,/0 LP/);
});
