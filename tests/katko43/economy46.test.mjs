import test from 'node:test';
import assert from 'node:assert/strict';
import { create46, dispatch42 } from '../../src/katko/realm42.mjs';
import { HOUR, DAY } from '../../src/katko/economy42.mjs';
import { docket } from '../../src/katko/ledger36.mjs';
import { building45,resourceInfo46 } from '../../src/katko/building45.mjs';
import { resourceInfo42 } from '../../src/katko/guide42data.mjs';
import { startSites } from '../../src/katko/land.mjs';
import { quote43 } from '../../src/katko/province43.mjs';
import { cost } from '../../src/katko/idle.mjs';

const start = 1800000000123;
function fresh() {
  return create46(start,125);
}
const order = (g, k, a, b, now=g.last) => dispatch42(g, {rev:g.rev,k,a,b}, now);
const sync = (g, now) => order(g, 'sync', null, null, now);
const primary = ['gold','ore','crystal','food'];
const stock = g => primary.map(k => g.stock[k]);

test('Neljä aloitusvaraa; T2 maksetaan kerran ja valmistuu vasta kahdessa vuorokaudessa', () => {
  const g = fresh();
  assert.deepEqual(stock(g), [300,60,8,120]);
  assert.equal(g.level.castle,1);
  const quote = docket(g,'castle',g.plots.castle).next;
  assert.equal(quote.reason,'');
  assert.equal(quote.ms,2*DAY);
  assert.deepEqual(quote.cost,cost(g,'castle'));
  assert.deepEqual(Object.keys(quote.cost).sort(),[...primary].sort());
  const before = stock(g);
  order(g,'upgrade','castle');
  assert.deepEqual(stock(g),before.map((n,i)=>n-quote.cost[primary[i]]));
  assert.throws(()=>order(g,'upgrade','castle'));
  assert.equal(g.construction.length,1);
  assert.equal(g.construction[0].end,start+quote.ms);
  sync(g,start+quote.ms-1);
  assert.equal(g.level.castle,1);
  sync(g,start+quote.ms);
  assert.equal(g.level.castle,2);
});
test('T1 elättää retken ilman kaivosta: oikeat täydet tunnit, ei vuorot tai uusittu synkronointi', () => {
  const g=fresh();
  assert.throws(()=>order(g,'endday'),/automaattisesti/);
  sync(g,start+HOUR-1);
  assert.deepEqual(stock(g),[300,60,8,120]);
  sync(g,start+HOUR);
  assert.deepEqual(stock(g),[306,62,8,122]);
  sync(g,start+HOUR);
  sync(g,start);
  assert.deepEqual(stock(g),[306,62,8,122]);
  sync(g,start+6*HOUR);
  assert.deepEqual(stock(g),[336,72,9,131]); // myös yksi ateria
  assert.equal(g.day,1);
  sync(g,start+DAY);
  assert.equal(g.day,2);
});
test('Varastot ja tuotantoketju: kaivokset, täysi hylly, hinnan veloitus sekä keruu', () => {
  const g=fresh();
  g.rates={ore:2,shards:2,crystal:1};
  g.owners.koe='player'; g.caveMillis.koe=0;
  order(g,'build','dock',4);
  sync(g,start+10*60000-1);
  assert.deepEqual(g.cargo,{ore:0,shards:0});
  sync(g,start+10*60000);
  assert.deepEqual(g.cargo,{ore:2,shards:2});
  assert.equal(g.stock.crystal,8);
  sync(g,start+HOUR);
  assert.equal(g.stock.crystal,9);
  assert.deepEqual(g.jobs.dock,{ore:4,shards:4});
  sync(g,start+2*HOUR);
  assert.equal(g.bins.dock.lots,6);
  assert.ok(!g.jobs.dock);
  const prev = g.stock.ore;
  const collected = g.bins.dock.out.ore;
  order(g,'collect','dock');
  assert.equal(g.stock.ore,prev+collected);
  assert.throws(()=>order(g,'collect','dock'));
  order(g,'build','smelt',0);
  sync(g,g.construction[0].end);
  assert.deepEqual(g.jobs.smelt,{ingots:1});
  sync(g,g.last+10*60000-1);
  assert.ok(!g.bins.smelt);
  sync(g,g.last+1);
  assert.equal(g.bins.smelt.out.ingots,1);
});
test('Kaikki tontit: sama neljän resurssin tarjous, kuvaus ja veloitus, myös puutteet', () => {
  const g=fresh();
  const keys=['dock','smelt','forge','grove','brew','cook','rune','flame','frost'];
  const slots=[0,1,2,3,4,6,7,8,9];
  const empty=structuredClone(g);
  empty.stock.gold=0;
  assert.match(docket(empty,'dock',0).next.reason,/puuttuu/i);
  assert.throws(()=>order(empty,'build','dock',0));
  assert.equal(empty.plots.dock,undefined);
  assert.match(building45(g,'forge',0).reason,/Sulatto/);
  assert.match(building45(g,'forge',0).recipe,/20 min/);
  for(const [i,k] of keys.entries()) {
    const plot=slots[i];
    const copy=structuredClone(g);
    const card=building45(g,k,plot);
    const q=docket(g,k,plot).next;
    assert.deepEqual(g,copy);
    assert.ok(card.benefit && card.recipe && card.duration && !/undefined|harkko|sirpale/.test(card.price));
    assert.equal(q.reason,'',k);
    assert.ok(Object.keys(q.cost).every(x=>primary.includes(x)));
    const before=stock(g);
    order(g,'build',k,plot);
    assert.deepEqual(stock(g),before.map((n,j)=>n-(q.cost[primary[j]]||0)));
    assert.equal(g.construction[0].end,g.last+q.ms);
    sync(g,g.last+q.ms);
    const next=docket(g,k,plot).next;
    assert.ok(next.ms>q.ms);
    assert.ok(Object.keys(next.cost).every(x=>primary.includes(x)));
    if(g.level[k])order(g,'toggle',k);
    sync(g,g.last+DAY);
  }
});
test('Muuri ja automaattikeruu eivät kuluta harkkoja tai sirpaleita', () => {
  const g=fresh();
  g.stock.ingots=g.stock.shards=0;
  order(g,'walls',1);
  assert.ok(g.stock.ore<60 && g.stock.gold<300);
  const deadline=g.construction[0].end;
  sync(g,deadline-1);
  assert.equal(g.walls,0);
  sync(g,deadline);
  assert.equal(g.walls,1);
  order(g,'build','grove',0);
  sync(g,g.construction[0].end);
  order(g,'upgrade','grove');
  assert.throws(()=>order(g,'collector','grove'));
  sync(g,g.construction[0].end);
  const before=stock(g);
  order(g,'collector','grove');
  assert.ok(stock(g)[0]<before[0] && stock(g)[1]<before[1]);
  assert.equal(g.collectors.grove,true);
  assert.throws(()=>order(g,'collector','grove'));
});

test('Vallatun linnan hintakerroin ja tarkka määräaika pätevät myös ilman välimateriaaleja', () => {
  const g=fresh();
  const id=g.invaders.find(u=>u.id.startsWith('fort:')).home;
  g.owners[id]='player';
  g.posts42.push({id,army:[],troops42:{},runes:{}});
  g.strongholds43={[id]:1};
  g.stock.ingots=g.stock.shards=0;
  const q=quote43(g,id);
  assert.equal(q.hours,2*DAY/HOUR);
  assert.equal(q.multiplier,2);
  assert.equal(q.why,'');
  assert.ok(Object.keys(q.cost).every(x=>primary.includes(x)));
  const before=stock(g);
  order(g,'fort43',id,2);
  assert.deepEqual(stock(g),before.map((n,i)=>n-q.cost[primary[i]]));
  sync(g,start+2*DAY-1);
  assert.equal(g.strongholds43[id],1);
  sync(g,start+2*DAY);
  assert.equal(g.strongholds43[id],2);
  assert.equal(g.terms42.paid,24);
});
test('Kaksi kuukautta ilman lisävaroja: T2/T3/T4/T5 päivinä 2/10/28/60, pitkä ja pilkottu aika täsmäävät', () => {
  const g=fresh();
  for(const [to,days] of [[2,2],[3,8],[4,18],[5,32]]) {
    const q=docket(g,'castle',g.plots.castle).next;
    assert.equal(q.reason,'',`T${to} ${JSON.stringify(g.stock)}`);
    assert.equal(q.ms,days*DAY);
    order(g,'upgrade','castle');
    const end=g.last+days*DAY;
    const split=JSON.parse(JSON.stringify(g));
    for(let t=g.last+7*HOUR+321; t<end; t+=7*HOUR+321)sync(split,t);
    sync(split,end-1);
    assert.equal(split.level.castle,to-1);
    sync(split,end);
    sync(g,end);
    assert.equal(g.level.castle,to);
    for(const field of ['stock','report','supply42','terms42','construction','level','tick','partial'])
      assert.deepEqual(g[field],split[field],field);
    assert.ok(stock(g).every(n=>Number.isSafeInteger(n)&&n>=0));
  }
  assert.equal(g.last,start+60*DAY);
  assert.equal(g.terms42.number,1);
  assert.equal(g.day,5); // four separate returns after the daily boundary
  assert.equal(g.strategy46.daily47.next,start+61*DAY);
  assert.ok(!g.report.capped);
  assert.throws(()=>order(g,'upgrade','castle'));
});

test('Kylän lähtöbudjetti riittää rinnakkaisiin siipiin, ensimmäiseen erään ja T2-työmaahan', () => {
  const g=fresh();
  order(g,'build46',0,1);
  order(g,'build46',1,1);
  order(g,'upgrade','castle');
  sync(g,start+20000);
  order(g,'hire46',24,8);
  assert.equal(g.ready[24],8);
  assert.equal(g.level.castle,1);
  assert.deepEqual(Object.keys(g.plots),['castle']);
  assert.ok(stock(g).every(n=>n>0));
  order(g,'transfer43',[-1,1,24,0],g.home);
  order(g,'transfer43',[-1,0,24,0],g.home);
  const from=g.at;
  order(g,'travel',startSites(g.seed).find(p=>p.kind==='chest').id);
  assert.notEqual(g.at,from);
  assert.equal(g.level.castle,1);
  assert.ok(g.troops42[24]>0 && g.posts42[0].troops42[24]>0);
});

test('Pitkä poissaolo ei paisuta automaattikeruuta, louhosjonoa tai perusvarastoja', () => {
  const g=fresh();
  order(g,'build','grove',0);
  sync(g,g.construction[0].end);
  order(g,'upgrade','grove');
  sync(g,g.construction[0].end);
  order(g,'collector','grove');
  g.rates.ore=2;
  sync(g,start+180*DAY);
  assert.ok(g.stock.herb<=2400,`yrttejä ${g.stock.herb}`);
  assert.ok(g.cargo.ore<=288);
  assert.ok(g.stock.gold<=24000 && g.stock.ore<=12000 && g.stock.crystal<=1440);
  const stored=g.stock.herb;
  order(g,'sell','herb');
  order(g,'sell','herb');
  order(g,'sell','herb');
  order(g,'sell','herb');
  sync(g,g.last+HOUR);
  assert.equal(g.stock.herb,stored);
});
test('Suomenkielinen opas kertoo pääresurssien todelliset jaksot, lähteet ja käytön', () => {
  const g=fresh();
  const before=structuredClone(g);
  for(const key of Object.keys(g.stock)){
    const old=resourceInfo42(key);
    const info=resourceInfo46(g,key,old);
    assert.ok(info.source && info.use && info.market && info.recipe.title);
    assert.doesNotMatch(info.recipe.title,/\d+ s /);
    if(primary.includes(key)) assert.match(info.source,/\/ (?:6 )?h/);
    if(key==='ore')assert.match(info.source,/10 min/);
    if(key==='gold')assert.match(info.use,/värvä/i);
    assert.deepEqual(resourceInfo46({...g,strategy46:null},key,old),old);
    assert.deepEqual(old,resourceInfo42(key));
  }
  assert.deepEqual(g,before);
});
test('Taso 5 ei tarjoa keksittyä kuudetta hintaa; vanhan tallenteen ylijäämää ei poisteta', () => {
  const g=fresh();
  g.level.smelt=5;
  g.plots.smelt=0;
  g.stock.ore=43210;
  g.stock.gold=54321;
  sync(g,start+HOUR);
  assert.equal(g.stock.ore,43210);
  assert.equal(g.stock.gold,54321);
  assert.deepEqual(cost(g,'smelt'),{});
  assert.equal(docket(g,'smelt',0).next,null);
  assert.throws(()=>order(g,'upgrade','smelt'));
});
test('Lisälinnan vero erääntyy myös kahden työjakson välissä ennen seuraavaa kuormaa', () => {
  const g=fresh();
  const id=g.invaders.find(u=>u.id.startsWith('fort:')).home;
  g.owners[id]='player';
  g.posts42.push({id,army:[],troops42:{},runes:{}});
  g.stock.gold=0;
  g.terms42.fraction=DAY-12*9*60000; // seuraava maksu 9 min kohdalla
  g.rates.ore=2;
  const split=structuredClone(g);
  sync(split,start+9*60000);
  assert.equal(split.terms42.unpaid,1);
  sync(split,start+10*60000);
  sync(g,start+10*60000);
  assert.equal(split.cargo.ore,1);
  assert.deepEqual(g.cargo,split.cargo);
  assert.deepEqual(g.supply42,split.supply42);
});