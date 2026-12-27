import test from 'node:test';
import assert from 'node:assert/strict';
import {create43, enable46, dispatch42} from '../../src/katko/realm42.mjs';
import {coords,startSites} from '../../src/katko/land.mjs';
import {beginAiDay,advanceAi} from '../../src/katko/rival35.mjs';
import {chartScene} from '../../src/katko/province.mjs';
import {footing,trail} from '../../src/katko/travel35.mjs';
import {waypoint} from '../../src/katko/intent35.mjs';

const now=1800000123456;
test('Vanhan kartan piirretyt tiet säilyvät eikä sumuun synny näkymätöntä bonusta',()=>{
  const g=oldWorld(3), classic=create43(now,3);
  const [x,y]=coords(g.at);
  const lines=save=>chartScene(save,x,y,34).roads;
  assert.deepEqual(lines(g),lines(classic));
  const cells=new Set(lines(g).flat().map(([a,b])=>`${Math.round(a)},${Math.round(b)}`));
  for(let i=x-9;i<=x+9;i++)for(let j=y-9;j<=y+9;j++){
    assert.equal(footing(g,i,j).road,cells.has(`${i},${j}`));
  }
  g.chart={};
  assert.deepEqual(lines(g),[]);
  assert.equal(footing(g,x,y+1).road,false);
});

// Upgrade an existing map, not a fresh world. Its geography must not move.
function oldWorld(seed){
  const g=create43(now,seed);
  enable46(g,now,false);
  return JSON.parse(JSON.stringify(g));
}

test('Vanha strategiakartta: piirretty tie maksaa puoli LP, myös esikatselussa ja matkakäskyssä',()=>{
  const g=oldWorld(3), classic=create43(now,3);
  assert.equal(g.seed,classic.seed);
  const [x,y]=coords(g.at), dest=`${x},${y+1}`;
  assert.ok(chartScene(g,x,y,34).roads.some(line=>line.some(([a,b])=>Math.round(a)===x&&Math.round(b)===y+1)));
  for(const weather of ['clear','rain','snow']){
    g.day=classic.day=2; // The same square holds a puddle in rain on day two.
    const save=structuredClone(g);
    save.devWeather=classic.devWeather=weather;
    const normal=footing(classic,x,y+1);
    assert.equal(normal.cost,1+Number(normal.snow||normal.puddle));
    const price=normal.cost-.5;
    assert.equal(footing(save,x,y+1).cost,price);
    assert.equal(waypoint(save,dest).price,price);
    const before=save.ap;
    dispatch42(save,{k:'travel',a:dest,rev:save.rev},now);
    assert.equal(save.at,dest);
    assert.equal(save.ap,before-price);
  }
});

test('Tekoälyn marssi: sama kuiva ja märkä tie sekä polun ulkopuoliset askeleet',()=>{
  const g=oldWorld(3),[x,y]=coords(g.at);
  const u=g.invaders.find(u=>u.id.startsWith('fort:'));
  g.invaders=[u];
  Object.assign(u,{leader:0,at:`${x},${y+3}`,target:g.home});
  g.devWeather='rain';g.day=2;
  const path=trail(g,u.at,g.home);
  assert.deepEqual(path.map(({x,y})=>footing(g,x,y).cost),[.5,1,2,1.5]);
  beginAiDay(g);advanceAi(g);
  assert.equal(u.at,path.at(-1).id);
  assert.equal(u.ap,11-5);
  assert.equal(g.pending[0].at,g.home);
});

test('Puolikkaiden LP-askelten A* vastaa Dijkstraa eri säissä ja ruutujen yli',()=>{
  for(let seed=0;seed<50;seed++){
    const g=oldWorld(seed);
    g.devWeather=['clear','snow','rain'][seed%3];
    const id=startSites(g.seed).find(p=>p.kind==='chest').id;
    const path=trail(g,g.at,id),control=trail(g,g.at,id,false);
    assert.ok(path.length,`seed ${seed}`);
    assert.equal(path.at(-1).n,control.at(-1).n,`seed ${seed}`);
    assert.equal(path.at(-1).n,path.reduce((sum,p)=>sum+footing(g,p.x,p.y).cost,0));
  }
});
