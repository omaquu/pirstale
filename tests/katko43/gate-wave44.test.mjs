import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create43,dispatch42} from '../../src/katko/realm42.mjs';
import {leaders} from '../../src/katko/pirstale.mjs';
import {gateWave44} from '../../src/katko/gateWave44.mjs';
const now=1800000000000;
function siege(seed,hero,level=2,previous=0){
  const g=create43(now,seed),run=(k,a,b)=>dispatch42(g,{rev:g.rev,k,a,b},now);
  g.level.castle=level;g.terms42.gateWaves=previous;
  g.posts42[0].guard=hero;g.posts42[0].scout=g.leader=+!hero;
  g.bag[24]=3;g.ready[24]=2;run('transfer43',[-1,0,24,0],g.home);
  g.pending=[{id:'a',at:g.home,attacker:'Testi',name:'Kotipiha',owner:'npc',attackerId:'enemy',hero:null}];
  run('defend','a');return {g,run};
}
test('Pienen kylän ensimmäinen hyökkäys on partio, ei kokonainen armeija',()=>{
  const {g}=siege(1,0);
  assert.equal(g.battle.units.filter(u=>u.side).reduce((n,u)=>n+u.deployed,0),2);
  assert.equal(g.terms42.gateWaves,1);
  const alert=g.battle.defense;
  assert.equal(gateWave44(g,{...alert,at:g.home,hero:g.leader}),null);
  assert.equal(gateWave44(g,{...alert,at:'0,0'}),null);
  const third=siege(1,0,2,2).g.battle;
  const strong=siege(1,0,3).g.battle;
  for(const field of [third,strong])assert.equal(field.units.filter(u=>u.side).length,4);
});
test('Ensimmäinen puolustus onnistuu oikeilla komennoilla ja yhdellä värvätyllä',()=>{
  for(const [hero,h] of leaders.entries()){
    let wins=0;
    for(let i=1;i<=12;i++){
      const {g,run}=siege(i,hero);let actions=0;
      while(!g.battle.result && actions++<300)run('auto');
      assert.ok(g.battle.result);assert.equal(g.bag[24],3);
      if(g.battle.result==='Voitto')wins++;
    }
    assert.ok(wins>0,h.name+' ei pysty torjumaan partiota');
  }
});
