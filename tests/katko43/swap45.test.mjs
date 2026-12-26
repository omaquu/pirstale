import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,dispatch42} from '../../src/katko/realm42.mjs';
import {battleSlots45} from '../../src/katko/slots45.mjs';
import {losePost42} from '../../src/katko/roster42.mjs';

for(const saved of [true,false])test(`Linnan menetys säilyttää partion lähtöruudut myös latauksessa (tallennetut: ${saved})`,()=>{
  const g=create43(0,731);
  g.bag[24]=3; g.ready[24]=1;
  dispatch42(g,{rev:g.rev,k:'transfer43',a:[-1,1,24,6],b:g.home},g.last);
  if(!saved)delete g.posts42[0].scoutSlots45;
  const before=battleSlots45(g);
  assert.equal(before[saved?6:0],24);
  const vacant={id:'2,3',guard:2,scout:null,army:[],troops42:{},runes:{}};
  if(!saved)vacant.scoutSlots45=[null,null,24,null,null,null,null];
  g.posts42.push(vacant);
  g.owners[vacant.id]='player';
  losePost42(g,g.home);
  assert.equal(vacant.scout,g.leader);
  assert.deepEqual(battleSlots45(g),before);
  assert.deepEqual(battleSlots45(JSON.parse(JSON.stringify(g))),before);
});

test('Pöydän vaihto siirtää myös lähtöruudut, vaikka kummallakin on sama laji',()=>{
  const g=create43(0,731);
  g.bag[24]=3; g.ready[24]=2;
  const send=(k,a,b)=>dispatch42(g,{rev:g.rev,k,a,b},g.last);
  send('transfer43',[-1,0,24,1],g.home);
  send('transfer43',[-1,1,24,6],g.home);
  assert.equal(battleSlots45(g)[6],24);
  send('swap43',g.home,null);
  assert.equal(battleSlots45(g)[1],24);
  assert.equal(g.posts42[0].slots45[6],24);
  send('swap43',g.home,null);
  assert.equal(battleSlots45(g)[6],24);
});
