import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,create46,dispatch42} from '../../src/katko/realm42.mjs';
import {leaders} from '../../src/katko/pirstale.mjs';
import {assign42,atGate,freeHero,release42,seats42,takePost42} from '../../src/katko/roster42.mjs';
import {switchHero} from '../../src/katko/expedition.mjs';
import {startSites} from '../../src/katko/land.mjs';
import {transfer} from '../../src/katko/rival35.mjs';
import {defense44} from '../../src/katko/game.mjs';
import {heroes42,duty42} from '../../src/katko/court42.mjs';
import {council43} from '../../src/katko/council-view43.mjs';
import {revivalMenu51} from '../../src/katko/revivalView51.mjs';
import {fall51,fallen51,guard51,revivalLocks51,recruitHero51,settleRevival51} from '../../src/katko/revival51.mjs';

const now=1_800_000_123_456,hour=3_600_000;
const reload=g=>JSON.parse(JSON.stringify(g));
function world(t,n=2){
  const saved=leaders.slice();
  t.after(()=>leaders.splice(0,leaders.length,...saved));
  leaders.splice(0,leaders.length,...Array.from({length:n},(_,i)=>({...saved[i%saved.length],instance:'owned-'+i})));
  const g=create46(now,125);
  g.heroIds42=leaders.map(h=>h.instance);
  return g;
}

test('Tappio palauttaa oman partion portille, ei kuluta korttia eikä muuta vanhaa peliä',t=>{
  const g=world(t),cards=structuredClone([g.heroIds42,g.bag,g.ready]);
  const old=create43(now,125),before=structuredClone(old);
  fall51(old,old.leader);
  assert.deepEqual(old,before);
  g.at=g.anchor='9,12';g.boon='armor';
  fall51(g,g.leader);
  assert.equal(atGate(g,g,g.home),true);
  assert.equal(g.anchor,g.home);
  assert.equal(g.boon,null);
  assert.equal(g.ap,0);
  assert.equal(fallen51(reload(g),1),true);
  assert.equal(fallen51(g,0),false);
  assert.deepEqual(revivalLocks51(g),[1]);
  assert.deepEqual([g.heroIds42,g.bag,g.ready],cards);
});

test('Kaksi korttia riittää: sama sankari palaa 12 h tilauksesta, kerran, myös latauksen yli',t=>{
  let g=world(t);
  const before=structuredClone(g);
  settleRevival51(g);
  assert.deepEqual(g,before);
  fall51(g,1);
  g.last+=hour;
  for(const [a,b] of [[g.home,1],[g.home,'owned-0'],['other','owned-1'],[g.home,'missing']])
    assert.throws(()=>recruitHero51(g,a,b),Error);
  assert.match(recruitHero51(g,g.home,'owned-1'),/12 h/);
  assert.throws(()=>recruitHero51(g,g.home,'owned-1'));
  g=reload(g);
  g.last+=12*hour-1;
  settleRevival51(g);
  assert.ok(fallen51(g,1));
  g.last++;
  settleRevival51(g);
  assert.equal(fallen51(g,1),false);
  assert.equal(g.leader,1);
  assert.deepEqual(revivalLocks51(g),[]);
  const after=structuredClone(g);
  settleRevival51(g);
  assert.deepEqual(g,after);
});
test('Toisen fyysisen kortin värväys 6 h: tehtävä vaihtuu vasta määräajalla, ei kopioita tai uutta liikettä',t=>{
  let g=world(t,3);
  leaders[2]={...leaders[1],instance:g.heroIds42[2]}; // sama kuva
  fall51(g,1);
  g.mine=2;
  assert.throws(()=>recruitHero51(g,g.home,'owned-2'));
  g.mine=null;
  assert.match(recruitHero51(g,g.home,'owned-2'),/6 h/);
  assert.deepEqual(revivalLocks51(g),[1,2]);
  g=reload(g);
  g.last+=6*hour-1;
  settleRevival51(g);
  assert.equal(g.leader,1);
  g.last++;
  settleRevival51(g);
  assert.deepEqual([g.posts42[0].scout,g.leader,g.ap,g.gate],[2,2,0,0]);
  assert.equal(fallen51(g,2),false);
  assert.equal(fallen51(g,1),true,'Vanhaa ei voi vaihtaa heti takaisin');
  assert.deepEqual(g.heroIds42,['owned-0','owned-1','owned-2']);
  g.last+=6*hour;
  settleRevival51(g);
  assert.deepEqual(revivalLocks51(g),[]);
  assert.equal(g.leader,2);
});

test('Kaatunut tai varattu ei käy kiertotieksi, mutta toinen partio voi jatkaa',t=>{
  const g=world(t,5),fort=startSites(g.seed).find(p=>p.kind==='fort').id;
  g.owners[fort]='player';takePost42(g,fort);
  assert.equal(g.posts42[1].scout,3);
  fall51(g,1);
  recruitHero51(g,g.home,'owned-4');
  assert.equal(freeHero(g),null);
  assert.throws(()=>assign42(g,g.home,'scout',0),/Majatalo/);
  assert.throws(()=>assign42(g,fort,'guard',4),/Majatalo/);
  for(const args of [['travel'],['fight'],['assault'],['recallmap'],['rest'],['bless'],['catapult49'],
      ['leader',4],['hero',1],['swap43',g.home],['guard42',g.home,1],['scout42',g.home,4],
      ['duty',4,'mine'],['expedition',4,0],['standdown',1],['resetWorld44']])
    assert.throws(()=>guard51(g,...args),/Majatalo/,args[0]);
  for(const args of [['sync'],['endday'],['build46'],['hero',3],['revive51',g.home,'owned-1']])guard51(g,...args);
  assert.ok(switchHero(g,3));
  assert.equal(release42(g,1),false);
  for(const k of ['travel','fight','assault','recallmap'])guard51(g,k);
  const here=[g.leader,g.at,g.ap];
  g.last+=6*hour;settleRevival51(g);
  assert.deepEqual([g.leader,g.at,g.ap],here);
  assert.equal(g.wings[0].index,4);
  assert.equal(g.posts42[0].scout,4);
  assert.equal(freeHero(g),null);
});

test('Puolustajan kaatuminen sulkee etäpuolustuksen mutta ei elävää retkijohtajaa',t=>{
  const g=world(t,3),p=g.posts42[0],mine=startSites(g.seed).find(s=>s.kind==='ore');
  g.owners[mine.id]='player';
  g.pending=[{id:'chain',at:g.home},{id:'outpost',at:mine.id},{id:'hunt',hero:1,at:g.at}];
  g.at='9,12';
  const before=[g.leader,g.at,g.ap];
  fall51(g,0);
  for(const id of ['chain','outpost'])assert.throws(()=>guard51(g,'defend',id),/Majatalo/);
  assert.equal(defense44(g,g.pending[0]).ready,false);
  guard51(g,'defend','hunt');guard51(g,'travel');guard51(g,'surrender44','outpost');
  recruitHero51(g,g.home,'owned-2');
  g.last+=6*hour;
  settleRevival51(g);
  assert.deepEqual([p.guard,g.gate],[2,2]);
  assert.deepEqual([g.leader,g.at,g.ap],before);
  guard51(g,'defend','chain');
  fall51(g,1);
  assert.ok(!g.pending.some(d=>d.hero===1),'Kuolleen partion takaa-ajo ei lukitse päivänvaihtoa');
  assert.deepEqual(g.pending.map(d=>d.id),['chain','outpost']);
});
test('Majatalo näyttää korttitunnisteet, valitsee oikean kaupungin ja vaihtuu ajastimeksi',t=>{
  const g=world(t,3),sent=[],rows=[];
  const s={g,m:{},send:(...args)=>sent.push(args)};
  const draw=()=>{rows.length=0;return revivalMenu51(s,(title,desc,fn)=>rows.push({title,desc,fn}))};
  assert.match(draw().title,/Majatalo/);
  assert.ok(!rows.some(r=>r.fn));
  fall51(g,1);
  draw();
  const picks=rows.filter(r=>r.fn);
  assert.equal(picks.length,2);
  assert.match(picks[0].title,/#/);
  assert.match(picks[0].desc,/12 h/);
  assert.match(picks[1].desc,/6 h/);
  picks[1].fn();
  assert.deepEqual(sent[0].slice(0,3),['revive51',g.home,'owned-2']);
  recruitHero51(g,...sent[0].slice(1,3));
  g.last+=hour;
  draw();
  assert.ok(!rows.some(r=>r.fn));
  assert.match(rows.map(r=>r.desc).join(' '),/5 h|05:00:00/);
});

test('Viimeisen linnan menetys ei ohita odotusta eikä lukitse kahden sankarin uutta alkua',t=>{
  const g=world(t),home=startSites(g.seed)[0];
  fall51(g,0);
  transfer(g,home,'enemy');
  assert.ok(g.lost);
  dispatch42(g,{k:'restart',rev:g.rev},g.last);
  assert.equal(g.lost,false);
  assert.ok(fallen51(g,0));
  g.last+=12*hour;
  settleRevival51(g);
  assert.deepEqual(revivalLocks51(g),[]);
  assert.equal(g.posts42[0].guard,0);
});

test('Kaatuneen linnapaikka ja korttitiedot ohjaavat Majataloon vaihdon sijaan',t=>{
  const g=world(t,4),buttons=new Map(),opened=[];
  const s={g,m:{key:g.home},seats42:seats42(g),open:k=>opened.push(k)};
  const noop=()=>{},gradient=()=>({addColorStop:noop});
  const c=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(target,k)=>target[k]??noop});
  const u={W:920,H:700,c,rect:noop,plate:noop,txt:noop,hit:noop,face:noop,button:(x,y,w,h,title,fn)=>buttons.set(title,fn)};
  fall51(g,1);
  recruitHero51(g,g.home,'owned-2');
  assert.match(duty42(s,1),/Kaatunut/);
  assert.match(duty42(s,2),/Majatalo/);
  heroes42(s,u);
  assert.ok(!buttons.get('Retkelle'));
  buttons.get('Majatalo')();buttons.clear();
  s.m={tab:'heroSeat43',key:'scout',plot:g.home};
  council43(s,u);
  assert.ok(!buttons.get('Vaihda sankarikortti'));
  buttons.get('Majatalo')();
  assert.deepEqual(opened,['revive51','revive51']);
  // The old choices cache evaluates the first spare once per transition.
  // A reserved first spare must not disable every other eligible print.
  s.m={tab:'candidate43',key:'guard',plot:g.home,identity:'owned-3'};
  buttons.clear();council43(s,u);
  assert.ok(buttons.get('Aseta puolustajaksi'));
});
test('Odotusaikana tehty takaa-ajo ei jää roikkumaan vaihdetulle sankarille',t=>{
  const g=world(t,3);
  fall51(g,1);
  recruitHero51(g,g.home,'owned-2');
  g.pending.push({id:'siege',at:g.home},{id:'ghost',at:g.at,hero:1});
  g.last+=6*hour;
  settleRevival51(g);
  assert.deepEqual(g.pending.map(p=>p.id),['siege']);
});

test('Molemmat kaatuneet voi herättää kahdella kortilla myös puolustuksen odottaessa',t=>{
  const g=world(t);
  g.pending.push({id:'siege',at:g.home});
  fall51(g,0);fall51(g,1);
  recruitHero51(g,g.home,'owned-0');
  recruitHero51(g,g.home,'owned-1');
  g.last+=12*hour;
  settleRevival51(g);
  guard51(g,'defend','siege');
  assert.deepEqual(revivalLocks51(g),[]);
  assert.deepEqual([g.gate,g.leader],[0,1]);
  assert.equal(g.pending.length,1);
});

test('Vapautunut korttipaikka ei siirrä väärää Heroa tehtävään',t=>{
  const g=world(t,3);
  fall51(g,1);
  recruitHero51(g,g.home,'owned-2');
  g.heroIds42[2]='other';
  leaders[2]={...leaders[2],instance:'other'};
  g.last+=6*hour;
  settleRevival51(g);
  assert.equal(g.leader,1);
  assert.deepEqual(revivalLocks51(g),[1]);
  recruitHero51(g,g.home,'owned-1');
  g.last+=12*hour;
  settleRevival51(g);
  assert.deepEqual(revivalLocks51(g),[]);
});
