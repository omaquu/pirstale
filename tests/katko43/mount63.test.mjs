import test from 'node:test';
import assert from 'node:assert/strict';
import {leaders} from '../../src/katko/pirstale.mjs';
import {commanderKit43} from '../../src/katko/catalog42.mjs';
import {usvavala} from '../../src/cards/usvavala.mjs';
import {mount63,mountMenu63} from '../../src/katko/mount63.mjs';

const pick=(g,title)=>{
  const rows=[];
  mountMenu63({g,m:{tab:'mount63'}},(...row)=>rows.push(row));
  const item=rows.find(row=>row[0]===title);
  assert.ok(item,title);
  return item[2];
};
test('each physical Hero keeps its own look; only eligible scouts can fly',()=>{
  const before=leaders.slice();
  try {
    const roster=[...usvavala,usvavala.find(h=>h.id==='halla')].map((hero,i)=>({
      ...commanderKit43(hero.name),instance:'mount-test-'+i,stats:{},draft:{hero:{...hero,id:'mount-test-'+i}},
    }));
    leaders.splice(0,leaders.length,...roster);
    const g={strategy46:{},leader:0,heroIds42:roster.map(h=>h.instance)};
    for (const [i,h] of usvavala.entries()) {
      g.leader=i;
      assert.equal(mount63(g).id,h.id);
      assert.equal(mount63(g).dragon,false);
      const fly=pick(g,'Lohikäärme');
      assert.equal(!!fly,h.tier>=3);
      if(fly)fly();
      assert.equal(mount63(g).dragon,h.tier>=3);
    }
    const i=g.leader=usvavala.findIndex(h=>h.id==='halla');
    const state=structuredClone(g);
    pick(g,'Mies')();
    assert.equal(mount63(g).gender,'male');
    assert.deepEqual(g,state);
    assert.equal(mount63(g,g.heroIds42.length-1).dragon,false);
    pick(g,'Nainen')();
    assert.equal(mount63(g).gender,'female');
    pick(g,'Kortin mukaan')();
    assert.equal(mount63(g).mode,'auto');
    roster[i].draft.hero.tier=2;
    assert.equal(mount63(g).dragon,false);
    roster[i].draft.hero.tier=5;
    g.heroIds42[i]='sold';
    assert.equal(mount63(g).dragon,false);
    assert.equal(mount63({...state,strategy46:null}).dragon,false);
  } finally { leaders.splice(0,leaders.length,...before) }
});
