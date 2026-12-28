import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,create46,dispatch42} from '../../src/katko/realm42.mjs';
import {adjacent37,flora37} from '../../src/katko/nav37.mjs';
import {coords,startSites,journey} from '../../src/katko/land.mjs';
import {waypoint} from '../../src/katko/intent35.mjs';
import {footing,trail} from '../../src/katko/travel35.mjs';
import {initSight,scout} from '../../src/katko/vision.mjs';
import {campaign} from '../../src/katko/turn.mjs';

const now=1800000123456;
for(const [seed,from,to,tree] of [[731,'210,500','211,501',true],[0,'614,390','613,391',false]]){
  test(`a paid diagonal skirts the ${tree?'trees':'boulder'} on both legs`,()=>{
    const g=create46(now,seed),[x,y]=coords(from),[u,v]=coords(to);
    g.at=from;
    const [q]=flora37(g.seed,Math.min(x,u),Math.min(y,v),1,1);
    assert.equal(q.tree,tree);
    const path=trail(g,from,to);
    assert.equal(path.length,2);
    assert.equal(path.at(-1).id,to);
    assert.equal(path.at(-1).n,trail(g,from,to,false).at(-1).n);
    checkSegments(g,path);
  });
}

// A legal endpoint alone isn't enough: test the full interpolated sweep
// against the same seeded footprints used by the province renderer.
function checkSegments(g,path){
  let [x,y]=coords(g.at);
  for(const p of path){
    const dx=p.x-x,dy=p.y-y;
    assert.equal(Math.max(Math.abs(dx),Math.abs(dy)),1);
    for(const q of flora37(g.seed,x-2,y-2,4,4)){
      const t=Math.max(0,Math.min(1,((q.x-x)*dx+(q.y-y)*dy)/(dx*dx+dy*dy)));
      assert.ok(Math.hypot(q.x-x-dx*t,q.y-y-dy*t)>=q.radius,`${g.seed}: ${x},${y} → ${p.id} hits ${q.art}`);
    }
    x=p.x;y=p.y;
  }
}

test('classic and strategy: same paid edges, chart, LP and adjacent stop',()=>{
  for(const factory of [create43,create46])for(let seed=0;seed<24;seed++){
    const g=factory(now,seed),target=startSites(g.seed).find(p=>p.kind==='ore');
    g.devWeather=['clear','snow','rain'][seed%3];
    const path=trail(g,g.at,target.id),end=path.at(-1),before=g.ap;
    assert.ok(end && adjacent37(end.id,target.id,target));
    checkSegments(g,path);
    assert.equal(end.n,path.reduce((n,p)=>n+footing(g,p.x,p.y).cost,0));
    const preview=waypoint(g,target.id);
    if(preview.price!=null)assert.equal(preview.price,end.n);
    assert.ok(end.n<=before);
    const expected=structuredClone(g);
    initSight(expected);scout(expected,g.at,path);
    dispatch42(g,{k:'travel',a:target.id,rev:g.rev},now);
    assert.equal(g.at,end.id);
    assert.equal(g.ap,before-end.n);
    assert.deepEqual(g.chart,expected.chart);
    assert.deepEqual(trail(g,g.at,target.id),[]);
  }
});

test('pre-nav37 worlds retain their original journey and destination',()=>{
  const g=campaign(now,731),id=startSites(g.seed)[1].id;
  assert.ok(!g.nav37);
  assert.deepEqual(trail(g,g.at,id),journey(g.at,id,g.seed,(x,y)=>footing(g,x,y).cost));
  assert.equal(trail(g,g.at,id).at(-1).id,id);
});
