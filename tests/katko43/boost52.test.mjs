import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42} from '../../src/katko/realm42.mjs';
import {boostMenu52,rune52} from '../../src/katko/boost52.mjs';
import {wardPower43} from '../../src/katko/province43.mjs';
import {runes,cards} from '../../src/katko/combat.mjs';
const world=()=>create46(1800000000111,125);
function page(g,tab,key){
 const actions=[];
 const s={g,m:{tab,key},seats42:g.posts42,open:(...a)=>s.next=a,send:(k,a,b)=>dispatch42(g,{rev:g.rev,k,a,b},g.last)};
 const view=boostMenu52(s,(...a)=>actions.push(a));
 return {s,actions,view};
}
test('Riimut kertovat vaikutuksen, puuttuvat tarvikkeet ja seuraavan rakennuksen avaamatta maksua',()=>{
 const g=world(),start=structuredClone(g);
 const {actions}=page(g,'craft');
 for(const [id,spec] of Object.entries(runes)){
  const row=actions.find(([name])=>name.includes(spec.name));
  assert.ok(row);assert.ok(row.join(' ').includes('+'+(spec.shield??spec.move??spec.first)));
 }
 assert.ok(actions.some(([name,desc])=>name.includes('Linna')&&desc.includes('+'+wardPower43)));
 const p=rune52(g,'swift');assert.equal(p.needs,'dock');assert.match(p.shortfall,/Yrtti/);
 assert.equal(rune52(g,'guard').state,'free');assert.deepEqual(g,start);
});
test('Valmista → kiinnitä → irrota tapahtuu samasta näkymästä. Vanha riimu ei katoa.',()=>{
 const g=world();g.plots.forge=1;g.level.forge=1;g.stock.herb=5;
 const unit=cards.findIndex(c=>c.kind==='Soldier');g.army=[unit];g.ready[unit]=1;g.troops42[unit]=1;
 const press=label=>{const a=page(g,'rune52','swift').actions.find(([t])=>t.startsWith(label));assert.ok(a?.[2],label);a[2]()};
 press('Valmista');assert.equal(g.stock.herb,0);assert.ok(g.owned.includes('swift'));
 press('Kiinnitä');assert.equal(g.runes[unit],'swift');
 press('Irrota');assert.ok(!g.runes[unit]);assert.ok(g.owned.includes('swift'));
 g.posts42[0].runes[unit]='swift';assert.equal(rune52(g,'swift').state,'away');
 assert.ok(!page(g,'rune52','swift').actions.some(([t])=>t.startsWith('Kiinnitä')));
});
