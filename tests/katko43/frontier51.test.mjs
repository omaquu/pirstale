import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,create46,enable46,dispatch42} from '../../src/katko/realm42.mjs';
import {frontier51} from '../../src/katko/frontier51.mjs';
import {coords,startSites,site,around,terrain} from '../../src/katko/land.mjs';
import {trail,dailyMovement} from '../../src/katko/travel35.mjs';
import {frontier,beginAiDay,advanceAi} from '../../src/katko/rival35.mjs';

const now=1800000123456;
const distance=(a,b)=>Math.max(...coords(a).map((v,i)=>Math.abs(v-coords(b)[i])));
const fresh=seed=>frontier51(create46(now,seed));

test('Lähtöalueet: edes suora tie nopeimmalle sankarille ei alita 28 päivää',()=>{
  const homes=new Set();
  for(let seed=0;seed<200;seed++){
    const classic=create43(now,seed),g=fresh(seed);
    homes.add(g.home);
    assert.equal(g.home,classic.home);
    assert.equal(g.at,classic.at);
    assert.deepEqual(startSites(g.seed).filter(p=>p.kind!=='fort'),startSites(classic.seed).filter(p=>p.kind!=='fort'));
    assert.equal(startSites(g.seed)[0].id,g.home);
    assert.equal(g.owners[g.home],'player');
    const forts=startSites(g.seed).filter(p=>p.kind==='fort');
    assert.equal(forts.length,2);
    assert.equal(g.invaders.length,4);
    assert.equal(new Set(g.invaders.map(u=>u.at)).size,4);
    for(const fort of forts){
      assert.deepEqual(site(fort.x,fort.y,g.seed),fort);
      assert.notEqual(terrain(fort.x,fort.y,g.seed),'sea');
      assert.equal(g.owners[fort.id],'fort:'+fort.id);
    }
    for(const u of g.invaders){
      assert.ok(g.rivals[u.owner]);
      assert.equal(site(...coords(u.at),g.seed),undefined);
      assert.notEqual(terrain(...coords(u.at),g.seed),'sea');
      for(const id of [u.home,u.at])assert.ok((distance(g.at,id)-1)*.5>=28*dailyMovement(Infinity),seed+': '+id);
    }
    for(const p of around(...coords(g.home),12,12,g.seed))assert.notEqual(p.kind,'fort');
    const chest=startSites(g.seed).find(p=>p.kind==='chest');
    assert.ok(trail(g,g.at,chest.id).length);
    frontier(g,chest.id);
    assert.equal(g.invaders.length,4);
  }
  assert.equal(homes.size,200);
});

test('Kaukaisen varuskunnan marssikäsky etenee oikeina askelina aina portille asti',()=>{
  const g=fresh(125);
  let attacker;
  for(g.day=2;g.day<=180&&!g.pending.length;g.day++){
    const before=new Map(g.invaders.map(u=>[u.id,u.at]));
    beginAiDay(g);
    if(g.day===g.nextRaidDay&&!attacker){
      attacker=g.invaders.find(u=>u.target===g.home);
      assert.ok(attacker,'Marssikäsky ei saa jäädä vanhan 20 ruudun rajan taakse');
    }
    advanceAi(g);
    for(const u of g.invaders)assert.ok(distance(before.get(u.id),u.at)<=2*dailyMovement(Infinity));
    if(attacker&&g.day===28)assert.ok(distance(attacker.at,g.home)<distance(attacker.home,g.home)-100);
  }
  assert.ok(g.day>28);
  assert.equal(g.pending[0]?.at,g.home);
  assert.equal(g.pending[0]?.attackerId,attacker.id);
  assert.equal(distance(attacker.at,g.home),1);
});

test('Uuden kartan alustus on kertaluonteinen, vanhan synkronointi ei vaihda lähtöjä',()=>{
  const recent=fresh(3);
  for(const g of [create43(now,3),enable46(create43(now,3),now,false),recent]){
    const save=JSON.parse(JSON.stringify(g));
    dispatch42(save,{k:'sync'},now);
    assert.equal(save.seed,g.seed);
    assert.deepEqual(save.invaders,g.invaders);
    assert.deepEqual(save.owners,g.owners);
    if(!g.strategy46 || g===recent){
      const before=structuredClone(save);
      frontier51(save);
      assert.deepEqual(save,before);
    }
  }
});
