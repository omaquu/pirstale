import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create43,dispatch42} from '../../src/katko/realm42.mjs';
import {defenseMenu44} from '../../src/katko/defenseMenu44.mjs';
const now=1800000000000;
function setup(){
 const g=create43(now,258);
 const threat={id:'threat',at:g.home,attacker:'Testi',name:'Kotipiha',owner:'npc',attackerId:'enemy',hero:null};
 g.pending=[threat];g.bag[24]=2;g.ready[24]=1;
 const s={g,canSurrender44:true,m:{tab:'defend'},close(){},back(){s.m={tab:'defend'}},
   open(tab,key,plot){s.m={tab,key,plot}},send(k,a,b){dispatch42(g,{k,a,b,rev:g.rev},now)}};
 return s;
}
function actions(s){const rows=[];defenseMenu44(s,(name,desc,fn)=>rows.push({name,desc,fn}));return rows.filter(r=>r.fn)}
test('Odotus → sijoita reservistä oikeaan linnaan → puolusta etänä',()=>{
 const s=setup(),g=s.g;g.at='0,0';assert.notEqual(g.home,g.at);
 assert.ok(!actions(s).some(r=>r.name.startsWith('Puolusta')));
 actions(s).find(r=>r.name.startsWith('Sijoita')).fn();
 assert.equal(g.posts42[0].troops42[24],1);
 assert.ok(!g.battle);
 actions(s).find(r=>r.name.startsWith('Puolusta')).fn();
 assert.equal(g.battle.leader,g.posts42[0].guard);assert.equal(g.at,'0,0');assert.equal(g.pending.length,0);
});
test('Alueesta luopumisella on oma vahvistus. Ei uutta karttaa tai automaattista tappiota.',()=>{
 const s=setup(),g=s.g,seed=g.seed;
 actions(s).find(r=>r.name.startsWith('Luovu')).fn();
 assert.equal(g.pending.length,1);
 actions(s).find(r=>r.name.startsWith('Peruuta')).fn();assert.equal(g.pending.length,1);
 actions(s).find(r=>r.name.startsWith('Luovu')).fn();
 actions(s).find(r=>r.name.startsWith('Vahvista')).fn();
 assert.ok(g.lost);assert.equal(g.seed,seed);assert.equal(g.bag[24],2);
});
