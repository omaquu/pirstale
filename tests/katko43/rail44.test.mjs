import test from 'node:test';
import assert from 'node:assert/strict';
import {create42,create43} from '../../src/katko/realm42.mjs';
import {transfer} from '../../src/katko/rival35.mjs';
import {startSites} from '../../src/katko/land.mjs';
import {leaders} from '../../src/katko/pirstale.mjs';
import {rail44} from '../../src/katko/sidebar36-data.mjs';

const campaign=()=>create43(100000,14);
test('Omat kaupungit eivät sisällä tuotantokohteita, vieraita paikkoja tai vapaita sankareita',()=>{
  const g=campaign();
  const [home,ore,shards,,fort]=startSites(g.seed);
  for(const p of [ore,shards])transfer(g,p,'player');
  g.posts42.push({id:ore.id,guard:5},{id:fort.id,guard:2});
  const before=structuredClone(g);
  const {cities,seat,mines,guard,scout}=rail44(g);
  assert.deepEqual(cities.map(c=>c.id),[home.id]);
  assert.equal(seat.name,'Usvalinna');
  assert.equal(seat.type,'Kylä');
  assert.deepEqual([guard.id,scout.id],[0,1]);
  assert.deepEqual(mines,{ore:1,shards:1,cave:0});
  assert.deepEqual(g,before);
});

test('Rajalinna näyttää omat joukkonsa, ei pääjoukkoa eikä reserviä; menetys palauttaa valinnan',()=>{
  const g=create42(100000,14), fort=startSites(g.seed).find(p=>p.kind==='fort');
  transfer(g,fort,'player');
  const post=g.posts42[1], wing=g.wings.find(w=>w.index===post.scout);
  for(const [h,i,n] of [[post,2,3],[wing,0,2]]) {
    h.army=[i,5];h.troops42={[i]:n,5:0};
  }
  g.ready[0]+=10;
  post.work43={k:'castle',to:4,start:90000,end:110000};
  post.ward43=true;
  const {seat,guard,scout}=rail44(g,fort.id);
  assert.equal(rail44(g).seat.id,g.home);
  assert.equal(seat.progress,.5);
  assert.equal(seat.ward,true);
  assert.deepEqual(guard.units,[{i:2,n:3}]);
  assert.deepEqual(scout.units,[{i:0,n:2}]);
  assert.equal(scout.ap,wing.ap);
  g.pending.push({at:fort.id});
  assert.equal(rail44(g,fort.id).seat.siege,true);
  g.owners[fort.id]='enemy';
  assert.equal(rail44(g,fort.id).seat.id,g.home);
});

test('Tyhjä paikka tai myyty kortti ei nosta tilalle toista saman tilin sankaria',t=>{
  const g=campaign();
  const before=leaders.slice();t.after(()=>leaders.splice(0,leaders.length,...before));
  g.heroIds42=leaders.map((h,i)=>`physical-${i}`);
  leaders.splice(0,leaders.length,...before.map((h,i)=>({...h,instance:g.heroIds42[i]})));
  assert.equal(rail44(g).guard.id,0);
  leaders[0]={...leaders[0],instance:'replacement'};
  g.posts42[0].scout=null;
  const {guard,scout}=rail44(g);
  assert.equal(guard.id,null);
  assert.equal(scout.id,null);
  assert.deepEqual(scout.units,[]);
  g.owners[g.home]='enemy';
  assert.equal(rail44(g).seat,undefined);
});
