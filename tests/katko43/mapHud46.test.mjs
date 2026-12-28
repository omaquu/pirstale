import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create42,enable46} from '../../src/katko/realm42.mjs';
import {transfer} from '../../src/katko/rival35.mjs';
import {startSites} from '../../src/katko/land.mjs';
import {chart46,expeditionWidth} from '../../src/katko/sidebar60-layout.mjs';
import {rail44} from '../../src/katko/sidebar36-data.mjs';

const campaign=()=>{
  return enable46(create42(100000,14),100000);
};
test('Retkikartan viikko vaihtuu vasta seitsemän täyden vuorokauden jälkeen',()=>{
  const g=campaign();g.day=73;
  g.last+=604799999;
  assert.equal(rail44(g).week,1);
  g.last++;
  assert.equal(rail44(g).week,2);
});
test('Kaupunkien selaus ei vaihda retkikuntaa eikä paljasta muita joukkoja',()=>{
  const g=campaign();
  const fort=startSites(g.seed).find(p=>p.kind==='fort');
  transfer(g,fort,'player');
  const home=g.posts42[0];
  home.scoutRanks46={0:2};
  g.troops42[1]=0;
  g.ready[9]=20;
  const snapshot=structuredClone(g);
  const v=rail44(g,fort.id);
  assert.equal(v.seat.id,fort.id);
  assert.equal(v.scout.id,g.leader);
  assert.equal(v.scout.post,g.home);
  assert.deepEqual(v.scout.units,g.army.filter(i=>g.troops42[i]>0).map(i=>({i,n:g.troops42[i],rank:i===0?2:1})));
  assert.deepEqual(g,snapshot);
  home.scout=null;
  const none=rail44(g,fort.id);
  assert.equal(none.scout.id,null);
  assert.deepEqual(none.scout.units,[]);
});
test('Vanha sivupalkki seuraa valittua linnaa',()=>{
  const g=create42(100000,14),fort=startSites(g.seed).find(p=>p.kind==='fort');
  transfer(g,fort,'player');
  const v=rail44(g,fort.id);
  assert.equal(v.scout.id,g.posts42[1].scout);
  assert.equal(v.guard.id,g.posts42[1].guard);
  assert.equal(v.week,undefined);
});
test('Retkikartta näyttää aktiivisen seitsemän paikkaa ja kaupungissa jätetyt aukot',()=>{
  const g=campaign();
  const fort=startSites(g.seed).find(p=>p.kind==='fort');
  transfer(g,fort,'player');
  g.army=[0,1,2];g.troops42={0:4,1:0,2:7};
  g.posts42[0].scoutSlots45=[2,1,null,null,null,null,0];
  g.posts42[0].scoutRanks46={0:2,2:3};
  const before=structuredClone(g);
  assert.deepEqual(rail44(g,fort.id).scout.slots,[{i:2,n:7,rank:3},null,null,null,null,null,{i:0,n:4,rank:2}]);
  assert.deepEqual(g,before);
  g.posts42[0].scout=null;
  assert.deepEqual(rail44(g,fort.id).scout.slots,Array(7).fill(null));
});
test('Retkipalkki jättää tilan kortille ja seitsemälle paikalle myös rajakorkeuksilla',()=>{
  for(const W of [320,390,412,414,568,640,844,1280,1440,3500]){
    for(const H of [320,390,499,500,558,568,689,690,720,769,770,844,900,1080,1169,1170,1300]){
      const w=expeditionWidth(W,H);
      assert.ok(w<=256);
      for(const folded of [false,true])for(const alert of [false,true]){
        const v=chart46(w,H,folded,alert),where=`${W}×${H} folded=${folded} alert=${alert}`;
        assert.ok(v.hand>=34,where);
        assert.ok(v.links+v.size<v.top && v.top<=v.start,where);
        assert.ok(v.end-v.move-v.moveH>=(v.inner<110?137:78),where);
        assert.equal(v.tools+v.rows*v.toolH+v.clockH+v.pad,H);
        if(folded||W<=568)assert.equal(v.rows,0);
      }
    }
  }
});
